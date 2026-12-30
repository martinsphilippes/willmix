import "server-only";

import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { addMonthsTo } from "@/lib/partner-finance";
import { valueServices, type ActivityFact } from "@/lib/partner-activity";
import { familyIndex } from "./families";
import { listServicePrices } from "./partner-service-prices";

/*
 * Valor dos serviços do parceiro pela tabela de preços
 * (docs/PARTNER_DASHBOARDS.md): o realizado e o previsto por mês e por
 * serviço, uma leitura por moeda. Estimativa: nada é gravado nem vai ao
 * Sankhya.
 */

/** Família de cada grupo (linha), para o preço por família. */
export async function familyOfLines(): Promise<Map<string, string>> {
  const [index, lines] = await Promise.all([
    familyIndex(),
    listColumns(getStore(), "product_lines", ["familyCode"]),
  ]);
  const out = new Map<string, string>();
  for (const line of lines) {
    const family = index.familyOf(line.familyCode);
    if (family) out.set(line.id, family);
  }
  return out;
}

export interface ServiceTotals {
  currency: string;
  done: number;
  planned: number;
  months: Array<{ month: string; done: number; planned: number }>;
  steps: Array<{ step: string; value: number }>;
}

/** Nulo: não há preço para nenhum dos papéis. */
export async function partnerServiceTotals(
  facts: readonly ActivityFact[],
  roles: readonly string[],
  /** Meses mostrados (AAAA-MM): do primeiro ao último. */
  today: string,
  back: number,
): Promise<{ totals: ServiceTotals[]; unpriced: number } | null> {
  const rules = (await listServicePrices()).filter(
    (r) => r.active && roles.includes(r.role),
  );
  if (!rules.length) return null;
  const { values, unpriced } = valueServices(
    facts,
    rules,
    await familyOfLines(),
    today,
  );
  const first = addMonthsTo(`${today.slice(0, 7)}-01`, -back);
  const months = Array.from({ length: back + 5 }, (_, i) =>
    addMonthsTo(first, i).slice(0, 7),
  );
  const byCurrency = new Map<string, ServiceTotals>();
  for (const v of values) {
    const month = v.day.slice(0, 7);
    if (month < months[0]!) continue;
    let c = byCurrency.get(v.currency);
    if (!c) {
      c = {
        currency: v.currency,
        done: 0,
        planned: 0,
        months: months.map((m) => ({ month: m, done: 0, planned: 0 })),
        steps: [],
      };
      byCurrency.set(v.currency, c);
    }
    c[v.state] += v.value;
    // O previsto para depois da última coluna fica nela.
    const at = c.months.find((m) => m.month === month) ?? c.months.at(-1)!;
    at[v.state] += v.value;
    const step = c.steps.find((s) => s.step === v.step);
    if (step) step.value += v.value;
    else c.steps.push({ step: v.step, value: v.value });
  }
  for (const c of byCurrency.values())
    c.steps.sort((a, b) => b.value - a.value);
  return { totals: [...byCurrency.values()], unpriced };
}
