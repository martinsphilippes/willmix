import { describe, expect, it } from "vitest";
import {
  orderFlowEntries,
  type OrderFlowInput,
} from "@/lib/services/flow-contribution";
import { openCertKeys } from "@/lib/services/import-flow";
import type { Order } from "@/lib/db/schema";

/*
 * Certificação (dono, 09/12/2026): as 511 pendências "Vincular a
 * certificadora (OCP)" estavam no passo e o "Todos no passo" mostrava 0,
 * porque o pedido só entrava na Certificação com um passo dela já gravado.
 * Agora entra pela mesma regra das Pendências, desde o primeiro passo.
 */
const AT = "2026-12-09T10:00:00.000Z";
const order = {
  id: "snk-t81856",
  number: 81856,
  status: "SHIPPING",
  held: null,
  createdAt: AT,
  updatedAt: AT,
} as unknown as Order;
const input = (certNeeded?: boolean): OrderFlowInput =>
  ({
    order,
    openRequirements: [],
    importSteps: [],
    track: null,
    receiving: null,
    items: [],
    downPayment: null,
    sampleOrder: null,
    milestones: [],
    views: null,
    ...(certNeeded === undefined ? {} : { certNeeded }),
  }) as unknown as OrderFlowInput;
const inCert = (i: OrderFlowInput) =>
  orderFlowEntries(i).some((e) => e.step === "order/certification");

describe("Certificação no Todos no passo, antes do primeiro passo gravado", () => {
  it("o primeiro passo (o selo, que pede vincular a certificadora) está aberto", () => {
    expect(openCertKeys(order, [], false)).toContain("cert_seal");
  });
  it("com a regra das Pendências, o pedido entra no passo", () => {
    expect(inCert(input(false))).toBe(true);
  });
  it("sem a informação (chamada antiga), segue como antes", () => {
    expect(inCert(input())).toBe(false);
  });
  it("pedido cancelado ou encerrado não entra", () => {
    expect(
      openCertKeys({ ...order, status: "CANCELLED" } as Order, [], false),
    ).toEqual([]);
  });
});
