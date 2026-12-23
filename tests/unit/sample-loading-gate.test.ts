import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Carregamento do container e a devolução da amostra (dono, 23/12/2026;
 * docs/SAMPLE_FLOW.md): só espera a devolução o pedido que tem esse passo. A
 * amostra emergencial que vai ao show room no Brasil (1 a 4) não passa pela
 * agência na China, então carrega sem ela; a 5, que passa, continua a esperar.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { uploadDocument } = await import("@/lib/services/documents");
const flow = await import("@/lib/services/import-flow");
type User = import("@/lib/db").User;

let supplier: User;

beforeAll(async () => {
  await seedDemo();
  supplier = (await getStore().list("users")).find(
    (u) => u.role === "supplier" && u.partyId === "fornecedor-a",
  )!;
});

async function urgentSample(sampleIndex: number) {
  const store = getStore();
  const order = await store.create("orders", {
    number: await store.nextNumber("order_number"),
    requestId: null,
    customerId: "cliente-joao",
    supplierId: "fornecedor-a",
    status: "SHIPPING",
    currentStageId: null,
    flow: "supplier_request",
    sampleOrder: true,
    sampleUrgent: true,
    sampleIndex,
  } as never);
  await store.create("requirements", {
    orderId: order.id,
    stageId: "s",
    key: "sample_order",
    status: "done",
    value: JSON.stringify({
      status: "ordered",
      lines: [
        {
          itemId: "i",
          productId: "p",
          name: "Produto",
          variants: 1,
          quantity: 3,
          destination: sampleIndex === 10 ? "china" : "brazil",
        },
      ],
    }),
  } as never);
  await store.create("import_steps", {
    orderId: order.id,
    key: "container_empty",
    status: "submitted",
    submittedByUserId: supplier.id,
    submittedAt: new Date().toISOString(),
  } as never);
  const doc = await uploadDocument(
    supplier,
    new File([new Uint8Array([1, 2, 3])], "carga.pdf", {
      type: "application/pdf",
    }),
    { orderId: order.id, type: "import_step", visibility: "internal" },
  );
  return () =>
    flow.submitStep(supplier, order.id, "container_loaded", {
      documentId: doc.id,
    });
}

describe("carregamento da amostra emergencial", () => {
  it.each([6, 7, 8, 9])(
    "a que vai ao Brasil (nº %i) carrega sem a devolução da agência",
    async (index) => {
      const load = await urgentSample(index);
      await expect(load()).resolves.toBeTruthy();
    },
  );

  it("a que vai à agência na China continua a esperar a devolução", async () => {
    const load = await urgentSample(10);
    await expect(load()).rejects.toThrow("samples_return_required");
  });
});
