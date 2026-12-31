import { beforeAll, describe, expect, it, vi } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
 * catálogo cobre a planilha de cadastro e a tela do Sankhya, o de-para acha
 * as colunas no dicionário, os valores vão no formato do Sankhya e o
 * produto da cotação aprovada é cadastrado no portal pela tela nova.
 */
withTempStore();

/*
 * Sankhya de mentira, desligado por padrão (os testes de sempre seguem "sem
 * Sankhya"). Ligado, responde aos produtos do NCM, ao REFFORN depois da
 * inclusão e guarda as gravações; o resto (dicionário, grupos) fica fora do
 * ar, como o portal já trata.
 */
const erp = {
  on: false,
  /** Linhas da TGFPRO com o NCM pedido. */
  ncmRows: [] as Array<Record<string, unknown>>,
  /** O REFFORN que o Sankhya devolve depois da inclusão. */
  refforn: null as string | null,
  /** O CODPROD que a inclusão devolve (nulo: a resposta não traz). */
  created: "31001" as string | null,
  /** O CODIPI do NCM na TGFIPN (nulo: o NCM não está lá). */
  ipi: 7 as number | null,
  /** Caixas (CODVOL) que o produto já tem na TGFVOA. */
  volumes: [] as string[],
  /** Sub-aba → códigos que o produto já tem. */
  tabs: {} as Record<string, number[]>,
  removes: [] as Array<{ entity: string; pk: Record<string, unknown> }>,
  saves: [] as Array<{
    entity: string;
    values: Record<string, unknown>;
    pk?: Record<string, unknown>;
    returnFields?: string[];
  }>,
  sql: [] as string[],
  loads: [] as Array<{ entity: string; where?: string }>,
  /** A lista de Pantones do Sankhya (AD_PANTONES). */
  pantones: [] as Array<{ CODIGO: number; NOME: string }>,
  /** EAN das caixas na consulta de produto (técnico, 15/12/2026). */
  eans: {} as Record<string, string | null>,
  /** Chamadas de serviço (a STP do EAN das caixas). */
  services: [] as Array<{ serviceName: string; body: unknown }>,
};
vi.mock("@/lib/integrations/sankhya-settings", async (importOriginal) => {
  const real =
    await importOriginal<
      typeof import("@/lib/integrations/sankhya-settings")
    >();
  return {
    ...real,
    getSankhyaConfigStatus: async () => {
      const status = await real.getSankhyaConfigStatus();
      return erp.on
        ? { ...status, config: { baseUrl: "https://erp.test" } as never }
        : status;
    },
    getSankhyaErpSettings: async () => {
      const value = await real.getSankhyaErpSettings();
      return erp.on
        ? {
            ...value,
            ordersEnabled: true,
            // O fixo vale onde o NCM não traz; o do NCM vale por cima.
            productDefaults: { CODLOCALPADRAO: "101", CSTIPIENT: "99" },
          }
        : value;
    },
  };
});
vi.mock("@/lib/integrations/sankhya-client", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/integrations/sankhya-client")
  >()),
  executeQuery: async (sql: string) => {
    erp.sql.push(sql);
    if (!erp.on) throw new Error("Sankhya fora do ar");
    if (sql.includes("FROM TGFPRO WHERE NCM IN"))
      return { columns: [], rows: erp.ncmRows };
    if (sql.startsWith("SELECT REFFORN, REFERENCIA FROM TGFPRO"))
      return {
        columns: ["REFFORN", "REFERENCIA"],
        rows: [{ REFFORN: erp.refforn, REFERENCIA: "7891234567895" }],
      };
    if (sql.startsWith("SELECT REFERENCIA FROM TGFPRO"))
      return {
        columns: ["REFERENCIA"],
        rows: [{ REFERENCIA: "7891234567895" }],
      };
    if (sql.includes("FROM sankhya.VW_AD_PRODUTO_WELL"))
      return { columns: ["EAN_CX", "EAN_IN", "EAN_C1"], rows: [erp.eans] };
    if (sql.includes("FROM TGFIPN"))
      return { columns: ["CODIPI"], rows: [{ CODIPI: erp.ipi }] };
    if (sql.includes("FROM TGFVOA"))
      return {
        columns: ["CODVOL"],
        rows: erp.volumes.map((v) => ({ CODVOL: v })),
      };
    // O Pantone digitado procurado na lista do Sankhya (dono, 11/12/2026).
    if (sql.includes("AS NOME FROM AD_PANTONES"))
      return { columns: ["CODIGO", "NOME"], rows: erp.pantones };
    const tab = /^SELECT CODIGO FROM (AD_\w+) WHERE CODPROD/.exec(sql);
    if (tab)
      return {
        columns: ["CODIGO"],
        rows: (erp.tabs[tab[1]] ?? []).map((c) => ({ CODIGO: c })),
      };
    throw new Error("Sankhya fora do ar");
  },
  // A STP do EAN das caixas: o Sankhya calcula o da caixa pedida.
  callService: async (serviceName: string, body: unknown) => {
    erp.services.push({ serviceName, body });
    const unit = JSON.stringify(body).match(/"CODVOL","\$":"(\w+)"/)?.[1];
    if (unit === "CX") erp.eans.EAN_CX = "17891234567892";
    return { status: "1" };
  },
  datasetRemove: async (input: {
    entity: string;
    pk: Record<string, unknown>;
  }) => {
    erp.removes.push(input);
  },
  datasetSave: async (input: {
    entity: string;
    values: Record<string, unknown>;
    pk?: Record<string, unknown>;
    returnFields?: string[];
  }) => {
    erp.saves.push(input);
    if (!input.pk && input.entity === "Produto" && erp.created)
      return { columns: ["CODPROD"], rows: [{ CODPROD: erp.created }] };
    // O Pantone novo: o Sankhya numera depois do maior.
    if (input.entity === "AD_PANTONES") {
      const code = Math.max(0, ...erp.pantones.map((p) => p.CODIGO)) + 1;
      erp.pantones.push({ CODIGO: code, NOME: String(input.values.DESCRICAO) });
      return { columns: ["CODIGO"], rows: [{ CODIGO: code }] };
    }
    return { columns: [], rows: [] };
  },
  loadRecords: async (input: { entity: string; where?: string }) => {
    erp.loads.push(input);
    return {
      columns: ["CODPROD"],
      rows: erp.created ? [] : [{ CODPROD: "31000" }, { CODPROD: "31007" }],
      total: null,
      hasMore: false,
      page: 0,
    };
  },
}));

const lib = await import("@/lib/product-registration");
const { dictionaries } = await import("@/i18n/dictionaries");
const { flowStepsOf } = await import("@/lib/flow");
const { kindGate } = await import("@/lib/task-owner");
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const requests = await import("@/lib/services/supplier-requests");
const sampling = await import("@/lib/services/supplier-request-sampling");
const reg = await import("@/lib/services/product-registration");
const { pendingTasksFor } = await import("@/lib/services/tasks");
type User = import("@/lib/db").User;

const fieldOf = (id: string) =>
  lib.REGISTRATION_FIELDS.find((f) => f.id === id);

describe("catálogo de campos", () => {
  it("DUN-14 das caixas: lido do Sankhya (EAN_CX, EAN_IN/EAN_C1), não enviado", () => {
    expect(fieldOf("dunMaster")).toMatchObject({
      portalOnly: true,
      generated: true,
      readFrom: "EAN_CX",
    });
    expect(fieldOf("dunInner")?.readFrom).toBe("EAN_IN / EAN_C1");
  });

  it("só os campos da devolutiva do técnico do Sankhya (28/11/2026), sem repetir", () => {
    const ids = lib.REGISTRATION_FIELDS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    // O dono tirou do dicionário: não estão mais no formulário.
    for (const gone of [
      "supplierName",
      "factoryName",
      "factoryStore",
      "supplierContact",
      "company",
      "colors",
      "ipiCode",
      "additionalInfo",
    ])
      expect(fieldOf(gone), gone).toBeUndefined();
    // Novos: a fábrica (parceiro), as observações e as informações.
    expect(fieldOf("factory")).toMatchObject({
      type: "partner",
      column: "CODFAB",
    });
    expect(fieldOf("obsInfo")?.column).toBe("AD_OBSWELLMIX");
    expect(fieldOf("specificationInfo")?.column).toBe("AD_OBS_GP_COMPRAS");
    // Nenhum campo grava numa coluna que o Sankhya preenche sozinho.
    const columns = lib.REGISTRATION_FIELDS.map((f) => f.column);
    for (const never of lib.NEVER_SEND) expect(columns).not.toContain(never);
    // Vários por produto: cada um com a sua sub-aba e a sua lista.
    expect(
      lib.REGISTRATION_FIELDS.filter((f) => f.type === "multi").map((f) => [
        f.id,
        f.subEntity,
        f.lookup,
      ]),
    ).toEqual([
      ["seasonality", "AD_SAZONALIDADEPROD", "seasonality"],
      ["composition", "AD_COMPOSICAOPROD", "composition"],
      ["requestedColor", "AD_CORPROD", "color"],
      ["pantone", "AD_PANTONEPROD", "pantone"],
    ]);
    // Medidas (técnico): a peça em AD_EMB…, a embalagem individual nas nativas.
    expect(fieldOf("height")?.column).toBe("AD_EMBALTURA");
    expect(fieldOf("packHeight")?.column).toBe("ALTURA");
    expect(fieldOf("descrPt")?.max).toBe(100);
  });

  it("todo campo e toda seção têm o texto em pt, en e zh", () => {
    for (const lang of ["pt", "en", "zh"] as const) {
      const dict = dictionaries[lang] as Record<string, string>;
      for (const f of lib.REGISTRATION_FIELDS)
        expect(dict[`productRegistration.field.${f.id}`], f.id).toBeTruthy();
      for (const s of lib.REGISTRATION_SECTIONS)
        expect(dict[`productRegistration.section.${s}`], s).toBeTruthy();
      expect(dict["flow.step.new-product.registration"]).toBeTruthy();
    }
  });

  it("a pendência conta no passo Cadastrar produto, para quem abre a tela dele", () => {
    expect(
      flowStepsOf({ kind: "product_registration" }).map(
        (s) => `${s.block}/${s.key}`,
      ),
    ).toEqual(["new-product/registration"]);
    expect(kindGate("product_registration")).toEqual({
      screen: "productRegistration",
    });
  });

  it("a tela nasce para o Cadastro e o Comprador (dono, 04/12/2026); o Gerente de produto, o Planejamento, o designer e Vendas não", async () => {
    const { canOpen } = await import("@/lib/auth/screens");
    const who = (fn: string) =>
      ({ role: "operator", functions: [fn] }) as Parameters<typeof canOpen>[0];
    expect(canOpen(who("catalog"), "productRegistration")).toBe(true);
    expect(canOpen(who("buyer"), "productRegistration")).toBe(true);
    // O GP só consulta o cadastro do item dele (conversa); quem cadastra é o
    // Cadastro (e o Comprador), que não trabalha books.
    for (const fn of [
      "product_manager",
      "planner",
      "designer",
      "sales",
      "quality",
    ])
      expect(canOpen(who(fn), "productRegistration"), fn).toBe(false);
    expect(canOpen(who("product_manager"), "booking")).toBe(true);
    expect(canOpen(who("catalog"), "booking")).toBe(false);
  });
});

describe("de-para com a TGFPRO", () => {
  const dictionary: import("@/lib/product-registration").ProductDictionary = {
    loadedAt: "2026-11-26T12:00:00.000Z",
    fields: [
      { column: "DESCRPROD", label: "Descrição", type: "S" },
      { column: "REFFORN", label: "Referência do Fornecedor", type: "S" },
      { column: "MARCA", label: "Marca", type: "S" },
      { column: "CODMARCA", label: "Marca", type: "I" },
      { column: "CODGRUPOPROD", label: "Grupo", type: "I" },
      { column: "CODVOL", label: "Unidade padrão", type: "S" },
      { column: "NCM", label: "NCM", type: "S" },
      { column: "PESOBRUTO", label: "Peso Bruto", type: "F" },
      { column: "AD_GP_RESPONSAVEL", label: "Gerente de Produto", type: "I" },
      { column: "AD_FACTORYCODE", label: "Factory Code", type: "S" },
      { column: "AD_OBRIGACERTINM", label: "Obrig. INMETRO", type: "S" },
      { column: "AD_SITUACAOEMB", label: "Situação Embalagem", type: "S" },
      { column: "AD_DHDESCONTINUADO", label: "Data Descontinuado", type: "H" },
    ],
    options: {
      AD_SITUACAOEMB: [
        { value: "1", label: "Nova" },
        { value: "2", label: "Alterações (fonte, cor, foto)" },
      ],
    },
  };

  it("sem dicionário, só as colunas conhecidas", () => {
    const cols = lib.resolveColumns(null);
    expect(cols.descrPt.column).toBe("DESCRPROD");
    expect(cols.group.column).toBe("CODGRUPOPROD");
    // A marca vai pelo nome (MARCA); o CODMARCA o Sankhya preenche.
    expect(cols.brand.column).toBe("MARCA");
    // Supplier e fábrica: os dois pelo código do parceiro.
    expect(cols.supplierCode.column).toBe("CODPARCFORN");
    expect(cols.factory.column).toBe("CODFAB");
    expect(cols.productManager.column).toBe("AD_GP_RESPONSAVEL");
    // Sub-abas e caixas ficam fora da TGFPRO.
    expect(cols.composition).toMatchObject({ column: null, source: "none" });
    expect(cols.masterQty).toMatchObject({ column: null, source: "none" });
  });

  it("com o dicionário, acha os personalizados pela descrição; coluna conhecida ausente não vai", () => {
    const cols = lib.resolveColumns(dictionary);
    expect(cols.productManager).toMatchObject({
      column: "AD_GP_RESPONSAVEL",
      source: "known",
    });
    expect(cols.factoryCode.column).toBe("AD_FACTORYCODE");
    expect(cols.inmetro.column).toBe("AD_OBRIGACERTINM");
    expect(cols.packageStatus.options).toHaveLength(2);
    // CODPAIS não está neste dicionário: não vai (o Sankhya recusaria tudo).
    expect(cols.country).toMatchObject({ column: null, absent: true });
  });

  it("o administrador corrige a coluna ou desliga o campo", () => {
    const cols = lib.resolveColumns(dictionary, {
      productManager: "-",
      descrSale: "DESCRPROD",
      pantone: "AD_GP_RESPONSAVEL",
    });
    expect(cols.productManager).toMatchObject({ column: null, source: "off" });
    // DESCRPROD já é da descrição em português: o segundo fica de fora.
    expect(cols.descrSale.column).toBeNull();
    expect(cols.pantone).toMatchObject({
      column: "AD_GP_RESPONSAVEL",
      source: "override",
    });
  });

  it("os valores vão no formato do Sankhya; sem coluna, ficam de fora", () => {
    const cols = lib.resolveColumns(dictionary);
    const out = lib.sankhyaPayload(
      {
        descrPt: "Caneca 300 ml",
        supplierRef: "S-1",
        brand: "10",
        "brand:name": "WELLKIDS",
        group: "linha-1",
        supplierCode: "4455",
        "supplierCode:name": "HOME IN",
        factory: "668",
        unit: "UN",
        ncm: "6912.00.00",
        grossWeight: "0,35",
        productManager: "1",
        inmetro: "S",
        packageStatus: "alteracoes (fonte, cor, foto)",
        discontinuedAt: "2026-12-01",
        pantone: "12,30",
        "pantone:name": "286 C | 300 C",
        masterQty: "48",
      },
      cols,
      "10902001",
    );
    expect(out.values).toEqual({
      DESCRPROD: "Caneca 300 ml",
      MARCA: "WELLKIDS",
      CODGRUPOPROD: "10902001",
      CODVOL: "UN",
      NCM: "69120000",
      PESOBRUTO: "0.35",
      AD_GP_RESPONSAVEL: "1",
      AD_OBRIGACERTINM: "S",
      AD_SITUACAOEMB: "2",
      AD_DHDESCONTINUADO: "01/12/2026",
    });
    // CODPARCFORN e CODFAB não estão neste dicionário: não vão.
    expect(out.skipped.map((x) => x.id)).toEqual(["supplierCode", "factory"]);
    // O código Wellmix (REFFORN) nasce no Sankhya: o formulário nunca o
    // envia, nem um valor que tenha sobrado de rascunho antigo.
    expect(out.skipped.map((x) => x.id)).not.toContain("supplierRef");
    // Sub-aba e caixa: nem vão no produto nem contam como "não foi".
    expect(out.skipped.map((x) => x.id)).not.toContain("pantone");
    expect(out.skipped.map((x) => x.id)).not.toContain("masterQty");
    // A marca vai só pelo nome; sem o nome, o que foi digitado.
    const typed = lib.sankhyaPayload({ brand: "VIDROS" }, cols, null);
    expect(typed.values).toEqual({ MARCA: "VIDROS" });
  });

  it("confere números, datas e obrigatórios", () => {
    expect(
      lib.invalidFields({
        grossWeight: "abc",
        masterQty: "1,5",
        height: "0,2",
      }),
    ).toEqual(["grossWeight", "masterQty"]);
    expect(lib.missingRequired({ descrPt: "x" }, "portal")).toEqual(["group"]);
    expect(
      lib.missingRequired({ descrPt: "x", group: "l" }, "sankhya"),
    ).toEqual([
      "brand",
      "productManager",
      "unit",
      // A embalagem (dono, 30/12/2026).
      "packageStatus",
      "packageLayout",
      "packageType",
      // As medidas da peça: o M3 sai delas (dono, 15/12/2026).
      "height",
      "width",
      "depth",
      "grossWeight",
      "masterQty",
      "ncm",
    ]);
    // Condicional: a pilha só com o tipo de alimentação; o motivo só no
    // descontinuado. As medidas das caixas não: só a inspeção as tem (dono,
    // 15/12/2026).
    expect(
      lib.missingRequired(
        {
          descrPt: "x",
          group: "l",
          "brand:name": "V",
          productManager: "1",
          unit: "UN",
          height: "0,2",
          width: "0,1",
          depth: "0,1",
          grossWeight: "0,3",
          packageStatus: "4",
          packageLayout: "7",
          packageType: "21",
          ncm: "70133700",
          masterQty: "48",
          masterHeight: "0,5",
          innerQty: "12",
          powerType: "1",
          discontinued: "S",
        },
        "sankhya",
      ),
    ).toEqual(["discontinuedReason", "batteryType", "batteryQty"]);
    // A marca escolhida só pelo nome já vale.
    expect(
      lib.missingRequired(
        {
          descrPt: "x",
          group: "l",
          "brand:name": "VIDROS",
          productManager: "1",
          unit: "UN",
          height: "0,2",
          width: "0,1",
          depth: "0,1",
          grossWeight: "0,3",
          packageStatus: "4",
          packageLayout: "7",
          packageType: "21",
          ncm: "70133700",
          masterQty: "48",
        },
        "sankhya",
      ),
    ).toEqual([]);
  });

  it("pré-preenche em metros e com as certificações da linha; o portal guarda em cm", () => {
    const values = lib.prefillValues({
      name: "Caneca",
      description: "Mug 300ml",
      factoryCode: "S-1",
      material: "ceramic",
      colors: "azul",
      variation: null,
      capacityMl: 300,
      powerDetail: null,
      packageType: "color box",
      piecesPerPackage: null,
      // Peças no display, da Seleção (dono, 11/12/2026).
      piecesPerDisplay: 6,
      lengthCm: 10,
      widthCm: 8,
      heightCm: 20,
      netWeightKg: 0.3,
      grossWeightKg: 0.35,
      masterQty: 48,
      masterCbm: 0.12,
      innerQty: 12,
      ncm: "7013.37.00",
      leadTimeDays: 30,
      supplierName: "Shenzhen",
      supplierCode: "123",
      factoryName: "Yiwu Factory",
      factoryCode_: "668",
      countryCode: "1",
      countryName: "CHINA",
      portCode: null,
      productManager: "Ana",
      notes: null,
      certifications: ["INMETRO"],
    });
    // O código da fábrica não vira SKU (REFFORN): este nasce no Sankhya.
    expect(values.supplierRef).toBeUndefined();
    expect(values).toMatchObject({
      piecesPerDisplay: "6",
      descrPt: "Caneca",
      descrEn: "Mug 300ml",
      factoryCode: "S-1",
      height: "0,2",
      depth: "0,1",
      grossWeight: "0,35",
      masterQty: "48",
      inmetro: "S",
      anatel: "N",
      unit: "UN",
      requestsPurchase: "S",
      "country:name": "CHINA",
      supplierCode: "123",
      "supplierCode:name": "Shenzhen",
      factory: "668",
      "factory:name": "Yiwu Factory",
      // O material e a cor do book: só o nome; a lista acha o código.
      "composition:name": "ceramic",
      "requestedColor:name": "azul",
      capacity: "300ML",
    });
    expect(values.composition).toBeUndefined();
    const matched = lib.matchMultiNames(
      { ...values, "requestedColor:name": "Azul / Verde" },
      {
        composition: { options: [{ code: "3", name: "CERAMIC" }] },
        color: {
          options: [
            { code: "8", name: "AZUL" },
            { code: "9", name: "VERDE" },
          ],
        },
      },
    );
    expect(matched).toMatchObject({
      composition: "3",
      "composition:name": "CERAMIC",
      requestedColor: "8,9",
      "requestedColor:name": "AZUL | VERDE",
    });
    const patch = lib.productPatch(values);
    // O formulário nunca grava o SKU no portal: vem do Sankhya.
    expect(patch).not.toHaveProperty("sku");
    expect(patch).toMatchObject({
      name: "Caneca",
      supplierSku: "S-1",
      heightCm: 20,
      lengthCm: 10,
      grossWeightKg: 0.35,
      masterBoxQty: 48,
    });
    // O CBM não é digitado: sai das três medidas da master.
    expect(patch).not.toHaveProperty("cbm");
    expect(
      lib.productPatch({
        ...values,
        masterHeight: "0,5",
        masterWidth: "0,6",
        masterDepth: "0,4",
      }).cbm,
    ).toBe(0.12);
    // Embalagem individual e DUN-14 (dono, 06/12/2026): vão ao produto.
    expect(
      lib.productPatch({
        ...values,
        packHeight: "0,2",
        packWidth: "0,15",
        packDepth: "0,1",
        dunMaster: "1789-1234 5678 92",
        dunInner: "",
      }),
    ).toMatchObject({
      packHeightCm: 20,
      packWidthCm: 15,
      packLengthCm: 10,
      dun14Master: "17891234567892",
    });
    // Opções fixas do Sankhya: o apelido acha a opção; o que não é opção sai.
    const options = {
      productManager: {
        column: "AD_GP_RESPONSAVEL",
        source: "known" as const,
        options: [
          { value: "1", label: "WELLINGTON RODRIGUES" },
          { value: "2", label: "FLAVIA DELUCA" },
        ],
      },
      powerType: {
        column: "AD_TIPOALIMENTACAO",
        source: "known" as const,
        options: [{ value: "1", label: "PILHA" }],
      },
    };
    const fixed = lib.normalizeOptions(
      { productManager: "Well", powerType: "N", descrPt: "x" },
      options,
    );
    expect(fixed).toEqual({ productManager: "1", descrPt: "x" });
  });
});

describe("Grupo pela árvore do Sankhya", () => {
  const tree = new Map([
    ["10000000", { name: "BRINQUEDO", parent: null }],
    ["10900000", { name: "BONECAS", parent: "10000000" }],
    ["10902000", { name: "FASHION", parent: "10900000" }],
    ["10902001", { name: "BONECAS FASHION", parent: "10902000" }],
    ["20000000", { name: "UTILIDADES", parent: null }],
    ["20100000", { name: "COPOS", parent: "20000000" }],
  ]);

  it("Sub grupo, Coleção e Categoria acima do Grupo; só os do último nível se escolhem", () => {
    expect(lib.groupPath("10902001", tree)).toEqual({
      group: { code: "10902001", name: "BONECAS FASHION" },
      subgroup: { code: "10902000", name: "FASHION" },
      collection: { code: "10900000", name: "BONECAS" },
      category: { code: "10000000", name: "BRINQUEDO" },
    });
    // Árvore rasa: o que falta fica nulo.
    expect(lib.groupPath("20100000", tree)).toMatchObject({
      subgroup: null,
      collection: null,
      category: { code: "20000000" },
    });
    expect(lib.leafGroups(tree).sort()).toEqual(["10902001", "20100000"]);
  });
});

describe("É semelhante a algum do catálogo?", () => {
  const cols = lib.resolveColumns({
    loadedAt: "2026-11-27T00:00:00.000Z",
    fields: [
      { column: "CODMARCA", label: "Marca", type: "I" },
      { column: "MARCA", label: "Marca", type: "S" },
      { column: "AD_SOM", label: "Produto tem SOM", type: "S" },
      { column: "AD_DHDESCONTINUADO", label: "Data Descontinuado", type: "H" },
      { column: "PESOBRUTO", label: "Peso Bruto", type: "F" },
      { column: "AD_FAIXAETARIA", label: "Faixa Etária", type: "I" },
    ],
    options: {},
  });

  it("o cadastro do Sankhya vira os campos do formulário", () => {
    const values = lib.valuesFromSankhyaRow(
      {
        CODMARCA: 10,
        MARCA: "WELLKIDS",
        AD_SOM: "S",
        AD_DHDESCONTINUADO: "05/03/2026 00:00:00",
        PESOBRUTO: 0.35,
        AD_FAIXAETARIA: 3,
      },
      cols,
    );
    // A marca: só o nome (o código do Sankhya não é o da lista).
    expect(values.brand).toBeUndefined();
    expect(values).toMatchObject({
      "brand:name": "WELLKIDS",
      sound: "S",
      discontinuedAt: "2026-03-05",
      grossWeight: "0,35",
      ageRange: "3",
    });
  });

  it("só traz o que o processo não preencheu, e só o que foi marcado", () => {
    const prefill = lib.prefillValues({
      name: "Caneca",
      description: null,
      factoryCode: null,
      material: null,
      colors: null,
      variation: null,
      capacityMl: null,
      powerDetail: null,
      packageType: null,
      piecesPerPackage: null,
      lengthCm: null,
      widthCm: null,
      heightCm: null,
      netWeightKg: null,
      grossWeightKg: 0.35,
      masterQty: null,
      masterCbm: null,
      innerQty: null,
      ncm: null,
      leadTimeDays: null,
      supplierName: null,
      supplierCode: null,
      factoryName: null,
      factoryCode_: null,
      countryCode: null,
      countryName: null,
      portCode: null,
      productManager: null,
      notes: null,
      certifications: [],
    });
    const similar = {
      brand: "10",
      "brand:name": "WELLKIDS",
      pantone: "12",
      "pantone:name": "286 C",
      sound: "S",
      grossWeight: "0,5",
      descrPt: "Outra caneca",
    };
    // Peso bruto e descrição vieram do processo: não aparecem.
    expect(lib.similarCandidates(prefill, similar).sort()).toEqual([
      "brand",
      "pantone",
      "sound",
    ]);
    const out = lib.applySimilar({ ...prefill, pantone: "40" }, similar, [
      "brand",
      "sound",
    ]);
    expect(out).toMatchObject({
      brand: "10",
      "brand:name": "WELLKIDS",
      sound: "S",
      pantone: "40",
      grossWeight: "0,35",
    });
  });
});

describe("tela Cadastrar produto", () => {
  let admin: User;
  let supplierA: User;

  beforeAll(async () => {
    const { users } = await seedDemo();
    admin = users.find((u) => u.email === "admin@wellmix.com")!;
    supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  });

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

  async function approvedWithSample(sku: string) {
    const file = new File(
      [
        xlsxBytes([
          {
            name: "BOOKING",
            cells: [
              HEADER,
              [
                "N/A",
                "Shenzhen Supplier A",
                "2026.10.13",
                sku,
                "Registration mug 300ml",
                "FOB",
                "USD",
                "1.10",
                "48",
                "12",
                "0.3",
                "0.35",
                "0.12",
                "10",
                "8",
                "20",
                "300",
                "color box",
                "ceramic",
                "1000",
                "2000",
              ],
            ],
          },
        ]),
      ],
      "b.xlsx",
      {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    );
    const lot = await lots.createBookingLotFromSheet(admin, file);
    const items = await getStore().list("booking_items", {
      filter: { lotId: lot.id },
    });
    const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
    await setBookingItemsNcm(
      admin,
      items.map((i) => i.id),
      "7013.37.00",
    );
    await setTestFamily(lot.id);
    await lots.closeBookingLot(admin, lot.id);
    const request = await requests.openSupplierRequest(admin, {
      itemId: items[0].id,
      alternativeIds: [],
      quantity: null,
      needs: "Logo Wellmix no fundo",
      searchQuery: null,
    });
    // "Necessita amostragem" (dono, 27/11/2026): marcada neste caso.
    await getStore().update("supplier_requests", request.id, {
      samplingNeed: "yes",
    });
    await requests.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.05,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 45,
      note: null,
    });
    await requests.decideSupplierRequest(admin, request.id, "approved", null);
    // Trava da Pre-order no cadastro (dono, 16/12/2026): estes testes cuidam
    // do cadastro; quem cadastra está com a Pre-order (a trava tem testes
    // próprios em registration-lock.test.ts).
    await getStore().update("supplier_requests", request.id, {
      registrationLock: {
        userId: admin.id,
        lockedAt: new Date().toISOString(),
      },
    });
    return request;
  }

  async function approveSample(id: string) {
    // A aprovação fecha a amostragem (dono, 10/12/2026): nada a enviar.
    const current = await getStore().get("supplier_requests", id);
    if (current?.status === "approved") return;
    await sampling.addSamplingFile(supplierA, id, {
      file: new File([new Uint8Array([137, 80, 78, 71, 1])], "a.png", {
        type: "image/png",
      }),
      uploadedFileId: null,
    });
    await sampling.submitSampling(supplierA, id, null);
    await sampling.reviewSampling(admin, id, "approve", null);
  }

  it("aprovada, já é para cadastrar mesmo com a amostra pendente; cadastra o produto com a ficha e sem Sankhya fica para enviar", async () => {
    const request = await approvedWithSample("REG-1");
    // Amostra ainda pendente: o cadastro não espera por ela (dono, 10/12/2026).
    let ctx = await reg.registrationContext(admin, request.id);
    expect(ctx?.state).toBe("to_register");
    expect(ctx?.values.supplierRef).toBeUndefined();
    expect(ctx?.values).toMatchObject({
      descrEn: "Registration mug 300ml",
      factoryCode: "REG-1",
      leadTime: "45",
      grossWeight: "0,35",
      masterQty: "48",
      ncm: "70133700",
    });
    await reg.saveRegistrationDraft(admin, request.id, {
      ...ctx!.values,
      descrPt: "Caneca Registro 300 ml",
      brand: "WELLMIX",
    });
    expect(
      (await reg.listRegistrations(admin, "open")).find(
        (r) => r.request.id === request.id,
      ),
    ).toMatchObject({
      state: "to_register",
      name: "Caneca Registro 300 ml",
    });
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    // Pendência "Cadastrar o produto", no passo do menu, antes da amostra.
    expect(
      (await pendingTasksFor(admin)).some(
        (t) =>
          t.kind === "product_registration" &&
          t.link === `/app/product-registration/${request.id}`,
      ),
    ).toBe(true);
    ctx = await reg.registrationContext(admin, request.id);
    expect(ctx?.state).toBe("to_register");
    // Lista rica (dono, 27/11/2026): o item, a completude pelos mesmos
    // valores da tela, quem cuida e o prazo, que corre desde a amostra.
    const overview = await reg.registrationOverview(admin, "open");
    const listed = overview.rows.find((r) => r.request.id === request.id)!;
    expect(listed).toMatchObject({
      state: "to_register",
      factoryCode: "REG-1",
      ncm: "70133700",
      // Pre-order travada (dono, 16/12/2026): quem travou cuida, e o prazo
      // é o das horas por produto.
      responsible: { kind: "locked" },
      late: false,
    });
    expect(Date.parse(listed.dueAt!) - Date.parse(listed.sinceAt!)).toBe(
      4 * 3_600_000,
    );
    expect(listed.completeness.percent).toBeGreaterThan(0);
    expect(listed.completeness.percent).toBeLessThan(100);
    expect(listed.completeness.missing).not.toContain("descrPt");
    expect(listed.dueAt).not.toBeNull();
    expect(overview.kpis.toRegister).toBeGreaterThanOrEqual(1);
    expect(overview.topMissing.length).toBeGreaterThan(0);
    // Nível da consulta (dono, 06/12/2026): uma linha por consulta na lista
    // e, com `inquiry`, os produtos dela.
    const key = reg.registrationInquiryKey(request);
    const inquiryRow = overview.inquiries.find((q) => q.key === key)!;
    expect(inquiryRow).toMatchObject({
      number: request.number,
      origin: "book",
      registered: 0,
      nextAction: { kind: "complete" },
    });
    expect(inquiryRow.requestIds).toContain(request.id);
    expect(inquiryRow.products).toBeGreaterThanOrEqual(1);
    expect(overview.inquiryCounts.open).toBeGreaterThanOrEqual(1);
    const level = await reg.registrationOverview(admin, "open", new Date(), {
      inquiry: request.id,
    });
    expect(level.inquiry?.key).toBe(key);
    expect(level.rows.map((r) => r.request.id)).toContain(request.id);
    expect(
      level.rows.every((r) => reg.registrationInquiryKey(r.request) === key),
    ).toBe(true);
    expect(
      reg.registrationNextAction({
        state: "to_send",
        completeness: { missingRequired: [] },
      }),
    ).toBe("send");
    // O rascunho volta na tela.
    expect(ctx?.values.descrPt).toBe("Caneca Registro 300 ml");
    // Sem a linha: recusa apontando o campo.
    await expect(
      reg.registerProduct(admin, request.id, { descrPt: "X caneca" }, []),
    ).rejects.toMatchObject({
      message: "registration_required",
      fields: ["f.group"],
    });
    const result = await reg.registerProduct(
      admin,
      request.id,
      {
        ...ctx!.values,
        group: line.id,
        height: "0,25",
        capacity: "350ML",
        // As medidas da master (dono, 11/12/2026) e as da embalagem (dono,
        // 15/12/2026) saíram do formulário: só o Relatório de inspeção as
        // informa; digitadas, não ficam.
        masterHeight: "0,5",
        packHeight: "0,5",
        packWidth: "0,5",
        packDepth: "0,6",
        "pantone:name": "Pantone 286 C",
      },
      [],
    );
    // Sem a credencial do Sankhya (teste): gravado no portal, sem envio.
    expect(result.send).toBe("off");
    const product = await getStore().get("products", result.product.id);
    // Sem o Sankhya, o produto fica sem SKU (o código Wellmix nasce lá, na
    // inclusão); o código da fábrica fica no código do fornecedor.
    // A embalagem só vem da inspeção (dono, 15/12/2026).
    expect(
      (await getStore().get("products", result.product.id))?.packHeightCm ??
        null,
    ).toBeNull();
    expect(product).toMatchObject({
      name: "Caneca Registro 300 ml",
      sku: null,
      supplierSku: "REG-1",
      brand: "WELLMIX",
      heightCm: 25,
      boxHeightCm: null,
      pantone: "Pantone 286 C",
    });
    // A capacidade corrigida no formulário é a da ficha mestre (23/12/2026).
    const { getProductSheet } = await import("@/lib/services/product-sheet");
    expect((await getProductSheet(product!.id))?.capacityMl).toBe(350);
    const saved = await getStore().get("supplier_requests", request.id);
    expect(saved?.productId).toBe(product!.id);
    expect(saved?.registration).toMatchObject({
      sendStatus: "off",
      sendDetail: "not_configured",
    });
    // Sem pendência e na lista "A cadastrar" como "Falta o Sankhya".
    expect(
      (await pendingTasksFor(admin)).some(
        (t) => t.kind === "product_registration" && t.link.includes(request.id),
      ),
    ).toBe(false);
    expect(
      (await reg.listRegistrations(admin, "open")).find(
        (r) => r.request.id === request.id,
      )?.state,
    ).toBe("to_send");
    // Reenviar grava o formulário no produto.
    await reg.sendRegistration(admin, request.id, {
      ...saved!.registration!.values,
      grossWeight: "0,4",
    });
    expect((await getStore().get("products", product!.id))?.grossWeightKg).toBe(
      0.4,
    );
  });

  it("inclui no Sankhya na ordem do técnico: produto, sub-abas e o código Wellmix (a master vem da inspeção)", async () => {
    const request = await approvedWithSample("REG-9");
    await approveSample(request.id);
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    await getStore().update("product_lines", line.id, {
      sankhyaCode: "10902001",
    });
    const ctx = await reg.registrationContext(admin, request.id);
    // Três produtos de revenda ativos com o NCM (o inativo não conta): CST 0
    // na maioria; no GRUPOPIS, empate, vale o do mais recente.
    const resale = { ATIVO: "S", USOPROD: "R", AD_CODMARCAWELL: 6 };
    const ipiOn = { TEMIPICOMPRA: "S", TEMIPIVENDA: "S" };
    erp.ncmRows = [
      {
        CODPROD: 100,
        ...resale,
        ...ipiOn,
        CSTIPIENT: 0,
        CSTIPISAI: 50,
        GRUPOPIS: "A",
      },
      {
        CODPROD: 300,
        ...resale,
        ...ipiOn,
        CSTIPIENT: 0,
        CSTIPISAI: 50,
        GRUPOPIS: "B",
      },
      { CODPROD: 200, ...resale, ...ipiOn, CSTIPIENT: 49, CSTIPISAI: null },
      { CODPROD: 400, ...resale, ATIVO: "N", CSTIPIENT: 3, CSTIPISAI: 53 },
    ];
    erp.refforn = "WG31001";
    erp.created = "31001";
    erp.ipi = 7;
    erp.volumes = [];
    erp.tabs = {};
    erp.saves = [];
    erp.removes = [];
    erp.sql = [];
    erp.loads = [];
    // Os dois Pantones digitados já estão na lista do Sankhya.
    erp.pantones = [
      { CODIGO: 12, NOME: "PANTONE 286 C" },
      { CODIGO: 30, NOME: "300C" },
      { CODIGO: 39, NOME: "1797 C" },
    ];
    erp.on = true;
    const form = {
      ...ctx!.values,
      // Um REFFORN digitado não vai: o Sankhya gera o código Wellmix.
      supplierRef: "62387",
      group: line.id,
      "brand:name": "VIDROS",
      unit: "UN",
      productManager: "1",
      packageStatus: "4",
      packageLayout: "7",
      packageType: "21",
      // A inner do book fica de fora: sem as medidas, não poderia ir.
      innerQty: "",
      // M3 pelas medidas da peça (dono, 15/12/2026: o portal calcula).
      height: "0,5",
      width: "0,6",
      depth: "0,4",
      // Pantone em texto aberto: o código vem da lista, pelo texto.
      pantone: "",
      "pantone:name": "286 c, Pantone 300 C",
    };
    try {
      const result = await reg.registerProduct(admin, request.id, form, []);
      expect(result.send).toBe("done");
    } finally {
      erp.on = false;
    }
    // A consulta do NCM: só dígitos e as colunas fiscais.
    expect(erp.sql.find((q) => q.includes("WHERE NCM IN"))).toContain(
      "NCM IN ('70133700', '7013.37.00')",
    );
    // Sem conferência de repetido (dono, 27/11/2026).
    expect(erp.loads).toEqual([]);
    const [create, ...tabs] = erp.saves;
    expect(create.entity).toBe("Produto");
    expect(create.pk).toBeUndefined();
    expect(create.returnFields).toEqual(["CODPROD"]);
    expect(create.values).toMatchObject({
      // Fixos da inclusão (técnico, 28/11/2026).
      REFFORN: "0",
      AD_BELGOS: "S",
      USOPROD: "R",
      UTILIZAWMS: "S",
      USALOCAL: "S",
      ORIGPROD: "1",
      TEMICMS: "S",
      DECVLR: "3",
      DECQTD: "4",
      // Das Configurações.
      CODLOCALPADRAO: "101",
      // Do NCM: os produtos de revenda e a TGFIPN.
      CSTIPIENT: "0",
      CSTIPISAI: "50",
      TEMIPICOMPRA: "S",
      GRUPOPIS: "B",
      CODIPI: "7",
      // Do formulário.
      MARCA: "VIDROS",
      NCM: "70133700",
      CODGRUPOPROD: "10902001",
      PESOBRUTO: "0.35",
      // M3 da peça: as medidas dela (0,5 × 0,6 × 0,4).
      M3: "0.12",
      ATIVO: "S",
    });
    expect(create.values).not.toHaveProperty("CODMARCA");
    // A master não vai no cadastro (dono, 11/12/2026): nasce no Sankhya
    // pelo Relatório de inspeção, com as medidas (syncProductCartons).
    expect(tabs.map((x) => x.entity)).not.toContain("VolumeAlternativo");
    expect(tabs).toEqual([
      { entity: "AD_PANTONEPROD", values: { CODPROD: "31001", CODIGO: "12" } },
      { entity: "AD_PANTONEPROD", values: { CODPROD: "31001", CODIGO: "30" } },
    ]);
    const saved = await getStore().get("supplier_requests", request.id);
    const product = await getStore().get("products", saved!.productId!);
    // O código Wellmix é lido do Sankhya, nunca gravado pelo portal.
    expect(product).toMatchObject({
      sankhyaCode: "31001",
      sku: "WG31001",
      supplierSku: "REG-9",
      // O EAN que o Sankhya tem (REFERENCIA), lido junto (dono, 06/12/2026).
      ean: "7891234567895",
    });
    expect(saved?.registration).toMatchObject({
      sendStatus: "done",
      fiscal: {
        ncm: "70133700",
        products: 3,
        values: { CSTIPIENT: "0", CSTIPISAI: "50", GRUPOPIS: "B" },
      },
    });
    expect(saved?.registration?.values.supplierRef).toBeUndefined();
    expect(saved?.registration?.sendDetail).toContain(
      "produto 31001 incluído · sub-abas: 2 incluídos · código Wellmix WG31001",
    );
    expect(saved?.registration?.sendDetail).toContain(
      "fiscal do NCM 70133700 (3 produto(s))",
    );
    // Depois de incluído, a tela mostra o código Wellmix no campo.
    const after = await reg.registrationContext(admin, request.id);
    expect(after?.values.supplierRef).toBe("WG31001");
    expect(after?.state).toBe("done");

    // Reenviar altera o produto (sem REFFORN nem fiscais), altera a caixa
    // que já existe pela chave e acerta as sub-abas: entra o 40, sai o 12.
    erp.saves = [];
    erp.volumes = ["CX"];
    erp.services = [];
    erp.eans = {};
    erp.tabs = { AD_PANTONEPROD: [12, 30] };
    erp.on = true;
    try {
      await reg.sendRegistration(admin, request.id, {
        ...after!.values,
        innerQty: "",
        grossWeight: "0,4",
        // 300 C fica, 286 C sai e o 7401 C, que o Sankhya não tem, entra
        // na lista dele (código 40) e no produto.
        pantone: "",
        "pantone:name": "300 C; 7401 C",
      });
    } finally {
      erp.on = false;
    }
    // A master que já existe não é mexida pelo cadastro (as medidas e as
    // peças dela vêm do Relatório de inspeção; dono, 11/12/2026).
    expect(erp.saves.map((x) => x.entity)).toEqual([
      "Produto",
      "AD_PANTONES",
      "AD_PANTONEPROD",
    ]);
    expect(erp.saves[1].values).toEqual({ DESCRICAO: "7401 C" });
    expect(erp.saves[0].pk).toEqual({ CODPROD: "31001" });
    expect(erp.saves[0].values).not.toHaveProperty("REFFORN");
    expect(erp.saves[0].values).not.toHaveProperty("CSTIPIENT");
    expect(erp.saves[0].values).not.toHaveProperty("USOPROD");
    expect(erp.saves[2].values).toEqual({ CODPROD: "31001", CODIGO: "40" });
    // DUN-14 da master (técnico, 15/12/2026): com a Referência e a caixa CX
    // no Sankhya, a STP calcula e o portal lê da consulta de produto.
    expect(erp.services).toHaveLength(1);
    expect(erp.services[0].serviceName).toBe("ActionButtonsSP.executeSTP");
    expect(JSON.stringify(erp.services[0].body)).toContain(
      '"paramName":"INICIO","$":"1"',
    );
    expect(
      (await getStore().get("products", saved!.productId!))?.dun14Master,
    ).toBe("17891234567892");
    expect(erp.removes).toEqual([
      { entity: "AD_PANTONEPROD", pk: { CODPROD: "31001", CODIGO: "12" } },
    ]);
  });

  it("com o Sankhya ligado, falta de obrigatório recusa antes de criar o produto", async () => {
    const request = await approvedWithSample("REG-6");
    await approveSample(request.id);
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    const ctx = await reg.registrationContext(admin, request.id);
    erp.saves = [];
    erp.on = true;
    try {
      await expect(
        reg.registerProduct(
          admin,
          request.id,
          {
            ...ctx!.values,
            group: line.id,
            "brand:name": "VIDROS",
            unit: "UN",
            // Sem a profundidade da peça, o M3 não sai (dono, 15/12/2026).
            depth: "",
          },
          [],
        ),
      ).rejects.toMatchObject({
        message: "registration_sankhya_required",
        fields: expect.arrayContaining(["f.depth"]),
      });
    } finally {
      erp.on = false;
    }
    expect(erp.saves).toEqual([]);
    const saved = await getStore().get("supplier_requests", request.id);
    expect(saved?.productId ?? null).toBeNull();
  });

  it("NCM fora da tabela de IPI do Sankhya: não inclui e diz o motivo", async () => {
    const request = await approvedWithSample("REG-7");
    await approveSample(request.id);
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    const ctx = await reg.registrationContext(admin, request.id);
    erp.ipi = null;
    erp.saves = [];
    erp.on = true;
    try {
      const result = await reg.registerProduct(
        admin,
        request.id,
        {
          ...ctx!.values,
          group: line.id,
          "brand:name": "VIDROS",
          unit: "UN",
          productManager: "1",
          packageStatus: "4",
          packageLayout: "7",
          packageType: "21",
          innerQty: "",
          packHeight: "0,5",
          packWidth: "0,6",
          packDepth: "0,4",
        },
        [],
      );
      expect(result.send).toBe("error");
    } finally {
      erp.on = false;
      erp.ipi = 7;
    }
    expect(erp.saves).toEqual([]);
    const saved = await getStore().get("supplier_requests", request.id);
    expect(saved?.registration?.sendDetail).toContain("TGFIPN");
  });

  it("sem o CODPROD na resposta, acha o incluído pela descrição e pelo grupo", async () => {
    const request = await approvedWithSample("REG-8");
    await approveSample(request.id);
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    await getStore().update("product_lines", line.id, {
      sankhyaCode: "10902001",
    });
    const ctx = await reg.registrationContext(admin, request.id);
    // Um produto de revenda com o NCM dá os campos de IPI que o Sankhya exige.
    erp.ncmRows = [
      {
        CODPROD: 100,
        ATIVO: "S",
        USOPROD: "R",
        AD_CODMARCAWELL: 6,
        TEMIPICOMPRA: "N",
        TEMIPIVENDA: "N",
        CSTIPIENT: 49,
        CSTIPISAI: 99,
      },
    ];
    erp.refforn = "0";
    erp.created = null;
    erp.saves = [];
    erp.loads = [];
    erp.on = true;
    try {
      await reg.registerProduct(
        admin,
        request.id,
        {
          ...ctx!.values,
          group: line.id,
          "brand:name": "VIDROS",
          unit: "UN",
          productManager: "1",
          packageStatus: "4",
          packageLayout: "7",
          packageType: "21",
          innerQty: "",
          packHeight: "0,5",
          packWidth: "0,6",
          packDepth: "0,4",
        },
        [],
      );
    } finally {
      erp.on = false;
      erp.created = "31001";
    }
    // O maior CODPROD com a mesma descrição e o mesmo grupo.
    expect(erp.loads[0]).toMatchObject({ entity: "Produto" });
    expect(erp.loads[0].where).toContain("DESCRPROD = ?");
    expect(erp.loads[0].where).toContain("CODGRUPOPROD = ?");
    const saved = await getStore().get("supplier_requests", request.id);
    const product = await getStore().get("products", saved!.productId!);
    // O Sankhya ainda não gerou o código Wellmix ("0"): o SKU fica vazio.
    expect(product).toMatchObject({ sankhyaCode: "31007", sku: null });
    // O do NCM vale por cima do fixo das Configurações.
    expect(erp.saves[0].values).toMatchObject({ CSTIPIENT: "49" });
  });

  it("o semelhante do catálogo traz para o rascunho só os campos marcados", async () => {
    const request = await approvedWithSample("REG-3");
    const line = (
      await getStore().list("product_lines", { filter: { active: true } })
    )[0];
    const similar = await getStore().create("products", {
      ...(await import("@/lib/db")).PRODUCT_EXTRA_DEFAULTS,
      lineId: line.id,
      name: "Caneca parecida",
      sku: "OUTRA-1",
      specification: null,
      active: true,
      supplierId: null,
      supplierSku: null,
      material: "porcelana",
      pantone: "Pantone 300 C",
      brand: "WELLMIX",
      boxHeightCm: 40,
    });
    const ctx = await reg.registrationContext(admin, request.id);
    const choice = await reg.similarChoices(admin, ctx!, similar.id);
    // O material veio do book: não aparece; o Pantone e a marca, sim.
    expect(choice?.fields).toEqual(
      expect.arrayContaining(["pantone", "brand"]),
    );
    // A medida da master não vem do semelhante: só da inspeção.
    expect(choice?.fields).not.toContain("masterHeight");
    expect(choice?.fields).not.toContain("composition");
    expect(choice?.similar.fromSankhya).toBe(false);
    const n = await reg.applySimilarProduct(
      admin,
      request.id,
      { ...ctx!.values, descrPt: "Caneca digitada" },
      similar.id,
      ["pantone", "masterHeight", "composition"],
    );
    expect(n).toBe(1);
    const saved = (await getStore().get("supplier_requests", request.id))
      ?.registration?.values;
    expect(saved).toMatchObject({
      descrPt: "Caneca digitada",
      "pantone:name": "Pantone 300 C",
      "composition:name": "ceramic",
    });
    expect(saved?.masterHeight).toBeUndefined();
    expect(saved?.["brand:name"]).toBeUndefined();
  });

  it("só a Wellmix com a tela Produtos; o de-para é do administrador", async () => {
    const request = await approvedWithSample("REG-2");
    await expect(
      reg.registrationContext(supplierA, request.id),
    ).rejects.toThrow();
    const users = await getStore().list("users");
    const operator = users.find(
      (u) => u.role === "operator" && u.active !== false,
    );
    if (operator)
      await expect(
        reg.saveFieldOverrides(operator, { brand: "MARCA" }),
      ).rejects.toThrow();
    await reg.saveFieldOverrides(admin, { brand: "marca", pantone: "-" });
    expect(await reg.readFieldOverrides()).toEqual({
      brand: "MARCA",
      pantone: "-",
    });
    await expect(
      reg.saveFieldOverrides(admin, { brand: "1 errado" }),
    ).rejects.toMatchObject({ message: "registration_column_invalid" });
  });
  it("GP de quem travou o book: no cabeçalho, consulta a tela e conversa, sem gravar (dono, 30/11/2026)", async () => {
    const request = await approvedWithSample("REG-GP");
    const store = getStore();
    // Um GP sem a tela Cadastrar produto, que travou o book.
    const gp = await store.create("users", {
      email: "gp.reg@wellmix.com",
      name: "Gerente Book",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
      functions: [],
    } as never);
    const { canOpen } = await import("@/lib/auth/screens");
    expect(canOpen(gp, "productRegistration")).toBe(false);
    await store.create("booking_locks", {
      scope: "lot",
      lotId: request.bookingLotId,
      typeKey: null,
      itemType: null,
      userId: gp.id,
      lockedAt: new Date().toISOString(),
    });
    // Quem cadastra vê o GP no cabeçalho, sem poder trocar.
    const ctx = await reg.registrationContext(admin, request.id);
    expect(ctx?.manager).toMatchObject({
      userId: gp.id,
      name: "Gerente Book",
      source: "lock",
    });
    expect(ctx?.readOnly).toBe(false);
    await reg.saveRegistrationDraft(admin, request.id, {
      productManager: "Outra pessoa",
      unit: "CX",
    });
    const saved = await store.get("supplier_requests", request.id);
    expect(saved?.registration?.values.productManager).toBe("Gerente Book");
    expect(saved?.registration?.values.unit).toBe("UN");
    // O GP abre só para consultar e responde na conversa; gravar, não.
    const gpView = await reg.registrationContext(gp, request.id);
    expect(gpView?.readOnly).toBe(true);
    await reg.postRegistrationChat(admin, request.id, "Qual a cor da tampa?");
    await reg.postRegistrationChat(gp, request.id, "Azul, como no book.");
    const chat = (await store.get("supplier_requests", request.id))
      ?.registrationChat;
    expect(chat?.map((m) => m.authorUserId)).toEqual([admin.id, gp.id]);
    await expect(
      reg.saveRegistrationDraft(gp, request.id, { descrPt: "x" }),
    ).rejects.toThrow();
    // Outra pessoa da Wellmix sem a tela não abre nem conversa.
    const other = await store.create("users", {
      email: "outro.reg@wellmix.com",
      name: "Outra Pessoa",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
      functions: [],
    } as never);
    await expect(reg.registrationContext(other, request.id)).rejects.toThrow();
    await expect(
      reg.postRegistrationChat(other, request.id, "oi"),
    ).rejects.toThrow();
  });

  it("produto pai: as variações viram produtos filhos com a cor solicitada e o Pantone de cada uma (dono, 11/12/2026)", async () => {
    const store = getStore();
    const first = await approvedWithSample("REG-VAR");
    const original = (await store.get("supplier_requests", first.id))!;
    const variant = {
      key: "AZUL|1",
      variation: "AZUL",
      units: 1,
      pieceCarton: 48,
      mix: false,
      artDocumentId: null,
      selectionGroupId: null,
      pantone: "286 C",
    };
    await store.update("supplier_requests", original.id, {
      batchId: `b-${original.id}`,
      variant,
    });
    const { id: _id, ...rest } = original;
    void _id;
    const second = await store.create("supplier_requests", {
      ...rest,
      number: original.number + 5000,
      batchId: `b-${original.id}`,
      registration: null,
      variant: {
        ...variant,
        key: "VERDE|1",
        variation: "VERDE",
        pantone: null,
      },
    });
    const ctx = await reg.registrationContext(admin, second.id);
    expect(ctx?.variants?.map((v) => v.variation)).toEqual(["AZUL", "VERDE"]);
    expect(ctx?.variants?.[0].selectionPantone).toBe("286 C");
    expect(ctx?.variants?.[0].values["pantone:name"]).toBe("286 C");
    expect(ctx?.variants?.[1].values["requestedColor:name"]).toBe("VERDE");
    const line = (
      await store.list("product_lines", { filter: { active: true } })
    )[0];
    const form: Record<string, string> = {
      ...ctx!.values,
      descrPt: "Caneca Variação",
      group: line.id,
      height: "0,25",
      packHeight: "0,5",
      packWidth: "0,5",
      packDepth: "0,6",
      [`var.${original.id}.pantone:name`]: "286 C",
      [`var.${original.id}.requestedColor:name`]: "AZUL",
      [`var.${second.id}.pantone:name`]: "347 C",
      [`var.${second.id}.requestedColor:name`]: "VERDE",
      // Só da VERDE: descrição, B2C e modelo próprios (dono, 30/12/2026).
      [`var.${second.id}.childDescr`]: "Caneca verde-musgo",
      [`var.${second.id}.childModel`]: "S",
    };
    // O rascunho do pai vai para os dois filhos, cada um com a cor dele.
    await reg.saveRegistrationDraft(admin, second.id, form, { family: true });
    expect(
      (await store.get("supplier_requests", original.id))?.registration?.values,
    ).toMatchObject({ descrPt: "Caneca Variação", "pantone:name": "286 C" });
    expect(
      (await store.get("supplier_requests", second.id))?.registration?.values,
    ).toMatchObject({
      "pantone:name": "347 C",
      "requestedColor:name": "VERDE",
    });
    const result = await reg.registerFamily(admin, second.id, form, []);
    expect(result).toEqual({ send: "off", created: 2 });
    const a = await store.get("supplier_requests", original.id);
    const b = await store.get("supplier_requests", second.id);
    expect(a?.productId).toBeTruthy();
    expect(b?.productId).toBeTruthy();
    expect(a?.productId).not.toBe(b?.productId);
    expect(await store.get("products", a!.productId!)).toMatchObject({
      name: "Caneca Variação - AZUL",
      color: "AZUL",
      pantone: "286 C",
    });
    expect(await store.get("products", b!.productId!)).toMatchObject({
      name: "Caneca verde-musgo",
      color: "VERDE",
      pantone: "347 C",
    });
    expect(b?.registration?.values.childModel).toBe("S");
    // O rascunho fica com a descrição do pai (sem a variação).
    expect(b?.registration?.values.descrPt).toBe("Caneca Variação");
    // Enviar de novo: os dois já têm produto, nada é criado.
    expect(await reg.registerFamily(admin, original.id, form, [])).toEqual({
      send: "off",
      created: 0,
    });
  });

  it("vídeo do item: só cadastra quem assistiu inteiro, fechou a tempo e sem dois vídeos ao mesmo tempo (dono, 11/12/2026)", async () => {
    const watch = await import("@/lib/services/video-watch");
    const request = await approvedWithSample("REG-VID");
    const other = await approvedWithSample("REG-VID2");
    const store = getStore();
    await store.update("booking_items", request.bookingItemId!, {
      videoDocumentId: "videoA",
    });
    await store.update("booking_items", other.bookingItemId!, {
      videoDocumentId: "videoB",
    });
    const ctx = await reg.registrationContext(admin, request.id);
    expect(ctx).toMatchObject({
      videoDocumentId: "videoA",
      videoWatched: false,
    });
    // Pendência "Assistir o vídeo do item" de quem cadastra (dono, 11/12/2026).
    const videoTask = (tasks: Awaited<ReturnType<typeof pendingTasksFor>>) =>
      tasks.find(
        (t) =>
          t.kind === "product_registration_video" &&
          t.link === `/app/product-registration/${request.id}`,
      );
    expect(videoTask(await pendingTasksFor(admin))).toMatchObject({
      text: { values: { n: String(request.number) } },
    });
    await expect(
      reg.registerProduct(admin, request.id, ctx!.values, []),
    ).rejects.toThrow("registration_video_unwatched");

    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      let now = Date.parse("2026-12-11T12:00:00Z");
      const at = (s: number) => vi.setSystemTime(now + s * 1000);
      const play = (id: string, position: number) =>
        watch.beatVideoWatch(admin, id, {
          state: "playing",
          position,
          duration: 12,
        });
      // Pausado mais de 30 s: volta ao início.
      at(0);
      const first = await watch.openVideoWatch(admin, request.id);
      expect(first.idleSeconds).toBe(30);
      expect((await play(first.watchId, 0)).status).toBe("ok");
      at(4);
      await watch.beatVideoWatch(admin, first.watchId, {
        state: "paused",
        position: 4,
        duration: 12,
      });
      at(40);
      expect(
        (
          await watch.beatVideoWatch(admin, first.watchId, {
            state: "paused",
            position: 4,
            duration: 12,
          })
        ).status,
      ).toBe("reset");
      // Tocando de novo; outro vídeo do mesmo login não começa.
      expect((await play(first.watchId, 0)).status).toBe("ok");
      const second = await watch.openVideoWatch(admin, other.id);
      expect(await play(second.watchId, 0)).toEqual({
        status: "busy",
        subjectNumber: request.number,
      });
      // Pular para o fim não vale: pouco tempo tocado.
      at(43);
      expect(
        (
          await watch.endVideoWatch(admin, first.watchId, {
            position: 12,
            duration: 12,
          })
        ).status,
      ).toBe("reset");
      // Do começo ao fim, com os sinais de 5 em 5 segundos.
      await play(first.watchId, 0);
      for (const s of [5, 10]) {
        at(43 + s);
        await play(first.watchId, s);
      }
      at(55);
      expect(
        (
          await watch.endVideoWatch(admin, first.watchId, {
            position: 12,
            duration: 12,
          })
        ).status,
      ).toBe("ended");
      // Aberto mais de 30 s depois do fim: não conta.
      at(90);
      expect((await watch.closeVideoWatch(admin, first.watchId)).status).toBe(
        "expired",
      );
      expect(await watch.hasWatchedVideo(admin.id, "videoA")).toBe(false);
      // De novo, fechado a tempo: assistido.
      now += 100_000;
      at(0);
      const again = await watch.openVideoWatch(admin, request.id);
      await play(again.watchId, 0);
      for (const s of [5, 10]) {
        at(s);
        await play(again.watchId, s);
      }
      at(12);
      await watch.endVideoWatch(admin, again.watchId, {
        position: 12,
        duration: 12,
      });
      at(20);
      expect((await watch.closeVideoWatch(admin, again.watchId)).status).toBe(
        "done",
      );
    } finally {
      vi.useRealTimers();
    }
    expect(await watch.hasWatchedVideo(admin.id, "videoA")).toBe(true);
    // Outro login ainda não assistiu.
    expect(await watch.hasWatchedVideo(supplierA.id, "videoA")).toBe(false);
    const after = await reg.registrationContext(admin, request.id);
    expect(after?.videoWatched).toBe(true);
    expect(videoTask(await pendingTasksFor(admin))).toBeUndefined();
    // A de cadastrar continua.
    expect(
      (await pendingTasksFor(admin)).some(
        (t) =>
          t.kind === "product_registration" &&
          t.link === `/app/product-registration/${request.id}`,
      ),
    ).toBe(true);
    await expect(
      reg.registerProduct(admin, request.id, after!.values, []),
    ).rejects.not.toThrow("registration_video_unwatched");
  });
});

describe("Cadastrar produto: ordem dos blocos e unidades fixas (dono, 30/11/2026)", () => {
  it("põe os blocos na ordem do dono e os campos nos blocos novos", async () => {
    const { REGISTRATION_SECTIONS, registrationField } =
      await import("@/lib/product-registration");
    expect([...REGISTRATION_SECTIONS]).toEqual([
      "identity",
      "measures",
      // Embalagem logo depois de Medidas e pesos (dono, 11/12/2026).
      "packing",
      "features",
      "status",
      "power",
      "certs",
      "fiscal",
      "other",
      "supplier",
    ]);
    for (const id of [
      "group",
      "productLine",
      "supplierRef",
      "sankhyaCode",
      "factoryCode",
    ])
      expect(registrationField(id)?.section, id).toBe("identity");
    for (const id of ["masterQty", "masterDepth", "innerQty", "innerDepth"])
      expect(registrationField(id)?.section, id).toBe("measures");
    expect(registrationField("productManager")?.header).toBe(true);
  });

  it("grava e envia as unidades sempre como UN", async () => {
    const { cleanValues, sankhyaPayload, resolveColumns } =
      await import("@/lib/product-registration");
    const values = cleanValues({
      unit: "CX",
      purchaseUnit: "PC",
      descrPt: "x",
    });
    expect(values.unit).toBe("UN");
    expect(values.purchaseUnit).toBe("UN");
    expect(values["unit:name"]).toBe("UNIDADE");
    const payload = sankhyaPayload(values, resolveColumns(null), null);
    expect(payload.values.CODVOL).toBe("UN");
    expect(payload.values.CODVOLCOMPRA).toBe("UN");
    // O Código Sankhya é só mostrado: nunca vai.
    expect(Object.values(payload.values)).not.toContain("123");
    expect(cleanValues({ sankhyaCode: "123" }).sankhyaCode).toBeUndefined();
  });
});

describe("produto pai: regras dos filhos (dono, 11/12/2026)", () => {
  it("descrição do filho, do pai e os valores de cada variação", async () => {
    const lib = await import("@/lib/product-registration");
    expect(lib.variationDescription("Caneca 300 ml", "Azul")).toBe(
      "Caneca 300 ml - Azul",
    );
    expect(lib.variationDescription("Caneca azul", "AZUL")).toBe("Caneca azul");
    expect(lib.variationDescription("Caneca", null)).toBe("Caneca");
    expect(lib.parentDescription("Caneca - AZUL", "AZUL")).toBe("Caneca");
    expect(lib.parentDescription("Caneca · AZUL", "AZUL")).toBe("Caneca");
    expect(lib.parentDescription("Caneca", "AZUL")).toBe("Caneca");
    const values = lib.childValues(
      { descrPt: "Caneca", requestedColor: "9", "pantone:name": "X" },
      {
        "var.r1.requestedColor": "3",
        "var.r1.requestedColor:name": "AZUL",
        "var.r1.pantone:name": "286 C",
        "var.r2.pantone:name": "347 C",
      },
      "r1",
    );
    expect(values).toMatchObject({
      descrPt: "Caneca",
      requestedColor: "3",
      "requestedColor:name": "AZUL",
      "pantone:name": "286 C",
    });
  });

  it("descrição, B2C e modelo só do filho valem no lugar dos do pai (dono, 30/12/2026)", async () => {
    const lib = await import("@/lib/product-registration");
    const parent = {
      descrPt: "Caneca",
      descrSale: "B2C do pai",
      assortmentModel: "N",
    };
    const child = (raw: Record<string, string>) =>
      lib.childSentValues(lib.childValues(parent, raw, "r1"), "Azul");
    // Em branco: a descrição automática e a B2C do pai.
    expect(
      child({ "var.r1.childDescr": "", "var.r1.childDescrSale": "" }),
    ).toMatchObject({ ...parent, descrPt: "Caneca - Azul" });
    const own = child({
      "var.r1.childDescr": "Caneca azul-marinho",
      "var.r1.childDescrSale": "B2C do filho\nlinha 2",
      "var.r1.childModel": "S",
      "var.r2.childDescr": "de outro",
    });
    expect(own).toMatchObject({
      descrPt: "Caneca azul-marinho",
      descrSale: "B2C do filho\nlinha 2",
      assortmentModel: "S",
    });
    expect(Object.keys(own).filter((k) => k.startsWith("child"))).toEqual([]);
    // No rascunho, o do filho fica à parte: o pai não muda.
    expect(
      lib.childValues(parent, { "var.r1.childDescr": "X" }, "r1"),
    ).toMatchObject({ descrPt: "Caneca", childDescr: "X" });
    expect(lib.cleanValues({ childModel: "talvez" }).childModel).toBe(
      undefined,
    );
    // A coluna do Sankhya de cada um.
    const { values } = lib.sankhyaPayload(own, lib.resolveColumns(null), null);
    expect(values.AD_SORT_MODELO).toBe("S");
    expect(values.CARACTERISTICAS).toBe("B2C do filho\nlinha 2");
  });

  it("o Pantone sem a palavra acha o da lista do Sankhya", async () => {
    const lib = await import("@/lib/product-registration");
    const out = lib.matchMultiNames(
      { "pantone:name": "286 C" },
      { pantone: { options: [{ code: "12", name: "PANTONE 286 C" }] } },
    );
    expect(out.pantone).toBe("12");
  });
});

describe("Pantone em texto aberto (dono, 11/12/2026)", () => {
  it("compara sem espaço, maiúsculas e o prefixo PANTONE", () => {
    expect(lib.pantoneKey("Pantone 286 C")).toBe("286C");
    expect(lib.pantoneKey("286c")).toBe("286C");
    expect(lib.pantoneKey(" PANTONE  7401C ")).toBe("7401C");
  });
  it("separa por vírgula, ponto e vírgula e |, sem repetir, e mantém o composto", () => {
    expect(
      lib.freeTextNames("286 c, Pantone 286 C; 231C+4975C | 7401  c"),
    ).toEqual(["286 C", "231C+4975C", "7401 C"]);
    expect(lib.freeTextNames("  ")).toEqual([]);
  });
  it("o campo Pantone é texto aberto e o das cores segue na lista", () => {
    expect(lib.registrationField("pantone")?.freeText).toBe(true);
    expect(lib.registrationField("requestedColor")?.freeText).toBeUndefined();
  });
});
