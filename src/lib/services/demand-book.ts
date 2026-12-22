import "server-only";

import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { getStore } from "@/lib/db";
import { NOT_NULL } from "@/lib/db/store";
import type { BookingItem, BookingLot, Request, User } from "@/lib/db/schema";
import { demandKeyOf, demandBookWithWellmix } from "@/lib/demand-book";
import { audit } from "./audit";

/*
 * Book de produtos novos de uma TS (dono, 22/12/2026;
 * docs/WANTED_PRODUCTS.md).
 *
 * - A TS salva com produto novo desejado (`requests.wantedPhotoId`) abre um
 *   book com um item por produto: a foto, o nome e as peças.
 * - O book fica com a Wellmix, que escolhe a família e completa os dados.
 *   "Enviar aos Suppliers" (`sendDemandBook`) abre a disputa, a mesma do book
 *   do GP (services/gp-book.ts), sem GP.
 * - Escolhido o Supplier, é um book da Wellmix como outro qualquer. A
 *   Pre-order e o pedido levam a solicitação do cliente (`demandIds`).
 */

export class DemandBookError extends Error {}

/** Solicitações abertas que ainda podem ter o book refeito pela edição. */
const OPEN = ["AWAITING_CUSTOMER", "REQUESTED"] as const;
/** A varredura não disputa com o envio que acabou de gravar a solicitação. */
const SWEEP_AFTER_MS = 2 * 60 * 1000;

const BLANK_ITEM: Omit<
  BookingItem,
  "id" | "createdAt" | "updatedAt" | "lotId" | "position"
> = {
  sourceRows: null,
  itemNumber: null,
  factoryItemCode: null,
  productName: null,
  description: null,
  incoterm: null,
  currency: null,
  price: null,
  masterCartonQty: null,
  innerQty: null,
  netWeightPcKg: null,
  grossWeightPcKg: null,
  cbmPerCarton: null,
  lengthCm: null,
  widthCm: null,
  heightCm: null,
  capacityMl: null,
  packageType: null,
  material: null,
  moq: null,
  colorAssortment: null,
  powerDetail: null,
  purchaseSchedule: null,
  departureIntervalDays: null,
  purchaseQty: null,
  plannedQty: null,
  sizeText: null,
  photoDocumentId: null,
  cardDocumentId: null,
  extras: null,
  analysis: null,
  productId: null,
  updatedByUserId: null,
};

const lotsOf = (key: string) =>
  getStore().list("booking_lots", { filter: { demandKey: key } });

const itemsOf = async (lotId: string) =>
  (await getStore().list("booking_items", { filter: { lotId } })).sort(
    (a, b) => a.position - b.position,
  );

/** O book da solicitação que não foi cancelado (nulo: não tem). */
export async function demandBookOf(key: string): Promise<BookingLot | null> {
  return (await lotsOf(key)).find((l) => l.status !== "cancelled") ?? null;
}

/** O book já saiu da mão da Wellmix: a encomenda não se edita mais. */
export async function demandBookSent(
  request: Pick<Request, "id" | "groupId">,
): Promise<boolean> {
  const lot = await demandBookOf(demandKeyOf(request));
  return !!lot && !demandBookWithWellmix(lot);
}

const itemFields = (r: Request) => ({
  demandRequestId: r.id,
  purchaseQty: Math.round(r.quantity),
  plannedQty: Math.round(r.quantity),
});

const fold = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
const photosOf = (i: BookingItem) => [
  i.photoDocumentId,
  ...(i.extraPhotoDocumentIds ?? []),
];

async function createItem(lotId: string, position: number, r: Request) {
  await getStore().create("booking_items", {
    ...BLANK_ITEM,
    ...itemFields(r),
    lotId,
    position,
    productName: r.productName,
    photoDocumentId: r.wantedPhotoId ?? null,
  });
}

async function openBook(
  user: User | null,
  key: string,
  requests: Request[],
): Promise<BookingLot> {
  const store = getStore();
  const first = requests[0];
  const actorId = user?.id ?? first.createdByUserId;
  const now = new Date().toISOString();
  const number = await store.nextNumber("booking_lot_number");
  const lot = await store.create("booking_lots", {
    number,
    status: "draft",
    supplierId: null,
    supplierHint: null,
    origin: null,
    // Não há planilha: a data do book é a do envio da TS (dia, em UTC).
    bookingDate: `${now.slice(0, 10)}T00:00:00.000Z`,
    sheetDate: null,
    // O Supplier também lê: nunca o nome do cliente.
    fileName: `TS nº ${first.number ?? "—"}`,
    fileDocumentId: null,
    sheetName: null,
    extraHeaders: null,
    itemCount: requests.length,
    businessType: null,
    closedAt: null,
    closedByUserId: null,
    analyzedAt: null,
    statusChangedAt: null,
    statusChangedByUserId: null,
    note: null,
    ownerUserId: actorId,
    createdByUserId: actorId,
    demandKey: key,
  });
  for (const [i, r] of requests.entries()) await createItem(lot.id, i, r);
  await audit(
    user,
    "booking_lot.create",
    "booking_lot",
    lot.id,
    `Book nº ${number}: aberto pela TS nº ${first.number ?? "—"} com ${requests.length} produto(s) novo(s)`,
  );
  const { bookingTeamIds } = await import("./gp-book");
  const { notify } = await import("./notifications");
  await notify(
    { userIds: await bookingTeamIds() },
    {
      kind: "action",
      link: `/app/booking/lots/${lot.id}#book-gp`,
      text: (t) => ({
        subject: t("demandBook.notify.opened.subject", { n: number }),
        body: t("demandBook.notify.opened.body", {
          items: requests.length,
          ts: first.number ?? "—",
        }),
      }),
    },
  ).catch((error) => console.error("notify(demand_book)", error));
  return lot;
}

/**
 * Deixa o book igual aos produtos novos da solicitação: abre, atualiza ou
 * cancela. Só mexe no book que ainda está com a Wellmix. `previousKey`: a
 * chave de antes de editar (a solicitação sozinha que virou lote, ou o
 * contrário). O que a Wellmix já completou em cada item fica.
 */
export async function syncDemandBook(
  user: User | null,
  key: string,
  previousKey: string = key,
): Promise<BookingLot | null> {
  const store = getStore();
  const [byGroup, single, current, previous] = await Promise.all([
    store.list("requests", { filter: { groupId: key }, orderBy: "createdAt" }),
    store.get("requests", key),
    demandBookOf(key),
    previousKey === key ? null : demandBookOf(previousKey),
  ]);
  const requests = [...byGroup, ...(single ? [single] : [])].filter(
    (r) => !!r.wantedPhotoId && r.status !== "CANCELLED",
  );
  const lot = current ?? previous;
  if (!lot) return requests.length ? openBook(user, key, requests) : null;
  if (!demandBookWithWellmix(lot))
    return lot.demandKey === key
      ? lot
      : store.update("booking_lots", lot.id, { demandKey: key });
  if (!requests.length) {
    const now = new Date().toISOString();
    const cancelled = await store.update("booking_lots", lot.id, {
      status: "cancelled",
      statusChangedAt: now,
      statusChangedByUserId: user?.id ?? null,
    });
    await audit(
      user,
      "booking_lot.demand_cancel",
      "booking_lot",
      lot.id,
      `Book nº ${lot.number} cancelado: a TS não tem mais produto novo`,
      { status: lot.status },
      { status: "cancelled" },
    );
    return cancelled;
  }
  // A foto diz qual item é de qual produto: editar a TS muda as posições, e
  // o id da solicitação fica com a posição. Sem a foto (a Wellmix trocou), o
  // id com o mesmo nome.
  const items = await itemsOf(lot.id);
  const left = new Set(items);
  const matched = new Map<string, BookingItem>();
  const claim = (r: Request, item: BookingItem | undefined) => {
    if (!item) return;
    matched.set(r.id, item);
    left.delete(item);
  };
  for (const r of requests)
    claim(
      r,
      [...left].find((i) => photosOf(i).includes(r.wantedPhotoId!)),
    );
  for (const r of requests)
    if (!matched.has(r.id))
      claim(
        r,
        [...left].find(
          (i) =>
            i.demandRequestId === r.id &&
            fold(i.productName) === fold(r.productName),
        ),
      );
  // O item que a própria Wellmix acrescentou (sem solicitação) não sai.
  for (const item of left)
    if (item.demandRequestId) await store.remove("booking_items", item.id);
  let position = Math.max(-1, ...items.map((i) => i.position)) + 1;
  for (const r of requests) {
    const item = matched.get(r.id);
    if (!item) {
      await createItem(lot.id, position++, r);
      continue;
    }
    await store.update("booking_items", item.id, {
      ...itemFields(r),
      // O nome que a Wellmix já reescreveu fica.
      ...(item.updatedByUserId ? {} : { productName: r.productName }),
    });
  }
  return store.update("booking_lots", lot.id, {
    demandKey: key,
    itemCount: (await itemsOf(lot.id)).length,
  });
}

/** O que falta para o book ir à disputa (vazio: pode ir). */
export function demandBookGaps(
  lot: Pick<BookingLot, "familyCode">,
  items: readonly BookingItem[],
): ("family" | "items" | "name" | "photo" | "quantity")[] {
  return [
    lot.familyCode ? null : ("family" as const),
    items.length ? null : ("items" as const),
    items.some((i) => !i.productName?.trim()) ? ("name" as const) : null,
    items.some((i) => !i.photoDocumentId) ? ("photo" as const) : null,
    items.some((i) => !((i.purchaseQty ?? i.plannedQty ?? 0) > 0))
      ? ("quantity" as const)
      : null,
  ].filter((g) => g !== null);
}

/** "Enviar aos Suppliers": a Wellmix concluiu o book e abre a disputa. */
export async function sendDemandBook(
  user: User,
  lotId: string,
): Promise<number> {
  if (!isWellmix(user)) throw new ForbiddenError();
  assertScreen(user, "booking");
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  if (!lot?.demandKey) throw new DemandBookError("not_found");
  if (!demandBookWithWellmix(lot))
    throw new DemandBookError("demand_book_sent");
  const items = await itemsOf(lot.id);
  const gaps = demandBookGaps(lot, items);
  if (gaps.length)
    throw new DemandBookError(
      gaps[0] === "family"
        ? "demand_book_family_required"
        : "demand_book_incomplete",
    );
  // NCM por aproximação, como no envio do book de um parceiro.
  const { classifyBookingItems } = await import("./booking-ncm");
  await classifyBookingItems(items);
  await store.update("booking_lots", lot.id, {
    demandSentAt: new Date().toISOString(),
  });
  await audit(
    user,
    "booking_lot.demand_send",
    "booking_lot",
    lot.id,
    `Book nº ${lot.number}: concluído pela Wellmix e enviado aos Suppliers da família ${lot.familyCode}`,
  );
  const { openGpOffers } = await import("./gp-book");
  return openGpOffers(lot.id, user);
}

/** De onde o book veio, para o quadro da Wellmix (com o cliente). */
export async function demandBookSource(lot: Pick<BookingLot, "demandKey">) {
  if (!lot.demandKey) return null;
  const store = getStore();
  const [byGroup, single] = await Promise.all([
    store.list("requests", { filter: { groupId: lot.demandKey } }),
    store.get("requests", lot.demandKey),
  ]);
  const requests = [...byGroup, ...(single ? [single] : [])].filter(
    (r) => !!r.wantedPhotoId,
  );
  const first = requests.find((r) => r.status !== "CANCELLED") ?? requests[0];
  if (!first) return null;
  const customer = await store.get("parties", first.customerId);
  return {
    href: `/app/requests/batch/${encodeURIComponent(lot.demandKey)}`,
    number: first.number ?? null,
    customerName: customer?.name ?? null,
    awaitingCustomer: first.status === "AWAITING_CUSTOMER",
    cancelled: requests.every((r) => r.status === "CANCELLED"),
    schedules: requests
      .filter((r) => r.status !== "CANCELLED")
      .map((r) => ({
        id: r.id,
        name: r.productName,
        quantity: r.quantity,
        rounds: r.schedule?.items ?? [],
      })),
  };
}

/**
 * Os books de produtos novos que esperam a Wellmix (Pendências): completar e
 * enviar, ou resolver o prazo que fechou sem aceite.
 */
export async function demandBooksPending(): Promise<
  { lot: BookingLot; noOffer: boolean }[]
> {
  const lots = await getStore().list("booking_lots", {
    filter: { demandKey: NOT_NULL, status: "draft" },
  });
  return lots.flatMap((lot): { lot: BookingLot; noOffer: boolean }[] => {
    if (demandBookWithWellmix(lot)) return [{ lot, noOffer: false }];
    return !lot.partnerId && lot.gpOfferClosedAt
      ? [{ lot, noOffer: true }]
      : [];
  });
}

/**
 * Solicitação com produto novo que ficou sem book (o envio falhou no meio):
 * abre o book. A que teve o book cancelado pela Wellmix não reabre.
 */
export async function openMissingDemandBooks(now: Date): Promise<number> {
  const store = getStore();
  const rows = await store.list("requests", {
    filter: { wantedPhotoId: NOT_NULL, status: [...OPEN] },
  });
  const keys = [
    ...new Set(
      rows
        .filter((r) => now.getTime() - Date.parse(r.createdAt) > SWEEP_AFTER_MS)
        .map(demandKeyOf),
    ),
  ];
  let opened = 0;
  for (const key of keys) {
    if ((await lotsOf(key)).length) continue;
    if (await syncDemandBook(null, key)) opened++;
  }
  return opened;
}

/**
 * O pedido nasceu do book: a solicitação do cliente ganha o produto que foi
 * cadastrado, para a venda e a reserva seguirem como as outras.
 */
export async function giveProductToDemands(
  rows: readonly { demandIds: readonly string[]; productId: string }[],
): Promise<void> {
  const store = getStore();
  for (const row of rows)
    for (const id of row.demandIds) {
      const demand = await store.get("requests", id);
      if (demand?.wantedPhotoId && !demand.productId)
        await store.update("requests", id, { productId: row.productId });
    }
}
