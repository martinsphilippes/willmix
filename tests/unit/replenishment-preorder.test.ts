import { describe, expect, it } from "vitest";
import {
  replenishmentDesiredDay,
  replenishmentPreOrder,
  replenishmentSchedule,
} from "@/lib/integrations/sankhya-orders-plan";

/*
 * Reposição vinda do Sankhya (dono, 11/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição vinda do Sankhya"): a Pre-order 1100 traz o fornecedor, as
 * datas, os containers e as condições; a data desejada e a programação são
 * a chegada na Wellmix (antes, a data do pedido e nenhuma programação).
 */
const row = {
  key: "121817",
  supplierCode: "67834",
  supplierName: " CHANGSHA YEEWIN COMPANY LTD. ",
  data: {
    track: "121817",
    mainKey: "1549615",
    orderedAt: "24112026 00:00:00",
    etd: "15012027 00:00:00",
    eta: "28022027 00:00:00",
    deliveryAt: "10032027 00:00:00",
    containers: "1",
    incoterm: "FOB",
    currency: "RMB PARA US$",
  },
};

describe("Pre-order 1100 na reposição", () => {
  it("lê o fornecedor, as datas, os containers e o preço do item", () => {
    const pre = replenishmentPreOrder(
      row,
      { doc: 1549615, price: 1.491, boxes: 189 },
      "party-1",
    );
    expect(pre).toEqual({
      track: "121817",
      nunota: "1549615",
      supplierCode: "67834",
      supplierName: "CHANGSHA YEEWIN COMPANY LTD.",
      supplierId: "party-1",
      orderedAt: "2026-11-24",
      etd: "2027-01-15",
      eta: "2027-02-28",
      deliveryAt: "2027-03-10",
      containers: 1,
      incoterm: "FOB",
      currency: "RMB PARA US$",
      unitPrice: 1.491,
      boxes: 189,
    });
    expect(replenishmentDesiredDay(pre)).toBe("2027-03-10");
  });

  it("programação de uma entrega na chegada na Wellmix", () => {
    const pre = replenishmentPreOrder(row, { doc: 1, price: null }, null);
    expect(replenishmentSchedule(378, pre)).toEqual({
      intervalDays: 0,
      firstDate: "2027-03-10",
      items: [{ index: 1, quantity: 378, expectedAt: "2027-03-10" }],
    });
  });

  it("sem a chegada, o ETA; sem datas, sem programação", () => {
    const noDelivery = replenishmentPreOrder(
      { ...row, data: { ...row.data, deliveryAt: null } },
      { doc: 1, price: null },
      null,
    );
    expect(replenishmentDesiredDay(noDelivery)).toBe("2027-02-28");
    const noDates = replenishmentPreOrder(
      { ...row, data: { track: "1" } },
      { doc: 1, price: null },
      null,
    );
    expect(replenishmentDesiredDay(noDates)).toBeNull();
    expect(replenishmentSchedule(10, noDates)).toBeNull();
    expect(noDates.containers).toBeNull();
  });
});
