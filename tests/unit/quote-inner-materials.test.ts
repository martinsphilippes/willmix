import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { MATERIAL_VIDRO, sheetFor } from "./quote-sheet-fixture";
import { innerFromDemands, quoteInnerState } from "@/lib/quote-inner";
import {
  MATERIAL_SEED,
  matchMaterials,
  materialLabel,
  materialSeedId,
  materialsText,
  seedKeyFor,
} from "@/lib/materials";

/*
 * Inner exigido pelo cliente, material do catálogo e "Sem peso" na cotação
 * de compra (dono, 21/11/2026; docs/PURCHASE_DEMAND.md, "Inner do cliente,
 * material do catálogo e Sem peso").
 */
withTempStore();

const { approveQuoteSample } = await import("./helpers/sampling");

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const requests = await import("@/lib/services/requests");
const strategy = await import("@/lib/services/purchase-strategy");
const quotes = await import("@/lib/services/purchase-quote");
const { setPartyFamilies } = await import("@/lib/services/product-families");
const materials = await import("@/lib/services/materials");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
const { parseInnerRequirement } =
  await import("@/app/app/actions/request-items");
type User = import("@/lib/db").User;

describe("inner pelas demandas (puro)", () => {
  it("ninguém pediu: sem inner; todos o mesmo: exigido; diferente ou sem número: a Wellmix define", () => {
    expect(innerFromDemands([{}, { innerRequirement: null }])).toBeNull();
    expect(
      innerFromDemands([
        { innerRequirement: { qty: 24 } },
        { innerRequirement: { qty: 24 } },
      ]),
    ).toEqual({ qty: 24, issue: null, requested: null });
    expect(
      innerFromDemands([
        { innerRequirement: { qty: 24 } },
        { innerRequirement: { qty: 12 } },
      ]),
    ).toEqual({ qty: null, issue: "conflict", requested: [12, 24] });
    // Um pediu e o outro não: também é a Wellmix quem define (0 = sem inner).
    expect(innerFromDemands([{ innerRequirement: { qty: 24 } }, {}])).toEqual({
      qty: null,
      issue: "conflict",
      requested: [0, 24],
    });
    // Pedido sem o número: nada é inventado.
    expect(innerFromDemands([{ innerRequirement: { qty: null } }])).toEqual({
      qty: null,
      issue: "missing",
      requested: [],
    });
  });

  it("o que o fornecedor vê", () => {
    expect(quoteInnerState(undefined)).toEqual({ kind: "none" });
    expect(quoteInnerState({ qty: 24, issue: null })).toEqual({
      kind: "required",
      qty: 24,
    });
    expect(
      quoteInnerState({ qty: null, issue: "conflict", requested: [12, 24] }),
    ).toEqual({ kind: "pending", issue: "conflict", requested: [12, 24] });
    // A Wellmix decidiu não exigir: nada de inner.
    expect(quoteInnerState({ qty: null, issue: null })).toEqual({
      kind: "none",
    });
  });

  it("Nova solicitação: Não por padrão; Sim exige o número no envio e não no rascunho", () => {
    expect(parseInnerRequirement("", "")).toBeNull();
    expect(parseInnerRequirement("no", "24")).toBeNull();
    expect(parseInnerRequirement("yes", "24")).toEqual({ qty: 24 });
    expect(parseInnerRequirement("yes", "1.200")).toEqual({ qty: 1200 });
    expect(() => parseInnerRequirement("yes", "")).toThrow(
      "inner_qty_required",
    );
    expect(() => parseInnerRequirement("yes", "2,5")).toThrow(
      "inner_qty_required",
    );
    expect(parseInnerRequirement("yes", "", true)).toEqual({ qty: null });
  });
});

describe("catálogo de materiais (puro)", () => {
  const catalog = MATERIAL_SEED.map((m) => ({
    id: materialSeedId(m.pt),
    code: null as string | null,
    name: m.pt,
    otherNames: [m.en, m.zh],
    active: true,
  }));
  it("a lista inicial tem ids fixos e nomes únicos nos três idiomas", () => {
    const ids = catalog.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(MATERIAL_VIDRO);
    expect(MATERIAL_SEED.every((m) => m.pt && m.en && m.zh)).toBe(true);
  });
  it("a Composição do Sankhya vira os materiais do catálogo, com as grafias diferentes", () => {
    const hit = matchMaterials("Plástico / Papel", catalog);
    expect(hit.ids).toEqual(["mat-plastico", "mat-papel"]);
    expect(hit.unknown).toEqual([]);
    expect(
      matchMaterials(
        "plástico polipropileno e componentes eletronicos",
        catalog,
      ).ids,
    ).toEqual(["mat-polipropileno-pp", "mat-componentes-eletronicos"]);
    // O que não bate fica à vista para quem revisa, sem inventar.
    expect(matchMaterials("Vidro + unobtainium", catalog)).toEqual({
      ids: [MATERIAL_VIDRO],
      unknown: ["unobtainium"],
    });
    const byId = new Map(catalog.map((m) => [m.id, m]));
    // Um nome só (a tradução automática da tela cuida do idioma).
    expect(materialsText(["mat-plastico", "mat-papel"], byId)).toBe(
      "Plástico / Papel",
    );
  });
  it("Composição do Sankhya (03/12/2026): código e nome, o texto inteiro primeiro e a ligação com a lista inicial", () => {
    expect(
      materialLabel({ code: "29", name: "PP (PLASTICO POLIPROPILENO)" }),
    ).toBe("29 - PP (PLASTICO POLIPROPILENO)");
    expect(materialLabel({ code: null, name: "Vidro" })).toBe("Vidro");
    // A composição que é exatamente um material da lista inicial.
    expect(seedKeyFor("VIDRO")).toBe("vidro");
    expect(seedKeyFor("PLÁSTICO POLIPROPILENO")).toBe("polipropileno (pp)");
    expect(seedKeyFor("ACO INOXIDAVEL")).toBe("aco inox");
    // Combinação de materiais não é nenhum deles.
    expect(seedKeyFor("PP (PLASTICO POLIPROPILENO) + ABS")).toBeNull();
    // A composição combinada do Sankhya bate pelo texto inteiro.
    const sankhya = [
      {
        id: "snk-comp-54",
        code: "54",
        name: "PP (PLASTICO POLIPROPILENO) + PS (PLASTICO POLIESTIRENO)",
        otherNames: [],
        active: true,
      },
      {
        id: "snk-comp-143",
        code: "143",
        name: "PLÁSTICO",
        otherNames: [],
        active: true,
      },
      {
        id: "mat-plastico",
        code: "1",
        name: "PLASTICO",
        otherNames: ["Plástico", "Plastic", "塑料"],
        active: true,
      },
    ];
    expect(
      matchMaterials(
        "pp (plástico polipropileno) + ps (plástico poliestireno)",
        sankhya,
      ),
    ).toEqual({ ids: ["snk-comp-54"], unknown: [] });
    // Nome repetido no Sankhya: o de menor código.
    expect(matchMaterials("Plástico", sankhya).ids).toEqual(["mat-plastico"]);
  });
});

describe("na cotação de compra", () => {
  let buyer: User;
  let director: User;
  let admin: User;
  let joao: User;
  let supplierA: User;
  let supplierC: User;
  const T0 = new Date("2026-11-21T09:00:00-03:00");
  const plus = (hours: number) => new Date(T0.getTime() + hours * 3_600_000);

  beforeAll(async () => {
    const { users } = await seedDemo();
    // A encomenda não vira cotação sozinha aqui (dono, 22/11/2026): estes
    // testes exercitam a Estratégia manual ou outro assunto.
    await (await import("@/lib/settings")).setSetting("autoQuoteOrders", false);
    const by = (email: string) => users.find((u) => u.email === email)!;
    buyer = by("operador@wellmix.com");
    director = by("diretoria@wellmix.com");
    admin = by("admin@wellmix.com");
    joao = by("joao@lojista.com");
    supplierA = by("supplier.a@china.com");
    supplierC = by("supplier.c@china.com");
    await setPartyFamilies(admin, supplierC.partyId!, ["20000000"]);
  });

  async function openQuote(
    inners: Array<{ qty: number | null } | null>,
  ): Promise<import("@/lib/db").PurchaseQuote> {
    const ids: string[] = [];
    for (const inner of inners) {
      const d = await requests.createRequest(joao, {
        customerId: "cliente-joao",
        productId: "prod-jarra",
        productName: "Jarra",
        description: "Encomenda",
        quantity: 1000,
        unit: "un",
        innerRequirement: inner,
      });
      ids.push(d.id);
    }
    await strategy.sendToStrategy(buyer, ids);
    const decision = await strategy.chooseStrategy(buyer, {
      demandIds: ids,
      choice: "quote",
      note: null,
    });
    await strategy.decideStrategy(director, decision.id, {
      approve: true,
      note: null,
    });
    const fresh = (await getStore().get("purchase_decisions", decision.id))!;
    const quote = (await getStore().get("purchase_quotes", fresh.quoteId!))!;
    for (const r of await getStore().list("purchase_quote_responses", {
      filter: { quoteId: quote.id },
    }))
      await getStore().update("purchase_quote_responses", r.id, {
        invitedAt: T0.toISOString(),
        dueAt: plus(24).toISOString(),
      });
    return quote;
  }

  const answer = (sheets = [sheetFor("prod-jarra")]) => ({
    decline: false,
    currency: "USD",
    incoterm: "FOB",
    leadTimeDays: 40,
    port: "Ningbo",
    moq: 500,
    note: null,
    prices: [{ productId: "prod-jarra", unitPrice: 2 }],
    sheets,
  });
  const responseOf = async (quoteId: string, user: User) =>
    (
      await getStore().list("purchase_quote_responses", {
        filter: { quoteId, supplierId: user.partyId! },
      })
    )[0];

  it("a encomenda grava o inner do cliente; a cotação mostra travado e a vencedora leva para a solicitação", async () => {
    const quote = await openQuote([{ qty: 12 }]);
    expect(quote.items[0].inner).toEqual({
      qty: 12,
      issue: null,
      requested: null,
    });
    const demand = await getStore().get("requests", quote.demandIds[0]);
    expect(demand?.innerRequirement).toEqual({ qty: 12 });
    await quotes.answerQuote(supplierA, quote.id, answer(), plus(1));
    const rA = await responseOf(quote.id, supplierA);
    // A resposta guarda a exigência que ele viu; a ficha do par, nenhum inner.
    expect(rA.items?.[0]).toMatchObject({ innerRequired: 12 });
    const pair = (
      await getStore().list("supplier_product_sheets", {
        filter: { productId: "prod-jarra", supplierId: supplierA.partyId! },
      })
    )[0];
    expect(pair.data.innerBoxQty).toBeNull();
    // Só vence quem tem a amostra aprovada (dono, 22/11/2026).
    await approveQuoteSample(quote.id, rA.id);
    await quotes.chooseWinner(buyer, quote.id, rA.id, null, plus(25));
    const approved = await quotes.decideWinner(director, quote.id, {
      approve: true,
      note: null,
    });
    const [sr] = await getStore().list("supplier_requests", {
      filter: { id: approved.supplierRequestIds! },
    });
    expect(sr.item.innerQty).toBe(12);
  });

  it("inner pedido sem a quantidade: a Wellmix define (pendência do Comprador) e o fornecedor passa a ver", async () => {
    // A tela não deixa (Sim exige o número); vale para dado antigo ou
    // importado. A Estratégia leva uma encomenda só, sem produto repetido:
    // o caso de exigências diferentes fica no teste puro.
    const quote = await openQuote([{ qty: null }]);
    expect(quoteInnerState(quote.items[0].inner)).toEqual({
      kind: "pending",
      issue: "missing",
      requested: [],
    });
    const tasks = await quotes.quoteTaskDrafts(buyer, plus(1));
    expect(
      tasks.some(
        (d) => d.kind === "purchase_quote_inner" && d.link.endsWith(quote.id),
      ),
    ).toBe(true);
    // O fornecedor responde sem travar (a Wellmix vai confirmar). A já tem a
    // ficha do par (do teste anterior): responde só o comercial.
    await quotes.answerQuote(supplierA, quote.id, answer([]), plus(1));
    expect((await responseOf(quote.id, supplierA)).items?.[0]).toMatchObject({
      innerRequired: null,
    });
    // Fornecedor não define o inner; número quebrado não vale.
    await expect(
      quotes.setQuoteItemInner(supplierA, quote.id, "prod-jarra", 24),
    ).rejects.toThrow();
    await expect(
      quotes.setQuoteItemInner(buyer, quote.id, "prod-jarra", 2.5),
    ).rejects.toThrow("quote_inner_invalid");
    const saved = await quotes.setQuoteItemInner(
      buyer,
      quote.id,
      "prod-jarra",
      24,
      plus(2),
    );
    expect(quoteInnerState(saved.items[0].inner)).toEqual({
      kind: "required",
      qty: 24,
    });
    expect(saved.items[0].inner?.setByUserId).toBe(buyer.id);
    const after = await quotes.quoteTaskDrafts(buyer, plus(2));
    expect(
      after.some(
        (d) => d.kind === "purchase_quote_inner" && d.link.endsWith(quote.id),
      ),
    ).toBe(false);
    // "Não exigir inner": o fornecedor não vê nada de inner.
    const none = await quotes.setQuoteItemInner(
      buyer,
      quote.id,
      "prod-jarra",
      null,
      plus(3),
    );
    expect(quoteInnerState(none.items[0].inner)).toEqual({ kind: "none" });
  });

  it("material só do catálogo: id inventado ou desativado é recusado no servidor", async () => {
    const quote = await openQuote([null]);
    // B nunca vendeu: a ficha é pedida a ele.
    const supplierB = (
      await getStore().list("users", {
        filter: { email: "supplier.b@china.com" },
      })
    )[0];
    await setPartyFamilies(admin, supplierB.partyId!, ["20000000"]);
    await quotes.inviteMore(buyer, quote.id, [supplierB.partyId!], plus(0));
    await getStore().update(
      "purchase_quote_responses",
      (await responseOf(quote.id, supplierB)).id,
      { invitedAt: T0.toISOString(), dueAt: plus(24).toISOString() },
    );
    await expect(
      quotes.answerQuote(
        supplierB,
        quote.id,
        answer([sheetFor("prod-jarra", { materialIds: ["inventado"] })]),
        plus(1),
      ),
    ).rejects.toThrow("material_not_in_catalog");
    await getStore().update("materials", "mat-plastico", { active: false });
    await expect(
      quotes.answerQuote(
        supplierB,
        quote.id,
        answer([sheetFor("prod-jarra", { materialIds: ["mat-plastico"] })]),
        plus(1),
      ),
    ).rejects.toThrow("material_not_in_catalog");
    await getStore().update("materials", "mat-plastico", { active: true });
    // "Sem peso" vale: grava nulo com a marca, nunca zero.
    await quotes.answerQuote(
      supplierB,
      quote.id,
      answer([
        sheetFor("prod-jarra", {
          materialIds: ["mat-plastico", MATERIAL_VIDRO],
          grossWeightBoxKg: 12.5,
          grossUnknown: true,
        }),
      ]),
      plus(1),
    );
    const pair = (
      await getStore().list("supplier_product_sheets", {
        filter: { productId: "prod-jarra", supplierId: supplierB.partyId! },
      })
    )[0];
    expect(pair.data).toMatchObject({
      grossWeightBoxKg: null,
      grossWeightUnknown: true,
      materialIds: ["mat-plastico", MATERIAL_VIDRO],
      material: "Plástico / Vidro",
    });
  });

  it("o catálogo: carga inicial uma vez e depois a Composição do Sankhya (03/12/2026)", async () => {
    const first = await materials.listMaterials({ includeInactive: true });
    expect(first.length).toBe(MATERIAL_SEED.length);
    // Ler de novo não carrega outra vez.
    expect((await materials.listMaterials()).length).toBe(MATERIAL_SEED.length);
    // Sem a lista do Sankhya (sem credencial), nada muda.
    expect((await materials.syncMaterialsFromSankhya(admin)).skipped).toBe(
      "composition_not_loaded",
    );
    expect((await materials.listMaterials()).length).toBe(MATERIAL_SEED.length);
    // O fornecedor não atualiza a lista.
    await expect(materials.syncMaterialsFromSankhya(supplierA)).rejects.toThrow(
      "material_refresh_forbidden",
    );

    const lookups = (options: Array<{ code: string; name: string }>) =>
      writeSetting("sankhya.productLookups", {
        version: 3,
        loadedAt: new Date().toISOString(),
        lists: {
          composition: {
            source: {
              table: "AD_COMPOSICOES",
              code: "CODIGO",
              name: "DESCRICAO",
            },
            options,
            error: null,
          },
        },
      });
    await lookups([
      { code: "2", name: "VIDRO" },
      { code: "143", name: "PLÁSTICO" },
      { code: "1", name: "PLASTICO" },
      {
        code: "54",
        name: "PP (PLASTICO POLIPROPILENO) + PS (PLASTICO POLIESTIRENO)",
      },
    ]);
    const r = await materials.syncMaterialsFromSankhya(admin);
    expect(r).toMatchObject({ total: 4, linked: 2, created: 2, skipped: null });
    const catalog = await materials.materialCatalog();
    // O id da lista inicial fica (as fichas que o citam continuam valendo),
    // agora com o código e o nome do Sankhya.
    expect(catalog.get(MATERIAL_VIDRO)).toMatchObject({
      code: "2",
      name: "VIDRO",
      active: true,
    });
    // Nome repetido no Sankhya: o de menor código fica com a linha.
    expect(catalog.get("mat-plastico")).toMatchObject({
      code: "1",
      name: "PLASTICO",
    });
    expect(catalog.get("snk-comp-143")).toMatchObject({
      code: "143",
      active: true,
    });
    expect(catalog.get("snk-comp-54")?.name).toBe(
      "PP (PLASTICO POLIPROPILENO) + PS (PLASTICO POLIESTIRENO)",
    );
    // O que não é composição do Sankhya sai da escolha (não é apagado).
    expect(catalog.get("mat-papel")?.active).toBe(false);
    const active = await materials.listMaterials();
    expect(active.map((m) => m.code)).toEqual(["1", "2", "54", "143"]);
    // A busca acha pelos nomes antigos (o chinês da lista inicial).
    expect(catalog.get(MATERIAL_VIDRO)?.otherNames).toContain("玻璃");

    // A composição que saiu do Sankhya fica inativa; a que voltou, ativa.
    await lookups([
      { code: "2", name: "VIDRO" },
      { code: "1", name: "PLASTICO" },
      { code: "54", name: "PP + PS" },
    ]);
    const again = await materials.syncMaterialsFromSankhya(null);
    expect(again).toMatchObject({ updated: 1, deactivated: 1, created: 0 });
    const after = await materials.materialCatalog();
    expect(after.get("snk-comp-143")?.active).toBe(false);
    expect(after.get("snk-comp-54")?.name).toBe("PP + PS");
  });
});
