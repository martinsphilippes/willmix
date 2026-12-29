import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): a Wellmix não
 * vincula mais a agência ao pedido. Toda agência vê os pedidos com arte por
 * fazer; quem inicia o trabalho trava o pedido e o prazo conta; nas últimas
 * 24 h pode pedir mais dias, que a Wellmix autoriza ou não; vencido o prazo,
 * o pedido volta ao bolsão e a agência fica 24 h sem pegá-lo de novo; quem
 * fecha a arte de todos os produtos fica vinculada; um pedido por login.
 *
 * Designer da Wellmix no bolsão (dono, 21/12/2026, D6b): o login da Wellmix
 * com a função Designer trava como uma agência, com as mesmas regras; a
 * trava é da "agência" Wellmix e o pedido ganha o designer, sem agência.
 */
withTempStore();

const rules = await import("@/lib/agency-lock");
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/agency-lock");
const { setSetting } = await import("@/lib/settings");
type User = import("@/lib/db").User;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let admin: User;
let agencyA: User;
let agencyA2: User;
let agencyB: User;
/** Designers da Wellmix (função Designer) e um operador sem ela. */
let designer: User;
let designer2: User;
let plainOperator: User;

/** Pedido aberto, sem agência, com a arte de `items` produtos por fazer. */
async function poolOrder(items = 2) {
  const store = getStore();
  const order = await store.create("orders", {
    number: await store.nextNumber("order_number"),
    requestId: "req-x",
    customerId: "cliente-joao",
    supplierId: "fornecedor-a",
    status: "PACKAGING",
    currentStageId: null,
    agencyId: null,
    brokerId: null,
    ocpId: null,
    flow: "supplier_request",
  } as never);
  for (let i = 1; i <= items; i++)
    await store.create("requirements", {
      orderId: order.id,
      stageId: null,
      key: `art__it${i}`,
      label: `Arte ${i}`,
      type: "document",
      required: true,
      role: "operator",
      status: "pending",
      value: null,
      documentId: null,
      submittedByUserId: null,
      submittedAt: null,
      note: null,
    } as never);
  return order;
}

const lockOf = async (orderId: string) =>
  (await getStore().list("agency_locks", { filter: { orderId } })).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt),
  );

/** Faz a trava ativa do pedido vencer daqui a `ms` (negativo: já venceu). */
async function dueIn(orderId: string, ms: number) {
  const lock = (await lockOf(orderId)).find((l) => l.status === "active")!;
  await getStore().update("agency_locks", lock.id, {
    dueAt: new Date(Date.now() + ms).toISOString(),
  });
  return lock.id;
}

beforeAll(async () => {
  const seeded = await seedDemo();
  const store = getStore();
  admin = seeded.users.find((u) => u.role === "admin")!;
  agencyA = seeded.users.find((u) => u.role === "agency")!;
  agencyA2 = await store.create("users", {
    ...agencyA,
    id: undefined,
    email: "segundo@design.com",
    name: "Segundo login da agência",
  } as never);
  const other = await store.create("parties", {
    type: "agency",
    name: "Outra Agência",
    active: true,
  } as never);
  agencyB = await store.create("users", {
    ...agencyA,
    id: undefined,
    email: "outra@agencia.com",
    name: "Outra agência",
    partyId: other.id,
  } as never);
  const wellmixLogin = (name: string, functions: string[]) =>
    store.create("users", {
      email: `${name}@wellmix.com`,
      name,
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
      functions,
    } as never);
  designer = await wellmixLogin("designer.pool", ["designer"]);
  designer2 = await wellmixLogin("designer.pool2", ["designer"]);
  plainOperator = await wellmixLogin("sem.funcao", []);
  await setSetting("agencyLockSlaDays", 5);
});

describe("regras do prazo", () => {
  const lock = (dueInMs: number, extra = {}) => ({
    status: "active" as const,
    dueAt: new Date(1_000_000_000_000 + dueInMs).toISOString(),
    extensionStatus: null,
    ...extra,
  });
  const now = 1_000_000_000_000;

  it("a postergação só pode ser pedida nas últimas 24 h do prazo", () => {
    expect(rules.canRequestExtension(lock(3 * DAY), now)).toBe(false);
    expect(rules.canRequestExtension(lock(DAY + HOUR), now)).toBe(false);
    expect(rules.canRequestExtension(lock(DAY - HOUR), now)).toBe(true);
    expect(rules.canRequestExtension(lock(HOUR), now)).toBe(true);
    // Vencido, ou com um pedido esperando a Wellmix: não.
    expect(rules.canRequestExtension(lock(-HOUR), now)).toBe(false);
    expect(
      rules.canRequestExtension(
        lock(HOUR, { extensionStatus: "pending" }),
        now,
      ),
    ).toBe(false);
  });

  it("a agência fica 24 h sem travar o pedido que venceu com ela", () => {
    const ended = new Date(now - HOUR).toISOString();
    const locks = [
      {
        orderId: "o1",
        agencyId: "a",
        status: "expired" as const,
        endedAt: ended,
      },
    ];
    expect(rules.relockBlockedUntil(locks, "a", "o1", now)).toBe(
      new Date(now + 23 * HOUR).toISOString(),
    );
    // Outra agência, outro pedido ou depois das 24 h: pode.
    expect(rules.relockBlockedUntil(locks, "b", "o1", now)).toBeNull();
    expect(rules.relockBlockedUntil(locks, "a", "o2", now)).toBeNull();
    expect(rules.relockBlockedUntil(locks, "a", "o1", now + DAY)).toBeNull();
  });

  it("o trabalho da agência é a arte e a arte final de cada produto", () => {
    const reqs = [
      { key: "art__i1", status: "done" as const },
      { key: "art_final__i1", status: "pending" as const },
      { key: "die_cut__i1", status: "pending" as const },
    ];
    expect(rules.agencyWorkOpen(reqs).map((r) => r.key)).toEqual([
      "art_final__i1",
    ]);
    expect(rules.agencyWorkDone(reqs)).toBe(false);
    expect(
      rules.agencyWorkDone(
        reqs.map((r) => ({ ...r, status: "done" as const })),
      ),
    ).toBe(true);
    // Arte esperando o die cut do fornecedor não está pronta para começar.
    expect(
      rules.agencyWorkReady([
        { key: "art__i2", status: "pending" as const },
        { key: "die_cut__i2", status: "pending" as const },
      ]),
    ).toEqual([]);
  });
});

describe("bolsão, trava e prazo", () => {
  it("o pedido nasce no bolsão; qualquer agência o vê e a que inicia fica com ele", async () => {
    const order = await poolOrder();
    for (const user of [agencyA, agencyB]) {
      const view = await svc.agencyPoolView(user);
      expect(view.pool.map((p) => p.orderId)).toContain(order.id);
    }
    const lock = await svc.startAgencyWork(agencyA, order.id);
    expect(lock.status).toBe("active");
    // Prazo das Configurações (5 dias), contado da trava.
    expect(Date.parse(lock.dueAt) - Date.parse(lock.lockedAt)).toBe(5 * DAY);
    const store = getStore();
    expect((await store.get("orders", order.id))!.agencyId).toBe(
      agencyA.partyId,
    );
    // Saiu do bolsão para todos; outra agência não o pega.
    expect(
      (await svc.agencyPoolView(agencyB)).pool.map((p) => p.orderId),
    ).not.toContain(order.id);
    await expect(svc.startAgencyWork(agencyB, order.id)).rejects.toThrow(
      "taken",
    );
    // A Wellmix sem a função Designer não inicia trabalho de agência (o
    // Designer da Wellmix inicia, D6b, abaixo).
    const other = await poolOrder();
    await expect(svc.startAgencyWork(admin, other.id)).rejects.toThrow(
      "forbidden",
    );
  });

  it("um pedido por login por vez; outro login da mesma agência pega outro", async () => {
    const second = await poolOrder();
    await expect(svc.startAgencyWork(agencyA, second.id)).rejects.toThrow(
      "user_busy",
    );
    expect((await svc.agencyPoolView(agencyA)).busy).toBe(true);
    await svc.startAgencyWork(agencyA2, second.id);
    expect((await getStore().get("orders", second.id))!.agencyId).toBe(
      agencyA.partyId,
    );
  });

  it("postergação: só nas últimas 24 h; a Wellmix autoriza e o prazo estende", async () => {
    const order = await poolOrder();
    await svc.startAgencyWork(agencyB, order.id);
    const [lock] = await lockOf(order.id);
    await expect(
      svc.requestAgencyExtension(agencyB, lock.id, 3, "aguardando material"),
    ).rejects.toThrow("extension_too_early");
    await dueIn(order.id, 10 * HOUR);
    // Só o login que travou pede.
    await expect(
      svc.requestAgencyExtension(agencyA, lock.id, 3, ""),
    ).rejects.toThrow("forbidden");
    await svc.requestAgencyExtension(
      agencyB,
      lock.id,
      3,
      "aguardando material",
    );
    await expect(
      svc.requestAgencyExtension(agencyB, lock.id, 2, ""),
    ).rejects.toThrow("extension_pending");
    expect((await svc.pendingAgencyExtensions()).map((r) => r.lock.id)).toEqual(
      [lock.id],
    );
    // A agência não decide o próprio pedido.
    await expect(
      svc.decideAgencyExtension(agencyB, lock.id, true),
    ).rejects.toThrow("forbidden");
    const before = (await lockOf(order.id))[0].dueAt;
    await svc.decideAgencyExtension(admin, lock.id, true);
    const after = (await lockOf(order.id))[0];
    expect(after.extensionStatus).toBe("approved");
    expect(Date.parse(after.dueAt) - Date.parse(before)).toBe(3 * DAY);
    expect(await svc.pendingAgencyExtensions()).toEqual([]);
  });

  it("postergação não autorizada: o prazo fica; vencido, o pedido volta ao bolsão e a agência espera 24 h", async () => {
    const store = getStore();
    const [lock] = (await store.list("agency_locks")).filter(
      (l) => l.userId === agencyB.id && l.status === "active",
    );
    await dueIn(lock.orderId, 2 * HOUR);
    await svc.requestAgencyExtension(agencyB, lock.id, 5, "");
    const due = (await store.get("agency_locks", lock.id))!.dueAt;
    await svc.decideAgencyExtension(admin, lock.id, false);
    const denied = (await store.get("agency_locks", lock.id))!;
    expect([denied.extensionStatus, denied.dueAt]).toEqual(["denied", due]);
    // O prazo termina sem a arte de todos os produtos.
    await dueIn(lock.orderId, -HOUR);
    expect((await svc.sweepAgencyLocks()).expired).toBe(1);
    expect((await store.get("agency_locks", lock.id))!.status).toBe("expired");
    expect((await store.get("orders", lock.orderId))!.agencyId).toBeNull();
    // De volta ao bolsão: a mesma agência fica 24 h sem poder travar; outra
    // agência livre pode. O login fica livre para outro pedido.
    const viewB = await svc.agencyPoolView(agencyB);
    expect(viewB.busy).toBe(false);
    expect(
      viewB.pool.find((p) => p.orderId === lock.orderId)!.blockedUntil,
    ).toBeTruthy();
    await expect(svc.startAgencyWork(agencyB, lock.orderId)).rejects.toThrow(
      "relock_blocked",
    );
    // Passadas as 24 h, a agência pode de novo.
    await store.update("agency_locks", lock.id, {
      endedAt: new Date(Date.now() - 25 * HOUR).toISOString(),
    });
    const again = await svc.startAgencyWork(agencyB, lock.orderId);
    expect(again.status).toBe("active");
  });

  it("quem fecha a arte de todos os produtos fica vinculada e o login fica livre", async () => {
    const store = getStore();
    const [lock] = (await store.list("agency_locks")).filter(
      (l) => l.userId === agencyA.id && l.status === "active",
    );
    const arts = await store.list("requirements", {
      filter: { orderId: lock.orderId },
    });
    // Um produto feito: ainda não fechou.
    await store.update("requirements", arts[0].id, { status: "done" });
    expect(await svc.sweepAgencyLocks()).toEqual({ done: 0, expired: 0 });
    for (const r of arts)
      await store.update("requirements", r.id, { status: "done" });
    // Mesmo com o prazo vencido na hora da passada, o feito vale mais.
    await dueIn(lock.orderId, -HOUR);
    expect((await svc.sweepAgencyLocks()).done).toBe(1);
    expect((await store.get("agency_locks", lock.id))!.status).toBe("done");
    expect((await store.get("orders", lock.orderId))!.agencyId).toBe(
      agencyA.partyId,
    );
    const view = await svc.agencyPoolView(agencyA);
    expect(view.busy).toBe(false);
    const next = await poolOrder(1);
    expect((await svc.startAgencyWork(agencyA, next.id)).status).toBe("active");
  });

  it("pedido sem arte pronta para começar não entra no bolsão", async () => {
    const store = getStore();
    const order = await poolOrder(1);
    const [art] = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    await store.create("requirements", {
      ...art,
      id: undefined,
      key: "die_cut__it1",
      role: "supplier",
    } as never);
    expect(
      (await svc.agencyPoolView(agencyB)).pool.map((p) => p.orderId),
    ).not.toContain(order.id);
    expect(await svc.agencyPoolCount()).toBeGreaterThanOrEqual(0);
  });
});

describe("Designer da Wellmix no bolsão (dono, 21/12/2026, D6b)", () => {
  const routing = () => import("@/lib/services/cert-art-routing");
  /** Login livre (sem pedido travado) da outra agência. */
  let agencyFree: User;
  beforeAll(async () => {
    agencyFree = await getStore().create("users", {
      ...agencyB,
      id: undefined,
      email: "livre@agencia.com",
      name: "Login livre da outra agência",
    } as never);
  });

  it("o designer vê o bolsão, trava como uma agência e o pedido ganha o designer, sem agência", async () => {
    const order = await poolOrder();
    const view = await svc.agencyPoolView(designer);
    expect([view.wellmix, view.worker, view.busy]).toEqual([true, true, false]);
    expect(view.pool.map((p) => p.orderId)).toContain(order.id);
    const lock = await svc.startAgencyWork(designer, order.id);
    expect(lock).toMatchObject({
      agencyId: rules.WELLMIX_AGENCY_ID,
      userId: designer.id,
      status: "active",
    });
    expect(Date.parse(lock.dueAt) - Date.parse(lock.lockedAt)).toBe(5 * DAY);
    const store = getStore();
    const locked = (await store.get("orders", order.id))!;
    expect([locked.agencyId, locked.designerUserId]).toEqual([
      null,
      designer.id,
    ]);
    // Quem faz a arte é ele: a pendência e o papel gravado da arte.
    const { artMakerRoute, loadRoutingContext, laneRoleFor, makesArt } =
      await routing();
    const ctx = await loadRoutingContext();
    expect(artMakerRoute(locked, ctx)).toMatchObject({
      via: "designer",
      userIds: [designer.id],
    });
    expect(laneRoleFor("art__it1", locked, ctx)).toBe("operator");
    expect(makesArt(designer, locked, ctx)).toBe(true);
    for (const user of [designer2, plainOperator, agencyA])
      expect(makesArt(user, locked, ctx)).toBe(false);
    // Saiu do bolsão: a agência não o vê nem o pega.
    expect(
      (await svc.agencyPoolView(agencyA)).pool.map((p) => p.orderId),
    ).not.toContain(order.id);
    await expect(svc.startAgencyWork(agencyFree, order.id)).rejects.toThrow(
      "taken",
    );
    // A Wellmix vê a trava do designer, com ele como dono.
    const row = (await svc.agencyPoolView(admin)).locks.find(
      (r) => r.lock.id === lock.id,
    )!;
    expect([row.wellmixLock, row.agencyName, row.mine]).toEqual([
      true,
      null,
      false,
    ]);
    expect(
      (await svc.agencyPoolView(designer)).locks.find(
        (r) => r.lock.id === lock.id,
      )!.mine,
    ).toBe(true);
  });

  it("sem trava, ninguém recebe a arte do pedido no bolsão", async () => {
    const order = await poolOrder(1);
    const { artMakerRoute, loadRoutingContext, notifyTargetOf, makesArt } =
      await routing();
    const ctx = await loadRoutingContext();
    const route = artMakerRoute(order, ctx);
    expect(route).toMatchObject({ via: "pool", missing: "pool" });
    expect(notifyTargetOf(route)).toEqual({ userIds: [] });
    for (const user of [designer, designer2, plainOperator, agencyA, agencyB])
      expect(makesArt(user, order, ctx)).toBe(false);
  });

  it("um pedido por login por vez também para o designer; outro designer pega outro", async () => {
    const second = await poolOrder();
    await expect(svc.startAgencyWork(designer, second.id)).rejects.toThrow(
      "user_busy",
    );
    expect((await svc.agencyPoolView(designer)).busy).toBe(true);
    await svc.startAgencyWork(designer2, second.id);
    expect((await getStore().get("orders", second.id))!.designerUserId).toBe(
      designer2.id,
    );
  });

  it("a Wellmix sem a função Designer não trava (nem o administrador)", async () => {
    const order = await poolOrder(1);
    for (const user of [admin, plainOperator]) {
      await expect(svc.startAgencyWork(user, order.id)).rejects.toThrow(
        "forbidden",
      );
      expect((await svc.agencyPoolView(user)).worker).toBe(false);
    }
  });

  it("postergação: o designer pede; outro da Wellmix decide, nunca ele", async () => {
    const store = getStore();
    const [lock] = (await store.list("agency_locks")).filter(
      (l) => l.userId === designer2.id && l.status === "active",
    );
    await dueIn(lock.orderId, 10 * HOUR);
    // Outro designer não pede pela trava que não é dele.
    await expect(
      svc.requestAgencyExtension(designer, lock.id, 2, ""),
    ).rejects.toThrow("forbidden");
    await svc.requestAgencyExtension(designer2, lock.id, 2, "esperando o selo");
    await expect(
      svc.decideAgencyExtension(designer2, lock.id, true),
    ).rejects.toThrow("own_extension");
    await svc.decideAgencyExtension(admin, lock.id, true);
    expect((await store.get("agency_locks", lock.id))!.extensionStatus).toBe(
      "approved",
    );
  });

  it("vencido o prazo, o pedido volta ao bolsão sem o designer; a Wellmix fica 24 h sem travá-lo e a agência pode", async () => {
    const store = getStore();
    const [lock] = (await store.list("agency_locks")).filter(
      (l) => l.userId === designer2.id && l.status === "active",
    );
    await dueIn(lock.orderId, -HOUR);
    expect((await svc.sweepAgencyLocks()).expired).toBeGreaterThanOrEqual(1);
    expect((await store.get("agency_locks", lock.id))!.status).toBe("expired");
    expect(
      (await store.get("orders", lock.orderId))!.designerUserId ?? null,
    ).toBeNull();
    // O bloqueio de 24 h vale para a Wellmix inteira (também para o outro
    // designer), como para todos os logins de uma agência.
    for (const user of [designer2, designer]) {
      const view = await svc.agencyPoolView(user);
      expect(
        view.pool.find((p) => p.orderId === lock.orderId)!.blockedUntil,
      ).toBeTruthy();
    }
    await expect(svc.startAgencyWork(designer2, lock.orderId)).rejects.toThrow(
      "relock_blocked",
    );
    const taken = await svc.startAgencyWork(agencyFree, lock.orderId);
    expect(taken.agencyId).toBe(agencyB.partyId);
  });

  it("quem fecha a arte de todos os produtos fica vinculado ao pedido", async () => {
    const store = getStore();
    const [lock] = (await store.list("agency_locks")).filter(
      (l) => l.userId === designer.id && l.status === "active",
    );
    for (const r of await store.list("requirements", {
      filter: { orderId: lock.orderId },
    }))
      await store.update("requirements", r.id, { status: "done" });
    expect((await svc.sweepAgencyLocks()).done).toBe(1);
    expect((await store.get("orders", lock.orderId))!.designerUserId).toBe(
      designer.id,
    );
    expect((await svc.agencyPoolView(designer)).busy).toBe(false);
  });
});

describe("Com quem está na arte (D6b)", () => {
  it("a arte do pedido travado pelo designer é do Designer Wellmix; no bolsão e com a agência, da agência", async () => {
    const { laneTurnRole } = await import("@/lib/purchase-lanes");
    const { partyOfRole, turnTone } = await import("@/lib/turn");
    expect(laneTurnRole({ key: "art__i1", role: "operator" })).toBe("designer");
    expect(laneTurnRole({ key: "art_final__i1", role: "operator" })).toBe(
      "designer",
    );
    expect(laneTurnRole({ key: "art__i1", role: "agency" })).toBe("agency");
    expect(partyOfRole("designer")).toBe("designer");
    expect(turnTone("designer")).toBe("brand");
  });
});
