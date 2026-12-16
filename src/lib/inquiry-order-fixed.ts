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
  const key = foldText(first);
  return (
    options.find((o) => foldText(o.name) === key) ??
    options.find((o) => o.code === first) ??
    null
  );
}

/** Quem abriu a tela pode ser o comprador do pedido? */
export interface BuyerCheck {
  ok: boolean;
  /**
   * `no_code`: sem código de vendedor; `not_buyer`: não é Analista nem
   * Assistente de compras; `not_registrant`: outra pessoa cadastrou os
   * produtos da Pre-order (seção 18.4).
   */
  reason: "no_code" | "not_buyer" | "not_registrant" | null;
}

/**
 * Só quem compra cria o pedido, e é o comprador dele (dono, 16/12/2026;
 * docs/INQUIRY_ORDER.md, seções 18 e 18.3): a função Analista de compras ou
 * Assistente de compras no portal (os cargos do Sankhya) e, com o envio ao
 * Sankhya ligado, o código de vendedor na ficha (o CODVEND do pedido). O
 * administrador não é exceção.
 */
export function buyerCheck(input: {
  sellerCode: string | null | undefined;
  hasBuyerFunction: boolean;
  codeRequired: boolean;
  /** Quem cadastrou os produtos da Pre-order (nulo: ninguém ainda). */
  registrantId?: string | null;
  userId?: string;
}): BuyerCheck {
  if (!input.hasBuyerFunction) return { ok: false, reason: "not_buyer" };
  if (input.codeRequired && !String(input.sellerCode ?? "").trim())
    return { ok: false, reason: "no_code" };
  // Quem cria é quem cadastrou (dono, 16/12/2026; seção 18.4).
  if (input.registrantId && input.registrantId !== input.userId)
    return { ok: false, reason: "not_registrant" };
  return { ok: true, reason: null };
}
