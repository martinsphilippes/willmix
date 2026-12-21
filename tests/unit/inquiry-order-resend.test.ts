import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Pedido da consulta sem duplicidade no Sankhya (02/12/2026;
 * docs/INQUIRY_ORDER.md, seção 13), com o Sankhya simulado:
 *
 * 1. o envio que estoura o tempo depois de o Sankhya gravar a nota: o reenvio
 *    acha a nota pela chave do portal e não inclui outra;
 * 2. o track que não foi lido depois da inclusão é lido de novo;
 * 3. o pedido de importação nunca passa pela nota genérica (adaptador das
 *    duas assinaturas e regras de Processos);
 * 4. a tela com tempo contado: o que não coube fica para o reenvio.
 */
withTempStore();

const {
  getStore,
  ORDER_EXTRA_DEFAULTS,
  PARTY_EXTRA_DEFAULTS,
  PRODUCT_EXTRA_DEFAULTS,
} = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/inquiry-order");
const st = await import("@/lib/integrations/sankhya-settings");
const sk = await import("@/lib/integrations/sankhya-client");
const { portalNoteKey } = await import("@/lib/inquiry-order-terms");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;
type Terms = import("@/lib/inquiry-order-terms").InquiryOrderTerms;

let admin: User;
let customerId: string;
let supplierId: string;
let productId: string;

const delivery = (etd: string, eta: string, wellmixAt: string) => ({
  etd,
  eta,
  wellmixAt,
});
const terms = (deliveries = 1): Terms => ({
  buyerCode: "572",
  paymentCode: "192",
  currency: "USD",
  fxRate: "5.25",
  originCurrency: "USD",
  originRate: "1",
  brokerCode: "",
  portCode: "",
  incoterm: "FOB",
  replenishment: false,
  importType: "N",
  commissionPct: "",
  commissionValue: "",
  note: "",
  deliveries: Array.from({ length: deliveries }, (_, i) =>
    delivery(`2027-0${i + 1}-10`, `2027-0${i + 3}-01`, `2027-0${i + 3}-11`),
  ),
});

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  const store = getStore();
  const [line] = await store.list("product_lines", { limit: 1 });
  customerId = (
    await store.list("parties", { filter: { type: "customer" } })
  )[0].id;
  supplierId = (
    await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "supplier",
      name: "Yiwu Import",
      country: "CN",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      active: true,
      sankhyaCode: "11",
    })
  ).id;
  productId = (
    await store.create("products", {
      ...PRODUCT_EXTRA_DEFAULTS,
      lineId: line.id,
      name: "Garrafa",
      sku: "WX50",
      specification: null,
      active: true,
      sankhyaCode: "50",
    })
  ).id;
  await st.saveSankhyaCredentials(
    {
      environment: "production",
      clientId: "c",
      clientSecret: "s",
      xToken: "x",
    },
    "admin",
  );
  await st.saveSankhyaErpSettings(
    { ...st.DEFAULT_SANKHYA_ERP, ordersEnabled: true },
    admin.id,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

let n = 9500;
/** Pedido que nasceu pela tela de criação do pedido (com os dados dele). */
async function importOrder(over: Partial<Order> = {}, deliveries = 1) {
  const store = getStore();
  const order = await store.create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    number: n++,
    requestId: null,
    customerId,
    supplierId,
    lineId: null,
    status: "ORDER_CREATED",
    currentStageId: null,
    fobTotal: 100,
    fobCurrency: "USD",
    sellPrice: null,
    sellCurrency: null,
    erpSyncStatus: "pending",
    erpNumber: null,
    agencyId: null,
    brokerId: null,
    shippingLineId: null,
    carrierId: null,
    closedAt: null,
    notes: null,
    ownerUserId: admin.id,
    flow: "supplier_request",
    importTerms: terms(deliveries),
    ...over,
  });
  await store.create("order_items", {
    orderId: order.id,
    productId,
    name: "Garrafa",
    quantity: 300,
    unit: "pcs",
    unitPrice: 2,
  });
  return order;
}

const round = (index: number, over: Record<string, unknown> = {}) => ({
  index,
  expectedAt: `2027-0${index}-10`,
  items: [{ productId, quantity: 100 }],
  orderId: null,
  createdAt: null,
  ...over,
});

interface Note {
  nunota: number;
  track: string | null;
  top: string;
  observation: string;
  parent: string | null;
  importType?: string | null;
  /** Gravada no Sankhya, mas ainda fora das consultas. */
  hidden?: boolean;
}

/**
 * Sankhya falso com estado: as notas incluídas ficam guardadas e a conferência
 * (o SELECT com o LIKE da chave) lê delas, como o TGFCAB.
 */
function fakeSankhya() {
  const erp = {
    notes: [] as Note[],
    next: 7000,
    /** Chamadas ao CACSP.incluirNota. */
    includes: 0,
    /** "saves": grava e não responde; "late": grava, não responde e demora a aparecer. */
    timeout: null as null | "saves" | "late",
    lookupFails: false,
    /** Serviços do Sankhya chamados (o faturamento, o cancelamento…). */
    services: [] as string[],
    trackFails: false,
    /** Cada inclusão leva este tempo (relógio falso). */
    includeMs: 0,
    show() {
      for (const note of erp.notes) note.hidden = false;
    },
  };
  const ok = (responseBody: unknown) =>
    new Response(JSON.stringify({ status: "1", responseBody }));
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
    const body = JSON.parse(String(init.body));
    erp.services.push(String(body.serviceName));
    if (body.serviceName === "DbExplorerSP.executeQuery") {
      const sql = String(body.requestBody.sql);
      if (sql.includes("TSIMOE"))
        return table(["CODMOEDA", "NOMEMOEDA"], [[2, "DOLAR"]]);
      if (sql.includes("TGFTOP")) return table(["TIPMOV"], [["O"]]);
      const like = /LIKE '%(.+?)%'/.exec(sql);
      if (like) {
        if (erp.lookupFails) throw new Error("timeout");
        return table(
          ["NUNOTA", "AD_TRACKID", "OBSERVACAO"],
          erp.notes
            .filter((x) => !x.hidden && x.observation.includes(like[1]))
            .map((x) => [x.nunota, x.track, x.observation]),
        );
      }
      const list = /NUNOTA IN \(([\d, ]+)\)/.exec(sql);
      if (list) {
        if (erp.trackFails) throw new Error("timeout");
        const wanted = list[1].split(",").map((v) => Number(v.trim()));
        return table(
          ["NUNOTA", "AD_TRACKID"],
          erp.notes
            .filter((x) => wanted.includes(x.nunota))
            .map((x) => [x.nunota, x.track]),
        );
      }
      return table([], []);
    }
    if (body.serviceName === "CACSP.incluirNota") {
      erp.includes++;
      if (erp.includeMs) vi.setSystemTime(Date.now() + erp.includeMs);
      const header = body.requestBody.nota.cabecalho as Record<
        string,
        { $?: string }
      >;
      const nunota = erp.next++;
      erp.notes.push({
        nunota,
        track: `T${nunota}`,
        top: header.CODTIPOPER.$ ?? "",
        observation: header.OBSERVACAO.$ ?? "",
        parent: header.AD_NUNOTAPAI?.$ ?? null,
        importType: header.AD_TIPOIMPORTACAO?.$ ?? null,
        hidden: erp.timeout === "late",
      });
      // O Sankhya gravou, mas a resposta não chegou (o tempo estourou).
      if (erp.timeout) throw new Error("The operation timed out");
      return ok({ pk: { NUNOTA: { $: String(nunota) } } });
    }
    return ok({});
  }) as typeof fetch);
  sk.resetSankhyaTokenCache();
  return erp;
}

const events = async (orderId: string) =>
  (
    await getStore().list("process_events", {
      filter: { orderId, event: svc.INQUIRY_ORDER_EVENT },
    })
  ).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
const fresh = async (id: string) => (await getStore().get("orders", id))!;

describe("1. reenvio depois do tempo estourado", () => {
  it("a nota gravada sem resposta é achada pela chave do portal: o reenvio não inclui outra", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const erp = fakeSankhya();
    const order = await importOrder();
    erp.timeout = "late";
    const first = await svc.sendOrderToSankhya(
      admin,
      order.id,
      "consulta nº 7",
    );
    expect(first.status).toBe("error");
    expect(first.status === "error" && first.detail).toContain(
      svc.SEND_UNCERTAIN,
    );
    expect(erp.includes).toBe(1);
    expect((await fresh(order.id)).sankhyaCode ?? null).toBeNull();
    expect((await fresh(order.id)).erpSyncStatus).toBe("failed");

    // Reenvio na hora: o Sankhya ainda pode estar gravando. Nada vai.
    erp.timeout = null;
    const hurry = await svc.sendOrderToSankhya(admin, order.id);
    expect(hurry.status === "error" && hurry.detail).toContain("Aguarde");
    expect(erp.includes).toBe(1);

    // Passado o tempo de espera, a nota já aparece: o portal fica com ela.
    erp.show();
    vi.setSystemTime(Date.now() + svc.SEND_COOLDOWN_MS + 1000);
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "7000",
    });
    expect(erp.includes).toBe(1);
    expect(erp.notes).toHaveLength(1);
    expect(await fresh(order.id)).toMatchObject({
      sankhyaCode: "7000",
      sankhyaTrackId: "T7000",
      erpNumber: "7000",
      erpSyncStatus: "synced",
    });
    expect((await events(order.id)).at(-1)).toMatchObject({
      status: "done",
      nunotaAfter: "7000",
      detail: expect.stringContaining("já estava no Sankhya"),
    });
    // A chave que o portal mandou na inclusão: o id do pedido e o documento.
    expect(erp.notes[0].observation).toContain(
      portalNoteKey(order.id, "parent"),
    );
    expect(erp.notes[0].observation).toContain(`pedido #${order.number}`);
    expect(erp.notes[0].observation).toContain("consulta nº 7");
  });

  it("sem resposta, mas a nota já aparece na conferência da hora: segue sem falhar", async () => {
    const erp = fakeSankhya();
    const order = await importOrder();
    erp.timeout = "saves";
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "7000",
    });
    expect(erp.includes).toBe(1);
    expect((await fresh(order.id)).sankhyaTrackId).toBe("T7000");
  });

  it("a conferência falha: nada é incluído", async () => {
    const erp = fakeSankhya();
    const order = await importOrder();
    erp.lookupFails = true;
    const result = await svc.sendOrderToSankhya(admin, order.id);
    expect(result.status === "error" && result.detail).toContain(
      "nada foi enviado",
    );
    expect(erp.includes).toBe(0);
    // Sem o tempo de espera: a falha foi antes de qualquer inclusão.
    erp.lookupFails = false;
    expect((await svc.sendOrderToSankhya(admin, order.id)).status).toBe("done");
    expect(erp.includes).toBe(1);
  });

  it("a tela cortada depois de o Sankhya gravar: pai e entrega já incluídos ficam, só o que falta vai", async () => {
    const erp = fakeSankhya();
    const order = await importOrder(
      { purchaseRounds: [round(1), round(2)] },
      2,
    );
    // O que o Sankhya gravou antes do corte, sem o NUNOTA chegar ao portal.
    erp.notes.push(
      {
        nunota: 6001,
        track: "T6001",
        top: "1101",
        observation: `Portal Wellmix: pedido #${order.number} (${portalNoteKey(order.id, "parent")})`,
        parent: null,
      },
      {
        nunota: 6002,
        track: "T6002",
        top: "1101",
        observation: `Portal Wellmix: pedido #${order.number} (${portalNoteKey(order.id, 1)}) · programação 1 de 2`,
        parent: "6001",
      },
    );
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "6001",
    });
    expect(erp.includes).toBe(1);
    const after = await fresh(order.id);
    expect(after.sankhyaCode).toBe("6001");
    expect(after.purchaseRounds?.map((r) => r.sankhyaCode)).toEqual([
      "6002",
      "7000",
    ]);
    // A entrega nova é filha do pai que já estava lá e leva a chave dela.
    const included = erp.notes.at(-1)!;
    expect(included.parent).toBe("6001");
    expect(included.observation).toContain(portalNoteKey(order.id, 2));
    // A entrega 12 não se confunde com a 1.
    expect(included.observation).not.toContain(portalNoteKey(order.id, 12));
  });

  it("duas notas com a mesma chave no Sankhya: fica a mais antiga e o registro avisa", async () => {
    const erp = fakeSankhya();
    const order = await importOrder();
    const observation = `Portal Wellmix: pedido #${order.number} (${portalNoteKey(order.id, "parent")})`;
    for (const nunota of [6102, 6101])
      erp.notes.push({
        nunota,
        track: `T${nunota}`,
        top: "1101",
        observation,
        parent: null,
      });
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "6101",
    });
    expect(erp.includes).toBe(0);
    expect((await events(order.id)).at(-1)?.detail).toContain("6102");
  });
});

describe("1b. conferência inconclusiva", () => {
  it("o Sankhya acha a chave, mas a observação não diz qual documento é: nada é incluído", async () => {
    const erp = fakeSankhya();
    const order = await importOrder();
    erp.notes.push({
      nunota: 6300,
      track: "T6300",
      top: "1101",
      // A chave do pedido, cortada antes do documento.
      observation: `Portal Wellmix: pedido #${order.number} (WMX-${order.id}-`,
      parent: null,
    });
    const result = await svc.sendOrderToSankhya(admin, order.id);
    expect(result.status === "error" && result.detail).toContain("6300");
    expect(erp.includes).toBe(0);
  });
});

describe("2. track que não foi lido", () => {
  it("o NUNOTA fica gravado e o motivo registrado; o track é lido de novo depois", async () => {
    const erp = fakeSankhya();
    const order = await importOrder({ purchaseRounds: [round(1)] });
    const child = await importOrder({
      parentOrderId: order.id,
      roundIndex: 1,
      importTerms: null,
    });
    await getStore().update("orders", order.id, {
      purchaseRounds: [round(1, { orderId: child.id })],
    });
    erp.trackFails = true;
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "7000",
    });
    let parent = await fresh(order.id);
    expect(parent.sankhyaCode).toBe("7000");
    expect(parent.sankhyaTrackId ?? null).toBeNull();
    expect(parent.purchaseRounds?.[0]).toMatchObject({ sankhyaCode: "7001" });
    expect(parent.purchaseRounds?.[0].sankhyaTrackId ?? null).toBeNull();
    // A falha não fica só no log do servidor.
    const log = await events(order.id);
    expect(log.map((e) => e.status)).toEqual(["done", "done"]);
    expect(log[0].detail).toContain("track ainda não lido");

    // A rodada seguinte (job diário, antes da carga): lê e grava em todos.
    await expect(svc.refreshPortalTracks()).rejects.toThrow();
    erp.trackFails = false;
    expect(await svc.refreshPortalTracks()).toEqual({ read: 2, missing: 0 });
    parent = await fresh(order.id);
    expect(parent.sankhyaTrackId).toBe("T7000");
    expect(parent.purchaseRounds?.[0].sankhyaTrackId).toBe("T7001");
    expect(await fresh(child.id)).toMatchObject({
      sankhyaCode: "7001",
      sankhyaTrackId: "T7001",
    });
    // Nada a ler: não chama o Sankhya.
    erp.trackFails = true;
    expect(await svc.refreshPortalTracks()).toEqual({ read: 0, missing: 0 });
  });

  it("o 'Enviar ao Sankhya de novo' também lê o track que faltou, sem incluir nada", async () => {
    const erp = fakeSankhya();
    const order = await importOrder({ sankhyaCode: "6200" });
    erp.notes.push({
      nunota: 6200,
      track: "T6200",
      top: "1101",
      observation: "",
      parent: null,
    });
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "6200",
    });
    expect(erp.includes).toBe(0);
    expect((await fresh(order.id)).sankhyaTrackId).toBe("T6200");
  });
});

describe("3. nota genérica", () => {
  it("o pedido de importação com o envio falho não vira nota genérica na assinatura nem pelas regras", async () => {
    const erp = fakeSankhya();
    const { getSankhyaAdapter } = await import("@/lib/integrations/sankhya");
    const { buildPortalNote } =
      await import("@/lib/integrations/sankhya-orders");
    const { sendOrderToErp } = await import("@/lib/services/order-signature");
    const engine = await import("@/lib/services/process-engine");
    const order = await importOrder({
      erpSyncStatus: "failed",
      purchaseRounds: [round(1)],
    });
    // O pedido da entrega não guarda os dados: são do pai.
    const child = await importOrder({
      parentOrderId: order.id,
      roundIndex: 1,
      importTerms: null,
    });
    const settings = await st.getSankhyaErpSettings();
    for (const target of [order, child]) {
      expect(await getSankhyaAdapter().createOrder(target, [])).toEqual({
        status: "pending",
      });
      expect(await buildPortalNote(settings, 1101, target, null)).toMatchObject(
        { ok: false },
      );
      expect(await sendOrderToErp(admin, target.id)).toMatchObject({
        synced: false,
        erpNumber: null,
        importOrder: true,
      });
    }
    // Regra de Processos "assinado → incluir nota": pulada para este pedido.
    const rules = await engine.getProcessRules();
    await engine.saveProcessRules(
      admin,
      rules.map((r) =>
        r.event === "order:signed"
          ? { ...r, active: true, sankhya: "create_note" as const, top: 1101 }
          : r,
      ),
    );
    await engine.emitProcessEvent(admin, "order:signed", { orderId: order.id });
    const [signed] = await getStore().list("process_events", {
      filter: { orderId: order.id, event: "order:signed" },
    });
    expect(signed).toMatchObject({ status: "skipped", nunotaAfter: null });
    expect(signed.detail).toContain("pedido de importação");
    expect(erp.includes).toBe(0);
    expect((await fresh(order.id)).sankhyaCode ?? null).toBeNull();
    expect((await fresh(child.id)).sankhyaCode ?? null).toBeNull();

    // O pedido que não nasceu pela tela segue pelo adaptador, como antes.
    const plain = await importOrder({ importTerms: null });
    expect(await getSankhyaAdapter().createOrder(plain, [])).toEqual({
      status: "synced",
      erpNumber: "7000",
    });
    expect(erp.includes).toBe(1);
    expect(erp.notes[0].observation).not.toContain("WMX-");
  });
});

describe("3.1 assinatura da entrega já no Sankhya", () => {
  it("a regra padrão 'assinado → 1101' não passa o 1100 da entrega nem do pai para outra TOP", async () => {
    const erp = fakeSankhya();
    const engine = await import("@/lib/services/process-engine");
    const order = await importOrder({ sankhyaCode: "7100" });
    // A entrega guarda o NUNOTA da 1100 dela; os dados são do pai.
    const child = await importOrder({
      parentOrderId: order.id,
      roundIndex: 1,
      importTerms: null,
      sankhyaCode: "7101",
    });
    // A regra como nasce (DEFAULT_RULES): "Assinado pelos dois → 1101".
    const rules = await engine.getProcessRules();
    await engine.saveProcessRules(
      admin,
      rules.map((r) =>
        r.event === "order:signed"
          ? { ...r, active: true, sankhya: "advance" as const, top: 1101 }
          : r,
      ),
    );
    for (const target of [order, child]) {
      await engine.emitProcessEvent(admin, "order:signed", {
        orderId: target.id,
      });
      const [signed] = await getStore().list("process_events", {
        filter: { orderId: target.id, event: "order:signed" },
      });
      expect(signed).toMatchObject({ status: "skipped" });
      expect(signed.detail).toContain("não passa pela TOP");
      expect((await fresh(target.id)).sankhyaCode).toBe(target.sankhyaCode);
    }
    expect(erp.services).not.toContain("SelecaoDocumentoSP.faturar");
  });
});

describe("4. tempo da tela", () => {
  it("o envio para antes do limite, com o que foi incluído gravado, e o reenvio completa", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const erp = fakeSankhya();
    const order = await importOrder(
      { purchaseRounds: [round(1), round(2), round(3)] },
      3,
    );
    // Sankhya lento: cada inclusão leva 100 s do relógio.
    erp.includeMs = 100_000;
    const first = await svc.sendOrderToSankhya(admin, order.id);
    expect(first.status === "error" && first.detail).toContain(
      "o tempo da tela acabou",
    );
    expect(erp.includes).toBe(2);
    let after = await fresh(order.id);
    expect(after.sankhyaCode).toBe("7000");
    expect(after.erpSyncStatus).toBe("failed");
    expect(after.purchaseRounds?.map((r) => r.sankhyaCode ?? null)).toEqual([
      "7001",
      null,
      null,
    ]);

    // O reenvio inclui só as duas entregas que faltaram.
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "7000",
    });
    expect(erp.includes).toBe(4);
    after = await fresh(order.id);
    expect(after.erpSyncStatus).toBe("synced");
    expect(after.purchaseRounds?.map((r) => r.sankhyaCode)).toEqual([
      "7001",
      "7002",
      "7003",
    ]);
    expect(erp.notes.map((x) => x.parent)).toEqual([
      null,
      "7000",
      "7000",
      "7000",
    ]);
  });
});

describe("5. pedido de amostras filho do pai (dono, 17/12/2026)", () => {
  it("vai junto com o pai e as entregas, na TOP do pedido com o tipo A, uma vez só", async () => {
    const erp = fakeSankhya();
    const store = getStore();
    const order = await importOrder({
      samplesApart: true,
      purchaseRounds: [round(1)],
    });
    const sample = await store.create("orders", {
      ...(await fresh(order.id)),
      id: undefined as unknown as string,
      number: n++,
      purchaseRounds: null,
      importTerms: null,
      parentOrderId: order.id,
      sampleOrder: true,
      held: true,
    } as never);
    await store.create("order_items", {
      orderId: sample.id,
      productId,
      name: "Garrafa",
      quantity: 15,
      unit: "pcs",
      unitPrice: 2,
    });
    expect(await svc.sendOrderToSankhya(admin, order.id)).toEqual({
      status: "done",
      nunota: "7000",
    });
    expect(erp.notes.map((x) => [x.top, x.parent])).toEqual([
      ["1100", null],
      ["1100", "7000"],
      ["1100", "7000"],
    ]);
    expect(erp.notes[2].observation).toContain(
      portalNoteKey(order.id, "sample"),
    );
    // Só o tipo de importação muda: A na amostra, N no pai e na entrega.
    expect(erp.notes.map((x) => x.importType)).toEqual(["N", "N", "A"]);
    expect(await fresh(sample.id)).toMatchObject({
      sankhyaCode: "7002",
      sankhyaTrackId: "T7002",
      erpSyncStatus: "synced",
    });
    // Tudo no Sankhya: o reenvio não inclui nada.
    await svc.sendOrderToSankhya(admin, order.id);
    expect(erp.includes).toBe(3);
  });
});
