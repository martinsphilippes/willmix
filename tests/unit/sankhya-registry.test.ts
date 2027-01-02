import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Grupo, Cód. da Linha e Layout da embalagem criados no Sankhya pelo portal
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"), pelas APIs que a consultoria passou.
 */
withTempStore();

const erp = {
  on: true,
  /** A AD_LAYOUTS recusa com este texto. */
  refuse: null as string | null,
  /** Código que o Sankhya já tem com o nome do layout. */
  sameName: null as number | null,
  /** CODGRUPOPROD → [nome, pai]. */
  groups: new Map<string, [string, string | null]>(),
  /** O que a view do próximo código devolve em ANALITICO por pai. */
  analytic: new Map<string, string>(),
  next: 0,
  saves: [] as Array<{
    entity: string;
    values: Record<string, unknown>;
    returnFields?: string[];
  }>,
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
    if (sql.includes("FROM TGFGRU WHERE CODGRUPOPROD >"))
      return {
        columns: [],
        rows: [...erp.groups].map(([code, [name, parent]]) => ({
          CODGRUPOPROD: code,
          DESCRGRUPOPROD: name,
          CODGRUPAI: parent,
        })),
      };
    const next = /VW_AD_PROXIMO_GRUPO_WELL WHERE CODGRUPAI = (\d+)/.exec(sql);
    if (next)
      return {
        columns: [],
        rows: [
          {
            PROXIMO_CODIGO: ++erp.next,
            ANALITICO: erp.analytic.get(next[1]) ?? "",
          },
        ],
      };
    if (sql.includes("FROM AD_LAYOUTS WHERE DESCRICAO"))
      return { columns: [], rows: [{ CODIGO: erp.sameName }] };
    if (sql.includes("FROM AD_LAYOUTS"))
      return {
        columns: [],
        rows: [
          {
            CODIGO: 7,
            DESCRICAO: "CAIXA AZUL",
            CODMARCAWELL: 11,
            LINK: "https://arte.test/a.pdf",
            ATIVO: "S",
          },
        ],
      };
    if (sql.includes("FROM AD_MARCASWELL"))
      return { columns: [], rows: [{ CODIGO: 11, NOME: "WELLKIDS" }] };
    if (sql.includes("FROM AD_LINHA"))
      return { columns: [], rows: [{ CODIGO: 3, NOME: "PELUCIA" }] };
    return { columns: [], rows: [] };
  },
  datasetSave: async (input: {
    entity: string;
    values: Record<string, unknown>;
    returnFields?: string[];
  }) => {
    if (erp.refuse) throw new Error(erp.refuse);
    erp.saves.push(input);
    if (input.entity === "AD_LINHA")
      return { columns: ["CODLINHA"], rows: [{ CODLINHA: "42" }] };
    if (input.entity === "AD_LAYOUTS")
      return { columns: ["CODIGO"], rows: [{ CODIGO: "9" }] };
    return { columns: [], rows: [] };
  },
}));

/* O PDF do layout: o link é o endereço do portal que abre o arquivo. */
const files = { off: false, links: [] as string[] };
vi.mock("@/lib/services/layout-files", () => {
  class LayoutFileError extends Error {}
  return {
    LayoutFileError,
    signLayoutUpload: async (name: string) => {
      if (files.off) throw new LayoutFileError("upload_off");
      return { key: `k-${name}`, url: "https://storage.test/sign" };
    },
    layoutFileLink: async (user: User, key: string, origin: string) => {
      if (files.off) throw new LayoutFileError("upload_off");
      if (!key.endsWith("_pdf")) throw new LayoutFileError("upload");
      return `${origin}/api/files/doc-${key}`;
    },
    saveLayoutFile: async (_: User, file: File, origin: string) => {
      if (file.type !== "application/pdf") throw new LayoutFileError("pdf");
      return `${origin}/api/files/doc-${file.name}`;
    },
  };
});

const svc = await import("@/lib/services/sankhya-registry");
const lookups = await import("@/lib/services/sankhya-lookups");
const families = await import("@/lib/services/sankhya-product-families");
const lib = await import("@/lib/sankhya-registry");
const reg = await import("@/lib/product-registration");
const { getStore } = await import("@/lib/db");
const { dictionaries } = await import("@/i18n/dictionaries");
type User = import("@/lib/db").User;

const admin = { id: "u-admin", role: "admin", name: "Admin" } as User;
const customer = { id: "u-cli", role: "customer", name: "Cliente" } as User;

beforeEach(() => {
  erp.on = true;
  erp.refuse = null;
  erp.sameName = null;
  erp.next = 10902001;
  erp.saves = [];
  erp.sql = [];
  erp.analytic = new Map([["10902000", "S"]]);
  erp.groups = new Map([
    ["10000000", ["BRINQUEDO", null]],
    ["10900000", ["BONECAS", "10000000"]],
    ["10902000", ["FASHION", "10900000"]],
    ["10902001", ["BONECAS FASHION", "10902000"]],
  ]);
  families.resetSankhyaProductFamilies();
});

describe("Grupo: buscar e cadastrar", () => {
  it("cria o grupo abaixo do Sub grupo que existe, com o código da view e ANALITICO = S", async () => {
    const made = await svc.createGroup(admin, {
      name: " bonecas de pano ",
      categoryCode: "10000000",
      collection: { code: "10900000" },
      subgroup: { code: "10902000" },
    });
    expect(erp.saves).toEqual([
      {
        entity: "GrupoProduto",
        values: {
          CODGRUPOPROD: "10902002",
          DESCRGRUPOPROD: "BONECAS DE PANO",
          CODGRUPAI: "10902000",
          ANALITICO: "S",
          ATIVO: "S",
        },
      },
    ]);
    expect(made.option).toEqual({ code: "10902002", name: "BONECAS DE PANO" });
    expect(made.group.slice(1)).toEqual([
      "10902002",
      "BONECAS DE PANO",
      "10902000",
      "FASHION",
      "10900000",
      "BONECAS",
      "10000000",
      "BRINQUEDO",
    ]);
    expect(made.parents).toEqual([]);
    // A linha do portal do grupo nasce junto (o cadastro acha o grupo).
    const [line] = await getStore().list("product_lines", {
      filter: { sankhyaCode: "10902002" },
    });
    expect(line).toMatchObject({
      name: "BONECAS DE PANO",
      familyCode: "10000000",
    });
  });

  it("cria a Coleção e o Sub grupo que faltam (ANALITICO = N) antes do grupo, e ele aparece na árvore de qualquer instância", async () => {
    erp.analytic = new Map();
    const made = await svc.createGroup(admin, {
      name: "Carrinhos de fricção",
      categoryCode: "10000000",
      collection: { name: "veículos" },
      subgroup: { name: "carrinhos" },
    });
    expect(
      erp.saves.map((s) => [
        s.values.DESCRGRUPOPROD,
        s.values.CODGRUPAI,
        s.values.ANALITICO,
      ]),
    ).toEqual([
      ["VEÍCULOS", "10000000", "N"],
      ["CARRINHOS", "10902002", "N"],
      ["CARRINHOS DE FRICÇÃO", "10902003", "S"],
    ]);
    expect(made.parents).toEqual([
      ["10902002", "VEÍCULOS", "10000000"],
      ["10902003", "CARRINHOS", "10902002"],
    ]);
    // Outra instância, com a árvore antiga guardada: o grupo novo aparece.
    const { tree, created } = await svc.groupTree();
    expect(tree.get(made.option.code)).toEqual({
      name: "CARRINHOS DE FRICÇÃO",
      parent: "10902003",
    });
    expect(created.has(made.option.code)).toBe(true);
    const registry = await svc.groupRegistry();
    expect(registry.groups.map((g) => g[2])).toContain("CARRINHOS DE FRICÇÃO");
    // Os níveis de cima para o modal: sem os grupos que recebem produto.
    expect(registry.parents.map((p) => p[1])).toEqual([
      "BONECAS",
      "BRINQUEDO",
      "CARRINHOS",
      "FASHION",
      "VEÍCULOS",
    ]);
  });

  it("nível 'novo' com o nome de um que existe usa o que existe; grupo repetido não é criado", async () => {
    await expect(
      svc.createGroup(admin, {
        name: "Bonecas Fashion",
        categoryCode: "10000000",
        collection: { name: "bonecas" },
        subgroup: { name: "Fashion" },
      }),
    ).rejects.toMatchObject({ code: "exists" });
    expect(erp.saves).toEqual([]);
  });

  it("recusa: categoria que não é do topo, pai trocado, nível que a view não aceita, Sankhya desligado e quem não cadastra", async () => {
    const input = {
      name: "X",
      categoryCode: "10000000",
      collection: { code: "10900000" },
      subgroup: { code: "10902000" },
    };
    await expect(
      svc.createGroup(admin, { ...input, categoryCode: "10900000" }),
    ).rejects.toMatchObject({ code: "parent" });
    await expect(
      svc.createGroup(admin, { ...input, subgroup: { code: "10900000" } }),
    ).rejects.toMatchObject({ code: "parent" });
    erp.analytic = new Map([["10902000", "N"]]);
    await expect(svc.createGroup(admin, input)).rejects.toMatchObject({
      code: "level",
    });
    await expect(svc.createGroup(customer, input)).rejects.toMatchObject({
      code: "forbidden",
    });
    erp.on = false;
    await expect(svc.createGroup(admin, input)).rejects.toMatchObject({
      code: "sankhya_off",
    });
    expect(erp.saves).toEqual([]);
  });
});

describe("Cód. da Linha e Layout da embalagem", () => {
  it("a linha vai na AD_LINHA, o Sankhya numera e ela entra na lista do portal", async () => {
    const option = await svc.createLine(admin, "linha bebê");
    expect(option).toEqual({ code: "42", name: "LINHA BEBÊ" });
    expect(erp.saves).toEqual([
      {
        entity: "AD_LINHA",
        values: { LINHA: "LINHA BEBÊ" },
        returnFields: ["CODLINHA"],
      },
    ]);
    const cached = await lookups.readLookups();
    expect(cached.lists.line?.options).toContainEqual(option);
    await expect(svc.createLine(admin, "Linha Bebe")).rejects.toMatchObject({
      code: "exists",
    });
  });

  it("o layout vai na AD_LAYOUTS com o link do portal que abre o PDF, e o produto leva o código em AD_CODLAYOUT", async () => {
    const option = await svc.createLayout(admin, {
      name: "caixa vermelha",
      fileKey: "abc_caixa_pdf",
      origin: "https://portal.test",
    });
    expect(option).toEqual({ code: "9", name: "CAIXA VERMELHA" });
    expect(erp.saves[0]).toEqual({
      entity: "AD_LAYOUTS",
      values: {
        DESCRICAO: "CAIXA VERMELHA",
        LINK: "https://portal.test/api/files/doc-abc_caixa_pdf",
        ATIVO: "S",
      },
      returnFields: ["CODIGO"],
    });
    expect((await lookups.readLookups()).lists.layout?.options).toContainEqual(
      option,
    );
    await expect(
      svc.createLayout(admin, { name: "x", fileKey: "arte" }),
    ).rejects.toMatchObject({ code: "upload" });
    // Sem arquivo: o layout vai sem o link.
    await svc.createLayout(admin, {
      name: "sem arte",
      fileKey: null,
    });
    expect(erp.saves.at(-1)?.values).toEqual({
      DESCRICAO: "SEM ARTE",
      ATIVO: "S",
    });
    // O link assinado do envio: só quem cadastra, com o armazenamento.
    expect(await svc.signLayoutFile(admin, "a.pdf")).toEqual({
      key: "k-a.pdf",
      url: "https://storage.test/sign",
    });
    await expect(svc.signLayoutFile(customer, "a.pdf")).rejects.toMatchObject({
      code: "forbidden",
    });
    files.off = true;
    await expect(svc.signLayoutFile(admin, "a.pdf")).rejects.toMatchObject({
      code: "upload_off",
    });
    files.off = false;
    expect(await svc.listLayouts()).toEqual({
      rows: [
        {
          code: "7",
          name: "CAIXA AZUL",
          link: "https://arte.test/a.pdf",
          active: true,
        },
      ],
      error: null,
    });
    const field = reg.REGISTRATION_FIELDS.find((f) => f.id === "packageLayout");
    expect(field).toMatchObject({
      type: "lookup",
      lookup: "layout",
      column: "AD_CODLAYOUT",
    });
  });

  it("o texto antigo do Layout (antes de 01/12/2026) fica como nome e nunca vai como código", () => {
    const old = reg.cleanValues({ packageLayout: "Caixa display azul" });
    expect(old.packageLayout).toBeUndefined();
    expect(old["packageLayout:name"]).toBe("Caixa display azul");
    expect(
      reg.cleanValues({ packageLayout: "9", "packageLayout:name": "CAIXA" }),
    ).toMatchObject({ packageLayout: "9", "packageLayout:name": "CAIXA" });
  });
});

describe("layout que o Sankhya ainda não tem (dono, 02/01/2027)", () => {
  const store = () => getStore();
  const rowOf = async (name: string) =>
    (await store().list("packaging_layouts")).find((r) => r.name === name)!;
  const age = async (id: string) =>
    store().update("packaging_layouts", id, {
      triedAt: new Date(Date.now() - 3_600_000).toISOString(),
    });

  it("recusado: fica no portal com o motivo, e o reenvio troca o id pelo código", async () => {
    erp.refuse = "sem permissão na AD_LAYOUTS";
    const made = await svc.createLayout(admin, {
      name: "caixa recusada",
      fileKey: null,
    });
    expect(made).toEqual({
      code: "",
      name: "CAIXA RECUSADA",
      pending: { reason: "sem permissão na AD_LAYOUTS" },
    });
    const row = await rowOf("CAIXA RECUSADA");
    expect(await svc.listUnsyncedLayouts()).toContainEqual({
      code: row.id,
      name: "CAIXA RECUSADA",
      link: null,
      active: true,
      unsynced: "sem permissão na AD_LAYOUTS",
    });
    await expect(
      svc.createLayout(admin, { name: "Caixa Recusada", fileKey: null }),
    ).rejects.toMatchObject({ code: "exists" });

    // Logo em seguida não repete; depois, envia e ganha o código.
    erp.refuse = null;
    expect(await svc.retryLayoutSync(admin, row.id)).toBe("wait");
    expect(erp.saves).toEqual([]);
    await age(row.id);
    await expect(svc.retryLayoutSync(customer, row.id)).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(await svc.retryLayoutSync(admin, row.id)).toBe("synced");
    expect(erp.saves).toHaveLength(1);
    expect((await rowOf("CAIXA RECUSADA")).sankhyaCode).toBe("9");
    expect(await svc.listUnsyncedLayouts()).toEqual([]);
  });

  it("Sankhya desligado: cria igual, e a rodada usa o que já existe lá com o mesmo nome", async () => {
    erp.on = false;
    const made = await svc.createLayout(admin, {
      name: "caixa desligada",
      fileKey: null,
    });
    expect(made.pending).toEqual({ reason: "sankhya_off" });
    const row = await rowOf("CAIXA DESLIGADA");
    await age(row.id);
    expect(await svc.pushPendingLayouts()).toEqual({ sent: 0, failed: 0 });
    erp.on = true;
    erp.sameName = 77;
    expect(await svc.pushPendingLayouts()).toEqual({ sent: 1, failed: 0 });
    expect(erp.saves).toEqual([]);
    expect((await rowOf("CAIXA DESLIGADA")).sankhyaCode).toBe("77");
  });
});

describe("modal e textos", () => {
  it("os níveis de cima: categorias, coleções e sub grupos, sem os grupos de produto", () => {
    const tree = new Map(
      [...erp.groups].map(([code, [name, parent]]) => [code, { name, parent }]),
    );
    expect(lib.groupParents(tree, new Set(["10902001"]))).toEqual([
      ["10900000", "BONECAS", "10000000"],
      ["10000000", "BRINQUEDO", ""],
      ["10902000", "FASHION", "10900000"],
    ]);
    expect(lib.registryName("  bonecas   de pano ")).toBe("BONECAS DE PANO");
  });

  it("mesmas chaves nos três idiomas", () => {
    for (const lang of ["en", "zh"] as const)
      for (const key of Object.keys(dictionaries.pt).filter(
        (k) => k.startsWith("registry.") || k.startsWith("nav.registry"),
      ))
        expect(dictionaries[lang], `${lang} ${key}`).toHaveProperty([key]);
  });
});

describe("trocar nome, arquivo e situação do layout (dono, 02/01/2027)", () => {
  const origin = "https://portal.test";
  const pdf = (type = "application/pdf") => new File(["x"], "novo", { type });
  const layoutSaves = () =>
    erp.saves.map(({ values, ...s }) => [(s as { pk?: unknown }).pk, values]);

  it("o nome e o PDF vão para o Sankhya e ficam no histórico, com quem e o antes", async () => {
    await svc.updateLayout(admin, "7", {
      name: "caixa  verde",
      file: pdf(),
      origin,
    });
    expect(layoutSaves()).toEqual([
      [
        { CODIGO: "7" },
        {
          DESCRICAO: "CAIXA VERDE",
          LINK: `${origin}/api/files/doc-novo`,
        },
      ],
    ]);
    const { rows } = await svc.listLayouts();
    const [entry] = (await svc.layoutHistory(rows)).get("7")!;
    expect(entry).toMatchObject({
      action: "packaging_layout.update",
      name: ["CAIXA AZUL", "CAIXA VERDE"],
      link: ["https://arte.test/a.pdf", `${origin}/api/files/doc-novo`],
    });
  });

  it("o toggle desativa no Sankhya; sem mudança não grava", async () => {
    await svc.setLayoutActive(admin, "7", true);
    expect(erp.saves).toEqual([]);
    await svc.setLayoutActive(admin, "7", false);
    expect(layoutSaves()).toEqual([[{ CODIGO: "7" }, { ATIVO: "N" }]]);
    const { rows } = await svc.listLayouts();
    expect((await svc.layoutHistory(rows)).get("7")![0]).toMatchObject({
      action: "packaging_layout.active",
      active: false,
    });
  });

  it("recusa quem não cuida do layout, o que não é PDF e o layout que não existe", async () => {
    const change = (user: User, key: string, file: File | null) =>
      svc.updateLayout(user, key, { name: "Outro", file, origin });
    await expect(change(customer, "7", null)).rejects.toMatchObject({
      code: "forbidden",
    });
    await expect(change(admin, "7", pdf("image/png"))).rejects.toThrow(
      "layout_file_pdf",
    );
    await expect(change(admin, "555", null)).rejects.toThrow(
      "layout_not_found",
    );
    expect(erp.saves).toEqual([]);
  });

  it("layout só do portal: muda aqui, sem o Sankhya, e não tem o que desativar", async () => {
    erp.on = false;
    await svc.createLayout(admin, { name: "só no portal", fileKey: null });
    const find = async (name: string) =>
      (await getStore().list("packaging_layouts")).find(
        (r) => r.name === name,
      )!;
    const row = await find("SÓ NO PORTAL");
    await expect(svc.setLayoutActive(admin, row.id, false)).rejects.toThrow(
      "layout_unsynced",
    );
    await svc.updateLayout(admin, row.id, {
      name: "nome trocado",
      file: null,
      origin,
    });
    expect((await find("NOME TROCADO")).id).toBe(row.id);
    expect(erp.saves).toEqual([]);
  });
});
