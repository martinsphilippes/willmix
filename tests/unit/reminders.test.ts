import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  addSupplierChecklistItem,
  agencyTakesOrder,
  withTempStore,
} from "./setup";

// A carga dos pedidos está pausada no portal (dono, 15/12/2026); aqui se
// testa a carga em si.
process.env.SANKHYA_LOAD_ORDERS = "on";

/*
 * Lembrete de prazo (job diário): marco vencido (order_milestones, fase 5c)
 * com item obrigatório pendente avisa o responsável e marca o envio no
 * marco; no mesmo dia não repete. Pedidos e itens são lidos em lote
 * (docs/RESUMOS.md, etapa 3).
 *
 * Dono, 02/12/2026: o lembrete da Wellmix vai só para quem responde pelo
 * pedido (o analista dono e quem tem a função do item, a regra das
 * Pendências; sem dono, o administrador), um aviso por pessoa por dia com a
 * lista dos pedidos dela, e o passo do job que falha não derruba os outros.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const { runReminders, REMINDER_DIGEST_KEY } =
  await import("@/lib/services/reminders");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
const { flushMilestoneSync } = await import("@/lib/services/order-milestones");
type User = import("@/lib/db").User;

let admin: User;
let joao: User;
/** Comprador e Planner: faz os itens de compras do pedido. */
let buyer: User;
/** Vendas: não faz item nenhum do pedido. */
let seller: User;
let supplier: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  buyer = users.find((u) => u.email === "operador@wellmix.com")!;
  seller = users.find((u) => u.email === "vendas@wellmix.com")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
});

// Cada teste começa sem pedido aberto dos anteriores e sem ninguém com o
// resumo do dia recebido.
beforeEach(async () => {
  const store = getStore();
  for (const order of await store.list("orders"))
    if (order.status !== "CANCELLED")
      await store.update("orders", order.id, { status: "CANCELLED" });
  await writeSetting(REMINDER_DIGEST_KEY, null);
});

/** Avisos do portal (sino) de um login. */
async function inbox(user: User) {
  return getStore().list("notifications", {
    filter: { userId: user.id, channel: "inapp" },
  });
}

/** Quantos avisos novos o login recebeu durante `run`. */
async function received(users: User[], run: () => Promise<unknown>) {
  const before = await Promise.all(
    users.map(async (u) => (await inbox(u)).length),
  );
  await run();
  const after = await Promise.all(
    users.map(async (u) => (await inbox(u)).length),
  );
  return after.map((n, i) => n - before[i]);
}

async function overdueOrder(name: string) {
  const request = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: null,
    productName: name,
    description: "Lembrete",
    specification: null,
    quantity: 10,
    unit: "un",
    deadline: null,
    notes: null,
  });
  const created = await orderFromRequest(admin, request);
  // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência; aqui
  // a agência assume o pedido, como ao iniciar o trabalho no bolsão.
  const order = await agencyTakesOrder(created.id);
  const store = getStore();
  // Fase 5c: o prazo é o do marco gravado (order_milestones).
  await flushMilestoneSync();
  // O marco "Pedido novo" (a vez da Wellmix). Desde 05/12/2026 o pedido
  // clássico também nasce com o Material de arte (die cut e foto em alta de
  // cada produto, do fornecedor) em andamento, sem prazo vencido aqui.
  const [milestone] = await store.list("order_milestones", {
    filter: {
      orderId: order.id,
      key: "new-order",
      status: ["active", "blocked"],
    },
    limit: 1,
  });
  await store.update("order_milestones", milestone.id, {
    dueAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    reminderSentAt: null,
  });
  const reqs = await store.list("requirements", {
    filter: { orderId: order.id },
  });
  // O die cut e a foto em alta (do fornecedor) já na mão: o lembrete aqui é
  // só o do marco vencido.
  for (const x of reqs)
    if (/^(die_cut|hd_photo)__/.test(x.key))
      await store.update("requirements", x.id, { status: "done" });
  await flushMilestoneSync();
  return {
    order,
    milestone,
    // Fase 5d: os itens do marco em andamento já podem ser feitos (o marco
    // libera; fase 5g: sem etapas).
    pending: reqs.filter((x) => x.required && x.milestoneKey === milestone.key),
  };
}

describe("lembretes de prazo", () => {
  it("avisa o marco vencido com pendência obrigatória, uma vez por dia", async () => {
    const a = await overdueOrder("Lembrete A");
    const b = await overdueOrder("Lembrete B");
    const store = getStore();
    // B sem pendência obrigatória: não avisa.
    for (const req of b.pending)
      await store.update("requirements", req.id, { status: "done" });
    const before = (await store.list("notifications")).length;
    const first = await runReminders();
    const sentA = (await store.get("order_milestones", a.milestone.id))!
      .reminderSentAt;
    const sentB = (await store.get("order_milestones", b.milestone.id))!
      .reminderSentAt;
    expect(a.pending.length).toBeGreaterThan(0);
    expect(sentA).not.toBeNull();
    expect(first.sent).toBeGreaterThanOrEqual(1);
    expect((await store.list("notifications")).length).toBeGreaterThan(before);
    expect(sentB ?? null).toBeNull();
    // O texto nomeia o marco gravado (fase 5c), não a etapa.
    const { milestoneTitle } = await import("@/lib/milestones");
    const { translator } = await import("@/i18n");
    const subjects = (await store.list("notifications"))
      .filter((n) => n.link === `/app/orders/${a.order.id}`)
      .map((n) => n.subject);
    expect(subjects).toContain(
      `Atrasado: pedido #${a.order.number}, ${milestoneTitle(translator("pt"), a.milestone.key as never)}`,
    );
    // Fase 5g: o pedido novo não tem etapas; o prazo é só o do marco.
    expect(
      await store.list("stages", { filter: { orderId: a.order.id } }),
    ).toEqual([]);
    const again = await runReminders();
    expect(again.sent).toBe(0);
  });

  it("pedido cancelado com a linha do marco aberta não recebe lembrete", async () => {
    const c = await overdueOrder("Lembrete C");
    const store = getStore();
    await store.update("orders", c.order.id, { status: "CANCELLED" });
    await runReminders();
    expect(
      (await store.get("order_milestones", c.milestone.id))!.reminderSentAt ??
        null,
    ).toBeNull();
  });
});

describe("lembrete da Wellmix: só quem responde pelo pedido", () => {
  it("operador sem relação com o pedido não recebe; sem dono, o administrador", async () => {
    const a = await overdueOrder("Dono A");
    // A vez é da Wellmix (confirmar o pedido: compras).
    expect(a.pending[0].role).toBe("operator");
    const [toBuyer, toSeller, toAdmin, toSupplier] = await received(
      [buyer, seller, admin, supplier],
      () => runReminders(),
    );
    // Quem tem a função do item (a regra das Pendências) recebe.
    expect(toBuyer).toBe(1);
    // Vendas não faz o item e não é dono do pedido: nada.
    expect(toSeller).toBe(0);
    // Pedido sem analista dono: o administrador recebe.
    expect(toAdmin).toBe(1);
    // A vez não é do fornecedor.
    expect(toSupplier).toBe(0);
  });

  it("com analista dono, o administrador não recebe; o dono recebe mesmo sem a função", async () => {
    const a = await overdueOrder("Dono B");
    const b = await overdueOrder("Dono C");
    const store = getStore();
    await store.update("orders", a.order.id, { ownerUserId: buyer.id });
    await store.update("orders", b.order.id, { ownerUserId: seller.id });
    const [toBuyer, toSeller, toAdmin] = await received(
      [buyer, seller, admin],
      () => runReminders(),
    );
    expect(toAdmin).toBe(0);
    // O Comprador: dono de A e com a função dos itens de B (um aviso só).
    expect(toBuyer).toBe(1);
    // Vendas: só o pedido de que é dono (B), nunca o A.
    expect(toSeller).toBe(1);
    const [last] = (await inbox(seller)).slice(-1);
    expect(last.link).toBe(`/app/orders/${b.order.id}`);
    expect(last.subject).toContain(`#${b.order.number}`);
  });

  it("login suspenso ou fora da equipe não recebe", async () => {
    await overdueOrder("Dono D");
    const store = getStore();
    await store.update("users", buyer.id, { loginSuspended: true });
    try {
      const [toBuyer] = await received([buyer], () => runReminders());
      expect(toBuyer).toBe(0);
    } finally {
      await store.update("users", buyer.id, { loginSuspended: false });
    }
  });
});

describe("um aviso por pessoa por dia", () => {
  it("vários pedidos atrasados viram um resumo só, com a lista", async () => {
    const orders = [
      await overdueOrder("Resumo A"),
      await overdueOrder("Resumo B"),
      await overdueOrder("Resumo C"),
    ];
    const [toBuyer, toAdmin, toSeller] = await received(
      [buyer, admin, seller],
      () => runReminders(),
    );
    expect([toBuyer, toAdmin, toSeller]).toEqual([1, 1, 0]);
    const [digest] = (await inbox(buyer)).slice(-1);
    expect(digest.subject).toBe("Pedidos atrasados com você: 3");
    expect(digest.kind).toBe("alert");
    expect(digest.link).toBe("/app/tasks?due=overdue");
    const lines = digest.body.split("\n");
    expect(lines).toHaveLength(3);
    for (const o of orders)
      expect(digest.body).toContain(`#${o.order.number} · `);
    // Só o aviso do sino: as cópias simuladas de e-mail e WhatsApp pararam
    // (dono, 21/12/2026, D11); o e-mail de verdade sai só com a chave ligada.
    const all = await getStore().list("notifications", {
      filter: { userId: buyer.id, subject: digest.subject },
    });
    expect(all.map((n) => n.channel)).toEqual(["inapp"]);
  });

  it("no mesmo dia não chega outro, nem com pedido novo atrasado; no dia seguinte, sim", async () => {
    const now = new Date();
    await overdueOrder("Dia A");
    const [first] = await received([buyer], () => runReminders(now));
    expect(first).toBe(1);
    // O job roda de novo no mesmo dia, com mais um pedido atrasado.
    const late = await overdueOrder("Dia B");
    const [again] = await received([buyer], async () => {
      const second = await runReminders(now);
      expect(second.sent).toBe(0);
    });
    expect(again).toBe(0);
    // O marco que ficou de fora não é marcado: entra no aviso de amanhã.
    const store = getStore();
    expect(
      (await store.get("order_milestones", late.milestone.id))!
        .reminderSentAt ?? null,
    ).toBeNull();
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const [next] = await received([buyer], () => runReminders(tomorrow));
    expect(next).toBe(1);
    const [digest] = (await inbox(buyer)).slice(-1);
    expect(digest.subject).toBe("Pedidos atrasados com você: 2");
  });

  it("o fornecedor também recebe um aviso só, com os pedidos dele", async () => {
    const store = getStore();
    const a = await overdueOrder("Fornecedor A");
    const b = await overdueOrder("Fornecedor B");
    // A Wellmix já fez a parte dela: a vez é do fornecedor (um item do
    // checklist da família; a ficha de compra saiu em 21/12/2026).
    for (const o of [a, b]) {
      for (const req of o.pending)
        if (req.role === "operator")
          await store.update("requirements", req.id, { status: "done" });
      await addSupplierChecklistItem(o.order.id);
    }
    const [toSupplier, toBuyer, toAdmin] = await received(
      [supplier, buyer, admin],
      () => runReminders(),
    );
    expect([toSupplier, toBuyer, toAdmin]).toEqual([1, 0, 0]);
    const [digest] = (await inbox(supplier)).slice(-1);
    // No idioma do login (o fornecedor da demonstração usa chinês).
    const { translator } = await import("@/i18n");
    expect(digest.subject).toBe(
      translator("zh")("notif.remind.overdue", { n: 2 }),
    );
    expect(digest.body.split("\n")).toHaveLength(2);
  });

  it("pedido do histórico em espera não entra no resumo", async () => {
    const a = await overdueOrder("Espera A");
    await overdueOrder("Espera B");
    await getStore().update("orders", a.order.id, { held: true });
    const [toBuyer] = await received([buyer], () => runReminders());
    expect(toBuyer).toBe(1);
    const [only] = (await inbox(buyer)).slice(-1);
    expect(only.subject).not.toContain(`#${a.order.number}`);
    expect(only.body).not.toContain(`#${a.order.number} `);
  });
});

describe("pedidos que vieram do Sankhya (dono, 02/12/2026)", () => {
  /** Quantos pedidos entraram em algum aviso nesta rodada. */
  const ordersIn = (run: Awaited<ReturnType<typeof runReminders>>) =>
    "orders" in run ? run.orders : 0;

  /** Um pedido atrasado como a carga do Sankhya o cria (id `snk-…`). */
  async function sankhyaOrder(name: string, id: string) {
    const made = await overdueOrder(name);
    const store = getStore();
    await store.upsertMany!("orders", [{ ...made.order, id }]);
    await store.update("orders", made.order.id, { status: "CANCELLED" });
    await store.update("order_milestones", made.milestone.id, { orderId: id });
    for (const req of await store.list("requirements", {
      filter: { orderId: made.order.id },
    }))
      await store.update("requirements", req.id, { orderId: id });
    return { ...made, id };
  }

  it("por padrão não geram lembrete; os do portal seguem gerando", async () => {
    const fromErp = await sankhyaOrder("Veio do Sankhya", "snk-t900001");
    const portal = await overdueOrder("Nasceu no portal");
    const first = await runReminders();
    const store = getStore();
    // Só o pedido do portal entrou no aviso.
    expect(ordersIn(first)).toBe(1);
    const [toBuyer] = (await inbox(buyer)).slice(-1);
    expect(toBuyer.subject).toContain(`#${portal.order.number}`);
    expect(
      (await store.get("order_milestones", fromErp.milestone.id))!
        .reminderSentAt ?? null,
    ).toBeNull();
    expect(
      (await store.get("order_milestones", portal.milestone.id))!
        .reminderSentAt,
    ).toBeTruthy();
  });

  it("com a opção das Configurações ligada, entram no lembrete como os outros", async () => {
    const { setSetting } = await import("@/lib/settings");
    const fromErp = await sankhyaOrder("Veio do Sankhya 2", "snk-t900002");
    expect(ordersIn(await runReminders())).toBe(0);
    await setSetting("sankhyaOrderReminders", true);
    try {
      const run = await runReminders();
      expect(ordersIn(run)).toBe(1);
      expect(
        (await getStore().get("order_milestones", fromErp.milestone.id))!
          .reminderSentAt,
      ).toBeTruthy();
    } finally {
      await setSetting("sankhyaOrderReminders", false);
    }
  });
});

describe("job de lembretes: cada passo isolado", () => {
  it("o passo que falha volta no JSON e não derruba os outros", async () => {
    const { runRemindersJob, REMINDER_JOB_STEPS } =
      await import("@/lib/services/reminders-job");
    await overdueOrder("Job A");
    const buyerBefore = (await inbox(buyer)).length;
    // O primeiro passo quebra (antes, derrubava todos os seguintes).
    const steps = REMINDER_JOB_STEPS.map((step) =>
      step.name === "laneRoles"
        ? {
            ...step,
            run: async () => {
              throw new Error("banco fora do ar");
            },
          }
        : step,
    );
    const out = (await runRemindersJob(steps)) as Record<string, unknown>;
    expect(out.ok).toBe(false);
    expect(out.failed).toEqual([
      { step: "laneRoles", error: "banco fora do ar" },
    ]);
    expect(out.laneRoles).toBeNull();
    // Os lembretes e os passos do fim da fila rodaram.
    expect(out.sent).toBeGreaterThanOrEqual(2);
    expect((await inbox(buyer)).length).toBeGreaterThan(buyerBefore);
    for (const name of [
      "payablesDue",
      "toConfirm",
      "sankhya",
      "portalTracks",
      "purchaseRounds",
      "chargesSynced",
      "purchaseQuotes",
    ])
      expect(out[name], name).not.toBeNull();
    expect(Object.keys(out.ms as object)).toEqual(
      REMINDER_JOB_STEPS.map((s) => s.name),
    );
  });

  it("os lembretes falhando, o resto roda; sem falha, ok", async () => {
    const { runRemindersJob, REMINDER_JOB_STEPS } =
      await import("@/lib/services/reminders-job");
    const broken = REMINDER_JOB_STEPS.map((step) =>
      ["reminders", "payablesDue", "toConfirm"].includes(step.name)
        ? {
            ...step,
            run: () => Promise.reject(new Error(`falhou ${step.name}`)),
          }
        : step,
    );
    const out = (await runRemindersJob(broken)) as Record<string, unknown>;
    expect((out.failed as { step: string }[]).map((f) => f.step)).toEqual([
      "reminders",
      "payablesDue",
      "toConfirm",
    ]);
    expect(out.sankhya).not.toBeNull();
    expect(out.purchaseQuotes).not.toBeNull();
    const clean = (await runRemindersJob()) as Record<string, unknown>;
    expect(clean.ok).toBe(true);
    expect(clean.failed).toEqual([]);
  });
});

describe("regra de quem recebe na Wellmix (a porta das Pendências)", () => {
  it("item que nenhum operador faz vai ao administrador, mesmo com dono; embarque, à logística", async () => {
    const { wellmixReminderRecipients } =
      await import("@/lib/reminder-recipients");
    const team = [admin, buyer, seller];
    const ids = (users: { id: string }[]) => users.map((u) => u.id).sort();
    // Sinal ao fornecedor: só o administrador faz (financeiro).
    const downPayment = wellmixReminderRecipients(
      {
        ownerUserId: seller.id,
        stageKey: "PREPARATION",
        items: [{ key: "down_payment", role: "operator", label: "Sinal" }],
        link: "/app/orders/x",
      },
      team,
    );
    expect(ids(downPayment)).toEqual(ids([admin, seller]));
    // Embarque: quem abre a tela Frete (Comprador e Planner), não Vendas.
    const shipment = wellmixReminderRecipients(
      {
        ownerUserId: buyer.id,
        stageKey: "SHIPPING",
        items: [{ key: "shipped", role: "operator", label: "Embarcado" }],
        link: "/app/orders/x",
      },
      team,
    );
    expect(ids(shipment)).toEqual(ids([buyer]));
    // Tarefa com dono por login: só o login dela (e o dono do pedido).
    const routed = wellmixReminderRecipients(
      {
        ownerUserId: buyer.id,
        stageKey: "PREPARATION",
        items: [{ key: "art:item-1", role: "operator", label: "Arte" }],
        link: "/app/orders/x",
      },
      team,
      (user) => user.id === seller.id,
    );
    expect(ids(routed)).toEqual(ids([buyer, seller]));
  });
});
