import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { sheetFor } from "./quote-sheet-fixture";

/*
 * Estratégia de compra em blocos (dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição em blocos por fornecedor e família"): a reposição aparece por
 * fornecedor e família, com as datas como programações; a cotação sai do
 * bloco com as quantidades ajustadas (98% por container) e as programações
 * seguem até a Pre-order. A reposição original não muda.
 */
withTempStore();

const { closeQuoteWith } = await import("./helpers/quote-close");

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { translator } = await import("@/i18n");
const { brasiliaDay } = await import("@/lib/dates");
const { addDaysIso } = await import("@/lib/workflow/request-schedule");
const lib = await import("@/lib/strategy-blocks");
const blocks = await import("@/lib/services/strategy-blocks");
const strategy = await import("@/lib/services/purchase-strategy");
const quotes = await import("@/lib/services/purchase-quote");
const requests = await import("@/lib/services/requests");
const { STOCK_PARTY_ID } = await import("@/lib/services/stock-party");
type User = import("@/lib/db").User;
type Request = import("@/lib/db").Request;

const t = translator("pt");
const today = brasiliaDay(new Date());
const D1 = addDaysIso(today, 60);
const D2 = addDaysIso(today, 120);
const PAST = addDaysIso(today, -30);
let admin: User;
let buyer: User;
let supplierA: User;

/** Reposição do Sankhya: uma data, o fornecedor da Pre-order. */
async function reposicao(
  productId: string,
  quantity: number,
  date: string,
  extra: Partial<Request> = {},
): Promise<Request> {
  const store = getStore();
  const base = await requests.createRequest(admin, {
    customerId: STOCK_PARTY_ID,
    productId,
    productName: productId,
    description: "Reposição",
    // Acima do pedido mínimo; a quantidade do Sankhya entra abaixo.
    quantity: 100_000,
    unit: "UN",
    origin: "replenishment",
  } as never);
  return store.update("requests", base.id, {
    origin: "replenishment",
    status: "REQUESTED",
    quantity,
    schedule: {
      firstDate: date,
      intervalDays: 0,
      items: [{ index: 1, quantity, expectedAt: date }],
    },
    preOrder: {
      supplierId: "fornecedor-a",
      supplierName: "Shenzhen Supplier A",
    } as never,
    ...extra,
  });
}

/** Peças que enchem ~99% de um 40HC. */
async function fullContainer(productId: string) {
  const [block] = await blocks.waitingBlocks();
  const { products } = (await blocks.blockContents(admin, [block])).get(
    block.key,
  )!;
  const p = products.find((x) => x.productId === productId)!;
  return Math.floor((68 * 0.995) / p.cbmPerCarton!) * p.masterQty!;
}

const theBlock = async (productId: string) =>
  (await blocks.waitingBlocks()).find((b) =>
    b.demands.some((d) => d.productId === productId),
  )!;

beforeAll(async () => {
  const { users } = await seedDemo();
  const by = (email: string) => users.find((u) => u.email === email)!;
  admin = by("admin@wellmix.com");
  buyer = by("operador@wellmix.com");
  supplierA = by("supplier.a@china.com");
  // A fila do seed sai do caminho: só as reposições do teste.
  for (const r of await strategy.waitingDemands())
    await getStore().update("requests", r.id, { status: "CANCELLED" });
});

describe("as contas do bloco", () => {
  const demand = (
    id: string,
    productId: string,
    rounds: [string, number][],
  ) => ({
    id,
    number: 1,
    productId,
    rounds: rounds.map(([date, pieces]) => ({ date, pieces })),
  });

  it("soma por produto e data", () => {
    const list = [
      demand("a", "p1", [["2027-03-01", 10]]),
      demand("b", "p1", [["2027-03-01", 5]]),
      demand("c", "p2", [["2027-02-01", 7]]),
    ];
    const dates = lib.blockDates(list);
    expect(dates).toEqual(["2027-02-01", "2027-03-01"]);
    expect(lib.blockPieces(list, dates).get("p1")).toEqual([0, 15]);
    expect(lib.blockPieces(list, dates).get("p2")).toEqual([7, 0]);
  });

  it("a reposição com duas entregas vai inteira ou não vai", () => {
    const two = demand("a", "p1", [
      ["2027-02-01", 10],
      ["2027-03-01", 10],
    ]);
    expect(lib.splitByDates([two], new Set(["2027-02-01"])).partial).toEqual([
      two,
    ]);
    expect(
      lib.splitByDates([two], new Set(["2027-02-01", "2027-03-01"])).whole,
    ).toEqual([two]);
    expect(lib.splitByDates([two], new Set())).toEqual({
      whole: [],
      partial: [],
    });
  });

  it("duas colunas na mesma data viram uma entrega", () => {
    expect(
      lib.planItems(
        ["2027-04-01", "2027-03-01", "2027-03-01"],
        [
          { productId: "p1", pieces: [4, 1, 2] },
          { productId: "p2", pieces: [0, 0, 0] },
        ],
      ),
    ).toEqual([
      {
        productId: "p1",
        quantity: 7,
        schedule: {
          firstDate: "2027-03-01",
          intervalDays: 31,
          items: [
            { index: 1, quantity: 3, expectedAt: "2027-03-01" },
            { index: 2, quantity: 4, expectedAt: "2027-04-01" },
          ],
        },
      },
    ]);
  });

  it("recusa data que já passou e data vazia entre outras", () => {
    expect(lib.datesProblem(["2026-01-01"], "2026-12-23")).toBe(
      "strategy_block_past",
    );
    expect(lib.datesProblem(["", "2027-01-01"], "2026-12-23")).toBe(
      "strategy_block_date",
    );
    expect(lib.datesProblem([""], "2026-12-23")).toBeNull();
    expect(lib.datesProblem(["2026-12-23"], "2026-12-23")).toBeNull();
  });
});

describe("do bloco à Pre-order", () => {
  it("agrupa, trava os 98%, abre a cotação ajustada e leva as programações", async () => {
    const store = getStore();
    const r1 = await reposicao("prod-panela", 100, D1);
    const r2 = await reposicao("prod-panela", 50, D1);
    const r3 = await reposicao("prod-panela", 80, D2);
    const old = await reposicao("prod-panela", 40, PAST);

    const block = await theBlock("prod-panela");
    expect(block.supplierId).toBe("fornecedor-a");
    expect(block.demands.map((d) => d.id).sort()).toEqual(
      [r1.id, r2.id, r3.id, old.id].sort(),
    );
    // Uma pendência por bloco, que abre o bloco.
    const drafts = (
      await strategy.strategyTaskDrafts(await strategy.waitingDemands())
    ).filter((d) => d.kind === "purchase_strategy");
    expect(drafts).toHaveLength(1);
    expect(drafts[0].link).toBe(blocks.blockHref(block.key));
    // A reposição não aparece mais como card de solicitação.
    expect((await strategy.strategyBoard(t)).groups).toEqual([]);

    const full = await fullContainer("prod-panela");
    const input = {
      key: block.key,
      demandIds: [r1.id, r2.id, r3.id],
      columns: [
        { from: D1, to: D1 },
        { from: D2, to: addDaysIso(D2, 5) },
      ],
      rows: [{ productId: "prod-panela", pieces: [full, full] }],
      recipientIds: ["fornecedor-a"],
      note: null,
    };
    const refuses = (patch: Partial<typeof input>, code: string) =>
      expect(
        blocks.sendStrategyBlock(buyer, { ...input, ...patch }, t),
      ).rejects.toThrow(code);
    await refuses(
      { rows: [{ productId: "prod-panela", pieces: [150, full] }] },
      "container_occupancy",
    );
    await refuses(
      { columns: [input.columns[0], { from: D2, to: PAST }] },
      "strategy_block_past",
    );
    await refuses({ demandIds: [r1.id] }, "strategy_block_changed");
    await refuses(
      { rows: [{ productId: "prod-panela", pieces: [0, 0] }] },
      "strategy_block_empty",
    );
    await refuses({ recipientIds: [] }, "strategy_send_recipients");
    await expect(blocks.sendStrategyBlock(supplierA, input, t)).rejects.toThrow(
      "forbidden",
    );
    expect(await store.list("purchase_quotes")).toHaveLength(0);

    const send = await blocks.sendStrategyBlock(buyer, input, t);
    expect(send.status).toBe("ok");
    const quote = (await store.get("purchase_quotes", send.lines[0].quoteId!))!;
    expect(quote.items).toHaveLength(1);
    expect(quote.items[0].quantity).toBe(full * 2);
    expect(quote.items[0].schedule?.items.map((i) => i.expectedAt)).toEqual([
      D1,
      addDaysIso(D2, 5),
    ]);
    // A reposição original fica como estava; a de data passada, na fila.
    const after = (await store.get("requests", r1.id))!;
    expect(after.quantity).toBe(100);
    expect(after.status).toBe("RFQ_OPEN");
    expect((await strategy.waitingDemands()).map((r) => r.id)).toEqual([
      old.id,
    ]);

    // A vencedora vira Pre-order com as mesmas programações.
    await quotes.answerQuote(supplierA, quote.id, {
      decline: false,
      prices: [{ productId: "prod-panela", unitPrice: 2, moq: 100 }],
      currency: "USD",
      incoterm: "FOB",
      incotermValue: null,
      leadTimeDays: 40,
      port: "Shenzhen",
      moq: null,
      note: null,
      sheets: [sheetFor("prod-panela")],
    } as never);
    const [response] = await store.list("purchase_quote_responses", {
      filter: { quoteId: quote.id },
    });
    const done = await closeQuoteWith(buyer, quote.id, response.id);
    const pre = (await store.get(
      "supplier_requests",
      done.supplierRequestIds![0],
    ))!;
    expect(pre.quantity).toBe(full * 2);
    expect(pre.schedule?.items.map((i) => i.quantity)).toEqual([full, full]);
  });

  it("lista só os parceiros cadastrados na Família e a Diretoria de compras envia", async () => {
    const store = getStore();
    const { setPartyFamilies } =
      await import("@/lib/services/product-families");
    const { PARTY_EXTRA_DEFAULTS, PRODUCT_EXTRA_DEFAULTS } =
      await import("@/lib/db/schema");
    const partner = async (name: string) =>
      (
        await store.create("parties", {
          ...PARTY_EXTRA_DEFAULTS,
          type: "trading",
          name,
          country: "CN",
          email: null,
          phone: null,
          taxId: null,
          notes: null,
          active: true,
        } as never)
      ).id;
    const registered = await partner("Trading cadastrada na família");
    const seller = await partner("Trading que só vendeu produto da família");
    await setPartyFamilies(admin, registered, ["20000000"]);
    const panela = (await store.get("products", "prod-panela"))!;
    await store.create("products", {
      ...PRODUCT_EXTRA_DEFAULTS,
      lineId: panela.lineId,
      name: "Outra panela",
      sku: "UTL-900",
      specification: null,
      active: true,
      source: "manual",
      supplierId: seller,
      cbm: null,
    } as never);
    const demand = await reposicao("prod-panela", 100, D1);
    const block = await theBlock("prod-panela");
    const { otherIds } = await blocks.blockRecipients(block, t);
    expect(otherIds).toContain(registered);
    expect(otherIds).not.toContain(seller);

    const director: User = {
      ...buyer,
      functions: ["purchasing_director"],
    } as User;
    expect(strategy.canChooseStrategy(director)).toBe(true);
    const full = await fullContainer("prod-panela");
    const send = await blocks.sendStrategyBlock(
      director,
      {
        key: block.key,
        demandIds: [demand.id],
        columns: [{ from: D1, to: D1 }],
        rows: [{ productId: "prod-panela", pieces: [full] }],
        recipientIds: ["fornecedor-a"],
        note: null,
      },
      t,
    );
    expect(send.status).toBe("ok");
  });

  it("a reposição com duas entregas não vai pela metade", async () => {
    const two = await reposicao("prod-panela", 200, D1, {
      schedule: {
        firstDate: D1,
        intervalDays: 60,
        items: [
          { index: 1, quantity: 100, expectedAt: D1 },
          { index: 2, quantity: 100, expectedAt: D2 },
        ],
      },
    });
    const block = await theBlock("prod-panela");
    await expect(
      blocks.sendStrategyBlock(
        buyer,
        {
          key: block.key,
          demandIds: [two.id],
          columns: [{ from: D1, to: D1 }],
          rows: [{ productId: "prod-panela", pieces: [100] }],
          recipientIds: ["fornecedor-a"],
          note: null,
        },
        t,
      ),
    ).rejects.toThrow("strategy_block_partial");
  });
});
