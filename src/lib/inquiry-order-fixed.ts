import { portKey } from "@/lib/ports";

/*
 * Campos fixos do pedido da consulta (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
 * seção 17): condição de pagamento, porto de embarque e despachante não são
 * mais escolhidos na tela. Aqui só as regras (sem banco nem Sankhya).
 */

/** Regra do despachante: termos do nome do produto e os dois códigos. */
export interface BrokerRule {
  terms: readonly string[];
  matchCode: string;
  defaultCode: string;
}

/** Os termos de padrão das Configurações (dono, 16/12/2026). */
export const DEFAULT_BROKER_TERMS = [
  "Cálice de vidro",
  "Cálice de cristal",
  "Espelho",
  "Taça de vidro",
  "Taça de cristal",
].join("\n");

/** Sem acento, sem caixa e com um espaço só entre as palavras. */
export const foldText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Os termos da caixa de texto: um por linha (ou separados por ";"). */
export function parseBrokerTerms(text: string | null | undefined): string[] {
  return [
    ...new Set(
      String(text ?? "")
        .split(/[\n;]/)
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
}

/**
 * O despachante do pedido: basta um produto com um dos termos no nome (sem
 * acento nem caixa) para o pedido todo ir com o `matchCode`; sem nenhum,
 * o `defaultCode` (dono, 16/12/2026).
 */
export function brokerForProducts(
  names: readonly (string | null | undefined)[],
  rule: BrokerRule,
): { code: string; matched: { product: string; term: string } | null } {
  const terms = rule.terms.map((t) => ({ term: t, key: foldText(t) }));
  for (const name of names) {
    if (!name) continue;
    const folded = foldText(name);
    const hit = terms.find((t) => t.key && folded.includes(t.key));
    if (hit)
      return {
        code: rule.matchCode,
        matched: { product: name, term: hit.term },
      };
  }
  return { code: rule.defaultCode, matched: null };
}

/**
 * O porto que o fornecedor respondeu na consulta (texto, um ou mais
 * separados por " / "): o primeiro, achado na lista de portos do Sankhya
 * pelo nome ou pelo código. Fora da lista: nulo.
 */
export function portFromAnswer(
  answer: string | null | undefined,
  options: readonly { code: string; name: string }[],
): { code: string; name: string } | null {
  const first = String(answer ?? "")
    .split("/")
    .map((p) => p.trim())
    .find(Boolean);
  if (!first) return null;
  const key = portKey(first);
  return (
    options.find((o) => portKey(o.name) === key) ??
    options.find((o) => o.code === first) ??
    null
  );
}

/** Quem abriu a tela pode ser o comprador do pedido? */
export interface BuyerCheck {
  ok: boolean;
  /**
   * `not_buyer`: não é Analista nem Assistente de compras;
   * `not_registrant`: outra pessoa cadastrou os produtos da Pre-order
   * (seção 18.4).
   */
  reason: "not_buyer" | "not_registrant" | null;
}

/**
 * Só quem compra cria o pedido (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
 * seções 18, 18.3, 18.4 e 18.6): quem cadastrou os produtos da Pre-order,
 * com a função Analista de compras ou Assistente de compras, ou o
 * administrador. O código de vendedor do Sankhya na ficha não é exigido
 * (técnico do Sankhya e dono, 16/12/2026; seção 18.7): com ele, vai no
 * `CODVEND`; sem ele, o pedido vai sem vendedor.
 */
export function buyerCheck(input: {
  hasBuyerFunction: boolean;
  /** Quem cadastrou os produtos da Pre-order (nulo: ninguém ainda). */
  registrantId?: string | null;
  userId?: string;
  /** O administrador também cria, com a analista de quem cadastrou (18.6). */
  isAdmin?: boolean;
}): BuyerCheck {
  if (input.registrantId) {
    const own = input.registrantId === input.userId;
    // Quem cria é quem cadastrou, ou o administrador (dono, 16/12/2026;
    // seções 18.4 e 18.6).
    if (!own && !input.isAdmin) return { ok: false, reason: "not_registrant" };
    if (own && !input.hasBuyerFunction)
      return { ok: false, reason: "not_buyer" };
    return { ok: true, reason: null };
  }
  if (!input.hasBuyerFunction) return { ok: false, reason: "not_buyer" };
  return { ok: true, reason: null };
}

/** Comissão e plus charge do pedido EXW, do cadastro do fornecedor. */
export interface ExwCharges {
  /** Percentual de comissão (AD_PERCCOMISSAO). */
  commissionPct: number | null;
  /** Plus charge (AD_PLUSCHARGE). */
  plusCharge: number | null;
  /** Moeda do plus charge (AD_CODMOEDAPLUSCHARGE: 1 USD, 2 EUR, 3 RMB, 4 BRL). */
  plusChargeCurrency: number | null;
  /** Condição de compra do fornecedor (INCOTERM_PADRAO). */
  supplierIncoterm: string | null;
  /** O valor é por container, o da resposta na Pre-order de compra. */
  perContainer?: boolean;
}

/**
 * O plus charge que o fornecedor respondeu na Pre-order de compra (por
 * container; dono, 23/12/2026) no lugar do que está no cadastro dele.
 */
export function withQuotedPlus(
  exw: ExwCharges | null,
  quoted: { value: number; currency: string } | null | undefined,
): ExwCharges | null {
  if (!exw || !quoted) return exw;
  const currency = Object.entries(PLUS_CHARGE_CURRENCIES).find(
    ([, name]) => name === quoted.currency,
  );
  if (!currency) return exw;
  return {
    ...exw,
    plusCharge: quoted.value,
    plusChargeCurrency: Number(currency[0]),
    perContainer: true,
  };
}

/** Moedas do plus charge no Sankhya (técnico, 16/12/2026). */
export const PLUS_CHARGE_CURRENCIES: Record<number, string> = {
  1: "USD",
  2: "EUR",
  3: "RMB",
  4: "BRL",
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * A condição de compra do fornecedor pela view de fornecedores (técnico do
 * Sankhya, 16/12/2026; docs/INQUIRY_ORDER.md, seção 18.5): só o pedido EXW
 * leva comissão e plus charge. O fornecedor "FOB e EXW" (FOBEXW) tem os
 * valores do EXW em PERC_COMISSAO_EXW e PLUS_CHARGE_EXW; os outros, em
 * PERC_COMISSAO_FORNECEDOR e PLUS_CHARGE_*. A moeda do plus charge é a coluna
 * PLUS_CHARGE_* com "MOEDA" (sem ela, RMB, a do cadastro). Pedido FOB ou FCA:
 * nulo (o Sankhya também não grava).
 */
export function exwCharges(
  row: Record<string, unknown> | null | undefined,
  orderIncoterm: string,
): ExwCharges | null {
  if (orderIncoterm.trim().toUpperCase() !== "EXW") return null;
  const r = row ?? {};
  const supplierIncoterm =
    String(r.INCOTERM_PADRAO ?? "")
      .trim()
      .toUpperCase() || null;
  const keys = Object.keys(r);
  const plusKeys = keys.filter((k) =>
    k.toUpperCase().startsWith("PLUS_CHARGE"),
  );
  const currencyKey = plusKeys.find((k) => /MOEDA/i.test(k));
  const valueKey = plusKeys.find(
    (k) => !/MOEDA|EXW/i.test(k) && num(r[k]) !== null,
  );
  const both = supplierIncoterm === "FOBEXW";
  const plusCharge =
    (both ? num(r.PLUS_CHARGE_EXW) : null) ??
    (valueKey ? num(r[valueKey]) : null);
  return {
    commissionPct:
      (both ? num(r.PERC_COMISSAO_EXW) : null) ??
      num(r.PERC_COMISSAO_FORNECEDOR),
    plusCharge,
    plusChargeCurrency:
      plusCharge === null
        ? null
        : ((currencyKey ? num(r[currencyKey]) : null) ?? 3),
    supplierIncoterm,
  };
}
