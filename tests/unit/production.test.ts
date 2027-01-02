import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Produção (Fase C): ETD com motivo e aviso na mudança, follow 5/15/25 dias,
 * inspeção agendada (trade precisa da fábrica) e inspeção por SKU com volta
 * ao fornecedor quando reprovado.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const pr = await import("@/lib/services/production");
const { pendingTasksFor } = await import("@/lib/services/tasks");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
/** Operador de demonstração: comprador e planner (recebe os alertas de ETD). */
let planner: User;
let joao: User;
let supplierA: User;
let supplierB: User;
let order: Order;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  planner = users.find((u) => u.email === "operador@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find(
    (u) => u.role === "supplier" && u.partyId !== supplierA.partyId,
  )!;
  const req = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: null,
    productName: "Jarra produção",
    description: "Jarra",
    specification: null,
    quantity: 1000,
    unit: "un",
    deadline: null,
    notes: null,
  });
  order = await orderFromRequest(admin, req, { sellPrice: 10_000 });
});

const daysAgo = (n: number) =>
  new Date(Date.now() - n * 86_400_000).toISOString();

/** Início da produção é automático (contrato assinado): o teste recua a data direto no banco. */
async function backdateStart(orderId: string, iso: string) {
  const [track] = await getStore().list("production_tracks", {
    filter: { orderId },
  });
  await getStore().update("production_tracks", track.id, {
    productionStartAt: iso,
  });
}

describe("produção do pedido", () => {
  it("só a Wellmix e o fornecedor do pedido mexem", async () => {
    await expect(
      pr.savePlan(joao, order.id, { mode: "factory" }),
    ).rejects.toThrow();
    if (supplierB)
      await expect(
        pr.savePlan(supplierB, order.id, { mode: "factory" }),
      ).rejects.toThrow();
  });

  it("ETD: o primeiro entra direto; mudar pede motivo e a aprovação da Diretoria de compras", async () => {
    await pr.savePlan(supplierA, order.id, {
      mode: "factory",
      productionStartAt: daysAgo(16),
      etd: "2026-12-01T12:00:00.000Z",
    });
    // Digitar o início não vale mais; a data vem do contrato assinado.
    expect(
      (await pr.productionView(order)).track?.productionStartAt,
    ).toBeNull();
    await backdateStart(order.id, daysAgo(16));
    await expect(
      pr.savePlan(supplierA, order.id, { etd: "2026-12-20T12:00:00.000Z" }),
    ).rejects.toThrow("etd_needs_approval");
    const etd = await import("@/lib/services/etd-change");
    const next = daysAgo(-40).slice(0, 10);
    // Só se pede no passo Produção, depois da inspeção (dono, 23/12/2026).
    await expect(
      etd.requestEtdChange(supplierA, order.id, { etd: next, reason: "x" }),
    ).rejects.toThrow("etd_locked");
    const store = getStore();
    const [row] = await store.list("order_milestones", {
      filter: { orderId: order.id, key: "production" },
    });
    const active = { orderId: order.id, key: "production", status: "active" };
    if (row) await store.update("order_milestones", row.id, active as never);
    else await store.create("order_milestones", active as never);
    await expect(
      etd.requestEtdChange(supplierA, order.id, { etd: next, reason: " " }),
    ).rejects.toThrow("etd_reason_required");
    await expect(
      etd.requestEtdChange(joao, order.id, { etd: next, reason: "x" }),
    ).rejects.toThrow();
    await etd.requestEtdChange(supplierA, order.id, {
      etd: next,
      reason: "Falta de matéria-prima",
    });
    await expect(
      etd.requestEtdChange(admin, order.id, { etd: next, reason: "x" }),
    ).rejects.toThrow("etd_request_pending");
    // Nada muda antes da decisão, que é só da Diretoria de compras.
    expect((await pr.getTrack(order.id))!.etd?.slice(0, 10)).toBe("2026-12-01");
    for (const user of [supplierA, planner])
      await expect(
        etd.decideEtdChange(user, order.id, { approve: true, note: null }),
      ).rejects.toThrow();
    const asked = async (user: User) =>
      (await pendingTasksFor(user)).filter(
        (t) => t.kind === "etd_change" && t.orderId === order.id,
      );
    expect(await asked(admin)).toMatchObject([
      { link: `/app/orders/${order.id}#etd` },
    ]);
    expect(await asked(supplierA)).toHaveLength(0);
    // Recusada: pede o motivo, e o ETD fica.
    await expect(
      etd.decideEtdChange(admin, order.id, { approve: false, note: null }),
    ).rejects.toThrow("note_required");
    await etd.decideEtdChange(admin, order.id, {
      approve: false,
      note: "Navio reservado",
    });
    expect((await pr.getTrack(order.id))!.etd?.slice(0, 10)).toBe("2026-12-01");
    expect(await asked(admin)).toHaveLength(0);
    await etd.requestEtdChange(supplierA, order.id, {
      etd: next,
      reason: "Falta de matéria-prima",
    });
    await etd.decideEtdChange(admin, order.id, { approve: true, note: null });
    await expect(
      etd.decideEtdChange(admin, order.id, { approve: true, note: null }),
    ).rejects.toThrow("etd_request_closed");
    const track = (await pr.getTrack(order.id))!;
    expect(track.etd?.slice(0, 10)).toBe(next);
    expect(track.etdOriginal?.slice(0, 10)).toBe("2026-12-01");
    expect(track.etdHistory).toHaveLength(2);
    expect(track.etdHistory[1]).toMatchObject({
      byUserId: supplierA.id,
      approvedByUserId: admin.id,
      reason: "Falta de matéria-prima",
    });
  });

  it("follow: 5 e 15 dias vencidos viram pendência da Wellmix; atraso pede observação", async () => {
    const track = (await pr.getTrack(order.id))!;
    expect(pr.followupsDue(track).map((f) => f.day)).toEqual([5, 15]);
    const tasks = await pendingTasksFor(admin);
    expect(
      tasks.filter(
        (t) => t.kind === "production_follow" && t.link.includes(order.id),
      ),
    ).toHaveLength(2);
    await expect(
      pr.recordFollowup(supplierA, order.id, {
        day: 5,
        status: "on_track",
        note: null,
      }),
    ).rejects.toThrow();
    await expect(
      pr.recordFollowup(admin, order.id, {
        day: 15,
        status: "delayed",
        note: null,
      }),
    ).rejects.toThrow("note_required");
    await pr.recordFollowup(admin, order.id, {
      day: 5,
      status: "on_track",
      note: null,
    });
    await pr.recordFollowup(admin, order.id, {
      day: 15,
      status: "delayed",
      note: "Molde quebrou",
    });
    await expect(
      pr.recordFollowup(admin, order.id, {
        day: 5,
        status: "on_track",
        note: null,
      }),
    ).rejects.toThrow("followup_done");
    expect(pr.followupsDue((await pr.getTrack(order.id))!)).toEqual([]);
  });

  it("os dados da produção são só do fornecedor: a Wellmix não preenche", async () => {
    await expect(
      pr.savePlan(admin, order.id, { mode: "factory" }),
    ).rejects.toThrow("forbidden");
  });

  it("inspeção agendada: trade precisa do endereço da fábrica", async () => {
    await pr.savePlan(supplierA, order.id, { mode: "trade" });
    await expect(
      pr.scheduleInspection(admin, order.id, {
        at: "2026-11-25T12:00:00.000Z",
        note: null,
      }),
    ).rejects.toThrow("factory_required");
    await pr.savePlan(supplierA, order.id, {
      factoryName: "Ningbo Plastics",
      factoryAddress: "Ningbo, Zhejiang",
    });
    await pr.scheduleInspection(admin, order.id, {
      at: "2026-11-25T12:00:00.000Z",
      note: "Inspetor Li",
    });
    expect(
      (await pr.getTrack(order.id))!.inspectionScheduledAt?.slice(0, 10),
    ).toBe("2026-11-25");
  });

  it("produto reprovado volta ao fornecedor; corrigido e reenviado, a Wellmix valida (uma decisão só, no relatório)", async () => {
    const sheet = await import("@/lib/services/inspection-sheet");
    const { fillInspectionSheet } = await import("./helpers/inspection-sheet");
    const [item] = await getStore().list("order_items", {
      filter: { orderId: order.id },
    });
    await fillInspectionSheet(supplierA, order.id);
    await sheet.submitInspectionSheet(supplierA, order.id);
    // Aprovar é pela validação da linha do relatório, não pelo cartão.
    await expect(
      pr.inspectSku(admin, order.id, {
        orderItemId: item.id,
        result: "approved",
        note: null,
      }),
    ).rejects.toThrow("use_inspection_sheet");
    await expect(
      sheet.rejectInspectionProduct(admin, order.id, item.id, " "),
    ).rejects.toThrow("inspection_sheet_note_required");
    // Reprovado na qualidade: conta a tentativa e a linha volta ao fornecedor.
    await sheet.rejectInspectionProduct(
      admin,
      order.id,
      item.id,
      "Cor fora do Pantone",
    );
    const rejected = (await sheet.inspectionSheetView(supplierA, order.id))!
      .lines[0];
    expect(rejected).toMatchObject({ needsFix: true });
    expect(rejected.row.status).toBe("rejected");
    expect(rejected.inspection).toMatchObject({ result: "rejected", round: 1 });
    // A pendência do fornecedor é a linha devolvida do relatório (uma só).
    const tasks = await pendingTasksFor(supplierA);
    expect(tasks.some((t) => t.kind === "sku_fix")).toBe(false);
    expect(tasks.some((t) => t.link.includes(`inspection/${order.id}`))).toBe(
      true,
    );
    // Sem dizer o que corrigiu, a linha não volta.
    await expect(
      sheet.submitInspectionSheet(supplierA, order.id),
    ).rejects.toThrow("inspection_sheet_fix_required");
    expect(
      await sheet.submitInspectionSheet(supplierA, order.id, {
        [item.id]: "Nova tinta aplicada",
      }),
    ).toBe(1);
    expect(
      (await pendingTasksFor(admin)).some(
        (t) => t.kind === "sku_inspection" && t.link.includes(order.id),
      ),
    ).toBe(false);
    await sheet.reviewInspectionSheet(
      admin,
      order.id,
      [item.id],
      "approved",
      null,
    );
    const view = await pr.productionView(order);
    expect(view.allApproved).toBe(true);
    expect(view.items[0].latest).toMatchObject({
      result: "approved",
      round: 2,
    });
    await expect(
      pr.inspectSku(admin, order.id, {
        orderItemId: item.id,
        result: "rejected",
        note: "x",
      }),
    ).rejects.toThrow("already_approved");
  });
});

describe("fábrica entra sozinha quando o fornecedor fabrica", () => {
  it("nome e endereço vêm do cadastro do fornecedor; trade continua digitado", async () => {
    const store = getStore();
    const party = (await store.get("parties", order.supplierId))!;
    await store.update("parties", party.id, {
      address: "88 Factory Road",
      city: "Shenzhen",
      country: "CN",
    });
    // A tela já sugere o nome e o endereço do fornecedor.
    const view = await pr.productionView(order);
    expect(view.supplierFactory).toEqual({
      name: party.name,
      address: "88 Factory Road, Shenzhen, CN",
    });
    const [track] = await store.list("production_tracks", {
      filter: { orderId: order.id },
    });
    await store.update("production_tracks", track.id, {
      factoryName: null,
      factoryAddress: null,
    });
    // Salvar como fábrica com os campos em branco: preenche sozinho.
    await pr.savePlan(supplierA, order.id, {
      mode: "factory",
      factoryName: null,
      factoryAddress: null,
    });
    let saved = (await pr.getTrack(order.id))!;
    expect(saved.factoryName).toBe(party.name);
    expect(saved.factoryAddress).toBe("88 Factory Road, Shenzhen, CN");
    // O que foi digitado vale; trade não é preenchido com o fornecedor.
    await pr.savePlan(supplierA, order.id, {
      mode: "trade",
      factoryName: "Outra Fábrica",
      factoryAddress: null,
    });
    saved = (await pr.getTrack(order.id))!;
    expect(saved.factoryName).toBe("Outra Fábrica");
    expect(saved.factoryAddress).toBeNull();
  });
});
