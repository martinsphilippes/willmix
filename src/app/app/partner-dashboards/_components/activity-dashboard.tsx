"use client";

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
import type { DashState } from "@/components/dash/dash-query";
import {
  PRIMARY,
  monthLabel,
  txOf,
  type Texts,
} from "@/components/dash/tokens";
import { useDashState } from "@/components/dash/use-dash-state";
import { ItemName } from "@/components/table-parts";
import { Badge, Card, Empty, Table, Td, Th } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import {
  ACTIVITY_DIMS,
  ACTIVITY_METRICS,
  activityMonths,
  activityValue,
  isLate,
  leadDays,
  onTime,
  type ActivityDim,
  type ActivityMetric,
} from "@/lib/partner-activity";
import {
  PERIODS,
  daysBetween,
  inRange,
  periodRange,
  type Period,
  type Range,
} from "@/lib/partner-finance";

const DEFAULTS = { period: "3m", metric: "done" };
/** Linhas na tabela de baixo (a mesma lista, com busca e páginas). */
const MAX_ROWS = 500;

/** Uma atividade pronta para a tela: as dimensões já são texto. */
export interface ActivityRow {
  id: string;
  label: string;
  link: string;
  user: string | null;
  step: string;
  family: string;
  order: string;
  party: string;
  start: string | null;
  due: string | null;
  done: string | null;
}

/**
 * Atividades do time (docs/PARTNER_DASHBOARDS.md): o que o time do parceiro
 * concluiu e o que está com ele, na mesma leitura em três fases. Toda conta
 * sai da mesma lista de atividades, no navegador; cada clique filtra tudo.
 */
export function ActivityDashboard({
  rows,
  names,
  today,
  locale,
  texts,
  initial,
  keep,
  showParty,
}: {
  rows: ActivityRow[];
  /** Nome de cada chave, por dimensão. */
  names: Record<ActivityDim, Record<string, string>>;
  today: string;
  locale: string;
  texts: Texts;
  initial: DashState;
  keep: Record<string, string>;
  /** Todos os parceiros juntos (Wellmix): abre também por parceiro. */
  showParty: boolean;
}) {
  const tx = txOf(texts);
  const dash = useDashState(initial, DEFAULTS, keep);
  const { picks } = dash.state;
  const metric = dash.state.metric as ActivityMetric;
  const period = dash.state.period as Period;
  const { current, previous } = periodRange(period, today);
  // Em aberto e atrasadas são a posição de hoje; as outras, do período.
  const position = metric === "open" || metric === "late";
  const months = activityMonths(rows, current, today, position);

  const keyOf = (r: ActivityRow, dim: ActivityDim): string =>
    dim === "mon"
      ? ((position ? r.due : r.done)?.slice(0, 7) ?? "none")
      : (r[dim] ?? "");
  const pass = (r: ActivityRow, except?: ActivityDim) =>
    ACTIVITY_DIMS.every(
      (d) =>
        d === except || !picks[d]?.length || picks[d].includes(keyOf(r, d)),
    );
  const labelOf = (dim: ActivityDim, key: string) =>
    dim === "mon"
      ? key === "none"
        ? tx("month.none")
        : monthLabel(key, locale)
      : (names[dim][key] ?? (key || tx("none")));

  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const show = (m: ActivityMetric, v: number | null) =>
    v === null
      ? "—"
      : m === "onTime"
        ? percent.format(v)
        : m === "leadTime"
          ? tx("days", { n: decimal.format(v) })
          : decimal.format(v);

  const filtered = rows.filter((r) => pass(r));
  const value = (list: ActivityRow[], m: ActivityMetric, range: Range) =>
    activityValue(list, m, range, today);

  const deltaOf = (m: ActivityMetric): Delta | null => {
    if (m === "open" || m === "late" || picks.mon?.length) return null;
    const now = value(filtered, m, current);
    const before = value(filtered, m, previous);
    if (now === null || before === null) return null;
    if (m === "done" && !before)
      return now
        ? { direction: "up", good: true, text: tx("delta.new") }
        : null;
    const diff = now - before;
    const direction = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
    const signed = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 1,
      signDisplay: "exceptZero",
    });
    return {
      direction,
      good: !diff ? null : m === "leadTime" ? diff < 0 : diff > 0,
      text:
        m === "done"
          ? tx("delta.percent", {
              n: new Intl.NumberFormat(locale, {
                style: "percent",
                maximumFractionDigits: 0,
                signDisplay: "exceptZero",
              }).format(diff / before),
            })
          : m === "onTime"
            ? tx("delta.points", { n: signed.format(diff * 100) })
            : tx("delta.days", { n: signed.format(diff) }),
    };
  };

  const bars = (dim: ActivityDim): BarItem[] => {
    const groups = new Map<string, ActivityRow[]>();
    for (const r of rows) {
      if (!pass(r, dim)) continue;
      const key = keyOf(r, dim);
      const list = groups.get(key);
      if (list) list.push(r);
      else groups.set(key, [r]);
    }
    return [...groups]
      .map(([key, list]) => {
        const v = value(list, metric, current);
        return {
          key,
          label: labelOf(dim, key),
          value: v,
          previous: position ? null : value(list, metric, previous),
          display: show(metric, v),
        };
      })
      .filter((b): b is typeof b & { value: number } => b.value !== null)
      .filter((b) => b.value > 0 || metric === "onTime" || !!b.previous)
      .sort((a, b) => b.value - a.value);
  };

  const byMonth = months.map((m) => {
    const list = rows.filter((r) => pass(r, "mon") && keyOf(r, "mon") === m);
    const back =
      period === "month" ? 1 : period === "3m" ? 3 : period === "6m" ? 6 : 12;
    const old = position || m === "none" ? null : shiftMonth(m, -back);
    const whole = { from: "0000-01-01", to: "9999-12-31" };
    return {
      key: m,
      label: labelOf("mon", m),
      values: [value(list, metric, position ? whole : current)],
      previous: old
        ? value(
            rows.filter((r) => pass(r, "mon") && r.done?.slice(0, 7) === old),
            metric,
            previous,
          )
        : null,
    };
  });

  const chips = ACTIVITY_DIMS.flatMap((d) =>
    (picks[d] ?? []).map((key) => ({ d, key })),
  );
  const reading = tx(`activity.${metric}`);
  const barLabels = {
    all: tx("showAll"),
    less: tx("showLess"),
    empty: tx("noData"),
  };
  const dims: ActivityDim[] = [
    ...(showParty ? (["party"] as const) : []),
    // O que está em aberto é da empresa toda, ainda sem pessoa.
    ...(position ? [] : (["user"] as const)),
    "step",
    "family",
    "order",
  ];
  const listed = filtered
    .filter((r) =>
      metric === "late"
        ? isLate(r, today)
        : metric === "open"
          ? !r.done
          : inRange(r.done, current),
    )
    .sort((a, b) =>
      position
        ? (a.due ?? "9").localeCompare(b.due ?? "9")
        : (b.done ?? "").localeCompare(a.done ?? ""),
    );

  return (
    <div className="space-y-8" data-partner-activity="">
      <div className="flex flex-wrap items-center gap-2" data-dash-filters="">
        <PeriodPresets
          label={tx("period")}
          value={period}
          onChange={dash.setPeriod}
          options={PERIODS.map((p) => ({ value: p, label: tx(`period.${p}`) }))}
        />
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
        title={tx("activity.phase1")}
        hint={tx("activity.phase1Hint")}
        data-dash-phase="1"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {ACTIVITY_METRICS.map((m) => {
            // Pessoa só existe no que foi concluído.
            const na = (m === "open" || m === "late") && !!picks.user?.length;
            const v = na ? null : value(filtered, m, current);
            return (
              <KpiTile
                key={m}
                marker={m}
                label={tx(`activity.${m}`)}
                value={show(m, v)}
                hint={tx(na ? "activity.noPerson" : `activity.${m}.hint`)}
                delta={deltaOf(m)}
                hero={m === "done"}
                alert={m === "late" && !!v}
                active={metric === m}
                onSelect={() => dash.setMetric(m)}
              />
            );
          })}
        </div>
        <ChartCard
          title={tx(position ? "activity.byDue" : "activity.trend", {
            metric: reading,
          })}
          hint={position ? undefined : tx("previousMark")}
        >
          <Columns
            marker="trend"
            items={byMonth}
            series={[{ key: metric, label: reading, color: PRIMARY }]}
            selected={picks.mon ?? []}
            onToggle={(key, add) => dash.toggle("mon", key, add)}
            format={(n) => show(metric, n)}
            today={today.slice(0, 7)}
            labels={{
              empty: tx("noData"),
              total: tx("total"),
              previous: tx("previous"),
              today: tx("today"),
              table: tx("asTable"),
              month: tx("dim.mon"),
            }}
          />
        </ChartCard>
      </Phase>

      <Phase
        title={tx("activity.phase2")}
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
                  {tx("backTo", { metric: tx(`activity.${DEFAULTS.metric}`) })}
                </button>
              </>
            ) : null}
          </>
        }
        data-dash-phase="2"
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:[&>*:last-child:nth-child(odd)]:col-span-2">
          {dims.map((d) => (
            <ChartCard
              key={d}
              title={tx(`activity.by.${d}`, { metric: reading })}
              hint={position ? undefined : tx("previousMark")}
            >
              <BarList
                marker={d}
                items={bars(d)}
                selected={picks[d] ?? []}
                onToggle={(key, add) => dash.toggle(d, key, add)}
                labels={barLabels}
              />
            </ChartCard>
          ))}
        </div>
      </Phase>

      <Phase
        title={tx("activity.phase3")}
        hint={tx(position ? "activity.phase3Open" : "activity.phase3Done", {
          n: listed.length,
        })}
        data-dash-phase="3"
      >
        <Card>
          {listed.length ? (
            <Table key={`${metric}|${dash.query}`} data-dash-activities="">
              <thead>
                <tr>
                  <Th>{tx("col.activity")}</Th>
                  <Th>{tx("dim.order")}</Th>
                  <Th>{tx("dim.step")}</Th>
                  {showParty ? <Th>{tx("dim.party")}</Th> : null}
                  {position ? null : <Th>{tx("dim.user")}</Th>}
                  <Th>{tx("col.deadline")}</Th>
                  <Th>{tx(position ? "col.since" : "col.done")}</Th>
                  <Th>{tx("col.situation")}</Th>
                </tr>
              </thead>
              <tbody>
                {listed.slice(0, MAX_ROWS).map((r) => (
                  <tr key={r.id} data-dash-activity={r.id}>
                    <Td>
                      <ItemName name={r.label} href={r.link} />
                    </Td>
                    <Td>{labelOf("order", r.order)}</Td>
                    <Td>{labelOf("step", r.step)}</Td>
                    {showParty ? <Td>{labelOf("party", r.party)}</Td> : null}
                    {position ? null : <Td>{labelOf("user", r.user ?? "")}</Td>}
                    <Td>{formatDate(r.due, locale)}</Td>
                    <Td>{formatDate(position ? r.start : r.done, locale)}</Td>
                    <Td className="whitespace-nowrap">{situation(r)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty>{tx("noData")}</Empty>
          )}
          {listed.length > MAX_ROWS ? (
            <p className="mt-2 text-xs text-zinc-500">
              {tx("activity.capped", { n: MAX_ROWS })}
            </p>
          ) : null}
        </Card>
      </Phase>
    </div>
  );

  function situation(r: ActivityRow) {
    if (!r.done)
      return isLate(r, today) ? (
        <Badge tone="danger">
          {tx("state.late", { n: daysBetween(r.due!, today) })}
        </Badge>
      ) : (
        <Badge tone="info">{tx("state.open")}</Badge>
      );
    const ok = onTime(r);
    const days = leadDays(r);
    return (
      <span className="inline-flex items-center gap-2">
        <Badge tone={ok === null ? "neutral" : ok ? "success" : "warning"}>
          {tx(ok === null ? "state.done" : ok ? "state.onTime" : "state.after")}
        </Badge>
        {days === null ? null : (
          <span className="text-xs text-zinc-500">
            {tx("days", { n: days })}
          </span>
        )}
      </span>
    );
  }
}

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1 + n, 1)).toISOString().slice(0, 7);
};
