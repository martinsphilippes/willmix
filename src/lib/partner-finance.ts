import type { SupplierTitle } from "@/lib/db/schema";

/*
 * Conta do dashboard "Financeiro com a Wellmix" (docs/PARTNER_DASHBOARDS.md):
 * regras puras, usadas pela carga, pela tela (no navegador) e pelos testes.
 *
 * Cada título vira uma ou duas fatias: o que já foi pago, no dia do
 * pagamento, e o que falta, no dia do vencimento. A soma das fatias é o
 * valor do título, e todo número da tela sai da mesma lista de fatias, então
 * os quadros batem entre si.
 */

/** Situação da fatia. "due" vira "overdue" pelo dia de quem lê. */
export const FLOWS = ["paid", "overdue", "due", "forecast"] as const;
export type Flow = (typeof FLOWS)[number];

/**
 * Fatia guardada: [dia, situação, moeda, fornecedor, pedido, reais, moeda do
 * título, saldo com o fornecedor em reais]. O saldo de cada título fica numa
 * fatia só (a que falta pagar), para a conta corrente seguir os filtros.
 */
export type FinanceCell = [
  day: string | null,
  flow: "paid" | "due" | "forecast" | "owed",
  currency: string,
  supplier: number,
  order: number,
  brl: number,
  amount: number,
  balance: number,
];

export interface FinanceData {
  cells: FinanceCell[];
  /** Fornecedores citados nas fatias (o de índice 0 é o próprio, sozinho). */
  suppliers: Array<{ code: string; name: string | null }>;
  /** NUNOTAs citadas nas fatias (só no resumo de um fornecedor). */
  orders: number[];
  /** Soma do SALDO_COM_FORNECEDOR_BRL: positivo, a Wellmix deve a ele. */
  balanceBrl: number;
  titles: number;
}

type TitleLike = Pick<
  SupplierTitle,
  | "supplierCode"
  | "supplierName"
  | "nunota"
  | "dueDate"
  | "paidAt"
  | "issuedAt"
  | "currency"
  | "amountBrl"
  | "amountCurrency"
  | "paidBrl"
  | "paidCurrency"
  | "openBrl"
  | "openCurrency"
  | "balanceBrl"
  | "status"
  | "provisional"
  | "owed"
>;

const round = (n: number) => Math.round(n * 100) / 100;

/** As fatias de um título: a paga e a que falta. */
export function sliceTitle(t: TitleLike): Array<{
  day: string | null;
  flow: FinanceCell[1];
  brl: number;
  amount: number;
  balance: number;
}> {
  const out: ReturnType<typeof sliceTitle> = [];
  const open = t.openBrl ?? (t.status === "paid" ? 0 : (t.amountBrl ?? 0));
  const paid = t.paidBrl ?? (t.status === "paid" ? (t.amountBrl ?? 0) : 0);
  const abs = Math.abs;
  // O pago do que o fornecedor deve é dele para a Wellmix: fora do "pago".
  if (paid && !t.owed)
    out.push({
      day: t.paidAt ?? t.dueDate,
      flow: "paid",
      brl: abs(paid),
      amount: abs(t.paidCurrency ?? (t.currency === "BRL" ? paid : 0)),
      balance: 0,
    });
  const balance = t.balanceBrl ?? 0;
  if (open || balance)
    out.push({
      day: t.dueDate,
      flow: t.owed ? "owed" : t.provisional ? "forecast" : "due",
      brl: abs(open),
      amount: abs(t.openCurrency ?? (t.currency === "BRL" ? open : 0)),
      balance,
    });
  return out;
}

/**
 * Monta o resumo: soma as fatias iguais. Com `top`, os maiores fornecedores
 * ficam pelo nome e o resto vira "Outros" (código vazio); sem ele, o resumo
 * é de um fornecedor só e guarda também o pedido (NUNOTA).
 */
export function buildFinanceData(
  titles: readonly TitleLike[],
  options: { top?: number } = {},
): FinanceData {
  const suppliers: FinanceData["suppliers"] = [];
  const supplierIndex = new Map<string, number>();
  const orders: number[] = [];
  const orderIndex = new Map<number, number>();
  if (options.top) {
    const volume = new Map<string, { name: string | null; total: number }>();
    for (const t of titles) {
      const v = volume.get(t.supplierCode) ?? { name: null, total: 0 };
      v.name ??= t.supplierName;
      v.total += Math.abs(t.amountBrl ?? 0);
      volume.set(t.supplierCode, v);
    }
    [...volume.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, options.top)
      .forEach(([code, v]) => {
        supplierIndex.set(code, suppliers.length);
        suppliers.push({ code, name: v.name });
      });
  }
  const cells = new Map<string, FinanceCell>();
  let balance = 0;
  for (const t of titles) {
    balance += t.balanceBrl ?? 0;
    let s = supplierIndex.get(t.supplierCode);
    if (s === undefined) {
      const code = options.top ? "" : t.supplierCode;
      s = supplierIndex.get(code) ?? suppliers.length;
      if (s === suppliers.length)
        suppliers.push({ code, name: options.top ? null : t.supplierName });
      supplierIndex.set(code, s);
    }
    let o = -1;
    if (!options.top && t.nunota) {
      o = orderIndex.get(t.nunota) ?? orders.length;
      if (o === orders.length) {
        orders.push(t.nunota);
        orderIndex.set(t.nunota, o);
      }
    }
    const currency = t.currency ?? "BRL";
    for (const x of sliceTitle(t)) {
      const key = `${x.day}|${x.flow}|${currency}|${s}|${o}`;
      const cell = cells.get(key);
      if (cell) {
        cell[5] = round(cell[5] + x.brl);
        cell[6] = round(cell[6] + x.amount);
        cell[7] = round(cell[7] + x.balance);
      } else
        cells.set(key, [
          x.day,
          x.flow,
          currency,
          s,
          o,
          round(x.brl),
          round(x.amount),
          round(x.balance),
        ]);
    }
  }
  return {
    cells: [...cells.values()],
    suppliers,
    orders,
    balanceBrl: round(balance),
    titles: titles.length,
  };
}

/* ---- Leitura (na tela) ------------------------------------------------- */

/** Faixas de prazo do que falta pagar, do mais atrasado ao mais distante. */
export const AGES = [
  "late90",
  "late60",
  "late30",
  "late1",
  "next30",
  "next60",
  "next90",
  "later",
  "noDate",
] as const;
export type Age = (typeof AGES)[number];

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/** Dias de `from` até `to` (AAAA-MM-DD). */
export const daysBetween = (from: string, to: string) =>
  Math.round(dayNumber(to) - dayNumber(from));

export const addDaysTo = (day: string, days: number) =>
  new Date((dayNumber(day) + days) * 86_400_000).toISOString().slice(0, 10);

/** O mesmo dia, N meses antes ou depois (no fim do mês, o último dia dele). */
export function addMonthsTo(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y!, m! - 1 + months, 1));
  const last = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(d!, last));
  return first.toISOString().slice(0, 10);
}

export function ageOf(day: string | null, today: string): Age {
  if (!day) return "noDate";
  const d = daysBetween(today, day);
  if (d < -90) return "late90";
  if (d < -60) return "late60";
  if (d < -30) return "late30";
  if (d < 0) return "late1";
  if (d <= 30) return "next30";
  if (d <= 60) return "next60";
  if (d <= 90) return "next90";
  return "later";
}

/** Períodos do "pago" (sempre até hoje). */
export const PERIODS = ["month", "3m", "6m", "12m", "year"] as const;
export type Period = (typeof PERIODS)[number];
export const isPeriod = (v: unknown): v is Period =>
  typeof v === "string" && (PERIODS as readonly string[]).includes(v);

export interface Range {
  from: string;
  to: string;
}

/** O período e o anterior, do mesmo tamanho, para comparar. */
export function periodRange(
  period: Period,
  today: string,
): { current: Range; previous: Range } {
  if (period === "month") {
    const from = `${today.slice(0, 7)}-01`;
    return {
      current: { from, to: today },
      previous: { from: addMonthsTo(from, -1), to: addMonthsTo(today, -1) },
    };
  }
  if (period === "year") {
    const from = `${today.slice(0, 4)}-01-01`;
    return {
      current: { from, to: today },
      previous: { from: addMonthsTo(from, -12), to: addMonthsTo(today, -12) },
    };
  }
  const months = period === "3m" ? 3 : period === "6m" ? 6 : 12;
  const from = addDaysTo(addMonthsTo(today, -months), 1);
  return {
    current: { from, to: today },
    previous: {
      from: addMonthsTo(from, -months),
      to: addDaysTo(from, -1),
    },
  };
}

export const inRange = (day: string | null, r: Range) =>
  !!day && day >= r.from && day <= r.to;

/** Uma fatia lida: com a situação e a faixa do dia de hoje. */
export interface FinanceFact {
  day: string | null;
  flow: Flow | "owed";
  currency: string;
  /** Código do fornecedor; vazio: "Outros". */
  supplier: string;
  /** NUNOTA; vazio: título sem pedido. */
  order: string;
  brl: number;
  amount: number;
  balance: number;
  age: Age | null;
}

const flowOn = (
  flow: FinanceCell[1],
  day: string | null,
  today: string,
): FinanceFact["flow"] =>
  flow === "due" && day && day < today ? "overdue" : flow;

export function readFacts(data: FinanceData, today: string): FinanceFact[] {
  return data.cells.map(
    ([day, flow, currency, supplier, order, brl, amount, balance]) => ({
      day,
      flow: flowOn(flow, day, today),
      currency,
      supplier: data.suppliers[supplier]?.code ?? "",
      order: order < 0 ? "" : String(data.orders[order]),
      brl,
      amount,
      balance,
      age: flow === "paid" ? null : ageOf(day, today),
    }),
  );
}

/*
 * Moeda da tela (dono, 30/12/2026): os valores vêm em reais e a chave mostra
 * tudo em dólar ou RMB pela cotação do dia. É leitura: nada muda no título.
 */
export const VIEW_CURRENCIES = ["BRL", "USD", "CNY"] as const;
export type ViewCurrency = (typeof VIEW_CURRENCIES)[number];
export const isViewCurrency = (v: unknown): v is ViewCurrency =>
  typeof v === "string" && (VIEW_CURRENCIES as readonly string[]).includes(v);

/** As fatias com os reais divididos pela cotação (o valor na moeda fica). */
export const factsIn = (
  facts: readonly FinanceFact[],
  rate: number,
): FinanceFact[] =>
  facts.map((f) => ({ ...f, brl: f.brl / rate, balance: f.balance / rate }));

/** As fatias de um título, lidas (a tabela e a planilha usam o mesmo filtro). */
export const titleFacts = (t: TitleLike, today: string): FinanceFact[] =>
  sliceTitle(t).map((x) => ({
    ...x,
    flow: flowOn(x.flow, x.day, today),
    currency: t.currency ?? "BRL",
    supplier: t.supplierCode,
    order: t.nunota ? String(t.nunota) : "",
    age: x.flow === "paid" ? null : ageOf(x.day, today),
  }));

/** O que se lê: a conta corrente e as posições de hoje, e o pago no período. */
export const FINANCE_METRICS = [
  "balance",
  "due",
  "overdue",
  "forecast",
  "paid",
] as const;
export type FinanceMetric = (typeof FINANCE_METRICS)[number];
export const isFinanceMetric = (v: unknown): v is FinanceMetric =>
  typeof v === "string" && (FINANCE_METRICS as readonly string[]).includes(v);

/** A fatia entra na métrica? O vencido faz parte do que há a pagar. */
export function inMetric(
  f: FinanceFact,
  metric: FinanceMetric,
  range: Range,
): boolean {
  if (metric === "balance") return f.balance !== 0;
  if (metric === "due") return f.flow === "due" || f.flow === "overdue";
  if (metric === "paid") return f.flow === "paid" && inRange(f.day, range);
  return f.flow === metric;
}

export const metricValue = (
  facts: readonly FinanceFact[],
  metric: FinanceMetric,
  range: Range,
  field: "brl" | "amount" = "brl",
) =>
  round(
    facts.reduce(
      (n, f) =>
        inMetric(f, metric, range)
          ? n + (metric === "balance" ? f.balance : f[field])
          : n,
      0,
    ),
  );

/** Meses da linha do tempo: do começo do período (3 meses, no mínimo) a 6 à frente. */
export function timelineMonths(range: Range, today: string): string[] {
  const back = addMonthsTo(`${today.slice(0, 7)}-01`, -3).slice(0, 7);
  const first = range.from.slice(0, 7) < back ? range.from.slice(0, 7) : back;
  const out: string[] = [];
  for (let i = 0; i < 40; i++) {
    const m = addMonthsTo(`${first}-01`, i).slice(0, 7);
    out.push(m);
    if (m >= addMonthsTo(`${today.slice(0, 7)}-01`, 6).slice(0, 7)) break;
  }
  return out;
}

/** A coluna da fatia: o mês, "before", "after" ou "none" (sem data). */
export function monthOf(day: string | null, months: readonly string[]) {
  if (!day) return "none";
  const m = day.slice(0, 7);
  if (m < months[0]!) return "before";
  return m > months.at(-1)! ? "after" : m;
}

/** Dimensões que a tela filtra (nome curto, o mesmo do endereço). */
export const FINANCE_DIMS = ["mon", "age", "cur", "sup", "ord"] as const;
export type FinanceDim = (typeof FINANCE_DIMS)[number];
export type Picks = Record<string, string[]>;

export function dimOf(
  f: FinanceFact,
  dim: FinanceDim,
  months: readonly string[],
): string {
  if (dim === "mon") return monthOf(f.day, months);
  if (dim === "age") return f.age ?? "";
  if (dim === "cur") return f.currency;
  return dim === "sup" ? f.supplier : f.order;
}

/** A fatia passa nos filtros? `except`: o quadro da própria dimensão. */
export const passes = (
  f: FinanceFact,
  picks: Picks,
  months: readonly string[],
  except?: FinanceDim,
) =>
  FINANCE_DIMS.every(
    (d) =>
      d === except ||
      !picks[d]?.length ||
      picks[d].includes(dimOf(f, d, months)),
  );

/** Totais que a carga grava no resumo (lista de fornecedores da Wellmix). */
export function financeTotals(data: FinanceData, today: string) {
  const out = { open: 0, overdue: 0, forecast: 0, paidYear: 0 };
  const year = periodRange("year", today).current;
  for (const f of readFacts(data, today)) {
    // O vencido faz parte do que há a pagar, como na tela.
    if (f.flow === "overdue" || f.flow === "due") out.open += f.brl;
    if (f.flow === "overdue") out.overdue += f.brl;
    else if (f.flow === "forecast") out.forecast += f.brl;
    else if (f.flow === "paid" && inRange(f.day, year)) out.paidYear += f.brl;
  }
  return {
    openBrl: round(out.open),
    overdueBrl: round(out.overdue),
    forecastBrl: round(out.forecast),
    paidYearBrl: round(out.paidYear),
  };
}
