import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/* Checklist do pedido: foto/arquivo enviado pode ser excluído para mandar outro; foto é sempre obrigatória. */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const { uploadDocument } = await import("@/lib/services/documents");
const engine = await import("@/lib/workflow/engine");
type User = import("@/lib/db").User;

let admin: User;
let joao: User;
let supplierA: User;
let supplierB: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find((u) => u.email === "supplier.b@china.com")!;
});

async function newOrder() {
  const request = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: "prod-jarra",
    productName: "Jarra",
    description: "Jarra",
    specification: null,
    quantity: 100,
    unit: "un",
    deadline: null,
  });
  return orderFromRequest(admin, request, { sellPrice: 5000 });
}

const photo = () =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "foto.png", {
    type: "image/png",
  });

describe("fotos e arquivos do checklist", () => {
  it("todo requisito de foto nasce obrigatório", async () => {
    // A linha pede uma foto como opcional: no pedido ela nasce obrigatória.
    const store = getStore();
    const product = (await store.get("products", "prod-jarra"))!;
    // O checklist vem da família do grupo do produto (dono, 03/12/2026).
    const line = (await store.get("product_lines", product.lineId))!;
    const family = (
      await store.list("product_families", {
        filter: { code: line.familyCode! },
      })
    )[0];
    await store.update("product_families", family.id, {
      requirements: [
        ...(family.requirements ?? []),
        {
          key: "foto_extra",
          label: "Foto extra",
          type: "photo",
          required: false,
          role: "supplier",
        },
      ],
    });
    const order = await newOrder();
    const photos = await getStore().list("requirements", {
      filter: { orderId: order.id, type: "photo" },
    });
    expect(photos.length).toBeGreaterThan(0);
    expect(photos.every((p) => p.required)).toBe(true);
  });

  it("excluir a foto volta o item a pendente e apaga o arquivo", async () => {
    const store = getStore();
    const order = await newOrder();
    // Foto do fornecedor num marco aberto (fase 5g: o item pelo passo e
    // pelo marco, sem etapa).
    const req = await store.create("requirements", {
      orderId: order.id,
      stageId: null,
      step: "order/orders",
      milestoneKey: "new-order",
      key: "photo_test",
      label: "Foto de teste",
      type: "photo",
      required: true,
      role: "supplier",
      status: "pending",
      value: null,
      documentId: null,
      submittedByUserId: null,
      submittedAt: null,
      note: null,
    });
    const doc = await uploadDocument(supplierA, photo(), {
      orderId: order.id,
      requirementId: req.id,
      type: "photo",
    });
    await engine.submitRequirement(supplierA, req.id, { documentId: doc.id });
    expect((await store.get("requirements", req.id))?.status).toBe("done");

    // Outro fornecedor não exclui.
    await expect(
      engine.clearRequirementDocument(supplierB, req.id),
    ).rejects.toThrow();
    await engine.clearRequirementDocument(supplierA, req.id);
    const cleared = await store.get("requirements", req.id);
    expect(cleared).toMatchObject({ status: "pending", documentId: null });
    expect(await store.get("documents", doc.id)).toBeNull();

    // Envia outra foto normalmente.
    const again = await uploadDocument(supplierA, photo(), {
      orderId: order.id,
      requirementId: req.id,
      type: "photo",
    });
    await engine.submitRequirement(supplierA, req.id, {
      documentId: again.id,
    });
    expect((await store.get("requirements", req.id))?.documentId).toBe(
      again.id,
    );
  });
});
