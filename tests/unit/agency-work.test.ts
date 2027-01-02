import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Os trabalhos da agência no passo Artwork (dono, 23/12/2026;
 * docs/AGENCY_POOL.md): uma tabela com o que está com ela e o bolsão, com a
 * origem, e as fotos do produto só para quem está com o trabalho.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const locks = await import("@/lib/services/agency-lock");
const photos = await import("@/lib/services/commercial-photo-request");
const documents = await import("@/lib/services/documents");
const { agencyWork, agencyWorkCount } =
  await import("@/lib/services/agency-work");
const { opensWorkFile, workFileHref } =
  await import("@/lib/services/product-work-material");
const { flowCasesFor } = await import("@/lib/services/flow");
const { casesInStep, findStep } = await import("@/lib/flow");
const { menuBadgesFor, menuLinksFor } =
  await import("@/lib/services/menu-badges");
const { translator } = await import("@/i18n");
type User = import("@/lib/db").User;

let admin: User;
let agency: User;
let other: User;
/** Outro login da mesma agência: um trabalho por login por vez. */
let mate: User;
let orderId: string;
let photoId: string;

/** Uma leitura nova a cada vez: o usuário é a chave da leitura guardada. */
const load = async (user: User) => {
  const u = { ...user };
  const cases = casesInStep(findStep("order", "art")!, await flowCasesFor(u));
  return { work: await agencyWork(u, cases), cases };
};
const tokenOf = (href: string) =>
  new URL(href, "https://x.y").searchParams.get("work");

beforeAll(async () => {
  const seeded = await seedDemo();
  const store = getStore();
  admin = seeded.users.find((u) => u.role === "admin")!;
  agency = seeded.users.find((u) => u.role === "agency")!;
  const party = await store.create("parties", {
    type: "agency",
    name: "Outra Agência",
    active: true,
  } as never);
  other = await store.create("users", {
    ...agency,
    id: undefined,
    email: "outra@agencia.com",
    partyId: party.id,
  } as never);
  mate = await store.create("users", {
    ...agency,
    id: undefined,
    email: "colega@design.com",
  } as never);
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
  orderId = order.id;
  for (const [i, status] of ["pending", "done"].entries())
    await store.create("requirements", {
      orderId,
      stageId: null,
      key: `art__it${i}`,
      label: `Arte ${i}`,
      type: "document",
      required: true,
      role: "operator",
      status,
    } as never);
  photoId = (
    await photos.requestCommercialPhoto(
      admin,
      "prod-jarra",
      "Trocar o fundo por branco liso",
    )
  ).id;
});

describe("trabalhos da agência no passo Artwork", () => {
  it("no bolsão: o pedido e a atualização de produto, com a origem; o pedido não abre", async () => {
    const { work } = await load(agency);
    expect(work.rows.find((r) => r.id === orderId)).toMatchObject({
      origin: "order",
      state: "pool",
      href: null,
      canStart: true,
      art: { done: 1, total: 2 },
    });
    expect(work.rows.find((r) => r.id === photoId)).toMatchObject({
      origin: "product",
      state: "pool",
      brief: "Trocar o fundo por branco liso",
      canStart: true,
      photo: { done: 0, total: 1 },
    });
  });

  it("iniciado: fica com ela, abre a tela do trabalho e some para a outra", async () => {
    await locks.startAgencyWork(agency, orderId);
    await photos.startPhotoRequest(mate, photoId);
    const { work } = await load(agency);
    const order = work.rows.find((r) => r.id === orderId)!;
    expect(order).toMatchObject({
      state: "mine",
      href: `/app/flow/order/art/${orderId}`,
      actionable: true,
    });
    expect(order.dueAt).toBeTruthy();
    expect(work.rows.find((r) => r.id === photoId)!.state).toBe("other");
    expect(
      (await load(mate)).work.rows.find((r) => r.id === photoId)!.state,
    ).toBe("mine");
    const ids = (await load(other)).work.rows.map((r) => r.id);
    expect(ids).not.toContain(orderId);
    expect(ids).not.toContain(photoId);
    // A Wellmix vê com quem está, sem o trabalho ser dela.
    expect(
      (await load(admin)).work.rows.find((r) => r.id === orderId),
    ).toMatchObject({ state: "other", actionable: false });
  });

  it("uma linha por pedido, para a agência e para o administrador, e o balão do menu é o número da aba (dono, 31/12/2026)", async () => {
    for (const user of [agency, admin]) {
      const { work, cases } = await load(user);
      const keys = work.rows.map((r) => r.key);
      expect(new Set(keys).size).toBe(keys.length);
      // Nenhuma pendência do passo fica sem linha.
      for (const c of cases)
        if (c.orderId) expect(keys).toContain(`order-${c.orderId}`);
      const viewer = { ...user };
      const badges = await menuBadgesFor(
        viewer,
        translator("pt"),
        await menuLinksFor(viewer),
      );
      expect(badges["/app/flow/order/art"]?.badge ?? 0).toBe(
        agencyWorkCount(work),
      );
    }
  });

  it("o que espera a Wellmix entra na linha do pedido, não numa segunda tabela", async () => {
    const base = {
      kind: "requirement",
      title: "Pedido",
      detail: "",
      link: `/app/orders/${orderId}`,
      dueAt: null,
      overdue: false,
      group: "PACKAGING",
      due: "none",
      daysLeft: null,
    };
    const cases = [
      // A arte é de quem está com o trabalho; validar, de quem vê.
      {
        ...base,
        orderId,
        items: [
          { key: "art__it0", label: "Arte 0" },
          { key: "art_review__it1", label: "Validar a arte 1" },
        ],
      },
      // Um pedido só com pendência, fora do bolsão: ganha a própria linha.
      {
        ...base,
        orderId: "pedido-que-nao-se-acha",
        items: [{ key: "art_review__it9", label: "Validar a arte 9" }],
      },
    ] as never;
    const { rows } = await agencyWork({ ...admin }, cases);
    const own = rows.filter((r) => r.id === orderId);
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ state: "other", actionable: true });
    expect(own[0].pending[0].items).toEqual([
      { key: "art_review__it1", label: "Validar a arte 1" },
    ]);
    expect(rows.filter((r) => r.key.startsWith("case-"))).toHaveLength(1);
  });
});

describe("fotos do produto no trabalho", () => {
  it("abrem só para quem está com o trabalho, só o arquivo assinado", async () => {
    const doc = await documents.uploadDocument(
      admin,
      new File([new Uint8Array([1, 2, 3])], "balanca.jpg", {
        type: "image/jpeg",
      }),
      { productId: "prod-jarra", type: "photo", visibility: "internal" },
    );
    for (const work of [
      { kind: "order", id: orderId, user: agency },
      { kind: "photo", id: photoId, user: mate },
    ] as const) {
      const token = tokenOf(workFileHref(work, doc.id));
      expect(await opensWorkFile(work.user, doc.id, token)).toBe(true);
      expect(await opensWorkFile(other, doc.id, token)).toBe(false);
      expect(await opensWorkFile(agency, "outro-arquivo", token)).toBe(false);
      expect(await opensWorkFile(agency, doc.id, `${token}x`)).toBe(false);
    }
    expect(await opensWorkFile(agency, doc.id, null)).toBe(false);
  });

  it("o Manual de identidade visual do layout do produto abre pelo trabalho (dono, 30/12/2026)", async () => {
    const manuals = await import("@/lib/services/layout-manual");
    const product = { id: "prod-jarra" };
    const work = { kind: "order", id: orderId } as const;
    const store = getStore();
    const [base] = await store.list("supplier_requests", { limit: 1 });
    await store.create("supplier_requests", {
      ...base,
      id: undefined,
      number: 99001,
      productId: product.id,
      registration: {
        values: { packageLayout: "3", "packageLayout:name": "CAIXA AZUL" },
        savedAt: "2026-12-30T10:00:00.000Z",
      },
    } as never);
    const layout = await store.create("packaging_layouts", {
      name: "CAIXA AZUL",
      link: null,
      sankhyaCode: "3",
    } as never);
    // Layout ainda sem o manual: a agência vê qual é o layout.
    expect(await manuals.productManual(product, work)).toEqual({
      layout: "CAIXA AZUL",
      href: null,
    });
    const { uploadDocument } = await import("@/lib/services/documents");
    const manual = await uploadDocument(
      admin,
      new File(["%PDF-1.4 manual"], "manual.pdf", { type: "application/pdf" }),
      { type: "art", visibility: "internal" },
    );
    await store.update("packaging_layouts", layout.id, {
      link: `https://portal.test/api/files/${manual.id}`,
    });
    const seen = await manuals.productManual(product, work);
    expect(seen?.layout).toBe("CAIXA AZUL");
    const token = tokenOf(seen!.href!);
    expect(await opensWorkFile(agency, manual.id, token)).toBe(true);
    expect(await opensWorkFile(other, manual.id, token)).toBe(false);
  });

  it("vencido o prazo, param de abrir", async () => {
    const order = tokenOf(workFileHref({ kind: "order", id: orderId }, "d"));
    const photo = tokenOf(workFileHref({ kind: "photo", id: photoId }, "d"));
    const [lock] = await getStore().list("agency_locks", {
      filter: { orderId },
    });
    await getStore().update("agency_locks", lock.id, {
      dueAt: new Date(Date.now() - 1000).toISOString(),
    });
    await locks.sweepAgencyLocks();
    await photos.sweepPhotoRequests(new Date(Date.now() + 90 * 86_400_000));
    expect(await opensWorkFile(agency, "d", order)).toBe(false);
    expect(await opensWorkFile(mate, "d", photo)).toBe(false);
  });
});

describe("a foto comercial segura o login (dono, 23/12/2026)", () => {
  const artOrder = async () => {
    const store = getStore();
    const order = await store.create("orders", {
      number: await store.nextNumber("order_number"),
      requestId: "req-x",
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "PACKAGING",
      agencyId: null,
      flow: "supplier_request",
    } as never);
    const item = await store.create("order_items", {
      orderId: order.id,
      productId: "prod-panela",
      name: "Panela",
      quantity: 10,
    } as never);
    const req = await store.create("requirements", {
      orderId: order.id,
      stageId: null,
      key: `art__${item.id}`,
      label: "Arte",
      type: "document",
      required: true,
      role: "operator",
      status: "pending",
    } as never);
    return { order, item, req };
  };

  it("com a arte pronta e sem a foto, o trabalho segue com ela no mesmo prazo e ela não inicia outro", async () => {
    const store = getStore();
    const first = await artOrder();
    const second = await artOrder();
    await locks.startAgencyWork(agency, first.order.id);
    await store.update("requirements", first.req.id, { status: "done" });
    expect(await locks.sweepAgencyLocks()).toEqual({ done: 0, expired: 0 });
    await expect(
      locks.startAgencyWork(agency, second.order.id),
    ).rejects.toThrow("user_busy");
    await expect(photos.startPhotoRequest(agency, photoId)).rejects.toThrow(
      "user_busy",
    );
    const [lock] = await store.list("agency_locks", {
      filter: { orderId: first.order.id },
    });
    const { work } = await load(agency);
    expect(work.view.busy).toBe(true);
    expect(work.rows.find((r) => r.id === first.order.id)).toMatchObject({
      state: "mine",
      photo: { done: 0, total: 1 },
      dueAt: lock.dueAt,
      actionable: true,
    });
    expect(work.rows.find((r) => r.id === second.order.id)!.canStart).toBe(
      false,
    );
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const task = (await pendingTasksFor({ ...agency })).find(
      (t) => t.kind === "order_photo",
    );
    expect(task).toMatchObject({
      link: `/app/flow/order/art/${first.order.id}?item=${first.item.id}`,
      dueAt: lock.dueAt,
    });
    // A Wellmix vê com quem está.
    expect(
      (await load(admin)).work.rows.find((r) => r.id === first.order.id),
    ).toMatchObject({ state: "other", actionable: false });

    // Enviada a foto, o trabalho fecha: ela fica vinculada e livre.
    await store.update("order_items", first.item.id, {
      commercialPhotoIds: ["foto"],
    });
    expect((await locks.sweepAgencyLocks()).done).toBe(1);
    expect((await store.get("orders", first.order.id))!.agencyId).toBe(
      agency.partyId,
    );
    await locks.startAgencyWork(agency, second.order.id);
    // E o pedido em andamento também segura a foto sem pedido.
    await expect(photos.startPhotoRequest(agency, photoId)).rejects.toThrow(
      "user_busy",
    );
  });

  it("vencido o prazo só sem a foto, o pedido volta ao bolsão e outra agência entrega a foto", async () => {
    const store = getStore();
    const { order, item, req } = await artOrder();
    // Arte feita fora do bolsão: a falta da foto não o põe na fila.
    await store.update("requirements", req.id, { status: "done" });
    const inPool = async (user: User) =>
      (await locks.agencyPoolView(user)).pool.find(
        (p) => p.orderId === order.id,
      );
    expect(await inPool(other)).toBeUndefined();
    await store.update("requirements", req.id, { status: "pending" });
    const lock = await locks.startAgencyWork(mate, order.id);
    await store.update("requirements", req.id, { status: "done" });
    await store.update("agency_locks", lock.id, {
      dueAt: new Date(Date.now() - 1000).toISOString(),
    });
    expect((await locks.sweepAgencyLocks()).expired).toBe(1);
    expect((await store.get("orders", order.id))!.agencyId).toBeNull();
    expect(await inPool(other)).toMatchObject({ products: 1, ready: 1 });
    await locks.startAgencyWork(other, order.id);
    await store.update("order_items", item.id, {
      commercialPhotoIds: ["foto"],
    });
    expect((await locks.sweepAgencyLocks()).done).toBe(1);
  });

  it("a foto sem pedido segura o login diante de um pedido; enviada, solta", async () => {
    const { order } = await artOrder();
    await photos.startPhotoRequest(other, photoId);
    await expect(locks.startAgencyWork(other, order.id)).rejects.toThrow(
      "photo_request_pending",
    );
    await getStore().update("commercial_photo_requests", photoId, {
      status: "submitted",
    });
    await locks.startAgencyWork(other, order.id);
  });
});

describe("o certificado vem antes do Artwork (dono, 02/01/2027)", () => {
  it("vinculado à agência e sem o certificado, o pedido não está nas Pendências dela; com ele, entra", async () => {
    const store = getStore();
    const order = await store.create("orders", {
      number: await store.nextNumber("order_number"),
      requestId: "req-cert",
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "PACKAGING",
      currentStageId: null,
      agencyId: agency.partyId,
      brokerId: null,
      ocpId: null,
      flow: "supplier_request",
    } as never);
    const item = (key: string, role: string, status: string) =>
      store.create("requirements", {
        orderId: order.id,
        stageId: null,
        key,
        label: key,
        type: "document",
        required: true,
        role,
        status,
      } as never);
    for (const base of ["die_cut", "hd_photo", "lead_time_confirmed"])
      await item(`${base}__c1`, "supplier", "done");
    const certificate = await item("certificate__c1", "ocp", "pending");
    await item("art__c1", "agency", "pending");
    const rowOf = async (user: User) =>
      (await load(user)).work.rows.find((r) => r.id === order.id);
    expect(await rowOf(agency)).toBeUndefined();
    expect(await rowOf(admin)).toBeUndefined();
    await store.update("requirements", certificate.id, { status: "done" });
    expect(await rowOf(agency)).toMatchObject({
      state: "mine",
      actionable: true,
      art: { done: 0, total: 1 },
    });
  });
});
