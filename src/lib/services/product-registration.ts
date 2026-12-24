import { ownsUser } from "@/lib/auth/profile-view";
import "server-only";
import { lockDueAt } from "@/lib/registration-lock";

import {
  ForbiddenError,
  assertWellmix,
  isAdmin,
  isWellmix,
} from "@/lib/auth/permissions";
import { assertScreen, canOpen } from "@/lib/auth/screens";
import {
  getStore,
  type BookingItem,
  type BookingLock,
  type BookingLot,
  type Party,
  type Product,
  type ProductLine,
  type SupplierRequest,
  type SupplierRequestRegistration,
  type RegistrationChatMessage,
  type User,
} from "@/lib/db";
import { normalizeNcm } from "@/lib/fiscal";
import { capacityMlOf } from "@/lib/product-features";
import { itemTypeKey } from "@/lib/booking-locks";
import {
  OFF,
  REGISTRATION_FIELDS,
  applySimilar,
  cleanValues,
  layoutCodeOnly,
  freeTextNames,
  matchMultiNames,
  normalizeOptions,
  MULTI_NAME_SEPARATOR,
  CREATE_DEFAULTS,
  NEVER_SEND,
  productM3,
  subTabCodes,
  subTabDiff,
  volumePayloads,
  groupPath,
  leafGroups,
  similarCandidates,
  valuesFromSankhyaRow,
  nameKey,
  fixedName,
  labelKey,
  matchOption,
  type GroupNode,
  type GroupPath,
  invalidFields,
  isColumnName,
  mergeValues,
  missingRequired,
  prefillValues,
  productPatch,
  registrationCompleteness,
  registrationState,
  resolveColumns,
  sankhyaPayload,
  childValues,
  registrationField,
  variationDescription,
  VARIANT_FIELDS,
  type ColumnResolution,
  type ProductDictionary,
  type RegistrationSource,
  type RegistrationState,
  type RegistrationCompleteness,
  type RegistrationValues,
} from "@/lib/product-registration";
import {
  NCM_FISCAL_COLUMNS,
  ncmDigits,
  ncmFiscalFrom,
  ncmFiscalNote,
  ncmFiscalQuery,
  type NcmFiscal,
} from "@/lib/ncm-fiscal";
import { groupParents, type GroupParentTuple } from "@/lib/sankhya-registry";
import { audit } from "./audit";
import { familyIndex } from "./families";
import type { FamilyIndex } from "@/lib/families";
import { rulesOfFamily } from "@/lib/family-rules";
import {
  readLookupSources,
  registrationLookups,
  type ListKind,
  type RegistrationLookups,
} from "./sankhya-lookups";

/*
 * Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): a
 * etapa depois da Cotação, numa tela própria. O produto da cotação aprovada
 * (o que veio do book) ganha o cadastro completo do Sankhya no portal, com o
 * que o processo juntou já preenchido, e vai ao Sankhya pela API.
 *
 * Quem cadastra: a Wellmix com a tela Produtos (Cadastros). Associar a um
 * produto que já existe, liberar na vitrine e o CODPROD digitado continuam
 * com as regras de antes (supplier-request-product.ts).
 */

export class ProductRegistrationError extends Error {
  constructor(
    code: string,
    /** Campos apontados na tela (data-field-error). */
    readonly fields: string[] = [],
  ) {
    super(code);
  }
}

const DICTIONARY_KEY = "sankhya.productDictionary";
const OVERRIDES_KEY = "sankhya.productFieldMap";
const DICTIONARY_TTL_MS = 12 * 60 * 60 * 1000;

export function assertRegistration(user: User) {
  assertWellmix(user);
  assertScreen(user, "productRegistration");
}

/** Quem cadastra: a equipe da Wellmix com a tela Cadastrar produto. */
export const canRegister = (user: User) =>
  isWellmix(user) && canOpen(user, "productRegistration");

async function settings() {
  return import("@/lib/integrations/sankhya-settings");
}

export async function readProductDictionary(): Promise<ProductDictionary | null> {
  const { readSetting } = await settings();
  return readSetting<ProductDictionary>(DICTIONARY_KEY);
}

export async function readFieldOverrides(): Promise<Record<string, string>> {
  const { readSetting } = await settings();
  return (await readSetting<Record<string, string>>(OVERRIDES_KEY)) ?? {};
}

/* ------------------------------------------------------------------------ */
/* Dicionário do Sankhya (TDDCAM e TDDOPC da TGFPRO)                         */
/* ------------------------------------------------------------------------ */

const text = (v: unknown) => (v == null ? "" : String(v).trim());

/**
 * Lê do Sankhya os campos da TGFPRO (nome, descrição e tipo) e as opções dos
 * campos de lista, e guarda no portal: a tela e o envio usam a cópia (o
 * dicionário muda pouco). Sem o Sankhya, recusa com o código dele.
 */
export async function loadProductDictionary(
  user: User,
): Promise<ProductDictionary> {
  assertRegistration(user);
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const fields = await executeQuery(
    "SELECT NUCAMPO, NOMECAMPO, DESCRCAMPO, TIPCAMPO FROM TDDCAM WHERE NOMETAB = 'TGFPRO' ORDER BY NOMECAMPO",
  );
  const options: ProductDictionary["options"] = {};
  try {
    const rows = await executeQuery(
      "SELECT C.NOMECAMPO, O.VALOR, O.OPCAO FROM TDDOPC O JOIN TDDCAM C ON C.NUCAMPO = O.NUCAMPO WHERE C.NOMETAB = 'TGFPRO' ORDER BY C.NOMECAMPO, O.VALOR",
    );
    for (const r of rows.rows) {
      const column = text(r.NOMECAMPO).toUpperCase();
      const value = text(r.VALOR);
      if (!column || !value) continue;
      (options[column] ??= []).push({
        value,
        label: text(r.OPCAO) || value,
      });
    }
  } catch (error) {
    // Sem as opções, os campos de lista vão com o texto digitado.
    console.error("[product-registration] TDDOPC", error);
  }
  const dictionary: ProductDictionary = {
    loadedAt: new Date().toISOString(),
    fields: fields.rows
      .map((r) => ({
        column: text(r.NOMECAMPO).toUpperCase(),
        label: text(r.DESCRCAMPO),
        type: text(r.TIPCAMPO) || null,
      }))
      .filter((x) => isColumnName(x.column)),
    options,
  };
  const { writeSetting } = await settings();
  await writeSetting(DICTIONARY_KEY, dictionary);
  await audit(
    user,
    "product_registration.dictionary",
    "settings",
    DICTIONARY_KEY,
    `Campos da TGFPRO lidos do Sankhya: ${dictionary.fields.length}`,
  );
  return dictionary;
}

/** De-para escolhido pelo administrador (coluna ou "-" para não enviar). */
export async function saveFieldOverrides(
  user: User,
  raw: Record<string, string>,
): Promise<number> {
  assertRegistration(user);
  if (!isAdmin(user))
    throw new ProductRegistrationError("registration_admin_only");
  const out: Record<string, string> = {};
  const bad: string[] = [];
  for (const field of REGISTRATION_FIELDS) {
    const v = (raw[field.id] ?? "").trim().toUpperCase();
    if (!v) continue;
    if (v === OFF || isColumnName(v)) out[field.id] = v;
    else bad.push(`map.${field.id}`);
  }
  if (bad.length)
    throw new ProductRegistrationError("registration_column_invalid", bad);
  const before = await readFieldOverrides();
  const { writeSetting } = await settings();
  await writeSetting(OVERRIDES_KEY, out);
  await audit(
    user,
    "product_registration.field_map",
    "settings",
    OVERRIDES_KEY,
    `De-para do cadastro de produto: ${Object.keys(out).length} campo(s)`,
    before,
    out,
  );
  return Object.keys(out).length;
}

/* ------------------------------------------------------------------------ */
/* Lista                                                                     */
/* ------------------------------------------------------------------------ */

export interface RegistrationRow {
  request: SupplierRequest;
  product: Product | null;
  supplierName: string | null;
  lotNumber: number | null;
  state: RegistrationState;
  /** Nome do produto (o do cadastro, o gravado no rascunho ou o do item). */
  name: string;
}

/** A cotação passa por aqui: veio do book ou criou o produto nesta etapa. */
const listed = (r: SupplierRequest) =>
  r.status === "approved" &&
  (!!r.bookingItemId || r.productAction === "created");

export async function listRegistrations(
  user: User,
  tab: "open" | "done",
): Promise<RegistrationRow[]> {
  assertRegistration(user);
  const store = getStore();
  let requests: SupplierRequest[];
  try {
    requests = (
      await store.list("supplier_requests", { filter: { status: "approved" } })
    ).filter(listed);
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const productIds = [
    ...new Set(requests.map((r) => r.productId).filter(Boolean)),
  ] as string[];
  const supplierIds = [...new Set(requests.map((r) => r.supplierId))];
  const lotIds = [
    ...new Set(requests.map((r) => r.bookingLotId).filter(Boolean)),
  ];
  const [products, suppliers, lots] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : [],
    supplierIds.length
      ? store.list("parties", { filter: { id: supplierIds } })
      : [],
    lotIds.length ? store.list("booking_lots", { filter: { id: lotIds } }) : [],
  ]);
  const productOf = new Map(products.map((p) => [p.id, p]));
  const supplierOf = new Map(suppliers.map((p) => [p.id, p]));
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  return requests
    .map((r): RegistrationRow => {
      const product = r.productId ? (productOf.get(r.productId) ?? null) : null;
      return {
        request: r,
        product,
        supplierName: supplierOf.get(r.supplierId)?.name ?? null,
        lotNumber: lotOf.get(r.bookingLotId)?.number ?? null,
        state: registrationState({
          productId: r.productId ?? null,
          sankhyaCode: product?.sankhyaCode ?? null,
        }),
        name:
          product?.name ??
          r.registration?.values.descrPt ??
          r.item.productName ??
          r.item.description ??
          r.item.factoryItemCode ??
          "—",
      };
    })
    .filter((row) => (tab === "done") === (row.state === "done"))
    .sort((a, b) => b.request.number - a.request.number);
}

/* ------------------------------------------------------------------------ */
/* Lista com os dados do item, a completude e o prazo (dono, 27/11/2026)     */
/* ------------------------------------------------------------------------ */

export interface RegistrationOverviewRow extends RegistrationRow {
  /** Foto do item (a do book). */
  photoId: string | null;
  factoryCode: string | null;
  variation: string | null;
  /** Peças por embalagem da cotação de um SKU (1 = a unitária). */
  units: number;
  quantity: number;
  /** Condições combinadas na cotação (o preço só com "Ver preço de compra"). */
  price: number | null;
  currency: string | null;
  incoterm: string | null;
  ncm: string | null;
  completeness: RegistrationCompleteness;
  /** Quem cuida: quem gravou o rascunho por último ou, antes, o GP do book. */
  responsible: { name: string; kind: "saved" | "owner" | "locked" } | null;
  /** Desde quando o cadastro corre (amostra aprovada ou cotação aprovada). */
  sinceAt: string | null;
  /** Prazo: desde + o prazo do cadastro (Configurações, "Cadastro e fiscal"). */
  dueAt: string | null;
  late: boolean;
}

export interface RegistrationOverview {
  rows: RegistrationOverviewRow[];
  /** Uma linha por consulta (dono, 06/12/2026): a lista do passo. */
  inquiries: RegistrationInquiryRow[];
  /** A consulta aberta (`inquiry`), com os produtos dela em `rows`. */
  inquiry: RegistrationInquiryRow | null;
  /** Quantas consultas têm algo a cadastrar e quantas já estão todas cadastradas. */
  inquiryCounts: { open: number; done: number };
  /** Os números do passo (sempre das em aberto) e quantas já estão feitas. */
  kpis: {
    open: number;
    toRegister: number;
    waitingSample: number;
    toSend: number;
    late: number;
    done: number;
    /** Média da completude das em aberto. */
    averagePercent: number;
    /** Em aberto com algum obrigatório faltando. */
    missingRequired: number;
  };
  /** Os campos que mais faltam nas em aberto (os 6 primeiros). */
  topMissing: Array<{ id: string; n: number }>;
  slaDays: number;
}

/* ------------------------------------------------------------------------ */
/* Nível da consulta (dono, 06/12/2026)                                      */
/* ------------------------------------------------------------------------ */

/**
 * A consulta de onde o produto veio: os produtos abertos juntos para o mesmo
 * fornecedor têm o mesmo `batchId` (a Consulta, `/app/supplier-requests/<id>`);
 * a antiga, sem `batchId`, é a própria solicitação.
 */
export const registrationInquiryKey = (r: SupplierRequest): string =>
  r.batchId || r.id;

/** Próxima ação do produto no cadastro, numa palavra para a coluna. */
export type RegistrationNextAction =
  "complete" | "register" | "send" | "wait_sample";

export function registrationNextAction(row: {
  state: RegistrationState;
  completeness: { missingRequired: string[] };
}): RegistrationNextAction | null {
  if (row.state === "waiting_sample") return "wait_sample";
  if (row.state === "to_send") return "send";
  if (row.state === "to_register")
    return row.completeness.missingRequired.length ? "complete" : "register";
  return null;
}

const NEXT_ACTION_ORDER: RegistrationNextAction[] = [
  "complete",
  "register",
  "send",
  "wait_sample",
];

export interface RegistrationInquiryRow {
  key: string;
  /** A solicitação que abre a Consulta (a de menor número de item). */
  requestId: string;
  requestIds: string[];
  number: number;
  supplierName: string | null;
  bookingLotId: string | null;
  lotNumber: number | null;
  origin: "book" | "quote";
  /** Produtos da consulta nesta tela (em aberto + cadastrados). */
  products: number;
  registered: number;
  /** Completude somada dos produtos em aberto (ou de todos, sem aberto). */
  completeness: { done: number; total: number; percent: number };
  /** O campo obrigatório (ou, sem ele, o campo) que mais falta nos em aberto. */
  topMissing: { id: string; n: number } | null;
  /** Quem cuida do produto de prazo mais curto. */
  responsible: string | null;
  dueAt: string | null;
  late: boolean;
  /** A próxima ação mais urgente e em quantos produtos. */
  nextAction: { kind: RegistrationNextAction; n: number } | null;
  /**
   * O produto onde fazer a próxima ação (o de prazo mais curto entre os que
   * a têm): o botão da coluna Próxima ação leva direto a ele (dono,
   * 15/12/2026).
   */
  nextRequestId: string | null;
}

/**
 * Agrupa as linhas por consulta: `rows` são as linhas já ricas que entram na
 * lista e `all` todas as do passo (para "Cadastrados x de y").
 */
export function registrationInquiries(
  rows: RegistrationOverviewRow[],
  all: RegistrationRow[],
): RegistrationInquiryRow[] {
  const groups = new Map<string, RegistrationOverviewRow[]>();
  for (const row of rows) {
    const key = registrationInquiryKey(row.request);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const totals = new Map<string, { total: number; done: number }>();
  for (const row of all) {
    const key = registrationInquiryKey(row.request);
    const t = totals.get(key) ?? { total: 0, done: 0 };
    t.total += 1;
    if (row.state === "done") t.done += 1;
    totals.set(key, t);
  }
  return [...groups.entries()]
    .map(([key, list]): RegistrationInquiryRow => {
      const first = list[0].request;
      const open = list.filter((r) => r.state !== "done");
      const base = open.length ? open : list;
      const done = base.reduce((s, r) => s + r.completeness.filled, 0);
      const total = base.reduce((s, r) => s + r.completeness.total, 0);
      const count = new Map<string, number>();
      const required = new Map<string, number>();
      for (const r of open) {
        for (const id of r.completeness.missing)
          count.set(id, (count.get(id) ?? 0) + 1);
        for (const id of r.completeness.missingRequired)
          required.set(id, (required.get(id) ?? 0) + 1);
      }
      const top = [...(required.size ? required : count).entries()].sort(
        (a, b) => b[1] - a[1],
      )[0];
      const dated = open
        .filter((r) => r.dueAt)
        .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!));
      const actions = new Map<RegistrationNextAction, number>();
      for (const r of open) {
        const a = registrationNextAction(r);
        if (a) actions.set(a, (actions.get(a) ?? 0) + 1);
      }
      const next = NEXT_ACTION_ORDER.find((a) => actions.has(a));
      const nextRow = next
        ? (dated.find((r) => registrationNextAction(r) === next) ??
          open.find((r) => registrationNextAction(r) === next))
        : undefined;
      const t = totals.get(key) ?? { total: list.length, done: 0 };
      return {
        key,
        requestId: first.id,
        requestIds: list.map((r) => r.request.id),
        number: first.number,
        supplierName: list[0].supplierName,
        bookingLotId: first.bookingLotId || null,
        lotNumber: list[0].lotNumber,
        origin: first.bookingItemId ? "book" : "quote",
        products: t.total,
        registered: t.done,
        completeness: {
          done,
          total,
          percent: total ? Math.floor((done / total) * 100) : 0,
        },
        topMissing: top ? { id: top[0], n: top[1] } : null,
        responsible: (dated[0] ?? open[0] ?? list[0]).responsible?.name ?? null,
        dueAt: dated[0]?.dueAt ?? null,
        late: open.some((r) => r.late),
        nextAction: next ? { kind: next, n: actions.get(next)! } : null,
        nextRequestId: nextRow?.request.id ?? null,
      };
    })
    .sort((a, b) => b.number - a.number);
}

/**
 * A lista Cadastrar produto com o que já temos de cada item (dono,
 * 27/11/2026): a foto, o código da fábrica, a variação, a quantidade, as
 * condições combinadas e o NCM; a completude do cadastro pelos mesmos
 * valores da tela (o que o processo preencheu e o rascunho); quem cuida e o
 * prazo, contado da amostra aprovada (ou da aprovação, sem amostragem) com o
 * prazo "Cadastro e fiscal" das Configurações (`purchaseRegistrationSlaDays`).
 */
export async function registrationOverview(
  user: User,
  tab: "open" | "done",
  now = new Date(),
  opts: { inquiry?: string | null } = {},
): Promise<RegistrationOverview> {
  const [open, done] = await Promise.all([
    listRegistrations(user, "open"),
    listRegistrations(user, "done"),
  ]);
  const store = getStore();
  const { getSettings } = await import("@/lib/settings");
  const { agreedConditions } = await import("./supplier-request-product");
  const settings = await getSettings();
  const slaDays = settings.purchaseRegistrationSlaDays;
  // Pre-order travada (dono, 16/12/2026): as horas de cada produto.
  const lockHours = settings.registrationLockSlaHours;
  const all = [...open, ...done];
  const itemIds = [
    ...new Set(all.map((r) => r.request.bookingItemId).filter(Boolean)),
  ];
  const lotIds = [
    ...new Set(all.map((r) => r.request.bookingLotId).filter(Boolean)),
  ];
  const [items, lots] = await Promise.all([
    itemIds.length
      ? store.list("booking_items", { filter: { id: itemIds } })
      : ([] as BookingItem[]),
    lotIds.length
      ? store.list("booking_lots", { filter: { id: lotIds } })
      : ([] as BookingLot[]),
  ]);
  const itemOf = new Map(items.map((i) => [i.id, i]));
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  const partyIds = [
    ...new Set([
      ...all.map((r) => r.request.supplierId),
      ...lots.map((l) => l.supplierId).filter((x): x is string => !!x),
    ]),
  ];
  const userIds = [
    ...new Set(
      all
        .flatMap((r) => [
          r.request.registration?.savedByUserId,
          r.request.registrationLock?.userId,
          lotOf.get(r.request.bookingLotId)?.ownerUserId,
          r.request.createdByUserId,
        ])
        .filter((x): x is string => !!x),
    ),
  ];
  const [parties, users] = await Promise.all([
    partyIds.length
      ? store.list("parties", { filter: { id: partyIds } })
      : ([] as Party[]),
    userIds.length
      ? store.list("users", { filter: { id: userIds } })
      : ([] as User[]),
  ]);
  const partyOf = new Map(parties.map((p) => [p.id, p]));
  const userOf = new Map(users.map((u) => [u.id, u]));

  const enrich = async (
    row: RegistrationRow,
  ): Promise<RegistrationOverviewRow> => {
    const r = row.request;
    const item = r.bookingItemId ? (itemOf.get(r.bookingItemId) ?? null) : null;
    const lot = r.bookingLotId ? (lotOf.get(r.bookingLotId) ?? null) : null;
    const supplier = partyOf.get(r.supplierId) ?? null;
    const factory = lot?.supplierId
      ? (partyOf.get(lot.supplierId) ?? null)
      : null;
    const prefill = prefillValues(
      await prefillSource(r, item, lot, supplier, factory),
    );
    const values = withBookLine(
      mergeValues(prefill, r.registration?.values ?? null),
      lot,
    );
    const deal = agreedConditions(r);
    const savedBy = r.registration?.savedByUserId
      ? userOf.get(r.registration.savedByUserId)
      : null;
    const owner = userOf.get(lot?.ownerUserId ?? r.createdByUserId) ?? null;
    // O prazo corre da aprovação da cotação: o cadastro não espera a
    // amostra (dono, 10/12/2026).
    const running = row.state === "to_register" || row.state === "to_send";
    const readyAt = !running ? null : (r.decidedAt ?? r.createdAt);
    // Com a Pre-order travada, quem travou cuida, e cada produto tem as
    // horas das Configurações desde a trava (ou desde que ficou pronto).
    const lock = running ? (r.registrationLock ?? null) : null;
    const holder = lock ? (userOf.get(lock.userId) ?? null) : null;
    const sinceAt =
      lock && readyAt
        ? new Date(
            Math.max(Date.parse(lock.lockedAt), Date.parse(readyAt)),
          ).toISOString()
        : readyAt;
    const dueAt = !sinceAt
      ? null
      : lock
        ? lockDueAt(lock.lockedAt, readyAt, lockHours)
        : new Date(Date.parse(sinceAt) + slaDays * 86_400_000).toISOString();
    return {
      ...row,
      photoId: r.item.photoDocumentId ?? null,
      factoryCode: r.item.factoryItemCode ?? null,
      variation: r.variant?.variation ?? null,
      units: Math.max(1, r.variant?.units ?? 1),
      quantity: r.quantity,
      price: deal.price ?? null,
      currency: deal.currency ?? null,
      incoterm: deal.incoterm ?? null,
      ncm: values.ncm?.trim() || null,
      completeness: registrationCompleteness(values),
      responsible: holder
        ? { name: holder.name, kind: "locked" }
        : savedBy
          ? { name: savedBy.name, kind: "saved" }
          : owner
            ? { name: owner.name, kind: "owner" }
            : null,
      sinceAt,
      dueAt,
      late: !!dueAt && Date.parse(dueAt) < now.getTime(),
    };
  };
  const openRows = await Promise.all(open.map(enrich));
  // Nível da consulta (dono, 06/12/2026): com `inquiry`, os produtos daquela
  // consulta (em aberto e cadastrados); sem, os da aba.
  const inquiryKey = opts.inquiry
    ? (all.find(
        (r) =>
          r.request.id === opts.inquiry ||
          registrationInquiryKey(r.request) === opts.inquiry,
      )?.request ?? null)
    : null;
  const key = inquiryKey ? registrationInquiryKey(inquiryKey) : null;
  const ofKey = (r: RegistrationRow) =>
    registrationInquiryKey(r.request) === key;
  const rows = key
    ? [
        ...openRows.filter(ofKey),
        ...(await Promise.all(done.filter(ofKey).map(enrich))),
      ]
    : tab === "done"
      ? await Promise.all(done.map(enrich))
      : openRows;
  const openKeys = new Set(
    openRows.map((r) => registrationInquiryKey(r.request)),
  );
  const inquiries = key
    ? registrationInquiries(rows, all)
    : registrationInquiries(
        tab === "done"
          ? rows.filter((r) => !openKeys.has(registrationInquiryKey(r.request)))
          : openRows,
        all,
      );
  const doneInquiries = new Set(
    done
      .map((r) => registrationInquiryKey(r.request))
      .filter((k) => !openKeys.has(k)),
  ).size;
  const missingCount = new Map<string, number>();
  for (const row of openRows)
    for (const id of row.completeness.missing)
      missingCount.set(id, (missingCount.get(id) ?? 0) + 1);
  return {
    rows,
    inquiries,
    inquiry: key ? (inquiries[0] ?? null) : null,
    inquiryCounts: { open: openKeys.size, done: doneInquiries },
    kpis: {
      open: openRows.length,
      toRegister: openRows.filter((x) => x.state === "to_register").length,
      waitingSample: openRows.filter((x) => x.state === "waiting_sample")
        .length,
      toSend: openRows.filter((x) => x.state === "to_send").length,
      late: openRows.filter((x) => x.late).length,
      done: done.length,
      averagePercent: openRows.length
        ? Math.floor(
            openRows.reduce((s, x) => s + x.completeness.percent, 0) /
              openRows.length,
          )
        : 0,
      missingRequired: openRows.filter(
        (x) => x.completeness.missingRequired.length > 0,
      ).length,
    },
    topMissing: [...missingCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, n]) => ({ id, n })),
    slaDays,
  };
}

/** Pendências "Cadastrar o produto": amostra aprovada e sem produto. */
export async function registrationTaskRows(): Promise<SupplierRequest[]> {
  const store = getStore();
  let rows: SupplierRequest[];
  try {
    rows = await store.list("supplier_requests", {
      filter: { status: "approved" },
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  // Com ou sem a amostra (dono, 10/12/2026): aprovado, já é para cadastrar.
  return rows.filter((r) => !!r.bookingItemId && !r.productId);
}

/* ------------------------------------------------------------------------ */
/* A tela de um produto                                                      */
/* ------------------------------------------------------------------------ */

/** Um Grupo do Sankhya na lista, com os níveis acima dele. */
export interface GroupChoice {
  /** O valor gravado: o CODGRUPOPROD (ou o id da linha do portal, sem o Sankhya). */
  value: string;
  path: GroupPath;
}

export interface RegistrationContext {
  request: SupplierRequest;
  item: BookingItem | null;
  lot: BookingLot | null;
  supplier: Party | null;
  /** A Factory do book (pode ser o próprio Supplier). */
  factory: Party | null;
  product: Product | null;
  lines: ProductLine[];
  values: RegistrationValues;
  /** O que o processo preencheu (sem o rascunho): base do "semelhante". */
  prefill: RegistrationValues;
  columns: Record<string, ColumnResolution>;
  dictionary: ProductDictionary | null;
  overrides: Record<string, string>;
  state: RegistrationState;
  /** Foto do produto na balança (amostra ou ficha da cotação), se houver. */
  photoDocumentIds: string[];
  /**
   * A arte da Wellmix do SKU (Seleção de itens), à vista ao lado da foto
   * (dono, 10/12/2026).
   */
  artDocumentId: string | null;
  /**
   * O vídeo do item do book (dono, 11/12/2026): ao lado da arte; quem
   * cadastra precisa assisti-lo inteiro (`videoWatched`).
   */
  videoDocumentId: string | null;
  videoWatched: boolean;
  /** Listas do Sankhya (linha, embalagem, unidades, marcas, país). */
  lookups: RegistrationLookups;
  lookupSources: Partial<Record<ListKind, string>>;
  /**
   * Grupos para escolher: os do último nível da árvore do Sankhya; sem ela,
   * as linhas do portal (`fromSankhya` falso).
   */
  groups: GroupChoice[];
  groupsFromSankhya: boolean;
  /**
   * Criar Grupo, Cód. da Linha e Layout no Sankhya pela própria tela (dono,
   * 01/12/2026): os níveis de cima do grupo e se dá para criar agora.
   */
  registry: { parents: GroupParentTuple[]; canCreate: boolean };
  /**
   * A Família do book e as Categorias do grupo dela (códigos do Sankhya),
   * para o aviso de divergência.
   */
  family: { name: string; categories: string[] } | null;
  /**
   * O Gerente de Produto do cabeçalho (dono, 30/11/2026), sem edição: o do
   * produto que já existe ou o de quem travou o book.
   */
  manager: RegistrationManager;
  /** A conversa com o GP (coluna à direita). */
  chat: RegistrationChatMessage[];
  /** O GP sem a tela Cadastrar produto: só consulta e conversa. */
  readOnly: boolean;
  /**
   * Produto pai com as variações (dono, 11/12/2026): os filhos (um por
   * variação, este incluído) quando o item da consulta tem mais de uma;
   * nulo no produto sem variações.
   */
  variants: RegistrationVariantRow[] | null;
}

/** Um produto filho (uma variação) no cadastro pelo produto pai. */
export interface RegistrationVariantRow {
  request: SupplierRequest;
  product: Product | null;
  state: RegistrationState;
  variation: string;
  /** O Pantone digitado na Seleção. */
  selectionPantone: string | null;
  /** Só a cor solicitada e o Pantone (códigos e nomes), já achados na lista. */
  values: RegistrationValues;
}

/** De onde veio o GP do cabeçalho. */
export type ManagerSource = "product" | "lock" | "request" | null;

export interface RegistrationManager {
  /** O login do GP (para a conversa), quando é uma pessoa do portal. */
  userId: string | null;
  /** O nome como veio (do login ou do produto). */
  name: string | null;
  /** O valor que vai ao Sankhya (opção da lista de GPs); nulo fora dela. */
  value: string | null;
  source: ManagerSource;
}

/** O mais frequente de uma lista (empate: o primeiro). */
function mostCommon(values: Array<string | null | undefined>): string | null {
  const count = new Map<string, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  let best: string | null = null;
  let n = 0;
  for (const [v, c] of count)
    if (c > n) {
      best = v;
      n = c;
    }
  return best;
}

async function prefillSource(
  request: SupplierRequest,
  item: BookingItem | null,
  lot: BookingLot | null,
  supplier: Party | null,
  factory: Party | null,
): Promise<RegistrationSource> {
  const store = getStore();
  const { agreedConditions } = await import("./supplier-request-product");
  const it = request.item;
  const deal = agreedConditions(request);
  // País e porto: os dos outros produtos do mesmo fornecedor no Sankhya.
  const siblings = supplier
    ? await store
        .list("products", { filter: { supplierId: supplier.id }, limit: 200 })
        .catch(() => [] as Product[])
    : [];
  const refs = siblings.map((p) => p.sankhyaRefs ?? {});
  const owner = (await managerUser(request, lot)).user;
  // Certificações: as da família do book (Regras pela Família, dono,
  // 03/12/2026; src/lib/family-rules.ts).
  const family = lot?.familyCode
    ? ((await familyIndex()).byCode.get(lot.familyCode) ?? null)
    : null;
  const variant = request.variant ?? null;
  return {
    name: it.productName ?? it.description ?? null,
    description: it.description ?? it.productName ?? null,
    factoryCode: it.factoryItemCode,
    material: it.material,
    colors: it.colorAssortment,
    variation: variant?.variation ?? null,
    pantone: variant?.pantone ?? null,
    capacityMl: it.capacityMl,
    powerDetail: it.powerDetail,
    packageType: it.packageType,
    // A embalagem escolhida na Seleção (dono, 11/12/2026: já registrada lá);
    // a unitária é 1 peça.
    piecesPerPackage: variant ? Math.max(1, variant.units) : null,
    // Peças no display, registradas na Seleção (dono, 11/12/2026).
    piecesPerDisplay: variant?.display ?? null,
    lengthCm: it.lengthCm,
    widthCm: it.widthCm,
    heightCm: it.heightCm,
    netWeightKg: it.netWeightPcKg,
    grossWeightKg: it.grossWeightPcKg,
    masterQty: it.masterCartonQty,
    masterCbm: it.cbmPerCarton,
    innerQty: it.innerQty,
    ncm: normalizeNcm(item?.ncm) ?? null,
    leadTimeDays: deal.leadTimeDays,
    supplierName: supplier?.name ?? lot?.supplierName ?? null,
    supplierCode: supplier?.sankhyaCode ?? null,
    // A fábrica do book, pelo código dela no Sankhya (CODFAB).
    factoryName: factory?.sankhyaCode ? factory.name : null,
    factoryCode_: factory?.sankhyaCode ?? null,
    countryCode: mostCommon(
      refs.map((r) => (r.CODPAIS == null ? null : String(r.CODPAIS))),
    ),
    countryName: supplier?.country ?? null,
    portCode: mostCommon(
      refs.map((r) => (r.AD_IDPORTO == null ? null : String(r.AD_IDPORTO))),
    ),
    productManager: owner?.name ?? null,
    notes:
      [
        request.needs ? `Wellmix: ${request.needs}` : null,
        item?.purchaseSchedule
          ? `Purchase schedule: ${item.purchaseSchedule}`
          : null,
      ]
        .filter(Boolean)
        .join("\n") || null,
    certifications: family
      ? (rulesOfFamily(family).requiredCertifications ?? [])
      : [],
  };
}

/**
 * O GP de quem travou o book (dono, 30/11/2026): a trava do book ou a do tipo
 * de item dele; sem trava (já liberada), quem gravou a escolha na Seleção de
 * itens (só quem tinha a trava podia escolher os itens do book travado).
 */
async function managerUser(
  request: SupplierRequest,
  lot: BookingLot | null,
): Promise<{ user: User | null; source: ManagerSource }> {
  const store = getStore();
  let lockUserId: string | null = null;
  if (lot) {
    const locks = await store
      .list("booking_locks")
      .catch(() => [] as BookingLock[]);
    const key = itemTypeKey(lot.itemType);
    lockUserId =
      locks.find((l) => l.scope === "lot" && l.lotId === lot.id)?.userId ??
      (key
        ? locks.find((l) => l.scope === "type" && l.typeKey === key)?.userId
        : null) ??
      null;
  }
  const lockUser = lockUserId
    ? await store.get("users", lockUserId).catch(() => null)
    : null;
  if (lockUser) return { user: lockUser, source: "lock" };
  const creator = request.createdByUserId
    ? await store.get("users", request.createdByUserId).catch(() => null)
    : null;
  if (creator && !creator.partyId) return { user: creator, source: "request" };
  return { user: null, source: null };
}

/** O login pelo nome (o GP do produto vem só com o nome do Sankhya). */
async function userByName(name: string): Promise<User | null> {
  const key = labelKey(name);
  if (!key) return null;
  const users = await getStore()
    .list("users", { filter: { active: true } })
    .catch(() => [] as User[]);
  return users.find((u) => !u.partyId && labelKey(u.name) === key) ?? null;
}

/**
 * O GP do cabeçalho: com o produto já cadastrado, o GP dele (o do Sankhya ou
 * o que foi no cadastro); sem o produto, o de quem travou o book.
 */
export async function registrationManager(
  request: SupplierRequest,
  lot: BookingLot | null,
  product: Product | null,
  columns: Record<string, ColumnResolution>,
): Promise<RegistrationManager> {
  const options = columns.productManager?.options ?? [];
  const optionOf = (raw: string) =>
    options.length ? matchOption(options, raw) : raw;
  const labelOf = (value: string) =>
    options.find((o) => o.value === value)?.label ?? value;
  if (product) {
    const fromSankhya = product.sankhyaRefs?.AD_GP_RESPONSAVEL;
    const raw =
      (fromSankhya != null && String(fromSankhya).trim()) ||
      request.registration?.values?.productManager?.trim() ||
      "";
    if (raw) {
      const value = optionOf(raw);
      const name = value ? labelOf(value) : raw;
      const user = await userByName(name);
      return { userId: user?.id ?? null, name, value, source: "product" };
    }
  }
  const { user, source } = await managerUser(request, lot);
  if (!user) return { userId: null, name: null, value: null, source: null };
  return {
    userId: user.id,
    name: user.name,
    value: optionOf(user.name),
    source,
  };
}

/** O GP que vale nas gravações (o formulário não muda o GP). */
async function forcedManager(
  request: SupplierRequest,
  raw: Record<string, string>,
): Promise<Record<string, string>> {
  const store = getStore();
  const [lot, product, dictionary, overrides] = await Promise.all([
    request.bookingLotId
      ? store.get("booking_lots", request.bookingLotId).catch(() => null)
      : null,
    request.productId
      ? store.get("products", request.productId).catch(() => null)
      : null,
    readProductDictionary(),
    readFieldOverrides(),
  ]);
  const manager = await registrationManager(
    request,
    lot,
    product,
    resolveColumns(dictionary, overrides),
  );
  const out = withBookLine({ ...raw }, lot);
  if (manager.value) out.productManager = manager.value;
  else delete out.productManager;
  return out;
}

/**
 * A Linha de produto do book (dono, 17/12/2026): escolhida na capa do book,
 * vale no cadastro (o formulário não a mostra mais). Book antigo sem ela:
 * fica o que o rascunho tinha.
 */
function withBookLine<T extends Record<string, string | undefined>>(
  values: T,
  lot: BookingLot | null,
): T {
  if (!lot?.productLineCode) return values;
  return {
    ...values,
    productLine: lot.productLineCode,
    [nameKey("productLine")]: lot.productLineName ?? lot.productLineCode,
  };
}

let usableCache: { at: number; codes: Set<string> } | null = null;

/**
 * Os grupos que aceitam produto (técnico do Sankhya, 28/11/2026): ativos,
 * analíticos e abaixo de 900000000. Guardados por 30 minutos; sem a
 * consulta, nulo (valem todos os do último nível).
 */
export async function usableGroups(): Promise<Set<string> | null> {
  if (usableCache && Date.now() - usableCache.at < 30 * 60 * 1000)
    return usableCache.codes;
  try {
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const result = await executeQuery(
      "SELECT CODGRUPOPROD FROM TGFGRU WHERE ATIVO = 'S' AND ANALITICO = 'S' AND CODGRUPOPROD < 900000000",
    );
    const codes = new Set(
      result.rows
        .map((r) => Number(r.CODGRUPOPROD))
        .filter((n) => Number.isInteger(n) && n > 0)
        .map(String),
    );
    if (!codes.size) return null;
    usableCache = { at: Date.now(), codes };
    return codes;
  } catch (error) {
    console.error("[product-registration] grupos ativos", error);
    return null;
  }
}

/**
 * Os Grupos para escolher (dono, 27/11/2026): os do último nível da árvore do
 * Sankhya, cada um com Sub grupo, Coleção e Categoria. Sem a árvore (Sankhya
 * fora do ar ou não configurado, e nos testes), as linhas do portal. A
 * Categoria com "-" no mapeamento das Famílias não aparece; o Grupo já
 * gravado no rascunho (`keep`) continua.
 */
async function groupChoices(
  lines: ProductLine[],
  families: FamilyIndex,
  keep: string | null,
): Promise<{
  groups: GroupChoice[];
  fromSankhya: boolean;
  /** Categorias, Coleções e Sub grupos para o modal "criar novo grupo". */
  parents: GroupParentTuple[];
}> {
  const offered = (g: GroupChoice) =>
    g.value === keep || !families.isUnused(g.path.category?.code);
  // Com os grupos criados pelo portal por cima (01/12/2026): aparecem na
  // hora, antes de a árvore guardada ser lida de novo.
  const { groupTree } = await import("./sankhya-registry");
  const { tree, created } = await groupTree().catch(() => ({
    tree: new Map<string, { name: string; parent: string | null }>(),
    created: new Set<string>(),
  }));
  if (tree.size) {
    const usable = await usableGroups();
    const groups = leafGroups(tree)
      .filter((code) => !usable || usable.has(code) || created.has(code))
      .map((code) => groupPath(code, tree))
      .filter((p): p is GroupPath => !!p)
      .map((path) => ({ value: path.group.code, path }))
      .filter(offered)
      .sort((a, b) => a.path.group.name.localeCompare(b.path.group.name));
    const leaves = new Set([...(usable ?? leafGroups(tree)), ...created]);
    return {
      groups,
      fromSankhya: true,
      parents: groupParents(tree, leaves).filter(
        (p) => !families.isUnused(p[0]),
      ),
    };
  }
  return {
    parents: [],
    groups: lines
      .map((l) => ({
        value: l.id,
        path: {
          group: { code: l.sankhyaCode ?? "", name: l.name },
          subgroup: null,
          collection: null,
          category: l.familyCode
            ? { code: l.familyCode, name: l.familyCode }
            : null,
        },
      }))
      .filter(offered),
    fromSankhya: false,
  };
}

/**
 * A linha do portal do Grupo escolhido: o id de uma linha (escolhida sem a
 * lista do Sankhya) ou o CODGRUPOPROD, que acha a linha pelo código; grupo
 * do Sankhya sem linha no portal ganha a linha, como na carga do Sankhya.
 */
export async function lineForGroup(
  value: string | undefined,
): Promise<{ line: ProductLine; groupCode: string | null }> {
  const store = getStore();
  const v = (value ?? "").trim();
  if (!v)
    throw new ProductRegistrationError("registration_required", ["f.group"]);
  const byId = /^\d+$/.test(v) ? null : await store.get("product_lines", v);
  if (byId) return { line: byId, groupCode: byId.sankhyaCode ?? null };
  if (!/^\d{1,12}$/.test(v))
    throw new ProductRegistrationError("registration_invalid", ["f.group"]);
  const [existing] = await store.list("product_lines", {
    filter: { sankhyaCode: v },
    limit: 1,
  });
  if (existing) return { line: existing, groupCode: v };
  const { groupTree } = await import("./sankhya-registry");
  const { tree } = await groupTree();
  const path = groupPath(v, tree);
  if (!path)
    throw new ProductRegistrationError("registration_group_unknown", [
      "f.group",
    ]);
  const { LINE_EXTRA_DEFAULTS } = await import("@/lib/db");
  const { DEFAULT_PREPARATION_REQUIREMENTS } =
    await import("@/lib/workflow/templates");
  const line = await store.create("product_lines", {
    ...LINE_EXTRA_DEFAULTS,
    name: path.group.name,
    manualDocumentId: null,
    requirements: DEFAULT_PREPARATION_REQUIREMENTS,
    requiredCertifications: null,
    active: true,
    sankhyaCode: v,
    familyCode: path.category?.code ?? null,
  });
  return { line, groupCode: v };
}

/**
 * O SKU (REFFORN) só aparece depois da inclusão no Sankhya: o do produto,
 * nunca o de um rascunho antigo (dono, 27/11/2026).
 */
function withGenerated(
  values: RegistrationValues,
  product: Product | null,
): RegistrationValues {
  const out = { ...values };
  delete out.supplierRef;
  delete out.sankhyaCode;
  if (product?.sankhyaCode && product.sku) out.supplierRef = product.sku;
  // Código Sankhya (dono, 30/11/2026): o CODPROD do produto, só mostrado.
  if (product?.sankhyaCode) out.sankhyaCode = product.sankhyaCode;
  // DUN-14 das caixas (dono, 11/12/2026): o Sankhya gera; o do produto.
  delete out.dunMaster;
  delete out.dunInner;
  if (product?.dun14Master) out.dunMaster = product.dun14Master;
  if (product?.dun14Inner) out.dunInner = product.dun14Inner;
  // Unidades fixas em "UN - UNIDADE" (dono, 30/11/2026).
  for (const field of REGISTRATION_FIELDS)
    if (field.fixed) {
      out[field.id] = field.fixed;
      out[nameKey(field.id)] = fixedName(field.fixed);
    }
  return out;
}

/**
 * Os filhos do mesmo produto pai (dono, 11/12/2026): as solicitações
 * aprovadas da mesma consulta, do mesmo item do book e da mesma embalagem,
 * uma por variação. Nulo com menos de duas (o produto sem variações).
 */
export async function variantFamily(
  request: SupplierRequest,
): Promise<SupplierRequest[] | null> {
  const variation = request.variant?.variation;
  if (!request.bookingItemId || !variation) return null;
  const units = request.variant?.units ?? 1;
  const key = registrationInquiryKey(request);
  const all = await getStore()
    .list("supplier_requests", {
      filter: { bookingItemId: request.bookingItemId },
    })
    .catch(() => [] as SupplierRequest[]);
  const seen = new Set<string>();
  const family = all
    .filter(
      (r) =>
        listed(r) &&
        registrationInquiryKey(r) === key &&
        !!r.variant?.variation &&
        (r.variant.units ?? 1) === units,
    )
    .sort((a, b) => a.number - b.number || a.id.localeCompare(b.id))
    .filter((r) => {
      const k = r.variant!.variation!.toLocaleLowerCase("pt-BR");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  if (!family.some((r) => r.id === request.id)) family.unshift(request);
  return family.length >= 2 ? family : null;
}

/** A cor solicitada e o Pantone de cada filho, achados nas listas do Sankhya. */
async function variantRows(
  family: SupplierRequest[],
  lists: RegistrationLookups["lists"],
): Promise<RegistrationVariantRow[]> {
  const store = getStore();
  const ids = family.map((r) => r.productId).filter(Boolean) as string[];
  const products = ids.length
    ? await store.list("products", { filter: { id: ids } })
    : [];
  const productOf = new Map(products.map((p) => [p.id, p]));
  return family.map((r) => {
    const product = r.productId ? (productOf.get(r.productId) ?? null) : null;
    const own = r.registration?.values ?? {};
    const variation = r.variant?.variation ?? "";
    const selectionPantone = r.variant?.pantone ?? null;
    const raw: Record<string, string> = {};
    const fallback: Record<string, string | null> = {
      requestedColor: variation || null,
      pantone: selectionPantone,
    };
    for (const id of VARIANT_FIELDS) {
      if (own[id]) raw[id] = own[id];
      const name = own[nameKey(id)] || fallback[id];
      if (name) raw[nameKey(id)] = name;
    }
    return {
      request: r,
      product,
      state: registrationState({
        productId: r.productId ?? null,
        sankhyaCode: product?.sankhyaCode ?? null,
      }),
      variation,
      selectionPantone,
      values: matchMultiNames(cleanValues(raw), lists),
    };
  });
}

export async function registrationContext(
  user: User,
  requestId: string,
): Promise<RegistrationContext | null> {
  // O GP do item também abre, só para consultar e responder à conversa
  // (dono, 30/11/2026: quem cadastra é o time de cadastro; o GP trabalhou o
  // book e tira as dúvidas). Conferido abaixo, depois de achar o GP.
  assertWellmix(user);
  const registers = canRegister(user);
  const store = getStore();
  const request = await store.get("supplier_requests", requestId);
  if (!request || request.status !== "approved") return null;
  const [item, lot, supplier, product, lines, dictionary, overrides] =
    await Promise.all([
      request.bookingItemId
        ? store.get("booking_items", request.bookingItemId)
        : null,
      request.bookingLotId
        ? store.get("booking_lots", request.bookingLotId)
        : null,
      store.get("parties", request.supplierId),
      request.productId ? store.get("products", request.productId) : null,
      store.list("product_lines", {
        filter: { active: true },
        orderBy: "name",
      }),
      readProductDictionary(),
      readFieldOverrides(),
    ]);
  // Dicionário ainda não lido: lê uma vez do Sankhya (com a credencial) e
  // guarda; sem ele, só os campos padrão têm coluna.
  let dict = dictionary;
  // Também quando a cópia tem mais de 12 horas: o Sankhya ganha campos
  // novos (ex.: AD_OBRIGACERTANV, 28/11/2026) e coluna fora da cópia não vai.
  const stale =
    !!dict && Date.now() - Date.parse(dict.loadedAt) > DICTIONARY_TTL_MS;
  if ((!dict || stale) && registers) {
    const { getSankhyaConfigStatus } = await settings();
    if ((await getSankhyaConfigStatus()).config)
      dict = await loadProductDictionary(user).catch((error) => {
        console.error("[product-registration] dicionário", error);
        return dictionary;
      });
  }
  // Factory do book: o cadastro estimado pela planilha (pode ser o Supplier).
  const factory =
    lot?.supplierId && lot.supplierId !== supplier?.id
      ? await store.get("parties", lot.supplierId).catch(() => null)
      : lot?.supplierId
        ? supplier
        : null;
  const prefill = prefillValues(
    await prefillSource(request, item, lot, supplier, factory),
  );
  const photos = [
    request.item.photoDocumentId,
    ...(item?.extraPhotoDocumentIds ?? []),
  ].filter((x): x is string => !!x);
  const families = await familyIndex();
  const [lookups, lookupSources, groupData] = await Promise.all([
    registrationLookups(),
    readLookupSources(),
    groupChoices(
      lines,
      families,
      request.registration?.values?.group ||
        request.registration?.values?.lineId ||
        null,
    ),
  ]);
  // Criar no Sankhya: quem cadastra, com a execução ligada.
  const creates =
    registers &&
    (await import("./sankhya-registry")
      .then((m) => m.registryWritable())
      .catch(() => false));
  // Rascunho de antes da lista de grupos (27/11/2026): a linha do portal
  // escolhida vale como o Grupo.
  const saved = request.registration?.values ?? null;
  const draft =
    saved && saved.lineId && !saved.group
      ? { ...saved, group: saved.lineId }
      : saved;
  const columns = resolveColumns(dict, overrides);
  const manager = await registrationManager(request, lot, product, columns);
  if (!registers && !ownsUser(user, manager.userId)) throw new ForbiddenError();
  const merged = withBookLine(layoutCodeOnly(mergeValues(prefill, draft)), lot);
  if (manager.value) merged.productManager = manager.value;
  else delete merged.productManager;
  return {
    request,
    item,
    lot,
    supplier,
    factory,
    product,
    lines,
    values: withGenerated(
      normalizeOptions(matchMultiNames(merged, lookups.lists), columns),
      product,
    ),
    prefill,
    lookups,
    lookupSources,
    groups: groupData.groups,
    groupsFromSankhya: groupData.fromSankhya,
    registry: { parents: groupData.parents, canCreate: creates },
    family: lot?.familyCode
      ? {
          name: families.nameOf(lot.familyCode),
          categories: families.categoriesOf(lot.familyCode).map((c) => c.code),
        }
      : null,
    columns,
    dictionary: dict,
    overrides,
    state: registrationState({
      productId: request.productId ?? null,
      sankhyaCode: product?.sankhyaCode ?? null,
    }),
    photoDocumentIds: [...new Set(photos)].slice(0, 12),
    artDocumentId: request.variant?.artDocumentId ?? null,
    videoDocumentId: item?.videoDocumentId ?? null,
    videoWatched: item?.videoDocumentId
      ? await import("./video-watch").then((m) =>
          m.hasWatchedVideo(user.id, item.videoDocumentId!),
        )
      : false,
    manager,
    chat: request.registrationChat ?? [],
    readOnly: !registers,
    variants: await variantFamily(request).then((family) =>
      family ? variantRows(family, lookups.lists) : null,
    ),
  };
}

/* ------------------------------------------------------------------------ */
/* Gravar, cadastrar e enviar                                                */
/* ------------------------------------------------------------------------ */

async function approvedRequest(id: string): Promise<SupplierRequest> {
  const request = await getStore().get("supplier_requests", id);
  if (!request) throw new ProductRegistrationError("not_found");
  if (request.status !== "approved")
    throw new ProductRegistrationError("request_product_not_approved");
  return request;
}

/** Valores do formulário conferidos (número e data legíveis). */
function checked(raw: Record<string, string>): RegistrationValues {
  const values = cleanValues(raw);
  const bad = invalidFields(values);
  if (bad.length)
    throw new ProductRegistrationError(
      "registration_invalid",
      bad.map((id) => `f.${id}`),
    );
  return values;
}

async function saveValues(
  user: User,
  request: SupplierRequest,
  values: RegistrationValues,
  send?: Pick<
    SupplierRequestRegistration,
    "sendStatus" | "sendDetail" | "skipped" | "fiscal"
  >,
): Promise<SupplierRequestRegistration> {
  const now = new Date().toISOString();
  const before = request.registration ?? null;
  const registration: SupplierRequestRegistration = {
    ...(before ?? {}),
    values,
    savedAt: now,
    savedByUserId: user.id,
    ...(send ? { ...send, sentAt: now, sentByUserId: user.id } : {}),
  };
  await getStore().update("supplier_requests", request.id, { registration });
  return registration;
}

/**
 * A trava da Pre-order no cadastro (dono, 16/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro"): o produto
 * ainda não cadastrado só é gravado por quem iniciou o cadastro da Pre-order.
 * O já cadastrado (reenvio ao Sankhya, correções) não depende da trava.
 */
async function lockGuard(user: User, request: SupplierRequest) {
  if (request.productId) return;
  const { assertRegistrationHolder } = await import("./registration-lock");
  await assertRegistrationHolder(user, request);
}

/** Grava o rascunho (dá para ir preenchendo antes da amostra aprovada). */
export async function saveRegistrationDraft(
  user: User,
  requestId: string,
  raw: Record<string, string>,
  options: { family?: boolean } = {},
): Promise<void> {
  assertRegistration(user);
  const request = await approvedRequest(requestId);
  // Trava da Pre-order (dono, 16/12/2026): só quem iniciou o cadastro grava.
  await lockGuard(user, request);
  const forced = await forcedManager(request, raw);
  const family = options.family ? await variantFamily(request) : null;
  if (!family) {
    await saveValues(user, request, cleanValues(forced));
    return;
  }
  // Pelo produto pai (dono, 11/12/2026): o mesmo formulário em cada filho,
  // com a cor solicitada e o Pantone dele.
  const base = cleanValues(forced);
  for (const sibling of family)
    await saveValues(user, sibling, childValues(base, forced, sibling.id));
}

export type SendOutcome = "done" | "error" | "off";

export interface RegisterResult {
  product: Product;
  send: SendOutcome;
}

/** As colunas do produto do portal com o que o formulário tem. */
async function applyToProduct(
  user: User,
  product: Product,
  values: RegistrationValues,
  request?: Pick<SupplierRequest, "bookingItemId"> | null,
): Promise<Product> {
  const store = getStore();
  const patch = productPatch(values);
  const { ncm, ...rest } = patch;
  const update: Partial<Product> = { ...rest };
  // LI (licença de importação) que o despachante disse com o NCM, na Mesa
  // do NCM (dono, 06/12/2026; docs/ORDER_SIGNATURE.md, 2e).
  const bookingItem = request?.bookingItemId
    ? await store.get("booking_items", request.bookingItemId).catch(() => null)
    : null;
  if (bookingItem?.importLicense)
    update.importLicense = bookingItem.importLicense;
  // O Preço/kg que o despachante disse com o NCM (dono, 24/12/2026); o que
  // já está no produto fica.
  if (bookingItem?.pricePerKg && !product.pricePerKg) {
    update.pricePerKg = bookingItem.pricePerKg;
    update.pricePerKgAt = bookingItem.ncmAt ?? new Date().toISOString();
    update.pricePerKgByUserId = bookingItem.ncmByUserId ?? null;
  }
  if (ncm) update.ncm = normalizeNcm(ncm) ?? product.ncm;
  const saved = Object.keys(update).length
    ? await store.update("products", product.id, update)
    : product;
  // Ficha mestre: caixa, pesos e CBM da caixa como no formulário.
  const sheet: Record<string, unknown> = {};
  if (patch.masterBoxQty !== undefined)
    sheet.masterCartonQty = patch.masterBoxQty;
  if (patch.innerBoxQty !== undefined) sheet.innerQty = patch.innerBoxQty;
  if (patch.netWeightKg !== undefined) sheet.netWeightPcKg = patch.netWeightKg;
  if (patch.grossWeightKg !== undefined)
    sheet.grossWeightPcKg = patch.grossWeightKg;
  if (patch.cbm !== undefined) sheet.cbmPerCarton = patch.cbm;
  if (patch.boxHeightCm !== undefined) sheet.heightCm = patch.boxHeightCm;
  if (patch.boxWidthCm !== undefined) sheet.widthCm = patch.boxWidthCm;
  if (patch.boxLengthCm !== undefined) sheet.lengthCm = patch.boxLengthCm;
  if (patch.material !== undefined) sheet.material = patch.material;
  if (update.ncm) sheet.ncm = update.ncm;
  // A capacidade do formulário, que vai ao Sankhya, é também a da ficha
  // (dono, 23/12/2026); a do book pode vir errada e ser corrigida aqui.
  const capacityMl = capacityMlOf(values.capacity);
  if (capacityMl !== null) sheet.capacityMl = capacityMl;
  if (Object.keys(sheet).length) {
    const { saveProductSheet } = await import("./product-sheet");
    await saveProductSheet(user, product.id, sheet);
  }
  return saved;
}

/** Credencial do Sankhya gravada e execução ligada: o cadastro é enviado. */
async function sankhyaSendOn(): Promise<boolean> {
  const { getSankhyaErpSettings, getSankhyaConfigStatus } = await settings();
  const [erp, credentials] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
  ]);
  return !!credentials.config && !!erp.ordersEnabled;
}

/**
 * Cadastra o produto no portal com o formulário (nome, linha e o resto da
 * ficha), liga os itens do book e tenta enviar ao Sankhya. O envio que não
 * acontece (execução desligada, sem credencial, erro do ERP) não desfaz o
 * produto: fica o "Enviar ao Sankhya" para depois.
 */
export async function registerProduct(
  user: User,
  requestId: string,
  raw: Record<string, string>,
  itemIds: string[],
): Promise<RegisterResult> {
  assertRegistration(user);
  const store = getStore();
  const request = await approvedRequest(requestId);
  // Trava da Pre-order (dono, 16/12/2026): só quem iniciou o cadastro grava.
  await lockGuard(user, request);
  if (request.productId)
    throw new ProductRegistrationError("request_product_exists");
  // O vídeo do item, quando houver, assistido inteiro por quem cadastra
  // (dono, 11/12/2026; docs/PRODUCT_REGISTRATION.md, "Vídeo do item").
  {
    const { hasWatchedVideo, requestVideoDocumentId } =
      await import("./video-watch");
    const videoId = await requestVideoDocumentId(request);
    if (videoId && !(await hasWatchedVideo(user.id, videoId)))
      throw new ProductRegistrationError("registration_video_unwatched");
  }
  const values = checked(await forcedManager(request, raw));
  const missing = missingRequired(values, "portal");
  if (missing.length)
    throw new ProductRegistrationError(
      "registration_required",
      missing.map((id) => `f.${id}`),
    );
  // Com o envio ao Sankhya ligado, o que ele exige é conferido antes de
  // criar o produto no portal (dono, 29/11/2026).
  if (await sankhyaSendOn()) {
    const lacking = missingRequired(values, "sankhya");
    if (lacking.length)
      throw new ProductRegistrationError(
        "registration_sankhya_required",
        lacking.map((id) => `f.${id}`),
      );
  }
  // O Grupo escolhido leva à linha do portal (o produto do portal precisa dela).
  const { line } = await lineForGroup(values.group);
  const { createProductFromRequest } =
    await import("./supplier-request-product");
  const created = await createProductFromRequest(
    user,
    request.id,
    {
      name: values.descrPt,
      lineId: line.id,
      itemIds,
    },
    { access: "registration" },
  );
  const product = await applyToProduct(user, created, values, request);
  const fresh = (await store.get("supplier_requests", request.id)) ?? request;
  const send = await sendNow(user, fresh, product, values);
  return { product, send };
}

/**
 * Grava o formulário no produto já cadastrado e envia ao Sankhya: inclui
 * (sem CODPROD) ou altera (com CODPROD).
 */
export async function sendRegistration(
  user: User,
  requestId: string,
  raw: Record<string, string>,
): Promise<SendOutcome> {
  assertRegistration(user);
  const store = getStore();
  const request = await approvedRequest(requestId);
  // Trava da Pre-order (dono, 16/12/2026): só quem iniciou o cadastro grava.
  await lockGuard(user, request);
  if (!request.productId)
    throw new ProductRegistrationError("request_product_missing");
  const current = await store.get("products", request.productId);
  if (!current) throw new ProductRegistrationError("request_product_not_found");
  const values = checked(await forcedManager(request, raw));
  // Grupo trocado depois de cadastrar: o produto do portal muda de linha.
  let base = current;
  if (values.group) {
    const { line } = await lineForGroup(values.group);
    if (line.id !== current.lineId)
      base = await store.update("products", current.id, { lineId: line.id });
  }
  const product = await applyToProduct(user, base, values, request);
  return sendNow(user, request, product, values);
}

/** O pior dos envios: erro, depois desligado, depois feito. */
const worstOutcome = (list: SendOutcome[]): SendOutcome =>
  list.includes("error") ? "error" : list.includes("off") ? "off" : "done";

/**
 * Cadastra pelo produto pai (dono, 11/12/2026): um formulário só, e cada
 * variação vira um produto filho no portal e no Sankhya, com a descrição do
 * pai e a variação no fim, a cor solicitada e o Pantone dela. O filho que
 * já tem produto é alterado (o mesmo "Enviar ao Sankhya"); os outros são
 * incluídos. Um envio que falha não desfaz os outros.
 */
export async function registerFamily(
  user: User,
  requestId: string,
  raw: Record<string, string>,
  itemIds: string[],
): Promise<{ send: SendOutcome; created: number }> {
  assertRegistration(user);
  const store = getStore();
  const request = await approvedRequest(requestId);
  // Trava da Pre-order (dono, 16/12/2026): só quem iniciou o cadastro grava.
  await lockGuard(user, request);
  const family = await variantFamily(request);
  if (!family)
    throw new ProductRegistrationError("registration_family_missing");
  // O vídeo do item vale também para o pai: os filhos são do mesmo item
  // do book (dono, 11/12/2026; "Vídeo do item").
  if (family.some((r) => !r.productId)) {
    const { hasWatchedVideo, requestVideoDocumentId } =
      await import("./video-watch");
    const videoId = await requestVideoDocumentId(request);
    if (videoId && !(await hasWatchedVideo(user.id, videoId)))
      throw new ProductRegistrationError("registration_video_unwatched");
  }
  const forced = await forcedManager(request, raw);
  const base = checked(forced);
  const missing = missingRequired(base, "portal");
  if (missing.length)
    throw new ProductRegistrationError(
      "registration_required",
      missing.map((id) => `f.${id}`),
    );
  if (await sankhyaSendOn()) {
    const lacking = missingRequired(base, "sankhya").filter(
      (id) => !(VARIANT_FIELDS as readonly string[]).includes(id),
    );
    if (lacking.length)
      throw new ProductRegistrationError(
        "registration_sankhya_required",
        lacking.map((id) => `f.${id}`),
      );
  }
  const { line } = await lineForGroup(base.group);
  const { createProductFromRequest } =
    await import("./supplier-request-product");
  const max = registrationField("descrPt")?.max ?? 100;
  const siblings = family
    .map((r) => r.productId)
    .filter((id): id is string => !!id);
  const outcomes: SendOutcome[] = [];
  let created = 0;
  for (const member of family) {
    const current = (await store.get("supplier_requests", member.id)) ?? member;
    const own = childValues(base, forced, member.id);
    const named: RegistrationValues = { ...own };
    const descr = variationDescription(
      own.descrPt,
      current.variant?.variation,
      max,
    );
    if (descr) named.descrPt = descr;
    let product: Product;
    if (!current.productId) {
      const fresh = await createProductFromRequest(
        user,
        current.id,
        { name: named.descrPt ?? "", lineId: line.id, itemIds },
        { access: "registration", siblingProductIds: siblings },
      );
      siblings.push(fresh.id);
      created++;
      product = await applyToProduct(user, fresh, named, current);
    } else {
      const existing = await store.get("products", current.productId);
      if (!existing)
        throw new ProductRegistrationError("request_product_not_found");
      const onLine =
        existing.lineId !== line.id
          ? await store.update("products", existing.id, { lineId: line.id })
          : existing;
      product = await applyToProduct(user, onLine, named, current);
    }
    const again = (await store.get("supplier_requests", current.id)) ?? current;
    outcomes.push(await sendNow(user, again, product, named, own));
  }
  return { send: worstOutcome(outcomes), created };
}

/* ------------------------------------------------------------------------ */
/* É semelhante a algum do catálogo?                                         */
/* ------------------------------------------------------------------------ */

const shownNumber = (n: number | null | undefined, factor = 1) =>
  n === null || n === undefined || !Number.isFinite(n)
    ? undefined
    : String(Math.round(n * factor * 1e6) / 1e6).replace(".", ",");

/** O que o cadastro do portal tem do produto, nos campos do formulário. */
function portalProductValues(p: Product): RegistrationValues {
  const meters = (cm: number | null) => shownNumber(cm, 0.01);
  return cleanValues({
    descrPt: p.name,
    [nameKey("brand")]: p.brand ?? undefined,
    [nameKey("composition")]: p.material ?? undefined,
    [nameKey("requestedColor")]: p.color ?? undefined,
    [nameKey("pantone")]: p.pantone ?? undefined,
    ncm: p.ncm ?? undefined,
    height: meters(p.heightCm),
    width: meters(p.widthCm),
    depth: meters(p.lengthCm),
    netWeight: shownNumber(p.netWeightKg),
    grossWeight: shownNumber(p.grossWeightKg),
    masterQty: shownNumber(p.masterBoxQty),
    innerQty: shownNumber(p.innerBoxQty),
    masterHeight: meters(p.boxHeightCm),
    masterWidth: meters(p.boxWidthCm),
    masterDepth: meters(p.boxLengthCm),
  } as Record<string, unknown>);
}

export interface SimilarProduct {
  product: Product;
  values: RegistrationValues;
  /** O cadastro veio do Sankhya (pelo CODPROD); senão, só o do portal. */
  fromSankhya: boolean;
}

/**
 * O cadastro de um produto do catálogo nos campos do formulário: o do
 * Sankhya (a linha da TGFPRO pelo CODPROD, pelo mesmo de-para do envio),
 * completado pelo do portal. Sem o Sankhya, só o do portal.
 */
export async function similarProduct(
  user: User,
  productId: string,
): Promise<SimilarProduct | null> {
  assertRegistration(user);
  const store = getStore();
  const product = await store.get("products", productId);
  if (!product) return null;
  const portal = portalProductValues(product);
  if (!product.sankhyaCode || !/^\d{1,12}$/.test(product.sankhyaCode))
    return { product, values: portal, fromSankhya: false };
  try {
    const { getSankhyaConfigStatus } = await settings();
    if (!(await getSankhyaConfigStatus()).config)
      return { product, values: portal, fromSankhya: false };
    const [dictionary, overrides, lookups] = await Promise.all([
      readProductDictionary(),
      readFieldOverrides(),
      registrationLookups(),
    ]);
    const columns = resolveColumns(dictionary, overrides);
    const wanted = [
      ...new Set(
        REGISTRATION_FIELDS.flatMap((f) => [
          columns[f.id]?.column ?? null,
          f.nameColumn ?? null,
        ]).filter((c): c is string => !!c),
      ),
    ];
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const result = await executeQuery(
      `SELECT ${wanted.join(", ")} FROM TGFPRO WHERE CODPROD = ${Number(product.sankhyaCode)}`,
    );
    const row = result.rows[0];
    if (!row) return { product, values: portal, fromSankhya: false };
    const fromErp = valuesFromSankhyaRow(row, columns, (field, code) =>
      field.lookup && field.lookup !== "group"
        ? (lookups.lists[field.lookup]?.options.find((o) => o.code === code)
            ?.name ?? null)
        : null,
    );
    const extra = await similarExtras(product.sankhyaCode, lookups.lists);
    return {
      product,
      values: { ...portal, ...fromErp, ...extra },
      fromSankhya: true,
    };
  } catch (error) {
    console.error("[product-registration] semelhante no Sankhya", error);
    return { product, values: portal, fromSankhya: false };
  }
}

/**
 * O que o semelhante tem fora da TGFPRO (técnico, 28/11/2026): as sub-abas
 * (composição, cores, Pantone e sazonalidade) e as caixas (TGFVOA). O que
 * não der para ler fica de fora.
 */
async function similarExtras(
  code: string,
  lists: Partial<
    Record<string, { options: ReadonlyArray<{ code: string; name: string }> }>
  >,
): Promise<RegistrationValues> {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const raw: Record<string, string> = {};
  for (const field of REGISTRATION_FIELDS) {
    if (field.type !== "multi" || !field.subEntity || !field.lookup) continue;
    try {
      const rows = await executeQuery(
        `SELECT CODIGO FROM ${field.subEntity} WHERE CODPROD = ${Number(code)}`,
      );
      const codes = rows.rows
        .map((r) => Number(r.CODIGO))
        .filter((n) => Number.isInteger(n))
        .map(String);
      if (!codes.length) continue;
      const options = lists[field.lookup]?.options ?? [];
      raw[field.id] = codes.join(",");
      raw[nameKey(field.id)] = codes
        .map((c) => options.find((o) => o.code === c)?.name ?? c)
        .join(MULTI_NAME_SEPARATOR);
    } catch (error) {
      console.error("[product-registration] sub-aba do semelhante", error);
    }
  }
  try {
    const rows = await executeQuery(
      `SELECT CODVOL, QUANTIDADE, AD_ALTURA, AD_LARGURA, AD_ESPESSURA FROM TGFVOA WHERE CODPROD = ${Number(code)} AND CODVOL IN ('IN', 'CX')`,
    );
    for (const r of rows.rows) {
      const prefix =
        textOf(r.CODVOL)?.toUpperCase() === "CX" ? "master" : "inner";
      for (const [column, id] of [
        ["QUANTIDADE", "Qty"],
        ["AD_ALTURA", "Height"],
        ["AD_LARGURA", "Width"],
        ["AD_ESPESSURA", "Depth"],
      ] as const) {
        const n = Number(r[column]);
        if (Number.isFinite(n) && n > 0)
          raw[`${prefix}${id}`] = shownNumber(n) ?? "";
      }
    }
  } catch (error) {
    console.error("[product-registration] caixas do semelhante", error);
  }
  return cleanValues(raw);
}

/** Os campos que o semelhante pode trazer para esta cotação. */
export async function similarChoices(
  user: User,
  ctx: Pick<RegistrationContext, "prefill">,
  productId: string,
): Promise<{ similar: SimilarProduct; fields: string[] } | null> {
  const similar = await similarProduct(user, productId);
  if (!similar) return null;
  return { similar, fields: similarCandidates(ctx.prefill, similar.values) };
}

/**
 * Traz para o rascunho os campos escolhidos do produto semelhante (dono,
 * 27/11/2026): só os que o processo não preencheu; o que foi digitado nos
 * outros fica.
 */
export async function applySimilarProduct(
  user: User,
  requestId: string,
  raw: Record<string, string>,
  productId: string,
  fields: string[],
): Promise<number> {
  assertRegistration(user);
  const ctx = await registrationContext(user, requestId);
  if (!ctx) throw new ProductRegistrationError("not_found");
  const choice = await similarChoices(user, ctx, productId);
  if (!choice) throw new ProductRegistrationError("request_product_not_found");
  await lockGuard(user, ctx.request);
  const allowed = new Set(choice.fields);
  const chosen = fields.filter((id) => allowed.has(id));
  const values = applySimilar(cleanValues(raw), choice.similar.values, chosen);
  await saveValues(user, ctx.request, values);
  await audit(
    user,
    "product_registration.similar",
    "supplier_request",
    ctx.request.id,
    `Cotação nº ${ctx.request.number}: ${chosen.length} campo(s) trazidos do produto semelhante ${choice.similar.product.name}${choice.similar.product.sankhyaCode ? ` (CODPROD ${choice.similar.product.sankhyaCode})` : ""}`,
  );
  return chosen.length;
}

const errorText = (error: unknown) => {
  const e = error as { code?: string; detail?: string; message?: string };
  return `${e.code ?? "error"}: ${e.detail ?? e.message ?? String(error)}`.slice(
    0,
    1500,
  );
};

const textOf = (v: unknown) =>
  v === null || v === undefined || String(v).trim() === ""
    ? null
    : String(v).trim();

/**
 * Os campos fiscais do NCM no Sankhya (dono, 27/11/2026;
 * src/lib/ncm-fiscal.ts): lê os produtos da TGFPRO com o mesmo NCM e escolhe,
 * por coluna, o valor da maioria. Só as colunas que existem no dicionário
 * lido (sem ele, todas). Sem NCM com 8 dígitos: nulo.
 */
export async function readNcmFiscal(
  ncm: string | null | undefined,
  dictionary: ProductDictionary | null,
): Promise<NcmFiscal | null> {
  const digits = ncmDigits(ncm);
  if (!digits) return null;
  const present = new Set(
    (dictionary?.fields ?? []).map((f) => f.column.toUpperCase()),
  );
  const columns = NCM_FISCAL_COLUMNS.filter(
    (c) => !dictionary || present.has(c),
  );
  if (!columns.length) return null;
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const result = await executeQuery(ncmFiscalQuery(digits, columns));
  return ncmFiscalFrom(digits, result.rows, columns);
}

export type NcmFiscalPreview =
  | { kind: "fiscal"; fiscal: NcmFiscal }
  | { kind: "none"; ncm: string }
  | { kind: "no_ncm" }
  | { kind: "error"; error: string };

/**
 * O que vai pelo NCM, para a tela antes da inclusão. Sem o Sankhya
 * configurado, nulo (a tela não mostra o quadro).
 */
export async function ncmFiscalPreview(
  ncm: string | null | undefined,
  dictionary: ProductDictionary | null,
): Promise<NcmFiscalPreview | null> {
  const { getSankhyaConfigStatus } = await settings();
  if (!(await getSankhyaConfigStatus()).config) return null;
  const digits = ncmDigits(ncm);
  if (!digits) return { kind: "no_ncm" };
  try {
    const fiscal = await readNcmFiscal(digits, dictionary);
    return fiscal?.products
      ? { kind: "fiscal", fiscal }
      : { kind: "none", ncm: digits };
  } catch (error) {
    console.error("[product-registration] fiscal do NCM", error);
    return { kind: "error", error: errorText(error) };
  }
}

/**
 * O CODPROD do produto que acabou de ser incluído, quando a resposta do
 * DatasetSP.save não traz: o maior CODPROD com a mesma descrição e o mesmo
 * grupo (e o código da fábrica e o Supplier, quando foram).
 */
async function createdCode(
  values: Record<string, string>,
): Promise<string | null> {
  const where: string[] = [];
  const params: Array<{ value: string; type: "S" | "I" }> = [];
  const add = (column: string, type: "S" | "I") => {
    const v = values[column];
    if (!v) return;
    where.push(`${column} = ?`);
    params.push({ value: v, type });
  };
  add("DESCRPROD", "S");
  add("CODGRUPOPROD", "I");
  add("AD_FACTORYCODE", "S");
  add("CODPARCFORN", "I");
  if (!where.length) return null;
  const { loadRecords } = await import("@/lib/integrations/sankhya-client");
  const found = await loadRecords({
    entity: "Produto",
    fields: "CODPROD",
    where: where.join(" AND "),
    params,
  });
  const codes = found.rows
    .map((r) => Number(r.CODPROD))
    .filter((n) => Number.isInteger(n) && n > 0);
  return codes.length ? String(Math.max(...codes)) : null;
}

/**
 * O código Wellmix do produto (REFFORN), que o Sankhya gera na inclusão
 * (técnico, 28/11/2026: vai "0" e o Sankhya troca, ex.: WG25260). O portal
 * só lê; vazio ou ainda "0", nulo.
 */
async function readSku(
  code: string,
): Promise<{ sku: string | null; ean: string | null }> {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  // Também o EAN (REFERENCIA), quando o Sankhya já o tem: a folha do pedido
  // não espera a carga da noite (dono, 06/12/2026; docs/ORDER_SIGNATURE.md,
  // 2e). Só leitura.
  const current = await executeQuery(
    `SELECT REFFORN, REFERENCIA FROM TGFPRO WHERE CODPROD = ${Number(code)}`,
  );
  const ref = textOf(current.rows[0]?.REFFORN);
  const ean = textOf(current.rows[0]?.REFERENCIA)?.replace(/\D/g, "") || null;
  return { sku: ref && ref !== "0" ? ref : null, ean };
}

/** O CODIPI do NCM (TGFIPN); nulo quando o NCM não está na tabela. */
async function ipiCodeOf(ncm: string): Promise<string | null> {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const dotted = `${ncm.slice(0, 4)}.${ncm.slice(4, 6)}.${ncm.slice(6)}`;
  const result = await executeQuery(
    `SELECT MIN(CODIPI) AS CODIPI FROM TGFIPN WHERE NCM IN ('${ncm}', '${dotted}')`,
  );
  const n = Number(result.rows[0]?.CODIPI);
  return Number.isInteger(n) && n > 0 ? String(n) : null;
}

/** Sem estes o Sankhya recusa a inclusão (provado pelo técnico em 28/11). */
const CREATE_REQUIRED = [
  "MARCA",
  "PESOBRUTO",
  "M3",
  "TEMIPICOMPRA",
  "TEMIPIVENDA",
  "CSTIPIENT",
  "CSTIPISAI",
] as const;

/**
 * As caixas (TGFVOA, entidade VolumeAlternativo): a inner primeiro e a
 * master por último. A que o produto já tem é alterada pela chave.
 */
async function sendVolumes(
  code: string,
  values: RegistrationValues,
  isNew: boolean,
): Promise<string> {
  const { volumes } = volumePayloads(values);
  if (!volumes.length) return "";
  const { datasetSave, executeQuery } =
    await import("@/lib/integrations/sankhya-client");
  const existing = new Set<string>();
  if (!isNew) {
    const rows = await executeQuery(
      `SELECT CODVOL FROM TGFVOA WHERE CODPROD = ${Number(code)}`,
    );
    for (const r of rows.rows) {
      const v = textOf(r.CODVOL);
      if (v) existing.add(v.toUpperCase());
    }
  }
  for (const volume of volumes) {
    if (existing.has(volume.unit)) {
      const { CODVOL: _unit, ...rest } = volume.values;
      void _unit;
      await datasetSave({
        entity: "VolumeAlternativo",
        pk: { CODPROD: code, CODVOL: volume.unit },
        values: rest,
      });
    } else
      await datasetSave({
        entity: "VolumeAlternativo",
        values: { CODPROD: code, ...volume.values },
      });
  }
  return `caixas ${volumes.map((v) => v.unit).join(" e ")}`;
}

/**
 * As sub-abas (composição, cores, Pantone e sazonalidade): inclui o que
 * falta e tira o que saiu do formulário.
 */
async function sendSubTabs(
  code: string,
  formValues: RegistrationValues,
  isNew: boolean,
  user: User | null = null,
): Promise<string> {
  const { datasetSave, datasetRemove, executeQuery } =
    await import("@/lib/integrations/sankhya-client");
  const { values, created } = await resolveFreeText(formValues, user);
  let added = 0;
  let removed = 0;
  for (const tab of subTabCodes(values)) {
    if (!isColumnName(tab.entity)) continue;
    let existing: string[] = [];
    if (!isNew) {
      const rows = await executeQuery(
        `SELECT CODIGO FROM ${tab.entity} WHERE CODPROD = ${Number(code)}`,
      );
      existing = rows.rows
        .map((r) => Number(r.CODIGO))
        .filter((n) => Number.isInteger(n))
        .map(String);
    }
    const diff = subTabDiff(tab.codes, existing);
    for (const item of diff.add) {
      await datasetSave({
        entity: tab.entity,
        values: { CODPROD: code, CODIGO: item },
      });
      added++;
    }
    for (const item of diff.remove) {
      await datasetRemove({
        entity: tab.entity,
        pk: { CODPROD: code, CODIGO: item },
      });
      removed++;
    }
  }
  const news = created.length
    ? `; Pantone novo no Sankhya: ${created.join(", ")}`
    : "";
  if (!added && !removed) return news.slice(2);
  return `sub-abas: ${added} incluídos${removed ? `, ${removed} tirados` : ""}${news}`;
}

/**
 * Os campos de texto aberto (o Pantone; dono, 11/12/2026) viram códigos da
 * lista do Sankhya no envio: o texto digitado acha o código, e o que não
 * existir é incluído na lista (`ensurePantone`). Sem texto, ficam os
 * códigos que já estavam (rascunho antigo ou semelhante).
 */
async function resolveFreeText(
  values: RegistrationValues,
  user: User | null,
): Promise<{ values: RegistrationValues; created: string[] }> {
  const out = { ...values };
  const created: string[] = [];
  for (const field of REGISTRATION_FIELDS) {
    if (!field.freeText || field.lookup !== "pantone") continue;
    const typed = out[nameKey(field.id)];
    if (!typed?.trim()) continue;
    const { ensurePantone } = await import("./sankhya-registry");
    const codes: string[] = [];
    for (const name of freeTextNames(typed)) {
      const option = await ensurePantone(user, name);
      if (option.created) created.push(`${option.code} ${option.name}`);
      codes.push(option.code);
    }
    out[field.id] = [...new Set(codes)].join(",");
  }
  return { values: out, created };
}

/**
 * Envia e grava o resultado na cotação (e em process_events), na ordem do
 * técnico do Sankhya (28/11/2026): o produto, as caixas (inner e depois
 * master), as sub-abas e a leitura do código Wellmix (REFFORN).
 *
 * Sem CODPROD, inclui um produto novo (sem conferir repetido) com os valores
 * fixos da inclusão, os das Configurações, os fiscais do NCM, o CODIPI da
 * TGFIPN e o formulário, nessa ordem (o de depois vale); com CODPROD, altera
 * só o que o formulário tem. Um passo de depois que falha não desfaz o
 * produto: o envio fica com erro e "Enviar de novo" refaz o que faltou.
 */
async function sendNow(
  user: User,
  request: SupplierRequest,
  product: Product,
  values: RegistrationValues,
  /** O que fica no rascunho, quando não é o que vai (o filho: sem a variação na descrição). */
  saved: RegistrationValues = values,
): Promise<SendOutcome> {
  const store = getStore();
  const { getSankhyaErpSettings, getSankhyaConfigStatus, syncedStamp } =
    await Promise.all([
      settings(),
      import("@/lib/integrations/sankhya-sync"),
    ]).then(([a, b]) => ({ ...a, syncedStamp: b.syncedStamp }));
  const [erp, credentials] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
  ]);
  // Credencial: a gravada em Configurações → Integração Sankhya (ou as
  // variáveis de ambiente), a mesma do cliente do Sankhya. Sem ela ou com a
  // execução no Sankhya desligada (Configurações → Sankhya → Processos): o
  // cadastro fica gravado no portal, sem envio.
  const configured = !!credentials.config;
  // A cópia de teste só do portal nunca vai ao Sankhya (dono, 15/12/2026).
  const portalOnly = !!(product.portalOnly || request.portalOnly);
  if (!configured || !erp.ordersEnabled || portalOnly) {
    await saveValues(user, request, saved, {
      sendStatus: "off",
      sendDetail: portalOnly
        ? "portal_only"
        : !configured
          ? "not_configured"
          : "execution_off",
      skipped: null,
    });
    return "off";
  }
  const missing = missingRequired(values, "sankhya");
  const line = await store.get("product_lines", product.lineId);
  if (!line?.sankhyaCode) missing.push("group");
  // M3 da peça (obrigatório no Sankhya): o portal calcula das medidas da
  // peça (dono, 15/12/2026; embalagem e caixas só na inspeção).
  const m3 = productM3(values);
  if (m3 === null && !product.sankhyaCode)
    missing.push("height", "width", "depth");
  if (missing.length) {
    await saveValues(user, request, saved, {
      sendStatus: "error",
      sendDetail: `missing: ${[...new Set(missing)].join(", ")}`,
      skipped: null,
    });
    throw new ProductRegistrationError(
      "registration_sankhya_required",
      [...new Set(missing)].map((id) => `f.${id}`),
    );
  }
  let dictionary = await readProductDictionary();
  if (
    !dictionary ||
    Date.now() - Date.parse(dictionary.loadedAt) > DICTIONARY_TTL_MS
  )
    dictionary = await loadProductDictionary(user).catch(() => dictionary);
  const columns = resolveColumns(dictionary, await readFieldOverrides());
  const present = new Set((dictionary?.fields ?? []).map((f) => f.column));
  const hasColumn = (column: string) => !dictionary || present.has(column);
  const payload = sankhyaPayload(
    values,
    columns,
    line!.sankhyaCode!,
    hasColumn,
  );
  const never = new Set(NEVER_SEND);
  const clean = (row: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(row).filter(([c]) => !never.has(c) && hasColumn(c)),
    );
  const formValues = clean({
    ...payload.values,
    ...(m3 !== null ? { M3: String(m3) } : {}),
  });
  const skipped = payload.skipped.map((s) => `${s.id}:${s.reason}`);
  // Caixa com as peças e sem as três medidas não vai.
  for (const id of volumePayloads(values).incomplete)
    skipped.push(`${id}:box_incomplete`);
  let status: SendOutcome;
  let detail: string;
  let code = product.sankhyaCode ?? null;
  const kind = code ? "update" : "create";
  let fiscal: NcmFiscal | null = null;
  let fiscalNote: string | null = null;
  const problems: string[] = [];
  try {
    const { datasetSave } = await import("@/lib/integrations/sankhya-client");
    if (!code) {
      const ncm = ncmDigits(values.ncm);
      // O NCM precisa estar na tabela de IPI do Sankhya (TGFIPN).
      const ipi = ncm ? await ipiCodeOf(ncm) : null;
      if (!ipi)
        throw new Error(
          `o NCM ${values.ncm ?? ""} não está na tabela de IPI do Sankhya (TGFIPN); peça ao cadastro para incluir`,
        );
      // Campos fiscais do NCM: os dos produtos do Sankhya com o mesmo NCM.
      try {
        fiscal = await readNcmFiscal(ncm, dictionary);
        fiscalNote = ncmFiscalNote(fiscal, ncm);
      } catch (error) {
        fiscalNote = `fiscal do NCM não lido (${errorText(error)})`;
      }
      const sent = clean({
        ...CREATE_DEFAULTS,
        ...(erp.productDefaults ?? {}),
        ...(fiscal?.values ?? {}),
        CODIPI: ipi,
        ...formValues,
        // O código Wellmix: vai "0" e o Sankhya gera.
        REFFORN: CREATE_DEFAULTS.REFFORN,
        ATIVO: "S",
      });
      const lacking = CREATE_REQUIRED.filter((c) => !sent[c]);
      if (lacking.length)
        throw new Error(
          `faltam campos que o Sankhya exige na inclusão: ${lacking.join(", ")} (os de IPI vêm dos produtos com o mesmo NCM; nenhum produto de revenda com este NCM tem esses campos)`,
        );
      const saved = await datasetSave({
        entity: "Produto",
        values: sent,
        returnFields: ["CODPROD"],
      });
      code = textOf(saved.rows[0]?.CODPROD) ?? (await createdCode(sent));
      if (!code)
        throw new Error(
          "incluído, mas o Sankhya não devolveu o CODPROD e não achei o produto pela descrição e pelo grupo",
        );
      // O vínculo já: um novo envio altera em vez de incluir de novo.
      await store.update("products", product.id, {
        sankhyaCode: code,
        sankhyaSyncedAt: syncedStamp(),
      });
      detail = `Sankhya: produto ${code} incluído`;
    } else {
      // Na alteração o código Wellmix (REFFORN) não vai.
      const { REFFORN: _ref, ...changed } = formValues;
      void _ref;
      await datasetSave({
        entity: "Produto",
        pk: { CODPROD: code },
        values: changed,
      });
      detail = `Sankhya: produto ${code} alterado`;
    }
    const isNew = kind === "create";
    for (const [label, step] of [
      ["caixas", () => sendVolumes(code!, values, isNew)],
      ["sub-abas", () => sendSubTabs(code!, values, isNew, user)],
    ] as const) {
      try {
        const note = await step();
        if (note) detail = `${detail} · ${note}`;
      } catch (error) {
        problems.push(`${label}: ${errorText(error)}`);
      }
    }
    let sku: string | null = null;
    let ean: string | null = null;
    try {
      ({ sku, ean } = await readSku(code));
    } catch (error) {
      problems.push(`código Wellmix: ${errorText(error)}`);
    }
    await store.update("products", product.id, {
      sankhyaCode: code,
      ...(sku ? { sku } : {}),
      ...(ean ? { ean } : {}),
      sankhyaSyncedAt: syncedStamp(),
    });
    await store.update("supplier_requests", request.id, {
      erpCheckedAt: new Date().toISOString(),
    });
    if (sku) detail = `${detail} · código Wellmix ${sku}`;
    // DUN-14 das caixas (técnico, 15/12/2026): com a Referência e a caixa
    // já no Sankhya, calcula e lê; senão, fica para a inspeção ou a carga.
    const { refreshBoxEans } = await import("@/lib/integrations/sankhya-sync");
    const eans = await refreshBoxEans(user, product.id);
    if (eans?.status === "error") problems.push(eans.detail);
    else if (eans?.status === "done")
      detail = `${detail} · ${eans.detail.replace(/^Sankhya: produto \d+, /, "")}`;
    if (problems.length) {
      status = "error";
      detail = `${detail} · não foi: ${problems.join("; ")}`;
    } else status = "done";
  } catch (error) {
    status = "error";
    detail =
      kind === "create" && code
        ? `Sankhya: produto ${code} incluído, mas o envio parou: ${errorText(error)}`
        : `Sankhya: ${product.name}: ${errorText(error)}`;
  }
  if (fiscalNote) detail = `${detail} · ${fiscalNote}`;
  const fresh = (await store.get("supplier_requests", request.id)) ?? request;
  await saveValues(user, fresh, saved, {
    sendStatus: status,
    sendDetail: detail.slice(0, 2000),
    skipped,
    ...(kind === "create"
      ? {
          fiscal: fiscal?.products
            ? {
                ncm: fiscal.ncm,
                products: fiscal.products,
                values: fiscal.values,
              }
            : null,
        }
      : {}),
  });
  try {
    await store.create("process_events", {
      event: `sync:product:${kind}`,
      requestId: null,
      orderId: null,
      stockAction: "none",
      sankhyaAction: kind,
      top: null,
      status: status === "done" ? "done" : "error",
      detail: detail.slice(0, 2000),
      nunotaBefore: null,
      nunotaAfter: null,
      createdByUserId: user.id,
      entity: "product",
      entityId: product.id,
    });
  } catch (error) {
    console.error("[product-registration] log", error);
  }
  await audit(
    user,
    "product.registration_send",
    "product",
    product.id,
    `${detail} (cotação nº ${request.number}; ${Object.keys(formValues).length} campos; fora: ${skipped.length})`,
  );
  return status;
}

/* ------------------------------------------------------------------------ */
/* Pendências                                                                */
/* ------------------------------------------------------------------------ */

export interface RegistrationTaskDraft {
  kind: "product_registration" | "product_registration_video";
  title: string;
  detail: string;
  text: {
    title:
      "productRegistration.task.title" | "productRegistration.task.videoTitle";
    detail: "productRegistration.task.detail";
    values: Record<string, string>;
  };
  link: string;
  dueAt: null;
  sinceAt: string | null;
  loadedAt: string | null;
  ownerUserId: string | null;
}

/**
 * "Cadastrar o produto": a cotação aprovada do book com a amostra aprovada
 * e sem produto. Para a Wellmix que abre Produtos (o passo Cadastrar produto
 * do menu conta estas).
 */
export async function registrationTaskDrafts(
  user: User,
): Promise<RegistrationTaskDraft[]> {
  const { isWellmix } = await import("@/lib/auth/permissions");
  const { canOpen } = await import("@/lib/auth/screens");
  if (!isWellmix(user) || !canOpen(user, "productRegistration")) return [];
  const rows = (await registrationTaskRows()).sort(
    (a, b) => a.number - b.number,
  );
  const tasks: RegistrationTaskDraft[] = rows.map((r) => {
    const product =
      r.registration?.values.descrPt ??
      r.item.productName ??
      r.item.description ??
      r.item.factoryItemCode ??
      "—";
    const values = { n: String(r.number), product };
    return {
      kind: "product_registration" as const,
      title: `Cadastrar o produto: cotação nº ${r.number}`,
      detail: product,
      text: {
        title: "productRegistration.task.title" as const,
        detail: "productRegistration.task.detail" as const,
        values,
      },
      link: `/app/product-registration/${r.id}`,
      dueAt: null,
      sinceAt: r.decidedAt ?? r.createdAt,
      loadedAt: r.createdAt,
      ownerUserId: null,
    };
  });
  // "Assistir o vídeo do item" (dono, 11/12/2026): a cada login que cadastra,
  // enquanto não assistiu o vídeo atual do item (docs/PRODUCT_REGISTRATION.md,
  // "Vídeo do item"). Some quando ele assiste ou o produto é cadastrado.
  const withItem = rows.filter((r) => r.bookingItemId);
  if (!withItem.length) return tasks;
  const store = getStore();
  const items = await store.list("booking_items", {
    filter: { id: withItem.map((r) => r.bookingItemId!) },
  });
  const videoOf = new Map(
    items
      .filter((i) => i.videoDocumentId)
      .map((i) => [i.id, i.videoDocumentId!]),
  );
  if (!videoOf.size) return tasks;
  const watched = new Set(
    (
      await store.list("video_watches", {
        filter: { userId: user.id, status: "done" },
      })
    ).map((w) => w.documentId),
  );
  for (const task of [...tasks]) {
    const r = withItem.find((x) => task.link.endsWith(`/${x.id}`));
    const video = r ? videoOf.get(r.bookingItemId!) : undefined;
    if (!r || !video || watched.has(video)) continue;
    tasks.push({
      ...task,
      kind: "product_registration_video",
      title: `Assistir o vídeo do item: Pre-order nº ${r.number}`,
      text: { ...task.text, title: "productRegistration.task.videoTitle" },
      ownerUserId: user.id,
    });
  }
  return tasks;
}

/* ------------------------------------------------------------------------ */
/* Conversa com o GP                                                         */
/* ------------------------------------------------------------------------ */

/** Tamanho máximo de uma mensagem e quantas ficam na conversa. */
export const REGISTRATION_CHAT_MAX = 2000;
const CHAT_KEEP = 300;

/**
 * Escreve na conversa com o GP (dono, 30/11/2026): quem cadastra tira as
 * dúvidas e o GP responde. Avisa (só no portal) o GP, quando quem escreve é
 * outra pessoa, ou quem já escreveu na conversa e quem gravou o cadastro,
 * quando quem escreve é o GP.
 */
export async function postRegistrationChat(
  user: User,
  requestId: string,
  text: string,
): Promise<void> {
  assertWellmix(user);
  const body = text.trim().slice(0, REGISTRATION_CHAT_MAX);
  if (!body) throw new ProductRegistrationError("registration_chat_empty");
  const store = getStore();
  const request = await approvedRequest(requestId);
  const [lot, product, dictionary, overrides] = await Promise.all([
    request.bookingLotId
      ? store.get("booking_lots", request.bookingLotId).catch(() => null)
      : null,
    request.productId
      ? store.get("products", request.productId).catch(() => null)
      : null,
    readProductDictionary(),
    readFieldOverrides(),
  ]);
  const manager = await registrationManager(
    request,
    lot,
    product,
    resolveColumns(dictionary, overrides),
  );
  // Escrevem quem cadastra e o GP do item.
  if (!canRegister(user) && !ownsUser(user, manager.userId))
    throw new ForbiddenError();
  const message: RegistrationChatMessage = {
    id: crypto.randomUUID(),
    authorUserId: user.id,
    authorName: user.name,
    body,
    at: new Date().toISOString(),
  };
  const chat = [...(request.registrationChat ?? []), message].slice(-CHAT_KEEP);
  await store.update("supplier_requests", request.id, {
    registrationChat: chat,
  });
  const others =
    manager.userId && !ownsUser(user, manager.userId)
      ? [manager.userId]
      : [
          ...new Set(
            [
              ...chat.map((m) => m.authorUserId),
              request.registration?.savedByUserId ?? null,
            ].filter((id): id is string => !!id && id !== user.id),
          ),
        ];
  if (!others.length) return;
  const { notify } = await import("./notifications");
  const preview = body.length > 140 ? `${body.slice(0, 137)}...` : body;
  await notify(
    { userIds: others },
    {
      link: `/app/product-registration/${request.id}#conversa-gp`,
      kind: "action",
      inAppOnly: true,
      text: (t) => ({
        subject: t("productRegistration.chat.notifySubject", {
          n: request.number,
          name: user.name,
        }),
        body: preview,
      }),
    },
  ).catch((error) => {
    console.error("[product-registration] aviso da conversa", error);
  });
  await audit(
    user,
    "product_registration.chat",
    "supplier_requests",
    request.id,
    `Conversa com o GP: ${preview}`,
  ).catch(() => undefined);
}

/* ------------------------------------------------------------------------ */
/* Cópia de teste só no portal                                               */
/* ------------------------------------------------------------------------ */

/**
 * Cópia de teste só no portal (dono, 15/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Cópia de teste só no portal"): um caminho paralelo para testar as etapas
 * depois do cadastro. Copia o item aprovado da Consulta numa consulta própria
 * (marcada `portalOnly`), cria o produto com o que o cadastro já tem
 * preenchido e, dele, o pedido de compra com as entregas da programação. Nada
 * vai ao Sankhya, e o item original fica como está (segue pelo caminho normal
 * do portal). Só o administrador; a cópia será apagada depois dos testes.
 */
export async function createPortalTestCopy(
  user: User,
  requestId: string,
): Promise<{ requestId: string; productId: string; orderId: string }> {
  assertWellmix(user);
  if (!isAdmin(user)) throw new ForbiddenError();
  const store = getStore();
  const original = await approvedRequest(requestId);
  if (original.portalOnly)
    throw new ProductRegistrationError("portal_test_of_test");
  const ctx = await registrationContext(user, original.id);
  if (!ctx) throw new ProductRegistrationError("not_found");

  // A consulta da cópia: o mesmo item, num número e numa consulta próprios
  // (a consulta do original não muda e não conta a cópia).
  const {
    id: _id,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    ...rest
  } = original;
  void _id;
  void _createdAt;
  void _updatedAt;
  const clone = await store.create("supplier_requests", {
    ...rest,
    number: await store.nextNumber("supplier_request_number"),
    batchId: crypto.randomUUID(),
    productId: null,
    productAction: null,
    productLinkedAt: null,
    productLinkedByUserId: null,
    orderId: null,
    orderDraft: null,
    registration: null,
    registrationChat: null,
    portalOnly: true,
  });

  // O produto, com o que o cadastro já tem preenchido (sem o envio).
  const base = ctx.values.descrPt?.trim() || clone.item.description || "";
  const values = cleanValues({
    ...ctx.values,
    descrPt: `[TESTE] ${base}`.trim().slice(0, 160),
  });
  let line: ProductLine | null = null;
  if (values.group?.trim())
    line = await lineForGroup(values.group)
      .then((r) => r.line)
      .catch(() => null);
  if (!line) {
    const lot = clone.bookingLotId
      ? await store.get("booking_lots", clone.bookingLotId)
      : null;
    const lines = await store.list("product_lines", {
      filter: { active: true },
      orderBy: "name",
    });
    const families = await familyIndex();
    line =
      lines.find(
        (l) =>
          lot?.familyCode && families.familyOf(l.familyCode) === lot.familyCode,
      ) ??
      lines[0] ??
      null;
  }
  if (!line)
    throw new ProductRegistrationError("registration_required", ["f.group"]);
  const { createProductFromRequest } =
    await import("./supplier-request-product");
  // O item do book continua livre para o cadastro do original: a ligação
  // que a criação do produto faz no item volta ao que era.
  const bookItem = clone.bookingItemId
    ? await store.get("booking_items", clone.bookingItemId)
    : null;
  const created = await createProductFromRequest(
    user,
    clone.id,
    {
      name: values.descrPt || `[TESTE] ${clone.number}`,
      lineId: line.id,
      itemIds: [],
    },
    { access: "registration" },
  );
  await store.update("products", created.id, { portalOnly: true });
  if (bookItem)
    await store.update("booking_items", bookItem.id, {
      productId: bookItem.productId ?? null,
    });
  const product = await applyToProduct(
    user,
    { ...created, portalOnly: true },
    values,
    clone,
  );
  const linked = (await store.get("supplier_requests", clone.id)) ?? clone;
  await saveValues(user, linked, values, {
    sendStatus: "off",
    sendDetail: "portal_only",
    skipped: null,
  });

  // O pedido de compra (pai e entregas), com os dados do pedido de
  // importação que a tela de criação do pedido sugere; sem o Sankhya.
  const { inquiryOrderView } = await import("./inquiry-order");
  const view = await inquiryOrderView(user, clone.id);
  const { createPurchaseOrder } = await import("./purchase-order");
  const order = await createPurchaseOrder(
    user,
    [{ requestId: clone.id, quantity: null }],
    { importTerms: view?.terms ?? null, portalOnly: true },
  );
  const { spawnWaitingRounds } = await import("./purchase-rounds");
  await spawnWaitingRounds(user, order.id);
  await audit(
    user,
    "product_registration.portal_test_copy",
    "supplier_request",
    clone.id,
    `Cópia de teste só no portal do item nº ${original.number} (${original.id}): Pre-order nº ${clone.number}, produto ${product.id} e pedido #${order.number}; nada vai ao Sankhya`,
  );
  return { requestId: clone.id, productId: product.id, orderId: order.id };
}

/**
 * Campos do cadastro alterados fora da tela (dono, 18/12/2026: o tipo de
 * embalagem dos produtos do pedido virou "4 - COLOR BOX";
 * docs/PRODUCT_REGISTRATION.md, "Campos alterados fora da tela"): o valor
 * já está em `registration.values` e `registration.pendingFields` diz quais
 * campos faltam ir ao Sankhya. Vão só eles, na alteração do produto já
 * cadastrado (`pk` CODPROD), como iriam pelo "Enviar ao Sankhya" da tela.
 * Execução desligada, sem credencial ou cópia de teste: nada vai e a lista
 * fica para o próximo envio.
 */
export async function pushPendingRegistrationFields(): Promise<{
  status: "done" | "off";
  sent: string[];
  failed: string[];
}> {
  const store = getStore();
  const { getSankhyaErpSettings, getSankhyaConfigStatus } = await settings();
  const [erp, credentials, { syncedStamp }, { NOT_NULL }] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
    import("@/lib/integrations/sankhya-sync"),
    import("@/lib/db/store"),
  ]);
  if (!credentials.config || !erp.ordersEnabled)
    return { status: "off", sent: [], failed: [] };
  const requests = (
    await store.list("supplier_requests", {
      filter: { registration: NOT_NULL },
    })
  ).filter((r) => r.productId && r.registration?.pendingFields?.length);
  const sent: string[] = [];
  const failed: string[] = [];
  if (!requests.length) return { status: "done", sent, failed };
  const dictionary = await readProductDictionary();
  const columns = resolveColumns(dictionary, await readFieldOverrides());
  const present = new Set((dictionary?.fields ?? []).map((f) => f.column));
  const hasColumn = (column: string) => !dictionary || present.has(column);
  const never = new Set(NEVER_SEND);
  const { datasetSave } = await import("@/lib/integrations/sankhya-client");
  for (const request of requests) {
    const registration = request.registration!;
    const product = await store.get("products", request.productId!);
    const code = product?.sankhyaCode ?? null;
    if (!product || !code || product.portalOnly || request.portalOnly) continue;
    const pending = new Set(registration.pendingFields ?? []);
    const only = Object.fromEntries(
      Object.entries(registration.values).filter(
        ([id]) => pending.has(id) || pending.has(id.replace(/:name$/, "")),
      ),
    );
    const payload = sankhyaPayload(only, columns, null, hasColumn);
    const values = Object.fromEntries(
      Object.entries(payload.values).filter(
        ([c]) => c !== "REFFORN" && !never.has(c) && hasColumn(c),
      ),
    );
    let detail: string;
    let ok = false;
    try {
      if (!Object.keys(values).length)
        throw new Error(
          `nenhuma coluna do Sankhya para ${[...pending].join(", ")}`,
        );
      await datasetSave({ entity: "Produto", pk: { CODPROD: code }, values });
      ok = true;
      detail = `Sankhya: produto ${code} alterado (${Object.entries(values)
        .map(([c, v]) => `${c} = ${v}`)
        .join(", ")})`;
      sent.push(code);
    } catch (error) {
      detail = `Sankhya: ${product.name}: ${errorText(error)}`;
      failed.push(`${code}: ${errorText(error)}`);
    }
    const now = new Date().toISOString();
    await store.update("supplier_requests", request.id, {
      registration: {
        ...registration,
        pendingFields: ok ? null : registration.pendingFields,
        sendStatus: ok ? "done" : "error",
        sendDetail: detail.slice(0, 2000),
        sentAt: now,
      },
    });
    if (ok)
      await store
        .update("products", product.id, { sankhyaSyncedAt: syncedStamp() })
        .catch(() => null);
    await store
      .create("process_events", {
        event: "sync:product:update",
        requestId: null,
        orderId: null,
        stockAction: "none",
        sankhyaAction: "update",
        top: null,
        status: ok ? "done" : "error",
        detail: detail.slice(0, 2000),
        nunotaBefore: null,
        nunotaAfter: null,
        createdByUserId: "system",
        entity: "product",
        entityId: product.id,
      })
      .catch((error) =>
        console.error("[product-registration] pending log", error),
      );
  }
  return { status: "done", sent, failed };
}
