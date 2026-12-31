import { beforeEach, describe, expect, it } from "vitest";
import { agencyTakesOrder, withTempStore } from "./setup";

/*
 * O time da agência valida a arte e a foto do pedido (dono, 30/12/2026;
 * docs/AGENCY_POOL.md, "O time da agência valida"): quem não valida envia e
 * espera; a Wellmix não aprova mais, e o validado já vale.
 */
withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/agency-review");
const { addCommercialPhotos } = await import("@/lib/services/commercial-photo");
const { submitRequirement } = await import("@/lib/workflow/engine");
const { canAccessDocument, uploadDocument } =
  await import("@/lib/services/documents");
const { pendingTasksFor } = await import("@/lib/services/tasks");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

const PRODUCT = "prod-jarra";
const REASON = "A cor do logo está errada";
let admin: User;
let master: User;
let maker: User;
let order: Order;
let itemId: string;
let artId: string;

const png = () =>
  new File(
    [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, Math.random() * 255])],
    "arte.png",
    { type: "image/png" },
  );
const upload = (user: User, type: "artwork" | "photo") =>
  uploadDocument(user, png(), {
    orderId: order.id,
    ...(type === "artwork" ? { requirementId: artId } : {}),
    type: type === "artwork" ? ("other" as const) : ("photo" as const),
    visibility: "supplier",
  });
const art = async () => (await getStore().get("requirements", artId))!;
const reviews = (filter = {}) =>
  getStore().list("agency_reviews", {
    filter: { orderId: order.id, ...filter },
  });
const toValidate = async (user: User) =>
  (await pendingTasksFor(user)).filter(
    (t) => t.kind === "photo_request_review" && t.orderId === order.id,
  );
const toSend = async (user: User) =>
  (await pendingTasksFor(user)).filter(
    (t) => t.kind === "requirement" && t.orderId === order.id,
  );

beforeEach(async () => {
  const store = getStore();
  const { users } = await seedDemo();
  admin = users.find((u) => u.role === "admin")!;
  master = users.find((u) => u.role === "agency")!;
  maker =
    (
      await store.list("users", { filter: { email: "designer@agencia.com" } })
    )[0] ??
    (await store.create("users", {
      ...master,
      id: undefined,
      createdAt: undefined,
      email: "designer@agencia.com",
      name: "Quem faz",
    } as never));
  order = await store.create("orders", {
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
  itemId = (
    await store.create("order_items", {
      orderId: order.id,
      productId: PRODUCT,
      name: "Jarra",
      quantity: 10,
    } as never)
  ).id;
  artId = (
    await store.create("requirements", {
      orderId: order.id,
      stageId: null,
      key: `art__${itemId}`,
      label: "Arte",
      type: "document",
      required: true,
      role: "agency",
      status: "pending",
      value: null,
      documentId: null,
      submittedByUserId: null,
      submittedAt: null,
      note: null,
    } as never)
  ).id;
  order = (await agencyTakesOrder(order.id))!;
  order = (await store.get("orders", order.id))!;
});

describe("Layout da Embalagem", () => {
  it("de quem não valida: espera o master, e o validado fecha o item em nome de quem fez", async () => {
    const doc = await upload(maker, "artwork");
    await submitRequirement(maker, artId, { value: null, documentId: doc.id });
    expect((await art()).status).toBe("pending");
    const [review] = await reviews({ status: "waiting" });
    expect(review).toMatchObject({ kind: "art", documentId: doc.id });

    // A vez é do master: sai de quem fez e não vai para a Wellmix.
    expect(await toValidate(master)).toHaveLength(1);
    expect(await toValidate(maker)).toEqual([]);
    expect(await toValidate(admin)).toEqual([]);
    expect(await toSend(maker)).toEqual([]);

    // O arquivo só abre para o time da agência e a Wellmix.
    const held = (await getStore().get("documents", doc.id))!;
    const supplier = (
      await getStore().list("users", {
        filter: { partyId: "fornecedor-a" },
      })
    )[0]!;
    expect(await canAccessDocument(master, held)).toBe(true);
    expect(await canAccessDocument(maker, held)).toBe(true);
    expect(await canAccessDocument(supplier, held)).toBe(false);

    await expect(
      svc.decideAgencyReview(maker, review!.id, "approve"),
    ).rejects.toThrow("forbidden");
    await svc.decideAgencyReview(master, review!.id, "approve");
    expect(await art()).toMatchObject({
      status: "done",
      submittedByUserId: maker.id,
      documentId: doc.id,
    });
    expect((await getStore().get("documents", doc.id))!.visibility).toBe(
      "supplier",
    );
    await expect(
      svc.decideAgencyReview(master, review!.id, "approve"),
    ).rejects.toThrow("review_not_waiting");
  });

  it("devolvido com o motivo, volta para quem fez; o reenvio toma o lugar", async () => {
    const doc = await upload(maker, "artwork");
    await submitRequirement(maker, artId, { value: null, documentId: doc.id });
    const [review] = await reviews();
    await expect(
      svc.decideAgencyReview(master, review!.id, "return", "não"),
    ).rejects.toThrow("review_note_short");
    await svc.decideAgencyReview(master, review!.id, "return", REASON);
    expect((await art()).status).toBe("pending");
    expect((await svc.reviewsOfOrder(maker, order, itemId))[0]).toMatchObject({
      review: { status: "returned", decisionNote: REASON },
      decides: false,
    });
    const next = await upload(maker, "artwork");
    await submitRequirement(maker, artId, { value: null, documentId: next.id });
    expect((await reviews()).map((r) => r.status).sort()).toEqual([
      "superseded",
      "waiting",
    ]);
  });

  it("de quem valida: já vale", async () => {
    const doc = await upload(master, "artwork");
    await submitRequirement(master, artId, { value: null, documentId: doc.id });
    expect((await art()).status).toBe("done");
    expect(await reviews()).toEqual([]);
  });

  it("a agência que perdeu o pedido não valida mais", async () => {
    const doc = await upload(maker, "artwork");
    await submitRequirement(maker, artId, { value: null, documentId: doc.id });
    await getStore().update("orders", order.id, { agencyId: null });
    const [review] = await reviews();
    await expect(
      svc.decideAgencyReview(master, review!.id, "approve"),
    ).rejects.toThrow("review_not_waiting");
    expect((await art()).status).toBe("pending");
  });
});

describe("foto comercial do pedido", () => {
  it("validada, entra no pedido e vira a foto principal do produto", async () => {
    const doc = await upload(maker, "photo");
    await addCommercialPhotos(maker, order.id, itemId, [doc.id]);
    const item = () => getStore().get("order_items", itemId);
    expect((await item())!.commercialPhotoIds ?? []).toEqual([]);
    const before = (await getStore().get("products", PRODUCT))!
      .primaryPhotoDocumentId;
    const [review] = await reviews({ kind: "photo" });
    await svc.decideAgencyReview(master, review!.id, "approve");
    expect((await item())!.commercialPhotoIds).toEqual([doc.id]);
    const now = (await getStore().get("products", PRODUCT))!
      .primaryPhotoDocumentId;
    expect(now).not.toBe(before);
    // A cópia é do produto, sem o pedido: abre no catálogo.
    expect(await getStore().get("documents", now!)).toMatchObject({
      productId: PRODUCT,
      visibility: "all",
    });
    const [request] = await getStore().list("commercial_photo_requests", {
      filter: { documentId: now! },
    });
    expect(request).toMatchObject({
      status: "approved",
      decidedByUserId: master.id,
    });
  });
});
