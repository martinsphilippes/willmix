import type { Family, ProductFamilyRow } from "@/lib/db/schema";

/*
 * Família e Categoria do grupo (dono, 23/12/2026; docs/PARTNER_FAMILIES.md):
 * regras puras do mapeamento.
 *
 * - Categoria do grupo: o 1º nível da árvore de grupos do Sankhya
 *   (`product_families`), só leitura no portal.
 * - Família (`families`): agrega as categorias. É o que o portal inteiro usa.
 *   O mapeamento (`product_families.familyCode`) se ajusta em
 *   /app/registry/family.
 *
 * As quatro de partida são as antigas categorias da Solicitação de Container.
 * O código de cada uma é o da categoria principal dela: os books gravados
 * antes, com o código da categoria, já apontam para a Família certa.
 */

type FamilyNames = Pick<Family, "name" | "nameEn" | "nameZh">;

export const DEFAULT_FAMILIES: ReadonlyArray<{ code: string } & FamilyNames> = [
  {
    code: "70000000",
    name: "Wellmix Glass",
    nameEn: "Wellmix Glass",
    nameZh: "Wellmix Glass",
  },
  {
    code: "160000000",
    name: "Cerâmica",
    nameEn: "Ceramics",
    nameZh: "陶瓷",
  },
  { code: "10000000", name: "Brinquedos", nameEn: "Toys", nameZh: "玩具" },
  {
    code: "20000000",
    name: "UD Diversos",
    nameEn: "General household goods",
    nameZh: "日用百货",
  },
];

/** A Família da categoria ainda sem escolha (também a nova do Sankhya). */
export const FALLBACK_FAMILY = "20000000";

const DEFAULT_MAPPING: Readonly<Record<string, string>> = {
  "70000000": "70000000", // WELLMIX GLASS
  "160000000": "160000000", // CERAMICA
  "10000000": "10000000", // BRINQUEDO
  "110000000": "10000000", // BRINQUEDO JOY
  "80000000": "10000000", // FUNS
  "120000000": "10000000", // FUNS JOY
  "140000000": "10000000", // WELLBABY
  "150000000": "10000000", // WELLBABY JOY
  "20000000": "20000000", // UD
  "30000000": "20000000", // CUIDADOS PESSOAIS
  "40000000": "20000000", // DECORACAO
  "50000000": "20000000", // ESCOLAR
  "130000000": "20000000", // ESCOLAR JOY
  "60000000": "20000000", // PET SHOP
  "90000000": "20000000", // WELLCLEAN
  "100000000": "20000000", // PAPELARIA
  "900000000": "20000000", // SERVICOS
  "910000000": "20000000", // MATERIAIS INDIRETOS
  "920000000": "20000000", // AMOSTRAS
};

/** O agrupamento de partida; categoria desconhecida vai para UD Diversos. */
export const familyOfCategoryDefault = (categoryCode: string): string =>
  DEFAULT_MAPPING[categoryCode] ?? FALLBACK_FAMILY;

/**
 * "-" no mapeamento (dono, 23/12/2026): a Wellmix não usa a categoria. Ela
 * fica sem Família e sai das escolhas do portal, como se estivesse inativa.
 */
export const UNUSED_CATEGORY = "-";

type Category = Pick<
  ProductFamilyRow,
  "code" | "name" | "familyCode" | "active"
>;

/** Categoria nova do Sankhya, ainda sem ninguém ter escolhido a Família. */
export const categoryNeedsReview = (
  category: Pick<ProductFamilyRow, "code" | "familyCode">,
): boolean => !category.familyCode && !(category.code in DEFAULT_MAPPING);

export interface FamilyIndex<C extends Category = ProductFamilyRow> {
  families: Family[];
  /** Todas as Categorias do grupo, as inativas também. */
  categories: readonly C[];
  byCode: ReadonlyMap<string, Family>;
  /** A Família da Categoria do grupo; nula sem categoria ou com "-". */
  familyOf(categoryCode: string | null | undefined): string | null;
  /** As Categorias do grupo de uma Família (as inativas também). */
  categoriesOf(familyCode: string | null | undefined): C[];
  /** A categoria está com "-" no mapeamento. */
  isUnused(categoryCode: string | null | undefined): boolean;
  /** O nome da Família; o código, se ela não está no cadastro. */
  nameOf(familyCode: string): string;
}

export function buildFamilyIndex<C extends Category>(
  families: Family[],
  categories: readonly C[],
): FamilyIndex<C> {
  const byCode = new Map(families.map((f) => [f.code, f]));
  const mapping = new Map(
    categories.map((c) => [
      c.code,
      c.familyCode || familyOfCategoryDefault(c.code),
    ]),
  );
  return {
    families,
    categories,
    byCode,
    familyOf: (code) => {
      if (!code) return null;
      const family = mapping.get(code) ?? familyOfCategoryDefault(code);
      return family === UNUSED_CATEGORY ? null : family;
    },
    isUnused: (code) => !!code && mapping.get(code) === UNUSED_CATEGORY,
    categoriesOf: (code) =>
      code ? categories.filter((c) => mapping.get(c.code) === code) : [],
    nameOf: (code) => byCode.get(code)?.name ?? code,
  };
}

/**
 * As Famílias oferecidas numa escolha nova: as que têm alguma Categoria do
 * grupo ativa, mais as já gravadas (`keep`). Sem categorias lidas do Sankhya
 * ainda, todas.
 */
export function pickableFamilies<C extends Category>(
  index: FamilyIndex<C>,
  keep: ReadonlyArray<string | null | undefined> = [],
): Family[] {
  if (!index.categories.length) return index.families;
  return index.families.filter(
    (f) =>
      keep.includes(f.code) || index.categoriesOf(f.code).some((c) => c.active),
  );
}

/** O nome da Família no idioma pedido (sem tradução, o do cadastro). */
export const familyLabel = (family: FamilyNames, locale: string): string =>
  (locale === "en" ? family.nameEn : locale === "zh" ? family.nameZh : null) ||
  family.name;
