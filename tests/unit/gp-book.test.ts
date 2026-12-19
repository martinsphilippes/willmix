import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): o caminho inteiro. O GP
 * sobe o book sem Supplier e sem preço; no envio, os Suppliers da família
 * são convidados; cada um dá o aceite com o preço de cada item; fechado o
 * prazo, o menor preço vira o Supplier do book; o GP valida a amostra. Em
 * nenhuma leitura de quem é de fora aparece o nome do outro lado.
 */

withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { PARTY_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
const partner = await import("@/lib/services/booking-partner");
const gp = await import("@/lib/services/gp-book");
const rules = await import("@/lib/gp-book");
const { attachAccess } = await import("@/lib/auth/access-cache");
const { externalAccessFor } = await import("@/lib/services/partner-access");

type User = import("@/lib/db").User;

const HEADER = ["SKU", "DESCRIPTION", "QTY/BOX", "PURCHASE QTY IN PCS"];
const sheet = (name: string, skus: string[]) =>
  new File(
    [
      xlsxBytes([
        {
          name: "BOOKING",
          cells: [HEADER, ...skus.map((s) => [s, `Item ${s}`, "24", "1200"])],
        },
      ]),
    ],
    name,
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );

const FAMILY = "FAM-GP";
const GP_NAME = "Estúdio Segredo GP";
const CHEAP = "Supplier Barato Ltda";
const DEAR = "Supplier Caro Ltda";

let admin: User;
let gpUser: User;
let cheap: User;
let dear: User;
let outsider: User;
let lotId: string;

async function withAccess(user: User): Promise<User> {
  const access = await externalAccessFor(user);
  if (access)
    attachAccess(user, {
      screens: [],
      actions: [],
      external: access.screens,
      menuHidden: access.menuHidden,
    });
  return user;
}

beforeAll(async () => {
  const { users } = await seedDemo();
  const store = getStore();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  const { createPortalLogin } = await import("@/lib/services/portal-access");
  const login = async (
    type: string,
    name: string,
    email: string,
    family: boolean,
  ) => {
    const party = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type,
      name,
      country: "CN",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      active: true,
    } as never);
    if (family)
      await store.create("party_families", {
        partyId: party.id,
        familyCode: FAMILY,
        createdByUserId: admin.id,
      } as never);
    return withAccess(
      await createPortalLogin(admin, {
        partyId: party.id,
        email,
        name: `Login ${name}`,
        role: "supplier",
        locale: "pt",
        password: "SenhaTeste123",
      }),
    );
  };
  await store.create("product_families", {
    code: FAMILY,
    name: "Utilidades",
    active: true,
  } as never);
  gpUser = await login("gp", GP_NAME, "gp@estudio.com", false);
  cheap = await login("trading", CHEAP, "barato@supplier.com", true);
  dear = await login("trading", DEAR, "caro@supplier.com", true);
  outsider = await login(
    "trading",
    "Supplier de Fora",
    "fora@supplier.com",
    false,
  );
});

const json = (value: unknown) => JSON.stringify(value);

describe("regras puras", () => {
  it("vence o menor preço; no empate, quem respondeu primeiro; sem aceite, ninguém", () => {
    const ids = ["a", "b"];
    type Candidate = Parameters<typeof rules.pickGpWinner>[0][number];
    const offer = (
      id: string,
      total: number | null,
      at: string,
      status = "accepted",
    ): Candidate =>
      ({
        id,
        status,
        totalUsd: total,
        answeredAt: at,
        prices: total === null ? null : { a: total / 2, b: total / 2 },
      }) as Candidate;
    expect(
      rules.pickGpWinner([offer("x", 10, "2"), offer("y", 8, "3")], ids)?.id,
    ).toBe("y");
    expect(
      rules.pickGpWinner([offer("x", 8, "2"), offer("y", 8, "1")], ids)?.id,
    ).toBe("y");
    expect(
      rules.pickGpWinner(
        [offer("x", null, "1", "invited"), offer("y", 5, "1", "declined")],
        ids,
      ),
    ).toBeNull();
    // Aceite sem o preço de um item não concorre.
    expect(
      rules.pickGpWinner([{ ...offer("x", 4, "1"), prices: { a: 4 } }], ids),
    ).toBeNull();
  });
});

describe("indicação do GP: preferência só no empate", () => {
  const ids = ["a"];
  type Candidate = Parameters<typeof rules.pickGpWinner>[0][number];
  const offer = (id: string, total: number, at: string): Candidate =>
    ({
      id,
      partnerId: `p-${id}`,
      status: "accepted",
      totalUsd: total,
      answeredAt: at,
      prices: { a: total },
    }) as Candidate;

  it("no empate do menor preço vence o indicado, mesmo respondendo depois", () => {
    const offers = [
      offer("x", 8, "1"),
      offer("mine", 8, "9"),
      offer("z", 9, "0"),
    ];
    const winner = rules.pickGpWinner(offers, ids, "p-mine")!;
    expect(winner.id).toBe("mine");
    expect(rules.gpWonByPreference(winner, offers, ids, "p-mine")).toBe(true);
    // Sem indicação, o empate segue com quem respondeu primeiro.
    expect(rules.pickGpWinner(offers, ids)?.id).toBe("x");
  });

  it("fora do empate a indicação não conta: vence o menor preço", () => {
    const offers = [offer("x", 7.99, "5"), offer("mine", 8, "1")];
    expect(rules.pickGpWinner(offers, ids, "p-mine")?.id).toBe("x");
    // O indicado sozinho no menor preço vence pelo preço, não pela preferência.
    const alone = [offer("x", 9, "1"), offer("mine", 8, "2")];
    const winner = rules.pickGpWinner(alone, ids, "p-mine")!;
    expect(winner.id).toBe("mine");
    expect(rules.gpWonByPreference(winner, alone, ids, "p-mine")).toBe(false);
  });
});

describe("book do GP, do envio à escolha", () => {
  it("o GP sobe sem Supplier, sem loja e sem nada obrigatório; o vínculo é com ele", async () => {
    expect(await gp.isGpUser(gpUser)).toBe(true);
    expect(await gp.isGpUser(cheap)).toBe(false);
    const launched = await partner.launchPartnerBooking(
      gpUser,
      sheet("ideia-do-estudio.xlsx", ["GP-1", "GP-2"]),
      { familyCode: FAMILY },
    );
    lotId = launched.id;
    expect(launched.status).toBe("preparing");
    expect(launched.gp).toBe("owner");
    const saved = (await getStore().get("booking_lots", lotId))!;
    expect(saved.gpPartyId).toBe(gpUser.partyId);
    expect(saved.partnerId ?? null).toBeNull();
    expect(saved.storeNumber ?? null).toBeNull();
    expect(saved.familyCode).toBe(FAMILY);
    // Ninguém é convidado antes do envio.
    expect(await gp.listGpOffersFor(cheap)).toEqual([]);
  });

  it("a arte do item: só o GP dono, só em preenchimento", async () => {
    const store = getStore();
    const [item] = await store.list("booking_items", { filter: { lotId } });
    const art = new File([new Uint8Array([1, 2, 3])], "arte.png", {
      type: "image/png",
    });
    await expect(gp.setGpItemArt(cheap, item.id, art)).rejects.toThrow();
    await gp.setGpItemArt(gpUser, item.id, art);
    expect(
      (await store.get("booking_items", item.id))!.artDocumentId,
    ).toBeTruthy();
  });

  it("no envio, os Suppliers da família são convidados (e só eles)", async () => {
    const sent = await partner.sendPartnerBooking(gpUser, lotId);
    expect(sent.status).toBe("draft");
    const offers = await getStore().list("booking_gp_offers", {
      filter: { lotId },
    });
    expect(offers.map((o) => o.partnerId).sort()).toEqual(
      [cheap.partyId, dear.partyId].sort(),
    );
    expect((await gp.listGpOffersFor(cheap)).map((o) => o.lotId)).toEqual([
      lotId,
    ]);
    expect(await gp.listGpOffersFor(outsider)).toEqual([]);
    expect(await gp.getGpBookView(outsider, lotId)).toBeNull();
    expect((await gp.pendingGpOffersFor(dear)).length).toBe(1);
  });

  it("o Supplier vê os itens e a arte, sem nada que identifique o GP", async () => {
    const view = (await gp.getGpBookView(cheap, lotId))!;
    expect(view.side).toBe("supplier");
    expect(view.items.length).toBe(2);
    expect(view.items.some((i) => i.artDocumentId)).toBe(true);
    expect(view.offer?.open).toBe(true);
    const text = json(view);
    expect(text).not.toContain(GP_NAME);
    expect(text).not.toContain("gp@estudio.com");
    expect(text).not.toContain("ideia-do-estudio");
    // A arte abre para o convidado; para quem não foi convidado, não.
    const { canAccessDocument } = await import("@/lib/services/documents");
    const doc = (await getStore().get(
      "documents",
      view.items.find((i) => i.artDocumentId)!.artDocumentId!,
    ))!;
    expect(await canAccessDocument(cheap, doc)).toBe(true);
    expect(await canAccessDocument(outsider, doc)).toBe(false);
  });

  it("o aceite exige a declaração e o preço de todos os itens", async () => {
    const view = (await gp.getGpBookView(cheap, lotId))!;
    const [a, b] = view.items.map((i) => i.id);
    const base = {
      accept: true,
      declared: true,
      currency: "USD" as const,
      incoterm: "FOB" as const,
      note: null,
    };
    await expect(
      gp.answerGpOffer(cheap, lotId, { ...base, prices: { [a]: 1.5 } }),
    ).rejects.toThrow("gp_offer_prices_required");
    await expect(
      gp.answerGpOffer(cheap, lotId, {
        ...base,
        declared: false,
        prices: { [a]: 1.5, [b]: 2 },
      }),
    ).rejects.toThrow("gp_offer_declare_required");
    await expect(
      gp.answerGpOffer(outsider, lotId, {
        ...base,
        prices: { [a]: 1, [b]: 1 },
      }),
    ).rejects.toThrow();
    const cheapOffer = await gp.answerGpOffer(cheap, lotId, {
      ...base,
      prices: { [a]: 1.5, [b]: 2 },
    });
    expect(cheapOffer.status).toBe("accepted");
    expect(cheapOffer.totalUsd).toBe(3.5);
    await gp.answerGpOffer(dear, lotId, {
      ...base,
      prices: { [a]: 3, [b]: 4 },
    });
  });

  it("a conversa: o GP só vê 'Fornecedor' e o Supplier só vê 'GP'", async () => {
    const forGp = (await gp.getGpBookView(gpUser, lotId))!;
    expect(forGp.side).toBe("gp");
    expect(forGp.counts).toEqual({ invited: 2, answered: 2, accepted: 2 });
    expect(forGp.threads.length).toBe(2);
    const thread = forGp.threads[0];
    await gp.postGpChat(gpUser, thread.offerId, "Pode fazer em vidro?");
    const offer = (await getStore().get("booking_gp_offers", thread.offerId))!;
    const supplier = offer.partnerId === cheap.partyId ? cheap : dear;
    await gp.postGpChat(supplier, thread.offerId, "Sim, em 30 dias.");
    // Outro Supplier não escreve na conversa alheia.
    const other = supplier === cheap ? dear : cheap;
    await expect(gp.postGpChat(other, thread.offerId, "oi")).rejects.toThrow();
    const gpText = json(await gp.getGpBookView(gpUser, lotId));
    for (const secret of [CHEAP, DEAR, "barato@supplier.com", "Login Supplier"])
      expect(gpText).not.toContain(secret);
    expect(gpText).toContain("Sim, em 30 dias.");
    const supplierText = json(await gp.getGpBookView(supplier, lotId));
    expect(supplierText).not.toContain(GP_NAME);
    expect(supplierText).not.toContain("Login Estúdio");
    expect(supplierText).toContain("Pode fazer em vidro?");
    // A lista e o book do GP também não trazem o Supplier.
    const list = json(await partner.listPartnerBookingLots(gpUser));
    expect(list).not.toContain(CHEAP);
  });

  it("antes do prazo nada é escolhido; depois, o menor preço vira o Supplier", async () => {
    const store = getStore();
    expect(await gp.sweepGpBooks()).toMatchObject({ closed: 0, chosen: 0 });
    expect(
      (await store.get("booking_lots", lotId))!.partnerId ?? null,
    ).toBeNull();
    const due = Date.parse(
      (await store.get("booking_lots", lotId))!.gpOfferDueAt!,
    );
    const report = await gp.sweepGpBooks(new Date(due + 1000));
    expect(report).toMatchObject({ closed: 1, chosen: 1 });
    const lot = (await store.get("booking_lots", lotId))!;
    expect(lot.partnerId).toBe(cheap.partyId);
    expect(lot.gpPartyId).toBe(gpUser.partyId);
    expect(lot.gpOfferClosedAt).toBeTruthy();
    const items = await store.list("booking_items", { filter: { lotId } });
    expect(items.map((i) => i.price).sort()).toEqual([1.5, 2]);
    expect(new Set(items.map((i) => i.currency))).toEqual(new Set(["USD"]));
    const offers = await store.list("booking_gp_offers", { filter: { lotId } });
    expect(offers.find((o) => o.partnerId === cheap.partyId)!.status).toBe(
      "won",
    );
    expect(offers.find((o) => o.partnerId === dear.partyId)!.status).toBe(
      "lost",
    );
    // O prazo fechou: ninguém mais responde.
    await expect(
      gp.answerGpOffer(dear, lotId, {
        accept: false,
        declared: false,
        currency: null,
        incoterm: null,
        prices: {},
        note: null,
      }),
    ).rejects.toThrow("gp_offer_closed");
    // O book aparece para o vencedor em Books, sem o nome do arquivo do GP.
    const won = (await partner.listPartnerBookingLots(cheap))!.find(
      (l) => l.id === lotId,
    )!;
    expect(won.gp).toBe("supplier");
    expect(won.fileName).not.toContain("ideia-do-estudio");
    // E o GP só conversa com o escolhido.
    const forGp = (await gp.getGpBookView(gpUser, lotId))!;
    expect(forGp.stage).toBe("chosen");
    expect(forGp.threads.length).toBe(1);
    expect(forGp.threads[0].chosen).toBe(true);
    // A Wellmix vê os nomes.
    const panel = (await gp.gpBookPanel(admin, lot))!;
    expect(panel.gpName).toBe(GP_NAME);
    expect(panel.offers.map((o) => o.partnerName).sort()).toEqual([
      CHEAP,
      DEAR,
    ]);
  });

  it("o GP valida a amostra dos itens do book dele; outro login, não", async () => {
    const store = getStore();
    const [item] = await store.list("booking_items", { filter: { lotId } });
    const now = new Date().toISOString();
    const request = await store.create("supplier_requests", {
      number: 9001,
      status: "answered",
      supplierId: cheap.partyId,
      bookingItemId: item.id,
      bookingLotId: lotId,
      item: { description: "Item GP-1", productName: "Item GP-1" },
      samplingNeed: "yes",
      createdByUserId: admin.id,
      sampling: {
        status: "submitted",
        round: 1,
        openedAt: now,
        submittedAt: now,
        files: [],
        history: [],
      },
    } as never);
    expect(await gp.userIsGpOfRequest(gpUser, request)).toBe(true);
    expect(await gp.userIsGpOfRequest(dear, request)).toBe(false);
    const pending = await gp.gpPendingFor(gpUser);
    expect(pending.samplings.map((s) => s.requestId)).toEqual([request.id]);
    const sampling = await import("@/lib/services/supplier-request-sampling");
    await expect(
      sampling.reviewSampling(dear, request.id, "approve", null),
    ).rejects.toThrow();
    // O GP não envia a amostra (isso é do Supplier).
    await expect(
      sampling.submitSampling(gpUser, request.id, null),
    ).rejects.toThrow();
    await expect(
      sampling.reviewSampling(gpUser, request.id, "reject", null),
    ).rejects.toThrow("sampling_reason_required");
    const reviewed = await sampling.reviewSampling(
      gpUser,
      request.id,
      "approve",
      null,
    );
    expect(reviewed.sampling?.status).toBe("approved");
    expect((await gp.gpPendingFor(gpUser)).samplings).toEqual([]);
  });

  it("sem aceite no prazo, o book espera a Wellmix, que convida de novo", async () => {
    const store = getStore();
    const launched = await partner.launchPartnerBooking(
      gpUser,
      sheet("segundo.xlsx", ["GP-9"]),
      {},
    );
    // Sem família: enviado, ninguém é convidado até a Wellmix escolher.
    await partner.sendPartnerBooking(gpUser, launched.id);
    expect(
      await store.list("booking_gp_offers", { filter: { lotId: launched.id } }),
    ).toEqual([]);
    expect(
      rules.gpBookStage((await store.get("booking_lots", launched.id))!),
    ).toBe("family");
    const { setBookingLotFamily } = await import("@/lib/services/booking-lots");
    await setBookingLotFamily(admin, launched.id, FAMILY);
    const invited = await store.list("booking_gp_offers", {
      filter: { lotId: launched.id },
    });
    expect(invited.length).toBe(2);
    const due = Date.parse(
      (await store.get("booking_lots", launched.id))!.gpOfferDueAt!,
    );
    await gp.sweepGpBooks(new Date(due + 1000));
    const closed = (await store.get("booking_lots", launched.id))!;
    expect(closed.partnerId ?? null).toBeNull();
    expect(rules.gpBookStage(closed)).toBe("no_offer");
    await expect(gp.reopenGpOffers(cheap, launched.id)).rejects.toThrow();
    expect(await gp.reopenGpOffers(admin, launched.id)).toBe(2);
    expect(
      rules.gpBookStage((await store.get("booking_lots", launched.id))!),
    ).toBe("offers");
  });
});

describe("indicação do GP: Supplier e fábrica opcionais", () => {
  const INDICATED = "Supplier Amigo do GP";
  const EMAIL = "amigo@supplier.com";
  const blank = {
    supplierName: "",
    supplierEmail: "",
    supplierContact: "",
    supplierCountry: "",
    factoryName: "",
    factoryCountry: "",
  };
  const accept = (user: User, lot: string, itemIds: string[], price: number) =>
    gp.answerGpOffer(user, lot, {
      accept: true,
      declared: true,
      currency: "USD",
      incoterm: "FOB",
      prices: Object.fromEntries(itemIds.map((id) => [id, price])),
      note: null,
    });

  it("só o GP dono indica, só antes do envio, e o e-mail precisa servir de login", async () => {
    const store = getStore();
    const launched = await partner.launchPartnerBooking(
      gpUser,
      sheet("indicado.xlsx", ["GP-21"]),
      { familyCode: FAMILY },
    );
    await expect(
      gp.setGpIndication(cheap, launched.id, { ...blank, factoryName: "X" }),
    ).rejects.toThrow();
    await expect(
      gp.setGpIndication(gpUser, launched.id, {
        ...blank,
        supplierName: INDICATED,
      }),
    ).rejects.toThrow("gp_indication_email_required");
    // E-mail que já é login de quem não é Supplier (aqui, o próprio GP).
    await expect(
      gp.setGpIndication(gpUser, launched.id, {
        ...blank,
        supplierName: INDICATED,
        supplierEmail: "gp@estudio.com",
      }),
    ).rejects.toThrow("gp_indication_email_taken");
    await gp.setGpIndication(gpUser, launched.id, {
      ...blank,
      supplierName: INDICATED,
      supplierEmail: EMAIL.toUpperCase(),
      supplierContact: "Sr. Amigo",
      factoryName: "Fábrica do GP",
    });
    expect(
      (await gp.gpIndicationOf(gpUser, launched.id))?.supplier?.email,
    ).toBe(EMAIL);
    expect(await gp.gpIndicationOf(cheap, launched.id)).toBeNull();
    // Nada nasce antes do envio.
    expect(
      (await store.list("parties")).some((p) => p.name === INDICATED),
    ).toBe(false);
    // Em branco, a indicação sai.
    await gp.setGpIndication(gpUser, launched.id, blank);
    expect(await gp.gpIndicationOf(gpUser, launched.id)).toBeNull();
  });

  it("no envio o Supplier novo é cadastrado, ganha o login, é convidado fora da família e vence só no empate", async () => {
    const store = getStore();
    const launched = await partner.launchPartnerBooking(
      gpUser,
      sheet("empate.xlsx", ["GP-31"]),
      { familyCode: FAMILY },
    );
    await gp.setGpIndication(gpUser, launched.id, {
      ...blank,
      supplierName: INDICATED,
      supplierEmail: EMAIL,
      supplierContact: "Sr. Amigo",
      factoryName: "Fábrica do GP",
    });
    await partner.sendPartnerBooking(gpUser, launched.id);
    const lot = (await store.get("booking_lots", launched.id))!;
    const party = (await store.get("parties", lot.gpSupplierId!))!;
    expect(party.name).toBe(INDICATED);
    expect(party.type).toBe("trading");
    expect(party.email).toBe(EMAIL);
    const factory = (await store.get("parties", lot.gpFactoryId!))!;
    expect(factory.type).toBe("factory");
    // O book continua sem Supplier e sem fábrica: a indicação é só registro.
    expect(lot.partnerId ?? null).toBeNull();
    expect(lot.supplierId ?? null).toBeNull();
    // O login do Supplier indicado nasceu, mesmo com a chave desligada.
    const [account] = await store.list("users", { filter: { email: EMAIL } });
    expect(account.partyId).toBe(party.id);
    expect(account.role).toBe("supplier");
    expect(account.mustChangePassword).toBe(true);
    expect(
      await store.list("users", { filter: { partyId: factory.id } }),
    ).toEqual([]);
    // Convidados: os dois da família e o indicado (fora da família).
    const offers = await store.list("booking_gp_offers", {
      filter: { lotId: lot.id },
    });
    expect(offers.map((o) => o.partnerId).sort()).toEqual(
      [cheap.partyId, dear.partyId, party.id].sort(),
    );
    const itemIds = (
      await store.list("booking_items", { filter: { lotId: lot.id } })
    ).map((i) => i.id);
    const indicated = await withAccess(account);
    // O da família responde primeiro; o indicado empata depois.
    await accept(cheap, lot.id, itemIds, 5);
    await accept(dear, lot.id, itemIds, 6);
    await accept(indicated, lot.id, itemIds, 5);
    await gp.sweepGpBooks(new Date(Date.parse(lot.gpOfferDueAt!) + 1000));
    const closed = (await store.get("booking_lots", lot.id))!;
    expect(closed.partnerId).toBe(party.id);
    // A Wellmix vê quem foi indicado; o GP vê só o que ele mesmo digitou.
    const panel = (await gp.gpBookPanel(admin, closed))!;
    expect(panel.gpSupplier?.name).toBe(INDICATED);
    expect(panel.offers.find((o) => o.indicated)?.partnerId).toBe(party.id);
    const view = (await gp.getGpBookView(gpUser, lot.id))!;
    expect(view.indication?.supplier).toBe(INDICATED);
    expect(json(view)).not.toContain(CHEAP);
  });

  it("com preço maior, o indicado perde; o cadastro que já existe não muda com o que o GP digitou", async () => {
    const store = getStore();
    const launched = await partner.launchPartnerBooking(
      gpUser,
      sheet("perde.xlsx", ["GP-41"]),
      { familyCode: FAMILY },
    );
    // Mesmo nome (o cadastro do teste anterior), outro e-mail e contato.
    await gp.setGpIndication(gpUser, launched.id, {
      ...blank,
      supplierName: INDICATED.toUpperCase(),
      supplierEmail: "outro@gp.com",
      supplierContact: "Outra pessoa",
    });
    const before = (await store.list("parties")).length;
    await partner.sendPartnerBooking(gpUser, launched.id);
    expect((await store.list("parties")).length).toBe(before);
    const lot = (await store.get("booking_lots", launched.id))!;
    const party = (await store.get("parties", lot.gpSupplierId!))!;
    expect(party.email).toBe(EMAIL);
    expect(
      await store.list("users", { filter: { email: "outro@gp.com" } }),
    ).toEqual([]);
    const [account] = await store.list("users", { filter: { email: EMAIL } });
    const indicated = await withAccess(account);
    const itemIds = (
      await store.list("booking_items", { filter: { lotId: lot.id } })
    ).map((i) => i.id);
    await accept(indicated, lot.id, itemIds, 5.01);
    await accept(cheap, lot.id, itemIds, 5);
    await gp.sweepGpBooks(new Date(Date.parse(lot.gpOfferDueAt!) + 1000));
    expect((await store.get("booking_lots", lot.id))!.partnerId).toBe(
      cheap.partyId,
    );
  });
});
