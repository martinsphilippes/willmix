import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import "server-only";

import {
  scheduleTotal,
  type RequestSchedule,
} from "@/lib/workflow/request-schedule";
import { assertCan } from "@/lib/auth/function-access";
import { planMatches } from "@/lib/color-split";

import { assertWellmix, isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import {
  getStore,
  type BookingItem,
  type BookingLot,
  type ColorPlan,
  type Party,
  type SheetCurrency,
  type SheetIncoterm,
  type SupplierRequestEvent,
  type SupplierRequest,
  type SupplierRequestItem,
  type SupplierRequestStatus,
  type SupplierRequestVariant,
  type User,
  type YesNo,
} from "@/lib/db";
import {
  itemSearchText,
  matchesItemSearch,
  groupRequests,
  pendingProposal,
  requestGroupKey,
  searchWords,
  sheetQuantity,
  supplierCanAnswer,
  supplierRequestActive,
  supplierRequestDecisions,
  supplierRequestItemOf,
} from "@/lib/supplier-requests";
import {
  CLOSED_SELECTION_STATUSES,
  SELECTION_STATUSES,
  lotMatchesFilters,
  bookSupplierLabel,
  supplierFilterKey,
  type SelectionFilters,
} from "@/lib/booking-selection";
import { cbmFromDimensions } from "@/lib/logistics/cbm";
import { audit } from "./audit";
import {
  requestBookSpecsOf,
  type RequestBookSpecs,
} from "@/lib/supplier-request-specs";

/*
 * Seleção de itens e solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md).
 * A Wellmix compara itens parecidos dos bookings fechados, escolhe um e abre
 * a solicitação ao fornecedor dele (os parecidos ficam como alternativas). O
 * fornecedor vê só as próprias solicitações, sem as alternativas nem a
 * previsão de preço, e responde se faz o que a Wellmix precisa e em que
 * condições. Nenhum produto, cliente ou estoque nasce aqui.
 */

export class SupplierRequestError extends Error {}

const COUNTER = "supplier_request_number";
/** Bookings cujos itens entram na seleção (fechados ou já em andamento). */
const SELECTABLE_LOTS = ["closed", "in_progress", "done"] as const;
/** Itens mostrados de uma vez na seleção. */
export const SELECTION_MAX = 200;
const MAX_ALTERNATIVES = 30;

const clip = (s: string | null | undefined, max: number) => {
  const v = (s ?? "").trim();
  return v ? v.slice(0, max) : null;
};

async function withSchema<T>(fn: () => Promise<T>): Promise<T> {
  const { isSchemaMissing } = await import("@/lib/db/errors");
  try {
    return await fn();
  } catch (error) {
    if (isSchemaMissing(error))
      throw new SupplierRequestError("schema_outdated");
    throw error;
  }
}

/* ------------------------------------------------------------------------ */
/* Seleção de itens                                                          */
/* ------------------------------------------------------------------------ */

export interface SelectionRow {
  item: BookingItem;
  lot: BookingLot;
  /**
   * Quem recebe a solicitação (`bookingRecipientId`: o parceiro responsável
   * ou, sem ele, a fábrica): o aviso de "sem login" olha para ele.
   */
  supplier: Party | null;
  /** O Supplier do book, o "Fornecedor" da tela (dono, 25/11/2026). */
  supplierLabel: string;
  /** Solicitação em andamento (aberta ou respondida) deste item. */
  activeRequest: SupplierRequest | null;
}

export interface SelectionResult {
  rows: SelectionRow[];
  /** Itens que combinam com a busca (pode passar do que é mostrado). */
  total: number;
  /** Os que combinam, até SELECTION_SCAN (para os blocos sugeridos). */
  all: SelectionRow[];
  /** Opções dos filtros: os Suppliers (id = o nome) e origens dos bookings. */
  suppliers: Array<{ id: string; name: string }>;
  origins: string[];
  /**
   * Books com item a trabalhar (o filtro do nº do book; dono, 26/11/2026):
   * o número, o Supplier e quantos itens faltam.
   */
  books: Array<{ number: number; supplier: string; pending: number }>;
}

/** Itens olhados para os blocos sugeridos. */
export const SELECTION_SCAN = 2000;

export interface SelectionOptions {
  filters?: SelectionFilters;
  /** Grupo para comparar: só estes itens (os filtros não valem). */
  ids?: string[];
  /**
   * Só os itens dos books travados para quem vê (padrão, sem `ids`; com
   * `ids`, só quando pedido). Falso: as escolhas já gravadas, para consulta.
   */
  workable?: boolean;
  /**
   * Abas Itens e Blocos Sugeridos (dono, 26/11/2026): só os itens ainda não
   * trabalhados dos books fechados, sem o filtro de status.
   */
  pendingOnly?: boolean;
  /**
   * Aba Recusados (dono, 08/12/2026): só os itens recusados (na Seleção ou
   * na tela do book) e os que não foram o escolhido numa comparação, de todos os books fora do rascunho, para consultar e
   * voltar para a seleção. Use com `workable: false`: o book todo trabalhado
   * já não tem trava.
   */
  refusedOnly?: boolean;
}

/**
 * Itens dos bookings (rascunho, fechado, em andamento, concluído; o
 * cancelado só pelo filtro) que combinam com a busca (cada palavra em algum
 * lugar: descrição, nome, código, material, fornecedor, origem, nº do
 * booking…) e os filtros, ordenados pela descrição para os parecidos
 * ficarem juntos. `null`: tabelas sem publicar.
 */
export async function listSelectionItems(
  user: User,
  query: string,
  options: SelectionOptions = {},
): Promise<SelectionResult | null> {
  assertWellmix(user);
  assertScreen(user, "booking");
  const store = getStore();
  const filters = options.filters ?? {
    statuses: [],
    from: null,
    to: null,
    supplierId: null,
    origin: null,
  };
  const workable = options.workable ?? !options.ids;
  let openIds = new Set<string>();
  let partyOf = new Map<string, Party>();
  const labelOf = (lot: BookingLot) =>
    bookSupplierLabel(
      lot,
      lot.partnerId ? partyOf.get(lot.partnerId)?.name : null,
    );
  let lots: BookingLot[];
  let items: BookingItem[];
  let requests: SupplierRequest[];
  try {
    lots = await store.list("booking_lots", {
      filter: { status: [...SELECTION_STATUSES] },
    });
    // O analista só trabalha itens dos books travados para ele (dono,
    // 25/11/2026; docs/BOOKING.md, "Travar books"); quem supervisiona, todos.
    // O grupo aberto pelos ids só é filtrado quando pedido (a consulta das
    // escolhas já gravadas mostra o grupo inteiro).
    const { lotsWorkableBy } = await import("./booking-lots");
    const open = workable ? await lotsWorkableBy(user, lots) : lots;
    openIds = new Set(open.map((l) => l.id));
    const supplierIds = [
      ...new Set(
        lots
          .flatMap((l) => [l.supplierId, l.partnerId])
          .filter((s): s is string => !!s),
      ),
    ];
    const suppliers = supplierIds.length
      ? await store.list("parties", { filter: { id: supplierIds } })
      : [];
    partyOf = new Map(suppliers.map((p) => [p.id, p]));
    // O nº do book filtra as linhas depois: a lista de books do filtro
    // continua com todos os books que os outros filtros deixam.
    const effective = {
      ...(options.pendingOnly || options.refusedOnly
        ? { ...filters, statuses: [...CLOSED_SELECTION_STATUSES] }
        : filters),
      lotNumber: null,
    };
    const shown = options.ids
      ? lots
      : open.filter((l) =>
          lotMatchesFilters({ ...l, supplier: labelOf(l) }, effective),
        );
    items = options.ids
      ? options.ids.length
        ? await store.list("booking_items", { filter: { id: options.ids } })
        : []
      : shown.length
        ? await store.list("booking_items", {
            filter: { lotId: shown.map((l) => l.id) },
          })
        : [];
    requests = items.length
      ? await store.list("supplier_requests", {
          filter: { status: ["open", "answered"] },
        })
      : [];
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return null;
    throw error;
  }
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  const activeOf = new Map(requests.map((r) => [r.bookingItemId, r]));
  const words = searchWords(query);
  const rowOf = (item: BookingItem): SelectionRow | null => {
    const lot = lotOf.get(item.lotId);
    if (!lot) return null;
    return {
      item,
      lot,
      supplier: (() => {
        const id = lot.partnerId ?? lot.supplierId;
        return id ? (partyOf.get(id) ?? null) : null;
      })(),
      supplierLabel: labelOf(lot),
      activeRequest: activeOf.get(item.id) ?? null,
    };
  };
  // Aba Recusados: o recusado (na Seleção ou na tela do book) e, desde
  // 08/12/2026, também o trabalhado que não foi o escolhido numa comparação
  // (o "Recusado" da coluna Seleção do book; dono).
  let chosen = new Set<string>();
  if (options.refusedOnly) {
    const { chosenBookingItemIds } = await import("./booking-lots");
    chosen = await chosenBookingItemIds(
      items.filter((i) => i.workedAt && !i.refusedAt).map((i) => i.id),
    );
  }
  const isRefused = (i: BookingItem) =>
    !!i.refusedAt || (!!i.workedAt && !chosen.has(i.id));
  const matched = items
    .filter((i) => !workable || openIds.has(i.lotId))
    // Recusado na tela do book: não vai para a seleção (o grupo aberto
    // pelos ids, de uma escolha já gravada, não muda).
    .filter(
      (i) => options.ids || (options.refusedOnly ? isRefused(i) : !i.refusedAt),
    )
    // Já trabalhado (escolha gravada ou cotação aberta): sai de Itens e dos
    // Blocos Sugeridos (dono, 26/11/2026).
    .filter((i) => !options.pendingOnly || !i.workedAt)
    .filter(
      (i) =>
        options.ids ||
        !filters.lotNumber ||
        lotOf.get(i.lotId)?.number === filters.lotNumber,
    )
    .map(rowOf)
    .filter((r): r is SelectionRow => !!r)
    .filter((r) =>
      matchesItemSearch(
        [
          itemSearchText(r.item),
          searchWords(
            // Nº da loja, nome do supplier e tipo de item digitados na
            // importação do book também são buscados (dono, 24/11/2026).
            [
              r.supplierLabel,
              r.lot.origin,
              `${r.lot.number}`,
              r.lot.storeNumber,
              r.lot.supplierName,
              r.lot.itemType,
            ]
              .filter(Boolean)
              .join(" "),
          ).join(" "),
        ].join(" "),
        words,
      ),
    )
    .sort(
      (a, b) =>
        (a.item.description ?? a.item.productName ?? "").localeCompare(
          b.item.description ?? b.item.productName ?? "",
          "pt",
          { sensitivity: "base", numeric: true },
        ) || a.item.position - b.item.position,
    );
  const visibleLots = lots.filter((l) => l.status !== "cancelled");
  // Books com item a trabalhar, para o filtro do nº do book (os que o login
  // trabalha, fechados, com item não trabalhado nem recusado).
  const pendingByLot = new Map<string, number>();
  // Na aba Recusados, os books com item recusado (e quantos).
  if (options.pendingOnly || options.refusedOnly)
    for (const i of items)
      if (
        (options.refusedOnly ? isRefused(i) : !i.workedAt && !i.refusedAt) &&
        openIds.has(i.lotId)
      )
        pendingByLot.set(i.lotId, (pendingByLot.get(i.lotId) ?? 0) + 1);
  const books = lots
    .filter(
      (l) =>
        pendingByLot.has(l.id) &&
        (CLOSED_SELECTION_STATUSES as string[]).includes(l.status),
    )
    .map((l) => ({
      number: l.number,
      supplier: labelOf(l),
      pending: pendingByLot.get(l.id) ?? 0,
    }))
    .sort((a, b) => b.number - a.number);
  return {
    books,
    total: matched.length,
    rows: matched.slice(0, SELECTION_MAX),
    all: matched.slice(0, SELECTION_SCAN),
    // Os Suppliers dos books (não as fábricas), um por nome.
    suppliers: [
      ...new Map(
        visibleLots
          .map(labelOf)
          .filter(Boolean)
          .map((name) => [supplierFilterKey(name), name] as const),
      ).values(),
    ]
      .map((name) => ({ id: name, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt")),
    origins: [
      ...new Set(
        visibleLots
          .map((l) => l.origin?.trim())
          .filter((o): o is string => !!o),
      ),
    ].sort((a, b) => a.localeCompare(b, "pt")),
  };
}

/* ------------------------------------------------------------------------ */
/* Abrir                                                                     */
/* ------------------------------------------------------------------------ */

export interface OpenSupplierRequestInput {
  itemId: string;
  alternativeIds: string[];
  /** Vazio: a quantidade da planilha do item. */
  quantity: number | null;
  needs: string | null;
  searchQuery: string | null;
  /** Programação de compra da escolha do grupo (rodadas); a quantidade é o total. */
  schedule?: RequestSchedule | null;
  /** Variações de cor da escolha (peças por cor e por data). */
  colorPlan?: ColorPlan | null;
  /**
   * Variação × embalagem da escolha (dono, 26/11/2026): a cotação é deste
   * SKU (`snapshot`, a cópia do item já em embalagens) e o item pode ter
   * outras cotações abertas, uma por combinação.
   */
  variant?: SupplierRequestVariant | null;
  snapshot?: SupplierRequestItem | null;
}

/**
 * Uma solicitação com vários produtos: os abertos juntos para o mesmo
 * fornecedor levam o mesmo número e o mesmo `batchId`.
 */
export interface SupplierRequestBatch {
  id: string;
  number: number;
}

export const jointConsultaKey = (supplierId: string, family: string | null) =>
  `${supplierId}|${family ?? ""}`;

/**
 * A consulta conjunta aberta do Supplier e da família do book (dono,
 * 07/12/2026): a mais recente que ainda não virou pedido (nenhum produto com
 * pedido) e que tem produto vivo (aberto, respondido ou aprovado). A consulta
 * de um produto só, sem lote, ganha o lote aqui para receber os próximos.
 * Nulo: nenhuma, e o produto abre uma consulta nova.
 */
export async function openJointConsulta(
  supplierId: string,
  family: string | null,
): Promise<SupplierRequestBatch | null> {
  const group = await findJointConsulta(supplierId, family);
  if (!group) return null;
  const [first] = group;
  if (first.batchId) return { id: first.batchId, number: first.number };
  const id = crypto.randomUUID();
  await getStore().update("supplier_requests", first.id, { batchId: id });
  return { id, number: first.number };
}

/** Os produtos da consulta conjunta aberta do Supplier e da família (só leitura). */
export async function findJointConsulta(
  supplierId: string,
  family: string | null,
): Promise<SupplierRequest[] | null> {
  const store = getStore();
  const rows = await withSchema(() =>
    store.list("supplier_requests", { filter: { supplierId } }),
  );
  if (!rows.length) return null;
  const lotIds = [...new Set(rows.map((r) => r.bookingLotId))];
  const lots = await store.list("booking_lots", { filter: { id: lotIds } });
  const familyOf = new Map(lots.map((l) => [l.id, l.familyCode ?? null]));
  const alive = groupRequests(rows)
    .filter(
      (group) =>
        !group.some((r) => r.orderId) &&
        group.some((r) => JOINT_ALIVE.includes(r.status)) &&
        group.every(
          (r) => (familyOf.get(r.bookingLotId) ?? null) === (family ?? null),
        ),
    )
    .sort((a, b) => latest(b).localeCompare(latest(a)));
  const group = alive[0];
  if (!group) return null;
  return group.sort(
    (a, b) => a.number - b.number || a.createdAt.localeCompare(b.createdAt),
  );
}

/** Um produto da consulta conjunta, para a Seleção de itens. */
export interface JointConsultaRow {
  id: string;
  /** O item do book (o item em escolha não entra duas vezes na conta). */
  itemId: string;
  number: number;
  status: SupplierRequestStatus;
  name: string;
  photoId: string | null;
  variant: string | null;
  quantity: number;
  /** Peças de cada programação (a única, na primeira). */
  pieces: number[];
  /** Data de cada programação (vazia na entrega única). */
  dates: string[];
  masterCartonQty: number | null;
  cbmPerCarton: number | null;
}

export interface JointConsulta {
  /** Id da 1ª solicitação (abre a consulta). */
  id: string;
  number: number;
  rows: JointConsultaRow[];
}

/**
 * Na Seleção de itens (dono, 07/12/2026): para cada item escolhível, a
 * consulta conjunta aberta do Supplier e da família do book dele, que o
 * produto vai integrar ao gravar a escolha. Chave: o id do item.
 */
export async function jointConsultasFor(
  user: User,
  items: ReadonlyArray<{ item: BookingItem; lot: BookingLot }>,
): Promise<Record<string, JointConsulta>> {
  if (!isWellmix(user)) return {};
  const { bookingRecipientId } = await import("./booking-lots");
  const byKey = new Map<string, Promise<SupplierRequest[] | null>>();
  const out: Record<string, JointConsulta> = {};
  for (const { item, lot } of items) {
    const supplierId = bookingRecipientId(lot);
    if (!supplierId) continue;
    const family = lot.familyCode ?? null;
    const key = jointConsultaKey(supplierId, family);
    if (!byKey.has(key))
      byKey.set(
        key,
        findJointConsulta(supplierId, family).catch(() => null),
      );
    const group = await byKey.get(key)!;
    if (!group?.length) continue;
    out[item.id] = {
      id: group[0].id,
      number: group[0].number,
      rows: group
        .filter((r) => r.status !== "cancelled" && r.status !== "declined")
        .map((r) => ({
          id: r.id,
          itemId: r.bookingItemId,
          number: r.number,
          status: r.status,
          name:
            r.item.description ??
            r.item.productName ??
            r.item.factoryItemCode ??
            r.id,
          photoId: r.item.photoDocumentId ?? null,
          variant: r.variant?.variation ?? null,
          quantity: r.quantity,
          pieces: r.schedule?.items.length
            ? r.schedule.items.map((i) => i.quantity)
            : [r.quantity],
          dates: r.schedule?.items.length
            ? r.schedule.items.map((i) => i.expectedAt)
            : [],
          masterCartonQty: r.item.masterCartonQty ?? null,
          cbmPerCarton:
            r.item.cbmPerCarton ??
            cbmFromDimensions(
              r.item.lengthCm ?? null,
              r.item.widthCm ?? null,
              r.item.heightCm ?? null,
            ),
        })),
    };
  }
  return out;
}

const JOINT_ALIVE: readonly SupplierRequestStatus[] = [
  "open",
  "answered",
  "approved",
];

const latest = (group: SupplierRequest[]) =>
  group.reduce((max, r) => (r.createdAt > max ? r.createdAt : max), "");

/**
 * Com `batches` (um por fornecedor, preenchido aqui), o produto entra na
 * solicitação do fornecedor em vez de ganhar número próprio, e o aviso ao
 * fornecedor fica com quem chamou (um só, com todos os produtos).
 *
 * Abre a solicitação ao fornecedor do item escolhido (uma por item; o item
 * com solicitação em andamento recusa). O booking fechado passa a "Em
 * andamento" e os logins do fornecedor recebem o aviso.
 */
export async function openSupplierRequest(
  user: User,
  input: OpenSupplierRequestInput,
  batches?: Map<string, SupplierRequestBatch>,
): Promise<SupplierRequest> {
  assertWellmix(user);
  assertScreen(user, "booking");
  const store = getStore();
  const item = await withSchema(() => store.get("booking_items", input.itemId));
  if (!item) throw new SupplierRequestError("not_found");
  const lot = await store.get("booking_lots", item.lotId);
  if (!lot || !(SELECTABLE_LOTS as readonly string[]).includes(lot.status))
    throw new SupplierRequestError("supplier_request_lot_not_closed");
  // Vai para o Supplier do book, com login (dono, 04/12/2026;
  // docs/SUPPLIER_PRIMACY.md): nunca para a fábrica por falta dele, e a
  // Factory como responsável só com a autorização do book ou do item.
  const { BOOKING_PARTNER_TYPES } = await import("./booking-lots");
  const { requireBookSupplier, SupplierPrimacyError } =
    await import("./supplier-primacy");
  const recipientId = await requireBookSupplier(user, lot, item.id).catch(
    (error: unknown) => {
      if (error instanceof SupplierPrimacyError)
        throw new SupplierRequestError(error.message);
      throw error;
    },
  );
  const supplier = await store.get("parties", recipientId);
  if (
    !supplier ||
    !supplier.active ||
    !(BOOKING_PARTNER_TYPES as readonly string[]).includes(supplier.type)
  )
    throw new SupplierRequestError("supplier_invalid");
  // Aberta direto da Seleção (sem lote de solicitações): só no book
  // travado para quem abre (dono, 25/11/2026).
  if (!batches) {
    const { assertLotsWorkable } = await import("./booking-lots");
    await assertLotsWorkable(user, [lot.id]);
  }
  const existing = await withSchema(() =>
    store.list("supplier_requests", { filter: { bookingItemId: item.id } }),
  );
  // Uma em andamento por item; com variação × embalagem, uma por combinação
  // (a antiga, sem combinação, continua ocupando o item inteiro).
  const key = input.variant?.key ?? null;
  if (
    existing.some(
      (r) =>
        supplierRequestActive(r.status) &&
        (key === null || !r.variant || r.variant.key === key),
    )
  )
    throw new SupplierRequestError("supplier_request_exists");

  const schedule = input.schedule?.items.length ? input.schedule : null;
  const quantity = schedule
    ? scheduleTotal(schedule)
    : (input.quantity ?? sheetQuantity(item));
  if (
    quantity === null ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity > 1e9
  )
    throw new SupplierRequestError("supplier_request_qty_required");

  const altIds = [...new Set(input.alternativeIds)]
    .filter((id) => id && id !== item.id)
    .slice(0, MAX_ALTERNATIVES);
  const alternatives = altIds.length
    ? await store.list("booking_items", { filter: { id: altIds } })
    : [];

  // A consulta é do Supplier e da família do book (dono, 07/12/2026;
  // docs/SUPPLIER_REQUESTS.md, "Consulta conjunta por Supplier e família"):
  // o produto entra na consulta aberta deles até ela virar pedido.
  const batchKey = jointConsultaKey(supplier.id, lot.familyCode ?? null);
  let batch = batches?.get(batchKey) ?? null;
  if (!batch) {
    batch = await openJointConsulta(supplier.id, lot.familyCode ?? null);
    if (!batch && batches)
      batch = {
        id: crypto.randomUUID(),
        number: await store.nextNumber(COUNTER),
      };
    if (batch && batches) batches.set(batchKey, batch);
  }
  const number = batch ? batch.number : await store.nextNumber(COUNTER);
  const request = await store.create("supplier_requests", {
    number,
    ...(batch ? { batchId: batch.id } : {}),
    ...(schedule ? { schedule } : {}),
    // As cores só seguem se as linhas somam a quantidade (nada muda sozinho).
    ...(input.colorPlan && planMatches(input.colorPlan, quantity)
      ? { colorPlan: input.colorPlan }
      : {}),
    status: "open",
    supplierId: supplier.id,
    bookingItemId: item.id,
    bookingLotId: lot.id,
    alternativeItemIds: alternatives.length
      ? alternatives.map((a) => a.id)
      : null,
    item: input.snapshot ?? supplierRequestItemOf(item),
    ...(input.variant ? { variant: input.variant } : {}),
    quantity: Math.round(quantity),
    unit: "pcs",
    needs: clip(input.needs, 4000),
    searchQuery: clip(input.searchQuery, 200),
    supplierCanDo: null,
    supplierPrice: null,
    supplierCurrency: null,
    supplierMoq: null,
    supplierLeadTimeDays: null,
    supplierNote: null,
    respondedAt: null,
    respondedByUserId: null,
    decidedAt: null,
    decidedByUserId: null,
    decisionNote: null,
    createdByUserId: user.id,
  });
  // O item e as alternativas ficam marcados no book como trabalhados.
  const { markItemsWorked } = await import("./booking-lots");
  await markItemsWorked(user, [item, ...alternatives]);
  if (lot.status === "closed")
    await store.update("booking_lots", lot.id, {
      status: "in_progress",
      statusChangedAt: new Date().toISOString(),
      statusChangedByUserId: user.id,
    });
  await audit(
    user,
    "supplier_request.open",
    "supplier_request",
    request.id,
    `Solicitação ao fornecedor nº ${number}: ${supplier.name}, ${request.quantity} pcs${input.variant ? ` (${[input.variant.variation, input.variant.units > 1 ? `embalagem de ${input.variant.units} peças` : "unitária"].filter(Boolean).join(", ")})` : ""}${schedule ? ` em ${schedule.items.length} programações a cada ${schedule.intervalDays} dias` : ""} (book nº ${lot.number})`,
  );
  if (batches) return request;
  const { notify } = await import("./notifications");
  await notify(
    { role: "supplier", partyId: supplier.id },
    {
      link: `/app/supplier-requests/${request.id}`,
      kind: "action",
      text: (t) => ({
        subject: t("supplierRequests.notify.open.subject", { n: number }),
        body: t("supplierRequests.notify.open.body", {
          n: number,
          code: request.item.factoryItemCode ?? request.item.description ?? "",
          qty: request.quantity,
        }),
      }),
    },
  ).catch((error) => console.error("notify(supplier_request.open)", error));
  return request;
}

/* ------------------------------------------------------------------------ */
/* Leitura                                                                   */
/* ------------------------------------------------------------------------ */

/** Quem vê: a Wellmix (tela Cotações) todas; o fornecedor só as do próprio cadastro. */
function canSee(user: User, request: SupplierRequest) {
  if (isWellmix(user)) return true;
  return (
    user.role === "supplier" &&
    !!user.partyId &&
    ownsParty(user, request.supplierId)
  );
}

export interface SupplierRequestListEntry {
  request: SupplierRequest;
  supplier: Party | null;
}

export async function listSupplierRequests(
  user: User,
): Promise<SupplierRequestListEntry[] | null> {
  assertScreen(user, "quotes");
  const store = getStore();
  let rows: SupplierRequest[];
  try {
    if (isWellmix(user)) rows = await store.list("supplier_requests");
    else if (user.role === "supplier" && user.partyId)
      rows = await store.list("supplier_requests", {
        filter: { supplierId: partyFilter(user) },
      });
    else rows = [];
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return null;
    throw error;
  }
  rows.sort((a, b) => b.number - a.number);
  const ids = [...new Set(rows.map((r) => r.supplierId))];
  const parties = ids.length
    ? await store.list("parties", { filter: { id: ids } })
    : [];
  const partyOf = new Map(parties.map((p) => [p.id, p]));
  return rows.map((request) => ({
    request,
    supplier: partyOf.get(request.supplierId) ?? null,
  }));
}

export interface SupplierRequestDetail {
  request: SupplierRequest;
  supplier: Party | null;
  /** Só para a Wellmix: o booking e os itens alternativos com o fornecedor de cada um. */
  lot: BookingLot | null;
  chosen: BookingItem | null;
  alternatives: Array<{
    item: BookingItem;
    lot: BookingLot | null;
    supplier: Party | null;
  }>;
}

export async function getSupplierRequest(
  user: User,
  id: string,
): Promise<SupplierRequestDetail | null> {
  assertScreen(user, "quotes");
  const store = getStore();
  const request = await withSchema(() => store.get("supplier_requests", id));
  if (!request || !canSee(user, request)) return null;
  const supplier = await store.get("parties", request.supplierId);
  if (!isWellmix(user))
    return { request, supplier, lot: null, chosen: null, alternatives: [] };
  const altIds = request.alternativeItemIds ?? [];
  const [lot, chosen, alts] = await Promise.all([
    store.get("booking_lots", request.bookingLotId),
    store.get("booking_items", request.bookingItemId),
    altIds.length
      ? store.list("booking_items", { filter: { id: altIds } })
      : Promise.resolve([] as BookingItem[]),
  ]);
  const lotIds = [...new Set(alts.map((a) => a.lotId))];
  const lots = lotIds.length
    ? await store.list("booking_lots", { filter: { id: lotIds } })
    : [];
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  const partyIds = [
    ...new Set(lots.map((l) => l.supplierId).filter((s): s is string => !!s)),
  ];
  const parties = partyIds.length
    ? await store.list("parties", { filter: { id: partyIds } })
    : [];
  const partyOf = new Map(parties.map((p) => [p.id, p]));
  return {
    request,
    supplier,
    lot,
    chosen,
    alternatives: alts.map((item) => {
      const l = lotOf.get(item.lotId) ?? null;
      return {
        item,
        lot: l,
        supplier: l?.supplierId ? (partyOf.get(l.supplierId) ?? null) : null,
      };
    }),
  };
}

/**
 * Produtos da solicitação (a tabela que se vê primeiro): os que foram
 * abertos juntos para o fornecedor (`batchId`), em ordem de abertura. A
 * antiga, sem `batchId`, é só ela mesma (decisão do dono, 11/11/2026: a tela
 * não mostra as outras do mesmo fornecedor e booking). Quem não vê, nada.
 */
export async function supplierRequestGroup(
  user: User,
  request: SupplierRequest,
): Promise<SupplierRequest[]> {
  if (!canSee(user, request)) return [];
  if (!request.batchId) return [request];
  const rows = await getStore().list("supplier_requests", {
    filter: { supplierId: request.supplierId },
  });
  const key = requestGroupKey(request);
  const group = rows.filter(
    (r) => requestGroupKey(r) === key && canSee(user, r),
  );
  if (!group.some((r) => r.id === request.id)) group.push(request);
  return group.sort(
    (a, b) => a.number - b.number || a.createdAt.localeCompare(b.createdAt),
  );
}

/**
 * Ficha técnica do item exato do Book de cada produto da tabela (por id da
 * solicitação), para completar o que a cópia da solicitação não guarda
 * (docs/SUPPLIER_REQUESTS.md, "Ficha técnica na tabela"). Só as solicitações
 * que o usuário vê, e só os campos da ficha; o NCM, só para a Wellmix.
 */
export async function requestBookSpecs(
  user: User,
  requests: SupplierRequest[],
): Promise<Map<string, RequestBookSpecs>> {
  const out = new Map<string, RequestBookSpecs>();
  const seen = requests.filter((r) => canSee(user, r));
  const ids = [...new Set(seen.map((r) => r.bookingItemId))];
  if (!ids.length) return out;
  const items = await getStore()
    .list("booking_items", { filter: { id: ids } })
    .catch(() => [] as BookingItem[]);
  const byId = new Map(items.map((i) => [i.id, i]));
  const wellmix = isWellmix(user);
  for (const r of seen) {
    const item = byId.get(r.bookingItemId);
    if (!item) continue;
    const specs = requestBookSpecsOf(item);
    out.set(r.id, wellmix ? specs : { ...specs, ncm: null });
  }
  return out;
}

/**
 * Respostas gravadas antes do histórico de respostas (só a última ficava na
 * solicitação): a hora e o "faz/não faz" de cada uma vêm da auditoria
 * (`supplier_request.answer`). Por solicitação, em ordem. Só serve às
 * solicitações sem passo `answer` no histórico.
 */
export async function legacyAnswers(
  requests: SupplierRequest[],
): Promise<Map<string, Array<{ at: string; canDo: YesNo | null }>>> {
  const ids = requests
    .filter((r) => !(r.negotiation ?? []).some((e) => e.kind === "answer"))
    .filter((r) => r.respondedAt)
    .map((r) => r.id);
  const out = new Map<string, Array<{ at: string; canDo: YesNo | null }>>();
  if (!ids.length) return out;
  const rows = await getStore()
    .list("audit_log", {
      filter: { entityId: ids, action: "supplier_request.answer" },
    })
    .catch(() => []);
  rows.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  for (const row of rows) {
    const list = out.get(row.entityId) ?? [];
    list.push({
      at: row.createdAt,
      canDo: /não faz/.test(row.summary) ? "no" : "yes",
    });
    out.set(row.entityId, list);
  }
  return out;
}

/**
 * O fornecedor dono da solicitação vê a foto do item dela (o documento é
 * interno: sem isto só a Wellmix abriria).
 */
export async function supplierSeesRequestPhoto(
  user: User,
  documentId: string,
): Promise<boolean> {
  if (user.role !== "supplier" || !user.partyId) return false;
  try {
    const rows = await getStore().list("supplier_requests", {
      filter: { supplierId: partyFilter(user) },
    });
    return rows.some((r) => r.item?.photoDocumentId === documentId);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------------ */
/* Resposta do fornecedor                                                    */
/* ------------------------------------------------------------------------ */

export interface SupplierAnswerInput {
  canDo: YesNo;
  price: number | null;
  currency: SheetCurrency | null;
  moq: number | null;
  leadTimeDays: number | null;
  note: string | null;
  /** Modalidade de entrega (FOB/EXW); sem ela, a do item do booking. */
  incoterm?: SheetIncoterm | null;
  /**
   * Código do item na trading (dono, 06/12/2026; docs/ORDER_SIGNATURE.md,
   * 2e): o "Trading Code" da folha do pedido. Ausente: não muda.
   */
  tradingCode?: string | null;
}

/**
 * Resposta do fornecedor (ou registrada pela Wellmix em nome dele): se faz o
 * que foi pedido e as condições. Muda enquanto a Wellmix não decidiu.
 */
export async function answerSupplierRequest(
  user: User,
  id: string,
  input: SupplierAnswerInput,
): Promise<SupplierRequest> {
  assertScreen(user, "quotes");
  const store = getStore();
  const request = await withSchema(() => store.get("supplier_requests", id));
  if (!request || !canSee(user, request))
    throw new SupplierRequestError("not_found");
  // A resposta é do fornecedor: a Wellmix (mesmo admin) não responde por ele.
  if (isWellmix(user))
    throw new SupplierRequestError("supplier_request_supplier_only");
  // Factory só responde com a autorização da Wellmix (dono, 04/12/2026).
  {
    const { userMayAct, requestRefs } = await import("./supplier-primacy");
    if (!(await userMayAct(user, await requestRefs(request))))
      throw new SupplierRequestError("factory_not_authorized");
  }
  if (!supplierCanAnswer(request.status))
    throw new SupplierRequestError("supplier_request_closed");
  // Com contraproposta esperando: aceitar, outra proposta ou recusar.
  if (pendingProposal(request.negotiation))
    throw new SupplierRequestError("supplier_request_proposal_pending");
  if (input.canDo === "yes" && input.price === null)
    throw new SupplierRequestError("supplier_request_price_required");
  const now = new Date().toISOString();
  const incoterm =
    input.canDo === "yes"
      ? (input.incoterm ?? request.item.incoterm ?? null)
      : (input.incoterm ?? null);
  const price = input.canDo === "yes" ? input.price : null;
  // Cada resposta entra no histórico (linha do tempo, primeira e última resposta).
  const answerEvent: SupplierRequestEvent = {
    id: crypto.randomUUID(),
    at: now,
    kind: "answer",
    side: "supplier",
    byUserId: user.id,
    canDo: input.canDo,
    price,
    currency: price === null ? null : (input.currency ?? "USD"),
    moq: input.moq,
    leadTimeDays: input.leadTimeDays,
    incoterm,
    text: clip(input.note, 4000),
    onBehalf: false,
  };
  const updated = await store.update("supplier_requests", request.id, {
    status: "answered",
    supplierCanDo: input.canDo,
    supplierIncoterm: incoterm,
    negotiation: [...(request.negotiation ?? []), answerEvent].slice(-500),
    supplierPrice: input.price,
    supplierCurrency: input.price === null ? null : (input.currency ?? "USD"),
    supplierMoq: input.moq,
    supplierLeadTimeDays: input.leadTimeDays,
    supplierNote: clip(input.note, 4000),
    ...(input.tradingCode !== undefined
      ? { supplierTradingCode: clip(input.tradingCode, 60) }
      : {}),
    respondedAt: now,
    respondedByUserId: user.id,
  });
  await audit(
    user,
    "supplier_request.answer",
    "supplier_request",
    request.id,
    `Solicitação ao fornecedor nº ${request.number}: ${input.canDo === "yes" ? "faz" : "não faz"}`,
  );
  if (!isWellmix(user)) {
    const { notify } = await import("./notifications");
    await notify(
      { userIds: [request.createdByUserId] },
      {
        link: `/app/supplier-requests/${request.id}?view=item`,
        kind: "action",
        actor: "wellmix",
        text: (t) => ({
          subject: t("supplierRequests.notify.answer.subject", {
            n: request.number,
          }),
          body: t(
            input.canDo === "yes"
              ? "supplierRequests.notify.answer.yes"
              : "supplierRequests.notify.answer.no",
            { n: request.number },
          ),
        }),
      },
    ).catch((error) => console.error("notify(supplier_request.answer)", error));
  }
  return updated;
}

/* ------------------------------------------------------------------------ */
/* Decisão da Wellmix                                                        */
/* ------------------------------------------------------------------------ */

export async function decideSupplierRequest(
  user: User,
  id: string,
  decision: "approved" | "declined" | "cancelled",
  note: string | null,
): Promise<SupplierRequest> {
  assertWellmix(user);
  assertScreen(user, "quotes");
  assertCan(user, "supplierRequest.decide");
  const store = getStore();
  const request = await withSchema(() => store.get("supplier_requests", id));
  if (!request) throw new SupplierRequestError("not_found");
  if (
    !supplierRequestDecisions(
      request.status,
      request.supplierCanDo,
      !!pendingProposal(request.negotiation),
    ).includes(decision)
  )
    throw new SupplierRequestError("supplier_request_decision_invalid");
  return writeDecision(user, request, decision, note);
}

/** Grava a decisão da Wellmix, com auditoria e aviso ao fornecedor. */
export async function writeDecision(
  user: User,
  request: SupplierRequest,
  decision: "approved" | "declined" | "cancelled",
  note: string | null,
): Promise<SupplierRequest> {
  const store = getStore();
  const decidedAt = new Date().toISOString();
  // Aprovada: abre a amostragem (o responsável envia fotos e vídeos de uma
  // amostra; docs/SUPPLIER_SAMPLING.md).
  const { samplingOnApproval, samplingRequired } =
    await import("@/lib/supplier-request-sampling");
  const updated = await store.update("supplier_requests", request.id, {
    status: decision,
    decidedAt,
    decidedByUserId: user.id,
    decisionNote: clip(note, 500),
    // Só com "Necessita amostragem" (dono, 27/11/2026).
    ...(decision === "approved" && samplingRequired(request)
      ? // O que ele já adiantou (ou veio aprovado da cotação) segue valendo.
        { sampling: samplingOnApproval(request.sampling, decidedAt, user.id) }
      : {}),
  });
  await audit(
    user,
    `supplier_request.${decision}`,
    "supplier_request",
    request.id,
    `Solicitação ao fornecedor nº ${request.number}: ${request.status} → ${decision}`,
    { status: request.status },
    { status: decision },
  );
  const { notify } = await import("./notifications");
  await notify(
    { role: "supplier", partyId: request.supplierId },
    {
      link: `/app/supplier-requests/${request.id}`,
      kind: decision === "approved" ? "done" : "info",
      actor: null,
      text: (t) => ({
        subject: t(`supplierRequests.notify.${decision}.subject`, {
          n: request.number,
        }),
        body: t(`supplierRequests.notify.${decision}.body`, {
          n: request.number,
        }),
      }),
    },
  ).catch((error) => console.error("notify(supplier_request.decide)", error));
  if (decision === "approved") {
    const { notifySamplingOpened } =
      await import("./supplier-request-sampling");
    await notifySamplingOpened(updated);
  }
  return updated;
}

/* ---- Solicitações ligadas (docs/SUPPLIER_REQUESTS.md, "Solicitações ligadas") ---- */

/**
 * Ligadas: as solicitações do item e das alternativas dele, nos dois
 * sentidos (a do item lista a outra como alternativa, ou a outra lista o
 * item). Só a Wellmix vê. A própria e as da mesma solicitação com vários
 * produtos ficam fora.
 */
export interface LinkedSupplierRequest {
  request: SupplierRequest;
  supplier: Party | null;
  /** Nº da ligada aprovada que pede resposta: continuar negociando ou recusar. */
  askedBy: number | null;
}

function linkedTo(a: SupplierRequest, b: SupplierRequest): boolean {
  if (a.id === b.id || a.bookingItemId === b.bookingItemId) return false;
  return (
    (a.alternativeItemIds ?? []).includes(b.bookingItemId) ||
    (b.alternativeItemIds ?? []).includes(a.bookingItemId)
  );
}

/**
 * A ligada aprovada que ainda espera a resposta desta (aprovada depois do
 * último "continuar negociando"), ou nulo. Só pergunta à que está em
 * andamento.
 */
export function linkedApprovalAsking(
  request: SupplierRequest,
  linked: SupplierRequest[],
): SupplierRequest | null {
  if (!supplierRequestActive(request.status)) return null;
  const kept =
    (request.negotiation ?? [])
      .filter((e) => e.kind === "keep")
      .map((e) => e.at)
      .sort()
      .at(-1) ?? "";
  return (
    linked
      .filter(
        (o) =>
          o.status === "approved" &&
          !!o.decidedAt &&
          o.decidedAt > kept &&
          linkedTo(request, o),
      )
      .sort((x, y) => (x.decidedAt! < y.decidedAt! ? 1 : -1))[0] ?? null
  );
}

async function allLinkable(): Promise<SupplierRequest[]> {
  return getStore().list("supplier_requests");
}

export async function linkedSupplierRequests(
  user: User,
  request: SupplierRequest,
): Promise<LinkedSupplierRequest[]> {
  if (!isWellmix(user)) return [];
  const all = await allLinkable();
  const linked = all.filter((o) => linkedTo(request, o));
  if (!linked.length) return [];
  const supplierIds = [...new Set(linked.map((o) => o.supplierId))];
  const parties = await getStore().list("parties", {
    filter: { id: supplierIds },
  });
  const byId = new Map(parties.map((p) => [p.id, p]));
  return linked
    .sort((a, b) => a.number - b.number)
    .map((o) => ({
      request: o,
      supplier: byId.get(o.supplierId) ?? null,
      askedBy:
        linkedApprovalAsking(
          o,
          all.filter((x) => linkedTo(o, x)),
        )?.number ?? null,
    }));
}

/** A ligada aprovada que pergunta a esta solicitação (para o aviso no topo). */
export async function linkedApprovalFor(
  user: User,
  request: SupplierRequest,
): Promise<SupplierRequest | null> {
  if (!isWellmix(user) || !supplierRequestActive(request.status)) return null;
  const all = await allLinkable();
  return linkedApprovalAsking(
    request,
    all.filter((o) => linkedTo(request, o)),
  );
}

/**
 * Resposta da Wellmix depois de aprovar uma ligada: continuar negociando
 * esta (fica um passo "keep" no histórico, só da Wellmix) ou recusá-la (vai
 * para Recusada, mesmo antes da resposta do fornecedor).
 */
export async function resolveLinkedRequest(
  user: User,
  id: string,
  choice: "keep" | "decline",
): Promise<SupplierRequest> {
  assertWellmix(user);
  assertScreen(user, "quotes");
  assertCan(user, "supplierRequest.decide");
  const store = getStore();
  const request = await withSchema(() => store.get("supplier_requests", id));
  if (!request) throw new SupplierRequestError("not_found");
  const approved = await linkedApprovalFor(user, request);
  if (!approved)
    throw new SupplierRequestError("supplier_request_linked_nothing");
  if (choice === "decline")
    return writeDecision(
      user,
      request,
      "declined",
      `Alternativa aprovada: solicitação nº ${approved.number}`,
    );
  const keep: SupplierRequestEvent = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    kind: "keep",
    side: "wellmix",
    byUserId: user.id,
    text: `Alternativa aprovada: solicitação nº ${approved.number}`,
  };
  const updated = await store.update("supplier_requests", request.id, {
    negotiation: [...(request.negotiation ?? []), keep].slice(-500),
  });
  await audit(
    user,
    "supplier_request.keep",
    "supplier_request",
    request.id,
    `Solicitação ao fornecedor nº ${request.number}: continua em negociação depois da aprovação da nº ${approved.number}`,
  );
  return updated;
}
