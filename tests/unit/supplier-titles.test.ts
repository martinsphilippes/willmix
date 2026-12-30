import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Carga dos títulos do fornecedor, resumos, títulos do pedido e tabela de
 * preços (docs/PARTNER_DASHBOARDS.md).
 */
withTempStore();

const answer = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  fail: null as Error | null,
  queries: [] as string[],
}));
vi.mock("@/lib/integrations/sankhya-client", async (original) => ({
  ...(await original<object>()),
  executeQuery: async (sql: string) => {
    answer.queries.push(sql);
    if (answer.fail) throw answer.fail;
    const after = Number(/NUFIN > (\d+)/.exec(sql)?.[1] ?? -1);
    const code = /COD_FORNECEDOR = (\d+)/.exec(sql)?.[1];
    const top = Number(/TOP (\d+)/.exec(sql)![1]);
    const rows = answer.rows
      .filter(
        (r) =>
          Number(r.NUFIN) > after &&
          (!code || String(r.COD_FORNECEDOR) === code),
      )
      .slice(0, top);
    return { columns: Object.keys(answer.rows[0] ?? {}), rows };
  },
}));

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/supplier-titles");
const prices = await import("@/lib/services/partner-service-prices");
type User = import("@/lib/db").User;

const title = (nufin: number, code: number, over = {}) => ({
  NUFIN: nufin,
  COD_FORNECEDOR: code,
  NUNOTA: 1546236,
  TRACK_ID: null,
  DTVENC: "15012027 00:00:00",
  DTBAIXA: null,
  MOEDA: "USD",
  VALOR_TITULO_BRL: 100,
  VALOR_BAIXADO_BRL: 0,
  SALDO_ABERTO_BRL: 100,
  SALDO_COM_FORNECEDOR_BRL: 100,
  SITUACAO: "A vencer",
  PROVISAO: "N",
  ...over,
});

let admin: User;
let operator: User;
let supplier: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.role === "admin")!;
  operator = users.find((u) => u.role === "operator")!;
  supplier = users.find((u) => u.role === "supplier")!;
  await getStore().update("parties", supplier.partyId!, {
    sankhyaCode: "54134",
  });
});

describe("carga dos títulos", () => {
  it("lê em páginas, continua do cursor e monta um resumo por fornecedor e o geral", async () => {
    answer.rows = Array.from({ length: 1500 }, (_, i) =>
      title(i + 1, i < 1400 ? 54134 : 777),
    );
    // Sem tempo: para depois da primeira página, com o cursor guardado.
    const first = await svc.runTitlesLoad(-1);
    expect(first).toEqual({ state: "running", rows: 1000 });
    expect(await svc.readFinanceSummary(svc.ALL_SUPPLIERS)).toBeNull();
    expect(await svc.runTitlesLoad(60_000)).toEqual({
      state: "done",
      rows: 1500,
    });
    expect((await svc.readFinanceSummary("54134"))!.balanceBrl).toBe(140_000);
    expect((await svc.readFinanceSummary(svc.ALL_SUPPLIERS))!.balanceBrl).toBe(
      150_000,
    );
    // No mesmo dia não relê.
    expect((await svc.runTitlesLoad(60_000)).state).toBe("fresh");
  });

  it("título que saiu do Sankhya sai da cópia; leitura pela metade não apaga", async () => {
    answer.rows = answer.rows.slice(0, 1400);
    await svc.runTitlesLoad(60_000, { force: true });
    expect(await svc.readFinanceSummary("777")).toBeNull();
    answer.rows = answer.rows.slice(0, 100);
    await svc.runTitlesLoad(60_000, { force: true });
    expect(await svc.supplierTitles("54134")).toHaveLength(1400);
  });

  it("falha guarda o erro e mantém o que havia", async () => {
    answer.fail = new Error("fora do ar");
    const run = await svc.runTitlesLoad(60_000, { force: true });
    answer.fail = null;
    expect(run.state).toBe("error");
    expect((await svc.readTitleLoad())!.error).toBe("fora do ar");
    expect((await svc.readFinanceSummary("54134"))!.titles).toBe(1400);
  });

  it("atualizar agora lê só o fornecedor", async () => {
    answer.rows = [title(1, 54134, { VALOR_TITULO_BRL: 7 }), title(2, 888)];
    const run = await svc.refreshSupplierTitles(admin, "54134");
    expect(run).toEqual({ state: "done", rows: 1 });
    expect(await svc.supplierTitles("54134")).toHaveLength(1);
    expect(answer.queries.at(-1)).toContain("COD_FORNECEDOR = 54134");
  });

  it("o pedido acha os títulos pela NUNOTA ou pelo TRACK_ID, só os do fornecedor dele", async () => {
    answer.rows = [
      title(1, 54134),
      title(2, 54134, { NUNOTA: 9, TRACK_ID: "TK" }),
      title(3, 54134, { NUNOTA: 8 }),
    ];
    await svc.refreshSupplierTitles(admin, "54134");
    answer.rows = [title(4, 888)];
    await svc.refreshSupplierTitles(admin, "888");
    const order = {
      supplierId: supplier.partyId!,
      sankhyaCode: "1546236",
      sankhyaTrackId: "TK",
      sankhyaChain: null,
    } as never;
    expect((await svc.orderTitles(order)).map((t) => t.nufin).sort()).toEqual([
      "1",
      "2",
    ]);
    expect(
      await svc.orderTitles({ supplierId: supplier.partyId! } as never),
    ).toEqual([]);
  });
});

describe("tabela de preços dos serviços", () => {
  const input = {
    role: "agency",
    partyId: null,
    step: "order/art",
    familyCode: null,
    lineId: null,
    supplierId: null,
    unit: "order",
    price: 350,
    currency: "BRL",
    validFrom: null,
    validTo: null,
    note: null,
  };

  it("grava, recusa a repetida e sai da tabela sem apagar", async () => {
    const saved = await prices.saveServicePrice(admin, null, input);
    await expect(
      prices.saveServicePrice(admin, null, { ...input, price: 1 }),
    ).rejects.toThrow("service_price_taken");
    await prices.saveServicePrice(admin, saved.id, { ...input, price: 400 });
    await prices.retireServicePrice(admin, saved.id);
    const row = (await prices.listServicePrices()).find(
      (r) => r.id === saved.id,
    )!;
    expect(row).toMatchObject({ price: 400, active: false });
  });

  it("só quem abre o financeiro mexe; validade ao contrário não passa", async () => {
    for (const who of [operator, supplier])
      await expect(prices.saveServicePrice(who, null, input)).rejects.toThrow();
    await expect(
      prices.saveServicePrice(admin, null, {
        ...input,
        validFrom: "2027-02-01",
        validTo: "2027-01-01",
      }),
    ).rejects.toThrow();
  });
});
