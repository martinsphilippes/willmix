import type {
  PurchaseQuoteResponse,
  QuoteProposal,
  QuoteProposalItem,
} from "@/lib/db/schema";
import { convertAmount } from "@/lib/fx-convert";
import type { FxRates } from "@/lib/pricing";
import { cartonsPerContainer } from "@/lib/purchase-rounds";

/*
 * Preço campeão da Pre-order de compra (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática").
 * Regra pura: sem banco, sem tela.
 *
 * - O preço comparável supõe um container cheio do produto: o preço EXW
 *   recebe o plus charge (valor fixo por container) dividido pelas peças que
 *   cabem nele; o FOB já é o comparável. Tudo na mesma moeda, pelo câmbio
 *   congelado na abertura da rodada.
 * - O campeão de um produto é o menor preço comparável.
 * - A proposta a cada fornecedor é o campeão de volta na moeda e no Incoterm
 *   dele, nunca acima do que ele já ofereceu.
 */

/** Casas do preço por peça na proposta. */
export const QUOTE_PRICE_DECIMALS = 4;
const K = 10 ** QUOTE_PRICE_DECIMALS;
/** Diferença relativa em que dois preços comparáveis são o mesmo. */
const TIE = 1e-6;

/** A caixa master do produto neste fornecedor. */
export interface ProductPack {
  piecesPerCarton: number | null;
  cbmPerCarton: number | null;
}

const pos = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

/** Peças do produto num container cheio (caixas inteiras); nulo sem a caixa. */
export function piecesPerContainer(
  pack: ProductPack | null | undefined,
  containerCbm: number,
): number | null {
  if (!pack || !pos(pack.piecesPerCarton) || !pos(pack.cbmPerCarton))
    return null;
  if (!pos(containerCbm)) return null;
  const pieces =
    cartonsPerContainer(pack.cbmPerCarton, containerCbm) * pack.piecesPerCarton;
  return pieces > 0 ? pieces : null;
}

/** A condição do fornecedor, a mesma para todos os produtos da resposta. */
export interface OfferTerms {
  currency: string | null;
  incoterm: string | null;
  /** Plus charge do EXW, por container, na moeda da resposta. */
  plusCharge: number | null;
}

export const offerTermsOf = (
  r: Pick<PurchaseQuoteResponse, "currency" | "incoterm" | "incotermValue">,
): OfferTerms => ({
  currency: r.currency,
  incoterm: r.incoterm,
  plusCharge: r.incotermValue ?? null,
});

const isExw = (terms: OfferTerms) =>
  (terms.incoterm ?? "").trim().toUpperCase() === "EXW";

/** O que o plus charge pesa em cada peça (0 no FOB); nulo sem como calcular. */
export function plusPerPiece(
  terms: OfferTerms,
  pieces: number | null,
): number | null {
  if (!isExw(terms)) return 0;
  if (terms.plusCharge === null || !(terms.plusCharge >= 0)) return null;
  if (terms.plusCharge === 0) return 0;
  return pieces ? terms.plusCharge / pieces : null;
}

/** Preço comparável de uma peça, na moeda base; nulo quando não dá para comparar. */
export function comparablePrice(
  unitPrice: number | null | undefined,
  terms: OfferTerms,
  pieces: number | null,
  base: string,
  rates: FxRates,
): number | null {
  if (!pos(unitPrice) || !terms.currency) return null;
  const plus = plusPerPiece(terms, pieces);
  if (plus === null) return null;
  return convertAmount(unitPrice + plus, terms.currency, base, rates, 10);
}

/**
 * O preço comparável de volta na condição do fornecedor (a moeda e o
 * Incoterm dele), arredondado para baixo. Nulo quando não sobra preço (o
 * plus charge dele sozinho já passa do campeão).
 */
export function priceInTerms(
  comparable: number,
  terms: OfferTerms,
  pieces: number | null,
  base: string,
  rates: FxRates,
): number | null {
  if (!terms.currency) return null;
  const plus = plusPerPiece(terms, pieces);
  if (plus === null) return null;
  const own = convertAmount(comparable, base, terms.currency, rates, 10);
  if (own === null) return null;
  const price = Math.floor((own - plus) * K + 1e-6) / K;
  return price > 0 ? price : null;
}

/** Oferta de um fornecedor pronta para comparar. */
export interface ComparableOffer {
  responseId: string;
  supplierId: string;
  /** Quando respondeu (desempate do campeão: quem ofereceu primeiro). */
  answeredAt: string | null;
  /** Preço comparável por produto; nulo = sem comparação. */
  prices: Record<string, number | null>;
}

export interface ChampionPick {
  productId: string;
  responseId: string;
  supplierId: string;
  price: number;
}

/** O menor preço comparável de cada produto; sem oferta comparável, fora. */
export function championsOf(
  productIds: readonly string[],
  offers: readonly ComparableOffer[],
): ChampionPick[] {
  const ordered = [...offers].sort(
    (a, b) =>
      (a.answeredAt ?? "").localeCompare(b.answeredAt ?? "") ||
      a.responseId.localeCompare(b.responseId),
  );
  return productIds.flatMap((productId) => {
    let best: ChampionPick | null = null;
    for (const o of ordered) {
      const price = o.prices[productId];
      if (price === null || price === undefined) continue;
      if (!best || price < best.price * (1 - TIE))
        best = {
          productId,
          responseId: o.responseId,
          supplierId: o.supplierId,
          price,
        };
    }
    return best ? [best] : [];
  });
}

/* ---- A resposta à contraproposta ---- */

/** O item aceito: o preço proposto, ou um novo que não passa dele. */
export const proposalItemAccepted = (i: QuoteProposalItem): boolean =>
  i.decision === "accept" ||
  (i.decision === "counter" &&
    i.unitPrice !== null &&
    i.counterPrice !== null &&
    i.counterPrice <= i.unitPrice);

/** Aceite integral: todos os produtos no preço campeão (ou abaixo dele). */
export const proposalFullyAccepted = (
  p: QuoteProposal | null | undefined,
): boolean => !!p && p.items.length > 0 && p.items.every(proposalItemAccepted);

/** Falta o fornecedor responder a contraproposta. */
export const proposalPending = (
  r: Pick<PurchaseQuoteResponse, "proposal">,
): boolean => !!r.proposal && !r.proposal.answeredAt;

/**
 * O preço que vale para o produto depois da rodada, na condição do
 * fornecedor: o aceito, o novo preço ou, sem aceite, o que ele já tinha
 * oferecido.
 */
export function finalUnitPrice(item: QuoteProposalItem): number {
  if (item.decision === "accept" && item.unitPrice !== null)
    return item.unitPrice;
  if (item.decision === "counter" && item.counterPrice !== null)
    return item.counterPrice;
  return item.offered;
}

/* ---- Quem fica com o quê ---- */

export interface FinalOffer {
  responseId: string;
  supplierId: string;
  /** Preço comparável final por produto. */
  prices: Record<string, number | null>;
}

/**
 * Desmembramento sem aceite integral: cada produto ao menor preço final. No
 * empate, fica com quem leva mais produtos (dono, 23/12/2026); persistindo,
 * na ordem das respostas. Devolve o fornecedor de cada produto.
 */
export function splitByLowest(
  productIds: readonly string[],
  offers: readonly FinalOffer[],
): Map<string, string> {
  const tied = new Map<string, string[]>();
  for (const id of productIds) {
    const known = offers.flatMap((o) => {
      const p = o.prices[id];
      return p === null || p === undefined ? [] : [{ id: o.responseId, p }];
    });
    if (!known.length) continue;
    const min = Math.min(...known.map((k) => k.p));
    tied.set(
      id,
      known.filter((k) => k.p <= min * (1 + TIE)).map((k) => k.id),
    );
  }
  const out = new Map<string, string>();
  // Primeiro, quem ganhou sozinho.
  for (const [id, who] of tied) if (who.length === 1) out.set(id, who[0]);
  for (;;) {
    const open = [...tied].filter(([id]) => !out.has(id));
    if (!open.length) return out;
    let best: { who: string; total: number; products: string[] } | null = null;
    for (const o of offers) {
      const products = open
        .filter(([, who]) => who.includes(o.responseId))
        .map(([id]) => id);
      if (!products.length) continue;
      const total =
        products.length +
        [...out.values()].filter((w) => w === o.responseId).length;
      if (!best || total > best.total)
        best = { who: o.responseId, total, products };
    }
    if (!best) return out;
    for (const id of best.products) out.set(id, best.who);
  }
}
