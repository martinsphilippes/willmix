import { attachAccess } from "@/lib/auth/access-cache";
import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * O produto no passo Inspeção (dono, 19/12/2026; docs/INSPECTION_SHEET.md,
 * seção 9): a tela de um produto envia só a linha dele; as outras linhas do
 * pedido ficam como estão.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const { fillInspectionSheet } = await import("./helpers/inspection-sheet");
const r = await import("@/lib/services/requests");
const sheet = await import("@/lib/services/inspection-sheet");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let supplier: User;
let order: Order;
let first: string;
let second: string;

const statusOf = async (itemId: string) =>
  (await sheet.inspectionSheetView(supplier, order.id))!.lines.find(
    (l) => l.item.id === itemId,
  )!.row.status;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
  const joao = users.find((u) => u.email === "joao@lojista.com")!;
  const req = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: null,
    productName: "Jarra da inspeção",
    description: "Jarra",
    specification: null,
    quantity: 1000,
    unit: "un",
    deadline: null,
    notes: null,
  });
  order = await orderFromRequest(admin, req, { sellPrice: 10_000 });
  const store = getStore();
  const [item] = await store.list("order_items", {
    filter: { orderId: order.id },
  });
  // Um segundo produto no pedido, para o envio de um não levar o outro.
  const other = await store.create("order_items", {
    orderId: order.id,
    productId: item.productId,
    name: "Copo da inspeção",
    quantity: 500,
    unit: item.unit,
    unitPrice: item.unitPrice,
  });
  first = item.id;
  second = other.id;
});

describe("relatório de inspeção: o produto aberto no passo", () => {
  it("produto incompleto não vai: o erro fala do produto, não do pedido", async () => {
    await expect(
      sheet.submitInspectionSheet(supplier, order.id, {}, [first]),
    ).rejects.toThrow("inspection_sheet_product_incomplete");
  });

  it("produto de outro pedido não entra no envio", async () => {
    await expect(
      sheet.submitInspectionSheet(supplier, order.id, {}, ["nao-existe"]),
    ).rejects.toThrow("item_not_found");
  });

  it("envia só o produto da tela; o outro continua em rascunho", async () => {
    await fillInspectionSheet(supplier, order.id);
    expect(
      await sheet.submitInspectionSheet(supplier, order.id, {}, [first]),
    ).toBe(1);
    expect(await statusOf(first)).toBe("submitted");
    expect(await statusOf(second)).toBe("draft");
  });

  it("produto já enviado não é enviado de novo pela tela dele", async () => {
    await expect(
      sheet.submitInspectionSheet(supplier, order.id, {}, [first]),
    ).rejects.toThrow("inspection_sheet_locked");
  });

  it("sem o produto (a tabela), o envio leva todas as linhas completas", async () => {
    expect(await sheet.submitInspectionSheet(supplier, order.id)).toBe(1);
    expect(await statusOf(second)).toBe("submitted");
  });

  it("valida quem tem a ação; sem ela, só vê e o servidor recusa", async () => {
    // Ações que faltavam (dono, 23/12/2026; docs/EQUIPE_ACESSOS.md, seção 18).
    const as = (actions: string[]) => {
      const user = { ...admin, id: "op-acao", role: "operator" } as User;
      attachAccess(user, { screens: ["orders", "production"], actions });
      return user;
    };
    const without = as([]);
    const holder = as(["inspection.validate"]);
    expect(
      (await sheet.inspectionSheetView(without, order.id))?.canReview,
    ).toBe(false);
    expect((await sheet.inspectionSheetView(holder, order.id))?.canReview).toBe(
      true,
    );
  });
});
