import { actorOf } from "../helpers/actor";
import type { Order, User } from "@/lib/db/schema";
import { approveMilestones } from "../helpers/approvals";
import { completeCertification } from "../helpers/certification";
import {
  fillInspectionSheet,
  sendOrderShipping,
} from "../helpers/inspection-sheet";
import { completeMilestonesBefore } from "../helpers/milestones";
import {
  bookSheet,
  CERT_LINE,
  doc,
  familyOf,
  LINE,
  partyId,
  pdf,
  png,
  store,
  TEST_LABEL,
  type World,
} from "./world";

/*
 * O caminho de um pedido, passo a passo, pelos serviços de verdade: cada
 * função leva o artefato um pouco adiante e o cenário para onde a pendência
 * interessa (docs/CARGA_TESTE.md).
 */

export interface BookOptions {
  /** Quem é o Supplier do book. */
  supplier?: "trading" | "supplier" | "factory";
  line?: string;
  names?: string[];
}

export async function openBook(w: World, title: string, o: BookOptions = {}) {
  const db = await store();
  const lots = await import("@/lib/services/booking-lots");
  const line = o.line ?? LINE;
  const lot = await lots.createBookingLotFromSheet(
    w.admin,
    bookSheet(title, o.names ?? [`Copo ${title}`, `Jarra ${title}`]),
  );
  await db.update("booking_lots", lot.id, {
    partnerId: partyId(o.supplier ?? "trading"),
    supplierId: partyId("factory"),
    familyCode: familyOf(line),
    productLineCode: "1",
    productLineName: `${TEST_LABEL} Linha`,
  });
  // A planilha casa a fábrica pelo nome; fotos: uma por item.
  const { uploadDocument } = await import("@/lib/services/documents");
  const items = (
    await db.list("booking_items", { filter: { lotId: lot.id } })
  ).sort((a, b) => a.position - b.position);
  for (const item of items) {
    const photo = await uploadDocument(w.admin, png(), {
      type: "photo",
      visibility: "internal",
    });
    await db.update("booking_items", item.id, { photoDocumentId: photo.id });
  }
  if (o.supplier === "factory") {
    const { setFactoryAuthorization } =
      await import("@/lib/services/supplier-primacy");
    await setFactoryAuthorization(w.admin, {
      partyId: partyId("factory"),
      scope: "book",
      refId: lot.id,
      on: true,
    });
  }
  return { lotId: lot.id, items };
}

export async function closedBook(w: World, title: string, o: BookOptions = {}) {
  const { lotId, items } = await openBook(w, title, o);
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  const lots = await import("@/lib/services/booking-lots");
  await setBookingItemsNcm(
    w.admin,
    items.map((i) => i.id),
    "7013.37.00",
  );
  await lots.closeBookingLot(w.admin, lotId);
  return { lotId, items };
}

/** Pre-orders do book, uma por item, esperando o fornecedor. */
export async function preOrders(w: World, title: string, o: BookOptions = {}) {
  const { items } = await closedBook(w, title, o);
  const svc = await import("@/lib/services/supplier-requests");
  const out = [];
  for (const item of items)
    out.push(
      await svc.openSupplierRequest(w.admin, {
        itemId: item.id,
        alternativeIds: [],
        quantity: null,
        needs: null,
        searchQuery: null,
      }),
    );
  return { requests: out, items, supplier: w.ext[o.supplier ?? "trading"] };
}

export async function answered(w: World, title: string, o: BookOptions = {}) {
  const r = await preOrders(w, title, o);
  const svc = await import("@/lib/services/supplier-requests");
  for (const [i, request] of r.requests.entries())
    await svc.answerSupplierRequest(r.supplier, request.id, {
      canDo: "yes",
      price: 1.1 + i / 10,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
  return r;
}

/** Amostragem: `open` (a enviar), `sent` (a validar). */
export async function sampling(
  w: World,
  title: string,
  until: "open" | "sent" | "rejected",
  o: BookOptions = {},
) {
  const r = await answered(w, title, o);
  const db = await store();
  const s = await import("@/lib/services/supplier-request-sampling");
  for (const request of r.requests) {
    await s.setSupplierRequestSamplingNeed(w.admin, request.id, "yes" as never);
    void db;
    if (until === "open") continue;
    await s.addSamplingFile(r.supplier, request.id, {
      file: png(),
      uploadedFileId: null,
    });
    await s.submitSampling(r.supplier, request.id, null);
    if (until === "rejected")
      await s.reviewSampling(
        w.admin,
        request.id,
        "reject" as never,
        "Cor diferente do combinado: envie outra amostra.",
      );
  }
  return r;
}

export async function approvedRequests(
  w: World,
  title: string,
  o: BookOptions = {},
) {
  const r = await answered(w, title, o);
  const svc = await import("@/lib/services/supplier-requests");
  for (const request of r.requests)
    await svc.decideSupplierRequest(w.admin, request.id, "approved", null);
  return r;
}

/** Aprovadas e com o produto cadastrado (o produto sai de teste). */
export async function withProducts(
  w: World,
  title: string,
  o: BookOptions = {},
) {
  const r = await approvedRequests(w, title, o);
  const product = await import("@/lib/services/supplier-request-product");
  for (const [i, request] of r.requests.entries())
    await product.createProductFromRequest(w.admin, request.id, {
      name: `${TEST_LABEL} ${(o.names ?? [`Copo ${title}`, `Jarra ${title}`])[i]}`,
      lineId: o.line ?? LINE,
      itemIds: [r.items[i].id],
    });
  return r;
}

export const requirementsOf = async (orderId: string) =>
  (await store()).list("requirements", { filter: { orderId } });

async function submit(
  user: User,
  orderId: string,
  key: string,
  input: { value?: string; file?: File },
) {
  const engine = await import("@/lib/workflow/engine");
  const req = (await requirementsOf(orderId)).find((r) => r.key === key);
  if (!req || req.status === "done") return;
  const documentId = input.file
    ? await doc(
        user,
        orderId,
        { requirementId: req.id, type: "attachment", visibility: undefined },
        input.file,
      )
    : undefined;
  await engine.submitRequirement(await actorOf(user, req.id), req.id, {
    value: input.value ?? null,
    documentId,
  });
}

/** Onde o pedido para. A ordem é a do caminho. */
export const STOPS = [
  "created",
  "samples-decided",
  "signed",
  "packaging",
  "packaging-approved",
  "taken",
  "art",
  "art-downloaded",
  "ready",
  "down-payment",
  "started",
  "inspection-sent",
  "inspected",
  "booking-released",
  "booking-sent",
  "booking-answered",
  "booking-validated",
  "at-factory",
  "empty",
  "loaded",
  "load-checked",
  "sealed",
  "packing-list",
  "invoice",
  "shipped",
] as const;
export type Stop = (typeof STOPS)[number];

export interface OrderOptions extends BookOptions {
  /** Aceita o pedido de amostras (padrão: sem amostras). */
  samples?: boolean;
  /** Prazo que faz o sinal: sem ele, conta corrente. */
  downPayment?: boolean;
  patch?: Partial<Order>;
}

export async function orderAt(
  w: World,
  title: string,
  stop: Stop,
  o: OrderOptions = {},
): Promise<Order> {
  const db = await store();
  const supplier = w.ext[o.supplier ?? "trading"];
  const past = (s: Stop) => STOPS.indexOf(stop) >= STOPS.indexOf(s);
  const { requests } = await withProducts(w, title, o);
  const po = await import("@/lib/services/purchase-order");
  const terms = await import("@/lib/services/supplier-terms");
  await terms.saveSupplierPaymentTerms(w.admin, supplier.partyId!, {
    terms: o.downPayment
      ? [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ]
      : [{ percent: 100, base: "delivered", days: 60 }],
    note: null,
  });
  const created = await po.createPurchaseOrder(
    w.admin,
    requests.map((r) => ({ requestId: r.id, quantity: null })),
    { importTerms: { portCode: "CNNGB" } as never },
  );
  const id = created.id;
  const done = async () => {
    const { flushMilestoneSync } =
      await import("@/lib/services/order-milestones");
    await flushMilestoneSync();
    return (await db.get("orders", id))!;
  };
  await db.update("orders", id, {
    ocpId: o.line === CERT_LINE ? partyId("ocp") : null,
    brokerId: partyId("broker"),
    comexId: partyId("comex"),
    ...o.patch,
  });
  const items = await db.list("order_items", { filter: { orderId: id } });
  if (!past("samples-decided")) return done();

  const samples = await import("@/lib/services/sample-order");
  if (o.samples) {
    const d = await samples.decideSampleOrder(w.admin, id, {
      status: "ordered",
    });
    if (!past("signed")) return done();
    await samples.acceptSampleOrder(supplier, id, {
      name: supplier.name,
      agree: true,
      hash: d.hash,
    });
  } else await samples.decideSampleOrder(w.admin, id, { status: "none" });
  if (!past("signed")) return done();
  const signature = await import("@/lib/services/order-signature");
  const view = (await signature.getOrderSignatureView(supplier, id))!;
  await signature.signOrderDocument(supplier, id, {
    name: supplier.name,
    agree: true,
    hash: view.hash,
    signedFile: pdf("contrato.pdf"),
  });
  if (!past("packaging")) return done();

  for (const item of items) {
    await submit(supplier, id, `die_cut__${item.id}`, { file: pdf("die.pdf") });
    await submit(supplier, id, `hd_photo__${item.id}`, { file: png("hd.png") });
    await submit(supplier, id, `lead_time_confirmed__${item.id}`, {
      value: "30",
    });
  }
  if (!past("packaging-approved")) return done();
  await approveMilestones(w.admin, id);
  if (!past("taken")) return done();
  const { setOrderAgency } = await import("@/lib/services/agency-lock");
  const { flushMilestoneSync } =
    await import("@/lib/services/order-milestones");
  await setOrderAgency((await db.get("orders", id))!, partyId("agency"));
  await flushMilestoneSync();
  if (!past("art")) return done();
  for (const item of items)
    await submit(w.ext.agency, id, `art__${item.id}`, {
      file: pdf("arte.pdf"),
    });
  if (o.line === CERT_LINE) await certify(w, id);
  if (!past("art-downloaded")) return done();
  const { noteArtworkDownload } = await import("@/lib/services/art-download");
  for (const r of await requirementsOf(id))
    if (/^art(_final)?__/.test(r.key) && r.status === "done" && r.documentId)
      await noteArtworkDownload(supplier, r.documentId);
  if (!past("ready")) return done();
  const gates = await import("../helpers/product-gates");
  await gates.readyOrderProducts(w.admin, id);
  await approveMilestones(w.admin, id);
  await approveMilestones(w.admin, id);
  if (!past("down-payment")) return done();
  if (o.downPayment) return done();
  if (!past("started")) return done();
  const production = await import("@/lib/services/production");
  await production.acknowledgeProductionStart(supplier, id);
  if (!past("inspection-sent")) return done();
  const sheet = await import("@/lib/services/inspection-sheet");
  await fillInspectionSheet(supplier, id);
  await sheet.submitInspectionSheet(supplier, id);
  await sendOrderShipping(supplier, id);
  if (!past("inspected")) return done();
  await sendOrderShipping(supplier, id, w.admin);
  await sheet.reviewInspectionSheet(
    w.admin,
    id,
    items.map((i) => i.id),
    "approved",
    null,
  );
  if (!past("booking-released")) return done();
  return shipment(w, id, supplier, past, done);
}

/** Certificação do pedido: memorial, certificado e selo na arte. */
export async function certify(w: World, id: string) {
  const engine = await import("@/lib/workflow/engine");
  for (const r of await requirementsOf(id))
    if (r.key.startsWith("cert_memorial_item__") && r.status !== "done")
      await engine.submitRequirement(await actorOf(w.admin, r.id), r.id, {
        value: "sent",
        memorial: true,
      });
  for (const r of await requirementsOf(id))
    if (r.key.startsWith("certificate__") && r.status !== "done")
      await engine.submitRequirement(w.ext.ocp, r.id, {
        value: "INM-TESTE",
        documentId: await doc(w.ext.ocp, id, {
          requirementId: r.id,
          type: "attachment",
          visibility: undefined,
        }),
      });
  await completeCertification(w.admin, id);
}

async function shipment(
  w: World,
  id: string,
  supplier: User,
  past: (s: Stop) => boolean,
  done: () => Promise<Order>,
) {
  const db = await store();
  const flow = await import("@/lib/services/import-flow");
  const booking = await import("@/lib/services/freight-booking");
  const agent = w.ext.logistics;
  // Solicitação enviada ao agente: container fechado entra pronto.
  const [place] = await db.list("order_shipping", { filter: { orderId: id } });
  const request = await db.create("freight_bookings", {
    number: await db.nextNumber("freight_booking_number"),
    mode: "sea",
    status: past("booking-sent") ? "sent" : "draft",
    supplierId: supplier.partyId,
    // Como a solicitação de verdade: os portos, o local e a prontidão.
    originPort: place?.originPort ?? "NINGBO",
    destinationPort: place?.destinationPort ?? null,
    loadingAddress: place?.address ?? null,
    cargoReadyAt: await booking.orderReadyDate(id),
    logisticsId: agent.partyId,
    containerCode: "40HC",
    containers: 1,
    totalCbm: 67,
    orderIds: [id],
    lines: [],
    shares: null,
    notes: `${TEST_LABEL} solicitação de container`,
    createdByUserId: null,
    sentAt: past("booking-sent") ? new Date().toISOString() : null,
    sentByUserId: null,
    cancelledAt: null,
    cancelledByUserId: null,
  } as never);
  if (!past("booking-sent")) return done();
  await db.update("orders", id, { logisticsId: agent.partyId });
  if (!past("booking-answered")) return done();
  await booking.answerBooking(agent, request.id, {
    value: "BK-TESTE",
    bookingDate: null,
    voyage: {
      carrier: "Armador teste",
      vessel: "Navio teste",
      voyage: "001E",
      etd: "2027-02-01",
      eta: "2027-03-18",
    },
    documents: {
      bl: await doc(agent, id),
    },
  });
  if (!past("booking-validated")) return done();
  await booking.reviewBooking(w.admin, request.id, "validated", null);
  if (!past("at-factory")) return done();
  const today = new Date().toISOString().slice(0, 10);
  await flow.submitStep(supplier, id, "container_at_factory", { value: today });
  if (!past("empty")) return done();
  await flow.submitStep(supplier, id, "container_empty", {
    documentId: await doc(supplier, id, { visibility: undefined }),
  });
  if (!past("loaded")) return done();
  await flow.submitStep(supplier, id, "container_loaded", {
    value: "Carga completa, sem avarias",
    documentId: await doc(supplier, id, { visibility: undefined }),
  });
  if (!past("load-checked")) return done();
  await flow.validateStep(w.admin, id, "container_loaded", "validated", null);
  if (!past("sealed")) return done();
  await flow.submitStep(supplier, id, "container_sealed", {
    value: "MSCU1234567",
    documentId: await doc(supplier, id, { visibility: undefined }),
  });
  const docs = await import("@/lib/services/shipping-docs");
  let view = (await docs.shippingDocsView(supplier, id))!;
  await docs.addLoad(
    supplier,
    id,
    view.load.map((l) => ({
      itemId: (l as unknown as { itemId: string }).itemId,
      cartons: l.expected ?? 1,
    })),
  );
  if (!past("packing-list")) return done();
  view = (await docs.shippingDocsView(supplier, id))!;
  await docs.submitPackingList(supplier, id, {
    lines: view.suggestion,
    documentId: null,
  });
  if (!past("invoice")) return done();
  view = (await docs.shippingDocsView(supplier, id))!;
  await docs.submitInvoice(supplier, id, {
    number: "INV-TESTE",
    lines: view.docs.packing_list!.lines,
    documentId: await doc(supplier, id, {
      type: "attachment",
      visibility: "supplier",
    }),
    currency: null,
  });
  if (!past("shipped")) return done();
  await flow.submitStep(supplier, id, "container_at_port", { value: today });
  view = (await docs.shippingDocsView(w.admin, id))!;
  await docs.submitBl(w.admin, id, {
    number: "BL-TESTE",
    containerNumber: "MSCU1234567",
    lines: view.suggestion,
    documentId: await doc(w.admin, id, {
      type: "attachment",
      visibility: "supplier",
    }),
  });
  return done();
}

/** Pedido já navegando, levado pelos marcos até a parte da Entrega. */
export async function orderBefore(
  w: World,
  title: string,
  milestone: Parameters<typeof completeMilestonesBefore>[1],
  o: OrderOptions = {},
) {
  const order = await orderAt(w, title, "shipped", o);
  await completeMilestonesBefore(order.id, milestone);
  return (await (await store()).get("orders", order.id))!;
}
