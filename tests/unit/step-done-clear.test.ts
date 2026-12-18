import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Tela do passo (dono, 17/12/2026; docs/FLOW_MENU.md, "Editar e limpar o que
 * já foi feito" e "Histórico do passo"): a linha do "Já feito" se edita e se
 * limpa, e o histórico do passo conta o que aconteceu.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const { uploadDocument } = await import("@/lib/services/documents");
const engine = await import("@/lib/workflow/engine");
const { clearImpact, isClearableKey } = await import("@/lib/requirement-clear");
const { stepHistoryKind, stepHistoryValues } =
  await import("@/lib/step-history");
const { stepHistory } = await import("@/lib/services/step-history");
type User = import("@/lib/db").User;
type Requirement = import("@/lib/db").Requirement;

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

/** Item do fornecedor num marco aberto (o pedido novo). */
async function item(
  orderId: string,
  key: string,
  type: Requirement["type"],
  role: Requirement["role"] = "supplier",
) {
  return getStore().create("requirements", {
    orderId,
    stageId: null,
    step: "order/orders",
    milestoneKey: "new-order",
    key,
    label: `Item ${key}`,
    type,
    required: true,
    role,
    status: "pending",
    value: null,
    documentId: null,
    submittedByUserId: null,
    submittedAt: null,
    note: null,
  });
}

const photo = (name = "foto.png") =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, {
    type: "image/png",
  });

const row = (key: string, status: Requirement["status"] = "done") => ({
  id: key,
  key,
  status,
});

describe("o que se limpa pela linha", () => {
  it("itens de tela própria e os conferidos pelo portal ficam de fora", () => {
    expect(isClearableKey("die_cut__i1")).toBe(true);
    expect(isClearableKey("moq_confirmed__i1")).toBe(true);
    expect(isClearableKey("ncm_validated__i1")).toBe(false);
    expect(isClearableKey("cert_memorial_item__i1")).toBe(false);
    expect(isClearableKey("purchase_sheet")).toBe(false);
  });

  it("a arte feita trava a limpeza do die cut; as aprovações voltam", () => {
    const list = [
      row("die_cut__i1"),
      row("art__i1"),
      row("approval_art_material"),
      row("hd_photo__i2"),
    ];
    const impact = clearImpact("die_cut__i1", list);
    expect(impact.blockers.map((x) => x.key)).toEqual(["art__i1"]);
    expect(impact.approvals.map((x) => x.key)).toEqual([
      "approval_art_material",
    ]);
    // Sem a arte feita, limpa; a validação da arte volta com a arte.
    expect(
      clearImpact("die_cut__i1", [row("art__i1", "pending")]).blockers,
    ).toEqual([]);
    expect(
      clearImpact("art__i1", [row("art_review__i1", "rejected")]).approvals.map(
        (x) => x.key,
      ),
    ).toEqual(["art_review__i1"]);
  });
});

describe("leitura do histórico", () => {
  it("o envio de um item feito é alteração; de um devolvido, reenvio", () => {
    expect(stepHistoryKind("requirement.submit", { status: "pending" })).toBe(
      "submit",
    );
    expect(stepHistoryKind("requirement.submit", { status: "done" })).toBe(
      "edit",
    );
    expect(stepHistoryKind("requirement.submit", { status: "rejected" })).toBe(
      "resubmit",
    );
    expect(stepHistoryKind("requirement.clear", null)).toBe("clear");
    expect(stepHistoryKind("order.cancel", null)).toBeNull();
  });

  it("a alteração mostra o valor de antes só quando mudou", () => {
    expect(
      stepHistoryValues("edit", { value: "5000" }, { value: "6000" }),
    ).toEqual({ value: "6000", previous: "5000", files: [] });
    expect(
      stepHistoryValues("edit", { value: "6000" }, { value: "6000" }),
    ).toEqual({ value: "6000", previous: null, files: [] });
    expect(
      stepHistoryValues("clear", { value: null, files: ["a.png"] }, null),
    ).toEqual({ value: null, previous: null, files: ["a.png"] });
  });
});

describe("limpar e editar a linha do Já feito", () => {
  it("limpa o número, conta no histórico e só quem pode enviar limpa", async () => {
    const store = getStore();
    const order = await newOrder();
    const req = await item(order.id, "moq_test", "number");
    await engine.submitRequirement(supplierA, req.id, { value: "5000" });
    // Editar: o mesmo envio com o valor novo.
    await engine.submitRequirement(supplierA, req.id, { value: "6000" });
    expect((await store.get("requirements", req.id))?.value).toBe("6000");

    await expect(engine.clearRequirement(supplierB, req.id)).rejects.toThrow();
    await engine.clearRequirement(supplierA, req.id);
    expect(await store.get("requirements", req.id)).toMatchObject({
      status: "pending",
      value: null,
      submittedByUserId: null,
    });
    // Nada a limpar de novo.
    await expect(engine.clearRequirement(supplierA, req.id)).rejects.toThrow(
      "not_done",
    );

    const history = await stepHistory([
      (await store.get("requirements", req.id))!,
    ]);
    expect(history.map((h) => h.kind)).toEqual(["clear", "edit", "submit"]);
    expect(history[1]).toMatchObject({ value: "6000", previous: "5000" });
    expect(history[0].previous).toBe("6000");
    expect(history[0].actor?.name).toBe(supplierA.name);
  });

  it("limpar a foto tira todas as fotos do item", async () => {
    const store = getStore();
    const order = await newOrder();
    const req = await item(order.id, "photo_clear_test", "photo");
    const first = await uploadDocument(supplierA, photo("a.png"), {
      orderId: order.id,
      requirementId: req.id,
      type: "photo",
    });
    await engine.submitRequirement(supplierA, req.id, {
      documentId: first.id,
    });
    const extra = await uploadDocument(supplierA, photo("b.png"), {
      orderId: order.id,
      requirementId: req.id,
      type: "photo",
    });
    await engine.clearRequirement(supplierA, req.id);
    expect(await store.get("requirements", req.id)).toMatchObject({
      status: "pending",
      documentId: null,
    });
    expect(await store.get("documents", first.id)).toBeNull();
    expect(await store.get("documents", extra.id)).toBeNull();
    const [last] = await stepHistory([
      (await store.get("requirements", req.id))!,
    ]);
    expect(last.kind).toBe("clear");
    expect([...last.files].sort()).toEqual(["a.png", "b.png"]);
  });

  it("a decisão de aprovação só a Wellmix desfaz", async () => {
    const store = getStore();
    const order = await newOrder();
    const req = await item(order.id, "approval_test", "approval", "supplier");
    await engine.decideRequirement(supplierA, req.id, "approve");
    await expect(engine.clearRequirement(supplierA, req.id)).rejects.toThrow(
      "already_decided",
    );
    await engine.clearRequirement(admin, req.id);
    expect((await store.get("requirements", req.id))?.status).toBe("pending");
  });
});
