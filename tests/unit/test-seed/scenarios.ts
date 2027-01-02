import { actorOf } from "../helpers/actor";
import type { Order, User } from "@/lib/db/schema";
import { approveMilestones } from "../helpers/approvals";
import { sheetFor } from "../quote-sheet-fixture";
import {
  approvedRequests,
  answered,
  certify,
  closedBook,
  openBook,
  orderAt,
  orderBefore,
  preOrders,
  requirementsOf,
  sampling,
  withProducts,
} from "./stages";
import {
  bookSheet,
  CERT_LINE,
  doc,
  LINE,
  partyId,
  pdf,
  png,
  store,
  TEST_LABEL,
  type World,
} from "./world";

/*
 * Os cenários da carga de teste (docs/CARGA_TESTE.md): cada um deixa um
 * artefato parado onde alguém tem algo a fazer. Uma chave, uma cadeia: tudo
 * o que o cenário cria anda junto. O teste `test-seed-coverage` confere que
 * todo perfil tem pendência.
 */
type Scenario = (w: World) => Promise<unknown>;

const day = (n: number) =>
  new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Produto do catálogo de teste, pronto (com fornecedor e preço). */
async function catalogProduct(
  w: World,
  name: string,
  extra: Record<string, unknown> = {},
) {
  const { PRODUCT_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
  const { uploadDocument } = await import("@/lib/services/documents");
  const db = await store();
  const photo = await uploadDocument(w.admin, png(), {
    type: "photo",
    visibility: "internal",
  });
  const product = await db.create("products", {
    ...PRODUCT_EXTRA_DEFAULTS,
    name: `${TEST_LABEL} ${name}`,
    sku: `TST-${name
      .normalize("NFD")
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 12)
      .toUpperCase()}`,
    lineId: LINE,
    supplierId: partyId("trading"),
    active: true,
    ncm: "7013.37.00",
    material: "Vidro",
    color: "Transparente",
    moq: 500,
    price: 2.1,
    currency: "USD",
    masterBoxQty: 24,
    netWeightKg: 0.45,
    grossWeightKg: 0.52,
    boxLengthCm: 60,
    boxWidthCm: 40,
    boxHeightCm: 35,
    cbm: 0.084,
    primaryPhotoDocumentId: photo.id,
    ...extra,
  } as never);
  await db.update("documents", photo.id, { productId: product.id });
  await db.create("product_photos", {
    productId: product.id,
    documentId: photo.id,
    kind: "original",
    isPrimary: true,
  } as never);
  return product;
}

/** Encomenda do cliente de teste já na fila da compra. */
async function demand(w: World, name: string, quantity = 1000) {
  const requests = await import("@/lib/services/requests");
  const product = await catalogProduct(w, name);
  const r = await requests.createRequest(w.ext.customer, {
    customerId: w.ext.customer.partyId!,
    productId: product.id,
    productName: product.name,
    description: "Encomenda de teste",
    quantity,
    unit: "un",
  });
  const request = (await (await store()).get("requests", r.id))!;
  return { product, request };
}

async function quote(w: World, name: string) {
  const db = await store();
  const strategy = await import("@/lib/services/purchase-strategy");
  const { product, request } = await demand(w, name);
  const decision = await strategy.chooseStrategy(w.admin, {
    demandIds: [request.id],
    choice: "quote",
    note: null,
  });
  await strategy.decideStrategy(w.team.purchasing_director, decision.id, {
    approve: true,
    note: null,
  });
  const fresh = (await db.get("purchase_decisions", decision.id))!;
  return { product, request, quoteId: fresh.quoteId! };
}

const quoteAnswer = (productId: string, unitPrice: number) => ({
  decline: false,
  prices: [{ productId, unitPrice }],
  currency: "USD",
  incoterm: "FOB",
  leadTimeDays: 40,
  port: "Ningbo",
  moq: 500,
  note: null,
  // Código próprio por produto: o mesmo código em dois vira alerta.
  sheets: [
    sheetFor(productId, {
      factoryItemCode: `JR-${productId.slice(0, 6).toUpperCase()}`,
    }),
  ],
});

/** Os três convidados respondem: abre a rodada do preço campeão. */
async function quoteProposal(w: World, name: string) {
  const q = await quote(w, name);
  const quotes = await import("@/lib/services/purchase-quote");
  const rounds = await import("@/lib/services/quote-round");
  const db = await store();
  const invited = await db.list("purchase_quote_responses", {
    filter: { quoteId: q.quoteId },
  });
  const who = [w.ext.trading, w.ext.supplier, w.ext.factory].filter((u) =>
    invited.some((r) => r.supplierId === u.partyId),
  );
  const price = [2.1, 1.95, 2.2];
  for (const [i, user] of who.entries())
    await quotes.answerQuote(
      user,
      q.quoteId,
      quoteAnswer(q.product.id, price[i]),
    );
  const load = async () => ({
    quote: (await db.get("purchase_quotes", q.quoteId))!,
    responses: await db.list("purchase_quote_responses", {
      filter: { quoteId: q.quoteId },
    }),
  });
  let now = await load();
  if (!now.quote.round) {
    await rounds.advanceQuote(now.quote, now.responses);
    now = await load();
  }
  if (now.quote.round?.stage !== "proposal")
    throw new Error(`rodada: ${now.quote.round?.stage}`);
  return { ...q, who };
}

/** A rodada respondida: `accept` diz quem aceita o preço campeão. */
async function quoteSettled(
  w: World,
  name: string,
  accept: boolean,
  stage: string,
) {
  const q = await quoteProposal(w, name);
  const rounds = await import("@/lib/services/quote-round");
  const db = await store();
  for (const user of q.who) {
    const [r] = await db.list("purchase_quote_responses", {
      filter: { quoteId: q.quoteId, supplierId: user.partyId! },
    });
    if (r.proposal?.items.every((i) => i.own)) continue;
    await rounds.answerQuoteProposal(user, q.quoteId, [
      {
        productId: q.product.id,
        decision: accept ? "accept" : "reject",
        price: null,
      },
    ]);
  }
  const after = (await db.get("purchase_quotes", q.quoteId))!;
  if (after.round?.stage !== stage)
    throw new Error(`rodada: ${after.round?.stage}, esperado ${stage}`);
}

/** Venda pela Wellmix para o cliente de teste. */
async function sale(
  w: World,
  names: string[],
  photos: Array<string | null> = [],
) {
  const { createRequestBatch } = await import("@/lib/services/requests");
  return createRequestBatch(
    w.admin,
    {
      customerId: w.ext.customer.partyId!,
      deadline: null,
      notes: null,
      requestedForUserId: w.ext.customer.id,
      orderTerms: {
        operationType: "ts",
        carrierCaller: "wellmix",
        redispatchRequired: false,
      } as never,
    },
    names.map((name, i) => ({
      productId: null,
      productName: `${TEST_LABEL} ${name}`,
      description: name,
      specification: null,
      quantity: 500,
      unit: "un",
      sourcingDemand: false,
      ...(photos[i] ? { wantedPhotoId: photos[i] } : {}),
    })),
  );
}

async function demandBook(w: World, name: string) {
  const { uploadDocument } = await import("@/lib/services/documents");
  const demands = await import("@/lib/services/demand-book");
  const { demandKeyOf } = await import("@/lib/demand-book");
  const photo = await uploadDocument(w.admin, png(), {
    type: "photo",
    visibility: "internal",
  });
  const [request] = await sale(w, [name], [photo.id]);
  const lot = (await demands.syncDemandBook(w.admin, demandKeyOf(request)))!;
  const { TEST_FAMILY_CODE } = await import("@/lib/test-seed/base");
  return { request, lot, family: TEST_FAMILY_CODE };
}

async function gpBook(w: World, title: string, send: boolean) {
  const partner = await import("@/lib/services/booking-partner");
  const { TEST_FAMILY_CODE } = await import("@/lib/test-seed/base");
  const db = await store();
  const lot = await partner.launchPartnerBooking(
    w.ext.gp,
    bookSheet(title, [`Caneca ${title}`, `Prato ${title}`]),
    { familyCode: TEST_FAMILY_CODE },
  );
  for (const item of await db.list("booking_items", {
    filter: { lotId: lot.id },
  })) {
    const gp = await import("@/lib/services/gp-book");
    await gp.setGpItemArt(w.ext.gp, item.id, png("arte.png"));
  }
  if (send) await partner.sendPartnerBooking(w.ext.gp, lot.id);
  return lot;
}

/** Pedido entregue, com a contagem que dá divergência. */
async function divergence(w: World, title: string) {
  const db = await store();
  const receiving = await import("@/lib/services/receiving");
  const order = await orderBefore(w, title, "delivery");
  const items = await db.list("order_items", { filter: { orderId: order.id } });
  await receiving.saveCounts(
    w.team.quality,
    order.id,
    items.map((i, n) => ({
      orderItemId: i.id,
      received: n ? i.quantity : i.quantity - 40,
      damaged: 0,
      note: n ? null : "Faltaram peças na contagem de teste",
    })),
  );
  const lots = await db.list("divergence_lots", {
    filter: { orderId: order.id },
  });
  return { order, lot: lots[0] };
}

/** Produto com saldo no Brasil (container chegado). */
async function inStock(w: World, name: string, quantity: number) {
  const containers = await import("@/lib/services/containers");
  const product = await catalogProduct(w, name);
  const container = await containers.createContainer(w.admin, {
    code: `${TEST_LABEL} ${name}`.slice(0, 40),
    type: "40HC",
    capacityCbm: 68,
  });
  await containers.addContainerItem(w.admin, container.id, {
    productId: product.id,
    quantity,
  });
  await (
    await store()
  ).update("containers", container.id, {
    status: "arrived",
  });
  return product;
}

async function salesOrder(
  w: World,
  name: string,
  until: "draft" | "confirmed" | "invoiced" | "shipped",
) {
  const sales = await import("@/lib/services/sales-orders");
  const product = await inStock(w, name, 400);
  const order = await sales.openSalesOrder(w.admin, w.ext.customer.partyId!);
  await sales.updateSalesOrder(w.admin, order.id, {
    lines: [{ productId: product.id, quantity: 40, unitPrice: 25 }],
    paymentConditionId: null,
    currency: "BRL",
    deliveryDate: day(12),
    deliveryWindow: "Manhã",
    note: `${TEST_LABEL} ordem de venda`,
    purchaseOrderId: null,
  });
  if (until === "draft") return order;
  await sales.confirmSalesOrder(w.admin, order.id);
  if (until === "confirmed") return order;
  await sales.registerSalesInvoice(w.admin, order.id, {
    number: "NF-TESTE",
    documentId: null,
  });
  if (until === "invoiced") return order;
  await sales.shipSalesOrder(w.admin, order.id, {
    carrierId: w.ext.carrier.partyId,
    customerPickup: false,
    freightValue: 150,
    shippedOn: day(0),
  });
  return order;
}

const submitReq = async (
  user: User,
  order: Order,
  prefix: string,
  input: { value?: string; memorial?: boolean; file?: boolean },
) => {
  const engine = await import("@/lib/workflow/engine");
  for (const r of await requirementsOf(order.id))
    if (r.key.startsWith(prefix) && r.status !== "done")
      await engine.submitRequirement(await actorOf(user, r.id), r.id, {
        value: input.value ?? null,
        ...(input.memorial ? { memorial: true } : {}),
        ...(input.file
          ? {
              documentId: await doc(user, order.id, {
                requirementId: r.id,
                type: "attachment",
                visibility: undefined,
              }),
            }
          : {}),
      });
};

export const SCENARIOS: Record<string, Scenario> = {
  // -- Books e Pre-order ----------------------------------------------------
  "Book em preenchimento": (w) => openBook(w, "Book aberto"),
  "Book do parceiro": async (w) => {
    const partner = await import("@/lib/services/booking-partner");
    const { TEST_FAMILY_CODE } = await import("@/lib/test-seed/base");
    for (const key of ["trading", "supplier"])
      await partner.launchPartnerBooking(
        w.ext[key],
        bookSheet(`Book ${key}`, [`Bule ${key}`]),
        { familyCode: TEST_FAMILY_CODE },
      );
  },
  "Book pronto para seleção": (w) => closedBook(w, "Seleção"),
  "Pre-order a responder (Trading)": (w) => preOrders(w, "A responder"),
  "Pre-order a responder (Fornecedor)": (w) =>
    preOrders(w, "A responder F", { supplier: "supplier" }),
  "Pre-order a responder (Factory)": (w) =>
    preOrders(w, "A responder Y", { supplier: "factory" }),
  "Pre-order a decidir": (w) => answered(w, "A decidir"),
  "Contraproposta ao fornecedor": async (w) => {
    const n = await import("@/lib/services/supplier-request-negotiation");
    for (const supplier of ["trading", "supplier", "factory"] as const) {
      const r = await answered(w, `Contraproposta ${supplier}`, {
        supplier,
        names: [`Taça ${supplier}`],
      });
      await n.proposeCounter(w.admin, r.requests[0].id, {
        price: 0.98,
        currency: "USD",
        moq: null,
        leadTimeDays: null,
        text: "Fechamos com este preço?",
      } as never);
    }
  },
  "Amostragem a enviar": async (w) => {
    await sampling(w, "Amostragem", "open");
    await sampling(w, "Amostragem F", "open", { supplier: "supplier" });
    await sampling(w, "Amostragem Y", "open", { supplier: "factory" });
  },
  "Amostragem a validar": (w) => sampling(w, "Validar amostra", "sent"),
  "Amostragem devolvida": (w) => sampling(w, "Amostra devolvida", "rejected"),
  "Produto a cadastrar": (w) => approvedRequests(w, "Cadastrar"),
  "Pedido a criar": (w) => withProducts(w, "Criar pedido"),
  "NCM do book": (w) => openBook(w, "Sem NCM", { names: ["Vaso sem NCM"] }),

  // -- Demanda, estratégia e cotação ----------------------------------------
  "Encomenda a confirmar pelo cliente": (w) =>
    sale(w, ["Garrafa a confirmar", "Moringa a confirmar"]),
  "Encomenda sem NCM": async (w) => {
    const confirmation = await import("@/lib/services/customer-confirmation");
    const [r] = await sale(w, ["Luminária sem NCM"]);
    await confirmation.confirmCustomerOrder(w.ext.customer, r.id, {
      accept: true,
      cnpj: "",
      carrierName: "",
    });
  },
  "Estratégia a escolher": (w) => demand(w, "Escolher estratégia"),
  "Estratégia a aprovar": async (w) => {
    const strategy = await import("@/lib/services/purchase-strategy");
    const { request } = await demand(w, "Aprovar estratégia");
    await strategy.chooseStrategy(w.admin, {
      demandIds: [request.id],
      choice: "quote",
      note: "Cotar entre os fornecedores de teste",
    });
  },
  "Reposição do planner": async (w) => {
    const { openReplenishment } =
      await import("@/lib/services/purchase-demand");
    const product = await catalogProduct(w, "Reposição");
    await openReplenishment(w.admin, {
      productId: product.id,
      quantity: 2400,
      desiredAt: day(120),
      notes: "Reposição de teste",
    });
  },
  "Cotação a responder": (w) => quote(w, "Cotação a responder"),
  "Contraproposta da cotação": async (w) => {
    await quoteProposal(w, "Preço campeão");
  },
  "Cotação a escolher": (w) =>
    quoteSettled(w, "Escolher fornecedor", true, "choose"),
  "Cotação a confirmar": (w) =>
    quoteSettled(w, "Confirmar pedido", false, "confirm"),

  // -- Book do GP e produto novo por foto -----------------------------------
  "Book do GP em preenchimento": (w) => gpBook(w, "GP preparando", false),
  "Book do GP em disputa": async (w) => {
    const gp = await import("@/lib/services/gp-book");
    const lot = await gpBook(w, "GP em disputa", true);
    const view = (await gp.getGpBookView(w.ext.gp, lot.id))!;
    if (view.threads[0]) {
      const db = await store();
      const offer = (await db.get(
        "booking_gp_offers",
        view.threads[0].offerId,
      ))!;
      const who =
        offer.partnerId === w.ext.trading.partyId
          ? w.ext.trading
          : w.ext.supplier;
      await gp.postGpChat(who, offer.id, "A alça pode ser em bambu?");
    }
  },
  "Amostra a validar pelo GP": async (w) => {
    const gp = await import("@/lib/services/gp-book");
    const db = await store();
    const lots = await import("@/lib/services/booking-lots");
    const svc = await import("@/lib/services/supplier-requests");
    const s = await import("@/lib/services/supplier-request-sampling");
    const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
    const lot = await gpBook(w, "GP amostra", true);
    const items = await db.list("booking_items", { filter: { lotId: lot.id } });
    const offers = await db.list("booking_gp_offers", {
      filter: { lotId: lot.id },
    });
    if (!offers.length) throw new Error("book do GP sem Supplier convidado");
    for (const who of [w.ext.trading, w.ext.supplier].filter((u) =>
      offers.some((o) => o.partnerId === u.partyId),
    ))
      await gp.answerGpOffer(who, lot.id, {
        accept: true,
        declared: true,
        currency: "USD",
        incoterm: "FOB",
        note: null,
        prices: Object.fromEntries(
          items.map((i) => [i.id, who === w.ext.trading ? 1.4 : 1.9]),
        ),
      });
    const due = Date.parse(
      (await db.get("booking_lots", lot.id))!.gpOfferDueAt!,
    );
    await gp.sweepGpBooks(new Date(due + 1000));
    await setBookingItemsNcm(
      w.admin,
      items.map((i) => i.id),
      "7013.37.00",
    );
    await db.update("booking_lots", lot.id, {
      supplierId: partyId("factory"),
      productLineCode: "1",
      productLineName: `${TEST_LABEL} Linha`,
    });
    await lots.closeBookingLot(w.admin, lot.id);
    const request = await svc.openSupplierRequest(w.admin, {
      itemId: items[0].id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
    });
    await svc.answerSupplierRequest(w.ext.trading, request.id, {
      canDo: "yes",
      price: 1.4,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    await s.setSupplierRequestSamplingNeed(w.admin, request.id, "yes" as never);
    await s.addSamplingFile(w.ext.trading, request.id, {
      file: png(),
      uploadedFileId: null,
    });
    await s.submitSampling(w.ext.trading, request.id, null);
  },
  "Produto novo por foto": (w) => demandBook(w, "Porta-temperos novo"),
  "Produto novo em disputa": async (w) => {
    const demands = await import("@/lib/services/demand-book");
    const lots = await import("@/lib/services/booking-lots");
    const { lot, family } = await demandBook(w, "Açucareiro novo");
    await lots.setBookingLotFamily(w.admin, lot.id, family);
    await demands.sendDemandBook(w.admin, lot.id);
  },

  // -- Cadastro, foto e revisão ---------------------------------------------
  "Produto novo a aprovar": (w) =>
    catalogProduct(w, "Aguardando aprovação", {
      active: false,
      approvalStatus: "pending",
      approvalRequestedByUserId: w.team.catalog.id,
      approvalRequestedAt: new Date().toISOString(),
    }),
  "Foto comercial a pegar": async (w) => {
    const photo = await import("@/lib/services/commercial-photo-request");
    const p = await catalogProduct(w, "Foto a refazer");
    await photo.requestCommercialPhoto(
      w.admin,
      p.id,
      "Trocar o fundo por branco liso e centralizar o produto",
    );
  },
  "Foto comercial a fazer e a aprovar": async (w) => {
    const photo = await import("@/lib/services/commercial-photo-request");
    const { uploadDocument } = await import("@/lib/services/documents");
    for (const send of [true, false]) {
      const p = await catalogProduct(
        w,
        send ? "Foto a aprovar" : "Foto a fazer",
      );
      const r = await photo.requestCommercialPhoto(
        w.admin,
        p.id,
        "Refazer a foto com luz natural e fundo claro",
      );
      await photo.startPhotoRequest(w.ext.agency_mate_1, r.id);
      if (!send) continue;
      const d = await uploadDocument(w.ext.agency_mate_1, png("nova.png"), {
        productId: p.id,
        type: "photo",
        visibility: "internal",
      });
      await photo.submitPhotoRequest(w.ext.agency_mate_1, r.id, d.id);
    }
  },

  // -- Pedido: contrato, embalagem, artwork, certificação e sinal -----------
  "Pedido novo: amostras a decidir": (w) =>
    orderAt(w, "Pedido novo", "created"),
  "Contrato a assinar": async (w) => {
    await orderAt(w, "Contrato", "samples-decided");
    await orderAt(w, "Contrato F", "samples-decided", { supplier: "supplier" });
    await orderAt(w, "Contrato Y", "samples-decided", { supplier: "factory" });
  },
  "Pedido de amostras a aceitar": (w) =>
    orderAt(w, "Aceitar amostras", "samples-decided", { samples: true }),
  "Embalagem a enviar": async (w) => {
    await orderAt(w, "Embalagem", "signed");
    await orderAt(w, "Embalagem F", "signed", { supplier: "supplier" });
    await orderAt(w, "Embalagem Y", "signed", { supplier: "factory" });
  },
  "Embalagem a aprovar": (w) => orderAt(w, "Aprovar embalagem", "packaging"),
  "Artwork no bolsão": (w) => orderAt(w, "Bolsão", "packaging-approved"),
  "Artwork em trabalho": async (w) => {
    const lock = await import("@/lib/services/agency-lock");
    const o = await orderAt(w, "Artwork em trabalho", "packaging-approved");
    const l = await lock.startAgencyWork(w.ext.agency_mate_2, o.id);
    // Perto do fim do prazo, quando dá para pedir mais dias.
    await (
      await store()
    ).update("agency_locks", l.id, {
      dueAt: new Date(Date.now() + 6 * 3_600_000).toISOString(),
    });
    await lock.requestAgencyExtension(
      w.ext.agency_mate_2,
      l.id,
      2,
      "Falta a tradução do rótulo",
    );
  },
  "Artwork a baixar": async (w) => {
    await orderAt(w, "Baixar artwork", "art");
    await orderAt(w, "Baixar artwork F", "art", { supplier: "supplier" });
    await orderAt(w, "Baixar artwork Y", "art", { supplier: "factory" });
  },
  "Artwork com problema": async (w) => {
    const artwork = await import("@/lib/services/artwork");
    const db = await store();
    for (const fixed of [false, true]) {
      const o = await orderAt(
        w,
        fixed ? "Arte refeita" : "Arte a corrigir",
        "art",
      );
      const [item] = await db.list("order_items", {
        filter: { orderId: o.id },
      });
      await artwork.reportArtIssue(w.admin, o.id, {
        orderItemId: item.id,
        note: "O código de barras saiu cortado",
      });
      if (!fixed) continue;
      const [issue] = await db.list("art_issues", {
        filter: { orderId: o.id },
      });
      await artwork.fixArtIssue(w.ext.agency, issue.id, {
        fixNote: "Código de barras reposicionado",
        documentId: await doc(w.ext.agency, o.id, {
          type: "attachment",
          visibility: undefined,
        }),
      });
    }
  },
  "Cadastro e NCM do pedido": (w) => orderAt(w, "Cadastro", "art-downloaded"),
  "Certificação: memorial": (w) =>
    orderAt(w, "Memorial", "created", { line: CERT_LINE }),
  "Certificação: certificado e selo": async (w) => {
    const o = await orderAt(w, "Certificado", "taken", { line: CERT_LINE });
    await submitReq(w.admin, o, "cert_memorial_item__", {
      value: "sent",
      memorial: true,
    });
  },
  "Certificação: selo na arte": async (w) => {
    const flow = await import("@/lib/services/import-flow");
    for (const applied of [false, true]) {
      const o = await orderAt(w, applied ? "Selo aplicado" : "Selo", "taken", {
        line: CERT_LINE,
      });
      await submitReq(w.admin, o, "cert_memorial_item__", {
        value: "sent",
        memorial: true,
      });
      await submitReq(w.ext.ocp, o, "certificate__", {
        value: "INM-TESTE",
        file: true,
      });
      for (const [key, value] of [
        ["cert_memorial", null],
        ["cert_seal", "SELO-TESTE"],
      ] as const)
        await flow.submitStep(w.ext.ocp, o.id, key, {
          value,
          documentId: await doc(w.ext.ocp, o.id),
        });
      if (applied)
        await flow.submitStep(w.ext.agency, o.id, "cert_seal_art", {
          documentId: await doc(w.ext.agency, o.id),
        });
    }
    void certify;
  },
  "Sinal a pagar": (w) =>
    orderAt(w, "Sinal", "down-payment", { downPayment: true }),
  "Sinal pago a aprovar": async (w) => {
    const pay = await import("@/lib/services/supplier-payment");
    for (const paid of [false, true]) {
      const o = await orderAt(
        w,
        paid ? "Sinal pago" : "Sinal registrado",
        "ready",
        {
          downPayment: true,
        },
      );
      const p = await pay.registerSupplierPayment(w.admin, o.id, {
        method: "transfer_copied",
      });
      if (paid) await pay.markSupplierPaymentPaid(w.admin, o.id, p.id, {});
    }
  },
  "Pré-produção: ciência": async (w) => {
    await orderAt(w, "Ciência", "ready");
    await orderAt(w, "Ciência F", "ready", { supplier: "supplier" });
    await orderAt(w, "Ciência Y", "ready", { supplier: "factory" });
  },

  // -- Produção, inspeção e booking -----------------------------------------
  "Inspeção a enviar": async (w) => {
    await orderAt(w, "Inspeção", "started");
    await orderAt(w, "Inspeção F", "started", { supplier: "supplier" });
    await orderAt(w, "Inspeção Y", "started", { supplier: "factory" });
  },
  "Inspeção a validar": (w) =>
    orderAt(w, "Validar inspeção", "inspection-sent"),
  "Produto reprovado na inspeção": async (w) => {
    const production = await import("@/lib/services/production");
    const db = await store();
    const o = await orderAt(w, "Reprovado", "inspection-sent");
    const [item] = await db.list("order_items", { filter: { orderId: o.id } });
    await production.inspectSku(w.admin, o.id, {
      orderItemId: item.id,
      result: "rejected",
      note: "Cor fora do padrão aprovado",
    });
  },
  "ETD: mudança a aprovar": async (w) => {
    const etd = await import("@/lib/services/etd-change");
    const o = await orderAt(w, "Mudança de ETD", "inspected");
    await etd.requestEtdChange(w.ext.trading, o.id, {
      etd: day(70),
      reason: "Atraso na matéria-prima",
    });
  },
  "Solicitação de Container": async (w) => {
    await orderAt(w, "Seleção de booking", "inspected");
    await orderAt(w, "Seleção de booking 2", "inspected");
  },
  "Solicitação de booking a enviar": (w) =>
    orderAt(w, "Solicitação em rascunho", "booking-released"),
  "Booking a responder": (w) => orderAt(w, "Booking", "booking-sent"),
  "Booking a validar": (w) => orderAt(w, "Validar booking", "booking-answered"),
  "Amostras do pedido": async (w) => {
    await orderAt(w, "Amostras retirada", "inspected", {
      samples: true,
      patch: { marketingAgencyId: partyId("marketing_agency") } as never,
    });
    const flow = await import("@/lib/services/import-flow");
    const o = await orderAt(w, "Amostras enviadas", "inspected", {
      samples: true,
      patch: { marketingAgencyId: partyId("marketing_agency") } as never,
    });
    const s = w.ext.trading;
    await flow.submitStep(s, o.id, "samples_picked", { value: day(0) });
    for (const key of ["samples_brazil", "samples_china"] as const)
      await flow.submitStep(s, o.id, key, {
        value: "RASTREIO-TESTE",
        documentId: await doc(s, o.id, { visibility: undefined }),
      });
    const p = await orderAt(w, "Fotos reais", "inspected", {
      samples: true,
      patch: { marketingAgencyId: partyId("marketing_agency") } as never,
    });
    await flow.submitStep(s, p.id, "samples_picked", { value: day(0) });
    await flow.submitStep(s, p.id, "samples_china", {
      value: "RASTREIO-TESTE",
      documentId: await doc(s, p.id, { visibility: undefined }),
    });
    await flow.submitStep(
      w.ext.marketing_agency,
      p.id,
      "samples_china_received",
      { value: day(0) },
    );
    const sf = await import("@/lib/services/sample-flow");
    const { uploadDocument } = await import("@/lib/services/documents");
    const items = await (
      await store()
    ).list("order_items", {
      filter: { orderId: p.id },
    });
    const media = await uploadDocument(w.ext.marketing_agency, png(), {
      productId: items[0].productId!,
      type: "real_media",
      visibility: "internal",
    });
    await sf.sendRealMedia(w.ext.marketing_agency, p.id, items[0].id, [
      media.id,
    ]);
  },

  // -- Origem, documentos e embarque ----------------------------------------
  "Container na fábrica": async (w) => {
    await orderAt(w, "Container", "booking-validated");
    await orderAt(w, "Container F", "booking-validated", {
      supplier: "supplier",
    });
    await orderAt(w, "Container Y", "booking-validated", {
      supplier: "factory",
    });
  },
  "Carregamento a fazer": (w) => orderAt(w, "Carregamento", "empty"),
  "Carregamento a conferir": (w) => orderAt(w, "Conferir carga", "loaded"),
  "Lacre a informar": (w) => orderAt(w, "Lacre", "load-checked"),
  "Packing list a enviar": async (w) => {
    await orderAt(w, "Packing list", "sealed");
    await orderAt(w, "Packing list F", "sealed", { supplier: "supplier" });
    await orderAt(w, "Packing list Y", "sealed", { supplier: "factory" });
  },
  "Invoice a enviar": (w) => orderAt(w, "Invoice", "packing-list"),
  "BL a registrar": (w) => orderAt(w, "BL", "invoice"),
  "BL do agente de carga": (w) =>
    orderAt(w, "BL agente", "invoice", {
      patch: { logisticsId: partyId("logistics") } as never,
    }),
  "Embarque e presença de carga": (w) => orderAt(w, "Embarcado", "shipped"),
  "Frete a cotar (agente de carga)": async (w) => {
    const freight = await import("@/lib/services/freight");
    const o = await orderAt(w, "Frete", "inspected");
    await freight.inviteFreightForOrder(w.admin, o.id);
  },
  "Fatura do fornecedor": async (w) => {
    const inv = await import("@/lib/services/supplier-invoice");
    await inv.setSupplierInvoiceDays(w.admin, partyId("trading"), 15);
    await orderAt(w, "Fatura", "shipped");
  },

  // -- Desembaraço e entrega ------------------------------------------------
  "Desembaraço: numerário e canal": (w) =>
    orderBefore(w, "Desembaraço", "customs"),
  "Numerário a aprovar e a pagar": async (w) => {
    const flow = await import("@/lib/services/import-flow");
    for (const paid of [false, true]) {
      const o = await orderBefore(
        w,
        paid ? "Pagar numerário" : "Aprovar numerário",
        "customs",
      );
      await flow.submitStep(w.ext.comex, o.id, "numerario", {
        amount: 25_000,
        currency: "BRL",
        documentId: await doc(w.ext.comex, o.id),
      });
      if (paid)
        await flow.validateStep(
          w.team.finance,
          o.id,
          "numerario",
          "validated",
          null,
        );
    }
  },
  "NF e transporte": (w) =>
    orderBefore(w, "NF e transporte", "invoice-transport"),
  "Transportadora contratada": (w) =>
    orderBefore(w, "Transportadora", "invoice-transport", {
      patch: { carrierId: partyId("carrier"), arrivalPort: "ITJ" } as never,
    }),
  "Entrega e descarga": (w) =>
    orderBefore(w, "Entrega", "delivery", {
      patch: { carrierId: partyId("carrier") } as never,
    }),
  "Qualidade no CD": async (w) => {
    const receiving = await import("@/lib/services/receiving");
    const o = await orderBefore(w, "Qualidade", "delivery");
    await receiving.saveUnloading(w.admin, o.id, {
      sealNumber: "MSCU1234567",
      sealIntact: "yes",
      checklist: ["seal_matches", "container_ok"],
    });
  },
  "Divergência a tratar": (w) => divergence(w, "Divergência"),
  "Divergência: aprovações": async (w) => {
    const lots = await import("@/lib/services/divergence-lots");
    const input = {
      text: "Conferido na carga de teste",
      choice: null,
      amount: null,
      currency: null,
      documentIds: [] as string[],
    };
    const { order, lot } = await divergence(w, "Divergência em análise");
    await lots.submitLotStep(w.team.purchasing_director, lot.id, "supplier", {
      ...input,
      choice: "accepts",
    });
    await lots.submitLotStep(w.team.quality, lot.id, "evidence", {
      ...input,
      documentIds: [
        await doc(w.team.quality, order.id, { type: "attachment" }),
      ],
    });
  },

  // -- Vendas, carteira e trade ---------------------------------------------
  "Oferta de venda a decidir": async (w) => {
    const product = await inStock(w, "Oferta", 300);
    await (
      await store()
    ).create("sales_offers", {
      kind: "product",
      orderId: null,
      productId: product.id,
      offeredTo: `${TEST_LABEL} Cliente`,
      customerId: w.ext.customer.partyId,
      note: null,
      offeredByUserId: w.admin.id,
      offeredAt: new Date().toISOString(),
    } as never);
  },
  "Ordem de venda em aberto": (w) => salesOrder(w, "Venda aberta", "draft"),
  "Ordem de venda a faturar": (w) =>
    salesOrder(w, "Venda a faturar", "confirmed"),
  "Ordem de venda a expedir": (w) =>
    salesOrder(w, "Venda a expedir", "invoiced"),
  "Ordem de venda a entregar": (w) =>
    salesOrder(w, "Venda a entregar", "shipped"),
  "Pós-venda a responder": async (w) => {
    const { openAfterSales } = await import("@/lib/services/after-sales");
    const { setSetting } = await import("@/lib/settings");
    await setSetting("afterSalesEnabled", true);
    const db = await store();
    const o = await orderBefore(w, "Pós-venda", "delivery");
    await db.update("orders", o.id, {
      customerId: w.ext.customer.partyId!,
      requestedByUserId: w.ext.customer.id,
    });
    await openAfterSales(null, (await db.get("orders", o.id))!);
  },
  "Atividade de trade": async (w) => {
    const { createTradeActivity } = await import("@/lib/services/trade-plan");
    await createTradeActivity(w.admin, {
      title: `${TEST_LABEL} Montar ponta de gôndola`,
      description: "Atividade de teste do plano de trade",
      customerId: w.ext.customer.partyId!,
      groupId: null,
      responsibleUserId: w.team.sales.id,
      dueDate: day(3),
    });
  },
  "Atendimento a confirmar": async (w) => {
    const { registerAttendance } = await import("@/lib/services/portfolio");
    await registerAttendance(w.team.sales, {
      customerId: w.ext.customer.partyId!,
      channel: "visit" as never,
      occurredAt: new Date().toISOString(),
      summary: "Visita de teste: cliente pediu a tabela nova",
      nextStep: "Enviar a tabela",
    });
  },

  // -- Conversas -------------------------------------------------------------
  "Mensagens a responder": async (w) => {
    const messages = await import("@/lib/services/messages");
    for (const key of Object.keys(w.ext)) {
      const { topicId } = await messages.openTopic(w.team.buyer, {
        peerUserId: w.ext[key].id,
      });
      await messages.postMessage(
        w.team.buyer,
        topicId,
        "Mensagem de teste: pode confirmar o recebimento?",
      );
    }
    void approveMilestones;
    void pdf;
  },
};
