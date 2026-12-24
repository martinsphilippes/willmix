import { describe, expect, it } from "vitest";
import {
  orderFlowEntries,
  type OrderFlowInput,
} from "@/lib/services/flow-contribution";
import type { ImportStep, Order } from "@/lib/db/schema";

/*
 * Pedido no passo só com o marco (dono, 18/12/2026; docs/FLOW_MENU.md): com
 * o contrato e o sinal resolvidos, o pedido na Pré-produção aparecia em
 * Booking, Presença de carga e Canal. Agora cada passo do embarque e do
 * desembaraço espera o marco dele, ou alguém ter começado o passo.
 */
const AT = "2026-12-18T14:48:58.352Z";
const order = {
  id: "o1",
  number: 10000024,
  status: "INSPECTION",
  flow: "supplier_request",
  incoterm: "FOB",
  supplierId: "s1",
  held: false,
  createdAt: AT,
  updatedAt: AT,
} as unknown as Order;
const milestone = (key: string, status: string) => ({
  key,
  status,
  startedAt: status === "waiting" ? null : AT,
  dueAt: null,
});
const done = [
  "new-order",
  "contract",
  "certification",
  "art-material",
  "down-payment",
  "art",
].map((k) => milestone(k, "done"));
const input = (
  active: string[],
  importSteps: Partial<ImportStep>[] = [],
): OrderFlowInput =>
  ({
    order,
    openRequirements: [],
    importSteps,
    track: null,
    receiving: null,
    items: [],
    downPayment: null,
    sampleOrder: null,
    milestones: [...done, ...active.map((k) => milestone(k, "active"))],
    views: null,
  }) as unknown as OrderFlowInput;
const importSteps = (i: OrderFlowInput) => [
  ...new Set(
    orderFlowEntries(i)
      .filter((e) => e.item.kind === "import")
      .map((e) => e.step),
  ),
];

describe("pedido no passo só com o marco (dono, 18/12/2026)", () => {
  it("na Pré-produção: fora de Booking, Presença de carga e Canal", () => {
    const steps = importSteps(input(["pre-production"]));
    expect(steps).not.toContain("production/booking");
    expect(steps).not.toContain("delivery/cargo-presence");
    expect(steps).not.toContain("delivery/channel");
  });

  it("com o marco Booking: entra em Booking, ainda fora do desembaraço", () => {
    const steps = importSteps(input(["booking"]));
    expect(steps).toContain("production/booking");
    expect(steps).not.toContain("delivery/cargo-presence");
    expect(steps).not.toContain("delivery/channel");
  });

  it("com o marco Desembaraço: Presença de carga e Canal", () => {
    const steps = importSteps(input(["customs"]));
    expect(steps).toContain("delivery/cargo-presence");
    expect(steps).toContain("delivery/channel");
  });

  it("passo já começado por alguém continua na lista antes do marco", () => {
    const steps = importSteps(
      input(
        ["pre-production"],
        [{ id: "i1", orderId: "o1", key: "booking", status: "submitted" }],
      ),
    );
    expect(steps).toContain("production/booking");
    expect(steps).not.toContain("delivery/channel");
  });

  // Solicitação de Container é um passo à parte (dono, 23/12/2026).
  it("sem a solicitação enviada: na Solicitação de Container, fora do Booking", () => {
    const steps = (i: OrderFlowInput) =>
      orderFlowEntries(i)
        .map((e) => e.step)
        .filter((s) => s.startsWith("production/booking"));
    const held = { ...input(["booking"]), bookingHeld: true };
    expect(steps(held)).toEqual(["production/booking-selection"]);
    expect(steps({ ...held, bookingHeld: false })).toEqual([
      "production/booking",
    ]);
    // Antes do marco, em nenhum dos dois.
    expect(steps({ ...input(["pre-production"]), bookingHeld: true })).toEqual(
      [],
    );
    // Booking já respondido por fora da solicitação: segue no Booking.
    const answered = input(
      ["booking"],
      [{ id: "i1", orderId: "o1", key: "booking", status: "submitted" }],
    );
    expect(steps({ ...answered, bookingHeld: true })).toEqual([
      "production/booking",
    ]);
  });
});
