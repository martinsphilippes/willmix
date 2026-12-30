import type { SupplierTitle } from "@/lib/db";
import {
  inMetric,
  passes,
  periodRange,
  timelineMonths,
  titleFacts,
  type FinanceMetric,
  type Period,
} from "@/lib/partner-finance";
import type { DashState } from "@/components/dash/dash-query";

/** Situação do título hoje (o vencido vira pelo dia, não pela carga). */
export function titleState(
  t: SupplierTitle,
  today: string,
): "paid" | "overdue" | "due" | "forecast" | "owed" {
  const flows = titleFacts(t, today).map((f) => f.flow);
  // O que falta decide; só o todo pago é "pago".
  return flows.find((f) => f !== "paid") ?? "paid";
}

/** Os títulos por trás da leitura da tela: os mesmos filtros e a métrica. */
export function titlesInView(
  titles: readonly SupplierTitle[],
  state: DashState,
  today: string,
): SupplierTitle[] {
  const { current } = periodRange(state.period as Period, today);
  const months = timelineMonths(current, today);
  return titles.filter((t) =>
    titleFacts(t, today).some(
      (f) =>
        passes(f, state.picks, months) &&
        inMetric(f, state.metric as FinanceMetric, current),
    ),
  );
}

export const matchesTitle = (t: SupplierTitle, q: string) =>
  !q ||
  [t.nufin, t.nunota, t.document, t.trackId]
    .filter(Boolean)
    .some((v) => String(v).toLowerCase().includes(q.toLowerCase()));
