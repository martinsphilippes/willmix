import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { sheetFor } from "./quote-sheet-fixture";

/*
 * A rodada do preço campeão (dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Preço campeão e contraproposta automática"): das ofertas à contraproposta
 * automática, o aceite integral que vira pedido, a escolha entre vários, o
 * desmembramento e o container incompleto confirmado na reposição.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const quotes = await import("@/lib/services/purchase-quote");
const round = await import("@/lib/services/quote-round");
const requests = await import("@/lib/services/requests");
const { STOCK_PARTY_ID } = await import("@/lib/services/stock-party");
const { brasiliaDay } = await import("@/lib/dates");
const { addDaysIso } = await import("@/lib/workflow/request-schedule");
type User = import("@/lib/db").User;

const JARRA = "prod-jarra";
const PANELA = "prod-panela";
const NOW = new Date();
const later = (h: number) => new Date(NOW.getTime() + h * 3_600_000);
const D1 = addDaysIso(brasiliaDay(NOW), 60);
const D2 = addDaysIso(brasiliaDay(NOW), 120);
// Caixa do teste: 24 peças em 60 × 40 × 35 cm (0,084 m³). 800 caixas = 67,2 m³
// dos 68 m³ do 40HC (98,8%).
const FULL = 800 * 24;

let admin: User;
let buyer: User;
let A: User;
let C: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  const by = (email: string) => users.find((u) => u.email === email)!;
  admin = by("admin@wellmix.com");
  buyer = by("operador@wellmix.com");
  A = by("supplier.a@china.com");
  C = by("supplier.c@china.com");
});

type Line = [productId: string, dates: Array<[string, number]>];

/** Reposição em blocos já enviada a A e C. */
async function openQuote(lines: Line[]) {
  const store = getStore();
  const demands: Array<import("@/lib/db").Request> = [];
  for (const [productId, dates] of lines) {
    const quantity = dates.reduce((s, [, n]) => s + n, 0);
    const base = await requests.createRequest(admin, {
      customerId: STOCK_PARTY_ID,
      productId,
      productName: productId,
      description: "Reposição",
      quantity: 100_000,
      unit: "UN",
      origin: "replenishment",
    } as never);
    demands.push(
      await store.update("requests", base.id, {
        origin: "replenishment",
        status: "RFQ_OPEN",
        quantity,
      }),
    );
  }
  const quote = await store.create("purchase_quotes", {
    number: await store.nextNumber("purchase_quote_number"),
    decisionId: "d",
    demandIds: demands.map((d) => d.id),
    items: lines.map(([productId, dates], n) => ({
      productId,
      name: productId,
      quantity: dates.reduce((s, [, q]) => s + q, 0),
      unit: "UN",
      specification: null,
      demandIds: [demands[n].id],
      planned: true,
      schedule: {
        firstDate: dates[0][0],
        intervalDays: 30,
        items: dates.map(([expectedAt, quantity], i) => ({
          index: i + 1,
          quantity,
          expectedAt,
        })),
      },
    })),
    hours: 24,
    status: "open",
    openedByUserId: buyer.id,
  } as never);
  for (const u of [A, C])
    await store.create("purchase_quote_responses", {
      quoteId: quote.id,
      supplierId: u.partyId!,
      status: "invited",
      invitedAt: NOW.toISOString(),
      dueAt: later(24).toISOString(),
      prices: null,
      currency: null,
      incoterm: null,
      leadTimeDays: null,
      port: null,
      moq: null,
      note: null,
      answeredAt: null,
      answeredByUserId: null,
      reminderSentAt: null,
    } as never);
  return quote;
}

const offer = (
  user: User,
  quoteId: string,
  prices: Record<string, number>,
  plus: number | null = null,
) =>
  quotes.answerQuote(
    user,
    quoteId,
    {
      decline: false,
      prices: Object.entries(prices).map(([productId, unitPrice]) => ({
        productId,
        unitPrice,
      })),
      currency: "USD",
      incoterm: plus === null ? "FOB" : "EXW",
      incotermValue: plus,
      leadTimeDays: 40,
      port: "Ningbo",
      moq: 100,
      note: null,
      sheets: Object.keys(prices).map((id) => sheetFor(id)),
    } as never,
    later(1),
  );

const quoteOf = async (id: string) =>
  (await getStore().get("purchase_quotes", id))!;
const responseOf = async (id: string, user: User) =>
  (
    await getStore().list("purchase_quote_responses", {
      filter: { quoteId: id, supplierId: user.partyId! },
    })
  )[0];
const reply = (
  user: User,
  id: string,
  list: Array<[string, "accept" | "reject" | "counter", number?]>,
) =>
  round.answerQuoteProposal(
    user,
    id,
    list.map(([productId, decision, price]) => ({
      productId,
      decision,
      price: price ?? null,
    })),
    later(2),
  );

describe("rodada do preço campeão", () => {
  it("compara no container cheio, devolve na condição de cada um e o único aceite integral vira pedido", async () => {
    const q = await openQuote([
      [JARRA, [[D1, FULL]]],
      [PANELA, [[D1, FULL]]],
    ]);
    // 68 m³ ÷ 0,084 = 809 caixas = 19.416 peças; plus de 1.941,60 = 0,10/peça.
    await offer(A, q.id, { [JARRA]: 2, [PANELA]: 3 });
    expect((await quoteOf(q.id)).round ?? null).toBeNull();
    await offer(C, q.id, { [JARRA]: 1.7, [PANELA]: 3.4 }, 1941.6);

    const opened = await quoteOf(q.id);
    expect(opened.round).toMatchObject({ stage: "proposal", base: "USD" });
    const champions = Object.fromEntries(
      opened.round!.champions.map((c) => [c.productId, c]),
    );
    expect(champions[JARRA].price).toBeCloseTo(1.8, 6);
    expect(champions[JARRA].responseId).toBe((await responseOf(q.id, C)).id);
    expect(champions[PANELA].price).toBe(3);

    // A (FOB) recebe 1,80 na jarra; C (EXW), 2,90 na panela.
    const a = (await responseOf(q.id, A)).proposal!;
    const c = (await responseOf(q.id, C)).proposal!;
    expect(a.items.find((i) => i.productId === JARRA)).toMatchObject({
      unitPrice: expect.closeTo(1.8, 3),
      decision: null,
    });
    expect(a.items.find((i) => i.productId === PANELA)).toMatchObject({
      own: true,
      decision: "accept",
    });
    expect(c.items.find((i) => i.productId === PANELA)!.unitPrice).toBeCloseTo(
      2.9,
      3,
    );

    // O fornecedor não vê campeão nem concorrente.
    const view = JSON.stringify(await quotes.supplierQuoteView(A, q.id));
    expect(view).not.toContain(C.partyId!);
    expect(view).not.toContain("champions");

    // Regras da resposta.
    await expect(reply(A, q.id, [])).rejects.toThrow(
      "quote_proposal_incomplete",
    );
    await expect(reply(A, q.id, [[JARRA, "counter", 2.1]])).rejects.toThrow(
      "quote_proposal_above",
    );
    await reply(A, q.id, [[JARRA, "reject"]]);
    expect((await quoteOf(q.id)).round!.stage).toBe("proposal");
    // C aceita tudo; é o último: a rodada fecha e vai sozinha para o pedido.
    await reply(C, q.id, [[PANELA, "accept"]]);
    const settled = await quoteOf(q.id);
    expect(settled.round).toMatchObject({
      stage: "placing",
      hold: [],
      awards: [{ supplierId: C.partyId, shortContainers: 0 }],
    });
    await round.placeQuoteOrders(q.id);
    const done = await quoteOf(q.id);
    expect(done.status).toBe("approved");
    expect(done.round!.stage).toBe("done");
    expect(done.round!.awards![0].error ?? null).toBeNull();
    const order = (await getStore().get(
      "orders",
      done.round!.awards![0].orderId!,
    ))!;
    expect(order.supplierId).toBe(C.partyId);
    const items = await getStore().list("order_items", {
      filter: { orderId: order.id },
    });
    expect(
      Object.fromEntries(items.map((i) => [i.productId, i.quantity])),
    ).toEqual({ [JARRA]: FULL, [PANELA]: FULL });
    // Repetir a passada não cria outro.
    const before = (await getStore().list("orders")).length;
    await round.placeQuoteOrders(q.id);
    expect((await getStore().list("orders")).length).toBe(before);
  });

  it("vários aceitam tudo: o Comprador escolhe entre eles", async () => {
    const q = await openQuote([[JARRA, [[D1, FULL]]]]);
    await offer(A, q.id, { [JARRA]: 2 });
    await offer(C, q.id, { [JARRA]: 1.8 });
    await reply(A, q.id, [[JARRA, "accept"]]);
    const settled = await quoteOf(q.id);
    expect(settled.round!.stage).toBe("choose");
    expect(settled.round!.accepted).toHaveLength(2);
    const a = await responseOf(q.id, A);
    await expect(
      round.chooseQuoteSupplier(A, q.id, a.id, {}, later(3)),
    ).rejects.toThrow("forbidden");
    const chosen = await round.chooseQuoteSupplier(
      buyer,
      q.id,
      a.id,
      {},
      later(3),
    );
    expect(chosen.round!.awards).toMatchObject([
      { supplierId: A.partyId, items: [{ productId: JARRA, unitPrice: 1.8 }] },
    ]);
  });

  it("ninguém aceita tudo: desmembra em um pedido por fornecedor, cada um com os seus produtos", async () => {
    const q = await openQuote([
      [JARRA, [[D1, FULL]]],
      [PANELA, [[D1, FULL]]],
    ]);
    await offer(A, q.id, { [JARRA]: 2, [PANELA]: 3 });
    await offer(C, q.id, { [JARRA]: 1.8, [PANELA]: 3.4 });
    await reply(A, q.id, [[JARRA, "counter", 1.9]]);
    await reply(C, q.id, [[PANELA, "reject"]]);
    const settled = await quoteOf(q.id);
    expect(settled.round!.stage).toBe("placing");
    const bySupplier = Object.fromEntries(
      settled.round!.awards!.map((a) => [a.supplierId, a.items]),
    );
    expect(bySupplier).toEqual({
      [A.partyId!]: [{ productId: PANELA, unitPrice: 3 }],
      [C.partyId!]: [{ productId: JARRA, unitPrice: 1.8 }],
    });
    await round.placeQuoteOrders(q.id);
    const done = await quoteOf(q.id);
    const ids = done.round!.awards!.map((a) => a.orderId);
    expect(done.round!.awards!.map((a) => a.error ?? null)).toEqual([
      null,
      null,
    ]);
    expect(new Set(ids).size).toBe(2);
    // Duas Pre-orders, cada uma com o próprio número.
    const rows = await getStore().list("supplier_requests", {
      filter: { id: done.supplierRequestIds! },
    });
    expect(new Set(rows.map((r) => r.number)).size).toBe(2);
    expect(rows.every((r) => r.status === "approved")).toBe(true);
  });

  it("reposição com container incompleto: espera a confirmação do Comprador e então vira pedido", async () => {
    const q = await openQuote([[JARRA, [[D1, 2400]]]]);
    await offer(A, q.id, { [JARRA]: 2 });
    await offer(C, q.id, { [JARRA]: 1.8 });
    await reply(A, q.id, [[JARRA, "reject"]]);
    const held = await quoteOf(q.id);
    expect(held.round).toMatchObject({
      stage: "confirm",
      hold: ["containers"],
      awards: [{ supplierId: C.partyId, shortContainers: 1 }],
    });
    // A pendência é do Comprador.
    const drafts = await quotes.quoteTaskDrafts(buyer, later(3));
    expect(
      drafts.some(
        (d) => d.kind === "purchase_quote_choose" && d.link.endsWith(q.id),
      ),
    ).toBe(true);
    await expect(
      round.confirmQuoteAwards(buyer, q.id, {}, later(3)),
    ).rejects.toThrow("quote_containers_unconfirmed");
    await round.confirmQuoteAwards(
      buyer,
      q.id,
      { shortConfirmed: true },
      later(3),
    );
    await round.placeQuoteOrders(q.id);
    const done = await quoteOf(q.id);
    expect(done.round!.awards![0]).toMatchObject({
      error: null,
      orderId: expect.any(String),
    });
  });

  it("sem resposta no prazo vale a oferta original, e a passada do agendamento fecha a rodada", async () => {
    const q = await openQuote([[JARRA, [[D1, FULL]]]]);
    await offer(A, q.id, { [JARRA]: 2 });
    await offer(C, q.id, { [JARRA]: 1.8 });
    await quotes.sweepQuotes(later(24.5));
    expect((await quoteOf(q.id)).round!.stage).toBe("proposal");
    await quotes.sweepQuotes(later(26));
    expect((await quoteOf(q.id)).round).toMatchObject({
      stage: "placing",
      awards: [
        {
          supplierId: C.partyId,
          items: [{ productId: JARRA, unitPrice: 1.8 }],
        },
      ],
    });
  });

  it("só um respondeu: o portal não gera pedido; o Comprador decide", async () => {
    const q = await openQuote([[JARRA, [[D1, FULL]]]]);
    await offer(A, q.id, { [JARRA]: 2 });
    await quotes.sweepQuotes(later(25));
    const open = await quoteOf(q.id);
    expect(open.round ?? null).toBeNull();
    const a = await responseOf(q.id, A);
    const chosen = await round.chooseQuoteSupplier(
      buyer,
      q.id,
      a.id,
      {},
      later(25),
    );
    expect(chosen.round!.stage).toBe("placing");
  });

  it("plus charge por container e datas diferentes num pedido só", async () => {
    // Jarra em duas datas, panela só na segunda: 1 + 2 containers.
    const q = await openQuote([
      [
        JARRA,
        [
          [D1, FULL],
          [D2, FULL],
        ],
      ],
      [PANELA, [[D2, FULL]]],
    ]);
    await offer(C, q.id, { [JARRA]: 1.7, [PANELA]: 3 }, 500);
    const c = await responseOf(q.id, C);
    await round.chooseQuoteSupplier(buyer, q.id, c.id, {}, later(25));
    await round.placeQuoteOrders(q.id);
    const award = (await quoteOf(q.id)).round!.awards![0];
    expect(award.error ?? null).toBeNull();
    const order = (await getStore().get("orders", award.orderId!))!;
    const text = JSON.stringify(order);
    // O pedido inteiro leva 3 × 500.
    expect(text).toContain("1500");
  });
});
