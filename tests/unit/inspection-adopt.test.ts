import { beforeAll, describe, expect, it } from "vitest";
import { addLegacyInspectionItems } from "./helpers/inspection-sheet";
import { withTempStore } from "./setup";

/*
 * Pedido aberto antes de o relatório de inspeção por produto virar o passo
 * (dono, 30/11/2026; docs/INSPECTION_SHEET.md, seção 6): ganha os itens do
 * relatório e os itens antigos por pedido saem do passo.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const sheet = await import("@/lib/services/inspection-sheet");
const { isRetiredInspectionItem } = await import("@/lib/purchase-lanes");
const { currentMilestone } = await import("@/lib/milestones");
const { orderRelease } = await import("@/lib/services/order-milestones");
const { requirementReleased } = await import("@/lib/milestone-release");
type User = import("@/lib/db").User;

let admin: User;
let joao: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
});

describe("relatório de inspeção nos pedidos antigos", () => {
  it("pedido novo já nasce com o relatório e sem os itens por pedido", async () => {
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
    const order = await orderFromRequest(admin, request, { sellPrice: 5000 });
    const keys = (
      await getStore().list("requirements", { filter: { orderId: order.id } })
    )
      .filter((x) => x.milestoneKey === "inspection")
      .map((x) => x.key);
    expect(keys).toEqual([
      "inspection_sheet_sent",
      "inspection_sheet_approved",
    ]);
    // Nada a adotar.
    expect(await sheet.adoptInspectionSheet(order)).toBe(false);
  });

  it("pedido antigo: ganha os itens do relatório, e os antigos pendentes saem do passo", async () => {
    const store = getStore();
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
    const order = await orderFromRequest(admin, request, { sellPrice: 5000 });
    // Como era: só os itens por pedido, um deles já enviado.
    for (const x of await store.list("requirements", {
      filter: { orderId: order.id },
    }))
      if (x.key.startsWith("inspection_sheet_"))
        await store.remove("requirements", x.id);
    await addLegacyInspectionItems(order.id);
    const before = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const sent = before.find((x) => x.key === "photo_unpacked")!;
    await store.update("requirements", sent.id, {
      status: "done",
      submittedAt: new Date().toISOString(),
    });

    // Abrir o relatório (a tela do passo) adota o pedido, uma vez só.
    const view = (await sheet.inspectionSheetView(admin, order.id))!;
    expect(view.gated).toBe(true);
    expect(await sheet.adoptInspectionSheet(order)).toBe(false);
    const after = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const byKey = (key: string) => after.filter((x) => x.key === key);
    expect(byKey("inspection_sheet_sent")).toHaveLength(1);
    expect(byKey("inspection_sheet_approved")).toHaveLength(1);
    // O que já foi enviado fica como histórico; o pendente deixa de ser
    // obrigatório, sai das telas e não é mais tarefa.
    expect(byKey("photo_unpacked")[0]).toMatchObject({
      status: "done",
      required: true,
    });
    const retired = ["photo_packed", "photo_scale", "weight_measured"].map(
      (k) => byKey(k)[0],
    );
    expect(retired.every((x) => x.required === false)).toBe(true);
    expect(retired.every(isRetiredInspectionItem)).toBe(true);
    expect(isRetiredInspectionItem(byKey("photo_unpacked")[0])).toBe(false);
    const { release, views } = (await orderRelease(order.id))!;
    const fresh = (await store.get("orders", order.id))!;
    expect(retired.some((x) => requirementReleased(fresh, x, release))).toBe(
      false,
    );
    // O marco da Inspeção agora anda pelo relatório.
    const inspection = views.find((v) => v.key === "inspection")!;
    expect(inspection.state).not.toBe("done");
    expect(currentMilestone(views, fresh.status)).not.toBeNull();
  });
});
