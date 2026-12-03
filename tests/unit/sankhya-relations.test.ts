import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Ligações da carga do Sankhya: cidade/UF/país, endereço e contato do
 * parceiro; fornecedor, preço e caixas do produto pela última compra e pelos
 * volumes; transportadora, Incoterm, condição de pagamento e câmbio do
 * pedido; forma de pagamento do título. Tabela que falta não derruba a carga.
 */
withTempStore();

const { seedDemo } = await import("@/lib/seed");
const st = await import("@/lib/integrations/sankhya-settings");
const sk = await import("@/lib/integrations/sankhya-client");
const m = await import("@/lib/integrations/sankhya-mapping");
beforeAll(async () => {
  await seedDemo();
  await st.saveSankhyaCredentials(
    {
      environment: "production",
      clientId: "c",
      clientSecret: "s",
      xToken: "x",
    },
    "admin",
  );
});
afterEach(() => vi.unstubAllGlobals());

/** Sankhya falso: cada tabela responde às linhas cujo código está no IN. */
function fakeSankhya(
  tables: Record<string, { key: string; rows: Record<string, unknown>[] }>,
) {
  const sqls: string[] = [];
  vi.stubGlobal("fetch", (async (
    input: RequestInfo | URL,
    init: RequestInit = {},
  ) => {
    if (String(input).endsWith("/authenticate"))
      return new Response(
        JSON.stringify({ access_token: "t", expires_in: 300 }),
      );
    const sql = JSON.parse(String(init.body)).requestBody.sql as string;
    sqls.push(sql);
    const name = Object.keys(tables).find(
      (t) => sql.includes(`FROM ${t} `) || sql.endsWith(`FROM ${t}`),
    );
    if (!name)
      return new Response(
        JSON.stringify({
          status: "0",
          statusMessage: "ORA-00942: tabela não existe",
        }),
      );
    const { key, rows } = tables[name];
    const inList = new RegExp(`${key} IN \\(([\\d, -]+)\\)`).exec(sql);
    const filtered = rows.filter(
      (r) =>
        !inList || inList[1].split(",").map(Number).includes(Number(r[key])),
    );
    const columns = Object.keys(rows[0] ?? {});
    return new Response(
      JSON.stringify({
        status: "1",
        responseBody: {
          fieldsMetadata: columns.map((n) => ({ name: n })),
          rows: filtered.map((r) => columns.map((c) => r[c] ?? null)),
        },
      }),
    );
  }) as typeof fetch);
  return sqls;
}

describe("regras puras", () => {
  it("cidade, endereço, caixas e Incoterm", () => {
    expect(m.cityLabel({ NOMECID: "ITAJAI" }, { UF: "SC" })).toBe(
      "ITAJAI - SC",
    );
    expect(m.cityLabel(undefined, undefined)).toBeNull();
    expect(
      m.addressLine(
        { NUMEND: "120", COMPLEMENTO: "SALA 3", CEP: "88300000" },
        { TIPO: "R", NOMEEND: "BLUMENAU" },
        { NOMEBAI: "CENTRO" },
      ),
    ).toBe("R BLUMENAU, 120 - SALA 3 - CENTRO - CEP 88300-000");
    expect(m.addressLine({}, undefined, undefined)).toBeNull();
    expect(
      m.boxQuantities([
        { QUANTIDADE: 24, DIVIDEMULTIPLICA: "M" },
        { QUANTIDADE: 6 },
        { QUANTIDADE: 1 },
        { QUANTIDADE: 2, DIVIDEMULTIPLICA: "D" },
      ]),
    ).toEqual({ masterBoxQty: 24, innerBoxQty: 6, masterCbm: null });
    expect(m.boxQuantities([{ QUANTIDADE: 12 }])).toEqual({
      masterBoxQty: 12,
      innerBoxQty: null,
      masterCbm: null,
    });
    // WBU2191: o M3 do volume da master (CX 240) é o CBM da caixa.
    expect(
      m.boxQuantities([
        { CODVOL: "C1", QUANTIDADE: 196, DIVIDEMULTIPLICA: "M", M3: 0.1220625 },
        { CODVOL: "CX", QUANTIDADE: 240, DIVIDEMULTIPLICA: "M", M3: 0.1476375 },
      ]),
    ).toEqual({ masterBoxQty: 240, innerBoxQty: null, masterCbm: 0.1476375 });
    // C1 é resto de cadastro antigo: não conta nem quando é o maior.
    expect(
      m.boxQuantities([
        { CODVOL: "C1", QUANTIDADE: 500, M3: 0.3 },
        { CODVOL: "CX", QUANTIDADE: 240, M3: 0.1476375 },
      ]),
    ).toEqual({ masterBoxQty: 240, innerBoxQty: null, masterCbm: 0.1476375 });
    // M3 zerado ou absurdo: sem CBM.
    expect(m.boxQuantities([{ QUANTIDADE: 24, M3: 0 }]).masterCbm).toBeNull();
    expect(m.boxQuantities([{ QUANTIDADE: 24, M3: 50 }]).masterCbm).toBeNull();
    expect(m.convert("incoterm", "F", {})).toBe("FOB");
    expect(m.convert("incoterm", "C", {})).toBe("CIF");
    expect(m.convert("incoterm", "S", {})).toBeNull();
    // Campos de outras tabelas não entram no SQL nem na conferência de colunas.
    expect(m.sampleSql("partners", [1])).not.toContain("TSICID");
    expect(m.missingColumns("partners", ["CODPARC"])).not.toContain(
      "TSIPAI.DESCRICAO",
    );
  });
});

describe("caixa master direto do Sankhya", () => {
  it("lê peças por caixa e CBM pelos volumes, só leitura", async () => {
    const { sankhyaCartons } =
      await import("@/lib/integrations/sankhya-carton");
    const sqls = fakeSankhya({
      TGFVOA: {
        key: "CODPROD",
        rows: [
          { CODPROD: 2549, CODVOL: "C1", QUANTIDADE: 196, M3: 0.1220625 },
          { CODPROD: 2549, CODVOL: "CX", QUANTIDADE: 240, M3: 0.1476375 },
        ],
      },
    });
    sk.resetSankhyaTokenCache();
    const cartons = await sankhyaCartons(["2549", "23484", null]);
    expect(cartons.get("2549")).toEqual({ masterBoxQty: 240, cbm: 0.1476375 });
    // Produto sem volume no Sankhya: fica sem dado.
    expect(cartons.has("23484")).toBe(false);
    expect(sqls.some((s) => /TGFVOA/.test(s))).toBe(true);
    // Sem código: nem consulta.
    expect((await sankhyaCartons([null, "abc"])).size).toBe(0);
  });
});

describe("carga extra das caixas (TGFVOA)", () => {
  it("grava CBM e peças vazios e tira a caixa interna que veio do C1", async () => {
    const c = await import("@/lib/integrations/sankhya-cartons");
    const wbu = [
      { CODPROD: 2549, CODVOL: "C1", QUANTIDADE: 196, M3: 0.1220625 },
      { CODPROD: 2549, CODVOL: "CX", QUANTIDADE: 240, M3: 0.1476375 },
    ];
    // WBU2191 no portal: 240 por caixa, interna 196 (do C1), sem CBM.
    expect(
      c.cartonPatch({ masterBoxQty: 240, innerBoxQty: 196, cbm: null }, wbu),
    ).toEqual({ cbm: 0.1476375, innerBoxQty: null });
    // Já certo: nada muda.
    expect(
      c.cartonPatch({ masterBoxQty: 240, innerBoxQty: null, cbm: 0.15 }, wbu),
    ).toEqual({});
    // Outra quantidade por caixa no portal: o CBM do Sankhya não entra.
    expect(
      c.cartonPatch({ masterBoxQty: 100, innerBoxQty: null, cbm: null }, wbu),
    ).toEqual({});
    // Sem caixa no portal: peças e CBM da master.
    expect(
      c.cartonPatch({ masterBoxQty: null, innerBoxQty: null, cbm: null }, wbu),
    ).toEqual({ masterBoxQty: 240, cbm: 0.1476375 });
    // Interna que não é do C1 fica.
    expect(
      c.cartonPatch({ masterBoxQty: 240, innerBoxQty: 12, cbm: 0.15 }, wbu),
    ).toEqual({});
    expect(c.cartonProbeSql(10)).toContain("FROM TGFVOA WHERE CODPROD > 10");
    expect(c.cartonRangeSql(10, 20)).toContain(
      "CODPROD > 10 AND CODPROD <= 20",
    );
  });
});
