import { describe, expect, it } from "vitest";
import { dashQuery } from "@/components/dash/dash-query";
import {
  missingTitleColumns,
  titleColumns,
  titleCurrency,
  titleFromRow,
  titlesSql,
} from "@/lib/integrations/sankhya-titles";
import {
  ageOf,
  buildFinanceData,
  factsIn,
  financeTotals,
  inMetric,
  metricValue,
  periodRange,
  readFacts,
  titleFacts,
} from "@/lib/partner-finance";

/*
 * Títulos do financeiro com o fornecedor (docs/PARTNER_DASHBOARDS.md). O
 * exemplo é o do dono (30/12/2026): o pedido 1546236, do fornecedor 54134,
 * tem 3 títulos que somam R$ 1.489.639,79, ou US$ 254.639,28 a 5,85.
 */
const TODAY = "2026-12-30";
const row = (over: Record<string, unknown> = {}) => ({
  NUFIN: 900001,
  COD_FORNECEDOR: 54134,
  NOME_FORNECEDOR: "FORNECEDOR A",
  NUNOTA: 1546236,
  TRACK_ID: "T-1",
  DTVENC: "15012027 00:00:00",
  MOEDA: "DOLAR",
  COTACAO: 5.85,
  VALOR_TITULO_BRL: 100,
  VALOR_TITULO_MOEDA: 17.09,
  VALOR_BAIXADO_BRL: 0,
  VALOR_BAIXADO_MOEDA: 0,
  SALDO_ABERTO_BRL: 100,
  SALDO_ABERTO_MOEDA: 17.09,
  SALDO_COM_FORNECEDOR_BRL: 100,
  SITUACAO: "A vencer",
  DIAS_ATRASO: 0,
  PROVISAO: "N",
  ...over,
});
const part = (nufin: number, brl: number, usd: number) =>
  row({
    NUFIN: nufin,
    PROVISAO: "S",
    VALOR_TITULO_BRL: brl,
    VALOR_TITULO_MOEDA: usd,
    SALDO_ABERTO_BRL: brl,
    SALDO_ABERTO_MOEDA: usd,
    SALDO_COM_FORNECEDOR_BRL: brl,
  });

describe("linha da VW_AD_FINANCEIRO_FORNECEDOR_WELL", () => {
  it("lê o título, a moeda e a situação", () => {
    const t = titleFromRow(row())!;
    expect(t).toMatchObject({
      nufin: "900001",
      supplierCode: "54134",
      nunota: 1546236,
      trackId: "T-1",
      currency: "USD",
      fxRate: 5.85,
      status: "open",
      provisional: false,
      owed: false,
    });
    expect(titleFromRow(row({ SITUACAO: "Baixado" }))!.status).toBe("paid");
    expect(titleFromRow(row({ SITUACAO: "Vencido" }))!.status).toBe("overdue");
    expect(titleFromRow(row({ NUFIN: null }))).toBeNull();
    expect(titleCurrency("R$")).toBe("BRL");
    expect(titleCurrency("RMB")).toBe("CNY");
  });

  it("a coluna que a view não traz aparece como falta, sem derrubar a leitura", () => {
    const { SALDO_COM_FORNECEDOR_BRL: _, ...rest } = row();
    void _;
    expect(missingTitleColumns(Object.keys(rest))).toContain(
      "SALDO_COM_FORNECEDOR_BRL",
    );
    expect(titleFromRow(rest)).not.toBeNull();
  });

  it("a consulta só aceita número e lê em páginas pelo NUFIN", () => {
    const due = titleColumns(Object.keys(row())).dueDate;
    const sql = titlesSql({
      after: "10",
      since: "2024-10-30",
      dueColumn: due,
      supplierCode: "54134",
    });
    expect(sql).toMatch(/NUFIN > 10 AND COD_FORNECEDOR = 54134/);
    expect(sql).toMatch(/SALDO_ABERTO_BRL <> 0 OR DTVENC >= '20241030'/);
    expect(sql).toMatch(/ORDER BY NUFIN$/);
    expect(() =>
      titlesSql({ after: "1; DROP", since: "2024-10-30" }),
    ).toThrow();
  });
});

describe("conta do dashboard Financeiro", () => {
  const order = [
    part(1, 446891.94, 76391.78),
    part(2, 446891.94, 76391.78),
    part(3, 595855.91, 101855.72),
  ].map((r) => titleFromRow(r)!);
  const paid = titleFromRow(
    row({
      NUFIN: 4,
      NUNOTA: 1500000,
      SITUACAO: "Baixado",
      DTBAIXA: "10122026 00:00:00",
      VALOR_TITULO_BRL: 585,
      VALOR_BAIXADO_BRL: 585,
      VALOR_BAIXADO_MOEDA: 100,
      SALDO_ABERTO_BRL: 0,
      SALDO_ABERTO_MOEDA: 0,
      SALDO_COM_FORNECEDOR_BRL: 0,
    }),
  )!;
  const late = titleFromRow(
    row({
      NUFIN: 5,
      DTVENC: "20122026 00:00:00",
      VALOR_TITULO_BRL: 200,
      VALOR_BAIXADO_BRL: 50,
      SALDO_ABERTO_BRL: 150,
      SALDO_COM_FORNECEDOR_BRL: 150,
    }),
  )!;
  const owed = titleFromRow(
    row({
      NUFIN: 6,
      SALDO_ABERTO_BRL: 30,
      SALDO_COM_FORNECEDOR_BRL: -30,
    }),
  )!;
  const all = [...order, paid, late, owed];
  const { current } = periodRange("12m", TODAY);
  const read = (titles: typeof all, metric: Parameters<typeof inMetric>[1]) =>
    metricValue(readFacts(buildFinanceData(titles), TODAY), metric, current);

  it("o pedido 1546236 soma o que o dono conferiu, todo como previsto", () => {
    expect(read(order, "forecast")).toBeCloseTo(1489639.79, 2);
    expect(read(order, "due")).toBe(0);
    const usd = order.flatMap((t) => titleFacts(t, TODAY));
    expect(usd.reduce((n, f) => n + f.amount, 0)).toBeCloseTo(254639.28, 2);
  });

  it("vencido faz parte do a pagar; o que o fornecedor deve só entra na conta corrente", () => {
    expect(read(all, "due")).toBe(150);
    expect(read(all, "overdue")).toBe(150);
    // O pago sem data de baixa fica no vencimento.
    expect(read(all, "paid")).toBe(585 + 50);
    expect(read(all, "balance")).toBeCloseTo(1489639.79 + 150 - 30, 2);
    const totals = financeTotals(buildFinanceData(all), TODAY);
    expect(totals).toMatchObject({ openBrl: 150, overdueBrl: 150 });
    expect(totals.forecastBrl).toBeCloseTo(1489639.79, 2);
  });

  it("o resumo de todos guarda os maiores pelo nome e o total não muda", () => {
    const many = Array.from({ length: 5 }, (_, i) =>
      titleFromRow(
        row({
          NUFIN: 100 + i,
          COD_FORNECEDOR: 10 + i,
          VALOR_TITULO_BRL: (i + 1) * 10,
          SALDO_ABERTO_BRL: (i + 1) * 10,
          SALDO_COM_FORNECEDOR_BRL: (i + 1) * 10,
        }),
      )!,
    );
    const data = buildFinanceData(many, { top: 2 });
    const facts = readFacts(data, TODAY);
    expect(metricValue(facts, "due", current)).toBe(150);
    expect(new Set(facts.map((f) => f.supplier))).toEqual(
      new Set(["14", "13", ""]),
    );
  });

  it("faixas de prazo e períodos do mesmo tamanho", () => {
    expect(ageOf("2026-12-29", TODAY)).toBe("late1");
    expect(ageOf(TODAY, TODAY)).toBe("next30");
    expect(ageOf(null, TODAY)).toBe("noDate");
    expect(periodRange("month", TODAY)).toEqual({
      current: { from: "2026-12-01", to: TODAY },
      previous: { from: "2026-11-01", to: "2026-11-30" },
    });
    expect(periodRange("year", TODAY).previous.to).toBe("2025-12-30");
  });
});

describe("a tela em dólar ou em RMB (dono, 30/12/2026)", () => {
  it("divide os reais pela cotação do dia; o valor na moeda do título fica", () => {
    const facts = titleFacts(titleFromRow(row())!, TODAY);
    const inUsd = factsIn(facts, 5);
    const sum = (rows: typeof facts, k: "brl" | "balance") =>
      rows.reduce((n, f) => n + f[k], 0);
    expect(sum(inUsd, "brl")).toBeCloseTo(sum(facts, "brl") / 5);
    expect(sum(inUsd, "balance")).toBeCloseTo(sum(facts, "balance") / 5);
    expect(inUsd.map((f) => f.currency)).toEqual(facts.map((f) => f.currency));
  });

  it("a moeda vai no endereço; em reais, fica fora", () => {
    const state = { period: "12m", metric: "due", picks: {} };
    const defaults = { period: "12m", metric: "due" };
    expect(dashQuery({ ...state, currency: "USD" }, defaults, {})).toBe(
      "c=USD",
    );
    expect(dashQuery({ ...state, currency: "BRL" }, defaults, {})).toBe("");
  });
});
