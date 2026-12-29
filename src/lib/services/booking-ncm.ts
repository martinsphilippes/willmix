import "server-only";

import { isWellmix } from "@/lib/auth/permissions";
import { ownsUser } from "@/lib/auth/profile-view";
import { assertScreen } from "@/lib/auth/screens";
import {
  getStore,
  type BookingItem,
  type BookingLot,
  type ImportLicense,
  type User,
} from "@/lib/db";
import { normalizeNcm } from "@/lib/fiscal";
import {
  buildNcmIndex,
  matchNcm,
  ncmGroupKey,
  suggestNcms,
  type NcmCandidate,
  type NcmIndex,
  type NcmSuggestion,
} from "@/lib/ncm-match";
import { audit } from "./audit";

/*
 * NCM dos itens do booking (docs/BOOKING.md, "NCM do item").
 *
 * 1. Aproximação: o nome do item é comparado com os produtos do cadastro que
 *    têm NCM (nome do produto e descrições dos itens de booking já ligados a
 *    ele; código de fábrica igual vale como certo). Vale o do mais provável
 *    ou a moda entre os igualmente prováveis.
 * 2. Sem correspondência: o item vai para o despachante, que classifica os
 *    itens parecidos de uma vez (/app/ncm-items). A Wellmix também pode
 *    preencher no próprio booking.
 *
 * O NCM é obrigatório para fechar o booking e continua editável depois de
 * fechado: ao mudar, a previsão de preço do item é refeita.
 */

export class BookingNcmError extends Error {}

/**
 * Quem preenche o NCM do item: a Wellmix (tela Booking) ou o despachante com
 * empresa e com as Pendências no perfil (é onde está a fila, /app/ncm-items).
 */
export function assertNcmFiller(user: User) {
  if (isWellmix(user)) {
    assertScreen(user, "booking");
    return;
  }
  if (user.role === "broker" && user.partyId) {
    assertScreen(user, "tasks");
    return;
  }
  throw new BookingNcmError("forbidden");
}

export const canFillBookingNcm = (user: User) =>
  isWellmix(user) || (user.role === "broker" && !!user.partyId);

/* ------------------------------------------------------------------------ */
/* Aproximação                                                               */
/* ------------------------------------------------------------------------ */

/**
 * Produtos do cadastro com NCM (o do produto; sem ele, o da ficha mestre),
 * com os nomes e códigos pelos quais são reconhecidos.
 */
const ALL = 500_000;

export async function loadNcmCandidates(): Promise<NcmCandidate[]> {
  const store = getStore();
  const { listColumns } = await import("@/lib/db/lookup");
  const { NOT_NULL } = await import("@/lib/db/store");
  // Só as colunas e as linhas que a aproximação usa (desempenho, 05/12/2026):
  // antes, as quatro tabelas inteiras com todas as colunas (product_suppliers
  // passa de 140 mil linhas e 68 MB), o que levava a tela do book a ~16 s.
  const [products, sheets, linked, links] = await Promise.all([
    // Sem o teto padrão de 10 mil linhas: o cadastro do Sankhya passa disso.
    listColumns(store, "products", ["name", "ncm", "supplierSku", "sku"], {
      limit: ALL,
    }),
    store.list("purchase_sheets", { limit: ALL }),
    listColumns(
      store,
      "booking_items",
      ["productId", "description", "productName", "factoryItemCode"],
      { filter: { productId: NOT_NULL as never }, limit: ALL },
    ).catch(() => []),
    listColumns(store, "product_suppliers", ["productId", "supplierSku"], {
      filter: { supplierSku: NOT_NULL as never },
      limit: ALL,
    }).catch(() => []),
  ]);
  const sheetNcm = new Map<string, string>();
  for (const s of sheets) {
    const n = normalizeNcm(s.ncm);
    if (n && !sheetNcm.has(s.orderId)) sheetNcm.set(s.orderId, n);
  }
  const itemsOf = new Map<string, (typeof linked)[number][]>();
  for (const i of linked)
    if (i.productId) {
      const list = itemsOf.get(i.productId) ?? [];
      list.push(i);
      itemsOf.set(i.productId, list);
    }
  const skusOf = new Map<string, string[]>();
  for (const l of links)
    if (l.supplierSku) {
      const list = skusOf.get(l.productId) ?? [];
      list.push(l.supplierSku);
      skusOf.set(l.productId, list);
    }
  const out: NcmCandidate[] = [];
  for (const p of products) {
    const ncm = normalizeNcm(p.ncm) ?? sheetNcm.get(p.id) ?? null;
    if (!ncm) continue;
    const items = itemsOf.get(p.id) ?? [];
    out.push({
      productId: p.id,
      ncm,
      names: [
        p.name,
        ...items.flatMap((i) => [i.description, i.productName]),
      ].filter((n): n is string => !!n),
      codes: [
        p.supplierSku,
        p.sku,
        ...(skusOf.get(p.id) ?? []),
        ...items.map((i) => i.factoryItemCode),
      ].filter((c): c is string => !!c),
    });
  }
  return out;
}

/**
 * Classifica os itens sem NCM: os com correspondência ganham o NCM; os
 * outros vão para o despachante (marcados e avisados uma vez). Devolve
 * quantos de cada.
 */
export async function classifyBookingItems(
  items: BookingItem[],
  options: { candidates?: NcmCandidate[] } = {},
): Promise<{ matched: number; toBroker: number }> {
  const pending = items.filter((i) => !normalizeNcm(i.ncm));
  if (!pending.length) return { matched: 0, toBroker: 0 };
  const store = getStore();
  const candidates = options.candidates ?? (await loadNcmCandidates());
  const now = new Date().toISOString();
  let matched = 0;
  const newlyToBroker: BookingItem[] = [];
  const matchedNcms = new Set<string>();
  for (const item of pending) {
    const match = matchNcm(
      {
        names: [item.description, item.productName],
        code: item.factoryItemCode,
      },
      candidates,
    );
    if (match) {
      await store.update("booking_items", item.id, {
        ncm: match.ncm,
        ncmSource: "match",
        ncmMatchProductIds: match.productIds.slice(0, 20),
        ncmScore: match.score,
        ncmAt: now,
        ncmByUserId: null,
      });
      matched++;
      matchedNcms.add(match.ncm);
    } else if (!item.ncmRequestedAt) {
      await store.update("booking_items", item.id, { ncmRequestedAt: now });
      newlyToBroker.push(item);
    }
  }
  if (newlyToBroker.length) await notifyBrokers(newlyToBroker);
  if (matchedNcms.size) {
    const { requestNcmPrices } = await import("./product-price-kg");
    await requestNcmPrices(matchedNcms);
  }
  if (matched) await releaseFinishedNcmLots(pending.map((i) => i.lotId));
  return {
    matched,
    toBroker: pending.length - matched,
  };
}

async function notifyBrokers(items: BookingItem[]) {
  try {
    const brokers = await activeBrokers();
    if (!brokers.length) return;
    const groups = new Set(
      items.map((i) => ncmGroupKey(i.description ?? i.productName)),
    ).size;
    const { notify } = await import("./notifications");
    await notify(
      { userIds: brokers.map((u) => u.id) },
      {
        kind: "action",
        link: "/app/ncm-items",
        text: (t) => ({
          subject: t("bookingNcm.notify.subject", { n: items.length }),
          body: t("bookingNcm.notify.body", { n: items.length, groups }),
        }),
      },
    );
  } catch (error) {
    console.error("[booking-ncm] aviso ao despachante falhou", error);
  }
}

/** Há despachante com login ativo para receber os itens sem correspondência? */
export async function hasBroker(): Promise<boolean> {
  return (await activeBrokers()).length > 0;
}

/* ------------------------------------------------------------------------ */
/* Trava por book, com mais de um despachante (dono, 23/12/2026)             */
/* ------------------------------------------------------------------------ */

/** Os logins de despachante que recebem a fila do NCM. */
export async function activeBrokers(): Promise<User[]> {
  return (
    await getStore().list("users", { filter: { role: "broker", active: true } })
  ).filter((u) => !!u.partyId);
}

/** O item espera o despachante: foi para ele e segue sem NCM. */
const waitsNcm = (item: BookingItem) =>
  !!item.ncmRequestedAt && !normalizeNcm(item.ncm);

/**
 * Com quem está o NCM do book. Nulo: livre. A trava de um login desativado
 * (ou que deixou de ser despachante) não vale mais.
 */
const ncmHolder = (
  lot: Pick<BookingLot, "ncmLock"> | undefined,
  brokers: readonly User[],
): User | null => brokers.find((b) => b.id === lot?.ncmLock?.userId) ?? null;

/** Um book com item esperando o NCM, para a tabela da Mesa. */
export interface NcmLotRow {
  lotId: string;
  lotNumber: number;
  itemType: string | null;
  pending: number;
  holderName: string | null;
  lockedAt: string | null;
  canStart: boolean;
  canRelease: boolean;
}

/**
 * Os books da fila e com quem está cada um. Nulo com um despachante só (ou
 * nenhum): sem disputa, não há trava e ele classifica direto.
 */
export async function ncmLotRows(user: User): Promise<NcmLotRow[] | null> {
  assertNcmFiller(user);
  const brokers = await activeBrokers();
  if (brokers.length < 2) return null;
  const store = getStore();
  const lots = await store.list("booking_lots", {
    filter: { status: ["draft", "closed", "in_progress", "done"] },
  });
  const items = lots.length
    ? await store.list("booking_items", {
        filter: { lotId: lots.map((l) => l.id) },
      })
    : [];
  const pending = new Map<string, number>();
  for (const item of items)
    if (waitsNcm(item))
      pending.set(item.lotId, (pending.get(item.lotId) ?? 0) + 1);
  const rank = (row: NcmLotRow, mine: boolean) =>
    mine ? 0 : row.holderName ? 2 : 1;
  return lots
    .filter((lot) => pending.has(lot.id))
    .map((lot) => {
      const holder = ncmHolder(lot, brokers);
      const mine = !!holder && ownsUser(user, holder.id);
      const row: NcmLotRow = {
        lotId: lot.id,
        lotNumber: lot.number,
        itemType: lot.itemType ?? null,
        pending: pending.get(lot.id)!,
        holderName: holder?.name ?? null,
        lockedAt: holder ? (lot.ncmLock?.lockedAt ?? null) : null,
        canStart: !holder && user.role === "broker",
        canRelease: !!holder && (mine || isWellmix(user)),
      };
      return { row, rank: rank(row, mine) };
    })
    .sort((a, b) => a.rank - b.rank || a.row.lotNumber - b.row.lotNumber)
    .map(({ row }) => row);
}

/** "Iniciar trabalho": o NCM do book fica com o login que clicou. */
export async function startNcmLot(user: User, lotId: string): Promise<void> {
  assertNcmFiller(user);
  if (user.role !== "broker") throw new BookingNcmError("forbidden");
  const store = getStore();
  const [lot, brokers, items] = await Promise.all([
    store.get("booking_lots", lotId),
    activeBrokers(),
    store.list("booking_items", { filter: { lotId } }),
  ]);
  if (
    !lot ||
    lot.status === "cancelled" ||
    lot.status === "preparing" ||
    !items.some(waitsNcm)
  )
    throw new BookingNcmError("booking_ncm_lot_done");
  const holder = ncmHolder(lot, brokers);
  if (holder?.id === user.id) return;
  if (holder) throw new BookingNcmError("booking_ncm_lot_taken");
  const lock = { userId: user.id, lockedAt: new Date().toISOString() };
  await store.update("booking_lots", lotId, { ncmLock: lock });
  // Dois cliques no mesmo instante: vale o que ficou gravado.
  if ((await store.get("booking_lots", lotId))?.ncmLock?.userId !== user.id)
    throw new BookingNcmError("booking_ncm_lot_taken");
  await audit(
    user,
    "booking_lot.ncm_lock",
    "booking_lot",
    lotId,
    `Book nº ${lot.number}: ${user.name} iniciou a classificação do NCM`,
  );
}

/** Devolve o book à fila: quem está com ele ou a Wellmix. */
export async function releaseNcmLot(user: User, lotId: string): Promise<void> {
  assertNcmFiller(user);
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  if (!lot?.ncmLock) return;
  if (!isWellmix(user) && !ownsUser(user, lot.ncmLock.userId))
    throw new BookingNcmError("forbidden");
  await store.update("booking_lots", lotId, { ncmLock: null });
  await audit(
    user,
    "booking_lot.ncm_unlock",
    "booking_lot",
    lotId,
    `Book nº ${lot.number}: o NCM voltou à fila dos despachantes`,
  );
}

/** Todos os itens do book com NCM: a trava se solta sozinha. */
async function releaseFinishedNcmLots(lotIds: string[]): Promise<void> {
  const store = getStore();
  const ids = [...new Set(lotIds)];
  if (!ids.length) return;
  const lots = (
    await store.list("booking_lots", { filter: { id: ids } })
  ).filter((l) => l.ncmLock);
  if (!lots.length) return;
  const items = await store.list("booking_items", {
    filter: { lotId: lots.map((l) => l.id) },
  });
  for (const lot of lots)
    if (!items.some((i) => i.lotId === lot.id && waitsNcm(i)))
      await store.update("booking_lots", lot.id, { ncmLock: null });
}

/* ------------------------------------------------------------------------ */
/* Preencher                                                                 */
/* ------------------------------------------------------------------------ */

/**
 * NCM digitado pela Wellmix (no booking) ou pelo despachante (nos grupos).
 * Com a tabela fiscal carregada, o NCM tem de estar nela. Booking fechado ou
 * em andamento: a previsão de preço dos itens é refeita. Vazio tira o
 * NCM (só a Wellmix, no rascunho).
 */
export async function setBookingItemsNcm(
  user: User,
  itemIds: string[],
  raw: string,
  /**
   * Licença de importação (LI) do NCM, junto com ele (dono, 06/12/2026;
   * docs/ORDER_SIGNATURE.md, 2e). Ausente: a LI gravada não muda.
   */
  importLicense?: ImportLicense | null,
  /** Preço/kg (USD), gravado no NCM (dono, 28/12/2026). Ausente: não muda. */
  pricePerKg?: number,
): Promise<{ updated: number; reanalyzed: number }> {
  assertNcmFiller(user);
  const ids = [...new Set(itemIds)].slice(0, 200);
  if (!ids.length) throw new BookingNcmError("booking_ncm_no_items");
  const store = getStore();
  const trimmed = raw.trim();
  const ncm = trimmed ? normalizeNcm(trimmed) : null;
  if (trimmed && !ncm) throw new BookingNcmError("booking_ncm_invalid");
  if (!ncm && !isWellmix(user))
    throw new BookingNcmError("booking_ncm_invalid");
  if (ncm) {
    const { hasFiscalTable, lookupNcm } = await import("./fiscal");
    if ((await hasFiscalTable()) && !(await lookupNcm(ncm)))
      throw new BookingNcmError("booking_ncm_not_in_table");
  }
  const items = await store.list("booking_items", { filter: { id: ids } });
  if (items.length !== ids.length) throw new BookingNcmError("not_found");
  const lotIds = [...new Set(items.map((i) => i.lotId))];
  const lots = await store.list("booking_lots", { filter: { id: lotIds } });
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  for (const item of items) {
    const lot = lotOf.get(item.lotId);
    // Cancelado, ou ainda em preenchimento pelo parceiro (não foi enviado).
    if (!lot || lot.status === "cancelled" || lot.status === "preparing")
      throw new BookingNcmError("booking_lot_locked");
    // Sem NCM, só no rascunho (fechado exige NCM).
    if (!ncm && lot.status !== "draft")
      throw new BookingNcmError("booking_ncm_required");
  }
  // Com mais de um despachante, só quem iniciou o book classifica; corrigir
  // um item já classificado, de um book livre, segue aberto. A Wellmix sempre.
  if (user.role === "broker") {
    const brokers = await activeBrokers();
    if (brokers.length > 1)
      for (const item of items) {
        const holder = ncmHolder(lotOf.get(item.lotId), brokers);
        if (holder && holder.id !== user.id)
          throw new BookingNcmError("booking_ncm_lot_taken");
        if (!holder && waitsNcm(item))
          throw new BookingNcmError("booking_ncm_start_first");
      }
  }
  const now = new Date().toISOString();
  const source = isWellmix(user) ? "manual" : "broker";
  for (const item of items)
    await store.update("booking_items", item.id, {
      ncm,
      ncmSource: ncm ? source : null,
      ncmMatchProductIds: null,
      ncmScore: null,
      ncmAt: ncm ? now : null,
      ncmByUserId: ncm ? user.id : null,
      ...(importLicense !== undefined ? { importLicense } : {}),
      updatedByUserId: user.id,
    });
  if (ncm) {
    await releaseFinishedNcmLots(lotIds);
    const { requestNcmPrices, setNcmPrice } =
      await import("./product-price-kg");
    if (pricePerKg !== undefined) await setNcmPrice(user, ncm, pricePerKg);
    else await requestNcmPrices([ncm], user.id);
  }
  // Fechado: refaz a previsão de preço dos itens com o NCM novo.
  let reanalyzed = 0;
  const closed = items.filter((i) => {
    const s = lotOf.get(i.lotId)?.status;
    return s === "closed" || s === "in_progress" || s === "done";
  });
  if (closed.length) {
    const { scheduleBookingForecasts } =
      await import("./booking-price-forecast");
    const byLot = new Map<string, BookingItem[]>();
    for (const i of closed) {
      const list = byLot.get(i.lotId) ?? [];
      list.push({ ...i, ncm });
      byLot.set(i.lotId, list);
    }
    for (const list of byLot.values()) {
      await scheduleBookingForecasts(list, user.id);
      reanalyzed += list.length;
    }
  }
  await audit(
    user,
    "booking_item.ncm",
    "booking_item",
    ids[0],
    `NCM ${ncm ?? "-"} em ${ids.length} item(ns) de book (${source})`,
    null,
    { ncm, itemIds: ids },
  );
  return { updated: items.length, reanalyzed };
}

/* ------------------------------------------------------------------------ */
/* Tela do despachante                                                       */
/* ------------------------------------------------------------------------ */

/** O que o despachante vê de cada item: só o produto (sem fornecedor nem preço). */
export interface NcmWorkItem {
  id: string;
  description: string | null;
  productName: string | null;
  factoryItemCode: string | null;
  material: string | null;
  packageType: string | null;
  capacityMl: number | null;
  colorAssortment: string | null;
  powerDetail: string | null;
  size: string | null;
  lotNumber: number | null;
  requestedAt: string | null;
}

export interface NcmWorkGroup {
  key: string;
  items: NcmWorkItem[];
  /** Desde quando o grupo espera: o envio do item mais antigo. */
  sinceAt: string | null;
}

/**
 * Itens sem NCM que foram para o despachante, agrupados pelos parecidos.
 * Os do book que está com outro despachante não são pendência deste.
 */
export async function pendingNcmGroups(user: User): Promise<NcmWorkGroup[]> {
  assertNcmFiller(user);
  const store = getStore();
  let items: BookingItem[];
  let lots: BookingLot[];
  try {
    lots = await store.list("booking_lots", {
      filter: { status: ["draft", "closed", "in_progress", "done"] },
    });
    items = lots.length
      ? await store.list("booking_items", {
          filter: { lotId: lots.map((l) => l.id) },
        })
      : [];
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  const brokers = user.role === "broker" ? await activeBrokers() : [];
  const withOther = (lotId: string) => {
    const holder =
      brokers.length > 1 ? ncmHolder(lotOf.get(lotId), brokers) : null;
    return !!holder && !ownsUser(user, holder.id);
  };
  const groups = new Map<string, NcmWorkItem[]>();
  for (const i of items) {
    if (!waitsNcm(i) || withOther(i.lotId)) continue;
    const key = ncmGroupKey(i.description ?? i.productName);
    const list = groups.get(key) ?? [];
    const dims = [i.lengthCm, i.widthCm, i.heightCm];
    list.push({
      id: i.id,
      description: i.description,
      productName: i.productName,
      factoryItemCode: i.factoryItemCode,
      material: i.material,
      packageType: i.packageType,
      capacityMl: i.capacityMl,
      colorAssortment: i.colorAssortment,
      powerDetail: i.powerDetail,
      size: dims.every((d) => d !== null) ? dims.join(" × ") : null,
      lotNumber: lotOf.get(i.lotId)?.number ?? null,
      requestedAt: i.ncmRequestedAt ?? null,
    });
    groups.set(key, list);
  }
  return [...groups.entries()]
    .map(([key, list]) => ({
      key,
      items: list.sort((a, b) =>
        (a.description ?? "").localeCompare(b.description ?? ""),
      ),
      sinceAt:
        list
          .map((i) => i.requestedAt)
          .filter((d): d is string => !!d)
          .sort()[0] ?? null,
    }))
    .sort(
      (a, b) => b.items.length - a.items.length || a.key.localeCompare(b.key),
    );
}

/**
 * Uma linha da mesa do despachante (dono, 04/12/2026): o item do book com as
 * colunas do produto, as fotos, o grupo de parecidos e as sugestões de NCM.
 * Nunca o fornecedor, a fábrica nem o preço.
 */
export interface NcmDeskRow {
  id: string;
  /** O book do item (a 1ª vez na Mesa, dono, 17/12/2026; docs/STEP_TOUCHES.md). */
  lotId: string;
  lotNumber: number | null;
  lotItemType: string | null;
  family: string | null;
  itemNumber: string | null;
  factoryItemCode: string | null;
  name: string | null;
  description: string | null;
  material: string | null;
  packageType: string | null;
  masterCartonQty: number | null;
  innerQty: number | null;
  capacityMl: number | null;
  size: string | null;
  sizeText: string | null;
  netWeightPcKg: number | null;
  grossWeightPcKg: number | null;
  colorAssortment: string | null;
  powerDetail: string | null;
  group: string;
  photoIds: string[];
  ncm: string | null;
  ncmSource: string | null;
  ncmAt: string | null;
  /** Licença de importação dita com o NCM. */
  importLicense: ImportLicense | null;
  /** Preço/kg (USD) do NCM. */
  pricePerKg: number | null;
  requestedAt: string | null;
  /** Com quem está o NCM do book (só com mais de um despachante). */
  holder: string | null;
  /** Quem vê pode aplicar o NCM neste item agora. */
  workable: boolean;
  suggestions: Array<{
    ncm: string;
    score: number;
    description: string | null;
  }>;
}

/**
 * A mesa do despachante: todos os itens que foram para ele (os sem NCM e os
 * já classificados, para conferir e corrigir), dos books ativos.
 */
export async function ncmDeskRows(user: User): Promise<NcmDeskRow[]> {
  assertNcmFiller(user);
  const store = getStore();
  let items: BookingItem[];
  let lots: BookingLot[];
  try {
    lots = await store.list("booking_lots", {
      filter: { status: ["draft", "closed", "in_progress", "done"] },
    });
    items = lots.length
      ? (
          await store.list("booking_items", {
            filter: { lotId: lots.map((l) => l.id) },
          })
        ).filter((i) => !!i.ncmRequestedAt)
      : [];
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const lotOf = new Map(lots.map((l) => [l.id, l]));
  const codes = [
    ...new Set(lots.map((l) => l.familyCode).filter((c): c is string => !!c)),
  ];
  const families = codes.length
    ? await store.list("families", { filter: { code: codes } }).catch(() => [])
    : [];
  const familyOf = new Map(families.map((f) => [f.code, f.name]));
  const suggestions = await bookingNcmSuggestions(items).catch(
    () => new Map<string, NcmSuggestion[]>(),
  );
  const { lookupNcm } = await import("./fiscal");
  const described = new Map<string, string | null>();
  const describe = async (ncm: string) => {
    if (!described.has(ncm))
      described.set(
        ncm,
        (await lookupNcm(ncm).catch(() => null))?.description ?? null,
      );
    return described.get(ncm) ?? null;
  };
  const brokers = await activeBrokers();
  const locking = brokers.length > 1;
  const rows: NcmDeskRow[] = [];
  const { ncmPrices } = await import("./product-price-kg");
  const prices = await ncmPrices(items.map((i) => i.ncm));
  for (const i of items) {
    const lot = lotOf.get(i.lotId);
    const dims = [i.lengthCm, i.widthCm, i.heightCm];
    const ncm = normalizeNcm(i.ncm);
    const holder = locking ? ncmHolder(lot, brokers) : null;
    rows.push({
      holder: holder?.name ?? null,
      workable:
        !locking ||
        isWellmix(user) ||
        (holder ? ownsUser(user, holder.id) : !waitsNcm(i)),
      id: i.id,
      lotId: i.lotId,
      lotNumber: lot?.number ?? null,
      lotItemType: lot?.itemType ?? null,
      family: lot?.familyCode
        ? (familyOf.get(lot.familyCode) ?? lot.familyCode)
        : null,
      itemNumber: i.itemNumber,
      factoryItemCode: i.factoryItemCode,
      name: i.productName,
      description: i.description,
      material: i.material,
      packageType: i.packageType,
      masterCartonQty: i.masterCartonQty,
      innerQty: i.innerQty,
      capacityMl: i.capacityMl,
      size: dims.every((d) => d !== null) ? dims.join(" × ") : null,
      sizeText: i.sizeText,
      netWeightPcKg: i.netWeightPcKg,
      grossWeightPcKg: i.grossWeightPcKg,
      colorAssortment: i.colorAssortment,
      powerDetail: i.powerDetail,
      group: ncmGroupKey(i.description ?? i.productName),
      photoIds: [
        ...new Set(
          [i.photoDocumentId, ...(i.extraPhotoDocumentIds ?? [])].filter(
            (d): d is string => !!d,
          ),
        ),
      ],
      ncm: ncm || null,
      ncmSource: i.ncmSource ?? null,
      ncmAt: i.ncmAt ?? null,
      importLicense: i.importLicense ?? null,
      pricePerKg: (ncm && prices.get(ncm)?.pricePerKg) || null,
      requestedAt: i.ncmRequestedAt ?? null,
      suggestions: ncm
        ? []
        : await Promise.all(
            (suggestions.get(i.id) ?? []).map(async (sg) => ({
              ncm: sg.ncm,
              score: sg.score,
              description: await describe(sg.ncm),
            })),
          ),
    });
  }
  return rows.sort(
    (a, b) =>
      (a.lotNumber ?? 0) - (b.lotNumber ?? 0) ||
      (a.itemNumber ?? "").localeCompare(b.itemNumber ?? "", undefined, {
        numeric: true,
      }),
  );
}

/**
 * Foto de item de book para o despachante (mesa do NCM, dono, 04/12/2026):
 * só a dos itens que foram para ele, de book ativo.
 */
export async function brokerSeesNcmPhoto(
  user: User,
  documentId: string,
): Promise<boolean> {
  if (user.role !== "broker" || !user.partyId) return false;
  const store = getStore();
  // A principal pelo filtro; as adicionais, só se não achou.
  let items = await store.list("booking_items", {
    filter: { photoDocumentId: documentId },
  });
  if (!items.length)
    items = (await store.list("booking_items")).filter((i) =>
      (i.extraPhotoDocumentIds ?? []).includes(documentId),
    );
  items = items.filter((i) => !!i.ncmRequestedAt);
  if (!items.length) return false;
  const lots = await store.list("booking_lots", {
    filter: { id: [...new Set(items.map((i) => i.lotId))] },
  });
  return lots.some((l) =>
    ["draft", "closed", "in_progress", "done"].includes(l.status),
  );
}

/* ------------------------------------------------------------------------ */
/* Estimar de novo e sugestões                                               */
/* ------------------------------------------------------------------------ */

/**
 * "Estimar o NCM de novo" no booking: refaz a aproximação dos itens sem NCM
 * (o cadastro pode ter ganhado produtos desde a importação). Rascunho ou
 * fechado; cancelado não.
 */
export async function reclassifyBookingLot(
  user: User,
  lotId: string,
): Promise<{ matched: number; toBroker: number }> {
  if (!isWellmix(user)) throw new BookingNcmError("forbidden");
  assertScreen(user, "booking");
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  // Em preenchimento pelo parceiro: para a Wellmix ainda não existe.
  if (!lot || lot.status === "preparing")
    throw new BookingNcmError("not_found");
  if (lot.status === "cancelled")
    throw new BookingNcmError("booking_lot_locked");
  const items = await store.list("booking_items", { filter: { lotId } });
  const result = await classifyBookingItems(items);
  await audit(
    user,
    "booking_item.ncm",
    "booking_lot",
    lotId,
    `NCM estimado de novo no book nº ${lot.number}: ${result.matched} por aproximação, ${result.toBroker} sem correspondência`,
  );
  return result;
}

let cachedIndex: { at: number; index: NcmIndex } | null = null;
let loadingIndex: Promise<NcmIndex> | null = null;
/** O cadastro muda pouco no dia: o índice vale 15 min por instância. */
const INDEX_TTL_MS = 15 * 60_000;

/** O índice da aproximação; pedidos ao mesmo tempo esperam a mesma leitura. */
async function ncmIndex(): Promise<NcmIndex> {
  if (cachedIndex && Date.now() - cachedIndex.at <= INDEX_TTL_MS)
    return cachedIndex.index;
  loadingIndex ??= loadNcmCandidates()
    .then((candidates) => {
      const index = buildNcmIndex(candidates);
      cachedIndex = { at: Date.now(), index };
      return index;
    })
    .finally(() => {
      loadingIndex = null;
    });
  return loadingIndex;
}

/**
 * Sugestões de NCM (até 3) para os itens sem NCM, para a Wellmix escolher
 * com um clique na tabela do booking. Nada é gravado aqui.
 */
export async function bookingNcmSuggestions(
  items: BookingItem[],
): Promise<Map<string, NcmSuggestion[]>> {
  const out = new Map<string, NcmSuggestion[]>();
  const pending = items.filter((i) => !normalizeNcm(i.ncm));
  if (!pending.length) return out;
  const index = await ncmIndex();
  for (const item of pending) {
    const list = suggestNcms(
      {
        names: [item.description, item.productName],
        code: item.factoryItemCode,
        material: item.material,
      },
      index,
    );
    if (list.length) out.set(item.id, list);
  }
  return out;
}
