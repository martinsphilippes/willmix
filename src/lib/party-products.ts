/**
 * Quadros da ficha do parceiro por tipo e a página do quadro Produtos (dono,
 * 07/12/2026; docs/PARTNER_FAMILIES.md, "Quadros da ficha do parceiro"):
 *
 * | Quadro                    | Trading / Supplier | Factory | Fornecedor antigo |
 * | Produtos (paginado)       | sim                | não     | sim               |
 * | Visitas do Sourcing       | sim                | sim     | sim               |
 * | Certificações da fábrica  | não                | sim     | sim               |
 *
 * A Factory nunca é o fornecedor principal do produto (a Trading/Supplier é),
 * por isso não tem o quadro Produtos; as certificações (ISO, BSCI,
 * auditorias) são da fábrica.
 */
import { matchesWords, searchWords } from "@/lib/db/store";
import {
  isMainSupplierType,
  isSankhyaSupplierType,
} from "@/lib/sankhya-supplier";

export interface PartyQuadros {
  products: boolean;
  visits: boolean;
  certifications: boolean;
}

export function partyQuadros(type: string | null | undefined): PartyQuadros {
  return {
    products: isMainSupplierType(type),
    visits: isSankhyaSupplierType(type),
    certifications: type === "supplier" || type === "factory",
  };
}

/** Produtos por página no quadro da ficha. */
export const PARTY_PRODUCTS_PAGE = 50;

export interface PartyProductRow {
  product: { name: string; sku: string | null };
  code: string | null;
}

/**
 * A página pedida (1 em diante) das linhas já em ordem, depois da busca por
 * nome, SKU ou código do fornecedor (palavras em qualquer ordem, sem acento).
 * Página fora do intervalo cai na última.
 */
export function pagePartyProducts<R extends PartyProductRow>(
  rows: readonly R[],
  {
    q,
    page,
    size = PARTY_PRODUCTS_PAGE,
  }: { q: string; page: number; size?: number },
): { rows: R[]; matched: number; page: number; pages: number } {
  const words = searchWords(q);
  const found = words.length
    ? rows.filter((r) =>
        matchesWords(
          [r.product.name, r.product.sku, r.code].filter(Boolean).join(" "),
          words,
        ),
      )
    : [...rows];
  const pages = Math.max(1, Math.ceil(found.length / size));
  const current = Math.min(
    Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1),
    pages,
  );
  return {
    rows: found.slice((current - 1) * size, current * size),
    matched: found.length,
    page: current,
    pages,
  };
}
