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
  /** `no_code`: sem código de vendedor; `not_buyer`: não é Comprador. */
  reason: "no_code" | "not_buyer" | null;
}

/**
 * Só um Comprador cria o pedido, e ele é o comprador do pedido (dono,
 * 16/12/2026; docs/INQUIRY_ORDER.md, seção 18): o código de vendedor do login
 * tem de ser de um vendedor ativo do Sankhya do tipo Comprador (os analistas
 * e assistentes de compras). Sem a lista do Sankhya (modo de teste, carga
 * ainda não feita), vale a função Comprador do portal. O administrador não
 * é exceção.
 */
export function buyerCheck(input: {
  sellerCode: string | null | undefined;
  hasBuyerFunction: boolean;
  sankhyaBuyers: readonly string[];
}): BuyerCheck {
  const code = String(input.sellerCode ?? "").trim();
  if (input.sankhyaBuyers.length) {
    if (!code) return { ok: false, reason: "no_code" };
    return input.sankhyaBuyers.includes(code)
      ? { ok: true, reason: null }
      : { ok: false, reason: "not_buyer" };
  }
  return input.hasBuyerFunction
    ? { ok: true, reason: null }
    : { ok: false, reason: "not_buyer" };
}
