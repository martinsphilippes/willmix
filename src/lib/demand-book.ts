import type { BookingLot, Request } from "@/lib/db/schema";

/*
 * Book de produtos novos de uma TS (dono, 22/12/2026;
 * docs/WANTED_PRODUCTS.md): regras puras.
 */

/** A solicitação inteira: o lote ou, com um produto só, ela mesma. */
export const demandKeyOf = (r: Pick<Request, "id" | "groupId">) =>
  r.groupId ?? r.id;

/** O book ainda está com a Wellmix: não foi à disputa nem tem Supplier. */
export const demandBookWithWellmix = (
  lot: Pick<BookingLot, "demandKey" | "demandSentAt" | "partnerId" | "status">,
) =>
  !!lot.demandKey &&
  !lot.demandSentAt &&
  !lot.partnerId &&
  lot.status === "draft";

/**
 * O Supplier está escolhido e o book ainda não fechou: a TS volta a ser
 * editável, para a definição final (dono, 22/12/2026).
 */
export const demandBookFinal = (
  lot: Pick<BookingLot, "demandKey" | "partnerId" | "status">,
) => !!lot.demandKey && !!lot.partnerId && lot.status === "draft";

/** O Supplier do book é escolhido na disputa: book do GP ou de uma TS. */
export const contestLot = (
  lot: Pick<BookingLot, "gpPartyId" | "demandKey"> | null | undefined,
) => !!lot && (!!lot.gpPartyId || !!lot.demandKey);
