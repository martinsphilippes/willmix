import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";
import { SUPPLIER_LOTS } from "@/lib/supplier-lots";

/*
 * Dados da ordem de serviço na tela da agência e o lote do fornecedor (dono,
 * 31/12/2026; docs/ARTWORK.md e docs/SANKHYA.md): do Sankhya, com a planilha
 * do dono confirmando o campo do lote.
 */
const erp = {
  on: true,
  sql: [] as string[],
  /** O campo do lote no parceiro (nulo: o cadastro não tem). */
  lotColumn: "AD_LOTEEMB" as string | null,
  own: null as string | null,
  /** Lotes diferentes da planilha. */
  wrong: 0,
};
const lotRows = (column: string | null) =>
  Object.entries(SUPPLIER_LOTS).map(([code, lot], i) => ({
    CODPARC: Number(code),
    NOMEPARC: `Fornecedor ${code}`,
    AD_LOTEANTIGO: "X1",
    ...(column ? { [column]: i < erp.wrong ? "OUTRO" : ` ${lot} ` } : {}),
  }));

vi.mock("@/lib/integrations/sankhya-settings", async (original) => ({
  ...(await original<typeof import("@/lib/integrations/sankhya-settings")>()),
  getSankhyaConfigStatus: async () => ({
    config: erp.on ? { baseUrl: "https://erp.test" } : null,
  }),
}));
vi.mock("@/lib/integrations/sankhya-client", async (original) => ({
  ...(await original<typeof import("@/lib/integrations/sankhya-client")>()),
  executeQuery: async (sql: string) => {
    erp.sql.push(sql);
    const rows = (r: Record<string, unknown>[]) => ({ columns: [], rows: r });
    if (sql.startsWith("SELECT * FROM TGFPAR"))
      return rows(lotRows(erp.lotColumn));
    if (sql.includes("SELECT DISTINCT C.NOMETAB"))
      return rows(erp.own ? [{ NOMETAB: erp.own }] : []);
    if (erp.own && sql.startsWith(`SELECT * FROM ${erp.own}`))
      return rows(lotRows("LOTE"));
    if (sql.includes(" AS LOTE FROM "))
      return rows([
        { CODPARC: 62387, LOTE: "NG25HM" },
        { CODPARC: 777, LOTE: "zz01" },
      ]);
    if (sql.startsWith("SELECT AD_CERTIFICADONUMERO"))
      return rows([
        {
          AD_CERTIFICADONUMERO: "CE-123",
          AD_CERTIFICADODTVALIDADE: "31122027 00:00:00",
        },
      ]);
    if (sql.includes("FROM TGFPRO WHERE CODPROD"))
      return rows([
        {
          DESCRPROD: "LUMINARIA DE BAMBU",
          CARACTERISTICAS: "Luz quente",
          AD_LUZ: "S",
          AD_SOM: "N",
          AD_QTDEPECASEMB: 3,
          ALTURA: 0.62,
          LARGURA: 0.27,
          ESPESSURA: 0.37,
          AD_SITUACAOEMB: "C",
          AD_CODTIPOEMB: 7,
          CODPARCFORN: 62387,
        },
      ]);
    return rows([]);
  },
}));
withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { productServiceOrder } = await import("@/lib/services/service-order");
const lots = await import("@/lib/services/supplier-lot");
type User = import("@/lib/db").User;
type Product = import("@/lib/db").Product;

let agency: User;
let admin: User;
let product: Product;
beforeEach(async () => {
  Object.assign(erp, {
    on: true,
    sql: [],
    lotColumn: "AD_LOTEEMB",
    own: null,
    wrong: 0,
  });
  const { users } = await seedDemo();
  agency = users.find((u) => u.role === "agency")!;
  admin = users.find((u) => u.role === "admin")!;
  product = (await getStore().update("products", "prod-jarra", {
    sankhyaCode: "25196",
    sankhyaRefs: { CODPARCFORN: 62387 },
  }))!;
});

describe("dados da ordem de serviço", () => {
  it("vêm do Sankhya, com o certificado e o lote, e ficam na cópia", async () => {
    const order = await productServiceOrder(agency, product, {
      agencyId: agency.partyId,
    });
    expect(order.values).toMatchObject({
      descrPt: "LUMINARIA DE BAMBU",
      descrSale: "Luz quente",
      light: "S",
      sound: "N",
      piecesPerPackage: "3",
      packHeight: "0,62",
      certNumber: "CE-123",
      certValidUntil: "2027-12-31",
    });
    expect(order.lot).toBe("NG25HM");
    expect(order.importedBy).toContain("09.517.464/0003-06");
    // O fornecedor não vai: nem o nome nem o código.
    expect(JSON.stringify(order)).not.toContain("62387");

    const before = erp.sql.length;
    const again = await productServiceOrder(agency, product, {});
    expect(erp.sql).toHaveLength(before);
    expect(again.values).toEqual(order.values);
  });

  it("sem o Sankhya, mostra o do portal e o lote da planilha", async () => {
    erp.on = false;
    product = (await getStore().update("products", product.id, {
      sankhyaCode: "25197",
    }))!;
    const order = await productServiceOrder(agency, product, {});
    expect(order.values.descrPt).toBe(product.name);
    expect(order.lot).toBe("NG25HM");
  });

  it("o valor do serviço sai da tabela da agência, só para ela e a Wellmix", async () => {
    await getStore().create("agency_rates", {
      agencyId: agency.partyId!,
      packageStatus: "C",
      packageType: "7",
      price: 668.75,
      currency: "BRL",
      slaServices: null,
      slaMinutes: null,
      updatedByUserId: null,
    });
    const work = { agencyId: agency.partyId };
    const price = { amount: 668.75, currency: "BRL" };
    expect((await productServiceOrder(agency, product, work)).price).toEqual(
      price,
    );
    expect((await productServiceOrder(admin, product, work)).price).toEqual(
      price,
    );
    const other = { ...agency, id: "outra", partyId: "outra-agencia" };
    expect((await productServiceOrder(other, product, work)).price).toBeNull();
  });
});

describe("lote do fornecedor", () => {
  it("fica com o campo que bate com a planilha e lê todos", async () => {
    const found = await lots.refreshSupplierLots();
    expect(found).toMatchObject({
      field: "TGFPAR.AD_LOTEEMB",
      matched: 48,
      total: 48,
    });
    expect(await lots.supplierLot([null, "777"])).toBe("ZZ01");
  });

  it("acha numa tabela própria do Sankhya quando o parceiro não tem", async () => {
    erp.lotColumn = null;
    erp.own = "AD_LOTEFORN";
    expect((await lots.refreshSupplierLots()).field).toBe("AD_LOTEFORN.LOTE");
  });

  it("não aceita um campo que não bate; vale a planilha", async () => {
    erp.wrong = 30;
    expect((await lots.refreshSupplierLots()).field).toBeNull();
    expect(await lots.supplierLot(["101"])).toBe("BS01IS");
    expect(await lots.supplierLot(["999999"])).toBeNull();
  });
});
