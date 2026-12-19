import { beforeAll, describe, expect, it } from "vitest";
import { submitAny } from "./helpers/submit";
import { groupItems, groupOf } from "./helpers/groups";
import {
  agencyTakesOrder,
  completeOrderDocument,
  withTempStore,
} from "./setup";

/*
 * Arte e embalagem, um processo só (dono, 05/12/2026; docs/ARTWORK.md): em
 * todo pedido, a arte é por produto. O fornecedor manda o die cut (e a foto
 * em alta), a agência do pedido (ou a Wellmix, sem agência) faz a arte de
 * cada produto depois do die cut dele e a Wellmix aprova. Não há aprovação
 * da arte pelo fornecedor nem do material de arte pelo Comprador. Designar
 * ou trocar a agência passa a arte ainda não enviada para quem faz agora.
 */
withTempStore();

const { getStore, DOCUMENT_EXTRA_DEFAULTS } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const { submitRequirement } = await import("@/lib/workflow/engine");
const { reassignOrderArt } = await import("@/lib/services/packaging");
const { pendingTasksFor } = await import("@/lib/services/tasks");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let joao: User;
let supplierA: User;
let agency: User;

/** Pedido na Embalagem (fornecedor A). */
async function inPackaging(): Promise<Order> {
  const store = getStore();
  const request = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: "prod-jarra",
    productName: "Jarra",
    description: "Teste arte",
    specification: null,
    quantity: 100,
    unit: "un",
    deadline: null,
    notes: null,
  });
  const order = await orderFromRequest(admin, request, {
    downPaymentAmount: 300,
  });
  // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência; aqui
  // a agência assume o pedido, como ao iniciar o trabalho no bolsão.
  await agencyTakesOrder(order.id);
  for (const key of ["ORDER_CREATED", "PREPARATION"]) {
    for (const req of (await groupItems(order.id, key)).filter(
      (r) => r.status === "pending",
    ))
      if ((await groupOf(order.id, key)).status === "active")
        await submitAny(admin, req);
  }
  const fresh = (await store.get("orders", order.id))!;
  expect(fresh.status).toBe("PACKAGING");
  return fresh;
}

async function packagingReqs(orderId: string) {
  const all = await getStore().list("requirements", { filter: { orderId } });
  const live = all.filter((x) => x.required !== false);
  return {
    all,
    dieCut: live.find((x) => x.key.startsWith("die_cut__"))!,
    hd: live.find((x) => x.key.startsWith("hd_photo__"))!,
    art: live.find((x) => x.key.startsWith("art__"))!,
    review: live.find((x) => x.key.startsWith("art_review__")),
  };
}

async function uploadArt(user: User, orderId: string, requirementId: string) {
  const doc = await getStore().create("documents", {
    ...DOCUMENT_EXTRA_DEFAULTS,
    orderId,
    requestId: null,
    requirementId,
    type: "art",
    name: "arte.pdf",
    mime: "application/pdf",
    size: 10,
    storageKey: "x",
    version: 1,
    previousDocumentId: null,
    uploadedByUserId: user.id,
    visibility: "supplier",
  });
  await submitRequirement(user, requirementId, { documentId: doc.id });
}

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  agency = users.find((u) => u.email === "agencia@design.com")!;
});

describe("arte e embalagem", () => {
  it("pedido clássico: arte por produto, sem a arte do pedido inteiro nem a aprovação do fornecedor", async () => {
    const order = await inPackaging();
    const { all, dieCut, hd, art, review } = await packagingReqs(order.id);
    const keys = all.map((x) => x.key);
    expect(keys).not.toContain("art");
    expect(keys).not.toContain("art_approval");
    expect(keys).not.toContain("approval_art_material");
    expect(dieCut.role).toBe("supplier");
    expect(hd.role).toBe("supplier");
    expect(art.role).toBe("agency");
    // Sem a validação da Wellmix (dono, 17/12/2026).
    expect(review).toBeUndefined();
    // O die cut e a foto em alta foram enviados na Preparação.
    expect(dieCut.status).toBe("done");
  });

  it("a arte só começa com o die cut e a foto em alta do produto (dono, 17/12/2026)", async () => {
    const store = getStore();
    const request = await r.createRequest(joao, {
      customerId: "cliente-joao",
      productId: "prod-jarra",
      productName: "Jarra",
      description: "Teste die cut",
      specification: null,
      quantity: 100,
      unit: "un",
      deadline: null,
      notes: null,
    });
    const order = await orderFromRequest(admin, request, {
      downPaymentAmount: 300,
    });
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência; a
    // agência assume o pedido antes de fazer a arte.
    await agencyTakesOrder(order.id);
    const { dieCut, hd, art } = await packagingReqs(order.id);
    expect(hd.status).toBe("pending");
    await expect(uploadArt(agency, order.id, art.id)).rejects.toThrow();
    await submitAny(supplierA, dieCut);
    expect((await store.get("requirements", hd.id))!.status).toBe("pending");
    // Só o die cut: a arte ainda espera a foto em alta.
    await expect(uploadArt(agency, order.id, art.id)).rejects.toThrow();
    await submitAny(supplierA, hd);
    await uploadArt(agency, order.id, art.id);
    expect((await store.get("requirements", art.id))!.status).toBe("done");
  });

  it("a agência envia a arte, sem a validação da Wellmix (dono, 17/12/2026)", async () => {
    const store = getStore();
    const order = await inPackaging();
    const { art, review } = await packagingReqs(order.id);
    expect(review).toBeUndefined();

    const agencyTasks = await pendingTasksFor(agency);
    expect(
      agencyTasks.some(
        (x) => x.kind === "requirement" && x.orderNumber === order.number,
      ),
    ).toBe(true);

    await uploadArt(agency, order.id, art.id);
    expect((await store.get("requirements", art.id))!.status).toBe("done");
    // A etapa só conclui com o documento do pedido assinado.
    expect((await store.get("orders", order.id))!.status).toBe("PACKAGING");
    await completeOrderDocument(admin, order.id);
    expect((await store.get("orders", order.id))!.status).toBe("INSPECTION");
  });

  it("sem agência no pedido, a Wellmix faz a arte; designar a agência depois passa a arte para ela", async () => {
    const store = getStore();
    const order = await inPackaging();
    await store.update("orders", order.id, { agencyId: null });
    const { art } = await packagingReqs(order.id);
    expect(await reassignOrderArt(order.id)).toBe(true);
    expect((await store.get("requirements", art.id))!.role).toBe("operator");
    // Idempotente.
    expect(await reassignOrderArt(order.id)).toBe(false);

    // Bolsão das agências (dono, 18/12/2026): a agência assume o pedido
    // depois (inicia o trabalho no bolsão) e a arte passa para ela.
    expect((await agencyTakesOrder(order.id)).agencyId).toBe("agencia");
    expect(await reassignOrderArt(order.id)).toBe(false);
    expect((await store.get("requirements", art.id))!.role).toBe("agency");
  });

  it("designar a agência com a arte liberada avisa a agência", async () => {
    const store = getStore();
    const order = await inPackaging();
    await store.update("orders", order.id, { agencyId: null });
    await reassignOrderArt(order.id); // arte vai para a Wellmix
    await store.update("orders", order.id, { agencyId: "agencia" });
    const before = (
      await store.list("notifications", {
        filter: { userId: agency.id, channel: "inapp" },
      })
    ).length;
    expect(await reassignOrderArt(order.id)).toBe(true);
    const after = await store.list("notifications", {
      filter: { userId: agency.id, channel: "inapp" },
    });
    expect(after.length).toBe(before + 1);
  });

  it("pedido antigo mostra 'aprovação pela agência' no histórico; o novo, 'pelo fornecedor'", async () => {
    const { requirementLabel } = await import("@/i18n");
    const { dictionaries } = await import("@/i18n/dictionaries");
    const dict = dictionaries.pt as Record<string, string>;
    const t = ((k: string) => dict[k] ?? k) as never;
    expect(
      requirementLabel(t, { key: "art_approval", label: "x", role: "agency" }),
    ).toBe("Aprovação da arte pela agência");
    expect(
      requirementLabel(t, {
        key: "art_approval",
        label: "x",
        role: "supplier",
      }),
    ).toBe("Aprovação da arte pelo fornecedor");
  });
});

describe("adoção dos pedidos com a arte antiga", () => {
  it("pedido com a arte do pedido inteiro pendente ganha a arte por produto e aposenta as aprovações antigas", async () => {
    const store = getStore();
    const order = await inPackaging();
    // Monta o pedido como os do Sankhya estão: arte do pedido inteiro,
    // aprovação do fornecedor e a do material pelo Comprador, sem raias.
    for (const x of (await packagingReqs(order.id)).all)
      if (/^(die_cut|hd_photo|art|art_review)__/.test(x.key))
        await store.remove("requirements", x.id);
    const base = {
      orderId: order.id,
      stageId: null,
      required: true,
      status: "pending" as const,
      value: null,
      documentId: null,
      submittedByUserId: null,
      submittedAt: null,
      note: null,
      step: "order/art",
      milestoneKey: "art",
    };
    for (const [key, type, role] of [
      ["art", "file", "agency"],
      ["art_approval", "approval", "supplier"],
      ["approval_art_material", "approval", "operator"],
    ] as const)
      await store.create("requirements", {
        ...base,
        key,
        label: key,
        type,
        role,
      } as never);
    const { adoptAllArtLanes } = await import("@/lib/services/art-lanes");
    expect(await adoptAllArtLanes()).toBeGreaterThanOrEqual(1);
    const after = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    for (const key of ["art", "art_approval", "approval_art_material"]) {
      const old = after.find((x) => x.key === key)!;
      expect(old.required).toBe(false);
    }
    expect(after.some((x) => x.key.startsWith("art__"))).toBe(true);
    expect(after.some((x) => x.key.startsWith("die_cut__"))).toBe(true);
    // Uma vez só.
    expect(await adoptAllArtLanes()).toBe(0);
  });
});
