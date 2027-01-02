import { beforeEach, describe, expect, it } from "vitest";
import { agencyTakesOrder, withTempStore } from "./setup";

/*
 * O arquivo é de quem o enviou (dono, 31/12/2026; docs/ACCESS.md): a
 * Wellmix, o administrador inclusive, não troca, não acrescenta e não exclui
 * o que veio da agência, do fornecedor ou da certificadora; e a agência não
 * envia nem troca arquivo de certificação.
 */
withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { ForbiddenError } = await import("@/lib/auth/permissions");
const engine = await import("@/lib/workflow/engine");
const dieCut = await import("@/lib/services/die-cut-step");
const photo = await import("@/lib/services/commercial-photo");
const artwork = await import("@/lib/services/artwork");
const flow = await import("@/lib/services/import-flow");
const { lockedFiles } = await import("@/lib/services/file-owner");
const { uploadDocument } = await import("@/lib/services/documents");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

const LOCKED = "file_from_partner";
let admin: User;
let agency: User;
let supplier: User;
let ocp: User;
let order: Order;
let itemId: string;

const upload = (user: User, requirementId?: string) =>
  uploadDocument(
    user,
    new File(
      [new Uint8Array([137, 80, 78, 71, Math.random() * 255])],
      "a.png",
      {
        type: "image/png",
      },
    ),
    {
      orderId: order.id,
      ...(requirementId ? { requirementId } : {}),
      type: "other",
      visibility: "supplier",
    },
  );
const item = (key: string, role: string, extra = {}) =>
  getStore().create("requirements", {
    orderId: order.id,
    stageId: null,
    key: `${key}__${itemId}`,
    label: key,
    type: "file",
    required: true,
    role,
    status: "pending",
    value: null,
    documentId: null,
    submittedByUserId: null,
    submittedAt: null,
    note: null,
    ...extra,
  } as never);
/** O item já feito, com o arquivo de quem o enviou. */
const doneBy = async (user: User, key: string, role: string) => {
  const r = await item(key, role);
  const doc = await upload(user, r.id);
  await getStore().update("requirements", r.id, {
    status: "done",
    documentId: doc.id,
    submittedByUserId: user.id,
  });
  return { r, doc };
};

beforeEach(async () => {
  const store = getStore();
  const { users } = await seedDemo();
  admin = users.find((u) => u.role === "admin")!;
  agency = users.find((u) => u.role === "agency")!;
  supplier = users.find(
    (u) => u.role === "supplier" && u.partyId === "fornecedor-a",
  )!;
  ocp = users.find((u) => u.role === "ocp")!;
  order = await store.create("orders", {
    number: await store.nextNumber("order_number"),
    requestId: "req-x",
    customerId: "cliente-joao",
    supplierId: "fornecedor-a",
    status: "PACKAGING",
    currentStageId: null,
    agencyId: null,
    brokerId: null,
    ocpId: ocp?.partyId ?? null,
    flow: "supplier_request",
  } as never);
  itemId = (
    await store.create("order_items", {
      orderId: order.id,
      productId: "prod-jarra",
      name: "Jarra",
      quantity: 10,
    } as never)
  ).id;
});

const take = async () => {
  await agencyTakesOrder(order.id);
  order = (await getStore().get("orders", order.id))!;
};

describe("a Wellmix diante do arquivo do parceiro", () => {
  it("não troca nem exclui a arte da agência; a agência troca a dela", async () => {
    await item("art", "agency", { key: `art__outro` });
    await take();
    const { r, doc } = await doneBy(agency, "art", "agency");
    const mine = await upload(admin);
    await expect(
      engine.submitRequirement(admin, r.id, { documentId: mine.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      engine.clearRequirementDocument(admin, r.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(engine.clearRequirement(admin, r.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect((await getStore().get("requirements", r.id))!.documentId).toBe(
      doc.id,
    );
    const again = await upload(agency);
    await engine.submitRequirement(agency, r.id, { documentId: again.id });
    expect((await getStore().get("requirements", r.id))!.documentId).toBe(
      again.id,
    );
  });

  it("não acrescenta nem tira a faca do fornecedor", async () => {
    const { r, doc } = await doneBy(supplier, "die_cut", "supplier");
    const extra = new File([new Uint8Array([1])], "b.png", {
      type: "image/png",
    });
    await expect(
      dieCut.addDieCutPhotos(admin, order.id, r.id, {
        files: [extra],
        uploadedIds: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      dieCut.removeDieCutPhoto(admin, order.id, r.id, doc.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não acrescenta nem tira a foto comercial da agência", async () => {
    await item("art", "agency");
    await take();
    const sent = await upload(agency);
    await photo.addCommercialPhotos(agency, order.id, itemId, [sent.id]);
    const other = await upload(admin);
    await expect(
      photo.addCommercialPhotos(admin, order.id, itemId, [other.id]),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      photo.removeCommercialPhoto(admin, order.id, itemId, sent.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("a arte com a agência, só ela corrige", async () => {
    await item("art", "agency");
    expect(artwork.canSendFix(admin, order)).toBe(true);
    await take();
    expect(artwork.canSendFix(admin, order)).toBe(false);
    expect(artwork.canSendFix(agency, order)).toBe(true);
    // Ver o briefing e o material segue com a Wellmix.
    expect(artwork.canFixArt(admin, order)).toBe(true);
  });

  it("não troca o arquivo de um passo que veio do parceiro", async () => {
    const doc = await upload(supplier);
    await getStore().create("import_steps", {
      orderId: order.id,
      key: "di",
      status: "submitted",
      documentId: doc.id,
      submittedByUserId: supplier.id,
    } as never);
    const mine = await upload(admin);
    const sent = flow.submitStep(admin, order.id, "di", {
      value: "26/123",
      documentId: mine.id,
    } as never);
    await expect(sent).rejects.toThrow(LOCKED);
    const [step] = await getStore().list("import_steps", {
      filter: { orderId: order.id, key: "di" },
    });
    expect(step.documentId).toBe(doc.id);
  });

  it("o que a própria Wellmix registrou ela ainda mexe; o parceiro não tem trava aqui", async () => {
    const mine = await upload(admin);
    const theirs = await upload(agency);
    const ids = [mine.id, theirs.id, null];
    expect([...(await lockedFiles(admin, ids))]).toEqual([theirs.id]);
    expect((await lockedFiles(agency, ids)).size).toBe(0);
  });
});

describe("a agência diante da certificação", () => {
  it("não envia nem troca o certificado, o memorial e o selo", async () => {
    await item("art", "agency");
    const certificate = await item("certificate", "ocp");
    await take();
    const doc = await upload(agency);
    await expect(
      engine.submitRequirement(agency, certificate.id, { documentId: doc.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    for (const key of [
      "cert_memorial",
      "cert_seal",
      "cert_registration",
    ] as const) {
      expect(await flow.canSubmitStep(agency, order, key)).toBe(false);
      await expect(
        flow.submitStep(agency, order.id, key, {
          documentId: doc.id,
          replace: true,
        } as never),
      ).rejects.toBeInstanceOf(ForbiddenError);
    }
  });
});
