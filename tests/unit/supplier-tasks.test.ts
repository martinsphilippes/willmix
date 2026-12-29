import { beforeAll, describe, expect, it } from "vitest";
import { reachSignature, signOrderAs, withTempStore } from "./setup";

/*
 * Pendências do fornecedor (pedido do dono, 10/11/2026): o filtro é a etapa
 * que chega na mão dele, do Booking ao embarque (`supplier.<etapa>`), a
 * assinatura do documento é uma etapa à parte, e cada pendência diz desde
 * quando está com ele e quando o produto foi carregado no sistema. Os outros
 * papéis continuam com os grupos de antes.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const {
  SUPPLIER_STEPS,
  filterTasks,
  pendingTasksFor,
  supplierGroup,
  supplierStepOfGroup,
  taskGroups,
} = await import("@/lib/services/tasks");
const { translator } = await import("@/i18n");
type User = import("@/lib/db").User;

let admin: User;
let joao: User;
let supplierA: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
});

async function request(name: string, productId: string | null = null) {
  return r.createRequest(joao, {
    customerId: "cliente-joao",
    productId,
    productName: name,
    description: name,
    specification: null,
    quantity: 1000,
    unit: "un",
    deadline: null,
    notes: null,
  });
}

async function newOrder(name: string) {
  const req = await request(name);
  return orderFromRequest(admin, req, {
    price: 3.6,
    sellPrice: 10_000,
    downPaymentAmount: 3000,
  });
}

const mine = async () => pendingTasksFor(supplierA);

describe("pendências do fornecedor por etapa", () => {
  it("toda etapa do caminho tem nome e explicação nos três idiomas", () => {
    // Do Book à Invoice, onde o serviço da Trading termina (dono, 16/11/2026).
    expect([...SUPPLIER_STEPS]).toEqual([
      "booking",
      "request",
      "sampling",
      "sign",
      "dieline",
      "deposit",
      "inspection",
      "sample",
      "carrier",
      "loading",
      "invoice",
    ]);
    const pt = translator("pt");
    expect(
      SUPPLIER_STEPS.slice(SUPPLIER_STEPS.indexOf("sign")).map((step) =>
        pt(`tasks.group.${supplierGroup(step)}` as never),
      ),
    ).toEqual([
      "Assinar o pedido",
      "Embalagem",
      "Confirmar sinal",
      "Inspeção",
      "Amostra",
      "Transportadora",
      "Carregamento",
      "Invoice",
    ]);
    expect(pt("supplierTasks.after")).toContain(
      "Na Invoice o seu serviço termina",
    );
    for (const locale of ["pt", "en", "zh"] as const) {
      const t = translator(locale);
      for (const step of SUPPLIER_STEPS) {
        const name = `tasks.group.${supplierGroup(step)}`;
        const help = `supplierTasks.help.${step}`;
        expect(t(name as never), name).not.toBe(name);
        expect(t(help as never), help).not.toBe(help);
      }
    }
    expect(supplierStepOfGroup("supplier.sign")).toBe("sign");
    expect(supplierStepOfGroup("supplier.invoice")).toBe("invoice");
    expect(supplierStepOfGroup("supplier.outra")).toBeNull();
    expect(supplierStepOfGroup("PACKAGING")).toBeNull();
    // A etapa antiga "Embarque" saiu do caminho.
    expect(supplierStepOfGroup("supplier.shipping")).toBeNull();
  });

  it("link antigo da etapa Embarque mostra as etapas que a substituíram", () => {
    const task = (step: string, group = `supplier.${step}`) =>
      ({ supplierStep: step, group, due: "none" }) as never;
    const tasks = [
      task("inspection"),
      task("sample"),
      task("carrier"),
      task("loading"),
      task("invoice"),
      { kind: "confirm_receipt", group: "confirm_receipt", due: "none" },
    ] as never[];
    expect(
      filterTasks(tasks, { group: "supplier.shipping" }).map(
        (t: { group: string }) => t.group,
      ),
    ).toEqual([
      "supplier.sample",
      "supplier.carrier",
      "supplier.loading",
      "supplier.invoice",
    ]);
    // As etapas novas filtram só a si mesmas.
    expect(
      filterTasks(tasks, { group: "supplier.invoice" }).map(
        (t: { group: string }) => t.group,
      ),
    ).toEqual(["supplier.invoice"]);
    // Ficha de compra e Aprovar a arte saíram do caminho (dono, 17/12/2026):
    // o link guardado mostra a lista inteira.
    for (const group of ["supplier.sheet", "supplier.art"])
      expect(filterTasks(tasks, { group }), group).toHaveLength(tasks.length);
  });

  it("pedido: sem ficha de compra nem aprovação da arte; assinar é etapa própria", async () => {
    const order = await newOrder("Pedido das etapas");
    const ofOrder = async () =>
      (await mine()).filter((t) => t.orderNumber === order.number);
    // Preparação aberta: a ficha de compra é dele.
    await reachSignature(admin, order.id, "packaging");
    // (a Wellmix concluiu a Preparação no lugar dele: nada de ficha pendente)
    expect((await ofOrder()).some((t) => t.group === "supplier.sheet")).toBe(
      false,
    );
    // Arte enviada: não há aprovação da arte pelo fornecedor (um processo
    // só, dono, 05/12/2026: quem aprova a arte é a Wellmix).
    await reachSignature(admin, order.id, "art");
    let tasks = await ofOrder();
    expect(tasks.some((t) => t.group === "supplier.art")).toBe(false);
    expect(tasks.some((t) => t.group === "supplier.sign")).toBe(false);
    // A Wellmix continua com os grupos dela (nenhum "supplier.*").
    expect(
      (await pendingTasksFor(admin)).some((t) => supplierStepOfGroup(t.group)),
    ).toBe(false);
    // A Wellmix valida a arte; o documento vai para assinatura e a Wellmix
    // assina: a assinatura passa a ser dele, em linha própria, levando direto
    // ao documento.
    await reachSignature(admin, order.id);
    expect((await ofOrder()).some((t) => t.group === "supplier.sign")).toBe(
      false,
    );
    await signOrderAs(admin, order.id);
    tasks = await ofOrder();
    const sign = tasks.find((t) => t.group === "supplier.sign")!;
    expect(sign.link).toBe(`/app/orders/${order.id}/purchase-order`);
    expect(sign.detail).toContain("assinado pelo fornecedor");
    expect(tasks.some((t) => t.group === "supplier.art")).toBe(false);
    const [wellmixRow] = await getStore().list("requirements", {
      filter: { orderId: order.id, key: "order_signed_wellmix" },
    });
    expect(sign.sinceAt).toBe(wellmixRow.submittedAt);
    // Etapas na ordem do caminho (o contrato antes da Embalagem, dono,
    // 17/12/2026: assinar antes do Die Cut).
    expect(SUPPLIER_STEPS.indexOf("sign")).toBeLessThan(
      SUPPLIER_STEPS.indexOf("dieline"),
    );
    expect(taskGroups(tasks).map((g) => g.group)).toContain("supplier.sign");
    // Assinou: a pendência da assinatura some.
    await signOrderAs(supplierA, order.id);
    expect((await ofOrder()).some((t) => t.group === "supplier.sign")).toBe(
      false,
    );
  });
});
