import type {
  BookingGpOffer,
  BookingLot,
  GpOfferStatus,
} from "@/lib/db/schema";

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): regras puras.
 *
 * O parceiro do tipo GP sobe o book com a arte, sem preço, sem Supplier e
 * sem loja. No envio, os Suppliers da família do book são convidados a dar
 * o aceite (declaram que fazem e dizem o preço de cada item). Fechado o
 * prazo, o portal escolhe o aceite de menor preço e o book segue o caminho
 * normal, marcado com o GP.
 */

/** O book é de um GP. */
export const isGpBook = (lot: Pick<BookingLot, "gpPartyId">) => !!lot.gpPartyId;

/** Em que ponto está o book do GP, para a tela. */
export type GpBookStage =
  /** O GP ainda preenche (falta enviar). */
  | "preparing"
  /** Enviado sem família: a Wellmix escolhe a família para convidar. */
  | "family"
  /** Os Suppliers convidados respondem (o prazo corre). */
  | "offers"
  /** O prazo fechou sem nenhum aceite. */
  | "no_offer"
  /** O Supplier está escolhido: o book segue o caminho normal. */
  | "chosen";

export function gpBookStage(
  lot: Pick<
    BookingLot,
    "status" | "partnerId" | "familyCode" | "gpOfferDueAt" | "gpOfferClosedAt"
  >,
): GpBookStage {
  if (lot.status === "preparing") return "preparing";
  if (lot.partnerId) return "chosen";
  if (lot.gpOfferClosedAt) return "no_offer";
  if (lot.gpOfferDueAt) return "offers";
  return lot.familyCode ? "offers" : "family";
}

/** O prazo dos convites: dias corridos a partir de agora. */
export function gpOfferDueAt(now: Date, days: number): string {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

/** O convite ainda aceita resposta (no prazo e sem escolha feita). */
export function gpOfferOpen(
  offer: Pick<BookingGpOffer, "status" | "dueAt">,
  lot: Pick<BookingLot, "partnerId" | "gpOfferClosedAt">,
  now: Date,
): boolean {
  if (lot.partnerId || lot.gpOfferClosedAt) return false;
  if (offer.status === "won" || offer.status === "lost") return false;
  return Date.parse(offer.dueAt) > now.getTime();
}

/** O aceite tem preço (acima de zero) em todos os itens do book. */
export function gpPricesComplete(
  prices: Record<string, number> | null | undefined,
  itemIds: readonly string[],
): boolean {
  if (!prices || !itemIds.length) return false;
  return itemIds.every((id) => {
    const value = prices[id];
    return typeof value === "number" && Number.isFinite(value) && value > 0;
  });
}

type Candidate = Pick<
  BookingGpOffer,
  "id" | "status" | "totalUsd" | "answeredAt" | "prices" | "partnerId"
>;

/**
 * O aceite vencedor: o de menor soma dos preços (em USD, pelo câmbio do dia
 * do aceite). No empate do menor preço, o Supplier indicado pelo GP tem a
 * preferência (dono, 19/12/2026); sem ele no empate, quem respondeu primeiro.
 * Fora do empate a indicação não conta: vence o menor preço. Só entram os
 * aceites com todos os itens com preço. Nulo: ninguém aceitou.
 */
export function pickGpWinner<T extends Candidate>(
  offers: readonly T[],
  itemIds: readonly string[],
  preferredPartnerId?: string | null,
): T | null {
  const valid = offers.filter(
    (o) =>
      o.status === "accepted" &&
      typeof o.totalUsd === "number" &&
      Number.isFinite(o.totalUsd) &&
      gpPricesComplete(o.prices, itemIds),
  );
  if (!valid.length) return null;
  const preferred = (o: T) =>
    preferredPartnerId && o.partnerId === preferredPartnerId ? 0 : 1;
  return [...valid].sort(
    (a, b) =>
      (a.totalUsd as number) - (b.totalUsd as number) ||
      preferred(a) - preferred(b) ||
      (a.answeredAt ?? "").localeCompare(b.answeredAt ?? "") ||
      a.id.localeCompare(b.id),
  )[0];
}

/**
 * O Supplier indicado pelo GP venceu pela preferência: empatou no menor
 * preço com outro(s) aceite(s).
 */
export function gpWonByPreference<T extends Candidate>(
  winner: T,
  offers: readonly T[],
  itemIds: readonly string[],
  preferredPartnerId?: string | null,
): boolean {
  if (!preferredPartnerId || winner.partnerId !== preferredPartnerId)
    return false;
  return offers.some(
    (o) =>
      o.id !== winner.id &&
      o.status === "accepted" &&
      o.totalUsd === winner.totalUsd &&
      gpPricesComplete(o.prices, itemIds),
  );
}

/** Tamanhos dos campos da indicação do GP. */
export const GP_INDICATION_MAX = { name: 160, email: 160, country: 60 };

/** Situações em que o Supplier ainda não respondeu. */
export const gpOfferPending = (status: GpOfferStatus) => status === "invited";

/** Tamanho máximo de uma mensagem da conversa do book do GP. */
export const GP_CHAT_MAX = 2000;
