"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { BAD, GOOD, GRID, INK_3, MUTED, PRIMARY, niceMax } from "./tokens";

/*
 * Peças dos dashboards do parceiro (docs/PARTNER_DASHBOARDS.md): a leitura
 * em três fases, os números de cima (clicar põe a métrica em foco), as
 * barras por dimensão e as colunas por mês (clicar filtra a tela toda).
 * Desenho próprio, em HTML, sem biblioteca de gráfico.
 */

/** Uma fase da leitura, com o título que conta o que ela responde. */
export function Phase({
  title,
  hint,
  children,
  ...rest
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
} & { [key: `data-${string}`]: string }) {
  return (
    <section className="space-y-3" {...rest}>
      <div>
        <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
        {hint ? <p className="text-sm text-zinc-500">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function ChartCard({
  title,
  hint,
  children,
  className,
  ...rest
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
} & { [key: `data-${string}`]: string }) {
  return (
    <div
      className={cx(
        "min-w-0 rounded-xl border border-zinc-200 bg-[#fcfcfb] p-4 shadow-sm",
        className,
      )}
      {...rest}
    >
      <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
      {hint ? <p className="mt-0.5 text-xs text-zinc-500">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </div>
  );
}

export interface Delta {
  /** Texto pronto ("+12% que o período anterior"). */
  text: string;
  /** Subiu, desceu ou igual. */
  direction: "up" | "down" | "flat";
  /** A direção é boa? Nulo: nem boa nem ruim. */
  good: boolean | null;
}

/** Um número de cima: clicar põe a métrica em foco na tela toda. */
export function KpiTile({
  label,
  value,
  hint,
  delta,
  hero = false,
  alert = false,
  active,
  onSelect,
  marker,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  delta?: Delta | null;
  hero?: boolean;
  /** Pede atenção: o aviso vai com ícone, não só na cor. */
  alert?: boolean;
  active: boolean;
  onSelect: () => void;
  marker: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      data-dash-kpi={marker}
      className={cx(
        "flex min-w-0 flex-col rounded-xl border bg-[#fcfcfb] p-4 text-left shadow-sm transition hover:border-zinc-400 focus-visible:outline-2 focus-visible:outline-brand-600",
        active ? "border-[#2a78d6] ring-1 ring-[#2a78d6]" : "border-zinc-200",
        hero && "sm:col-span-2",
      )}
    >
      <span className="flex items-center gap-1.5 text-sm text-zinc-600">
        {alert ? (
          <span aria-hidden style={{ color: BAD }}>
            ▲
          </span>
        ) : null}
        {label}
      </span>
      <span
        data-dash-value=""
        className={cx(
          "mt-1 break-words font-semibold leading-tight text-zinc-950",
          hero ? "text-4xl lg:text-5xl" : "text-2xl",
        )}
      >
        {value}
      </span>
      {delta ? (
        <span
          className="mt-1 text-xs"
          style={{
            color: delta.good === null ? INK_3 : delta.good ? GOOD : BAD,
          }}
        >
          <span aria-hidden>
            {delta.direction === "up"
              ? "↑ "
              : delta.direction === "down"
                ? "↓ "
                : "→ "}
          </span>
          {delta.text}
        </span>
      ) : null}
      {hint ? <span className="mt-1 text-xs text-zinc-500">{hint}</span> : null}
    </button>
  );
}

interface TipState {
  x: number;
  y: number;
  content: ReactNode;
}

/** Dica ao passar o mouse ou focar uma marca. */
function useTip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const show = (content: ReactNode) => ({
    onMouseMove: (e: MouseEvent) =>
      setTip({ x: e.clientX, y: e.clientY, content }),
    onMouseLeave: () => setTip(null),
    onFocus: (e: { currentTarget: Element }) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, content });
    },
    onBlur: () => setTip(null),
  });
  const node = tip ? (
    <div
      role="presentation"
      className="pointer-events-none fixed z-50 max-w-64 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 shadow-lg"
      style={{
        left: Math.min(
          tip.x + 12,
          (typeof window === "undefined" ? 1000 : window.innerWidth) - 270,
        ),
        top: Math.max(8, tip.y - 12),
        transform: "translateY(-100%)",
      }}
    >
      {tip.content}
    </div>
  ) : null;
  return { show, node };
}

export interface BarItem {
  key: string;
  label: string;
  value: number;
  /** O mesmo no período anterior: o traço cinza na barra. */
  previous?: number | null;
  display: string;
  /** Texto da dica, além do nome e do valor. */
  detail?: string;
}

/**
 * Barras de uma dimensão (uma cor só; negativo em vermelho, com o sinal no
 * número). Clicar filtra; de novo, desfaz; com Shift, soma à seleção.
 */
export function BarList({
  items,
  selected,
  onToggle,
  max = 8,
  labels,
  marker,
}: {
  items: BarItem[];
  selected: readonly string[];
  /** Ausente: as barras só se leem, sem filtrar. */
  onToggle?: (key: string, add: boolean) => void;
  max?: number;
  labels: { all: string; less: string; empty: string };
  marker: string;
}) {
  const [all, setAll] = useState(false);
  const { show, node } = useTip();
  const top = Math.max(
    ...items.map((i) => Math.max(Math.abs(i.value), i.previous ?? 0)),
    0,
  );
  if (!items.length || !top)
    return (
      <p className="py-6 text-center text-sm text-zinc-500">{labels.empty}</p>
    );
  const shown = all ? items : items.slice(0, max);
  return (
    <div data-dash-bars={marker}>
      <ul className="space-y-1">
        {shown.map((i) => {
          const on = selected.includes(i.key);
          const dim = selected.length > 0 && !on;
          return (
            <li key={i.key}>
              <button
                type="button"
                aria-pressed={onToggle ? on : undefined}
                data-dash-bar={i.key}
                onClick={(e) => onToggle?.(i.key, e.shiftKey)}
                className={cx(
                  "block w-full rounded-md px-1.5 py-1 text-left text-xs hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-brand-600",
                  on && "bg-zinc-100 font-semibold",
                  dim && "opacity-45",
                  !onToggle && "cursor-default",
                )}
                {...show(
                  <>
                    <span className="block font-semibold text-zinc-900">
                      {i.label}
                    </span>
                    {i.detail ? null : i.display}
                    {i.detail ? (
                      <span className="block text-zinc-500">{i.detail}</span>
                    ) : null}
                  </>,
                )}
              >
                {/* O nome em cima, na largura toda: não corta nem desalinha. */}
                <span className="mb-1 flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-zinc-800">
                    {i.label}
                  </span>
                  <span className="whitespace-nowrap tabular-nums text-zinc-900">
                    {i.display}
                  </span>
                </span>
                <span className="relative block h-2.5">
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px]"
                    style={{
                      width: `${(Math.abs(i.value) / top) * 100}%`,
                      minWidth: i.value ? 2 : 0,
                      background: i.value < 0 ? BAD : PRIMARY,
                    }}
                  />
                  {i.previous ? (
                    <span
                      className="absolute -inset-y-0.5 w-0.5"
                      style={{
                        left: `calc(${(i.previous / top) * 100}% - 1px)`,
                        background: INK_3,
                      }}
                    />
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {items.length > max ? (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-2 text-xs font-medium text-brand-700 hover:underline"
        >
          {all ? labels.less : labels.all.replace("{n}", String(items.length))}
        </button>
      ) : null}
      {node}
    </div>
  );
}

export interface ColumnItem {
  key: string;
  label: string;
  /** Um valor por série, na ordem de `series`; nulo: sem dado. */
  values: Array<number | null>;
  /** O mesmo no período anterior: o traço cinza. */
  previous?: number | null;
}

/** No celular o gráfico rola de lado: abre com o mês de hoje à vista. */
function showToday(box: HTMLDivElement | null) {
  const now = box?.querySelector<HTMLElement>("[data-dash-today]");
  if (box && now)
    box.scrollLeft = now.offsetLeft + now.offsetWidth * 2 - box.clientWidth;
}

/** Colunas por mês, empilhadas; `today`: a coluna do mês de hoje. */
export function Columns({
  items,
  series,
  selected,
  onToggle,
  format,
  formatAxis = format,
  labels,
  today,
  marker,
  height = 200,
}: {
  items: ColumnItem[];
  series: Array<{ key: string; label: string; color: string }>;
  selected?: readonly string[];
  onToggle?: (key: string, add: boolean) => void;
  format: (value: number) => string;
  formatAxis?: (value: number) => string;
  labels: {
    empty: string;
    total: string;
    previous: string;
    today: string;
    table: string;
    month: string;
  };
  today?: string;
  marker: string;
  height?: number;
}) {
  const { show, node } = useTip();
  const totals = items.map((i) =>
    i.values.reduce<number>((a, b) => a + (b ?? 0), 0),
  );
  const top = niceMax(
    Math.max(...totals, ...items.map((i) => i.previous ?? 0)),
  );
  const anything =
    totals.some((n) => n > 0) || items.some((i) => (i.previous ?? 0) > 0);
  if (!anything)
    return (
      <p className="py-10 text-center text-sm text-zinc-500">{labels.empty}</p>
    );
  const hasPrevious = items.some((i) => i.previous != null);
  const used = series.filter((_, s) => items.some((i) => i.values[s]));
  return (
    <div data-dash-columns={marker}>
      {used.length > 1 || hasPrevious ? (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
          {used.map((s) => (
            <li key={s.key} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: s.color }}
              />
              {s.label}
            </li>
          ))}
          {hasPrevious ? (
            <li className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-0.5 w-3"
                style={{ background: INK_3 }}
              />
              {labels.previous}
            </li>
          ) : null}
        </ul>
      ) : null}
      <div className="overflow-x-auto" ref={showToday}>
        <div
          className="relative flex min-w-max gap-1 pl-16 sm:min-w-0"
          style={{ height: height + 34 }}
        >
          {[0, 0.5, 1].map((f) => (
            <div
              key={f}
              aria-hidden
              className="absolute inset-x-0 flex items-center"
              style={{ top: height - f * (height - 10) - 8, height: 16 }}
            >
              <span className="w-14 pr-1 text-right text-[10px] tabular-nums text-zinc-500">
                {formatAxis(top * f)}
              </span>
              <span
                className="h-px flex-1"
                style={{ background: f ? GRID : MUTED }}
              />
            </div>
          ))}
          {items.map((i, n) => {
            const on = selected?.includes(i.key) ?? false;
            const dim = !!selected?.length && !on;
            const isToday = today === i.key;
            const scale = (v: number) => (v / top) * (height - 10);
            return (
              <button
                key={i.key}
                type="button"
                disabled={!onToggle}
                aria-pressed={onToggle ? on : undefined}
                aria-label={`${i.label}: ${format(totals[n]!)}`}
                data-dash-column={i.key}
                data-dash-today={isToday ? "" : undefined}
                onClick={(e) => onToggle?.(i.key, e.shiftKey)}
                className={cx(
                  "relative flex w-10 min-w-8 flex-col items-center rounded-md focus-visible:outline-2 focus-visible:outline-brand-600 enabled:hover:bg-zinc-900/5 sm:w-auto sm:flex-1",
                  on && "bg-zinc-900/5",
                  dim && "opacity-45",
                )}
                {...show(
                  <>
                    <span className="block font-semibold text-zinc-900">
                      {i.label}
                    </span>
                    {used.map((s) => {
                      const v = i.values[series.indexOf(s)];
                      return v ? (
                        <span
                          key={s.key}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden
                              className="h-2 w-2 rounded-sm"
                              style={{ background: s.color }}
                            />
                            {s.label}
                          </span>
                          <span className="tabular-nums">{format(v)}</span>
                        </span>
                      ) : null;
                    })}
                    {used.length > 1 ? (
                      <span className="flex justify-between gap-3 font-semibold">
                        <span>{labels.total}</span>
                        <span className="tabular-nums">
                          {format(totals[n]!)}
                        </span>
                      </span>
                    ) : null}
                    {i.previous != null ? (
                      <span className="flex justify-between gap-3 text-zinc-500">
                        <span>{labels.previous}</span>
                        <span className="tabular-nums">
                          {format(i.previous)}
                        </span>
                      </span>
                    ) : null}
                  </>,
                )}
              >
                <span
                  className="relative flex w-full max-w-6 flex-col-reverse gap-0.5"
                  style={{ height }}
                >
                  {i.values.map((v, s) =>
                    v ? (
                      <span
                        key={series[s]!.key}
                        className="w-full shrink-0 last:rounded-t-[4px]"
                        style={{
                          height: Math.max(2, scale(v) - (s ? 2 : 0)),
                          background: series[s]!.color,
                        }}
                      />
                    ) : null,
                  )}
                  {i.previous ? (
                    <span
                      aria-hidden
                      className="absolute -inset-x-1 h-0.5"
                      style={{
                        bottom: scale(i.previous) - 1,
                        background: INK_3,
                      }}
                    />
                  ) : null}
                </span>
                <span
                  className={cx(
                    "mt-1 whitespace-nowrap text-[10px] leading-3",
                    isToday ? "font-semibold text-zinc-900" : "text-zinc-500",
                  )}
                >
                  {i.label}
                </span>
                {isToday ? (
                  <span className="text-[10px] leading-3 text-zinc-500">
                    {labels.today}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <details className="mt-2 text-xs text-zinc-600">
        <summary className="cursor-pointer select-none hover:text-zinc-900">
          {labels.table}
        </summary>
        <ul className="mt-2 divide-y divide-zinc-100">
          {items.map((i, n) => (
            <li
              key={i.key}
              className="flex flex-wrap justify-between gap-x-4 py-1"
            >
              <span>{i.label}</span>
              <span className="tabular-nums">
                {used
                  .map(
                    (s) =>
                      `${used.length > 1 ? `${s.label}: ` : ""}${format(i.values[series.indexOf(s)] ?? 0)}`,
                  )
                  .join(" · ")}
                {used.length > 1
                  ? ` · ${labels.total}: ${format(totals[n]!)}`
                  : ""}
              </span>
            </li>
          ))}
        </ul>
      </details>
      {node}
    </div>
  );
}

/** Um filtro ligado, com o "×" que o tira. */
export function FilterChip({
  label,
  removeLabel,
  onRemove,
}: {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`${removeLabel}: ${label}`}
      data-dash-chip=""
      className="inline-flex max-w-64 items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-brand-600"
    >
      <span className="truncate">{label}</span>
      <span aria-hidden className="text-zinc-500">
        ×
      </span>
    </button>
  );
}

/** Os períodos prontos, na linha dos filtros. */
export function PeriodPresets({
  options,
  value,
  onChange,
  label,
  marker = "period",
}: {
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  label: string;
  /** Marca de cada botão nos testes. */
  marker?: "period" | "currency";
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex flex-wrap rounded-lg border border-zinc-300 bg-white p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          {...{ [`data-dash-${marker}`]: o.value }}
          className={cx(
            "rounded-md px-2.5 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-brand-600",
            o.value === value
              ? "bg-zinc-900 text-white"
              : "text-zinc-700 hover:bg-zinc-100",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
