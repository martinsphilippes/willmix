"use client";

import { BarList, ChartCard, Columns, Phase } from "@/components/dash/parts";
import {
  SERIES,
  monthLabel,
  shortMoney,
  txOf,
  type Texts,
} from "@/components/dash/tokens";
import { formatMoney } from "@/components/ui";

export interface ServiceMonths {
  currency: string;
  done: number;
  planned: number;
  months: Array<{ month: string; done: number; planned: number }>;
  steps: Array<{ step: string; label: string; value: number }>;
}

/**
 * Serviços pela tabela de preços (docs/PARTNER_DASHBOARDS.md): o valor
 * estimado do que o time já fez e do que está com ele, por mês e por
 * serviço, uma leitura por moeda. É estimativa: não soma com os títulos.
 */
export function ServicesSection({
  data,
  unpriced,
  today,
  locale,
  texts,
}: {
  data: ServiceMonths[];
  /** Atividades sem preço na tabela. */
  unpriced: number;
  today: string;
  locale: string;
  texts: Texts;
}) {
  const tx = txOf(texts);
  return (
    <Phase
      title={tx("services.title")}
      hint={tx("services.hint")}
      data-dash-services=""
    >
      {data.length ? null : (
        <p className="rounded-xl border border-zinc-200 bg-[#fcfcfb] p-6 text-center text-sm text-zinc-500">
          {tx("services.none")}
        </p>
      )}
      {data.map((d) => {
        const money = (n: number) => formatMoney(n, d.currency, locale);
        const short = (n: number) => shortMoney(n, d.currency, locale);
        return (
          <div
            key={d.currency}
            className="grid grid-cols-1 gap-3 lg:grid-cols-3"
            data-dash-services-currency={d.currency}
          >
            <ChartCard
              className="lg:col-span-2"
              title={tx("services.byMonth", { currency: d.currency })}
              hint={tx("services.totals", {
                done: money(d.done),
                planned: money(d.planned),
              })}
            >
              <Columns
                marker={`services-${d.currency}`}
                items={d.months.map((m) => ({
                  key: m.month,
                  label: monthLabel(m.month, locale),
                  values: [m.done, m.planned],
                }))}
                series={[
                  {
                    key: "done",
                    label: tx("services.done"),
                    color: SERIES.done,
                  },
                  {
                    key: "planned",
                    label: tx("services.planned"),
                    color: SERIES.planned,
                  },
                ]}
                format={money}
                formatAxis={short}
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
            <ChartCard
              title={tx("services.byStep")}
              hint={tx("services.byStepHint")}
            >
              <BarList
                marker="services-step"
                items={d.steps.map((s) => ({
                  key: s.step,
                  label: s.label,
                  value: s.value,
                  display: short(s.value),
                  detail: money(s.value),
                }))}
                selected={[]}
                labels={{
                  all: tx("showAll"),
                  less: tx("showLess"),
                  empty: tx("noData"),
                }}
              />
            </ChartCard>
          </div>
        );
      })}
      {unpriced && data.length ? (
        <p className="text-xs text-zinc-500">
          {tx("services.unpriced", { n: unpriced })}
        </p>
      ) : null}
    </Phase>
  );
}
