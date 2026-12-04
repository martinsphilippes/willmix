import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Agenda da certificação (dono, 04/12/2026, card H05; docs/CERTIFICATION.md,
 * "Agenda da certificação"): a Wellmix e a certificadora do pedido marcam e
 * veem os compromissos; o fornecedor não abre; o calendário recebe os eventos.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/cert-agenda");
const { certCalendarEvents } = await import("@/lib/purchase-calendar");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let supplier: User;
let ocp: User | undefined;
let order: Order;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
  ocp = users.find((u) => u.role === "ocp");
  const store = getStore();
  order = await store.create("orders", {
    number: 9201,
    requestId: "sem-solicitacao",
    customerId: null,
    supplierId: supplier.partyId,
    lineId: null,
    status: "PREPARATION",
    currentStageId: null,
    fobTotal: 0,
    fobCurrency: "USD",
    sellPrice: null,
    sellCurrency: "BRL",
    erpSyncStatus: "pending",
    erpNumber: null,
    agencyId: null,
    brokerId: null,
    ocpId: ocp?.partyId ?? null,
    shippingLineId: null,
    carrierId: null,
    closedAt: null,
    notes: null,
    operationMode: null,
    requestedByUserId: null,
  } as never);
});

describe("agenda da certificação", () => {
  it("a Wellmix marca; a certificadora do pedido vê; o fornecedor não abre", async () => {
    const row = await svc.addCertAppointment(admin, order.id, {
      kind: "lab_test",
      date: "2026-12-10",
      time: "09:30",
      place: " Laboratório X ",
      notes: null,
    });
    expect(row.status).toBe("scheduled");
    expect(row.place).toBe("Laboratório X");
    expect(await svc.certAgendaOf(admin, order)).toHaveLength(1);
    if (ocp) expect(await svc.certAgendaOf(ocp, order)).toHaveLength(1);
    expect(await svc.certAgendaOf(supplier, order)).toBeNull();
    await expect(
      svc.addCertAppointment(supplier, order.id, {
        kind: "audit",
        date: "2026-12-11",
        time: null,
        place: null,
        notes: null,
      }),
    ).rejects.toThrow();
  });

  it("recusa data ou hora fora do formato", async () => {
    await expect(
      svc.addCertAppointment(admin, order.id, {
        kind: "audit",
        date: "10/12/2026",
        time: null,
        place: null,
        notes: null,
      }),
    ).rejects.toThrow();
    await expect(
      svc.addCertAppointment(admin, order.id, {
        kind: "audit",
        date: "2026-12-10",
        time: "9h",
        place: null,
        notes: null,
      }),
    ).rejects.toThrow();
  });

  it("feito e cancelado; o calendário deixa o cancelado de fora", async () => {
    const extra = await svc.addCertAppointment(admin, order.id, {
      kind: "audit",
      date: "2026-12-01",
      time: null,
      place: null,
      notes: null,
    });
    const rows = (await svc.certAgendaOf(admin, order))!;
    const lab = rows.find((r) => r.kind === "lab_test")!;
    await svc.setCertAppointmentStatus(admin, lab.id, "cancelled");
    const fresh = (await svc.certAgendaOf(admin, order))!;
    const events = certCalendarEvents(
      fresh,
      new Map([[order.id, order]]),
      "2026-12-04",
    );
    expect(events).toHaveLength(1);
    expect(events[0].kind).toBe("cert");
    expect(events[0].state).toBe("late");
    await svc.setCertAppointmentStatus(admin, extra.id, "done");
    const done = certCalendarEvents(
      (await svc.certAgendaOf(admin, order))!,
      new Map([[order.id, order]]),
      "2026-12-04",
    );
    expect(done[0].state).toBe("done");
  });
});
