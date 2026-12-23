import { beforeEach, describe, expect, it } from "vitest";
import {
  bookingCategoryOf,
  bookingPlan,
  decideClosing,
  type AdvanceAsk,
  type AdvanceCandidate,
  type ClosingCandidate,
  type ClosingRules,
} from "@/lib/freight-booking";
import {
  freightSheetRows,
  renderFreightSheet,
  type FreightSheetInput,
} from "@/lib/freight-sheet-pdf";
import { withTempStore } from "./setup";

/*
 * Fechamento automático da Solicitação de Booking (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md): a regra pura, a passada que envia ao agente de
 * carga, o pedido de adiantamento ao Supplier e a ficha.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/freight-booking");
const closing = await import("@/lib/services/freight-closing");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

const RULES: ClosingRules = {
  transitDays: 45,
  slackDays: 7,
  singleValueUsd: 50_000,
  advanceWindowDays: 15,
  advanceEtdDays: 7,
  advanceAnswerDays: 2,
};
const NOW = new Date("2026-12-22T12:00:00Z");
const CAP = 70;

const cand = (
  id: string,
  cbm: number,
  extra: Partial<ClosingCandidate> = {},
): ClosingCandidate => ({
  orderId: id,
  orderNumber: Number(id.replace(/\D/g, "")) || 1,
  supplierId: "s1",
  loadingAddress: "Rua 1, Ningbo",
  destinationPort: "SANTOS",
  category: "toys",
  originPort: "NINGBO",
  readyAt: "2026-12-30",
  inspectedAt: "2026-12-20",
  etd: "2026-12-30",
  dueAt: "2027-02-13",
  valueUsd: 10_000,
  lines: [
    {
      itemId: `${id}-i`,
      name: id,
      cartons: cbm * 10,
      cbmPerCarton: 0.1,
      grossKgPerCarton: 10,
    },
  ],
  ...extra,
});
const ahead = (
  id: string,
  cbm: number,
  etd = "2027-01-10",
): AdvanceCandidate => ({
  ...cand(id, cbm),
  etd,
  // O local e o destino só vêm na Inspeção.
  loadingAddress: null,
  destinationPort: null,
});
const decide = (
  candidates: ClosingCandidate[],
  prospects: AdvanceCandidate[] = [],
  asks: AdvanceAsk[] = [],
  now = NOW,
) =>
  decideClosing({
    candidates,
    prospects,
    asks,
    capacityCbm: CAP,
    maxWeightKg: 26_000,
    rules: RULES,
    now,
  });
const ask = (over: Partial<AdvanceAsk> = {}): AdvanceAsk => ({
  orderId: "p1",
  baseOrderIds: ["o1"],
  requestedEtd: "2027-01-06",
  status: "pending",
  dueAt: "2026-12-24T12:00:00Z",
  inspectionAt: null,
  ...over,
});

describe("as quatro categorias", () => {
  it("FUNS e WELLBABY são Brinquedos; o resto é UD Diversos", () => {
    expect(bookingCategoryOf("70000000")).toBe("glass");
    expect(bookingCategoryOf("160000000")).toBe("ceramic");
    for (const code of ["10000000", "80000000", "120000000", "150000000"])
      expect(bookingCategoryOf(code)).toBe("toys");
    expect(bookingCategoryOf("999")).toBe("other");
    expect(bookingCategoryOf(null)).toBeNull();
  });
});

describe("decideClosing", () => {
  it("sem um container a 98%, nada; sem peso, não fecha sozinho", () => {
    expect(decide([cand("o1", 30)])).toMatchObject({
      action: "none",
      reason: "no_container",
    });
    const noWeight = cand("o1", 69.5);
    noWeight.lines = noWeight.lines.map((l) => ({
      ...l,
      grossKgPerCarton: null,
    }));
    expect(decide([noWeight])).toMatchObject({
      action: "none",
      reason: "incomplete",
    });
  });

  it("peso acima do limite do container impede", () => {
    const heavy = cand("o1", 69.5);
    heavy.lines = heavy.lines.map((l) => ({ ...l, grossKgPerCarton: 40 }));
    expect(bookingPlan([heavy], CAP, 26_000).problems).toContain("over_weight");
    expect(decide([heavy]).action).toBe("none");
  });

  it("1 container acima de USD 50.000 sai; no limite exato, não", () => {
    expect(decide([cand("o1", 69.5, { valueUsd: 50_001 })])).toMatchObject({
      action: "send",
      reason: "value",
    });
    expect(
      decide([cand("o1", 69.5, { valueUsd: 50_000 })], [ahead("p1", 69.5)])
        .action,
    ).toBe("ask");
  });

  it("2 containers: sai quando Prazo de entrega − trânsito ≤ ETD + X", () => {
    // 2027-02-20 − 45 = 2027-01-06 = ETD (30/12) + 7: sai.
    const due = (d: string) => [
      cand("o1", 69.5, { dueAt: d }),
      cand("o2", 69.5, { dueAt: d }),
    ];
    expect(decide(due("2027-02-20"))).toMatchObject({
      action: "send",
      reason: "deadline",
    });
    // Um dia a mais de folga: espera até 7 dias antes do embarque limite.
    expect(decide(due("2027-02-21"))).toMatchObject({
      action: "wait",
      reason: "deadline",
      until: "2026-12-31",
    });
    // Chegou o dia: sai sozinha.
    expect(
      decide(due("2027-02-21"), [], [], new Date("2026-12-31T03:00:00Z")),
    ).toMatchObject({ action: "send", reason: "deadline" });
  });

  it("5 containers saem na hora", () => {
    expect(
      decide(
        Array.from({ length: 6 }, (_, i) =>
          cand(`o${i + 1}`, 69.8, { dueAt: "2027-12-01" }),
        ),
      ),
    ).toMatchObject({ action: "send", reason: "max" });
  });

  it("1 container: pergunta só a quem está na janela e enche outro", () => {
    expect(
      decide(
        [cand("o1", 69.5)],
        [ahead("p1", 69.5, "2027-01-14"), ahead("p2", 69.5, "2027-01-15")],
      ),
    ).toMatchObject({
      action: "ask",
      targets: ["p1"],
      requestedEtd: "2027-01-06",
    });
    // Ninguém na janela, ou volume que não enche outro: sai com 1.
    expect(
      decide([cand("o1", 69.5)], [ahead("p2", 69.5, "2027-01-15")]),
    ).toMatchObject({ action: "send", reason: "single" });
    expect(decide([cand("o1", 69.5)], [ahead("p1", 10)])).toMatchObject({
      action: "send",
      reason: "single",
    });
  });

  it("espera a resposta por 2 dias; sem ela ou com o não, sai com 1", () => {
    const list = [cand("o1", 69.5)];
    const p = [ahead("p1", 69.5)];
    expect(decide(list, p, [ask()])).toMatchObject({
      action: "wait",
      reason: "answer",
    });
    for (const status of ["expired", "declined"] as const)
      expect(decide(list, p, [ask({ status })])).toMatchObject({
        action: "send",
        reason: "single",
      });
  });

  it("o Sim espera a inspeção, só se o volume enche outro container", () => {
    const list = [cand("o1", 69.5)];
    const yes = [ask({ status: "accepted", inspectionAt: "2026-12-29" })];
    expect(decide(list, [ahead("p1", 69.5)], yes)).toMatchObject({
      action: "wait",
      reason: "inspection",
      until: "2026-12-30",
    });
    expect(decide(list, [ahead("p1", 10)], yes)).toMatchObject({
      action: "send",
      reason: "single",
    });
    // Espera até a data da inspeção + 1 dia; depois, sai com 1.
    const at = (day: string) =>
      decide(list, [ahead("p1", 69.5)], yes, new Date(`${day}T12:00:00Z`));
    expect(at("2026-12-30")).toMatchObject({ action: "wait" });
    expect(at("2026-12-31")).toMatchObject({
      action: "send",
      reason: "single",
      orderIds: ["o1"],
    });
    // Dois aceites que só juntos enchem outro: o primeiro que falha solta.
    const two = [
      ask({ status: "accepted", inspectionAt: "2026-12-29" }),
      ask({ orderId: "p2", status: "accepted", inspectionAt: "2027-01-03" }),
    ];
    const half = [ahead("p1", 35), ahead("p2", 35)];
    expect(
      decide(list, half, two, new Date("2026-12-30T12:00:00Z")),
    ).toMatchObject({ action: "wait", until: "2027-01-04" });
    expect(
      decide(list, half, two, new Date("2026-12-31T12:00:00Z")),
    ).toMatchObject({ action: "send", reason: "single" });
    // Inspecionado: fecha com 2 e o ETD da solicitação é o novo.
    expect(
      decide([...list, cand("p1", 69.5, { dueAt: "2027-12-01" })], [], yes),
    ).toMatchObject({
      action: "send",
      reason: "advance",
      cargoReadyAt: "2027-01-06",
    });
  });
});

describe("a passada do portal", () => {
  let admin: User;
  let supplier: User;
  let agentPartyId: string;
  let productId: string;
  let lineId: string;

  async function purchaseOrder(
    milestone: "booking" | "pre-production",
    etd: string,
    extra: Partial<Order> = {},
  ) {
    const store = getStore();
    const order = await store.create("orders", {
      number: await store.nextNumber("order_number"),
      requestId: null,
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "INSPECTION",
      currentStageId: null,
      flow: "supplier_request",
      lineId,
      fobTotal: 10_000,
      fobCurrency: "USD",
      ...extra,
    } as never);
    await store.create("order_items", {
      orderId: order.id,
      productId,
      name: "Panela",
      quantity: 990,
      unit: "UN",
    } as never);
    await store.create("order_milestones", {
      orderId: order.id,
      key: milestone,
      status: "active",
    } as never);
    await store.create("production_tracks", {
      orderId: order.id,
      etd: `${etd}T00:00:00.000Z`,
    } as never);
    if (milestone === "booking") await approve(order.id);
    return order;
  }
  const approve = (orderId: string) =>
    getStore().create("order_shipping", {
      orderId,
      status: "approved",
      address: "Rua 1, Ningbo",
      originPort: "NINGBO",
      destinationPort: "SANTOS",
      contactName: "Li Wei",
      contactEmail: "li@fabrica.test",
      contactPhone: "+86 1",
      dangerousGoods: true,
      cartons: null,
      boxes: null,
      totals: null,
      review: null,
    } as never);
  const bookings = () => getStore().list("freight_bookings");
  const asks = () => getStore().list("freight_advances");

  beforeEach(async () => {
    const store = getStore();
    for (const t of [
      "freight_bookings",
      "freight_advances",
      "order_milestones",
      "import_steps",
    ] as const)
      for (const r of await store.list(t)) await store.remove(t, r.id);
    if (admin) return;
    const seeded = await seedDemo();
    admin = seeded.users.find((u) => u.role === "admin")!;
    supplier = seeded.users.find(
      (u) => u.role === "supplier" && u.partyId === "fornecedor-a",
    )!;
    agentPartyId = (
      await store.create("parties", {
        type: "logistics",
        name: "Agente de Carga Teste",
        active: true,
      } as never)
    ).id;
    // O único agente ativo.
    for (const p of await store.list("parties", {
      filter: { type: "logistics" },
    }))
      if (p.id !== agentPartyId)
        await store.update("parties", p.id, { active: false });
    lineId = (
      await store.create("product_lines", {
        name: "Panelas",
        familyCode: "70000000",
        active: true,
      } as never)
    ).id;
    // 99 caixas de 0,68 m³ = 99% de um 40HC.
    productId = (
      await store.create("products", {
        name: "Panela",
        lineId,
        masterBoxQty: 10,
        cbm: 0.68,
        grossWeightKg: 1,
        active: true,
      } as never)
    ).id;
  });

  it("1 container de valor alto: fecha, envia e não repete", async () => {
    const o = await purchaseOrder("booking", "2026-12-30", {
      fobTotal: 60_000,
    });
    const [first, second] = await Promise.all([
      closing.sweepFreightClosing({ now: NOW, settleMs: 20 }),
      closing.sweepFreightClosing({ now: NOW, settleMs: 20 }),
    ]);
    // Duas passadas juntas: só uma trabalha.
    expect(first.sent + second.sent).toBe(1);
    expect((await closing.sweepFreightClosing({ now: NOW })).sent).toBe(0);
    const [b, ...rest] = await bookings();
    expect(rest).toHaveLength(0);
    expect(b).toMatchObject({
      status: "sent",
      autoReason: "value",
      logisticsId: agentPartyId,
      orderIds: [o.id],
      category: "glass",
      cargoReadyAt: "2026-12-30",
    });
    expect(b.sheet).toMatchObject({
      dangerousGoods: true,
      containers: 1,
      grossKg: 990,
      contactName: "Li Wei",
    });
    expect((await getStore().get("orders", o.id))?.logisticsId).toBe(
      agentPartyId,
    );
  });

  it("pedido de teste (só do portal) segue o mesmo fluxo do real", async () => {
    await purchaseOrder("booking", "2026-12-30", {
      fobTotal: 60_000,
      portalOnly: true,
    });
    expect((await closing.sweepFreightClosing({ now: NOW })).sent).toBe(1);
    expect(await bookings()).toHaveLength(1);
  });

  it("dois agentes ativos: fecha sem enviar e pede o agente", async () => {
    const store = getStore();
    const other = await store.create("parties", {
      type: "logistics",
      name: "Outro agente",
      active: true,
    } as never);
    await purchaseOrder("booking", "2026-12-30", { fobTotal: 60_000 });
    await closing.sweepFreightClosing({ now: NOW });
    await store.update("parties", other.id, { active: false });
    const [b] = await bookings();
    expect(b).toMatchObject({ status: "draft", logisticsId: null });
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const task = (await pendingTasksFor(admin)).find(
      (t) => t.kind === "freight_booking",
    );
    expect(task?.link).toBe(`${svc.FREIGHT_BOOKING_PATH}/${b.id}`);
    expect(task?.title).toContain("Escolher o agente de carga");
  });

  it("pergunta ao Supplier; o Sim pede a mudança do ETD e a inspeção fecha com 2", async () => {
    const now = new Date();
    const day = (n: number) =>
      new Date(now.getTime() + n * 86_400_000).toISOString().slice(0, 10);
    const base = await purchaseOrder("booking", day(3));
    const next = await purchaseOrder("pre-production", day(16));
    expect((await closing.sweepFreightClosing({ now })).asked).toBe(1);
    const [q] = await asks();
    expect(q).toMatchObject({
      orderId: next.id,
      baseOrderIds: [base.id],
      requestedEtd: day(10),
      status: "pending",
    });
    // Não pergunta duas vezes nem fecha antes da resposta.
    expect(await closing.sweepFreightClosing({ now })).toMatchObject({
      asked: 0,
      sent: 0,
    });
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    expect(
      (await pendingTasksFor(supplier)).find(
        (t) => t.kind === "freight_advance",
      )?.link,
    ).toBe(closing.advancePath(next.id));

    const yes = (inspectionAt: string | null, user = supplier) =>
      closing.answerAdvance(user, q.id, {
        accept: true,
        inspectionAt,
        note: null,
      });
    await expect(yes(day(5), admin)).rejects.toThrow();
    await expect(yes(null)).rejects.toThrow("freight_advance_date");
    await expect(yes(day(11))).rejects.toThrow("freight_advance_date");
    await yes(day(5));
    await expect(yes(day(5))).rejects.toThrow("freight_advance_closed");
    const [track] = await getStore().list("production_tracks", {
      filter: { orderId: next.id },
    });
    // O ETD espera a Diretoria de compras (dono, 23/12/2026).
    expect(track.etd?.slice(0, 10)).toBe(day(16));
    expect(track.etdRequestStatus).toBe("pending");
    await (
      await import("@/lib/services/etd-change")
    ).decideEtdChange(admin, next.id, { approve: true, note: null });
    expect(
      (await getStore().get("production_tracks", track.id))?.etd?.slice(0, 10),
    ).toBe(day(10));
    expect(track.inspectionScheduledAt?.slice(0, 10)).toBe(day(5));
    // Espera a inspeção.
    expect((await closing.sweepFreightClosing({ now })).sent).toBe(0);

    // A inspeção aprovada põe o pedido na fila do Booking: fecha com 2.
    const [m] = await getStore().list("order_milestones", {
      filter: { orderId: next.id },
    });
    await getStore().update("order_milestones", m.id, { status: "done" });
    await getStore().create("order_milestones", {
      orderId: next.id,
      key: "booking",
      status: "active",
    } as never);
    await approve(next.id);
    expect((await closing.sweepFreightClosing({ now })).sent).toBe(1);
    const [b] = await bookings();
    expect(b).toMatchObject({
      status: "sent",
      autoReason: "advance",
      containers: 2,
      cargoReadyAt: day(10),
    });
    expect([...b.orderIds].sort()).toEqual([base.id, next.id].sort());
  });

  it("sem resposta em 2 dias, fecha com 1", async () => {
    await purchaseOrder("booking", "2026-12-30");
    await purchaseOrder("pre-production", "2027-01-10");
    expect((await closing.sweepFreightClosing({ now: NOW })).asked).toBe(1);
    const later = new Date(NOW.getTime() + 2 * 86_400_000 + 1000);
    expect(await closing.sweepFreightClosing({ now: later })).toMatchObject({
      expired: 1,
      sent: 1,
    });
    expect((await bookings())[0]).toMatchObject({
      containers: 1,
      autoReason: "single",
    });
  });
});

describe("a ficha em PDF", () => {
  const input: FreightSheetInput = {
    number: 12,
    mode: "sea",
    category: "Toys",
    reference: null,
    notes: null,
    sheet: {
      orderNumbers: [101, 102],
      supplierName: "Fábrica A",
      loadingAddress: "浙江省宁波市 Building 5",
      contactName: "Li Wei",
      contactEmail: "li@fabrica.test",
      contactPhone: "+86 1",
      incoterm: "FOB",
      namedPlace: "NINGBO",
      cargoReadyAt: "2026-12-30",
      containers: 2,
      containerCode: "40HC",
      commodity: "Ball",
      grossKg: 20_000,
      grossPerContainerKg: 10_000,
      totalCbm: 134.5,
      originPort: "NINGBO",
      destinationPort: "SANTOS",
      inspected: true,
      dangerousGoods: false,
    },
  };

  it("todos os campos do modelo, na ordem", () => {
    const rows = freightSheetRows(input);
    expect(rows.map(([label]) => label)).toEqual([
      "Purchase Order",
      "Supplier Name",
      "Loading Address",
      "Contact Person",
      "E-mail / Phone",
      "Incoterm / Named Place",
      "Cargo Ready Date",
      "Container Quantity",
      "Container Type",
      "Commodity",
      "Gross Weight (kg)",
      "Total CBM",
      "Port of Loading",
      "Port of Discharge",
      "Inspection Status",
      "Dangerous Goods",
      "Freight Reference",
      "Special Instructions",
    ]);
    const of = Object.fromEntries(rows);
    expect(of["Purchase Order"]).toBe("#101, #102");
    expect(of["Container Type"]).toBe("40'HC - Standard");
    expect(of["Inspection Status"]).toBe("Approved");
    // O PDF não escreve chinês: diz onde está o texto inteiro.
    expect(of["Loading Address"]).toContain("full text in the portal");
  });

  it("gera um PDF", () => {
    const bytes = renderFreightSheet(input);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
});
