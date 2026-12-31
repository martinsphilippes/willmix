"use client";

import { useMemo } from "react";
import {
  BarList,
  ChartCard,
  Columns,
  FilterChip,
  KpiTile,
  PeriodPresets,
  Phase,
  type BarItem,
  type Delta,
} from "@/components/dash/parts";
import {
  SERIES,
  monthLabel,
  shortMoney,
  txOf,
  type Texts,
} from "@/components/dash/tokens";
import type { DashState } from "@/components/dash/dash-query";
import { useDashState } from "@/components/dash/use-dash-state";
import { formatMoney } from "@/components/ui";
import {
  AGES,
  FINANCE_DIMS,
  FINANCE_METRICS,
  PERIODS,
  addMonthsTo,
  dimOf,
  factsIn,
  inMetric,
  metricValue,
  passes,
  periodRange,
  readFacts,
  timelineMonths,
  type FinanceData,
  type FinanceDim,
  type FinanceFact,
  type FinanceMetric,
  type ViewCurrency,
  type Period,
} from "@/lib/partner-finance";

const DEFAULTS = { period: "12m", metric: "due" };

/**
 * Financeiro com a Wellmix (docs/PARTNER_DASHBOARDS.md): os números de cima,
 * a linha do tempo e os quadros por dimensão saem das mesmas fatias, e cada
 * clique filtra todos. A tabela de títulos, embaixo, vem do servidor com os
 * mesmos filtros (o endereço).
 */
export function FinanceDashboard({
  data,
  today,
  locale,
  texts,
  initial,
  keep,
  single,
  fx,
}: {
  data: FinanceData;
  /** O dia de hoje em Brasília (AAAA-MM-DD). */
  today: string;
  locale: string;
  texts: Texts;
  initial: DashState;
  keep: Record<string, string>;
  /** Um fornecedor só (abre o pedido); senão, todos (abre o fornecedor). */
  single: boolean;
  /** As moedas da chave: R$ por unidade de cada uma e o aviso da cotação. */
  fx: Array<{ currency: ViewCurrency; rate: number; note: string | null }>;
}) {
  const tx = txOf(texts);
  const dash = useDashState(initial, DEFAULTS, keep);
  const { picks } = dash.state;
  const metric = dash.state.metric as FinanceMetric;
  const period = dash.state.period as Period;
  // Sem a cotação da moeda pedida no endereço, a tela fica em reais.
  const view = fx.find((x) => x.currency === dash.state.currency) ?? fx[0]!;
  const facts = useMemo(
    () => factsIn(readFacts(data, today), view.rate),
    [data, today, view.rate],
  );
  const { current, previous } = periodRange(period, today);
  const months = timelineMonths(current, today);
  const money = (n: number) => formatMoney(n, view.currency, locale);
  const short = (n: number) => shortMoney(n, view.currency, locale);
  const names = new Map(data.suppliers.map((s) => [s.code, s.name ?? s.code]));

  const labelOf = (dim: FinanceDim, key: string): string => {
    if (dim === "age") return tx(`age.${key}`);
    if (dim === "cur") return key;
    if (dim === "sup") return key ? (names.get(key) ?? key) : tx("others");
    if (dim === "ord") return key || tx("noOrder");
    return /^\d/.test(key) ? monthLabel(key, locale) : tx(`month.${key}`);
  };

  const filtered = facts.filter((f) => passes(f, picks, months));
  // Uma moeda só filtrada: o número também na moeda do título.
  const onlyCurrency =
    picks.cur?.length === 1 && picks.cur[0] !== "BRL" ? picks.cur[0]! : null;
  const inCurrency = (m: FinanceMetric) =>
    onlyCurrency && m !== "balance"
      ? formatMoney(
          metricValue(filtered, m, current, "amount"),
          onlyCurrency,
          locale,
        )
      : null;

  const paidBefore = metricValue(filtered, "paid", previous);
  const paidNow = metricValue(filtered, "paid", current);
  // Com um mês escolhido, o período anterior não tem com o que comparar.
  const delta: Delta | null =
    picks.mon?.length || (!paidBefore && !paidNow)
      ? null
      : paidBefore
        ? {
            direction:
              paidNow > paidBefore
                ? "up"
                : paidNow < paidBefore
                  ? "down"
                  : "flat",
            good: null,
            text: tx("delta.percent", {
              n: new Intl.NumberFormat(locale, {
                style: "percent",
                maximumFractionDigits: 0,
                signDisplay: "exceptZero",
              }).format((paidNow - paidBefore) / paidBefore),
            }),
          }
        : { direction: "up", good: null, text: tx("delta.new") };

  const balance = metricValue(filtered, "balance", current);
  const hintOf = (m: FinanceMetric) =>
    m === "balance"
      ? balance > 0
        ? tx("finance.balance.owes")
        : balance < 0
          ? tx("finance.balance.credit")
          : tx("finance.balance.even")
      : (inCurrency(m) ?? tx(`finance.${m}.hint`));

  const bars = (dim: FinanceDim): BarItem[] => {
    const now = new Map<string, number>();
    const before = new Map<string, number>();
    for (const f of facts) {
      if (!passes(f, picks, months, dim)) continue;
      const key = dimOf(f, dim, months);
      const add = (map: Map<string, number>, n: number) =>
        map.set(key, (map.get(key) ?? 0) + n);
      if (inMetric(f, metric, current))
        add(now, metric === "balance" ? f.balance : f.brl);
      if (metric === "paid" && inMetric(f, "paid", previous))
        add(before, f.brl);
    }
    const items = [...new Set([...now.keys(), ...before.keys()])].map(
      (key): BarItem => ({
        key,
        label: labelOf(dim, key),
        value: now.get(key) ?? 0,
        previous: metric === "paid" ? (before.get(key) ?? 0) : null,
        display: short(now.get(key) ?? 0),
        detail: money(now.get(key) ?? 0),
      }),
    );
    // As faixas de prazo têm ordem própria; o resto, do maior ao menor.
    return dim === "age"
      ? items.sort(
          (a, b) => AGES.indexOf(a.key as never) - AGES.indexOf(b.key as never),
        )
      : items.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  };

  const timeline = facts.filter((f) => passes(f, picks, months, "mon"));
  const sumBy = (key: string, test: (f: FinanceFact) => boolean) =>
    timeline.reduce(
      (n, f) => (dimOf(f, "mon", months) === key && test(f) ? n + f.brl : n),
      0,
    );
  const months12 =
    period === "month" ? 1 : period === "3m" ? 3 : period === "6m" ? 6 : 12;
  const column = (key: string) => ({
    key,
    label: labelOf("mon", key),
    values: [
      // O pago é o do período; antes dele fica fora, como no número de cima.
      sumBy(key, (f) => inMetric(f, "paid", current)),
      sumBy(key, (f) => f.flow === "overdue"),
      sumBy(key, (f) => f.flow === "due"),
      sumBy(key, (f) => f.flow === "forecast"),
    ],
    previous:
      /^\d/.test(key) &&
      key >= current.from.slice(0, 7) &&
      key <= today.slice(0, 7)
        ? timeline.reduce(
            (n, f) =>
              f.day?.slice(0, 7) ===
                addMonthsTo(`${key}-01`, -months12).slice(0, 7) &&
              inMetric(f, "paid", previous)
                ? n + f.brl
                : n,
            0,
          )
        : null,
  });
  const edge = (key: "before" | "after") => {
    const c = column(key);
    return c.values.some(Boolean) ? [c] : [];
  };
  const undated = sumBy("none", (f) => f.flow !== "paid" && f.flow !== "owed");

  const chips = FINANCE_DIMS.flatMap((d) =>
    (picks[d] ?? []).map((key) => ({ d, key })),
  );
  const barLabels = {
    all: tx("showAll"),
    less: tx("showLess"),
    empty: tx("noData"),
  };
  const reading = tx(`finance.${metric}`);
  const dims: FinanceDim[] = [
    ...(metric === "paid" ? [] : (["age"] as const)),
    "cur",
    single ? "ord" : "sup",
  ];

  return (
    <div className="space-y-8" data-partner-finance="">
      <div className="flex flex-wrap items-center gap-2" data-dash-filters="">
        <PeriodPresets
          label={tx("period")}
          value={period}
          onChange={dash.setPeriod}
          options={PERIODS.map((p) => ({ value: p, label: tx(`period.${p}`) }))}
        />
        <span className="text-xs text-zinc-500">
          {tx("finance.periodHint")}
        </span>
        {fx.length > 1 ? (
          <PeriodPresets
            marker="currency"
            label={tx("finance.currency")}
            value={view.currency}
            onChange={dash.setCurrency}
            options={fx.map((x) => ({
              value: x.currency,
              label: tx(`finance.currency.${x.currency}`),
            }))}
          />
        ) : null}
        {view.note ? (
          <span className="text-xs text-zinc-500" data-dash-fx="">
            {view.note}
          </span>
        ) : null}
        {chips.map(({ d, key }) => (
          <FilterChip
            key={`${d}:${key}`}
            label={`${tx(`dim.${d}`)}: ${labelOf(d, key)}`}
            removeLabel={tx("removeFilter")}
            onRemove={() => dash.remove(d, key)}
          />
        ))}
        {chips.length ? (
          <button
            type="button"
            onClick={dash.clear}
            data-dash-clear=""
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            {tx("clearAll")}
          </button>
        ) : null}
      </div>

      <Phase
        title={tx("finance.phase1")}
        hint={tx("finance.phase1Hint")}
        data-dash-phase="1"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {FINANCE_METRICS.map((m) => {
            const value = metricValue(filtered, m, current);
            return (
              <KpiTile
                key={m}
                marker={m}
                label={tx(`finance.${m}`)}
                value={short(value)}
                hint={hintOf(m)}
                hero={m === "balance"}
                alert={m === "overdue" && value > 0}
                delta={m === "paid" ? delta : null}
                active={metric === m}
                onSelect={() => dash.setMetric(m)}
              />
            );
          })}
        </div>
        <ChartCard
          title={tx("finance.timeline")}
          hint={tx("finance.timelineHint", {
            currency: tx(`finance.currency.${view.currency}`),
          })}
        >
          <Columns
            marker="timeline"
            items={[...edge("before"), ...months.map(column), ...edge("after")]}
            series={(["paid", "overdue", "due", "forecast"] as const).map(
              (k) => ({
                key: k,
                label: tx(`flow.${k}`),
                color: SERIES[k],
              }),
            )}
            selected={picks.mon ?? []}
            onToggle={(key, add) => dash.toggle("mon", key, add)}
            format={money}
            formatAxis={short}
            today={today.slice(0, 7)}
            labels={{
              empty: tx("noData"),
              total: tx("total"),
              previous: tx("finance.paidBefore"),
              today: tx("today"),
              table: tx("asTable"),
              month: tx("dim.mon"),
            }}
          />
          {undated ? (
            <p className="mt-2 text-xs text-zinc-500">
              {tx("finance.undated", { n: money(undated) })}
            </p>
          ) : null}
        </ChartCard>
      </Phase>

      <Phase
        title={tx("finance.phase2")}
        hint={
          <>
            {tx("readingBy", { metric: reading })}
            {metric !== DEFAULTS.metric ? (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => dash.setMetric(DEFAULTS.metric)}
                  className="font-medium text-brand-700 hover:underline"
                >
                  {tx("backTo", { metric: tx(`finance.${DEFAULTS.metric}`) })}
                </button>
              </>
            ) : null}
          </>
        }
        data-dash-phase="2"
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {dims.map((d) => (
            <ChartCard
              key={d}
              title={tx(`finance.by.${d}`, { metric: reading })}
              hint={metric === "paid" ? tx("previousMark") : undefined}
            >
              <BarList
                marker={d}
                items={bars(d)}
                selected={picks[d] ?? []}
                onToggle={(key, add) => dash.toggle(d, key, add)}
                max={d === "age" ? 9 : 8}
                labels={barLabels}
              />
            </ChartCard>
          ))}
        </div>
      </Phase>
    </div>
  );
}
