import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): o
 * pedido inspecionado entra no Booking com a ação da Wellmix, que junta os
 * pedidos de um Supplier, porto e família em containers cheios e envia ao
 * agente de carga; só então o agente faz o booking, de todos de uma vez. A
 * amostra emergencial vai direto, por aéreo.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/freight-booking");
const flow = await import("@/lib/services/import-flow");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let supplier: User;
let agent: User;
let agentPartyId: string;
let productId: string;

/** Um dos documentos que o agente carrega com o booking. */
async function bookingDocument(user: User, orderId: string) {
  const { uploadDocument } = await import("@/lib/services/documents");
  const doc = await uploadDocument(
    user,
    new File([new Uint8Array([1, 2, 3])], "booking.pdf", {
      type: "application/pdf",
    }),
    { orderId, type: "import_step", visibility: "internal" },
  );
  return doc.id;
}

/** Packing List, Invoice e BL, cada um no seu campo. */
const bookingDocuments = async (user: User, orderId: string) => ({
  packingList: await bookingDocument(user, orderId),
  invoice: await bookingDocument(user, orderId),
  bl: await bookingDocument(user, orderId),
});

const VOYAGE = {
  carrier: "Armador",
  vessel: "Navio",
  voyage: "001E",
  etd: "2027-02-01",
  eta: "2027-03-18",
  cutoffAt: "2027-01-28",
};

/** Pedido de compra com o marco `milestone` aberto e `cartons` caixas. */
async function purchaseOrder(
  cartons: number,
  milestone = "booking",
  extra: Partial<Order> = {},
) {
  const store = getStore();
  const order = await store.create("orders", {
    number: await store.nextNumber("order_number"),
    requestId: null,
    customerId: "cliente-joao",
    supplierId: "fornecedor-a",
    status: "INSPECTION",
    currentStageId: null,
    flow: "supplier_request",
    importTerms: { portCode: "CNNGB" },
    ...extra,
  } as never);
  await store.create("order_items", {
    orderId: order.id,
    productId,
    name: "Produto teste",
    quantity: cartons * 10,
    unit: "UN",
  } as never);
  // O que o Supplier informou na Inspeção, já aprovado.
  await store.create("order_shipping", {
    orderId: order.id,
    status: "approved",
    address: "Rua 1, Ningbo",
    originPort: "NINGBO",
    destinationPort: "SANTOS",
    contactName: "Li Wei",
    contactEmail: "li@fabrica.test",
    contactPhone: "+86 1",
    cartons: null,
    boxes: null,
    totals: null,
    review: null,
  } as never);
  await store.create("order_milestones", {
    orderId: order.id,
    key: milestone,
    status: "active",
  } as never);
  return order;
}

beforeAll(async () => {
  const seeded = await seedDemo();
  const store = getStore();
  admin = seeded.users.find((u) => u.role === "admin")!;
  supplier = seeded.users.find((u) => u.partyId === "fornecedor-a")!;
  const party = await store.create("parties", {
    type: "logistics",
    name: "Agente de Carga Teste",
    active: true,
  } as never);
  agentPartyId = party.id;
  agent = await store.create("users", {
    email: "agente@carga.com",
    name: "Agente",
    role: "logistics",
    partyId: party.id,
    locale: "pt",
    passwordHash: "x",
    active: true,
    importerId: null,
    functions: [],
    screens: null,
    mustChangePassword: false,
  } as never);
  // 10 peças por caixa, 0,68 m³ por caixa: 100 caixas enchem um 40HC (68 m³).
  const product = await store.create("products", {
    name: "Produto teste",
    lineId: null,
    masterBoxQty: 10,
    cbm: 0.68,
    active: true,
  } as never);
  productId = product.id;
});

describe("Solicitação de Container", () => {
  let a: Order;
  let b: Order;
  let bookingId: string;

  it("a fila agrupa por Supplier, local, destino e categoria, com sugestão e oportunidade", async () => {
    a = await purchaseOrder(50);
    b = await purchaseOrder(49);
    const soon = await purchaseOrder(20, "pre-production");
    await getStore().create("production_tracks", {
      orderId: soon.id,
      inspectionScheduledAt: new Date(
        Date.now() + 2 * 86_400_000,
      ).toISOString(),
    } as never);
    const pool = await svc.bookingPool(admin);
    const group = pool.groups.find((g) =>
      g.candidates.some((c) => c.orderId === a.id),
    )!;
    expect(group.candidates.map((c) => c.orderId).sort()).toEqual(
      [a.id, b.id].sort(),
    );
    expect(group.possible).toBe(1);
    expect(group.suggestion?.orderIds.sort()).toEqual([a.id, b.id].sort());
    expect(group.prospects.map((p) => p.orderId)).toEqual([soon.id]);
    // A pendência da Wellmix: montar a solicitação do grupo.
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const task = (await pendingTasksFor(admin)).find(
      (t) => t.kind === "freight_booking",
    );
    expect(task?.link).toContain(svc.FREIGHT_BOOKING_PATH);
    expect(task?.link).toContain("?group=fornecedor-a");
    expect(task?.text?.values).toMatchObject({ orders: 2, containers: 1 });
    // O agente de carga não recebe.
    expect(
      (await pendingTasksFor(agent)).some((t) => t.kind === "freight_booking"),
    ).toBe(false);
  });

  it("o agente não faz o booking antes da solicitação", async () => {
    await expect(
      flow.submitStep(admin, a.id, "booking", { value: "X" }),
    ).rejects.toThrow("freight_booking_required");
  });

  it("recusa container abaixo de 98% e grava com os dois", async () => {
    await expect(
      svc.saveSeaBooking(admin, {
        orderIds: [a.id],
        logisticsId: agentPartyId,
        notes: null,
      }),
    ).rejects.toThrow("freight_booking_under_min");
    const saved = await svc.saveSeaBooking(admin, {
      orderIds: [a.id, b.id],
      logisticsId: agentPartyId,
      notes: "urgente",
    });
    bookingId = saved.id;
    expect(saved.status).toBe("draft");
    expect(saved.containers).toBe(1);
    // Fora da fila enquanto está na solicitação.
    const pool = await svc.bookingPool(admin);
    expect(
      pool.groups.flatMap((g) => g.candidates).some((c) => c.orderId === a.id),
    ).toBe(false);
    // Gravada, a pendência some.
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    expect(
      (await pendingTasksFor(admin)).some((t) => t.kind === "freight_booking"),
    ).toBe(false);
    // O agente ainda não vê o rascunho.
    expect(await svc.bookingDetail(agent, bookingId)).toBeNull();
  });

  it("enviada, o agente responde o booking de todos e a Wellmix valida", async () => {
    await svc.sendBooking(admin, bookingId);
    const order = await getStore().get("orders", a.id);
    expect(order?.logisticsId).toBe(agentPartyId);
    expect((await svc.bookingsFor(agent)).map((x) => x.id)).toContain(
      bookingId,
    );
    // A ficha do agente: uma por solicitação, sem valor nenhum.
    const seen = (await svc.bookingDetail(agent, bookingId))!;
    expect(seen.sheet).toMatchObject({
      orderNumbers: [a.number, b.number].sort((x, y) => x - y),
      loadingAddress: "Rua 1, Ningbo",
      contactName: "Li Wei",
      contactEmail: "li@fabrica.test",
      originPort: "NINGBO",
      destinationPort: "SANTOS",
      containers: 1,
      dangerousGoods: false,
    });
    expect(JSON.stringify(seen.sheet)).not.toMatch(/price|value|usd/i);
    // Os três documentos são obrigatórios (dono, 24/12/2026).
    const documents = await bookingDocuments(agent, a.id);
    const reply = {
      value: "BK-77",
      bookingDate: "2026-12-28",
      voyage: VOYAGE,
      documents,
    };
    await expect(
      svc.answerBooking(agent, bookingId, {
        ...reply,
        documents: { packingList: documents.packingList, bl: documents.bl },
      }),
    ).rejects.toThrow("freight_booking_document_required");
    // O Supplier vê a solicitação, mas não responde o booking.
    await expect(
      svc.answerBooking(supplier, bookingId, reply),
    ).rejects.toThrow();
    expect(await svc.answerBooking(agent, bookingId, reply)).toBe(2);
    expect((await svc.bookingDetail(agent, bookingId))?.booking).toMatchObject({
      carrier: "Armador",
      vessel: "Navio",
      voyage: "001E",
      packingListDocumentId: documents.packingList,
      invoiceDocumentId: documents.invoice,
      blDocumentId: documents.bl,
    });
    // O Supplier da carga vê tudo e abre os documentos; outro, não.
    const own = await svc.bookingDetail(supplier, bookingId);
    expect(own?.answer).toBe("BK-77");
    expect(own?.bookingDate).toBe("2026-12-28");
    const { canAccessDocument } = await import("@/lib/services/documents");
    const other = {
      ...supplier,
      id: "outro",
      partyId: "fornecedor-b",
    } as User;
    expect(await svc.bookingDetail(other, bookingId)).toBeNull();
    for (const documentId of Object.values(documents)) {
      const file = (await getStore().get("documents", documentId))!;
      expect(await canAccessDocument(supplier, file)).toBe(true);
      expect(await canAccessDocument(other, file)).toBe(false);
    }
    const detail = await svc.bookingDetail(admin, bookingId);
    expect(detail?.answer).toBe("BK-77");
    expect(detail?.allSubmitted).toBe(true);
    // Respondido, não cancela.
    await expect(svc.cancelBooking(admin, bookingId)).rejects.toThrow(
      "freight_booking_answered",
    );
    expect(await svc.reviewBooking(admin, bookingId, "validated", null)).toBe(
      2,
    );
    expect((await svc.bookingDetail(admin, bookingId))?.allValidated).toBe(
      true,
    );
  });

  it("sem agente escolhido, a Wellmix envia e responde o booking", async () => {
    const solo = await purchaseOrder(99);
    const saved = await svc.saveSeaBooking(admin, {
      orderIds: [solo.id],
      logisticsId: null,
      notes: null,
    });
    await svc.sendBooking(admin, saved.id);
    expect((await getStore().get("orders", solo.id))?.logisticsId ?? null).toBe(
      null,
    );
    expect(
      await svc.answerBooking(admin, saved.id, {
        value: "BK-W",
        bookingDate: "2026-12-22",
        voyage: VOYAGE,
        documents: await bookingDocuments(admin, solo.id),
      }),
    ).toBe(1);
    const step = (
      await getStore().list("import_steps", {
        filter: { orderId: solo.id, key: "booking" },
      })
    )[0];
    expect(step?.value).toBe("BK-W");
    expect(step?.containerCount).toBe(1);
  });

  it("o pedido fica na Solicitação de Container até a solicitação ser enviada", async () => {
    const { flowStepEntities } = await import("@/lib/services/flow");
    const order = await purchaseOrder(99);
    for (const key of ["contract", "down-payment", "inspection"])
      await getStore().create("order_milestones", {
        orderId: order.id,
        key,
        status: "done",
      } as never);
    const where = async () => {
      const found: string[] = [];
      for (const key of ["booking-selection", "booking"]) {
        const { entities } = await flowStepEntities(
          admin,
          { block: "production", key },
          { size: 500 },
        );
        if (entities.some((e) => e.order.id === order.id)) found.push(key);
      }
      return found;
    };
    expect(await where()).toEqual(["booking-selection"]);
    expect(await svc.bookingSelectionHref(admin, order)).toBe(
      `/app/production/booking-requests?q=${order.number}`,
    );
    const saved = await svc.saveSeaBooking(admin, {
      orderIds: [order.id],
      logisticsId: agentPartyId,
      notes: null,
    });
    expect(await where()).toEqual(["booking-selection"]);
    expect(await svc.bookingSelectionHref(admin, order)).toBe(
      `/app/production/booking-requests/${saved.id}`,
    );
    await svc.sendBooking(admin, saved.id);
    expect(await where()).toEqual(["booking"]);
    // Devolvida pelo agente: volta para a Seleção.
    await svc.declineBooking(agent, saved.id, "sem espaço no navio");
    expect(await where()).toEqual(["booking-selection"]);
  });

  it("o agente tem uma pendência por solicitação, com prazo, e o navio na resposta", async () => {
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const x = await purchaseOrder(50);
    const y = await purchaseOrder(49);
    const saved = await svc.saveSeaBooking(admin, {
      orderIds: [x.id, y.id],
      logisticsId: agentPartyId,
      notes: null,
    });
    await svc.sendBooking(admin, saved.id);
    const link = `/app/production/booking-requests/${saved.id}`;
    const mine = (await pendingTasksFor(agent)).filter(
      (t) =>
        t.link === link ||
        (t.stepKey === "booking" && [x.id, y.id].includes(t.orderId ?? "")),
    );
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ kind: "freight_answer", overdue: false });
    const days = (Date.parse(mine[0].dueAt!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(1.9);
    expect(days).toBeLessThanOrEqual(2);
    // Passou do prazo: avisa uma vez só.
    const later = new Date(Date.now() + 3 * 86_400_000);
    expect(await svc.notifyLateAnswers(later)).toBe(1);
    expect(await svc.notifyLateAnswers(later)).toBe(0);
    const documents = await bookingDocuments(agent, x.id);
    const reply = (voyage: typeof VOYAGE) =>
      svc.answerBooking(agent, saved.id, {
        value: "BK-N",
        bookingDate: null,
        voyage,
        documents,
      });
    await expect(reply({ ...VOYAGE, eta: "2027-01-30" })).rejects.toThrow(
      "freight_booking_voyage_eta",
    );
    await expect(reply({ ...VOYAGE, cutoffAt: "2027-02-02" })).rejects.toThrow(
      "freight_booking_voyage_cutoff",
    );
    await reply(VOYAGE);
    const row = async () =>
      (await svc.bookingRowsFor(agent)).find((r) => r.booking.id === saved.id)!;
    // Conferir a resposta é da Wellmix e também tem prazo (dono, 24/12/2026);
    // não conta como atraso do agente.
    expect(await row()).toMatchObject({
      answer: "review",
      value: "BK-N",
      dueAt: expect.any(String),
      overdue: false,
      booking: { vessel: VOYAGE.vessel, vesselEtd: VOYAGE.etd },
    });
    // Respondida, não devolve.
    await expect(
      svc.declineBooking(agent, saved.id, "sem espaço"),
    ).rejects.toThrow("freight_booking_answered");
    // Recusada num pedido só: volta a pendência, com o prazo de novo.
    await flow.validateStep(admin, x.id, "booking", "rejected", "data errada");
    expect(await row()).toMatchObject({
      answer: "answer",
      rejected: true,
      overdue: false,
    });
    expect((await row()).booking.overdueNotifiedAt).toBeNull();
  });

  it("não consegue reservar: volta à Wellmix, que troca a data e reenvia", async () => {
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const solo = await purchaseOrder(99);
    const saved = await svc.saveSeaBooking(admin, {
      orderIds: [solo.id],
      logisticsId: agentPartyId,
      notes: null,
    });
    await svc.sendBooking(admin, saved.id);
    await expect(
      svc.declineBooking(admin, saved.id, "sem espaço"),
    ).rejects.toThrow("freight_booking_not_found");
    await svc.declineBooking(agent, saved.id, "sem espaço no navio");
    // Sai do agente e fica com a Wellmix, com o motivo e a pendência.
    expect(await svc.bookingDetail(agent, saved.id)).toBeNull();
    const back = (await svc.bookingDetail(admin, saved.id))!.booking;
    expect(back).toMatchObject({
      status: "draft",
      declineReason: "sem espaço no navio",
      orderIds: [solo.id],
    });
    await svc.rebuildFreightBookingTasks();
    expect(
      (await pendingTasksFor(admin)).some(
        (t) =>
          t.kind === "freight_booking" &&
          t.link.endsWith(saved.id) &&
          t.title.includes("não consegue reservar"),
      ),
    ).toBe(true);
    // O portal não a reenvia sozinho.
    const { sweepFreightClosing } =
      await import("@/lib/services/freight-closing");
    await sweepFreightClosing();
    expect((await getStore().get("freight_bookings", saved.id))?.status).toBe(
      "draft",
    );
    await svc.setBookingAgent(admin, saved.id, agentPartyId, "2027-02-10");
    const again = await svc.sendBooking(admin, saved.id);
    expect(again).toMatchObject({ status: "sent", declinedAt: null });
    expect(again.sheet?.cargoReadyAt).toBe("2027-02-10");
  });

  /** A amostra validada: a retirada fechada no passo Amostra. */
  const validateSample = (orderId: string) =>
    getStore().create("import_steps", {
      orderId,
      key: "samples_picked",
      status: "submitted",
      value: "2026-12-24",
    } as never);

  it("amostra não validada: fora do Booking e da Solicitação de Container (dono, 24/12/2026)", async () => {
    const store = getStore();
    const urgent = await purchaseOrder(3, "booking", {
      sampleUrgent: true,
      sampleOrder: true,
      logisticsId: agentPartyId,
    } as Partial<Order>);
    const normal = await purchaseOrder(3, "booking", {
      sampleOrder: true,
    } as Partial<Order>);
    const queued = async () =>
      (await svc.bookingPool(admin)).groups
        .flatMap((g) => g.candidates)
        .map((c) => c.orderId);
    expect(await queued()).not.toContain(normal.id);
    expect((await svc.bookingReleasedIds([urgent])).size).toBe(0);
    // A solicitação enviada pela regra de antes volta: sai do agente.
    const early = await store.create("freight_bookings", {
      number: 9_001,
      mode: "air",
      status: "sent",
      logisticsId: agentPartyId,
      orderIds: [urgent.id],
      lines: [],
    } as never);
    expect(await svc.ensureAirBookings()).toBe(0);
    expect((await store.get("freight_bookings", early.id))?.status).toBe(
      "cancelled",
    );
    // Validadas: a normal entra na fila; a emergencial é liberada.
    await validateSample(urgent.id);
    await validateSample(normal.id);
    for (const o of [urgent, normal]) {
      const [row] = await store.list("order_milestones", {
        filter: { orderId: o.id, key: "booking" },
      });
      if (!row)
        await store.create("order_milestones", {
          orderId: o.id,
          key: "booking",
          status: "active",
        } as never);
    }
    expect(await queued()).toContain(normal.id);
    expect(await svc.ensureAirBookings()).toBe(1);
    expect((await svc.bookingReleasedIds([urgent])).has(urgent.id)).toBe(true);
  });

  it("amostra emergencial: solicitação aérea direto ao agente", async () => {
    const urgent = await purchaseOrder(1, "booking", {
      sampleUrgent: true,
      sampleOrder: true,
      logisticsId: agentPartyId,
    } as Partial<Order>);
    await validateSample(urgent.id);
    expect(await svc.ensureAirBookings()).toBe(1);
    // Uma vez só.
    expect(await svc.ensureAirBookings()).toBe(0);
    const air = (await svc.bookingsFor(agent)).find((x) =>
      x.orderIds.includes(urgent.id),
    )!;
    expect(air.mode).toBe("air");
    expect(air.status).toBe("sent");
    // Pelo passo do pedido também: sem os documentos, não responde.
    await expect(
      flow.submitStep(agent, urgent.id, "booking", { value: "AWB-1" }),
    ).rejects.toThrow("freight_booking_document_required");
    // Por aéreo não há navio: a companhia e o voo.
    await svc.answerBooking(agent, air.id, {
      value: "AWB-1",
      bookingDate: null,
      voyage: { ...VOYAGE, vessel: null },
      documents: await bookingDocuments(agent, urgent.id),
    });
  });

  it("amostra emergencial de teste: vai ao agente como a real", async () => {
    const test = await purchaseOrder(2, "booking", {
      sampleUrgent: true,
      sampleOrder: true,
      portalOnly: true,
      logisticsId: agentPartyId,
    } as Partial<Order>);
    await validateSample(test.id);
    expect(await svc.ensureAirBookings()).toBe(1);
    expect(
      (await svc.bookingsFor(agent)).some((x) => x.orderIds.includes(test.id)),
    ).toBe(true);
  });
});
