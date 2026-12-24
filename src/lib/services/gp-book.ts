import "server-only";
import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import { ForbiddenError, isAdmin, isWellmix } from "@/lib/auth/permissions";
import { accessFromFunctions } from "@/lib/auth/function-access";
import { assertScreen, canOpen, screensFor } from "@/lib/auth/screens";
import { getStore } from "@/lib/db";
import { NOT_NULL } from "@/lib/db/store";
import { listByIds } from "@/lib/db/lookup";
import type {
  BookingGpOffer,
  BookingItem,
  BookingLot,
  Document,
  GpIndication,
  GpOfferMessage,
  Order,
  Party,
  SheetCurrency,
  SheetIncoterm,
  SupplierRequest,
  SupplierRequestSampling,
  User,
} from "@/lib/db/schema";
import {
  BOOK_FACTORY_MATCH_TYPES,
  BOOK_SUPPLIER_MATCH_TYPES,
  BOOK_SUPPLIER_TYPES,
  supplierKey,
} from "@/lib/booking-lots";
import { PARTY_EXTRA_DEFAULTS } from "@/lib/db/schema";
import { isLoginName, loginToEmail } from "@/lib/auth/login-id";
import {
  GP_CHAT_MAX,
  GP_INDICATION_MAX,
  gpWonByPreference,
  gpBookStage,
  gpOfferDueAt,
  gpOfferOpen,
  gpPricesComplete,
  pickGpWinner,
  type GpBookStage,
} from "@/lib/gp-book";
import { contestLot, demandBookWithWellmix } from "@/lib/demand-book";
import { sheetStatusOf } from "@/lib/inspection-sheet";
import { audit } from "./audit";

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md).
 *
 * - O GP (parceiro do tipo GP) sobe o book com a arte; o vínculo com ele é
 *   permanente (`booking_lots.gpPartyId`). O book nasce sem Supplier.
 * - No envio (ou quando a Wellmix escolhe a família), os Suppliers da
 *   família são convidados (`booking_gp_offers`): dão o aceite com o preço
 *   de cada item, ou recusam.
 * - Fechado o prazo, o portal escolhe o menor preço: o vencedor vira o
 *   Supplier do book e os preços dele entram nos itens.
 * - O GP nunca vê o nome do Supplier e o Supplier nunca vê o do GP: aqui
 *   nenhuma leitura para quem é de fora devolve nome, e-mail ou login do
 *   outro lado.
 */

export class GpBookError extends Error {}

/**
 * Book de produtos novos de uma TS (docs/WANTED_PRODUCTS.md): a mesma
 * disputa, sem GP. Os textos dizem "Wellmix" no lugar de "GP".
 */
const fromTs = (lot: Pick<BookingLot, "gpPartyId" | "demandKey">) =>
  !lot.gpPartyId && !!lot.demandKey;
const originLabel = (lot: Pick<BookingLot, "gpPartyId" | "demandKey">) =>
  fromTs(lot) ? "TS" : "GP";

const isGpType = (party: Pick<Party, "type"> | null | undefined) =>
  party?.type === "gp";

/** O cadastro GP de quem abre (login externo de um parceiro do tipo GP). */
export async function gpPartyOf(user: User): Promise<Party | null> {
  if (isWellmix(user) || !user.partyId || user.role !== "supplier") return null;
  const party = await getStore()
    .get("parties", user.partyId)
    .catch(() => null);
  return party?.active && isGpType(party) ? party : null;
}

/** O login é de um GP (o menu e as telas mudam para ele). */
export async function isGpUser(user: User): Promise<boolean> {
  return (await gpPartyOf(user)) !== null;
}

const ownsGpLot = (user: User, lot: Pick<BookingLot, "gpPartyId">) =>
  !isWellmix(user) &&
  user.role === "supplier" &&
  !!lot.gpPartyId &&
  ownsParty(user, lot.gpPartyId);

async function offersOf(lotId: string): Promise<BookingGpOffer[]> {
  try {
    return (
      await getStore().list("booking_gp_offers", { filter: { lotId } })
    ).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

async function itemsOf(lotId: string): Promise<BookingItem[]> {
  return (await getStore().list("booking_items", { filter: { lotId } })).sort(
    (a, b) => a.position - b.position,
  );
}

/** Quem da Wellmix abre a tela Booking (sem ninguém, os administradores). */
export async function bookingTeamIds(): Promise<string[]> {
  const team = await getStore().list("users", {
    filter: { role: ["admin", "operator"], active: true },
  });
  const { loadFunctionDefs } = await import("./team-functions");
  const defs = await loadFunctionDefs();
  const holders = team.filter((u) =>
    screensFor(u, accessFromFunctions(u.functions, defs)).has("booking"),
  );
  return (holders.length ? holders : team.filter(isAdmin)).map((u) => u.id);
}

const safeNotify = async (
  ...args: Parameters<typeof import("./notifications").notify>
) => {
  const { notify } = await import("./notifications");
  await notify(...args).catch((error) =>
    console.error("notify(gp_book)", error),
  );
};

/* ------------------------------------------------------------------------ */
/* Convites                                                                  */
/* ------------------------------------------------------------------------ */

/** Os Suppliers ativos ligados à família (Supplier e Trading). */
async function familySuppliers(familyCode: string): Promise<Party[]> {
  const store = getStore();
  const links = await store
    .list("party_families", { filter: { familyCode } })
    .catch(() => []);
  const ids = [...new Set(links.map((l) => l.partyId))];
  if (!ids.length) return [];
  const parties = await listByIds(store, "parties", ids);
  return parties.filter(
    (p) =>
      p.active && (BOOK_SUPPLIER_TYPES as readonly string[]).includes(p.type),
  );
}

/**
 * Abre os convites do book do GP para os Suppliers da família. Roda no
 * envio do book, quando a Wellmix escolhe a família e no "Convidar de
 * novo". Sem família, sem GP ou com o Supplier já escolhido, não faz nada.
 * Devolve quantos convites novos saíram.
 */
export async function openGpOffers(
  lotId: string,
  actor: User | null,
  options: { again?: boolean } = {},
): Promise<number> {
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  if (!lot || !contestLot(lot) || !lot.familyCode || lot.partnerId) return 0;
  // O da TS só vai à disputa depois de a Wellmix concluir o book.
  if (demandBookWithWellmix(lot)) return 0;
  if (lot.status !== "draft") return 0;
  const existing = await offersOf(lot.id);
  if (existing.length && !options.again && lot.gpOfferDueAt) return 0;
  const { getSettings } = await import("@/lib/settings");
  const { bookingInviteSlaDays } = await getSettings();
  const now = new Date();
  const dueAt = gpOfferDueAt(now, bookingInviteSlaDays);
  const suppliers = (await familySuppliers(lot.familyCode)).filter(
    (p) => p.id !== lot.gpPartyId,
  );
  // O Supplier indicado pelo GP concorre junto, mesmo fora da família.
  if (lot.gpSupplierId && !suppliers.some((p) => p.id === lot.gpSupplierId)) {
    const indicated = await store
      .get("parties", lot.gpSupplierId)
      .catch(() => null);
    if (indicated?.active && indicated.id !== lot.gpPartyId)
      suppliers.push(indicated);
  }
  const invited: string[] = [];
  for (const supplier of suppliers) {
    const old = existing.find((o) => o.partnerId === supplier.id);
    if (old) {
      // Convidar de novo: quem não respondeu ou recusou ganha o prazo novo;
      // o aceite já dado continua valendo.
      await store.update("booking_gp_offers", old.id, {
        dueAt,
        ...(old.status === "accepted" ? {} : { status: "invited" as const }),
      });
      if (old.status !== "accepted") invited.push(supplier.id);
      continue;
    }
    await store.create("booking_gp_offers", {
      lotId: lot.id,
      partnerId: supplier.id,
      status: "invited",
      dueAt,
      currency: null,
      incoterm: null,
      prices: null,
      totalUsd: null,
      note: null,
      answeredAt: null,
      answeredByUserId: null,
    });
    invited.push(supplier.id);
  }
  await store.update("booking_lots", lot.id, {
    gpOfferDueAt: dueAt,
    gpOfferClosedAt: null,
  });
  for (const partyId of invited)
    await safeNotify(
      { role: "supplier", partyId },
      {
        kind: "action",
        link: `/app/booking/gp/${lot.id}`,
        text: (t) => ({
          subject: t(
            fromTs(lot)
              ? "demandBook.notify.invite.subject"
              : "gpBook.notify.invite.subject",
            { n: lot.number },
          ),
          body: t(
            fromTs(lot)
              ? "demandBook.notify.invite.body"
              : "gpBook.notify.invite.body",
            {
              items: lot.itemCount,
              days: bookingInviteSlaDays,
            },
          ),
        }),
      },
    );
  // Família sem nenhum Supplier: a Wellmix precisa saber.
  if (!suppliers.length)
    await safeNotify(
      { userIds: await bookingTeamIds() },
      {
        kind: "alert",
        link: `/app/booking/lots/${lot.id}`,
        text: (t) => ({
          subject: t(
            fromTs(lot)
              ? "demandBook.notify.noSupplier.subject"
              : "gpBook.notify.noSupplier.subject",
            { n: lot.number },
          ),
          body: t("gpBook.notify.noSupplier.body"),
        }),
      },
    );
  await audit(
    actor,
    "booking_lot.gp_offers",
    "booking_lot",
    lot.id,
    `Book nº ${lot.number} (${originLabel(lot)}): ${invited.length} Supplier(s) convidado(s) da família ${lot.familyCode}, prazo até ${dueAt}`,
  );
  return invited.length;
}

/** "Convidar de novo" (Wellmix): prazo novo para quem não aceitou. */
export async function reopenGpOffers(user: User, lotId: string) {
  if (!isWellmix(user)) throw new ForbiddenError();
  assertScreen(user, "booking");
  const lot = await getStore().get("booking_lots", lotId);
  if (!lot || !contestLot(lot) || demandBookWithWellmix(lot))
    throw new GpBookError("not_found");
  if (lot.partnerId) throw new GpBookError("gp_book_chosen");
  if (!lot.familyCode) throw new GpBookError("gp_book_family_required");
  return openGpOffers(lot.id, user, { again: true });
}

/* ------------------------------------------------------------------------ */
/* Aceite do Supplier                                                        */
/* ------------------------------------------------------------------------ */

export interface GpOfferAnswer {
  accept: boolean;
  /** Declaração "posso fazer" marcada (obrigatória no aceite). */
  declared: boolean;
  currency: SheetCurrency | null;
  incoterm: SheetIncoterm | null;
  prices: Record<string, number>;
  note: string | null;
}

async function ownOffer(user: User, lotId: string) {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId)
    throw new ForbiddenError();
  assertScreen(user, "booking");
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  if (!lot || !contestLot(lot) || lot.status === "preparing")
    throw new GpBookError("not_found");
  const offer = (await offersOf(lot.id)).find((o) =>
    ownsParty(user, o.partnerId),
  );
  if (!offer) throw new GpBookError("not_found");
  return { lot, offer };
}

/** O Supplier convidado dá o aceite com os preços, ou recusa. */
export async function answerGpOffer(
  user: User,
  lotId: string,
  answer: GpOfferAnswer,
): Promise<BookingGpOffer> {
  const { lot, offer } = await ownOffer(user, lotId);
  const now = new Date();
  if (!gpOfferOpen(offer, lot, now)) throw new GpBookError("gp_offer_closed");
  const store = getStore();
  const note = answer.note?.trim().slice(0, 1000) || null;
  if (!answer.accept) {
    const declined = await store.update("booking_gp_offers", offer.id, {
      status: "declined",
      note,
      answeredAt: now.toISOString(),
      answeredByUserId: user.id,
    });
    await audit(
      user,
      "booking_gp_offer.decline",
      "booking_lot",
      lot.id,
      `Book nº ${lot.number} (${originLabel(lot)}): convite recusado pelo Supplier`,
    );
    return declined;
  }
  if (!answer.declared) throw new GpBookError("gp_offer_declare_required");
  if (!answer.currency) throw new GpBookError("gp_offer_currency_required");
  if (!answer.incoterm) throw new GpBookError("gp_offer_incoterm_required");
  const items = await itemsOf(lot.id);
  const ids = items.map((i) => i.id);
  const prices: Record<string, number> = {};
  for (const id of ids) {
    const value = answer.prices[id];
    if (typeof value === "number" && Number.isFinite(value) && value > 0)
      prices[id] = Math.round(value * 10000) / 10000;
  }
  if (!gpPricesComplete(prices, ids))
    throw new GpBookError("gp_offer_prices_required");
  const { getFxRates } = await import("./fx");
  const { convertAmount } = await import("@/lib/fx-convert");
  const sum = Object.values(prices).reduce((a, b) => a + b, 0);
  let totalUsd: number | null = null;
  try {
    totalUsd = convertAmount(
      sum,
      answer.currency,
      "USD",
      (await getFxRates()).rates,
      4,
    );
  } catch {
    totalUsd = null;
  }
  // Sem câmbio do dia: vale a soma na moeda do aceite (a Wellmix vê a moeda).
  if (totalUsd === null) totalUsd = Math.round(sum * 10000) / 10000;
  const accepted = await store.update("booking_gp_offers", offer.id, {
    status: "accepted",
    currency: answer.currency,
    incoterm: answer.incoterm,
    prices,
    totalUsd,
    note,
    answeredAt: now.toISOString(),
    answeredByUserId: user.id,
  });
  await audit(
    user,
    "booking_gp_offer.accept",
    "booking_lot",
    lot.id,
    `Book nº ${lot.number} (${originLabel(lot)}): aceite do Supplier com ${ids.length} preço(s)`,
    null,
    { currency: answer.currency, incoterm: answer.incoterm, totalUsd },
  );
  return accepted;
}

/* ------------------------------------------------------------------------ */
/* Fechamento do prazo                                                       */
/* ------------------------------------------------------------------------ */

/**
 * Fecha o prazo de um book do GP: escolhe o aceite de menor preço, que vira
 * o Supplier do book, e grava os preços dele nos itens. Sem aceite, o book
 * fica à espera da Wellmix (convidar de novo ou indicar o Supplier).
 */
export async function closeGpOffers(lotId: string): Promise<"chosen" | "none"> {
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  if (!lot || !contestLot(lot) || lot.partnerId || lot.gpOfferClosedAt)
    return "none";
  const [offers, items] = await Promise.all([
    offersOf(lot.id),
    itemsOf(lot.id),
  ]);
  const now = new Date().toISOString();
  const itemIds = items.map((i) => i.id);
  // No empate do menor preço, a preferência é do Supplier indicado pelo GP.
  const winner = pickGpWinner(offers, itemIds, lot.gpSupplierId);
  if (!winner) {
    await store.update("booking_lots", lot.id, { gpOfferClosedAt: now });
    await safeNotify(
      { userIds: await bookingTeamIds() },
      {
        kind: "alert",
        link: `/app/booking/lots/${lot.id}`,
        text: (t) => ({
          subject: t(
            fromTs(lot)
              ? "demandBook.notify.noOffer.subject"
              : "gpBook.notify.noOffer.subject",
            { n: lot.number },
          ),
          body: t("gpBook.notify.noOffer.body"),
        }),
      },
    );
    await audit(
      null,
      "booking_lot.gp_close",
      "booking_lot",
      lot.id,
      `Book nº ${lot.number} (${originLabel(lot)}): prazo fechado sem nenhum aceite`,
    );
    return "none";
  }
  const byPreference = gpWonByPreference(
    winner,
    offers,
    itemIds,
    lot.gpSupplierId,
  );
  for (const item of items) {
    const price = winner.prices?.[item.id];
    if (typeof price !== "number") continue;
    await store.update("booking_items", item.id, {
      price,
      currency: winner.currency,
      incoterm: winner.incoterm,
    });
  }
  await store.update("booking_lots", lot.id, {
    partnerId: winner.partnerId,
    gpOfferClosedAt: now,
    ...(lot.incoterm
      ? {}
      : winner.incoterm === "FOB"
        ? { incoterm: "FOB" as const }
        : {}),
  });
  for (const offer of offers)
    if (offer.status !== "declined")
      await store.update("booking_gp_offers", offer.id, {
        status: offer.id === winner.id ? "won" : "lost",
      });
  const link = `/app/booking/gp/${lot.id}`;
  await safeNotify(
    { role: "supplier", partyId: winner.partnerId },
    {
      kind: "done",
      link,
      text: (t) => ({
        subject: t(
          fromTs(lot)
            ? "demandBook.notify.won.subject"
            : "gpBook.notify.won.subject",
          { n: lot.number },
        ),
        body: t("gpBook.notify.won.body"),
      }),
    },
  );
  for (const offer of offers)
    if (offer.id !== winner.id && offer.status === "accepted")
      await safeNotify(
        { role: "supplier", partyId: offer.partnerId },
        {
          kind: "info",
          link,
          text: (t) => ({
            subject: t(
              fromTs(lot)
                ? "demandBook.notify.lost.subject"
                : "gpBook.notify.lost.subject",
              { n: lot.number },
            ),
            body: t("gpBook.notify.lost.body"),
          }),
        },
      );
  if (lot.gpPartyId)
    await safeNotify(
      { role: "supplier", partyId: lot.gpPartyId },
      {
        kind: "info",
        link,
        text: (t) => ({
          subject: t("gpBook.notify.chosenGp.subject", { n: lot.number }),
          body: t("gpBook.notify.chosenGp.body"),
        }),
      },
    );
  await safeNotify(
    { userIds: await bookingTeamIds() },
    {
      kind: "action",
      link: `/app/booking/lots/${lot.id}`,
      text: (t) => ({
        subject: t(
          fromTs(lot)
            ? "demandBook.notify.chosen.subject"
            : "gpBook.notify.chosen.subject",
          { n: lot.number },
        ),
        body: t("gpBook.notify.chosen.body"),
      }),
    },
  );
  if (fromTs(lot)) {
    const { announceFinalDefinition } = await import("./demand-book");
    await announceFinalDefinition(lot);
  }
  await audit(
    null,
    "booking_lot.gp_close",
    "booking_lot",
    lot.id,
    byPreference
      ? `Book nº ${lot.number} (${originLabel(lot)}): empate no menor preço (USD ${winner.totalUsd}); escolhido o Supplier indicado pelo GP`
      : `Book nº ${lot.number} (${originLabel(lot)}): Supplier escolhido pelo menor preço (USD ${winner.totalUsd})`,
    null,
    { partnerId: winner.partnerId, totalUsd: winner.totalUsd, byPreference },
  );
  return "chosen";
}

/**
 * Passada do prazo (job de hora em hora e a abertura das telas): fecha os
 * books do GP com o prazo vencido e abre os convites dos que ganharam a
 * família depois do envio.
 */
export async function sweepGpBooks(
  now = new Date(),
): Promise<{ closed: number; chosen: number; invited: number }> {
  const store = getStore();
  let lots: BookingLot[];
  try {
    const { openMissingDemandBooks } = await import("./demand-book");
    await openMissingDemandBooks(now);
    lots = (
      await Promise.all([
        store.list("booking_lots", {
          filter: { gpPartyId: NOT_NULL, status: "draft" },
        }),
        store.list("booking_lots", {
          filter: { demandKey: NOT_NULL, status: "draft" },
        }),
      ])
    ).flat();
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return { closed: 0, chosen: 0, invited: 0 };
    throw error;
  }
  const report = { closed: 0, chosen: 0, invited: 0 };
  for (const lot of lots) {
    if (lot.partnerId || lot.gpOfferClosedAt) continue;
    if (!lot.gpOfferDueAt) {
      if (lot.familyCode) report.invited += await openGpOffers(lot.id, null);
      continue;
    }
    if (Date.parse(lot.gpOfferDueAt) > now.getTime()) continue;
    report.closed++;
    if ((await closeGpOffers(lot.id)) === "chosen") report.chosen++;
  }
  return report;
}

/** A passada, sem derrubar a tela que a chamou. */
async function sweepQuietly() {
  await sweepGpBooks().catch((error) => console.error("sweepGpBooks", error));
}

/* ------------------------------------------------------------------------ */
/* Leituras                                                                  */
/* ------------------------------------------------------------------------ */

/** O item do book como o GP e o Supplier convidado veem (sem preço). */
export interface GpBookItemView {
  id: string;
  position: number;
  name: string;
  factoryItemCode: string | null;
  description: string | null;
  material: string | null;
  size: string | null;
  capacityMl: number | null;
  packageType: string | null;
  colors: string | null;
  masterCartonQty: number | null;
  innerQty: number | null;
  quantity: number | null;
  photoIds: string[];
  artDocumentId: string | null;
}

const sizeOf = (i: BookingItem) => {
  const dims = [i.lengthCm, i.widthCm, i.heightCm].filter(
    (v): v is number => typeof v === "number" && v > 0,
  );
  return i.sizeText?.trim() || (dims.length ? `${dims.join(" × ")} cm` : null);
};

const itemView = (i: BookingItem): GpBookItemView => ({
  id: i.id,
  position: i.position + 1,
  name: i.productName?.trim() || i.description?.trim() || "—",
  factoryItemCode: i.factoryItemCode ?? null,
  description: i.description ?? null,
  material: i.material ?? null,
  size: sizeOf(i),
  capacityMl: i.capacityMl ?? null,
  packageType: i.packageType ?? null,
  colors: i.colorAssortment ?? null,
  masterCartonQty: i.masterCartonQty ?? null,
  innerQty: i.innerQty ?? null,
  quantity: i.purchaseQty ?? i.plannedQty ?? null,
  photoIds: [i.photoDocumentId, ...(i.extraPhotoDocumentIds ?? [])].filter(
    (id): id is string => !!id,
  ),
  artDocumentId: i.artDocumentId ?? null,
});

/** Uma mensagem da conversa, sem o nome de quem escreveu. */
export interface GpChatEntry {
  id: string;
  side: "gp" | "supplier";
  body: string;
  at: string;
  mine: boolean;
}

const chatView = (
  offer: BookingGpOffer,
  mySide: "gp" | "supplier" | null,
): GpChatEntry[] =>
  (offer.chat ?? []).map((m) => ({
    id: m.id,
    side: m.side,
    body: m.body,
    at: m.at,
    mine: m.side === mySide,
  }));

/** O convite na lista do Supplier ("Books de GP"). */
export interface GpOfferRow {
  lotId: string;
  /** De quem é o book: do GP ou da Wellmix (produtos novos de uma TS). */
  from: "gp" | "wellmix";
  number: number;
  itemCount: number;
  dueAt: string;
  status: BookingGpOffer["status"];
  open: boolean;
}

/** Os convites de book do GP do Supplier que abre (os abertos primeiro). */
export async function listGpOffersFor(user: User): Promise<GpOfferRow[]> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId) return [];
  await sweepQuietly();
  const store = getStore();
  let offers: BookingGpOffer[];
  try {
    offers = await store.list("booking_gp_offers", {
      filter: { partnerId: partyFilter(user) },
    });
  } catch {
    return [];
  }
  if (!offers.length) return [];
  const lots = await listByIds(store, "booking_lots", [
    ...new Set(offers.map((o) => o.lotId)),
  ]);
  const now = new Date();
  return offers
    .flatMap((offer) => {
      const lot = lots.find((l) => l.id === offer.lotId);
      if (!lot || lot.status === "preparing" || lot.status === "cancelled")
        return [];
      return [
        {
          lotId: lot.id,
          from: fromTs(lot) ? ("wellmix" as const) : ("gp" as const),
          number: lot.number,
          itemCount: lot.itemCount,
          dueAt: offer.dueAt,
          status: offer.status,
          open: gpOfferOpen(offer, lot, now),
        },
      ];
    })
    .sort((a, b) => Number(b.open) - Number(a.open) || b.number - a.number);
}

/** Convites ainda sem resposta do Supplier (Pendências). */
export async function pendingGpOffersFor(user: User): Promise<GpOfferRow[]> {
  return (await listGpOffersFor(user)).filter(
    (o) => o.open && o.status === "invited",
  );
}

/** Amostragem de um item do book, para o GP validar. */
export interface GpSamplingView {
  requestId: string;
  requestNumber: number;
  item: string;
  status: SupplierRequestSampling["status"];
  round: number;
  files: { documentId: string; fileName: string; kind: "photo" | "video" }[];
  note: string | null;
  canReview: boolean;
  /** Quando o fornecedor enviou (o prazo de quem valida). */
  submittedAt: string | null;
}

/** Inspeção de um pedido nascido do book, para o GP validar. */
export interface GpInspectionView {
  orderId: string;
  orderNumber: number;
  submitted: number;
  approved: number;
  total: number;
  /** Quando o relatório mais antigo por validar foi enviado. */
  submittedAt: string | null;
}

/**
 * Amostra de um produto do pedido de amostras nascido do book, para o GP
 * aprovar (dono, 20/12/2026; docs/SAMPLE_FLOW.md, "Fotos da amostra e
 * aprovação"): as fotos (e o vídeo) que o fornecedor carregou.
 */
export interface GpSampleReviewView {
  orderId: string;
  orderNumber: number;
  requirementId: string;
  item: string;
  status: "pending" | "done" | "rejected";
  urgent: boolean;
  files: { documentId: string; label: string; kind: "photo" | "file" }[];
  note: string | null;
  canReview: boolean;
  /** Quando a última foto foi enviada (o prazo de quem aprova). */
  submittedAt: string | null;
}

export interface GpBookView {
  side: "gp" | "supplier";
  from: "gp" | "wellmix";
  lot: {
    id: string;
    number: number;
    status: BookingLot["status"];
    itemCount: number;
    familyCode: string | null;
    familyName: string | null;
    dueAt: string | null;
  };
  stage: GpBookStage;
  items: GpBookItemView[];
  /** GP: quantos convidados, quantos responderam e quantos aceitaram. */
  counts: { invited: number; answered: number; accepted: number } | null;
  /** GP: o Supplier e a fábrica que ele indicou (o que ele digitou). */
  indication: { supplier: string | null; factory: string | null } | null;
  /** Supplier: o convite dele. */
  offer: {
    status: BookingGpOffer["status"];
    open: boolean;
    dueAt: string;
    currency: SheetCurrency | null;
    incoterm: SheetIncoterm | null;
    prices: Record<string, number>;
    note: string | null;
  } | null;
  /** As conversas: o GP tem uma por Fornecedor (numerados), o Supplier, a dele. */
  threads: {
    offerId: string;
    /** "Fornecedor N" para o GP; para o Supplier, sempre o GP. */
    index: number;
    chosen: boolean;
    canWrite: boolean;
    messages: GpChatEntry[];
  }[];
  samplings: GpSamplingView[];
  inspections: GpInspectionView[];
  sampleReviews: GpSampleReviewView[];
}

async function familyNameOf(code: string | null | undefined) {
  if (!code) return null;
  try {
    const { listFamilies } = await import("./families");
    const families = await listFamilies();
    return families.find((f) => f.code === code)?.name ?? code;
  } catch {
    return code;
  }
}

/** As consultas dos itens do book. */
async function requestsOfLots(lotIds: string[]): Promise<SupplierRequest[]> {
  if (!lotIds.length) return [];
  return getStore()
    .list("supplier_requests", { filter: { bookingLotId: lotIds } })
    .catch(() => []);
}

/** Os pedidos nascidos das consultas (o Master control e os filhos). */
async function ordersOfRequests(
  requests: readonly SupplierRequest[],
): Promise<Order[]> {
  const roots = [
    ...new Set(
      requests.map((r) => r.orderId).filter((id): id is string => !!id),
    ),
  ];
  if (!roots.length) return [];
  const store = getStore();
  const [parents, children] = await Promise.all([
    listByIds(store, "orders", roots),
    store.list("orders", { filter: { parentOrderId: roots } }).catch(() => []),
  ]);
  return [...parents, ...children];
}

async function samplingViews(
  requests: readonly SupplierRequest[],
): Promise<GpSamplingView[]> {
  const { samplingFor, samplingCanReview } =
    await import("@/lib/supplier-request-sampling");
  return requests.flatMap((r) => {
    if (r.status === "cancelled") return [];
    const s = samplingFor(r);
    if (!s || s.skipped) return [];
    const last = [...(s.history ?? [])].reverse().find((e) => e.text);
    return [
      {
        requestId: r.id,
        requestNumber: r.number,
        item: r.item?.productName?.trim() || r.item?.description?.trim() || "—",
        status: s.status,
        round: s.round,
        files: (s.files ?? [])
          .filter((f) => f.round === s.round)
          .map((f) => ({
            documentId: f.documentId,
            fileName: f.fileName,
            kind: f.kind,
          })),
        note: last?.text ?? null,
        canReview: samplingCanReview(s),
        submittedAt: s.submittedAt ?? null,
      },
    ];
  });
}

async function inspectionViews(
  orders: readonly Order[],
): Promise<GpInspectionView[]> {
  if (!orders.length) return [];
  const store = getStore();
  const ids = orders.map((o) => o.id);
  const [sheets, items] = await Promise.all([
    store
      .list("inspection_sheets", { filter: { orderId: ids } })
      .catch(() => []),
    store.list("order_items", { filter: { orderId: ids } }).catch(() => []),
  ]);
  return orders.flatMap((order) => {
    const own = sheets.filter((s) => s.orderId === order.id);
    if (!own.length) return [];
    const waiting = own.filter((s) => sheetStatusOf(s) === "submitted");
    return [
      {
        orderId: order.id,
        orderNumber: order.number,
        submitted: waiting.length,
        approved: own.filter((s) => s.status === "approved").length,
        total: items.filter((i) => i.orderId === order.id).length,
        submittedAt:
          waiting
            .map((s) => s.submittedAt)
            .filter((d): d is string => !!d)
            .sort()[0] ?? null,
      },
    ];
  });
}

/** A amostra de cada produto dos pedidos de amostras, para o GP aprovar. */
async function sampleReviewViews(
  orders: readonly Order[],
): Promise<GpSampleReviewView[]> {
  const samples = orders.filter(
    (o) => o.sampleOrder && o.status !== "CANCELLED",
  );
  if (!samples.length) return [];
  const {
    LANE_KEYS,
    SAMPLE_MEDIA_KEYS,
    baseKeyOf,
    isRetiredSampleItem,
    itemIdOf,
    laneKey,
  } = await import("@/lib/purchase-lanes");
  const store = getStore();
  const ids = samples.map((o) => o.id);
  const [requirements, items] = await Promise.all([
    store.list("requirements", { filter: { orderId: ids } }).catch(() => []),
    store.list("order_items", { filter: { orderId: ids } }).catch(() => []),
  ]);
  return samples.flatMap((order) => {
    const own = requirements.filter((r) => r.orderId === order.id);
    return own
      .filter((r) => baseKeyOf(r.key) === LANE_KEYS.sampleReview)
      .flatMap((review) => {
        const itemId = itemIdOf(review.key)!;
        const media = SAMPLE_MEDIA_KEYS.flatMap((m) => {
          const r = own.find((x) => x.key === laneKey(m, itemId));
          return r && !isRetiredSampleItem(r) ? [r] : [];
        });
        const sent = media.filter((r) => r.status === "done");
        const ready =
          sent.length > 0 &&
          media.every((r) => r.required === false || r.status === "done");
        if (!ready && review.status !== "rejected" && review.status !== "done")
          return [];
        return [
          {
            orderId: order.id,
            orderNumber: order.number,
            requirementId: review.id,
            item: items.find((i) => i.id === itemId)?.name?.trim() || "—",
            status: review.status,
            urgent: !!order.sampleUrgent,
            files: sent
              .filter((r) => !!r.documentId)
              .map((r) => ({
                documentId: r.documentId!,
                label: baseKeyOf(r.key),
                kind:
                  r.type === "photo" ? ("photo" as const) : ("file" as const),
              })),
            note: review.status === "rejected" ? review.note : null,
            canReview: ready && review.status !== "done" && !review.held,
            submittedAt:
              sent
                .map((r) => r.submittedAt)
                .filter((d): d is string => !!d)
                .sort()
                .at(-1) ?? null,
          },
        ];
      });
  });
}

/**
 * O book do GP para quem é de fora: o GP dono (acompanha tudo, sem nomes) ou
 * um Supplier convidado (os itens, o convite dele e a conversa com o GP).
 * Nulo: não é dele.
 */
export async function getGpBookView(
  user: User,
  lotId: string,
): Promise<GpBookView | null> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId) return null;
  if (!canOpen(user, "booking")) return null;
  await sweepQuietly();
  const store = getStore();
  const lot = await store.get("booking_lots", lotId).catch(() => null);
  if (!lot || !contestLot(lot)) return null;
  const offers = await offersOf(lot.id);
  const gp = ownsGpLot(user, lot);
  const mine = gp ? null : offers.find((o) => ownsParty(user, o.partnerId));
  if (!gp && (!mine || lot.status === "preparing")) return null;
  const now = new Date();
  const items = (await itemsOf(lot.id)).map(itemView);
  const base = {
    from: fromTs(lot) ? ("wellmix" as const) : ("gp" as const),
    lot: {
      id: lot.id,
      number: lot.number,
      status: lot.status,
      itemCount: lot.itemCount,
      familyCode: lot.familyCode ?? null,
      familyName: await familyNameOf(lot.familyCode),
      dueAt: lot.gpOfferDueAt ?? null,
    },
    stage: gpBookStage(lot),
    items,
  };
  if (!gp && mine) {
    const chosen = lot.partnerId === mine.partnerId;
    return {
      ...base,
      side: "supplier",
      counts: null,
      indication: null,
      offer: {
        status: mine.status,
        open: gpOfferOpen(mine, lot, now),
        dueAt: mine.dueAt,
        currency: mine.currency,
        incoterm: mine.incoterm,
        prices: mine.prices ?? {},
        note: mine.note,
      },
      // A conversa é com o GP: o book da TS não tem.
      threads: fromTs(lot)
        ? []
        : [
            {
              offerId: mine.id,
              index: 1,
              chosen,
              canWrite: mine.status !== "declined" && mine.status !== "lost",
              messages: chatView(mine, "supplier"),
            },
          ],
      samplings: [],
      inspections: [],
      sampleReviews: [],
    };
  }
  const requests = await requestsOfLots([lot.id]);
  const orders = await ordersOfRequests(requests);
  return {
    ...base,
    side: "gp",
    counts: {
      invited: offers.length,
      answered: offers.filter((o) => o.status !== "invited").length,
      accepted: offers.filter((o) =>
        ["accepted", "won", "lost"].includes(o.status),
      ).length,
    },
    indication: lot.gpIndication
      ? {
          supplier: lot.gpIndication.supplier?.name ?? null,
          factory: lot.gpIndication.factory?.name ?? null,
        }
      : null,
    offer: null,
    // Depois da escolha, só a conversa com o Fornecedor escolhido.
    threads: offers
      .map((o, index) => ({ o, index: index + 1 }))
      .filter(({ o }) =>
        lot.partnerId ? o.partnerId === lot.partnerId : o.status !== "declined",
      )
      .map(({ o, index }) => ({
        offerId: o.id,
        index,
        chosen: lot.partnerId === o.partnerId,
        canWrite: true,
        messages: chatView(o, "gp"),
      })),
    samplings: await samplingViews(requests),
    inspections: await inspectionViews(orders),
    sampleReviews: await sampleReviewViews(orders),
  };
}

/** Os books do GP que abre, para as Pendências. */
async function ownGpLots(user: User): Promise<BookingLot[]> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId) return [];
  try {
    return await getStore().list("booking_lots", {
      filter: { gpPartyId: partyFilter(user) },
    });
  } catch {
    return [];
  }
}

/** O que espera o GP: amostras a validar e relatórios de inspeção enviados. */
export async function gpPendingFor(user: User): Promise<{
  preparing: BookingLot[];
  samplings: (GpSamplingView & { lotId: string })[];
  inspections: GpInspectionView[];
  sampleReviews: (GpSampleReviewView & { lotId: string })[];
}> {
  const lots = (await ownGpLots(user)).filter((l) => l.status !== "cancelled");
  if (!lots.length)
    return { preparing: [], samplings: [], inspections: [], sampleReviews: [] };
  const requests = await requestsOfLots(lots.map((l) => l.id));
  const samplings = (await samplingViews(requests))
    .filter((s) => s.canReview)
    .map((s) => ({
      ...s,
      lotId:
        requests.find((r) => r.id === s.requestId)?.bookingLotId ?? lots[0].id,
    }));
  const orders = await ordersOfRequests(requests);
  const inspections = (await inspectionViews(orders)).filter(
    (i) => i.submitted > 0,
  );
  // A amostra de cada produto a aprovar: o book do pedido (o pai dele).
  const lotOfOrder = (o: Order) =>
    requests.find((r) => r.orderId && r.orderId === (o.parentOrderId ?? o.id))
      ?.bookingLotId ?? lots[0].id;
  const sampleReviews = (await sampleReviewViews(orders))
    .filter((r) => r.canReview)
    .map((r) => ({
      ...r,
      lotId: lotOfOrder(orders.find((o) => o.id === r.orderId)!),
    }));
  return {
    preparing: lots.filter((l) => l.status === "preparing"),
    samplings,
    inspections,
    sampleReviews,
  };
}

/* ------------------------------------------------------------------------ */
/* O GP na consulta e no pedido                                              */
/* ------------------------------------------------------------------------ */

/** O login é do GP do book de onde a consulta saiu. */
export async function userIsGpOfRequest(
  user: User,
  request: Pick<SupplierRequest, "bookingLotId">,
): Promise<boolean> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId)
    return false;
  if (!request.bookingLotId) return false;
  const lot = await getStore()
    .get("booking_lots", request.bookingLotId)
    .catch(() => null);
  return !!lot && ownsGpLot(user, lot);
}

/** O login é do GP de algum book de onde o pedido (ou o pai dele) saiu. */
export async function userIsGpOfOrder(
  user: User,
  order: Pick<Order, "id" | "parentOrderId">,
): Promise<boolean> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId)
    return false;
  const store = getStore();
  const requests = await store
    .list("supplier_requests", {
      filter: { orderId: order.parentOrderId ?? order.id },
    })
    .catch(() => []);
  const lotIds = [
    ...new Set(
      requests.map((r) => r.bookingLotId).filter((id): id is string => !!id),
    ),
  ];
  if (!lotIds.length) return false;
  const lots = await listByIds(store, "booking_lots", lotIds);
  return lots.some((lot) => ownsGpLot(user, lot));
}

/**
 * Arquivo que o GP ou o Supplier convidado abre por causa do book do GP: a
 * foto e a arte dos itens (os dois), e, só para o GP, os arquivos da
 * amostragem das consultas e do relatório de inspeção dos pedidos do book.
 */
export async function gpBookSeesFile(
  user: User,
  doc: Pick<Document, "id" | "orderId" | "supplierRequestId">,
): Promise<boolean> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId)
    return false;
  const store = getStore();
  try {
    if (doc.supplierRequestId) {
      const request = await store.get(
        "supplier_requests",
        doc.supplierRequestId,
      );
      // Só os arquivos da amostragem (a negociação é da Wellmix com o
      // Supplier).
      return (
        !!request &&
        (request.sampling?.files ?? []).some((f) => f.documentId === doc.id) &&
        (await userIsGpOfRequest(user, request))
      );
    }
    if (doc.orderId) {
      // Só as fotos do relatório de inspeção e as fotos (e o vídeo) da
      // amostra de cada produto (dono, 20/12/2026).
      const [sheets, requirements] = await Promise.all([
        store
          .list("inspection_sheets", { filter: { orderId: doc.orderId } })
          .catch(() => []),
        store
          .list("requirements", { filter: { orderId: doc.orderId } })
          .catch(() => []),
      ]);
      const { isSampleMediaKey } = await import("@/lib/purchase-lanes");
      if (
        !sheets.some((s) =>
          Object.values(s.photos ?? {})
            .flat()
            .includes(doc.id),
        ) &&
        !requirements.some(
          (r) => isSampleMediaKey(r.key) && r.documentId === doc.id,
        )
      )
        return false;
      const order = await store.get("orders", doc.orderId);
      return !!order && (await userIsGpOfOrder(user, order));
    }
    const [gpLots, offers] = await Promise.all([
      store.list("booking_lots", { filter: { gpPartyId: partyFilter(user) } }),
      store.list("booking_gp_offers", {
        filter: { partnerId: partyFilter(user) },
      }),
    ]);
    const offerLots = offers.length
      ? (
          await listByIds(store, "booking_lots", [
            ...new Set(offers.map((o) => o.lotId)),
          ])
        ).filter((l) => contestLot(l) && l.status !== "preparing")
      : [];
    const lotIds = [...new Set([...gpLots, ...offerLots].map((l) => l.id))];
    if (!lotIds.length) return false;
    const items = await store.list("booking_items", {
      filter: { lotId: lotIds },
    });
    return items.some(
      (i) =>
        i.photoDocumentId === doc.id ||
        i.artDocumentId === doc.id ||
        (i.extraPhotoDocumentIds ?? []).includes(doc.id),
    );
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------------ */
/* Arte do item (o GP, enquanto preenche)                                    */
/* ------------------------------------------------------------------------ */

/** O GP sobe (ou troca) a arte de um item do book que ainda preenche. */
export async function setGpItemArt(
  user: User,
  itemId: string,
  file: File,
): Promise<void> {
  if (isWellmix(user)) throw new ForbiddenError();
  assertScreen(user, "booking");
  const store = getStore();
  const item = await store.get("booking_items", itemId);
  const lot = item ? await store.get("booking_lots", item.lotId) : null;
  if (!item || !lot || !ownsGpLot(user, lot))
    throw new GpBookError("not_found");
  if (lot.status !== "preparing") throw new GpBookError("booking_partner_sent");
  if (!file.size) throw new GpBookError("gp_art_required");
  const { uploadDocument } = await import("./documents");
  const doc = await uploadDocument(user, file, {
    type: (file.type ?? "").startsWith("image/") ? "photo" : "art",
    visibility: "internal",
  });
  await store.update("booking_items", item.id, {
    artDocumentId: doc.id,
    updatedByUserId: user.id,
  });
}

/* ------------------------------------------------------------------------ */
/* Indicação do GP: o Supplier e a fábrica dele (opcional)                   */
/* ------------------------------------------------------------------------ */

/*
 * Dono, 19/12/2026 (docs/GP_BOOK.md, seção 6): o GP pode indicar, sem
 * obrigação, o Supplier e a fábrica dele enquanto preenche o book. O que ele
 * digita fica no book até o envio; no envio vira cadastro, o Supplier ganha
 * o login dele e é convidado junto com os da família. A preferência dele só
 * vale no empate do menor preço (`pickGpWinner`).
 *
 * O GP não consulta o cadastro da Wellmix: ele digita, e o portal não diz se
 * o Supplier já existia. Cadastro que já existe nunca é alterado pelo que o
 * GP digitou, e o login dele só nasce pelo e-mail do próprio cadastro (o
 * e-mail digitado só vira login num cadastro novo).
 */

export interface GpIndicationInput {
  supplierName: string;
  supplierEmail: string;
  supplierContact: string;
  supplierCountry: string;
  factoryName: string;
  factoryCountry: string;
}

const cut = (value: string, max: number) => value.trim().slice(0, max) || null;

/** O e-mail já é login de alguém que não pode ser o Supplier de um book. */
async function emailBlocked(email: string, gpPartyId: string) {
  const store = getStore();
  const [login] = await store.list("users", { filter: { email }, limit: 1 });
  if (!login) return false;
  if (!login.partyId || login.partyId === gpPartyId) return true;
  const party = await store.get("parties", login.partyId).catch(() => null);
  return !party || !BOOK_SUPPLIER_MATCH_TYPES.includes(party.type);
}

/** O GP grava (ou tira, com tudo em branco) a indicação do book que preenche. */
export async function setGpIndication(
  user: User,
  lotId: string,
  input: GpIndicationInput,
): Promise<void> {
  if (isWellmix(user)) throw new ForbiddenError();
  assertScreen(user, "booking");
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  if (!lot || !ownsGpLot(user, lot)) throw new GpBookError("not_found");
  if (lot.status !== "preparing") throw new GpBookError("booking_partner_sent");
  const supplierName = cut(input.supplierName, GP_INDICATION_MAX.name);
  const rawEmail = input.supplierEmail.trim().toLowerCase();
  const factoryName = cut(input.factoryName, GP_INDICATION_MAX.name);
  let supplier: GpIndication["supplier"] = null;
  if (supplierName || rawEmail) {
    if (!supplierName) throw new GpBookError("gp_indication_name_required");
    // O login do Supplier é o e-mail dele: sem e-mail de verdade, não há
    // como ele receber o acesso.
    if (
      !rawEmail ||
      rawEmail.length > GP_INDICATION_MAX.email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ||
      loginToEmail(rawEmail) !== rawEmail ||
      isLoginName(rawEmail)
    )
      throw new GpBookError("gp_indication_email_required");
    if (await emailBlocked(rawEmail, lot.gpPartyId as string))
      throw new GpBookError("gp_indication_email_taken");
    supplier = {
      name: supplierName,
      email: rawEmail,
      contactName: cut(input.supplierContact, GP_INDICATION_MAX.name),
      country: cut(input.supplierCountry, GP_INDICATION_MAX.country),
    };
  }
  const factory: GpIndication["factory"] = factoryName
    ? {
        name: factoryName,
        country: cut(input.factoryCountry, GP_INDICATION_MAX.country),
      }
    : null;
  await store.update("booking_lots", lot.id, {
    gpIndication: supplier || factory ? { supplier, factory } : null,
  });
}

/** A indicação do book, para o GP dono (o que ele mesmo digitou). */
export async function gpIndicationOf(
  user: User,
  lotId: string,
): Promise<GpIndication | null> {
  if (isWellmix(user)) return null;
  const lot = await getStore()
    .get("booking_lots", lotId)
    .catch(() => null);
  return lot && ownsGpLot(user, lot) ? (lot.gpIndication ?? null) : null;
}

/** Antes do envio: a indicação ainda pode virar cadastro e login? */
export async function assertGpIndicationSendable(lot: BookingLot) {
  const email = lot.gpIndication?.supplier?.email;
  if (email && lot.gpPartyId && (await emailBlocked(email, lot.gpPartyId)))
    throw new GpBookError("gp_indication_email_taken");
}

/**
 * No envio do book: a indicação do GP vira cadastro. O Supplier que já
 * existe (pelo login, pelo e-mail ou pelo nome) é só ligado ao book; o novo
 * nasce Supplier (Trading) com o e-mail digitado e ganha o login dele na
 * hora, com o e-mail de definir a senha. A fábrica nova nasce Factory, sem
 * login. A Wellmix é avisada.
 */
export async function resolveGpIndication(lotId: string): Promise<void> {
  const store = getStore();
  const lot = await store.get("booking_lots", lotId);
  const indication = lot?.gpIndication;
  if (!lot?.gpPartyId || !indication) return;
  const gpParty = await store.get("parties", lot.gpPartyId).catch(() => null);
  const origin = `Indicado pelo GP ${gpParty?.name ?? ""} no book nº ${lot.number}.`;
  let supplier: Party | null = null;
  let supplierNew = false;
  let login: "has" | "created" | "missing" = "missing";
  if (indication.supplier && !lot.gpSupplierId) {
    const typed = indication.supplier;
    const [account] = await store.list("users", {
      filter: { email: typed.email },
      limit: 1,
    });
    const candidates = (
      await store.list("parties", {
        filter: { type: BOOK_SUPPLIER_MATCH_TYPES as never, active: true },
      })
    ).filter((p) => p.id !== lot.gpPartyId);
    const key = supplierKey(typed.name);
    supplier =
      (account?.partyId
        ? candidates.find((p) => p.id === account.partyId)
        : null) ??
      candidates.find(
        (p) => (p.email ?? "").trim().toLowerCase() === typed.email,
      ) ??
      candidates.find((p) => !!key && supplierKey(p.name) === key) ??
      null;
    // E-mail que já é login de outro tipo de cadastro: sem indicação (o
    // envio já recusou; aqui só não se cria nada por cima).
    if (!supplier && !account) {
      supplier = await store.create("parties", {
        ...PARTY_EXTRA_DEFAULTS,
        type: BOOK_SUPPLIER_TYPES[0],
        name: typed.name,
        country: typed.country ?? "China",
        email: typed.email,
        phone: null,
        taxId: null,
        contactName: typed.contactName,
        notes: origin,
        active: true,
      });
      supplierNew = true;
      await audit(
        null,
        "party.create",
        "party",
        supplier.id,
        `${supplier.name} (Supplier indicado pelo GP no book nº ${lot.number})`,
      );
    }
    if (supplier) {
      const { ensureSupplierLogin } = await import("./supplier-primacy");
      // Cadastro novo: o login nasce sempre. Cadastro que já existia: segue
      // a chave das Configurações (o e-mail é o do cadastro, não o digitado).
      const result = await ensureSupplierLogin(null, supplier.id, {
        force: supplierNew,
      });
      login = !result.ok ? "missing" : result.created ? "created" : "has";
    }
  }
  let factory: Party | null = null;
  let factoryNew = false;
  if (indication.factory && !lot.gpFactoryId) {
    const typed = indication.factory;
    const key = supplierKey(typed.name);
    factory =
      (
        await store.list("parties", {
          filter: { type: BOOK_FACTORY_MATCH_TYPES as never, active: true },
        })
      ).find(
        (p) => p.id !== lot.gpPartyId && !!key && supplierKey(p.name) === key,
      ) ?? null;
    if (!factory) {
      factory = await store.create("parties", {
        ...PARTY_EXTRA_DEFAULTS,
        type: "factory",
        name: typed.name,
        country: typed.country ?? "China",
        email: null,
        phone: null,
        taxId: null,
        notes: origin,
        active: true,
      });
      factoryNew = true;
      await audit(
        null,
        "party.create",
        "party",
        factory.id,
        `${factory.name} (fábrica indicada pelo GP no book nº ${lot.number})`,
      );
    }
  }
  if (!supplier && !factory) return;
  await store.update("booking_lots", lot.id, {
    ...(supplier ? { gpSupplierId: supplier.id } : {}),
    ...(factory ? { gpFactoryId: factory.id } : {}),
  });
  await safeNotify(
    { userIds: await bookingTeamIds() },
    {
      kind: "info",
      link: `/app/booking/lots/${lot.id}#book-gp`,
      text: (t) => ({
        subject: t("gpBook.notify.indication.subject", { n: lot.number }),
        body: [
          supplier
            ? t(
                supplierNew
                  ? "gpBook.notify.indication.supplierNew"
                  : "gpBook.notify.indication.supplier",
                { name: supplier.name },
              ) +
              " " +
              t(`gpBook.notify.indication.login.${login}`)
            : null,
          factory
            ? t(
                factoryNew
                  ? "gpBook.notify.indication.factoryNew"
                  : "gpBook.notify.indication.factory",
                { name: factory.name },
              )
            : null,
          t("gpBook.notify.indication.rule"),
        ]
          .filter(Boolean)
          .join(" "),
      }),
    },
  );
  await audit(
    null,
    "booking_lot.gp_indication",
    "booking_lot",
    lot.id,
    `Book nº ${lot.number} (${originLabel(lot)}): indicação do GP` +
      (supplier ? `, Supplier ${supplier.name}` : "") +
      (factory ? `, fábrica ${factory.name}` : ""),
    null,
    {
      gpSupplierId: supplier?.id ?? null,
      gpFactoryId: factory?.id ?? null,
      supplierNew,
      factoryNew,
      login,
    },
  );
}

/* ------------------------------------------------------------------------ */
/* Conversa GP ↔ Fornecedor (sem nomes)                                      */
/* ------------------------------------------------------------------------ */

/** Mensagem na conversa do book: o GP para um Fornecedor, ou o Fornecedor para o GP. */
export async function postGpChat(
  user: User,
  offerId: string,
  text: string,
): Promise<void> {
  if (isWellmix(user) || user.role !== "supplier" || !user.partyId)
    throw new ForbiddenError();
  assertScreen(user, "booking");
  const body = text.trim().slice(0, GP_CHAT_MAX);
  if (!body) throw new GpBookError("gp_chat_empty");
  const store = getStore();
  const offer = await store.get("booking_gp_offers", offerId);
  const lot = offer ? await store.get("booking_lots", offer.lotId) : null;
  if (!offer || !lot?.gpPartyId || lot.status === "preparing")
    throw new GpBookError("not_found");
  const side: GpOfferMessage["side"] | null = ownsGpLot(user, lot)
    ? "gp"
    : ownsParty(user, offer.partnerId)
      ? "supplier"
      : null;
  if (!side) throw new GpBookError("not_found");
  if (
    side === "supplier" &&
    (offer.status === "declined" || offer.status === "lost")
  )
    throw new GpBookError("gp_offer_closed");
  const message: GpOfferMessage = {
    id: crypto.randomUUID(),
    side,
    authorUserId: user.id,
    body,
    at: new Date().toISOString(),
  };
  await store.update("booking_gp_offers", offer.id, {
    chat: [...(offer.chat ?? []), message].slice(-300),
  });
  await safeNotify(
    {
      role: "supplier",
      partyId: side === "gp" ? offer.partnerId : lot.gpPartyId,
    },
    {
      kind: "info",
      inAppOnly: true,
      actor: null,
      link: `/app/booking/gp/${lot.id}#conversa`,
      text: (t) => ({
        subject: t(
          side === "gp"
            ? "gpBook.notify.chat.fromGp"
            : "gpBook.notify.chat.fromSupplier",
          { n: lot.number },
        ),
        body: body.slice(0, 200),
      }),
    },
  );
}

/* ------------------------------------------------------------------------ */
/* Painel da Wellmix (na página do book)                                     */
/* ------------------------------------------------------------------------ */

export interface GpBookPanel {
  /** Nulo: book de produtos novos de uma TS, sem GP. */
  gpName: string | null;
  stage: GpBookStage;
  dueAt: string | null;
  closedAt: string | null;
  familyCode: string | null;
  canReopen: boolean;
  /** O Supplier e a fábrica indicados pelo GP (cadastros). */
  gpSupplier: { id: string; name: string } | null;
  gpFactory: { id: string; name: string } | null;
  arts: {
    itemId: string;
    position: number;
    name: string;
    artDocumentId: string;
  }[];
  offers: {
    id: string;
    partnerId: string;
    partnerName: string;
    /** É o Supplier indicado pelo GP (preferência no empate). */
    indicated: boolean;
    hasLogin: boolean;
    status: BookingGpOffer["status"];
    currency: SheetCurrency | null;
    incoterm: SheetIncoterm | null;
    totalUsd: number | null;
    sum: number | null;
    answeredAt: string | null;
    note: string | null;
    chat: (GpChatEntry & { authorName: string | null })[];
  }[];
}

/** O quadro "Book do GP" da página do book (só a Wellmix; com os nomes). */
export async function gpBookPanel(
  user: User,
  lot: BookingLot,
): Promise<GpBookPanel | null> {
  if (!isWellmix(user) || !contestLot(lot)) return null;
  await sweepQuietly();
  const store = getStore();
  const fresh = (await store.get("booking_lots", lot.id)) ?? lot;
  const [offers, items] = await Promise.all([
    offersOf(lot.id),
    itemsOf(lot.id),
  ]);
  const partyIds = [
    ...offers.map((o) => o.partnerId),
    ...[lot.gpPartyId, fresh.gpSupplierId, fresh.gpFactoryId].filter(
      (id): id is string => !!id,
    ),
  ];
  const [parties, logins] = await Promise.all([
    listByIds(store, "parties", [...new Set(partyIds)]),
    offers.length
      ? store
          .list("users", {
            filter: { partyId: offers.map((o) => o.partnerId), active: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
  ]);
  const authorIds = [
    ...new Set(
      offers.flatMap((o) => (o.chat ?? []).map((m) => m.authorUserId)),
    ),
  ];
  const authors = authorIds.length
    ? await listByIds(store, "users", authorIds)
    : [];
  const nameOf = (id: string) => parties.find((p) => p.id === id)?.name ?? "—";
  return {
    gpName: lot.gpPartyId ? nameOf(lot.gpPartyId) : null,
    stage: gpBookStage(fresh),
    dueAt: fresh.gpOfferDueAt ?? null,
    closedAt: fresh.gpOfferClosedAt ?? null,
    familyCode: fresh.familyCode ?? null,
    canReopen:
      !fresh.partnerId &&
      !!fresh.familyCode &&
      fresh.status === "draft" &&
      !demandBookWithWellmix(fresh) &&
      (!!fresh.gpOfferClosedAt || !offers.length),
    gpSupplier: fresh.gpSupplierId
      ? { id: fresh.gpSupplierId, name: nameOf(fresh.gpSupplierId) }
      : null,
    gpFactory: fresh.gpFactoryId
      ? { id: fresh.gpFactoryId, name: nameOf(fresh.gpFactoryId) }
      : null,
    arts: items
      .filter((i) => !!i.artDocumentId)
      .map((i) => ({
        itemId: i.id,
        position: i.position + 1,
        name: itemView(i).name,
        artDocumentId: i.artDocumentId as string,
      })),
    offers: offers.map((o) => ({
      id: o.id,
      partnerId: o.partnerId,
      partnerName: nameOf(o.partnerId),
      indicated: o.partnerId === fresh.gpSupplierId,
      hasLogin: logins.some((u) => u.partyId === o.partnerId),
      status: o.status,
      currency: o.currency,
      incoterm: o.incoterm,
      totalUsd: o.totalUsd,
      sum: o.prices
        ? Math.round(
            Object.values(o.prices).reduce((a, b) => a + b, 0) * 10000,
          ) / 10000
        : null,
      answeredAt: o.answeredAt,
      note: o.note,
      chat: (o.chat ?? []).map((m) => ({
        id: m.id,
        side: m.side,
        body: m.body,
        at: m.at,
        mine: false,
        authorName: authors.find((u) => u.id === m.authorUserId)?.name ?? null,
      })),
    })),
  };
}
