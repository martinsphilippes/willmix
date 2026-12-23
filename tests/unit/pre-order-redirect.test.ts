import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { withTempStore } from "./setup";

/*
 * A Pre-order 1100 original é cancelada no Sankhya quando os produtos dela já
 * estão em pedidos do portal (dono, 23/12/2026; docs/INQUIRY_ORDER.md, 19).
 */
withTempStore();

const { getStore, ORDER_EXTRA_DEFAULTS, REQUEST_EXTRA_DEFAULTS } =
  await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const st = await import("@/lib/integrations/sankhya-settings");
const sk = await import("@/lib/integrations/sankhya-client");
const svc = await import("@/lib/services/pre-order-redirect");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let customerId: string;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  customerId = (
    await getStore().list("parties", { filter: { type: "customer" } })
  )[0].id;
  await st.saveSankhyaCredentials(
    {
      environment: "production",
      clientId: "c",
      clientSecret: "s",
      xToken: "x",
    },
    "admin",
  );
});
const execution = (on: boolean) =>
  st.saveSankhyaErpSettings(
    { ...st.DEFAULT_SANKHYA_ERP, ordersEnabled: on },
    admin.id,
  );
beforeEach(() => execution(true));
afterEach(() => vi.unstubAllGlobals());

interface Note {
  top: number;
  pending: string;
  observation: string;
  sequences: number[];
}

/** Sankhya falso: a nota cancelada sai do TGFCAB. */
function fakeSankhya(notes: Record<string, Note>) {
  const erp = {
    notes,
    writes: [] as string[],
    justification: "",
    observationFails: false,
    /** "lost": cancela e não responde; "refuses": recusa. */
    cancel: "ok" as "ok" | "lost" | "refuses",
  };
  const ok = (responseBody: unknown) =>
    new Response(JSON.stringify({ status: "1", responseBody }));
  const no = (statusMessage: string) =>
    new Response(JSON.stringify({ status: "0", statusMessage }));
  const table = (columns: string[], rows: unknown[][]) =>
    ok({ fieldsMetadata: columns.map((name) => ({ name })), rows });
  vi.stubGlobal("fetch", (async (
    input: RequestInfo | URL,
    init: RequestInit = {},
  ) => {
    if (String(input).endsWith("/authenticate"))
      return new Response(
        JSON.stringify({ access_token: "t", expires_in: 3000 }),
      );
    const { serviceName, requestBody } = JSON.parse(String(init.body));
    if (serviceName === "DbExplorerSP.executeQuery") {
      const sql = String(requestBody.sql);
      const note = erp.notes[/NUNOTA = (\d+)/.exec(sql)![1]];
      if (sql.includes("TGFITE"))
        return table(
          ["SEQUENCIA"],
          (note?.sequences ?? []).map((s) => [s]),
        );
      return table(
        ["CODTIPOPER", "PENDENTE", "OBSERVACAO"],
        note ? [[note.top, note.pending, note.observation]] : [],
      );
    }
    erp.writes.push(serviceName);
    if (serviceName === "DatasetSP.save") {
      expect(requestBody.entityName).toBe("CabecalhoNota");
      if (erp.observationFails) return no("Nota confirmada");
      const [record] = requestBody.records;
      erp.notes[record.pk.NUNOTA].observation = record.values["0"];
      return ok({ result: [] });
    }
    if (serviceName === "CACSP.cancelarNota") {
      if (erp.cancel === "refuses") return no("Sem permissão");
      erp.justification = requestBody.notasCanceladas.justificativa;
      for (const n of requestBody.notasCanceladas.nunota) delete erp.notes[n.$];
      if (erp.cancel === "lost") throw new Error("timeout");
      return ok({});
    }
    throw new Error(serviceName);
  }) as typeof fetch);
  sk.resetSankhyaTokenCache();
  return erp;
}

let n = 8100;
async function newOrder(over: Partial<Order> = {}) {
  const number = n++;
  return getStore().create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    number,
    requestId: null,
    customerId,
    supplierId: null,
    lineId: null,
    status: "ORDER_CREATED",
    currentStageId: null,
    fobTotal: 1,
    fobCurrency: "USD",
    sellPrice: null,
    sellCurrency: null,
    erpSyncStatus: "synced",
    erpNumber: null,
    agencyId: null,
    brokerId: null,
    shippingLineId: null,
    carrierId: null,
    closedAt: null,
    notes: null,
    sankhyaCode: `9${number}`,
    sankhyaTrackId: `T${number}`,
    ...over,
  } as never);
}
async function line(nunota: string, seq: number, over: object = {}) {
  return getStore().create("requests", {
    ...REQUEST_EXTRA_DEFAULTS,
    customerId,
    createdByUserId: admin.id,
    productId: null,
    productName: `P${seq}`,
    description: "x",
    specification: null,
    quantity: 10,
    unit: "UN",
    deadline: null,
    status: "REQUESTED",
    orderId: null,
    sellPrice: null,
    sellCurrency: null,
    downPaymentAmount: null,
    notes: null,
    origin: "replenishment",
    groupId: `lot-${nunota}`,
    sankhyaCode: `${nunota}-${seq}`,
    preOrder: { nunota, track: `O${nunota}` },
    ...over,
  } as never);
}
/** Os produtos entram no pedido, como em `linkDemandsToOrder`. */
async function place(order: Order, ids: string[]) {
  const store = getStore();
  await store.update("orders", order.id, { demandIds: ids });
  for (const id of ids)
    await store.update("requests", id, {
      status: "ORDERED",
      orderId: order.id,
    });
}
const note = (over: Partial<Note> = {}): Note => ({
  top: 1100,
  pending: "S",
  observation: "",
  sequences: [1],
  ...over,
});
const stateOf = async (id: string) => {
  const order = (await getStore().get("orders", id))!;
  return (await svc.preOrderRedirects([order])).get(id)?.[0];
};

describe("Pre-order 1100 redirecionada", () => {
  it("cancela com a observação do pedido novo, sem perder a que já havia, uma vez só", async () => {
    const erp = fakeSankhya({ "501": note({ observation: "Urgente" }) });
    const seen: string[] = [];
    const order = await newOrder();
    await place(order, [(await line("501", 1)).id]);
    expect((await stateOf(order.id))?.state).toBe("ready");
    const original = erp.notes["501"];
    await svc.cancelRedirectedOf(admin, order.id);
    seen.push(original.observation);
    const text = `Redirecionada no portal Wellmix para o pedido nº ${order.number} (Sankhya ${order.sankhyaCode}, track ${order.sankhyaTrackId})`;
    expect(seen).toEqual([`${text} · Urgente`]);
    expect(erp.justification).toBe(text);
    // A observação antes do cancelamento.
    expect(erp.writes).toEqual(["DatasetSP.save", "CACSP.cancelarNota"]);
    expect((await stateOf(order.id))?.state).toBe("cancelled");
    await svc.cancelRedirectedOf(admin, order.id);
    await svc.cancelRedirectedPreOrders();
    expect(erp.writes).toHaveLength(2);
  });

  it("com produto ainda na fila a nota fica aberta; o último pedido cancela e cita os dois", async () => {
    const erp = fakeSankhya({ "502": note({ sequences: [1, 2, 3] }) });
    const [a, b] = [await line("502", 1), await line("502", 2)];
    await line("502", 3, { status: "CANCELLED" });
    const first = await newOrder();
    await place(first, [a.id]);
    await svc.cancelRedirectedOf(admin, first.id);
    expect(erp.writes).toEqual([]);
    expect(await stateOf(first.id)).toMatchObject({
      state: "waiting",
      waiting: 1,
    });
    const second = await newOrder();
    await place(second, [b.id]);
    await svc.cancelRedirectedOf(admin, second.id);
    expect(erp.notes["502"]).toBeUndefined();
    expect(erp.justification).toContain(`nº ${first.number} `);
    expect(erp.justification).toContain(`nº ${second.number} `);
  });

  it.each([
    ["fora do Sankhya", { sankhyaCode: null }],
    ["só do portal", { portalOnly: true }],
    ["cancelado", { status: "CANCELLED" }],
    [
      "com entrega que ainda não foi",
      {
        purchaseRounds: [
          { index: 1, expectedAt: "2027-01-01", items: [], sankhyaCode: null },
        ],
      },
    ],
  ])("pedido novo %s: nada é escrito", async (_name, over) => {
    const nunota = String(n + 1000);
    const erp = fakeSankhya({ [nunota]: note() });
    const order = await newOrder(over as never);
    await place(order, [(await line(nunota, 1)).id]);
    await svc.cancelRedirectedOf(admin, order.id);
    await svc.cancelRedirectedPreOrders();
    expect(erp.writes).toEqual([]);
  });

  it("execução desligada: nada é escrito", async () => {
    await execution(false);
    const erp = fakeSankhya({ "503": note() });
    const order = await newOrder();
    await place(order, [(await line("503", 1)).id]);
    await svc.cancelRedirectedOf(admin, order.id);
    expect(erp.writes).toEqual([]);
    // Não deixa pendente para os outros testes.
    await getStore().update("orders", order.id, { status: "CANCELLED" });
  });

  it.each([
    ["item que o portal não conhece", { sequences: [1, 7] }, "sequência 7"],
    ["já andou para outra TOP", { top: 1101 }, "TOP 1101"],
    ["não está mais pendente", { pending: "N" }, "não é mais"],
  ])("%s: não cancela e diz o motivo", async (_name, over, reason) => {
    const nunota = String(n + 2000);
    const erp = fakeSankhya({ [nunota]: note(over) });
    const order = await newOrder();
    await place(order, [(await line(nunota, 1)).id]);
    await svc.cancelRedirectedOf(admin, order.id);
    expect(erp.writes).toEqual([]);
    expect(await stateOf(order.id)).toMatchObject({
      state: "error",
      detail: expect.stringContaining(reason),
    });
    await getStore().update("orders", order.id, { status: "CANCELLED" });
  });

  it("observação recusada: cancela com o texto na justificativa e registra", async () => {
    const erp = fakeSankhya({ "504": note() });
    erp.observationFails = true;
    const order = await newOrder();
    await place(order, [(await line("504", 1)).id]);
    await svc.cancelRedirectedOf(admin, order.id);
    expect(erp.justification).toContain(`nº ${order.number}`);
    const [event] = await getStore().list("process_events", {
      filter: { event: svc.PRE_ORDER_REDIRECT_EVENT, nunotaBefore: "504" },
    });
    expect(event).toMatchObject({
      status: "done",
      nunotaAfter: order.sankhyaCode,
      detail: expect.stringContaining("só na justificativa"),
    });
  });

  it("falha ou resposta perdida: o job diário completa sem repetir", async () => {
    const erp = fakeSankhya({ "505": note(), "506": note() });
    const refused = await newOrder();
    await place(refused, [(await line("505", 1)).id]);
    erp.cancel = "refuses";
    await svc.cancelRedirectedOf(admin, refused.id);
    expect((await stateOf(refused.id))?.state).toBe("error");
    const lost = await newOrder();
    await place(lost, [(await line("506", 1)).id]);
    erp.cancel = "lost";
    await svc.cancelRedirectedOf(admin, lost.id);
    expect((await stateOf(lost.id))?.state).toBe("error");
    erp.cancel = "ok";
    erp.writes.length = 0;
    expect(await svc.cancelRedirectedPreOrders()).toEqual({
      cancelled: 2,
      failed: 0,
    });
    // A 505 já tinha a observação; a 506 já tinha saído.
    expect(erp.writes).toEqual(["CACSP.cancelarNota"]);
    expect((await stateOf(lost.id))?.state).toBe("cancelled");
  });
});
