import type { PartnerServicePrice } from "@/lib/db/schema";
import {
  addMonthsTo,
  daysBetween,
  inRange,
  type Range,
} from "@/lib/partner-finance";

/*
 * Conta do dashboard "Atividades do time" e do valor dos serviços pela tabela
 * de preços (docs/PARTNER_DASHBOARDS.md): regras puras, usadas pelo servidor,
 * pela tela (no navegador) e pelos testes.
 */

/**
 * Uma atividade do parceiro: a que alguém do time dele concluiu no portal ou
 * a que está com a vez dele agora. Os dias são os de Brasília.
 */
export interface ActivityFact {
  /** Empresa do parceiro. */
  party: string;
  role: string;
  /** Quem concluiu; nulo na que está em aberto. */
  user: string | null;
  /** Passo do serviço (`bloco/passo`). */
  step: string;
  /** Chave do item (o nome da atividade sai dela). */
  key: string;
  label: string;
  orderId: string | null;
  number: number | null;
  lineId: string | null;
  supplierId: string | null;
  link: string;
  /** Quando a vez chegou nele. */
  start: string | null;
  due: string | null;
  done: string | null;
}

/** O passo das respostas de Pre-order. */
export const NEGOTIATION_STEP = "new-product/negotiations";

/** No prazo? Nulo sem prazo gravado. */
export const onTime = (f: Pick<ActivityFact, "due" | "done">) =>
  f.due && f.done ? f.done <= f.due : null;

export const isLate = (f: Pick<ActivityFact, "due" | "done">, today: string) =>
  !f.done && !!f.due && f.due < today;

/** Dias entre a vez chegar e a conclusão; nulo sem uma das datas. */
export const leadDays = (f: Pick<ActivityFact, "start" | "done">) =>
  f.start && f.done ? Math.max(0, daysBetween(f.start, f.done)) : null;

export const ACTIVITY_METRICS = [
  "done",
  "onTime",
  "leadTime",
  "open",
  "late",
] as const;
export type ActivityMetric = (typeof ACTIVITY_METRICS)[number];

/** Dimensões que a tela filtra (o mesmo nome no endereço). */
export const ACTIVITY_DIMS = [
  "mon",
  "party",
  "user",
  "step",
  "family",
  "order",
] as const;
export type ActivityDim = (typeof ACTIVITY_DIMS)[number];
export const isActivityMetric = (v: unknown): v is ActivityMetric =>
  typeof v === "string" && (ACTIVITY_METRICS as readonly string[]).includes(v);

type Dated = Pick<ActivityFact, "start" | "due" | "done">;

/**
 * Colunas do gráfico: os meses do período ou, no que está em aberto, os do
 * prazo (no máximo 12, os últimos), com "none" para o que não tem prazo.
 */
export function activityMonths(
  facts: readonly Dated[],
  range: Range,
  today: string,
  position: boolean,
): string[] {
  if (position) {
    const months = [
      ...new Set(
        facts.filter((f) => !f.done && f.due).map((f) => f.due!.slice(0, 7)),
      ),
    ].sort();
    return [
      ...months.slice(-12),
      ...(facts.some((f) => !f.done && !f.due) ? ["none"] : []),
    ];
  }
  const out: string[] = [];
  for (
    let m = range.from.slice(0, 7);
    m <= today.slice(0, 7);
    m = addMonthsTo(`${m}-01`, 1).slice(0, 7)
  )
    out.push(m);
  return out;
}

/** O valor da métrica numa lista de atividades; nulo: sem dado para ela. */
export function activityValue(
  facts: readonly Dated[],
  metric: ActivityMetric,
  range: Range,
  today: string,
): number | null {
  if (metric === "open") return facts.filter((f) => !f.done).length;
  if (metric === "late") return facts.filter((f) => isLate(f, today)).length;
  const done = facts.filter((f) => inRange(f.done, range));
  if (metric === "done") return done.length;
  if (metric === "onTime") {
    const known = done.map(onTime).filter((v) => v !== null);
    return known.length ? known.filter(Boolean).length / known.length : null;
  }
  const days = done.map(leadDays).filter((v): v is number => v !== null);
  return days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
}

/* ---- Serviços pela tabela de preços -------------------------------------- */

export type PriceRule = Pick<
  PartnerServicePrice,
  | "id"
  | "role"
  | "partyId"
  | "step"
  | "familyCode"
  | "lineId"
  | "supplierId"
  | "unit"
  | "price"
  | "currency"
  | "validFrom"
  | "validTo"
  | "active"
>;

/** O que um serviço é, para achar o preço dele. */
export interface ServiceDims {
  role: string;
  party: string;
  step: string;
  familyCode: string | null;
  lineId: string | null;
  supplierId: string | null;
  /** Dia do serviço (feito ou previsto). */
  day: string;
}

/**
 * Peso de cada dimensão: a linha com o parceiro vale mais que qualquer
 * combinação das outras, depois o serviço, o Supplier do pedido, o grupo e a
 * família (o grupo é mais específico que a família dele).
 */
const WEIGHT = {
  partyId: 16,
  step: 8,
  supplierId: 4,
  lineId: 2,
  familyCode: 1,
} as const;

/** O preço do serviço: a linha mais específica que serve; no empate, a de validade mais nova. */
export function priceFor(
  rules: readonly PriceRule[],
  d: ServiceDims,
): PriceRule | null {
  let best: { rule: PriceRule; score: number } | null = null;
  for (const r of rules) {
    if (!r.active || r.role !== d.role) continue;
    if (r.validFrom && d.day < r.validFrom) continue;
    if (r.validTo && d.day > r.validTo) continue;
    if (r.partyId && r.partyId !== d.party) continue;
    if (r.step && r.step !== d.step) continue;
    if (r.familyCode && r.familyCode !== d.familyCode) continue;
    if (r.lineId && r.lineId !== d.lineId) continue;
    if (r.supplierId && r.supplierId !== d.supplierId) continue;
    const score = (Object.keys(WEIGHT) as Array<keyof typeof WEIGHT>).reduce(
      (n, k) => n + (r[k] ? WEIGHT[k] : 0),
      0,
    );
    if (
      !best ||
      score > best.score ||
      (score === best.score &&
        (r.validFrom ?? "") > (best.rule.validFrom ?? ""))
    )
      best = { rule: r, score };
  }
  return best?.rule ?? null;
}

/** Um serviço com preço: feito (o dia da conclusão) ou previsto (o do prazo). */
export interface ServiceValue {
  day: string;
  state: "done" | "planned";
  step: string;
  currency: string;
  value: number;
}

/**
 * O valor dos serviços: cada atividade pelo preço dela ("activity") ou uma
 * vez por pedido e passo ("order"; o pedido conta como feito quando nada
 * dele está em aberto naquele passo, no dia da última conclusão).
 */
export function valueServices(
  facts: readonly ActivityFact[],
  rules: readonly PriceRule[],
  familyOfLine: ReadonlyMap<string, string>,
  today: string,
): { values: ServiceValue[]; unpriced: number } {
  const values: ServiceValue[] = [];
  let unpriced = 0;
  const perOrder = new Map<
    string,
    { rule: PriceRule; day: string; open: boolean; step: string }
  >();
  for (const f of facts) {
    // O previsto sem prazo, ou com o prazo vencido, fica para hoje.
    const day = f.done ?? (f.due && f.due > today ? f.due : today);
    const rule = priceFor(rules, {
      role: f.role,
      party: f.party,
      step: f.step,
      familyCode: (f.lineId && familyOfLine.get(f.lineId)) || null,
      lineId: f.lineId,
      supplierId: f.supplierId,
      day,
    });
    if (!rule) {
      unpriced++;
      continue;
    }
    if (rule.unit === "order" && f.orderId) {
      const key = `${f.party}|${f.orderId}|${f.step}`;
      const seen = perOrder.get(key);
      if (!seen) perOrder.set(key, { rule, day, open: !f.done, step: f.step });
      else if (!f.done && !seen.open)
        perOrder.set(key, { rule, day, open: true, step: f.step });
      else if (seen.open === !f.done && day > seen.day) {
        seen.day = day;
        seen.rule = rule;
      }
      continue;
    }
    values.push({
      day,
      state: f.done ? "done" : "planned",
      step: f.step,
      currency: rule.currency,
      value: rule.price,
    });
  }
  for (const o of perOrder.values())
    values.push({
      day: o.day,
      state: o.open ? "planned" : "done",
      step: o.step,
      currency: o.rule.currency,
      value: o.rule.price,
    });
  return { values, unpriced };
}
