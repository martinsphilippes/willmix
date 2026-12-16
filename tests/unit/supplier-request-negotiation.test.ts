import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Negociação da solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md,
 * "Negociação" e "SLA da negociação"): contraproposta da Wellmix, resposta
 * do fornecedor (aceitar, outra proposta, recusar), conversa com arquivos só
 * para os dois lados e SLA em minutos desde a abertura.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const neg = await import("@/lib/services/supplier-request-negotiation");
const lib = await import("@/lib/supplier-requests");
const { canAccessDocument } = await import("@/lib/services/documents");
const { setSetting } = await import("@/lib/settings");
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;
let supplierB: User;

const HEADER = [
  "FUNCTION/BATTERY/110/220",
  "SUPPLIER NAME",
  "DATE",
  "SKU",
  "DESCRIPTION",
  "FOB/EXW",
  "CONI US $/RMB",
  "PRICE",
  "QTY/BOX",
  "QTY/INNER",
  "N.W./PC",
  "G.W./PC",
  "CBM",
  "SIZE(CM) LENGTH",
  "SIZE(CM) WIDTH",
  "SIZE(CM) HEIGHT",
  "CAPACITY(ML)",
  "PACKAGE",
  "MATERIAL",
  "MOQ",
  "PURCHASE QTY IN PCS",
];
const sheet = (sku: string) =>
  new File(
    [
      xlsxBytes([
        {
          name: "BOOKING",
          cells: [
            HEADER,
            [
              "USB",
              "Shenzhen Supplier A",
              "2026.10.13",
              sku,
              `Negotiation cup ${sku}`,
              "FOB",
              "USD",
              "1.25",
              "48",
              "12",
              "0.3",
              "0.35",
              "0.12",
              "10",
              "8",
              "20",
              "350",
              "color box",
              "glass",
              "1000",
              "3000",
            ],
          ],
        },
      ]),
    ],
    "n.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );

/** Solicitação aberta e respondida "faz" a 1,40 US$ pelo fornecedor A. */
async function answeredRequest(sku: string) {
  const lot = await lots.createBookingLotFromSheet(admin, sheet(sku));
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  const [item] = await getStore().list("booking_items", {
    filter: { lotId: lot.id },
  });
  await setBookingItemsNcm(admin, [item.id], "7013.37.00");
  await setTestFamily(lot.id);
  await lots.closeBookingLot(admin, lot.id);
  const request = await svc.openSupplierRequest(admin, {
    itemId: item.id,
    alternativeIds: [],
    quantity: null,
    needs: null,
    searchQuery: null,
  });
  await svc.answerSupplierRequest(supplierA, request.id, {
    canDo: "yes",
    price: 1.4,
    currency: "USD",
    moq: 1000,
    leadTimeDays: 30,
    note: null,
  });
  return request;
}

const offer = (
  o: Partial<import("@/lib/services/supplier-request-negotiation").OfferInput>,
) => ({
  price: null,
  currency: null,
  moq: null,
  leadTimeDays: null,
  text: null,
  ...o,
});

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find((u) => u.email === "supplier.b@china.com")!;
});

describe("contraproposta", () => {
  it("bloqueia a aprovação até o fornecedor responder; aceitar vira a resposta", async () => {
    const store = getStore();
    const request = await answeredRequest("NEG-1");
    // Comentário obrigatório e ao menos um valor; o fornecedor não propõe.
    await expect(
      neg.proposeCounter(admin, request.id, offer({ price: 1.2 })),
    ).rejects.toThrow("supplier_request_comment_required");
    await expect(
      neg.proposeCounter(admin, request.id, offer({ text: "Melhore" })),
    ).rejects.toThrow("supplier_request_offer_empty");
    await expect(
      neg.proposeCounter(
        supplierA,
        request.id,
        offer({ price: 1.2, text: "x" }),
      ),
    ).rejects.toThrow("not_found");

    await neg.proposeCounter(
      admin,
      request.id,
      offer({
        price: 1.2,
        moq: 2000,
        leadTimeDays: 25,
        text: "Fechamos assim?",
      }),
    );
    // O fornecedor recebe o aviso; a Wellmix não aprova e não propõe outra.
    const notes = await store.list("notifications", {
      filter: { userId: supplierA.id, channel: "inapp" },
    });
    expect(
      notes.some(
        (n) => n.link === `/app/supplier-requests/${request.id}?view=item`,
      ),
    ).toBe(true);
    await expect(
      svc.decideSupplierRequest(admin, request.id, "approved", null),
    ).rejects.toThrow("supplier_request_decision_invalid");
    await expect(
      neg.proposeCounter(admin, request.id, offer({ price: 1.1, text: "y" })),
    ).rejects.toThrow("supplier_request_proposal_pending");
    // Com contraproposta esperando, o fornecedor não muda a resposta por fora.
    await expect(
      svc.answerSupplierRequest(supplierA, request.id, {
        canDo: "yes",
        price: 1.3,
        currency: "USD",
        moq: null,
        leadTimeDays: null,
        note: null,
      }),
    ).rejects.toThrow("supplier_request_proposal_pending");
    expect(
      lib.negotiationTurn((await store.get("supplier_requests", request.id))!),
    ).toBe("supplier");
    // A Wellmix não responde à própria contraproposta pelo fornecedor.
    await expect(
      neg.respondToProposal(admin, request.id, "accept", offer({})),
    ).rejects.toThrow("supplier_request_supplier_only");

    await neg.respondToProposal(supplierA, request.id, "accept", offer({}));
    const accepted = (await store.get("supplier_requests", request.id))!;
    expect(accepted).toMatchObject({
      supplierPrice: 1.2,
      supplierMoq: 2000,
      supplierLeadTimeDays: 25,
    });
    expect(lib.negotiationTurn(accepted)).toBe("wellmix");
    // A primeira resposta também fica no histórico (linha do tempo).
    expect(accepted.negotiation!.map((e) => e.kind)).toEqual([
      "answer",
      "proposal",
      "accept",
    ]);
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
  });

  it("outra proposta troca os valores; recusar mantém a resposta anterior; rodadas sem limite", async () => {
    const store = getStore();
    const request = await answeredRequest("NEG-2");
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.0, text: "Precisamos de 1,00" }),
    );
    await expect(
      neg.respondToProposal(supplierA, request.id, "counter", offer({})),
    ).rejects.toThrow("supplier_request_price_required");
    await neg.respondToProposal(
      supplierA,
      request.id,
      "counter",
      offer({ price: 1.3, leadTimeDays: 20, text: "1,30 é o mínimo" }),
    );
    let r = (await store.get("supplier_requests", request.id))!;
    expect(r).toMatchObject({
      supplierPrice: 1.3,
      supplierMoq: 1000,
      supplierLeadTimeDays: 20,
    });
    // A Wellmix (que abriu) é avisada da nova proposta.
    const notes = await store.list("notifications", {
      filter: { userId: admin.id, channel: "inapp" },
    });
    expect(notes.some((n) => n.subject?.includes(String(request.number)))).toBe(
      true,
    );
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.15, text: "Meio a meio" }),
    );
    await neg.respondToProposal(
      supplierA,
      request.id,
      "reject",
      offer({ text: "Não dá" }),
    );
    r = (await store.get("supplier_requests", request.id))!;
    expect(r.supplierPrice).toBe(1.3);
    expect(r.negotiation!.map((e) => e.kind)).toEqual([
      "answer",
      "proposal",
      "counter",
      "proposal",
      "reject",
    ]);
    expect(lib.pendingProposal(r.negotiation)).toBeNull();
    // Sem contraproposta esperando, responder a ela recusa.
    await expect(
      neg.respondToProposal(supplierA, request.id, "accept", offer({})),
    ).rejects.toThrow("supplier_request_no_proposal");
  });
});

describe("três respostas na tabela", () => {
  /** Solicitação aberta (sem resposta) de um item do fornecedor A. */
  async function openRequest(sku: string) {
    const lot = await lots.createBookingLotFromSheet(admin, sheet(sku));
    const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
    const [item] = await getStore().list("booking_items", {
      filter: { lotId: lot.id },
    });
    await setBookingItemsNcm(admin, [item.id], "7013.37.00");
    await setTestFamily(lot.id);
    await lots.closeBookingLot(admin, lot.id);
    return svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
    });
  }
  const fresh = async (id: string) =>
    (await getStore().get("supplier_requests", id))!;

  it("confirmar a oferta do book grava a resposta com as condições dela, só naquele item", async () => {
    const one = await openRequest("OFF-1");
    const other = await openRequest("OFF-2");
    const offer = lib.currentOffer(one)!;
    expect(offer.source).toBe("book");
    expect(offer.confirmable).toBe(true);
    expect(offer.conditions).toMatchObject({
      price: 1.25,
      currency: "USD",
      moq: 1000,
      incoterm: "FOB",
    });
    // A Wellmix não confirma pelo fornecedor; outro fornecedor não abre.
    await expect(
      neg.respondToOffer(admin, one.id, "confirm", offer.token),
    ).rejects.toThrow("supplier_request_supplier_only");
    await expect(
      neg.respondToOffer(supplierB, one.id, "confirm", offer.token),
    ).rejects.toThrow("not_found");

    await neg.respondToOffer(supplierA, one.id, "confirm", offer.token);
    const after = await fresh(one.id);
    expect(after).toMatchObject({
      status: "answered",
      supplierCanDo: "yes",
      supplierPrice: 1.25,
      supplierCurrency: "USD",
      supplierMoq: 1000,
      supplierIncoterm: "FOB",
    });
    expect(after.negotiation?.at(-1)).toMatchObject({
      kind: "answer",
      canDo: "yes",
      price: 1.25,
    });
    // A outra linha da tela não muda.
    expect(await fresh(other.id)).toMatchObject({
      status: "open",
      supplierCanDo: null,
    });
    // Respondida "faz": a oferta em vigor é a dele, sem o que confirmar.
    expect(lib.currentOffer(after)).toMatchObject({
      source: "own",
      confirmable: false,
    });
  });

  it("recusar a oferta do book responde não faz, sem preço", async () => {
    const request = await openRequest("OFF-3");
    await neg.respondToOffer(
      supplierA,
      request.id,
      "refuse",
      lib.currentOffer(request)!.token,
    );
    const after = await fresh(request.id);
    expect(after).toMatchObject({
      status: "answered",
      supplierCanDo: "no",
      supplierPrice: null,
    });
    // Depois do "não faço", a oferta do book volta a poder ser confirmada.
    expect(lib.currentOffer(after)).toMatchObject({
      source: "book",
      confirmable: true,
    });
  });

  it("com contraproposta: confirmar aceita os valores dela; recusar mantém a resposta", async () => {
    const request = await answeredRequest("OFF-4");
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.3, moq: 800, incoterm: "EXW", text: "1,30?" }),
    );
    const pending = lib.currentOffer(await fresh(request.id))!;
    expect(pending.source).toBe("proposal");
    expect(pending.conditions).toMatchObject({
      price: 1.3,
      currency: "USD",
      moq: 800,
      incoterm: "EXW",
      leadTimeDays: 30,
    });
    await neg.respondToOffer(supplierA, request.id, "confirm", pending.token);
    const accepted = await fresh(request.id);
    expect(accepted).toMatchObject({
      supplierPrice: 1.3,
      supplierMoq: 800,
      supplierIncoterm: "EXW",
    });
    expect(accepted.negotiation?.at(-1)?.kind).toBe("accept");

    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.1, text: "E 1,10?" }),
    );
    await neg.respondToOffer(
      supplierA,
      request.id,
      "refuse",
      lib.currentOffer(await fresh(request.id))!.token,
    );
    const refused = await fresh(request.id);
    expect(refused.negotiation?.at(-1)?.kind).toBe("reject");
    expect(refused.supplierPrice).toBe(1.3);
  });

  it("oferta que mudou desde a tela: nada é gravado", async () => {
    const request = await answeredRequest("OFF-5");
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.3, text: "1,30?" }),
    );
    const seen = lib.currentOffer(await fresh(request.id))!;
    // O fornecedor manda outra proposta e a Wellmix devolve outra: a tela
    // aberta antes ainda mostra 1,30.
    await neg.respondToProposal(
      supplierA,
      request.id,
      "counter",
      offer({ price: 1.35, currency: "USD" }),
    );
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.2, text: "1,20?" }),
    );
    const before = await fresh(request.id);
    for (const action of ["confirm", "refuse"] as const)
      await expect(
        neg.respondToOffer(supplierA, request.id, action, seen.token),
      ).rejects.toThrow("supplier_request_offer_changed");
    const after = await fresh(request.id);
    expect(after.negotiation).toHaveLength(before.negotiation!.length);
    expect(after.supplierPrice).toBe(1.35);
    // Com a oferta atual, confirma.
    await neg.respondToOffer(
      supplierA,
      request.id,
      "confirm",
      lib.currentOffer(after)!.token,
    );
    expect((await fresh(request.id)).supplierPrice).toBe(1.2);
  });

  it("decidida: não há oferta para responder", async () => {
    const request = await answeredRequest("OFF-6");
    const token = lib.currentOffer(await fresh(request.id))!.token;
    await svc.decideSupplierRequest(admin, request.id, "declined", null);
    expect(lib.currentOffer(await fresh(request.id))).toBeNull();
    await expect(
      neg.respondToOffer(supplierA, request.id, "refuse", token),
    ).rejects.toThrow("supplier_request_closed");
  });
});

describe("conversa e arquivos", () => {
  it("os dois lados mandam mensagem e foto, PDF ou Excel; só a Wellmix e o fornecedor abrem", async () => {
    const store = getStore();
    const request = await answeredRequest("NEG-3");
    await expect(
      neg.postRequestMessage(supplierA, request.id, { text: " ", file: null }),
    ).rejects.toThrow("supplier_request_message_empty");
    await expect(
      neg.postRequestMessage(supplierB, request.id, { text: "oi", file: null }),
    ).rejects.toThrow("not_found");
    await expect(
      neg.postRequestMessage(admin, request.id, {
        text: null,
        file: new File(["x"], "a.txt", { type: "text/plain" }),
      }),
    ).rejects.toThrow("supplier_request_file_type");

    await neg.postRequestMessage(admin, request.id, {
      text: "Pode mandar a foto da caixa?",
      file: null,
    });
    await neg.postRequestMessage(supplierA, request.id, {
      text: "Segue",
      file: new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "caixa.pdf", {
        type: "application/pdf",
      }),
    });
    const r = (await store.get("supplier_requests", request.id))!;
    // O aviso da mensagem leva direto à conversa do produto, não à lista da
    // Consulta (dono, 07/12/2026).
    const wellmixNotes = await store.list("notifications", {
      filter: { userId: r.createdByUserId, channel: "inapp" },
    });
    expect(
      wellmixNotes.some(
        (n) => n.link === `/app/supplier-requests/${request.id}?view=item#chat`,
      ),
    ).toBe(true);
    const withFile = r.negotiation!.find((e) => e.documentId)!;
    expect(withFile).toMatchObject({ side: "supplier", fileName: "caixa.pdf" });
    const doc = (await store.get("documents", withFile.documentId!))!;
    expect(doc.supplierRequestId).toBe(request.id);
    expect(await canAccessDocument(admin, doc)).toBe(true);
    expect(await canAccessDocument(supplierA, doc)).toBe(true);
    expect(await canAccessDocument(supplierB, doc)).toBe(false);
    // Arquivo da Wellmix: o fornecedor dela abre, outro não.
    await neg.postRequestMessage(admin, request.id, {
      text: null,
      file: new File([new Uint8Array([1, 2, 3])], "arte.png", {
        type: "image/png",
      }),
    });
    const mine = (await store.get("supplier_requests", request.id))!
      .negotiation!.filter((e) => e.documentId)
      .at(-1)!;
    const png = (await store.get("documents", mine.documentId!))!;
    expect(await canAccessDocument(supplierA, png)).toBe(true);
    expect(await canAccessDocument(supplierB, png)).toBe(false);
  });
});

describe("SLA da negociação", () => {
  it("conta da abertura; estourado marca atrasada e avisa uma vez os dois lados", async () => {
    const store = getStore();
    await setSetting("supplierRequestSlaMinutes", 30);
    const request = await answeredRequest("NEG-4");
    const opened = new Date(request.createdAt);
    expect(
      lib.supplierRequestLate(
        request,
        30,
        new Date(opened.getTime() + 29 * 60_000),
      ),
    ).toBe(false);
    const later = new Date(opened.getTime() + 31 * 60_000);
    expect(lib.supplierRequestLate(request, 30, later)).toBe(true);
    expect(lib.supplierRequestSlaDue(request, 30)).toBe(
      new Date(opened.getTime() + 30 * 60_000).toISOString(),
    );

    const count = async (userId: string) =>
      (
        await store.list("notifications", {
          filter: { userId, channel: "inapp" },
        })
      ).filter((n) => n.subject?.includes("SLA")).length;
    const beforeA = await count(supplierA.id);
    const beforeAdmin = await count(admin.id);
    expect(await neg.notifyLateSupplierRequests(later)).toBeGreaterThanOrEqual(
      1,
    );
    expect(await count(supplierA.id)).toBeGreaterThan(beforeA);
    expect(await count(admin.id)).toBeGreaterThan(beforeAdmin);
    expect(
      (await store.get("supplier_requests", request.id))!.slaNotifiedAt,
    ).toBeTruthy();
    // Uma vez só.
    const again = await count(admin.id);
    await neg.notifyLateSupplierRequests(later);
    expect(await count(admin.id)).toBe(again);
    // Decidida, deixa de contar.
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    const decided = (await store.get("supplier_requests", request.id))!;
    expect(neg.slaOf(decided, 30, later)).toBeNull();
  });

  it("regras puras: de quem é a vez e o que se decide", () => {
    const at = "2026-11-11T00:00:00.000Z";
    const proposal = {
      id: "1",
      at,
      kind: "proposal" as const,
      side: "wellmix" as const,
      byUserId: "u",
    };
    expect(lib.negotiationTurn({ status: "open", negotiation: null })).toBe(
      "supplier",
    );
    expect(
      lib.negotiationTurn({ status: "answered", negotiation: [proposal] }),
    ).toBe("supplier");
    expect(
      lib.negotiationTurn({
        status: "answered",
        negotiation: [
          proposal,
          { ...proposal, id: "2", kind: "message", side: "supplier" },
        ],
      }),
    ).toBe("supplier");
    expect(lib.negotiationTurn({ status: "approved", negotiation: null })).toBe(
      null,
    );
    expect(lib.supplierRequestDecisions("answered", "yes", true)).toEqual([
      "declined",
    ]);
    expect(lib.supplierRequestDecisions("answered", "yes")).toEqual([
      "approved",
      "declined",
    ]);
  });
});

describe("pendências do fornecedor", () => {
  it("de quem é a vez (docs/TURNS.md): a pendência vai a quem pode agir, sem duplicar", async () => {
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const { tasksForFunctions } = await import("@/lib/task-owner");
    const store = getStore();
    // Comprador (decide a solicitação) e Comex interno (não decide).
    const buyer = await store.create("users", {
      email: "comprador.vez@wellmix.com",
      name: "Bia Compras",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: "x",
      active: true,
      importerId: null,
      functions: ["buyer"],
      screens: null,
      mustChangePassword: false,
    } as never);
    const comex = await store.create("users", {
      email: "comex.vez@wellmix.com",
      name: "Caio Comex",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: "x",
      active: true,
      importerId: null,
      functions: ["comex_internal"],
      screens: null,
      mustChangePassword: false,
    } as never);
    const of = async (user: User, id: string) =>
      tasksForFunctions(user, await pendingTasksFor(user)).filter(
        (t) => t.link === `/app/supplier-requests/${id}`,
      );
    const request = await answeredRequest("TURN-1");
    let fresh = (await store.get("supplier_requests", request.id))!;
    // Respondida: a vez é da Wellmix decidir.
    expect(lib.negotiationTurn(fresh)).toBe("wellmix");
    expect(await of(supplierA, request.id)).toEqual([]);
    const decide = await of(buyer, request.id);
    expect(decide).toHaveLength(1);
    expect(decide[0]).toMatchObject({
      kind: "supplier_request",
      text: { title: "turn.task.decide.title" },
    });
    expect((await of(admin, request.id)).length).toBe(1);
    // Quem não decide a solicitação não recebe.
    expect(await of(comex, request.id)).toEqual([]);

    // Devolução: a contraproposta passa a vez ao fornecedor.
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.3, text: "Fechamos a 1,30?" }),
    );
    fresh = (await store.get("supplier_requests", request.id))!;
    expect(lib.negotiationTurn(fresh)).toBe("supplier");
    expect(await of(buyer, request.id)).toEqual([]);
    expect(await of(supplierA, request.id)).toHaveLength(1);

    // Ele propõe de novo: volta para a Wellmix, uma pendência só.
    await neg.respondToProposal(
      supplierA,
      request.id,
      "counter",
      offer({ price: 1.35, text: "Podemos 1,35" }),
    );
    fresh = (await store.get("supplier_requests", request.id))!;
    expect(lib.negotiationTurn(fresh)).toBe("wellmix");
    expect(await of(supplierA, request.id)).toEqual([]);
    expect(await of(buyer, request.id)).toHaveLength(1);
    // Repetir a leitura não duplica.
    expect(await of(buyer, request.id)).toHaveLength(1);
  });

  it("a solicitação fica na etapa Responder a solicitação enquanto a vez é dele", async () => {
    const { pendingTasksFor, supplierGroup } =
      await import("@/lib/services/tasks");
    const mine = async (user: User, id: string) =>
      (await pendingTasksFor(user)).filter(
        (t) => t.link === `/app/supplier-requests/${id}`,
      );
    const request = await answeredRequest("TASK-1");
    // Respondida: a vez é da Wellmix, nada com o fornecedor.
    expect(await mine(supplierA, request.id)).toEqual([]);

    // Contraproposta da Wellmix: volta para ele, desde a contraproposta.
    await neg.proposeCounter(
      admin,
      request.id,
      offer({ price: 1.2, text: "Fechamos assim?" }),
    );
    const [counter] = await mine(supplierA, request.id);
    expect(counter).toMatchObject({
      kind: "supplier_request",
      group: supplierGroup("request"),
      supplierStep: "request",
    });
    expect(counter.text?.detail).toBe("supplierTasks.request.counter");
    expect(counter.dueAt).toBeTruthy();
    expect(counter.sinceAt).not.toBe(counter.loadedAt);
    // Outro fornecedor não recebe a pendência.
    expect(await mine(supplierB, request.id)).toEqual([]);

    await neg.respondToProposal(supplierA, request.id, "accept", offer({}));
    expect(await mine(supplierA, request.id)).toEqual([]);

    // Aberta (ainda sem resposta): com ele desde a abertura.
    const store = getStore();
    await store.update("supplier_requests", request.id, {
      status: "open",
      supplierCanDo: null,
      negotiation: [],
    });
    const [open] = await mine(supplierA, request.id);
    expect(open.text?.detail).toBe("supplierTasks.request.detail");
    expect(open.sinceAt).toBe(open.loadedAt);

    // Cancelada (a aberta só cancela): sai das pendências.
    await svc.decideSupplierRequest(admin, request.id, "cancelled", null);
    expect(await mine(supplierA, request.id)).toEqual([]);
  });
});

describe("contraproposta sem “Ver preço de compra”", () => {
  /*
   * Dono, 15/11/2026 (docs/LINHA_DE_VISAO.md, seção 7): quem abre a tela sem
   * a permissão (aqui, um login de Cadastro com a tela liberada à mão)
   * propõe MOQ, prazo e FOB/EXW; o preço que chegar no envio é ignorado.
   */
  it("grava MOQ e prazo, ignora o preço; só preço vira proposta vazia", async () => {
    const store = getStore();
    const noPrice = await store.create("users", {
      email: "cadastro.cotacoes@wellmix.com",
      name: "Célia Cadastro",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
      functions: ["catalog"],
      screenExceptions: { added: ["quotes"], removed: [] },
    } as never);
    const { canSeePurchasePrice } = await import("@/lib/auth/function-access");
    expect(canSeePurchasePrice(noPrice)).toBe(false);

    const request = await answeredRequest("NEG-NOPRICE");
    await neg.proposeCounter(
      noPrice,
      request.id,
      offer({
        price: 0.5,
        currency: "USD",
        moq: 1500,
        leadTimeDays: 20,
        text: "MOQ menor?",
      }),
    );
    const after = (await store.get("supplier_requests", request.id))!;
    const proposal = lib.pendingProposal(after.negotiation)!;
    expect(proposal).toMatchObject({
      price: null,
      currency: null,
      moq: 1500,
      leadTimeDays: 20,
    });

    const other = await answeredRequest("NEG-NOPRICE-2");
    await expect(
      neg.proposeCounter(
        noPrice,
        other.id,
        offer({ price: 0.5, currency: "USD", text: "Só o preço" }),
      ),
    ).rejects.toThrow("supplier_request_offer_empty");
  });
});
