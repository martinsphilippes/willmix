import type {
  BookingLot,
  FactoryAuthorization,
  FactoryAuthScope,
  Party,
} from "@/lib/db";

/*
 * Primazia do Supplier e autorização da Factory (dono, 04/12/2026;
 * docs/SUPPLIER_PRIMACY.md). Regras puras, sem banco:
 *
 * 1. Quem age do lado do fornecedor é o Supplier do book (o "Fornecedor",
 *    `booking_lots.partnerId`): ele recebe as consultas e responde.
 * 2. A Factory (o cadastro de tipo Factory, a fábrica do book em
 *    `booking_lots.supplierId` ou um parceiro Factory) só age com autorização
 *    explícita da Wellmix para o book, o item do book ou o produto. Sem ela,
 *    com login, só consulta.
 * 3. A consulta nunca vai para a Factory por falta de Supplier: o book só
 *    fecha com o Supplier.
 */

/** O cadastro é uma Factory (só age com autorização). */
export const isFactoryParty = (party: Pick<Party, "type"> | null | undefined) =>
  party?.type === "factory";

/** As referências de um ponto do processo que uma autorização pode cobrir. */
export interface FactoryAuthRefs {
  lotId?: string | null;
  bookingItemId?: string | null;
  productIds?: readonly (string | null | undefined)[];
}

/** A chave que cobre cada referência, na ordem: book, item do book, produto. */
export function factoryAuthKeys(
  refs: FactoryAuthRefs,
): Array<{ scope: FactoryAuthScope; refId: string }> {
  const out: Array<{ scope: FactoryAuthScope; refId: string }> = [];
  if (refs.lotId) out.push({ scope: "book", refId: refs.lotId });
  if (refs.bookingItemId)
    out.push({ scope: "book_item", refId: refs.bookingItemId });
  for (const id of refs.productIds ?? [])
    if (id) out.push({ scope: "product", refId: id });
  return out;
}

/** Autorização em vigor (não revogada). */
export const activeAuthorization = (
  a: Pick<FactoryAuthorization, "revokedAt">,
) => !a.revokedAt;

/**
 * A Factory está autorizada neste ponto? Basta uma autorização em vigor que
 * cubra o book, o item ou um dos produtos. Com vários produtos (cotação de
 * compra), todos precisam estar cobertos: o book cobre todos os itens dele.
 */
export function factoryAuthorizedFor(
  partyId: string,
  refs: FactoryAuthRefs,
  authorizations: readonly Pick<
    FactoryAuthorization,
    "partyId" | "scope" | "refId" | "revokedAt"
  >[],
): boolean {
  const own = authorizations.filter(
    (a) => a.partyId === partyId && activeAuthorization(a),
  );
  if (!own.length) return false;
  const has = (scope: FactoryAuthScope, refId: string) =>
    own.some((a) => a.scope === scope && a.refId === refId);
  if (refs.lotId && has("book", refs.lotId)) return true;
  if (refs.bookingItemId && has("book_item", refs.bookingItemId)) return true;
  const products = (refs.productIds ?? []).filter((id): id is string => !!id);
  return products.length > 0 && products.every((id) => has("product", id));
}

/**
 * O Supplier do book: o Fornecedor (`partnerId`). Um parceiro do tipo
 * Factory como Fornecedor (o book que a própria fábrica lançou) só vale com
 * a autorização do book (`factoryOk`). A fábrica do book (`supplierId`) nunca
 * é o Supplier por falta dele.
 */
export function bookSupplierId(
  lot: Pick<BookingLot, "partnerId">,
  partner: Pick<Party, "id" | "type"> | null,
  factoryOk: boolean,
): string | null {
  if (!lot.partnerId || !partner || partner.id !== lot.partnerId) return null;
  if (isFactoryParty(partner) && !factoryOk) return null;
  return partner.id;
}

/** Por que o book não tem quem aja do lado do fornecedor. */
export type BookSupplierGap =
  "no_supplier" | "factory_unauthorized" | "no_login" | null;

export function bookSupplierGap(input: {
  partnerId: string | null;
  partner: Pick<Party, "type"> | null;
  factoryOk: boolean;
  hasLogin: boolean;
}): BookSupplierGap {
  if (!input.partnerId || !input.partner) return "no_supplier";
  if (isFactoryParty(input.partner) && !input.factoryOk)
    return "factory_unauthorized";
  if (!input.hasLogin) return "no_login";
  return null;
}
