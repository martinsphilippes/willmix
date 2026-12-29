import "server-only";

import {
  getStore,
  type PurchaseQuote,
  type PurchaseQuoteResponse,
  type SupplierRequest,
  type User,
} from "@/lib/db";
import {
  PURCHASING_FUNCTIONS,
  SHEET_CURRENCIES,
  SHEET_INCOTERMS,
  type QuoteAward,
  type QuoteHoldReason,
  type QuoteProposal,
  type QuoteProposalItem,
  type QuoteRound,
} from "@/lib/db/schema";
import {
  accessFromFunctions,
  assertCan,
  can,
} from "@/lib/auth/function-access";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { alignRoundsByDate } from "@/lib/consulta-rounds";
import { forEachInChunks } from "@/lib/in-chunks";
import type { FxRates } from "@/lib/pricing";
import { quoteItemKey } from "@/lib/purchase-demand";
import {
  championsOf,
  comparablePrice,
  finalUnitPrice,
  offerTermsOf,
  piecesPerContainer,
  priceInTerms,
  proposalFullyAccepted,
  splitByLowest,
  type ChampionPick,
  type ProductPack,
} from "@/lib/quote-champion";
import { quoteInnerState } from "@/lib/quote-inner";
import { appendQuoteEvent, quoteProductTerms } from "@/lib/quote-negotiation";
import {
  quoteNeedsSampling,
  quoteSamplingReady,
  skippedSampling,
} from "@/lib/quote-sampling";
import { getSettings } from "@/lib/settings";
import { baselineFromProduct } from "@/lib/supplier-sheet";
import { audit } from "./audit";
import { notify } from "./notifications";
import {
  PurchaseQuoteError,
  offerClosed,
  ownResponse,
  responseState,
  wellmixHolders,
} from "./purchase-quote";
import { itemsOccupancy, referenceContainer } from "./request-occupancy";
import { soldBeforeProducts } from "./supplier-sheets";

/*
 * Rodada do preço campeão da Pre-order de compra (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática").
 *
 * 1. Com as ofertas (duas ou mais) e ninguém mais no prazo, o portal compara
 *    os preços supondo um container cheio, acha o campeão de cada produto e
 *    devolve a todos a proposta com ele, na moeda e no Incoterm de cada um.
 * 2. Cada fornecedor aceita, recusa ou põe um novo preço, produto a produto.
 * 3. Um aceite integral: vira pedido sozinho. Mais de um: o Comprador
 *    escolhe. Nenhum: cada produto vai ao menor preço final, um pedido por
 *    fornecedor.
 * 4. Container incompleto, amostra faltando ou ninguém autorizado em nome de
 *    quem criar: o Comprador confere e confirma antes.
 * Só um respondeu, ou não dá para comparar algum produto: o Comprador decide.
 *
 * A passada é repetível: cada passo tem a sua trava (`claim`), para a tela, a
 * resposta do fornecedor e o agendamento não fazerem a mesma coisa duas vezes.
 */

const HOUR = 3_600_000;
const MINUTE = 60_000;
/** Depois disto, um passo cortado no meio pode ser retomado. */
const RETRY_MS = 20 * MINUTE;
/** Tempo de uma passada de criação de pedidos (a função tem 300 s). */
const PLACE_BUDGET_MS = 240_000;
/** Não começa outro pedido com menos do que isto. */
const PLACE_ROOM_MS = 150_000;

type Responses = PurchaseQuoteResponse[];
type Compared = Pick<
  PurchaseQuoteResponse,
  | "id"
  | "supplierId"
  | "prices"
  | "answeredAt"
  | "status"
  | "items"
  | "proposal"
> &
  Parameters<typeof offerTermsOf>[0];

const isDuplicate = (error: unknown) =>
  error instanceof Error &&
  /unique|duplicate|already exists|conflict/i.test(error.message);

/** Fica com o passo: o registro de auditoria com id certo só nasce uma vez. */
async function claim(
  quote: PurchaseQuote,
  step: string,
  summary: string,
): Promise<boolean> {
  try {
    await getStore().create("audit_log", {
      id: `qr-${quote.id}-${step}`,
      userId: null,
      action: `purchase_quote.round_${step.split("-")[0]}`,
      entity: "purchase_quote",
      entityId: quote.id,
      summary: `Pre-order de compra nº ${quote.number}: ${summary}`.slice(
        0,
        255,
      ),
      before: null,
      after: null,
    });
    return true;
  } catch (error) {
    if (isDuplicate(error)) return false;
    throw error;
  }
}

/** Trava de um passo curto: vale por alguns minutos (retoma se cortado). */
const claimShort = (
  quote: PurchaseQuote,
  step: string,
  now: Date,
  summary: string,
) =>
  claim(quote, `${step}-${Math.floor(now.getTime() / (5 * MINUTE))}`, summary);

async function load(quoteId: string) {
  const store = getStore();
  const quote = await store.get("purchase_quotes", quoteId);
  if (!quote) throw new PurchaseQuoteError("not_found");
  const responses = await store.list("purchase_quote_responses", {
    filter: { quoteId },
  });
  return { quote, responses };
}

/* ------------------------------------------------------------------------ */
/* Comparação                                                               */
/* ------------------------------------------------------------------------ */

const packKey = (responseId: string, productId: string) =>
  `${responseId}:${productId}`;

/**
 * A caixa master de cada produto em cada resposta: a da ficha técnica do
 * fornecedor; sem ela, a do book ou a do cadastro do produto.
 */
async function quotePacks(
  quote: PurchaseQuote,
  responses: readonly Pick<Compared, "id" | "items">[],
): Promise<Map<string, ProductPack>> {
  const products = await getStore()
    .list("products", {
      filter: { id: quote.items.map((i) => i.productId) },
    })
    .catch(() => []);
  const out = new Map<string, ProductPack>();
  for (const item of quote.items) {
    const product = products.find((p) => p.id === item.productId);
    const base = product ? baselineFromProduct(product) : null;
    for (const r of responses) {
      const sheet =
        r.items?.find((i) => i.productId === item.productId)?.sheet ?? null;
      out.set(packKey(r.id, item.productId), {
        piecesPerCarton:
          sheet?.masterBoxQty ||
          item.book?.snapshot.masterCartonQty ||
          base?.masterBoxQty ||
          null,
        cbmPerCarton:
          sheet?.cbm || item.book?.snapshot.cbmPerCarton || base?.cbm || null,
      });
    }
  }
  return out;
}

/** Os preços comparáveis de uma Pre-order de compra, prontos para a tela. */
export interface QuoteComparison {
  base: string;
  rates: FxRates;
  containerCbm: number;
  /** `<resposta>:<produto>` → preço comparável por peça; nulo = sem como. */
  prices: Map<string, number | null>;
  /** `<resposta>:<produto>` → peças num container cheio. */
  pieces: Map<string, number | null>;
  champions: ChampionPick[];
  /** Todo produto tem um campeão. */
  complete: boolean;
}

/**
 * Compara as ofertas supondo um container cheio de cada produto. Com a
 * rodada aberta, vale o câmbio e o container congelados nela; antes, os de
 * hoje. A moeda base é o dólar, ou a única moeda das ofertas.
 */
export async function compareQuote(
  quote: PurchaseQuote,
  responses: readonly Compared[],
  now = new Date(),
): Promise<QuoteComparison> {
  const answered = responses.filter((r) => r.status === "answered");
  const packs = await quotePacks(quote, answered);
  let base: string;
  let rates: FxRates;
  let containerCbm: number;
  if (quote.round) {
    base = quote.round.base;
    rates = Object.fromEntries(
      Object.entries(quote.round.rates).filter(([, v]) => v !== null),
    ) as FxRates;
    containerCbm = quote.round.containerCbm;
  } else {
    const currencies = [
      ...new Set(answered.map((r) => r.currency).filter(Boolean)),
    ] as string[];
    base = currencies.length === 1 ? currencies[0] : "USD";
    const [settings, fx] = await Promise.all([
      getSettings(),
      currencies.length > 1
        ? import("./fx").then((m) => m.getFxRates({ now })).catch(() => null)
        : null,
    ]);
    rates = fx?.rates ?? {};
    containerCbm =
      referenceContainer([], settings.containerTypes)?.capacityCbm ?? 0;
  }
  const prices = new Map<string, number | null>();
  const pieces = new Map<string, number | null>();
  const offers = answered.map((r) => {
    const own: Record<string, number | null> = {};
    for (const item of quote.items) {
      const key = packKey(r.id, item.productId);
      const perContainer = piecesPerContainer(packs.get(key), containerCbm);
      const price = comparablePrice(
        r.prices?.find((p) => p.productId === item.productId)?.unitPrice,
        offerTermsOf(r),
        perContainer,
        base,
        rates,
      );
      pieces.set(key, perContainer);
      prices.set(key, price);
      own[item.productId] = price;
    }
    return {
      responseId: r.id,
      supplierId: r.supplierId,
      answeredAt: r.answeredAt,
      prices: own,
    };
  });
  const ids = quote.items.map((i) => i.productId);
  const champions = championsOf(ids, offers);
  return {
    base,
    rates,
    containerCbm,
    prices,
    pieces,
    champions,
    complete: ids.length > 0 && champions.length === ids.length,
  };
}

/* ------------------------------------------------------------------------ */
/* A passada                                                                */
/* ------------------------------------------------------------------------ */

/**
 * Leva a Pre-order de compra ao próximo passo que não depende de ninguém:
 * abre a rodada do preço campeão, fecha a rodada respondida ou vencida.
 * Devolve o passo dado. A criação dos pedidos é à parte
 * (`placeQuoteOrders`): demora e não cabe na abertura de uma tela.
 */
export async function advanceQuote(
  quote: PurchaseQuote,
  responses: Responses,
  now = new Date(),
): Promise<"opened" | "settled" | null> {
  if (quote.status !== "open") return null;
  if (!quote.round) {
    if (responses.some((r) => !offerClosed(r, now))) return null;
    if (responses.filter((r) => r.status === "answered").length < 2)
      return null;
    return (await openRound(quote, now)) ? "opened" : null;
  }
  if (
    quote.round.stage === "proposal" &&
    responses.every((r) => responseState(r, now) !== "open")
  )
    return (await settleRound(quote, now)) ? "settled" : null;
  return null;
}

/** Abre a rodada: o campeão de cada produto e a proposta a cada fornecedor. */
async function openRound(before: PurchaseQuote, now: Date): Promise<boolean> {
  // Comparação antes da trava: sem campeão em todos os produtos, quem decide
  // é o Comprador, e a passada não deixa rastro.
  const first = await load(before.id);
  if (first.quote.status !== "open" || first.quote.round) return false;
  if (!(await compareQuote(first.quote, first.responses, now)).complete)
    return false;
  if (
    !(await claimShort(
      before,
      "open",
      now,
      "preços comparados, contraproposta com os campeões enviada",
    ))
  )
    return false;
  const { quote, responses } = await load(before.id);
  if (quote.status !== "open" || quote.round) return false;
  const c = await compareQuote(quote, responses, now);
  if (!c.complete) return false;
  const store = getStore();
  const dueAt = new Date(now.getTime() + quote.hours * HOUR).toISOString();
  const answered = responses.filter((r) => r.status === "answered");
  const asked: PurchaseQuoteResponse[] = [];
  for (const r of answered) {
    const terms = offerTermsOf(r);
    const items = quote.items.map((item): QuoteProposalItem => {
      const key = packKey(r.id, item.productId);
      const offered =
        r.prices?.find((p) => p.productId === item.productId)?.unitPrice ?? 0;
      const champion = c.champions.find((x) => x.productId === item.productId)!;
      const mine = c.prices.get(key) ?? null;
      // O campeão é ele (ou o preço dele é o mesmo): já está aceito.
      if (
        champion.responseId === r.id ||
        (mine !== null && mine <= champion.price * (1 + 1e-6))
      )
        return {
          productId: item.productId,
          offered,
          unitPrice: offered,
          own: true,
          decision: "accept",
          counterPrice: null,
        };
      const proposed = priceInTerms(
        champion.price,
        terms,
        c.pieces.get(key) ?? null,
        c.base,
        c.rates,
      );
      return {
        productId: item.productId,
        offered,
        unitPrice:
          proposed === null
            ? null
            : offered > 0
              ? Math.min(proposed, offered)
              : proposed,
        decision: null,
        counterPrice: null,
      };
    });
    const settled = items.every((i) => i.own);
    const proposal: QuoteProposal = {
      sentAt: now.toISOString(),
      items,
      answeredAt: settled ? now.toISOString() : null,
      answeredByUserId: settled ? r.answeredByUserId : null,
    };
    await store.update("purchase_quote_responses", r.id, {
      proposal,
      ...(settled ? {} : { dueAt, reminderSentAt: null }),
    });
    if (!settled) asked.push(r);
  }
  const round: QuoteRound = {
    stage: "proposal",
    openedAt: now.toISOString(),
    base: c.base,
    rates: { ...c.rates },
    containerCbm: c.containerCbm,
    champions: c.champions.map((x) => ({
      productId: x.productId,
      responseId: x.responseId,
      price: x.price,
    })),
  };
  await store.update("purchase_quotes", quote.id, { round });
  for (const r of asked)
    await notify(
      { partyId: r.supplierId, role: "supplier" },
      {
        kind: "action",
        link: `/app/purchase-quotes/${quote.id}`,
        text: (t) => ({
          subject: t("quote.notify.proposal.subject", {
            n: String(quote.number),
          }),
          body: t("quote.notify.proposal.body", {
            hours: String(quote.hours),
          }),
        }),
      },
    ).catch((error) => console.error("notify(quote.proposal)", error));
  return true;
}

/** Os produtos da contraproposta que ainda estão na Pre-order. */
const liveProposal = (
  quote: Pick<PurchaseQuote, "items">,
  proposal: QuoteProposal | null | undefined,
): QuoteProposal | null =>
  proposal
    ? {
        ...proposal,
        items: proposal.items.filter((i) =>
          quote.items.some((x) => x.productId === i.productId),
        ),
      }
    : null;

/** Preço final de um produto na resposta, na condição do fornecedor. */
export function closingPrice(
  r: Pick<PurchaseQuoteResponse, "prices" | "proposal">,
  productId: string,
): number | null {
  const item = r.proposal?.items.find((i) => i.productId === productId);
  if (item) return finalUnitPrice(item);
  return r.prices?.find((p) => p.productId === productId)?.unitPrice ?? null;
}

const awardOf = (
  r: PurchaseQuoteResponse,
  productIds: readonly string[],
): QuoteAward => ({
  responseId: r.id,
  supplierId: r.supplierId,
  items: productIds.map((productId) => ({
    productId,
    unitPrice: closingPrice(r, productId) ?? 0,
  })),
});

/** Fecha a rodada: quem aceitou tudo, ou o desmembramento pelo menor preço. */
async function settleRound(before: PurchaseQuote, now: Date): Promise<boolean> {
  if (!(await claimShort(before, "settle", now, "contraproposta encerrada")))
    return false;
  const { quote, responses } = await load(before.id);
  const round = quote.round;
  if (quote.status !== "open" || round?.stage !== "proposal") return false;
  const store = getStore();
  const productIds = quote.items.map((i) => i.productId);
  const answered = responses.filter((r) => r.status === "answered");
  const accepted = answered.filter((r) =>
    proposalFullyAccepted(liveProposal(quote, r.proposal)),
  );
  const closed = {
    ...round,
    accepted: accepted.map((r) => r.id),
    closedAt: now.toISOString(),
  };
  if (accepted.length > 1) {
    await store.update("purchase_quotes", quote.id, {
      round: { ...closed, stage: "choose" },
    });
    await tellBuyers(
      quote,
      `Pre-order de compra nº ${quote.number}: ${accepted.length} fornecedores aceitaram tudo`,
      "Escolha com qual seguir.",
    );
    return true;
  }
  if (accepted.length === 1) {
    await decideAwards(
      quote,
      closed,
      [awardOf(accepted[0], productIds)],
      responses,
    );
    return true;
  }
  const packs = await quotePacks(quote, answered);
  const rates = Object.fromEntries(
    Object.entries(round.rates).filter(([, v]) => v !== null),
  ) as FxRates;
  const split = splitByLowest(
    productIds,
    answered.map((r) => ({
      responseId: r.id,
      supplierId: r.supplierId,
      prices: Object.fromEntries(
        productIds.map((id) => {
          const item = r.proposal?.items.find((i) => i.productId === id);
          // O preço campeão aceito vale o campeão, sem o arredondamento da
          // volta à moeda dele: é empate com quem já tinha esse preço.
          const champion = round.champions.find((x) => x.productId === id);
          if (item?.decision === "accept" && champion)
            return [id, champion.price];
          return [
            id,
            comparablePrice(
              closingPrice(r, id),
              offerTermsOf(r),
              piecesPerContainer(
                packs.get(packKey(r.id, id)),
                round.containerCbm,
              ),
              round.base,
              rates,
            ),
          ];
        }),
      ),
    })),
  );
  const awards = answered.flatMap((r) => {
    const mine = productIds.filter((id) => split.get(id) === r.id);
    return mine.length ? [awardOf(r, mine)] : [];
  });
  await decideAwards(quote, closed, awards, responses);
  return true;
}

/** Os containers de um pedido abaixo do mínimo (98%). */
async function shortContainersOf(
  quote: PurchaseQuote,
  award: Pick<QuoteAward, "responseId" | "items">,
  packs: Map<string, ProductPack>,
): Promise<number> {
  const rows = award.items.flatMap((a) => {
    const item = quote.items.find((i) => i.productId === a.productId);
    if (!item) return [];
    const rounds = item.planned ? (item.schedule?.items ?? []) : [];
    return [
      {
        item,
        pieces: rounds.length ? rounds.map((x) => x.quantity) : [item.quantity],
        dates: rounds.map((x) => x.expectedAt),
      },
    ];
  });
  const aligned = alignRoundsByDate(rows);
  const check = await itemsOccupancy(
    rows.map(({ item }, i) => {
      const pack = packs.get(packKey(award.responseId, item.productId));
      return {
        key: item.productId,
        name: item.name,
        masterCartonQty: pack?.piecesPerCarton ?? null,
        cbmPerCarton: pack?.cbmPerCarton ?? null,
        pieces: aligned.pieces[i],
      };
    }),
  );
  return check?.blocked.length ?? 0;
}

/** Containers incompletos se cada resposta levasse a Pre-order inteira. */
export async function quoteShortContainers(
  quote: PurchaseQuote,
  responses: readonly PurchaseQuoteResponse[],
): Promise<Map<string, number>> {
  const answered = responses.filter((r) => r.status === "answered");
  const packs = await quotePacks(quote, answered);
  const ids = quote.items.map((i) => i.productId);
  const out = new Map<string, number>();
  for (const r of answered)
    out.set(r.id, await shortContainersOf(quote, awardOf(r, ids), packs));
  return out;
}

/** A amostra dos produtos deste pedido está aprovada (ou não é pedida). */
async function samplingReady(
  quote: PurchaseQuote,
  r: PurchaseQuoteResponse,
  productIds: readonly string[],
): Promise<boolean> {
  if (!quoteNeedsSampling(quote, r)) return true;
  return quoteSamplingReady(
    r,
    productIds,
    await soldBeforeProducts(r.supplierId, productIds),
  );
}

/**
 * Com os pedidos definidos: sem nada a conferir, vai direto para a criação;
 * senão, espera a confirmação do Comprador.
 */
async function decideAwards(
  quote: PurchaseQuote,
  round: QuoteRound,
  awards: QuoteAward[],
  responses: Responses,
): Promise<void> {
  const packs = await quotePacks(quote, responses);
  const withShort: QuoteAward[] = [];
  for (const a of awards)
    withShort.push({
      ...a,
      shortContainers: await shortContainersOf(quote, a, packs),
    });
  const hold: QuoteHoldReason[] = [];
  if (withShort.some((a) => a.shortContainers)) hold.push("containers");
  for (const a of awards) {
    const r = responses.find((x) => x.id === a.responseId)!;
    if (
      !(await samplingReady(
        quote,
        r,
        a.items.map((i) => i.productId),
      ))
    ) {
      hold.push("sampling");
      break;
    }
  }
  if (!canPlace(await actorOf(quote.openedByUserId))) hold.push("actor");
  const stage = hold.length ? "confirm" : "placing";
  await getStore().update("purchase_quotes", quote.id, {
    ...(awards.length === 1 ? { winnerResponseId: awards[0].responseId } : {}),
    round: {
      ...round,
      stage,
      awards: withShort,
      hold,
      ...(stage === "placing" ? { placingAt: new Date().toISOString() } : {}),
    },
  });
  if (stage === "confirm")
    await tellBuyers(
      quote,
      awards.length > 1
        ? `Pre-order de compra nº ${quote.number}: confirmar o desmembramento em ${awards.length} pedidos`
        : `Pre-order de compra nº ${quote.number}: confirmar o pedido`,
      hold.includes("containers")
        ? "Há containers abaixo de 98%. Confira e confirme a estratégia."
        : "Confira e confirme a estratégia.",
    );
}

async function tellBuyers(
  quote: Pick<PurchaseQuote, "id">,
  subject: string,
  body: string,
  kind: "action" | "info" | "alert" = "action",
) {
  const buyers = await wellmixHolders("purchaseQuote.choose");
  if (!buyers.length) return;
  await notify(
    { userIds: buyers.map((u) => u.id) },
    { kind, link: `/app/purchase-quotes/${quote.id}`, subject, body },
  ).catch((error) => console.error("notify(quote.round)", error));
}

/* ------------------------------------------------------------------------ */
/* O fornecedor responde a contraproposta                                   */
/* ------------------------------------------------------------------------ */

/** Dá para responder (ou corrigir) a contraproposta agora. */
export const proposalEditable = (
  quote: Pick<PurchaseQuote, "status"> & {
    round?: Pick<QuoteRound, "stage"> | null;
  },
  r: Pick<PurchaseQuoteResponse, "proposal" | "dueAt">,
  now: Date,
): boolean =>
  quote.status === "open" &&
  quote.round?.stage === "proposal" &&
  !!r.proposal?.items.some((i) => !i.own) &&
  Date.parse(r.dueAt) > now.getTime();

export interface ProposalAnswer {
  productId: string;
  decision: "accept" | "reject" | "counter";
  price: number | null;
}

/** Aceita, recusa ou põe um novo preço, produto a produto, no prazo. */
export async function answerQuoteProposal(
  user: User,
  quoteId: string,
  answers: readonly ProposalAnswer[],
  now = new Date(),
): Promise<PurchaseQuoteResponse> {
  const response = await ownResponse(user, quoteId);
  if (!response) throw new PurchaseQuoteError("not_found");
  const store = getStore();
  const quote = await store.get("purchase_quotes", quoteId);
  const proposal = response.proposal;
  if (!quote || quote.status !== "open" || quote.round?.stage !== "proposal")
    throw new PurchaseQuoteError("quote_closed");
  if (!proposal || !proposal.items.some((i) => !i.own))
    throw new PurchaseQuoteError("quote_proposal_none");
  if (Date.parse(response.dueAt) <= now.getTime())
    throw new PurchaseQuoteError("quote_expired");
  const items = proposal.items.map((item): QuoteProposalItem => {
    if (item.own) return item;
    // Produto que saiu da Pre-order (encomenda excluída): não se pergunta.
    if (!quote.items.some((i) => i.productId === item.productId)) return item;
    const a = answers.find((x) => x.productId === item.productId);
    if (!a) throw new PurchaseQuoteError("quote_proposal_incomplete");
    if (a.decision === "accept") {
      if (item.unitPrice === null)
        throw new PurchaseQuoteError("quote_proposal_incomplete");
      return { ...item, decision: "accept", counterPrice: null };
    }
    if (a.decision === "reject")
      return { ...item, decision: "reject", counterPrice: null };
    if (a.price === null || !Number.isFinite(a.price) || a.price <= 0)
      throw new PurchaseQuoteError("quote_proposal_price");
    // O novo preço só melhora a oferta: a anterior continua valendo.
    if (item.offered > 0 && a.price > item.offered)
      throw new PurchaseQuoteError("quote_proposal_above");
    return { ...item, decision: "counter", counterPrice: a.price };
  });
  const answered: QuoteProposal = {
    ...proposal,
    items,
    answeredAt: now.toISOString(),
    answeredByUserId: user.id,
  };
  const updated = await store.update("purchase_quote_responses", response.id, {
    proposal: answered,
    negotiation: appendQuoteEvent(response, {
      id: crypto.randomUUID(),
      at: now.toISOString(),
      kind: "answer",
      side: "supplier",
      byUserId: user.id,
      prices: (response.prices ?? []).map((p) => ({
        ...p,
        unitPrice:
          closingPrice({ ...response, proposal: answered }, p.productId) ??
          p.unitPrice,
      })),
      currency: response.currency,
      incoterm: response.incoterm,
      moq: response.moq,
      leadTimeDays: response.leadTimeDays,
      port: response.port,
      text: null,
    }),
  });
  const full = proposalFullyAccepted(liveProposal(quote, answered));
  await audit(
    user,
    "purchase_quote.proposal_answer",
    "purchase_quote",
    quote.id,
    `Pre-order de compra nº ${quote.number}: contraproposta ${full ? "aceita por inteiro" : `respondida (${items.filter((i) => i.decision === "accept").length} aceito(s), ${items.filter((i) => i.decision === "counter").length} com novo preço, ${items.filter((i) => i.decision === "reject").length} recusado(s))`} pelo fornecedor ${response.supplierId}`,
  );
  await tellBuyers(
    quote,
    `Pre-order de compra nº ${quote.number}: um fornecedor ${full ? "aceitou a contraproposta" : "respondeu a contraproposta"}`,
    "Veja o quadro comparativo.",
    "info",
  );
  // O último a responder fecha a rodada na hora.
  const { quote: fresh, responses } = await load(quote.id);
  await advanceQuote(fresh, responses, now);
  return updated;
}

/* ------------------------------------------------------------------------ */
/* O Comprador decide                                                       */
/* ------------------------------------------------------------------------ */

function assertBuyer(user: User) {
  if (!isWellmix(user)) throw new PurchaseQuoteError("forbidden");
  assertCan(user, "purchaseQuote.choose");
}

/**
 * O Comprador segue com um fornecedor para a Pre-order inteira: o único que
 * respondeu (ou um produto sem comparação), um dos que aceitaram tudo, ou um
 * só em vez do desmembramento. Vale o preço final dele.
 */
export async function chooseQuoteSupplier(
  user: User,
  quoteId: string,
  responseId: string,
  options: { shortConfirmed?: boolean; note?: string | null } = {},
  now = new Date(),
): Promise<PurchaseQuote> {
  assertBuyer(user);
  const { quote, responses } = await load(quoteId);
  if (quote.status !== "open") throw new PurchaseQuoteError("quote_closed");
  const stage = quote.round?.stage ?? null;
  if (stage === "proposal") throw new PurchaseQuoteError("quote_still_open");
  if (stage === "placing" || stage === "done")
    throw new PurchaseQuoteError("quote_closed");
  if (!quote.round && responses.some((r) => !offerClosed(r, now)))
    throw new PurchaseQuoteError("quote_still_open");
  const winner = responses.find((r) => r.id === responseId);
  if (
    !winner ||
    winner.status !== "answered" ||
    (stage === "choose" && !quote.round?.accepted?.includes(winner.id))
  )
    throw new PurchaseQuoteError("quote_winner_invalid");
  const ids = quote.items.map((i) => i.productId);
  if (!(await samplingReady(quote, winner, ids)))
    throw new PurchaseQuoteError("quote_winner_sampling");
  const short = await shortContainersOf(
    quote,
    awardOf(winner, ids),
    await quotePacks(quote, [winner]),
  );
  if (short && !options.shortConfirmed)
    throw new PurchaseQuoteError("quote_containers_unconfirmed");
  // Sem rodada (só um respondeu): ela nasce aqui, já decidida.
  let round = quote.round;
  if (!round) {
    const c = await compareQuote(quote, responses, now);
    round = {
      stage: "placing",
      openedAt: now.toISOString(),
      base: c.base,
      rates: { ...c.rates },
      containerCbm: c.containerCbm,
      champions: c.champions.map((x) => ({
        productId: x.productId,
        responseId: x.responseId,
        price: x.price,
      })),
      closedAt: now.toISOString(),
    };
  }
  return startPlacing(
    user,
    quote,
    round,
    [{ ...awardOf(winner, ids), shortContainers: short }],
    options,
    now,
  );
}

/** O Comprador confirma o pedido ou o desmembramento que o portal montou. */
export async function confirmQuoteAwards(
  user: User,
  quoteId: string,
  options: { shortConfirmed?: boolean; note?: string | null } = {},
  now = new Date(),
): Promise<PurchaseQuote> {
  assertBuyer(user);
  const { quote, responses } = await load(quoteId);
  const round = quote.round;
  if (quote.status !== "open" || round?.stage !== "confirm" || !round.awards)
    throw new PurchaseQuoteError("quote_closed");
  for (const a of round.awards) {
    const r = responses.find((x) => x.id === a.responseId);
    if (
      !r ||
      !(await samplingReady(
        quote,
        r,
        a.items.map((i) => i.productId),
      ))
    )
      throw new PurchaseQuoteError("quote_winner_sampling");
  }
  if (round.awards.some((a) => a.shortContainers) && !options.shortConfirmed)
    throw new PurchaseQuoteError("quote_containers_unconfirmed");
  return startPlacing(user, quote, round, round.awards, options, now);
}

async function startPlacing(
  user: User,
  quote: PurchaseQuote,
  round: QuoteRound,
  awards: QuoteAward[],
  options: { shortConfirmed?: boolean; note?: string | null },
  now: Date,
): Promise<PurchaseQuote> {
  const updated = await getStore().update("purchase_quotes", quote.id, {
    winnerResponseId: awards.length === 1 ? awards[0].responseId : null,
    chosenByUserId: user.id,
    chosenAt: now.toISOString(),
    chosenNote: options.note?.trim() || null,
    round: {
      ...round,
      stage: "placing",
      awards,
      hold: null,
      confirmedByUserId: user.id,
      confirmedAt: now.toISOString(),
      shortConfirmed: !!options.shortConfirmed,
      placingAt: now.toISOString(),
    },
  });
  await audit(
    user,
    "purchase_quote.choose",
    "purchase_quote",
    quote.id,
    `Pre-order de compra nº ${quote.number}: ${awards.length === 1 ? `segue com ${awards[0].supplierId}` : `desmembrada em ${awards.length} pedidos`}${options.shortConfirmed ? ", com container incompleto confirmado" : ""}`,
  );
  return updated;
}

/* ------------------------------------------------------------------------ */
/* Os pedidos                                                               */
/* ------------------------------------------------------------------------ */

/** O login em nome de quem o pedido nasce, com o acesso das funções dele. */
/** Em nome de quem o portal age: ativo, da Wellmix, com os acessos dele. */
export async function actorOf(userId: string | null): Promise<User | null> {
  if (!userId) return null;
  const user = await getStore()
    .get("users", userId)
    .catch(() => null);
  if (!user || !user.active || !isWellmix(user)) return null;
  const [{ loadFunctionDefs }, { attachAccess, attachRollout }, rollout] =
    await Promise.all([
      import("./team-functions"),
      import("@/lib/auth/access-cache"),
      import("./rollout"),
    ]);
  if (!isAdmin(user)) {
    attachAccess(
      user,
      accessFromFunctions(user.functions, await loadFunctionDefs()),
    );
    // A fase do go-live vale também para o que o portal faz em nome dele.
    const state = await rollout.loadRollout().catch(() => null);
    if (state) attachRollout(user, { areas: new Set(state.areas), path: null });
  }
  return user;
}

/** Pode criar o pedido: escolhe a Pre-order, gera pedido e é Comprador. */
const canPlace = (user: User | null): user is User =>
  !!user &&
  can(user, "purchaseQuote.choose") &&
  can(user, "purchaseOrder.generate") &&
  canOpen(user, "orders") &&
  (user.functions ?? []).some((f) => PURCHASING_FUNCTIONS.includes(f));

const errorCodeOf = (error: unknown) => {
  const text = error instanceof Error ? error.message : String(error);
  return /^[a-z0-9_]{3,80}$/.test(text) ? text : "quote_order_failed";
};

/**
 * Cria as Pre-orders aprovadas e os pedidos, um por fornecedor. Só um
 * processo por vez: cada pedido é travado antes, na ordem. O que não der
 * certo sozinho fica na Pre-order aprovada, com o motivo, para o Comprador
 * criar o pedido na tela de sempre.
 */
export async function placeQuoteOrders(
  quoteId: string,
  options: { deadline?: number } = {},
): Promise<void> {
  const deadline = options.deadline ?? Date.now() + PLACE_BUDGET_MS;
  const store = getStore();
  let quote = await store.get("purchase_quotes", quoteId);
  let round = quote?.round;
  if (!quote || round?.stage !== "placing" || !round.awards?.length) return;
  const stale = (since: string | null | undefined) =>
    !since || Date.now() - Date.parse(since) > RETRY_MS;
  const actor = await actorOf(round.confirmedByUserId ?? quote.openedByUserId);
  if (!actor) {
    await store.update("purchase_quotes", quote.id, {
      round: { ...round, stage: "confirm", hold: ["actor"] },
    });
    return;
  }

  // 1. As Pre-orders aprovadas, todas de uma vez.
  if (quote.status === "open") {
    const mine = await claim(quote, "place", "Pre-orders criadas");
    if (!mine && !stale(round.placingAt)) return;
    // A idade da passada conta de quem ficou com ela.
    round = { ...round, placingAt: new Date().toISOString() };
    await store.update("purchase_quotes", quote.id, { round });
    const responses = await store.list("purchase_quote_responses", {
      filter: { quoteId },
    });
    const rows = new Map<string, SupplierRequest>();
    for (const [index, award] of (round.awards ?? []).entries()) {
      const r = responses.find((x) => x.id === award.responseId);
      if (!r) continue;
      for (const row of await requestsFromAward(actor, quote, r, award, index))
        rows.set(row.productId ?? row.id, row.row);
    }
    quote = await store.update("purchase_quotes", quote.id, {
      status: "approved",
      approvedByUserId: round.confirmedByUserId ?? null,
      approvedAt: new Date().toISOString(),
      approvalNote: null,
      // Na ordem dos itens (`request-purchase-close.ts` lê assim).
      supplierRequestIds: quote.items.flatMap((i) => {
        const row = rows.get(i.productId);
        return row ? [row.id] : [];
      }),
    });
    await forEachInChunks(quote.demandIds, async (id) => {
      const d = await store.get("requests", id);
      if (d && d.status === "RFQ_OPEN")
        await store.update("requests", id, { status: "SUPPLIER_SELECTED" });
    });
    round = quote.round!;
  } else if (quote.status !== "approved") return;

  // 2. Um pedido por fornecedor, na ordem.
  for (let i = 0; i < round.awards!.length; i++) {
    const award: QuoteAward = round.awards![i];
    if (award.orderId || award.error) continue;
    const first = await store.list("supplier_requests", {
      filter: { quoteResponseId: award.responseId },
    });
    const done = first.find((r) => r.orderId)?.orderId ?? null;
    let result: Pick<QuoteAward, "orderId" | "error">;
    if (done) result = { orderId: done, error: null };
    else if (!first.length) result = { error: "quote_order_failed" };
    else {
      if (deadline - Date.now() < PLACE_ROOM_MS) return;
      if (!(await claim(quote, `order-${i}`, `pedido ${i + 1}`))) {
        // Outro processo está nele; cortado no meio, fica para o Comprador.
        if (!stale(round.placingAt)) return;
        result = { error: "quote_order_interrupted" };
      } else {
        round = { ...round, placingAt: new Date().toISOString() };
        await store.update("purchase_quotes", quote.id, { round });
        try {
          const { confirmInquiryOrder } = await import("./inquiry-order");
          const { order } = await confirmInquiryOrder(
            actor,
            first[0].id,
            first.map((r) => ({
              requestId: r.id,
              quantity: r.quantity,
              rounds: null,
            })),
            null,
            { shortConfirmed: !!round.shortConfirmed, deadline },
          );
          result = { orderId: order.id, error: null };
        } catch (error) {
          const code = errorCodeOf(error);
          if (code === "quote_order_failed")
            console.error("[quote-round] pedido", quote.id, error);
          // O pedido pode ter nascido antes do erro.
          const born = (
            await store.list("supplier_requests", {
              filter: { quoteResponseId: award.responseId },
            })
          ).find((r) => r.orderId)?.orderId;
          result = born ? { orderId: born, error: null } : { error: code };
        }
      }
    }
    const awards: QuoteAward[] = round.awards!.map((a, n) =>
      n === i ? { ...a, ...result } : a,
    );
    round = { ...round, awards, placingAt: new Date().toISOString() };
    quote = await store.update("purchase_quotes", quote.id, { round });
    await notify(
      { partyId: award.supplierId, role: "supplier" },
      {
        kind: "info",
        link: `/app/supplier-requests/${first[0]?.id ?? ""}`,
        text: (t) => ({
          subject: t("quote.notify.won.subject", { n: String(quote!.number) }),
          body: t("quote.notify.won.body"),
        }),
      },
    ).catch((error) => console.error("notify(quote.won)", error));
  }
  await store.update("purchase_quotes", quote.id, {
    round: { ...round, stage: "done" },
  });
  const failed = round.awards!.filter((a) => a.error).length;
  const made = round.awards!.length - failed;
  await tellBuyers(
    quote,
    failed
      ? `Pre-order de compra nº ${quote.number}: ${failed} pedido(s) para criar à mão`
      : `Pre-order de compra nº ${quote.number}: ${made === 1 ? "pedido criado" : `${made} pedidos criados`}`,
    failed
      ? "O portal não conseguiu criar sozinho. Veja o motivo e crie o pedido na Pre-order."
      : "Veja os pedidos na Pre-order de compra.",
    failed ? "action" : "info",
  );
}

/** Cria os pedidos das Pre-orders que esperam (agendamento). */
export async function placeWaitingQuotes(): Promise<number> {
  const deadline = Date.now() + PLACE_BUDGET_MS;
  const quotes = await getStore().list("purchase_quotes", {
    filter: { status: ["open", "approved"] },
  });
  const waiting = quotes.filter((q) => q.round?.stage === "placing");
  for (const q of waiting) {
    if (deadline - Date.now() < PLACE_ROOM_MS) break;
    await placeQuoteOrders(q.id, { deadline }).catch((error) =>
      console.error("[quote-round] place", q.id, error),
    );
  }
  return waiting.length;
}

/**
 * Pede a criação dos pedidos para depois da resposta da tela. Fora de uma
 * requisição (testes, agendamento), quem chama cria direto.
 */
export async function placeAfterResponse(quoteId: string): Promise<void> {
  const quote = await getStore().get("purchase_quotes", quoteId);
  if (quote?.round?.stage !== "placing") return;
  try {
    const { after } = await import("next/server");
    after(() =>
      placeQuoteOrders(quoteId).catch((error) =>
        console.error("[quote-round] place", quoteId, error),
      ),
    );
  } catch {
    // Fora de uma requisição: o agendamento cria.
  }
}

/**
 * A parte de um fornecedor vira a Pre-order dele, uma linha por produto (o
 * mesmo número e o mesmo lote), já aprovada com o preço fechado e com o
 * produto do catálogo ligado. O id é certo: a passada repetida não duplica.
 */
async function requestsFromAward(
  user: User,
  quote: PurchaseQuote,
  winner: PurchaseQuoteResponse,
  award: QuoteAward,
  index: number,
): Promise<Array<{ productId: string; id: string; row: SupplierRequest }>> {
  const store = getStore();
  const now = new Date().toISOString();
  const batchId = `${quote.id}-${index + 1}`;
  const existing = await store.list("supplier_requests", {
    filter: { batchId },
  });
  const number =
    existing[0]?.number ?? (await store.nextNumber("supplier_request_number"));
  const out: Array<{ productId: string; id: string; row: SupplierRequest }> =
    [];
  const currency = SHEET_CURRENCIES.find((c) => c === winner.currency) ?? null;
  const incoterm = SHEET_INCOTERMS.find((c) => c === winner.incoterm) ?? null;
  const items = quote.items.filter((i) =>
    award.items.some((a) => a.productId === i.productId),
  );
  const productIds = items.map((i) => i.productId);
  // A amostragem vai junto: a aprovada na cotação ou, para o fornecedor
  // conhecido do produto, a dispensada (dono, 22/11/2026).
  const [known, packs, demands] = await Promise.all([
    soldBeforeProducts(winner.supplierId, productIds),
    quotePacks(quote, [winner]),
    store.list("requests", { filter: { id: quote.demandIds } }),
  ]);
  const needsSampling = quoteNeedsSampling(quote, winner);
  for (const [n, item] of items.entries()) {
    const id = `${batchId}-${n + 1}`;
    const already = existing.find((r) => r.id === id);
    if (already) {
      out.push({ productId: item.productId, id, row: already });
      continue;
    }
    const sampled = winner.sampling?.[item.productId];
    const sampling = !needsSampling
      ? null
      : sampled?.status === "approved"
        ? sampled
        : known.has(item.productId)
          ? skippedSampling(now)
          : null;
    const price = award.items.find(
      (a) => a.productId === item.productId,
    )!.unitPrice;
    const terms = quoteProductTerms(winner, item.productId);
    const port = winner.port ? ` · porto ${winner.port}` : "";
    const common = {
      id,
      number,
      batchId,
      status: "approved" as const,
      supplierId: winner.supplierId,
      alternativeItemIds: null,
      quantity: Math.round(item.quantity),
      unit: "pcs" as const,
      searchQuery: null,
      supplierCanDo: "yes" as const,
      supplierPrice: price,
      supplierCurrency: currency,
      supplierMoq: terms.moq,
      supplierLeadTimeDays: terms.leadTimeDays,
      supplierIncoterm: incoterm,
      supplierNote: winner.note,
      respondedAt: winner.answeredAt ?? now,
      respondedByUserId: winner.answeredByUserId,
      decidedAt: now,
      decidedByUserId: user.id,
      decisionNote: null,
      createdByUserId: user.id,
      quoteResponseId: winner.id,
      // Só as demandas deste produto: cada pedido fecha as suas.
      demandIds: demands
        .filter(
          (d) => d.status !== "CANCELLED" && quoteItemKey(d) === item.productId,
        )
        .map((d) => d.id),
      samplingNeed: needsSampling ? ("yes" as const) : ("no" as const),
      ...(sampling ? { sampling } : {}),
    };
    // Item de book sem produto (dono, 26/11/2026): fica ligado ao item do
    // book; o produto nasce em Cadastrar produto, antes do pedido.
    if (item.book) {
      const book = item.book;
      const row = await store.create("supplier_requests", {
        ...common,
        bookingItemId: book.bookingItemId,
        bookingLotId: book.bookingLotId,
        item: {
          ...book.snapshot,
          incoterm: incoterm ?? book.snapshot.incoterm,
          currency: currency ?? book.snapshot.currency,
          price,
          moq: terms.moq ?? book.snapshot.moq,
        },
        ...(book.variant ? { variant: book.variant } : {}),
        ...(item.schedule ? { schedule: item.schedule } : {}),
        needs: [
          `Pre-order de compra nº ${quote.number}${port}`,
          item.specification,
        ]
          .filter(Boolean)
          .join(" · ")
          .slice(0, 4000),
      });
      out.push({ productId: item.productId, id, row });
      continue;
    }
    // A ficha técnica que ele informou (dono, 20/11/2026): a embalagem e o
    // peso; sem ela, a caixa do cadastro.
    const sheet =
      winner.items?.find((i) => i.productId === item.productId)?.sheet ?? null;
    const pack = packs.get(packKey(winner.id, item.productId));
    const inner = quoteInnerState(item.inner);
    const row = await store.create("supplier_requests", {
      ...common,
      // Sem book: nasce da cotação, com o produto do catálogo.
      bookingItemId: "",
      bookingLotId: "",
      item: {
        itemNumber: null,
        factoryItemCode: sheet?.factoryItemCode ?? null,
        productName: item.name,
        description: null,
        incoterm,
        currency,
        price,
        masterCartonQty: pack?.piecesPerCarton ?? null,
        // O inner é o exigido pelo cliente (dono, 21/11/2026); nas fichas
        // antigas, o que ele informava.
        innerQty:
          (inner.kind === "required" ? inner.qty : null) ??
          (sheet?.innerBoxQty || null),
        netWeightPcKg: sheet?.netWeightKg ?? null,
        // "Sem peso": nasce sem o peso bruto.
        grossWeightPcKg:
          sheet && sheet.grossWeightBoxKg !== null
            ? sheet.grossWeightBoxKg / sheet.masterBoxQty
            : null,
        cbmPerCarton: pack?.cbmPerCarton ?? null,
        // Medidas da solicitação são do produto (as do Book); as da ficha
        // técnica são da caixa master: não entram aqui.
        lengthCm: null,
        widthCm: null,
        heightCm: null,
        capacityMl: null,
        packageType: null,
        material: sheet?.material ?? null,
        moq: terms.moq,
        colorAssortment: null,
        powerDetail: null,
        photoDocumentId: null,
      },
      needs: `Pre-order de compra nº ${quote.number}${port}`,
      productId: item.productId,
      // As programações do bloco (dono, 23/12/2026) seguem até o pedido.
      ...(item.planned && item.schedule ? { schedule: item.schedule } : {}),
      productAction: "linked",
      productLinkedAt: now,
      productLinkedByUserId: user.id,
    });
    out.push({ productId: item.productId, id, row });
  }
  await audit(
    user,
    "supplier_request.approved",
    "supplier_request",
    out[0]?.id ?? batchId,
    `Pre-order nº ${number}: ${out.length} produto(s) da Pre-order de compra nº ${quote.number}, aprovada com o preço fechado`,
  );
  return out;
}
