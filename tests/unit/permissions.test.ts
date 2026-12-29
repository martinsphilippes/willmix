import { beforeAll, describe, expect, it } from "vitest";
import { agencyTakesOrder, withTempStore } from "./setup";

withTempStore();

const {
  getStore,
  DOCUMENT_EXTRA_DEFAULTS,
  PARTY_EXTRA_DEFAULTS,
  USER_EXTRA_DEFAULTS,
} = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { createRequest, getRequestForUser } =
  await import("@/lib/services/requests");
const { canViewOrder, canSeeInternalCosts, canSeeSupplier, canSeeSellPrice } =
  await import("@/lib/auth/permissions");
const { orderFromRequest } = await import("./helpers/order");
const { canAccessDocument } = await import("@/lib/services/documents");
type User = import("@/lib/db").User;

let users: User[] = [];
const by = (role: string, party: string | null = null) =>
  users.find(
    (u) => u.role === role && (party === null || u.partyId === party),
  )!;

beforeAll(async () => {
  users = (await seedDemo()).users;
});

describe("isolamento entre papéis", () => {
  it("cliente não vê solicitação de outro cliente; fornecedor não vê cotação de outro", async () => {
    const store = getStore();
    const customer = by("customer", "cliente-joao");
    const operator = by("operator");
    const otherCustomerParty = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "customer",
      name: "Outra Loja",
      country: "BR",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      active: true,
    });
    const otherCustomer = await store.create("users", {
      ...USER_EXTRA_DEFAULTS,
      email: "outra@loja.com",
      name: "Outra",
      role: "customer",
      partyId: otherCustomerParty.id,
      locale: "pt",
      passwordHash: null,
      active: true,
    });

    const request = await createRequest(customer, {
      customerId: "cliente-joao",
      productId: "prod-boneca",
      productName: "Boneca",
      description: "Boneca 30 cm",
      // Pedido mínimo da boneca (2000).
      quantity: 2000,
      unit: "un",
    });
    // cliente não cria em nome de outro
    await expect(
      createRequest(customer, {
        customerId: otherCustomerParty.id,
        productName: "x",
        description: "xx",
        quantity: 1,
        unit: "un",
      }),
    ).rejects.toThrow();

    expect(await getRequestForUser(otherCustomer, request.id)).toBeNull();
    expect(await getRequestForUser(customer, request.id)).not.toBeNull();
    expect(await getRequestForUser(operator, request.id)).not.toBeNull();

    const order = await orderFromRequest(operator, request, {
      price: 3,
      sellPrice: 9000,
    });

    // visibilidade do pedido
    expect(canViewOrder(customer, order)).toBe(true);
    expect(canViewOrder(otherCustomer, order)).toBe(false);
    expect(canViewOrder(by("supplier", "fornecedor-a"), order)).toBe(true);
    expect(canViewOrder(by("supplier", "fornecedor-b"), order)).toBe(false);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência.
    // A agência só abre o pedido depois de assumi-lo no bolsão.
    expect(canViewOrder(by("agency", "agencia"), order)).toBe(false);
    expect(
      canViewOrder(by("agency", "agencia"), await agencyTakesOrder(order.id)),
    ).toBe(true);
    expect(canViewOrder(by("legal"), order)).toBe(true);

    // campos sensíveis
    expect(canSeeSupplier(customer)).toBe(false);
    // O transportador só leva a carga: não vê o fornecedor; despachante e
    // companhia (exportador no BL e no despacho) veem.
    expect(canSeeSupplier(by("carrier", "transportador"))).toBe(false);
    expect(canSeeSupplier(by("broker", "despachante"))).toBe(true);
    expect(canSeeSupplier(by("logistics", "agente-carga"))).toBe(true);
    expect(canSeeInternalCosts(customer)).toBe(false);
    expect(canSeeInternalCosts(by("supplier", "fornecedor-a"))).toBe(false);
    expect(canSeeSellPrice(by("supplier", "fornecedor-a"))).toBe(false);
    expect(canSeeSellPrice(customer)).toBe(true);
    expect(canSeeInternalCosts(operator)).toBe(true);

    // documentos: comprovante interno não é visível ao cliente nem ao fornecedor
    const proof = await store.create("documents", {
      ...DOCUMENT_EXTRA_DEFAULTS,
      orderId: order.id,
      requestId: null,
      requirementId: null,
      type: "proof",
      name: "comprovante.pdf",
      mime: "application/pdf",
      size: 1,
      storageKey: "k",
      version: 1,
      previousDocumentId: null,
      uploadedByUserId: operator.id,
      visibility: "internal",
    });
    expect(await canAccessDocument(customer, proof)).toBe(false);
    expect(await canAccessDocument(by("supplier", "fornecedor-a"), proof)).toBe(
      false,
    );
    expect(await canAccessDocument(operator, proof)).toBe(true);
    const bl = await store.create("documents", {
      ...DOCUMENT_EXTRA_DEFAULTS,
      ...proof,
      id: undefined as never,
      type: "bl",
      visibility: "all",
    } as never);
    expect(await canAccessDocument(customer, bl)).toBe(true);
    expect(await canAccessDocument(by("supplier", "fornecedor-b"), bl)).toBe(
      false,
    );
  });
});
