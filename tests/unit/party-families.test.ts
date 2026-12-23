import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";
import { sheetFor } from "./quote-sheet-fixture";

/*
 * Famílias do parceiro (dono, 18/11 e 23/12/2026; docs/PARTNER_FAMILIES.md):
 * as Categorias do grupo vêm da árvore do Sankhya (o 1º nível), cada linha
 * ganha a dela, a Família agrega as categorias, e Fornecedor, Trading, Supplier e Factory marcam
 * as famílias que atendem e entram na cotação de compra das linhas delas,
 * uma vez só, com o fornecedor principal preservado.
 */
const tree = vi.hoisted(() => ({
  groups: new Map<string, { name: string; parent: string | null }>(),
}));
vi.mock("@/lib/services/sankhya-product-families", () => ({
  sankhyaProductGroups: async () => tree.groups,
  resetSankhyaProductFamilies: () => {},
  sankhyaFamiliesByProduct: async () => new Map(),
  resetSankhyaFamiliesByProduct: () => {},
}));

withTempStore();

const { approveQuoteSample } = await import("./helpers/sampling");

const { getStore } = await import("@/lib/db");
const { PARTY_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
const { seedDemo } = await import("@/lib/seed");
const fam = await import("@/lib/services/product-families");
const pure = await import("@/lib/party-families");
const quotes = await import("@/lib/services/purchase-quote");
const requests = await import("@/lib/services/requests");
const strategy = await import("@/lib/services/purchase-strategy");
type User = import("@/lib/db").User;

let admin: User;
let buyer: User;
let director: User;
let sales: User;
let joao: User;
let supplierUser: User;
const party: Record<"trading" | "factory" | "supplier_partner", string> = {
  trading: "",
  factory: "",
  supplier_partner: "",
};

/** Árvore do Sankhya do teste: duas famílias com o mesmo nome. */
function setTree() {
  tree.groups = new Map([
    ["20000000", { name: "UTILIDADES DOMÉSTICAS", parent: null }],
    ["20100000", { name: "COZINHA", parent: "20000000" }],
    ["20101001", { name: "JARRAS", parent: "20100000" }],
    ["10000000", { name: "BRINQUEDOS", parent: null }],
    ["10100000", { name: "ANIMAIS", parent: "10000000" }],
    ["10101001", { name: "ANIMAIS A CORDA", parent: "10100000" }],
    ["110000000", { name: "BRINQUEDOS", parent: null }],
    ["110101001", { name: "ANIMAIS A CORDA", parent: "110000000" }],
    ["30000000", { name: "CUIDADOS PESSOAIS", parent: null }],
  ]);
}

beforeAll(async () => {
  const { users } = await seedDemo();
  // A encomenda não vira cotação sozinha aqui (dono, 22/11/2026): estes
  // testes exercitam a Estratégia manual ou outro assunto.
  await (await import("@/lib/settings")).setSetting("autoQuoteOrders", false);
  const by = (email: string) => users.find((u) => u.email === email)!;
  admin = by("admin@wellmix.com");
  buyer = by("operador@wellmix.com");
  director = by("diretoria@wellmix.com");
  sales = by("vendas@wellmix.com");
  joao = by("joao@lojista.com");
  supplierUser = by("supplier.a@china.com");
  const store = getStore();
  for (const type of Object.keys(party) as Array<keyof typeof party>) {
    const p = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type,
      name: `Parceiro ${type}`,
      legalName: null,
      country: "CN",
      email: null,
      phone: null,
      notes: null,
      active: true,
    } as never);
    party[type] = p.id;
  }
  // Linhas da demonstração com o grupo do Sankhya (a inflável vai para o
  // outro "BRINQUEDOS").
  await store.update("product_lines", "linha-utilidades", {
    sankhyaCode: "20101001",
    familyCode: null,
  });
  await store.update("product_lines", "linha-brinquedos", {
    sankhyaCode: "10101001",
  });
  await store.update("product_lines", "linha-inflaveis", {
    sankhyaCode: "110101001",
  });
});

describe("regras puras", () => {
  it("categoria = o topo da árvore; o grupo do topo é a própria categoria", () => {
    setTree();
    expect(pure.familyCodeOf("20101001", tree.groups)).toBe("20000000");
    expect(pure.familyCodeOf("110101001", tree.groups)).toBe("110000000");
    expect(pure.familyCodeOf("10000000", tree.groups)).toBe("10000000");
    expect(pure.familyCodeOf("0", tree.groups)).toBeNull();
    expect(pure.familyCodeOf("999", tree.groups)).toBeNull();
    const cycle = new Map([
      ["1", { name: "A", parent: "2" }],
      ["2", { name: "B", parent: "1" }],
    ]);
    expect(["1", "2"]).toContain(pure.familyCodeOf("1", cycle));
  });

  it("categorias da árvore por nome e código; busca da família pelo nome ou pela categoria", () => {
    setTree();
    const list = pure.familiesOfTree(tree.groups);
    expect(list.map((f) => f.code)).toEqual([
      "10000000",
      "110000000",
      "30000000",
      "20000000",
    ]);
    const toys = "Brinquedos BRINQUEDO, FUNS JOY";
    expect(pure.textMatches(toys, "brinq")).toBe(true);
    expect(pure.textMatches(toys, "funs")).toBe(true);
    expect(pure.textMatches(toys, "")).toBe(true);
    expect(pure.textMatches(toys, "vidro")).toBe(false);
  });

  it("os quatro tipos com família e na cotação", () => {
    for (const type of ["supplier", "trading", "supplier_partner", "factory"])
      expect(pure.servesFamilies(type)).toBe(true);
    for (const type of ["customer", "carrier", "gp", "partner"])
      expect(pure.servesFamilies(type)).toBe(false);
  });
});

describe("Categorias do grupo pelo Sankhya", () => {
  it("cria e atualiza pelo código, inativa a que sumiu, dá a família às linhas e converte as Linhas atendidas", async () => {
    setTree();
    const store = getStore();
    const result = await fam.syncProductFamilies(admin);
    expect(result).toMatchObject({ families: 4, created: 1, inactivated: 3 });
    const all = await fam.listGroupCategories({ includeInactive: true });
    const byCode = new Map(all.map((f) => [f.code, f]));
    // Nome com acento do Sankhya; a chave pelo nome é a da Nova solicitação.
    expect(byCode.get("20000000")).toMatchObject({
      name: "UTILIDADES DOMÉSTICAS",
      nameKey: "fm:UTILIDADES_DOMESTICAS",
      active: true,
    });
    expect(byCode.get("30000000")?.active).toBe(true);
    // A da demonstração que não está na árvore fica inativa (não some).
    expect(byCode.get("40000000")?.active).toBe(false);
    expect((await fam.listGroupCategories()).map((f) => f.code)).not.toContain(
      "40000000",
    );
    expect(
      (await store.get("product_lines", "linha-utilidades"))!.familyCode,
    ).toBe("20000000");
    expect(
      (await store.get("product_lines", "linha-inflaveis"))!.familyCode,
    ).toBe("110000000");
    const again = await fam.syncProductFamilies(admin);
    expect(again).toMatchObject({ created: 0 });
    expect(
      (await fam.listGroupCategories({ includeInactive: true })).length,
    ).toBe(7);
    const audits = await store.list("audit_log", {
      filter: { action: "product_families.sync" },
    });
    expect(audits.length).toBeGreaterThanOrEqual(2);
  });

  it("sem o Sankhya: nada muda; atualizar pelo administrador avisa", async () => {
    const saved = tree.groups;
    tree.groups = new Map();
    expect(await fam.syncProductFamilies(null)).toBeNull();
    await expect(fam.refreshFamiliesFromSankhya(admin)).rejects.toThrow(
      "families_sankhya_unavailable",
    );
    await expect(fam.refreshFamiliesFromSankhya(buyer)).rejects.toThrow(
      "forbidden",
    );
    tree.groups = saved;
  });
});

describe("famílias do parceiro", () => {
  it("cada parceiro dos quatro tipos grava as suas, independentes", async () => {
    await fam.setPartyFamilies(admin, party.trading, ["10000000", "160000000"]);
    await fam.setPartyFamilies(admin, party.factory, ["20000000"]);
    await fam.setPartyFamilies(admin, party.supplier_partner, ["10000000"]);
    await fam.setPartyFamilies(admin, "fornecedor-c", ["10000000", "20000000"]);
    expect(await fam.partyFamilyCodes(party.trading)).toEqual([
      "10000000",
      "160000000",
    ]);
    expect(await fam.partyFamilyCodes(party.factory)).toEqual(["20000000"]);
    expect(await fam.partyFamilyCodes(party.supplier_partner)).toEqual([
      "10000000",
    ]);
    expect(await fam.partyFamilyCodes("fornecedor-c")).toEqual([
      "10000000",
      "20000000",
    ]);
    // Trocar a lista: tira o que saiu, com a Auditoria antes e depois.
    expect(
      await fam.setPartyFamilies(admin, party.trading, ["160000000"]),
    ).toEqual({ added: 0, removed: 1 });
    expect(await fam.partyFamilyCodes(party.trading)).toEqual(["160000000"]);
    const [audit] = await getStore().list("audit_log", {
      filter: { action: "party.families", entityId: party.trading },
      orderBy: "createdAt",
      direction: "desc",
    });
    expect(audit.before).toEqual({ families: ["10000000", "160000000"] });
    expect(audit.after).toEqual({ families: ["160000000"] });
  });

  it("regras de hoje: equipe com Cadastros; tipo sem família e código desconhecido recusam", async () => {
    await expect(
      fam.setPartyFamilies(admin, "cliente-joao", ["10000000"]),
    ).rejects.toThrow("family_party_type");
    await expect(
      fam.setPartyFamilies(admin, party.factory, ["99999999"]),
    ).rejects.toThrow("family_unknown");
    await expect(
      fam.setPartyFamilies(supplierUser, party.factory, ["10000000"]),
    ).rejects.toThrow("forbidden");
    // Vendas não abre Cadastros.
    await expect(
      fam.setPartyFamilies(sales, party.factory, ["10000000"]),
    ).rejects.toThrow();
    expect(await fam.partyFamilyCodes(party.factory)).toEqual(["20000000"]);
  });
});

describe("Suppliers da Família, pelo lado dela (dono, 23/12/2026)", () => {
  const save = async (user: User, ids: string[]) => {
    const family = { code: "70000000", name: "Wellmix Glass" };
    return fam.applyFamilySuppliers(
      user,
      family,
      await fam.planFamilySuppliers(user, family, ids),
    );
  };
  const ofFamily = async () =>
    (await fam.familySuppliers()).ofFamily("70000000").map((s) => s.id);

  it("grava o mesmo vínculo do parceiro, sem tocar na Factory nem nas outras famílias", async () => {
    const before = await fam.partyFamilyCodes(party.trading);
    const factoryBefore = await fam.partyFamilyCodes(party.factory);
    await fam.setPartyFamilies(admin, party.factory, [
      ...factoryBefore,
      "70000000",
    ]);
    expect(await save(admin, [party.trading])).toBe(true);
    // O código do Sankhya é o que a lista mostra.
    await getStore().update("parties", party.trading, { sankhyaCode: "4455" });
    expect((await fam.familySuppliers()).ofFamily("70000000")[0].code).toBe(
      "4455",
    );
    await getStore().update("parties", party.trading, { sankhyaCode: null });
    expect(await save(admin, [party.trading])).toBe(false);
    expect(await ofFamily()).toEqual([party.trading]);
    expect(await fam.partyFamilyCodes(party.trading)).toEqual(
      [...before, "70000000"].sort(),
    );
    // Inativo depois de vinculado: continua à vista e pode ficar.
    await getStore().update("parties", party.trading, { active: false });
    expect(await ofFamily()).toEqual([party.trading]);
    expect(await save(admin, [party.trading])).toBe(false);
    expect(await save(admin, [])).toBe(true);
    // Inativo não entra de novo.
    await expect(save(admin, [party.trading])).rejects.toThrow(
      "family_supplier_unknown",
    );
    await getStore().update("parties", party.trading, { active: true });
    expect(await fam.partyFamilyCodes(party.trading)).toEqual(before);
    expect(await fam.partyFamilyCodes(party.factory)).toContain("70000000");
    await fam.setPartyFamilies(admin, party.factory, factoryBefore);
    const log = await getStore().list("audit_log", {
      filter: { action: "family.suppliers", entityId: "70000000" },
    });
    expect(log).toHaveLength(2);
  });

  it("recusa Factory, cliente e quem é de fora", async () => {
    for (const id of [party.factory, "cliente-joao", "nao-existe"])
      await expect(save(admin, [id])).rejects.toThrow(
        "family_supplier_unknown",
      );
    await expect(save(supplierUser, [party.trading])).rejects.toThrow(
      "forbidden",
    );
  });
});

describe("cotação de compra pelas famílias", () => {
  it("quem marcou a família da linha entra, dos quatro tipos, uma vez só; o principal continua", async () => {
    const store = getStore();
    // Brinquedos (família 10000000): Supplier e o fornecedor C marcaram; o
    // fornecedor principal da boneca também entra; a Trading é de Cerâmica;
    // a Factory é de utilidades.
    const boneca = (await store.get("products", "prod-boneca"))!;
    const ids = await quotes.supplierIdsForLines(["linha-brinquedos"]);
    expect(ids).toContain(party.supplier_partner);
    expect(ids).toContain("fornecedor-c");
    if (boneca.supplierId) expect(ids).toContain(boneca.supplierId);
    expect(ids).not.toContain(party.trading);
    expect(ids).not.toContain(party.factory);
    expect(new Set(ids).size).toBe(ids.length);
    // O principal também marcado pela família: continua uma vez só.
    if (boneca.supplierId) {
      await fam.setPartyFamilies(admin, boneca.supplierId, ["10000000"]);
      const again = await quotes.supplierIdsForLines(["linha-brinquedos"]);
      expect(again.filter((id) => id === boneca.supplierId)).toHaveLength(1);
    }
    // Infláveis (outra categoria da mesma Família): os mesmos marcados.
    const inflatables = await quotes.supplierIdsForLines(["linha-inflaveis"]);
    expect(inflatables).toContain(party.supplier_partner);
    expect(inflatables).not.toContain(party.trading);
    // Inativo não entra; cliente (mesmo com o vínculo) não entra.
    await store.update("parties", party.supplier_partner, { active: false });
    expect(
      await quotes.supplierIdsForLines(["linha-brinquedos"]),
    ).not.toContain(party.supplier_partner);
    await store.update("parties", party.supplier_partner, { active: true });
    await store.create("party_families", {
      partyId: "cliente-joao",
      familyCode: "10000000",
      createdByUserId: null,
    });
    expect(
      await quotes.supplierIdsForLines(["linha-brinquedos"]),
    ).not.toContain("cliente-joao");
  });

  it("a família manda: desmarcar tira da cotação e atualizar do Sankhya não refaz", async () => {
    await fam.setPartyFamilies(admin, "fornecedor-b", ["20000000"]);
    expect(await quotes.supplierIdsForLines(["linha-utilidades"])).toContain(
      "fornecedor-b",
    );
    // Desmarcou: sai da cotação de utilidades; o principal continua.
    await fam.setPartyFamilies(admin, "fornecedor-b", []);
    const ids = await quotes.supplierIdsForLines(["linha-utilidades"]);
    expect(ids).not.toContain("fornecedor-b");
    expect(ids).toContain("fornecedor-a");
    // Outra atualização do Sankhya não refaz a família desmarcada.
    await fam.refreshFamiliesFromSankhya(admin);
    expect(await fam.partyFamilyCodes("fornecedor-b")).toEqual([]);
    expect(
      await quotes.supplierIdsForLines(["linha-utilidades"]),
    ).not.toContain("fornecedor-b");
  });

  it("linha sem a família gravada: calculada pela árvore e gravada", async () => {
    const store = getStore();
    await store.update("product_lines", "linha-brinquedos", {
      familyCode: null,
    });
    expect(await fam.familyCodesForLines(["linha-brinquedos"])).toEqual([
      "10000000",
    ]);
    expect(
      (await store.get("product_lines", "linha-brinquedos"))!.familyCode,
    ).toBe("10000000");
  });

  it("a Factory da família é convidada, responde, vence e vira o fornecedor da solicitação; a Trading entra pelo convite", async () => {
    const store = getStore();
    const factoryUser = await store.create("users", {
      email: "factory-family@test.com",
      name: "Factory",
      role: "supplier",
      partyId: party.factory,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
    } as never);
    // A Factory só é convidada com a autorização da Wellmix para o produto
    // (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md).
    const { setFactoryAuthorization } =
      await import("@/lib/services/supplier-primacy");
    await setFactoryAuthorization(admin, {
      partyId: party.factory,
      scope: "product",
      refId: "prod-jarra",
      on: true,
    });
    const T0 = new Date();
    const plus = (h: number) => new Date(T0.getTime() + h * 3_600_000);
    const d = await requests.createRequest(joao, {
      customerId: "cliente-joao",
      productId: "prod-jarra",
      productName: "Jarra",
      description: "Encomenda",
      quantity: 1000,
      unit: "un",
    });
    const decision = await strategy.chooseStrategy(buyer, {
      demandIds: [d.id],
      choice: "quote",
      note: null,
    });
    await strategy.decideStrategy(director, decision.id, {
      approve: true,
      note: null,
    });
    const quoteId = (await store.get("purchase_decisions", decision.id))!
      .quoteId!;
    let responses = await store.list("purchase_quote_responses", {
      filter: { quoteId },
    });
    // Utilidades (família 20000000): a Factory e o fornecedor C pela
    // família, cada um uma vez.
    const invited = responses.map((r) => r.supplierId);
    expect(invited).toContain(party.factory);
    expect(invited).toContain("fornecedor-c");
    expect(new Set(invited).size).toBe(invited.length);
    // Convite à mão: a Trading (outro tipo) também pode.
    expect(await quotes.inviteMore(buyer, quoteId, [party.trading])).toBe(1);
    responses = await store.list("purchase_quote_responses", {
      filter: { quoteId },
    });
    for (const r of responses)
      await store.update("purchase_quote_responses", r.id, {
        invitedAt: T0.toISOString(),
        dueAt: plus(24).toISOString(),
      });
    await quotes.answerQuote(
      factoryUser,
      quoteId,
      {
        decline: false,
        prices: [{ productId: "prod-jarra", unitPrice: 1.5 }],
        currency: "USD",
        incoterm: "FOB",
        leadTimeDays: 30,
        port: "Ningbo",
        moq: 500,
        note: null,
        sheets: [sheetFor("prod-jarra")],
      },
      plus(1),
    );
    const mine = responses.find((r) => r.supplierId === party.factory)!;
    // Só vence quem tem a amostra aprovada (dono, 22/11/2026).
    await approveQuoteSample(quoteId, mine.id);
    await quotes.chooseWinner(buyer, quoteId, mine.id, null, plus(25));
    const approved = await quotes.decideWinner(director, quoteId, {
      approve: true,
      note: null,
    });
    const [sr] = await store.list("supplier_requests", {
      filter: { id: approved.supplierRequestIds! },
    });
    expect(sr.supplierId).toBe(party.factory);
  });
});
