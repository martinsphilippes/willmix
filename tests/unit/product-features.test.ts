import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Características na ficha do produto (dono, 18/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Características na ficha do produto"): o
 * bloco do Cadastrar produto lido do Sankhya pelo CODPROD e gravado lá pelo
 * "Salvar ficha", só o que a pessoa mudou.
 */
withTempStore();

/* Sankhya de mentira: a linha da TGFPRO, as sub-abas e as listas. */
const erp = {
  on: true,
  row: null as Record<string, unknown> | null,
  /** Sub-aba → códigos que o produto já tem. */
  tabs: {} as Record<string, number[]>,
  /** Sub-aba cuja leitura falha. */
  failTab: null as string | null,
  /** O envio falha (o Sankhya recusa). */
  failSave: false,
  // As listas ficam guardadas por 12 h: as mesmas do começo ao fim.
  layouts: [
    { CODIGO: 3, NOME: "PITICO" },
    { CODIGO: 4, NOME: "CASA" },
  ],
  pantones: [] as Array<{ CODIGO: number; NOME: string }>,
  saves: [] as Array<{
    entity: string;
    values: Record<string, unknown>;
    pk?: Record<string, unknown>;
  }>,
  removes: [] as Array<{ entity: string; pk: Record<string, unknown> }>,
  sql: [] as string[],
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
    getSankhyaErpSettings: async () => ({
      ...(await real.getSankhyaErpSettings()),
      ordersEnabled: erp.on,
    }),
  };
});
vi.mock("@/lib/integrations/sankhya-client", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/integrations/sankhya-client")
  >()),
  executeQuery: async (sql: string) => {
    erp.sql.push(sql);
    if (!erp.on) throw new Error("Sankhya fora do ar");
    const tab = /^SELECT CODIGO FROM (AD_\w+) WHERE CODPROD/.exec(sql);
    if (tab) {
      if (erp.failTab === tab[1]) throw new Error("sub-aba fora do ar");
      return {
        columns: ["CODIGO"],
        rows: (erp.tabs[tab[1]] ?? []).map((c) => ({ CODIGO: c })),
      };
    }
    if (sql.includes("FROM TGFPRO WHERE CODPROD"))
      return { columns: [], rows: erp.row ? [erp.row] : [] };
    if (sql.includes("FROM AD_COMPOSICOES"))
      return {
        columns: ["CODIGO", "NOME"],
        rows: [
          { CODIGO: 1, NOME: "PLASTICO" },
          { CODIGO: 2, NOME: "VIDRO" },
        ],
      };
    if (sql.includes("FROM AD_CORES"))
      return {
        columns: ["CODIGO", "NOME"],
        rows: [{ CODIGO: 5, NOME: "AZUL" }],
      };
    if (sql.includes("FROM AD_LAYOUT"))
      return { columns: ["CODIGO", "NOME"], rows: erp.layouts };
    if (sql.includes("FROM AD_PANTONES"))
      return { columns: ["CODIGO", "NOME"], rows: erp.pantones };
    return { columns: [], rows: [] };
  },
  datasetSave: async (input: {
    entity: string;
    values: Record<string, unknown>;
    pk?: Record<string, unknown>;
  }) => {
    if (erp.failSave) throw new Error("Sankhya recusou o produto");
    erp.saves.push(input);
    // O Pantone novo: o Sankhya numera depois do maior.
    if (input.entity === "AD_PANTONES") {
      const code = Math.max(0, ...erp.pantones.map((p) => p.CODIGO)) + 1;
      erp.pantones.push({ CODIGO: code, NOME: String(input.values.DESCRICAO) });
      return { columns: ["CODIGO"], rows: [{ CODIGO: code }] };
    }
    return { columns: [], rows: [] };
  },
  datasetRemove: async (input: {
    entity: string;
    pk: Record<string, unknown>;
  }) => {
    erp.removes.push(input);
  },
}));

const lib = await import("@/lib/product-features");
const reg = await import("@/lib/product-registration");
const svc = await import("@/lib/services/product-features");
const { getStore } = await import("@/lib/db");
const { ProfileViewReadonlyError } = await import("@/lib/db/cached-store");
const { VIEW_ID } = await import("@/lib/auth/profile-view");
type User = import("@/lib/db").User;

const admin = { id: "u-admin", role: "admin", name: "Admin" } as User;
const customer = { id: "u-cli", role: "customer", name: "Cliente" } as User;
const product = {
  id: "p-6964",
  name: "CJ 2 PORTA TEMPEROS",
  sankhyaCode: "6964",
  portalOnly: false,
};

beforeEach(() => {
  erp.on = true;
  erp.failTab = null;
  erp.failSave = false;
  erp.saves = [];
  erp.removes = [];
  erp.sql = [];
  erp.pantones = [{ CODIGO: 40, NOME: "485 C" }];
  erp.row = {
    AD_SOM: "S",
    AD_LUZ: "N",
    AD_FAIXAETARIA: 3,
    AD_CAPACIDADEVOL: "80ML",
    AD_LAVALOUCAS: "S",
  };
  erp.tabs = { AD_COMPOSICAOPROD: [1, 2], AD_PANTONEPROD: [40] };
});

describe("Características: as regras", () => {
  it("são os campos do bloco do Cadastrar produto, na mesma ordem", () => {
    expect(lib.CHARACTERISTIC_FIELDS.map((f) => f.id)).toEqual(
      reg.REGISTRATION_FIELDS.filter((f) => f.section === "features").map(
        (f) => f.id,
      ),
    );
    expect(lib.CHARACTERISTIC_FIELDS.map((f) => f.id)).toEqual([
      "sound",
      "light",
      "movement",
      "freeWheel",
      "friction",
      "windUp",
      "bumpAndGo",
      "remote",
      "ageRange",
      "composition",
      "requestedColor",
      "pantone",
      "assortmentQty",
      "assortmentColor",
      "assortmentModel",
      "capacity",
      "dishwasher",
      "oven",
      "microwave",
    ]);
  });

  it("o que a pessoa não tocou não muda, escrito de outro jeito também", () => {
    const base = lib.shownFeatureValues({
      sound: "S",
      ageRange: "3",
      composition: "1,2",
      "composition:name": "PLASTICO | VIDRO",
      pantone: "40",
      "pantone:name": "286 C | 485 C",
    });
    // Sim/Não vazio aparece como "Não"; o Pantone, como o texto do campo.
    expect(base.light).toBe("N");
    expect(base["pantone:name"]).toBe("286 C, 485 C");
    expect(lib.featureChanges(base, { ...base })).toEqual([]);
    expect(
      lib.featureChanges(base, {
        ...base,
        ageRange: "3,0",
        composition: "2,1",
        "pantone:name": "Pantone 286C; 485 c",
      }),
    ).toEqual([]);
  });

  it("acha o que mudou: Sim/Não, número, texto esvaziado e listas", () => {
    const base = lib.shownFeatureValues({
      sound: "S",
      ageRange: "3",
      capacity: "80ML",
      composition: "1",
    });
    expect(
      lib.featureChanges(base, {
        ...base,
        sound: "N",
        light: "S",
        ageRange: "4",
        capacity: "",
        composition: "1,2",
        "pantone:name": "286 C",
      }),
    ).toEqual([
      "sound",
      "light",
      "ageRange",
      "composition",
      "pantone",
      "capacity",
    ]);
  });

  it("o campo que não veio no envio não conta como mudado", () => {
    expect(lib.featureChanges({ sound: "S" }, {})).toEqual([]);
  });

  it("vai à TGFPRO só o que mudou; o esvaziado limpa a coluna", () => {
    const columns = reg.resolveColumns(null, {});
    const out = lib.featureColumnsPayload(
      ["sound", "capacity", "ageRange", "composition"],
      { sound: "S", capacity: "", ageRange: "3", composition: "1,2" },
      columns,
    );
    expect(out.values).toEqual({
      AD_SOM: "S",
      AD_CAPACIDADEVOL: null,
      AD_FAIXAETARIA: "3",
    });
    expect(out.skipped).toEqual([]);
    // Campo marcado "não enviar" pelo administrador: fica de fora.
    const off = lib.featureColumnsPayload(
      ["sound"],
      { sound: "S" },
      reg.resolveColumns(null, { sound: "-" }),
    );
    expect(off).toEqual({ values: {}, skipped: ["sound"] });
  });

  it("as sub-abas: códigos da lista e, no Pantone, os nomes digitados", () => {
    expect(
      lib.featureSubTabs(["composition", "pantone", "sound"], {
        composition: "2,1",
        "pantone:name": "286 c, 485 C",
      }),
    ).toEqual([
      { id: "composition", entity: "AD_COMPOSICAOPROD", codes: ["2", "1"] },
      { id: "pantone", entity: "AD_PANTONEPROD", names: ["286 C", "485 C"] },
    ]);
  });
});

describe("Material, cor e Pantone do portal (dono, 22/12/2026)", () => {
  it("acompanham o quadro; vazio desde antes não apaga, esvaziado agora limpa", () => {
    expect(
      lib.featureLook(
        { "requestedColor:name": "AZUL" },
        {
          "composition:name": "PLÁSTICO | METAL",
          "requestedColor:name": "",
          "pantone:name": "286 C, 185 C",
        },
      ),
    ).toEqual({
      material: "PLÁSTICO / METAL",
      color: null,
      pantone: "286 C / 185 C",
    });
    expect(
      lib.featureLook({}, { "composition:name": "", "pantone:name": "" }),
    ).toEqual({});
  });
});

describe("Características: leitura no Sankhya", () => {
  it("lê a TGFPRO e as sub-abas pelo CODPROD", async () => {
    const view = await svc.readProductFeatures(product);
    expect(view.state).toBe("ready");
    if (view.state !== "ready") return;
    expect(view.code).toBe("6964");
    expect(view.values).toMatchObject({
      sound: "S",
      light: "N",
      ageRange: "3",
      capacity: "80ML",
      dishwasher: "S",
      composition: "1,2",
      "composition:name": "PLASTICO | VIDRO",
      pantone: "40",
      "pantone:name": "485 C",
    });
    expect(view.values.requestedColor).toBeUndefined();
    expect(
      erp.sql.some((s) => /FROM TGFPRO WHERE CODPROD = 6964$/.test(s)),
    ).toBe(true);
  });

  it("sem o Sankhya, sem código ou na cópia de teste: só o aviso", async () => {
    expect(
      (await svc.readProductFeatures({ ...product, sankhyaCode: null })).state,
    ).toBe("no_code");
    expect(
      (await svc.readProductFeatures({ ...product, portalOnly: true })).state,
    ).toBe("off");
    erp.on = false;
    expect((await svc.readProductFeatures(product)).state).toBe("off");
    expect(erp.sql).toEqual([]);
  });

  it("uma sub-aba que não lê deixa o quadro só com o aviso", async () => {
    erp.failTab = "AD_CORPROD";
    const view = await svc.readProductFeatures(product);
    expect(view.state).toBe("error");
    if (view.state === "error") expect(view.detail).toContain("sub-aba");
  });

  it("produto que não está no Sankhya: aviso", async () => {
    erp.row = null;
    const view = await svc.readProductFeatures(product);
    expect(view).toEqual({
      state: "error",
      detail: "CODPROD 6964 não achado no Sankhya",
    });
  });
});

describe("Características: gravação no Sankhya", () => {
  const shown = async () => {
    const view = await svc.readProductFeatures(product);
    if (view.state !== "ready") throw new Error(view.state);
    return lib.shownFeatureValues(view.values, view.lists);
  };

  it("sem mudança, não chama o Sankhya", async () => {
    const base = await shown();
    erp.sql = [];
    const out = await svc.saveProductFeatures(admin, product, base, {
      ...base,
    });
    expect(out.changed).toEqual([]);
    expect(erp.saves).toEqual([]);
    expect(erp.removes).toEqual([]);
    expect(erp.sql).toEqual([]);
  });

  it("manda só o que mudou: a coluna, a sub-aba e o Pantone novo", async () => {
    const base = await shown();
    const out = await svc.saveProductFeatures(admin, product, base, {
      ...base,
      sound: "N",
      composition: "2",
      "composition:name": "VIDRO",
      "pantone:name": "485 C, 286 C",
    });
    expect(out.changed).toEqual(["sound", "composition", "pantone"]);
    // A TGFPRO só com o Som; nada da Luz, faixa etária ou capacidade.
    expect(erp.saves[0]).toEqual({
      entity: "Produto",
      pk: { CODPROD: "6964" },
      values: { AD_SOM: "N" },
    });
    // Composição: saiu o plástico (1), ficou o vidro.
    expect(erp.removes).toEqual([
      { entity: "AD_COMPOSICAOPROD", pk: { CODPROD: "6964", CODIGO: "1" } },
    ]);
    // Pantone: o 286 C entrou na lista do Sankhya e na sub-aba do produto.
    expect(erp.saves).toContainEqual({
      entity: "AD_PANTONES",
      values: { DESCRICAO: "286 C" },
      returnFields: ["CODIGO"],
    });
    expect(erp.saves).toContainEqual({
      entity: "AD_PANTONEPROD",
      values: { CODPROD: "6964", CODIGO: "41" },
    });
    const log = await getStore().list("audit_log", {
      filter: { entityId: "p-6964" },
    });
    expect(log.map((l) => l.action)).toContain("product.features");
  });

  it("o Sankhya recusou: erro com o motivo, para nada da ficha ser salvo", async () => {
    const base = await shown();
    erp.failSave = true;
    const failed = svc.saveProductFeatures(admin, product, base, {
      ...base,
      light: "S",
    });
    await expect(failed).rejects.toBeInstanceOf(svc.ProductFeaturesError);
    await expect(failed).rejects.toThrow("product_features_failed");
  });

  it("sem o Sankhya ou sem código: recusa, sem gravar", async () => {
    const base = await shown();
    erp.on = false;
    await expect(
      svc.saveProductFeatures(admin, product, base, { ...base, light: "S" }),
    ).rejects.toThrow("product_features_off");
    erp.on = true;
    await expect(
      svc.saveProductFeatures(admin, { ...product, sankhyaCode: "" }, base, {
        ...base,
        light: "S",
      }),
    ).rejects.toThrow("product_features_no_code");
    expect(erp.saves).toEqual([]);
  });

  it("só a Wellmix com a tela Produtos; a visão por perfil não grava", async () => {
    const base = await shown();
    await expect(
      svc.saveProductFeatures(customer, product, base, { ...base, light: "S" }),
    ).rejects.toThrow();
    const lens = { id: VIEW_ID, role: "admin", name: "Visão" } as User;
    await expect(
      svc.saveProductFeatures(lens, product, base, { ...base, light: "S" }),
    ).rejects.toBeInstanceOf(ProfileViewReadonlyError);
    expect(erp.saves).toEqual([]);
  });
});

describe("Características: o digitado volta na tela do erro", () => {
  const base = () => ({
    sound: "S",
    light: "N",
    ageRange: "3",
    composition: "1,2",
    "composition:name": "PLASTICO | VIDRO",
    "pantone:name": "485 C",
    capacity: "80ML",
  });

  it("só os campos mudados, com o nome ao lado nas listas", () => {
    expect(lib.typedFeatureValues(base(), { ...base() })).toEqual({});
    // Escrito de outro jeito não é mudança.
    expect(
      lib.typedFeatureValues(base(), { ...base(), ageRange: "3,0" }),
    ).toEqual({});
    expect(
      lib.typedFeatureValues(base(), {
        ...base(),
        light: "S",
        composition: "2",
        "composition:name": "VIDRO",
        capacity: "",
        "pantone:name": "485 C, 286 C",
        // Fora do quadro: não entra.
        name: "Outro nome",
      }),
    ).toEqual({
      light: "S",
      composition: "2",
      "composition:name": "VIDRO",
      "pantone:name": "485 C, 286 C",
      capacity: "",
    });
  });

  it("guarda por login e produto, lê na volta e apaga quando o Sankhya grava", async () => {
    const next = { ...base(), light: "S", capacity: "" };
    expect(
      await svc.rememberTypedFeatures(admin, product.id, base(), next),
    ).toBe(true);
    expect(await svc.typedFeaturesDraft(admin, product.id)).toEqual({
      light: "S",
      capacity: "",
    });
    // Outro login não vê o rascunho de quem digitou.
    const other = { id: "u-outro", role: "admin", name: "Outro" } as User;
    expect(await svc.typedFeaturesDraft(other, product.id)).toBeNull();
    // Depois de meia hora não volta mais.
    expect(
      await svc.typedFeaturesDraft(
        admin,
        product.id,
        Date.now() + 31 * 60 * 1000,
      ),
    ).toBeNull();
    // Novo envio sem mudança no quadro: o rascunho anterior some.
    expect(
      await svc.rememberTypedFeatures(admin, product.id, base(), base()),
    ).toBe(false);
    expect(await svc.typedFeaturesDraft(admin, product.id)).toBeNull();
    // O Sankhya gravou: apagado.
    await svc.rememberTypedFeatures(admin, product.id, base(), next);
    await svc.forgetTypedFeatures(admin, product.id);
    expect(await svc.typedFeaturesDraft(admin, product.id)).toBeNull();
    const rows = await getStore().list("form_drafts", {
      filter: { userId: admin.id },
    });
    expect(rows.filter((r) => r.form === `features:${product.id}`)).toEqual([]);
  });

  it("a visão por perfil não guarda nem lê rascunho", async () => {
    const lens = { id: VIEW_ID, role: "admin", name: "Visão" } as User;
    expect(
      await svc.rememberTypedFeatures(lens, product.id, base(), {
        ...base(),
        light: "S",
      }),
    ).toBe(false);
    expect(await svc.typedFeaturesDraft(lens, product.id)).toBeNull();
  });
});

describe("Layout da embalagem na ficha (dono, 02/01/2027)", () => {
  beforeEach(() => {
    erp.row = { AD_SOM: "N", AD_CODLAYOUT: 3 };
  });
  const registered = (productId: string) =>
    getStore().create("supplier_requests", {
      productId,
      status: "approved",
      registration: {
        values: {
          packageLayout: "3",
          "packageLayout:name": "PITICO",
          brand: "WX",
        },
        savedAt: "2026-12-30T10:00:00.000Z",
      },
    } as never);
  const savedLayout = async (id: string) =>
    (await getStore().get("supplier_requests", id))!.registration!.values;

  it("lê o layout do Sankhya e a troca vai ao Sankhya e ao cadastro do portal", async () => {
    const p = { ...product, id: "p-layout" };
    const request = await registered(p.id);
    const view = await svc.readProductFeatures(p);
    if (view.state !== "ready") throw new Error(view.state);
    const base = lib.shownFeatureValues(view.values, view.lists);
    expect(base).toMatchObject({
      packageLayout: "3",
      "packageLayout:name": "PITICO",
    });
    // Sem tocar, nada vai.
    expect(
      (await svc.saveProductFeatures(admin, p, base, base)).changed,
    ).toEqual([]);
    const next = {
      ...base,
      packageLayout: "4",
      "packageLayout:name": "CASA",
    };
    expect(
      (await svc.saveProductFeatures(admin, p, base, next)).changed,
    ).toEqual(["packageLayout"]);
    expect(erp.saves).toEqual([
      {
        entity: "Produto",
        pk: { CODPROD: "6964" },
        values: { AD_CODLAYOUT: "4" },
      },
    ]);
    // O resto do cadastro fica como estava.
    expect(await savedLayout(request.id)).toEqual({
      packageLayout: "4",
      "packageLayout:name": "CASA",
      brand: "WX",
    });
  });

  it("dá para trocar, não para esvaziar; recusado pelo Sankhya, o portal não muda", async () => {
    const p = { ...product, id: "p-layout-2" };
    const request = await registered(p.id);
    const base = { packageLayout: "3", "packageLayout:name": "PITICO" };
    await expect(
      svc.saveProductFeatures(admin, p, base, {
        packageLayout: "",
        "packageLayout:name": "",
      }),
    ).rejects.toThrow("layout_required");
    erp.failSave = true;
    await expect(
      svc.saveProductFeatures(admin, p, base, {
        packageLayout: "4",
        "packageLayout:name": "CASA",
      }),
    ).rejects.toThrow();
    expect(await savedLayout(request.id)).toMatchObject({ packageLayout: "3" });
    await expect(
      svc.saveProductFeatures(customer, p, base, { packageLayout: "4" }),
    ).rejects.toThrow();
  });

  it("produto só do portal: o layout fica no cadastro do portal, sem chamar o Sankhya", async () => {
    const p = await getStore().create("products", {
      name: "Copo",
      lineId: "linha-brinquedos",
      sankhyaCode: null,
      portalOnly: true,
    } as never);
    const request = await registered(p.id);
    const view = (await svc.readPortalLayout(p))!;
    expect(view.values).toEqual({
      packageLayout: "3",
      "packageLayout:name": "PITICO",
    });
    await svc.saveProductFeatures(admin, p, view.values, {
      packageLayout: "4",
      "packageLayout:name": "CASA",
    });
    expect(erp.saves).toEqual([]);
    expect(await savedLayout(request.id)).toMatchObject({ packageLayout: "4" });
    // O produto do Sankhya edita pelo Sankhya.
    expect(await svc.readPortalLayout(product)).toBeNull();
  });
  it("produto só do portal que não passou pelo Cadastrar produto: o layout fica na ficha", async () => {
    const store = getStore();
    const p = await store.create("products", {
      name: "Copo Selo",
      lineId: "linha-brinquedos",
      sankhyaCode: null,
      portalOnly: true,
    } as never);
    const view = (await svc.readPortalLayout(p))!;
    expect(view.values).toEqual({});
    expect(view.options?.options.map((o) => o.name)).toEqual([
      "PITICO",
      "CASA",
    ]);
    await svc.saveProductFeatures(admin, p, view.values, {
      packageLayout: "4",
      "packageLayout:name": "CASA",
    });
    expect(erp.saves).toEqual([]);
    const saved = (await store.get("products", p.id))!;
    expect(saved).toMatchObject({
      packageLayoutCode: "4",
      packageLayoutName: "CASA",
    });
    expect((await svc.readPortalLayout(saved))!.values).toEqual({
      packageLayout: "4",
      "packageLayout:name": "CASA",
    });
    await expect(
      svc.saveProductFeatures(
        admin,
        saved,
        { packageLayout: "4" },
        { packageLayout: "" },
      ),
    ).rejects.toThrow("layout_required");
  });
});
