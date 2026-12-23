import "server-only";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { countryKey, countryName } from "@/lib/order-terms";
import { SANKHYA_SUPPLIER_TYPES } from "@/lib/sankhya-supplier";
import { familyCodeOf } from "@/lib/party-families";
import { hiddenBookingProductIds } from "./booking-visibility";
import { familyIndex } from "./families";
import { listGroupCategories } from "./product-families";
import { sankhyaProductSuppliers } from "./sankhya-product-suppliers";
import {
  sankhyaFamiliesByProduct,
  sankhyaProductGroups,
} from "./sankhya-product-families";

/*
 * País de origem e grupo de produto da Nova solicitação (dono, 15/11/2026;
 * docs/ORDER_TERMS.md): o vendedor escolhe o país e depois o grupo, e só os
 * produtos daquele país e grupo entram no pedido.
 *
 * - Grupo de produto = a Família do portal (dono, 23/12/2026;
 *   docs/PARTNER_FAMILIES.md), que agrega as Categorias do grupo: o PRIMEIRO
 *   nível da árvore de grupos do Sankhya (TGFGRU.GRAU = 1; técnico do
 *   Sankhya, 15/11/2026), de cada produto pelo DbExplorer
 *   (sankhya-product-families.ts). Sem ele: a raiz da árvore da linha; sem a
 *   árvore, a categoria gravada na linha.
 * - País de origem = o país do fornecedor do produto: o fornecedor do
 *   cadastro (`supplierId`) ou, sem ele, o fornecedor que veio do Sankhya
 *   (`sankhyaRefs.CODPARCFORN` → parceiro com esse código). Sem nenhum dos
 *   dois, o produto não tem país e não é vendido por aqui (dono,
 *   15/11/2026): não aparece na lista nem na busca.
 *
 * O índice (produto → país e grupo) é lido do banco e guardado por alguns
 * minutos por instância: são ~14 mil produtos e ~6 mil fornecedores.
 */

export interface OriginCountry {
  key: string;
  name: string;
  products: number;
}

export interface OriginGroup {
  /** Código da Família; "ln:<id da linha>" na linha sem Categoria do grupo. */
  id: string;
  name: string;
  products: number;
}

export interface ProductOrigin {
  country: string;
  lineId: string;
  family: string;
}

/**
 * Os níveis dentro da Família: Categoria do grupo (dono, 23/12/2026), Grupo,
 * Sub grupo e Coleção do grupo.
 */
export const BROWSE_LEVELS = 4;
export type BrowseLevels = [
  string | null,
  string | null,
  string | null,
  string | null,
];

interface ProductFace {
  name: string;
  sku: string | null;
  photoId: string | null;
  /** Chaves ("lv:<NOME>") de Categoria do grupo, Grupo, Sub grupo e Coleção. */
  levels: BrowseLevels;
}

/** Categoria do grupo (o 1º nível da árvore do Sankhya). */
interface OriginCategory {
  code: string;
  name: string;
}

interface BaseOrigin {
  country: string;
  lineId: string;
  category: OriginCategory | null;
}

/** O que vem do banco e do Sankhya, guardado por alguns minutos. */
interface BaseIndex {
  at: number;
  /** produto → país, linha e Categoria do grupo */
  byProduct: Map<string, BaseOrigin>;
  countryNames: Map<string, string>;
  /** linha → Categoria do grupo */
  lineCategory: Map<string, OriginCategory | null>;
  /** linha → nome */
  lineNames: Map<string, string>;
  /** CODPROD do Sankhya → produto do portal */
  byCode: Map<string, string>;
  /** produto → nome, SKU, foto e os níveis dentro da Família */
  faces: Map<string, ProductFace>;
  /** chave do nível → nome */
  levelNames: Map<string, string>;
}

/** Com a Família de cada produto, pelo mapeamento de agora. */
interface OriginIndex extends Omit<BaseIndex, "byProduct"> {
  /** produto → país, linha e Família */
  byProduct: Map<string, ProductOrigin>;
  /** Família → nome e as linhas dela */
  families: Map<string, { name: string; lineIds: Set<string> }>;
  /** linha → Família */
  lineFamily: Map<string, string>;
}

const TTL_MS = 10 * 60 * 1000;

/**
 * Chave de um nível da árvore pelo nome: sem acento, sem caixa e só letras e números
 * ("Utilidades Domésticas" e "UTILIDADES DOMESTICAS" = "fm:UTILIDADES_DOMESTICAS").
 */
export function familyKey(name: string | null | undefined): string | null {
  const slug = (name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return slug ? `fm:${slug}` : null;
}

let cached: BaseIndex | null = null;
let pending: Promise<BaseIndex> | null = null;
let mapped: { base: BaseIndex; mapping: string; index: OriginIndex } | null =
  null;

/** Para testes: esquece o índice. */
export function resetOriginIndex() {
  cached = null;
  pending = null;
  mapped = null;
}

async function buildIndex(): Promise<BaseIndex> {
  const store = getStore();
  const [products, suppliers, hidden, lines, groups] = await Promise.all([
    listColumns(
      store,
      "products",
      [
        "lineId",
        "supplierId",
        "sankhyaRefs",
        "sankhyaCode",
        "name",
        "sku",
        "primaryPhotoDocumentId",
      ],
      {
        filter: { active: true },
        jsonKeys: { sankhyaRefs: ["CODPARCFORN"] },
      },
    ),
    // Todos os tipos do lado do fornecedor (06/12/2026): desde a
    // classificação de 03/12/2026 a maioria é Trading ou Factory, e só com o
    // tipo "Fornecedor" quase todo produto ficava sem país (a China caiu de
    // mais de 10 mil produtos para uns 460).
    listColumns(store, "parties", ["country", "sankhyaCode"], {
      filter: { type: [...SANKHYA_SUPPLIER_TYPES] },
    }),
    hiddenBookingProductIds(),
    listColumns(store, "product_lines", ["name", "sankhyaCode", "familyCode"]),
    sankhyaProductGroups(),
  ]);
  // Categoria do grupo de cada produto pelo Sankhya: o 1º nível da árvore
  // (técnico do Sankhya, 15/11/2026). Vale por cima da categoria da linha.
  const productCategories = await sankhyaFamiliesByProduct();
  // Categoria do grupo de cada linha (quando o produto não tem a dele pelo
  // Sankhya): a raiz da árvore de grupos da linha (o 1º nível, GRAU = 1);
  // sem a árvore, a gravada na linha.
  const registry = new Map(
    (await listGroupCategories({ includeInactive: true })).map((c) => [
      c.code,
      c.name,
    ]),
  );
  const lineCategory = new Map<string, OriginCategory | null>();
  const lineNames = new Map<string, string>();
  for (const l of lines) {
    lineNames.set(l.id, l.name);
    const code = familyCodeOf(l.sankhyaCode, groups) ?? l.familyCode ?? null;
    lineCategory.set(
      l.id,
      code
        ? { code, name: groups.get(code)?.name ?? registry.get(code) ?? code }
        : null,
    );
  }
  const categoryOf = (p: {
    lineId: string;
    sankhyaCode?: string | null;
  }): OriginCategory | null => {
    const own = p.sankhyaCode
      ? productCategories.get(String(Number(p.sankhyaCode)))
      : null;
    return own
      ? { code: own.code, name: own.name }
      : (lineCategory.get(p.lineId) ?? null);
  };
  const supplierCountry = new Map<string, string>();
  const bySankhya = new Map<string, string>();
  const countryNames = new Map<string, string>();
  for (const s of suppliers) {
    const key = countryKey(s.country);
    if (!key) continue;
    if (!countryNames.has(key)) countryNames.set(key, countryName(s.country));
    supplierCountry.set(s.id, key);
    if (s.sankhyaCode) bySankhya.set(String(s.sankhyaCode), key);
  }
  const byProduct = new Map<string, BaseOrigin>();
  // Sem fornecedor no portal: o fornecedor do produto no Sankhya
  // (TGFPRO.CODPARCFORN), lido pela API enquanto a carga não grava no banco
  // (dono, 15/11/2026). Sem o Sankhya, esses produtos ficam sem país.
  const missing = products.filter(
    (p) =>
      !hidden.has(p.id) &&
      !p.supplierId &&
      p.sankhyaRefs?.CODPARCFORN == null &&
      p.sankhyaCode,
  );
  const fromApi = missing.length
    ? await sankhyaProductSuppliers()
    : new Map<string, string>();
  // Fornecedor do Sankhya que não está como "fornecedor" no portal (o
  // parceiro pode ter vindo como outro tipo): o país pelo código dele.
  const unknownCodes = [
    ...new Set(
      missing
        .map((p) => fromApi.get(String(p.sankhyaCode)))
        .filter((c): c is string => !!c && !bySankhya.has(c)),
    ),
  ];
  for (let i = 0; i < unknownCodes.length; i += 500) {
    const others = await listColumns(
      store,
      "parties",
      ["country", "sankhyaCode"],
      {
        filter: { sankhyaCode: unknownCodes.slice(i, i + 500) },
      },
    );
    for (const o of others) {
      const key = countryKey(o.country);
      if (!key || !o.sankhyaCode) continue;
      if (!countryNames.has(key)) countryNames.set(key, countryName(o.country));
      bySankhya.set(String(o.sankhyaCode), key);
    }
  }
  for (const p of products) {
    if (hidden.has(p.id)) continue;
    const forn =
      p.sankhyaRefs?.CODPARCFORN ??
      (p.sankhyaCode ? fromApi.get(String(p.sankhyaCode)) : undefined);
    const country =
      (p.supplierId ? supplierCountry.get(p.supplierId) : undefined) ??
      (forn != null ? bySankhya.get(String(forn)) : undefined) ??
      "";
    byProduct.set(p.id, {
      country,
      lineId: p.lineId,
      category: categoryOf(p),
    });
  }
  // Categoria do grupo, Grupo, Sub grupo e Coleção do grupo de cada produto
  // (seletor de produtos; docs/ORDER_TERMS.md 11.5): sobe na árvore do grupo
  // do produto (ou da linha) até a categoria e fica com ela e os 3 níveis
  // logo abaixo. Mesmo nome no mesmo nível = um só.
  const levelNames = new Map<string, string>();
  const lineCode = new Map(
    lines.map((l) => [
      l.id,
      l.sankhyaCode ? String(Number(l.sankhyaCode)) : null,
    ]),
  );
  const faces = new Map<string, ProductFace>();
  for (const p of products) {
    if (!byProduct.has(p.id)) continue;
    const own = p.sankhyaCode
      ? productCategories.get(String(Number(p.sankhyaCode)))
      : null;
    const chain = groupChain(
      groups,
      own?.group ?? lineCode.get(p.lineId) ?? null,
      own?.code ?? null,
    );
    const levels: BrowseLevels = [null, null, null, null];
    // A categoria no 1º lugar, mesmo desconhecida, para não deslocar os outros.
    const names = [byProduct.get(p.id)!.category?.name ?? "", ...chain];
    names.slice(0, BROWSE_LEVELS).forEach((name, i) => {
      const key = familyKey(name)?.replace(/^fm:/, "lv:") ?? null;
      if (!key) return;
      if (!levelNames.has(key)) levelNames.set(key, name);
      levels[i] = key;
    });
    faces.set(p.id, {
      name: p.name ?? "",
      sku: p.sku ?? null,
      photoId: p.primaryPhotoDocumentId ?? null,
      levels,
    });
  }
  const byCode = new Map<string, string>();
  for (const p of products)
    if (p.sankhyaCode && byProduct.has(p.id))
      byCode.set(String(Number(p.sankhyaCode)), p.id);
  return {
    at: Date.now(),
    byProduct,
    countryNames,
    lineCategory,
    lineNames,
    byCode,
    faces,
    levelNames,
  };
}

/**
 * Os nomes dos grupos entre a família (fora) e o grupo do produto, de cima
 * para baixo. Sem a família conhecida, a raiz da árvore faz o papel dela.
 */
function groupChain(
  groups: Map<string, { name: string; parent: string | null }>,
  leaf: string | null,
  familyCode: string | null,
): string[] {
  const up: string[] = [];
  let at = leaf;
  let reached = false;
  for (let i = 0; at && i < 10; i++) {
    if (at === familyCode) {
      reached = true;
      break;
    }
    const g = groups.get(at);
    if (!g) return [];
    up.push(g.name);
    at = g.parent;
  }
  // Sem a família pelo código: o último da subida é a raiz (a família).
  if (!reached) up.pop();
  return up.reverse();
}

async function baseIndex(): Promise<BaseIndex> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached;
  pending ??= buildIndex().finally(() => {
    pending = null;
  });
  cached = await pending;
  return cached;
}

/**
 * O índice com a Família de cada produto. O mapeamento é lido a cada
 * consulta (são poucas linhas): mudou em /app/registry/family, vale na hora,
 * em todas as instâncias, sem refazer a leitura dos produtos.
 */
async function originIndex(): Promise<OriginIndex> {
  const [base, registry] = await Promise.all([baseIndex(), familyIndex()]);
  const mapping = JSON.stringify([
    registry.families.map((f) => [
      f.code,
      f.name,
      registry.categoriesOf(f.code).map((c) => c.code),
    ]),
    registry.categories
      .filter((c) => registry.isUnused(c.code))
      .map((c) => c.code),
  ]);
  if (mapped?.base === base && mapped.mapping === mapping) return mapped.index;
  const familyOf = (category: OriginCategory | null, lineId: string) =>
    registry.familyOf(category?.code) ?? `ln:${lineId}`;
  const byProduct = new Map<string, ProductOrigin>();
  const families: OriginIndex["families"] = new Map();
  for (const [id, { country, lineId, category }] of base.byProduct) {
    // "-" no mapeamento: fora das escolhas, como o produto inativo.
    if (registry.isUnused(category?.code)) continue;
    const key = familyOf(category, lineId);
    byProduct.set(id, { country, lineId, family: key });
    const family = families.get(key) ?? {
      name: category
        ? registry.nameOf(key)
        : (base.lineNames.get(lineId) ?? ""),
      lineIds: new Set<string>(),
    };
    // As linhas da família (a busca filtra por elas no banco).
    family.lineIds.add(lineId);
    families.set(key, family);
  }
  const lineFamily = new Map(
    [...base.lineCategory]
      .filter(([, category]) => !registry.isUnused(category?.code))
      .map(([id, category]) => [id, familyOf(category, id)]),
  );
  const index = { ...base, byProduct, families, lineFamily };
  mapped = { base, mapping, index };
  return index;
}

/** País e grupo de um produto do catálogo (nulo = fora do catálogo). */
export async function productOrigin(
  productId: string,
): Promise<ProductOrigin | null> {
  const index = await originIndex();
  const hit = index.byProduct.get(productId);
  if (hit) return hit;
  // Produto novo depois do índice: lê na hora.
  const store = getStore();
  const product = await store.get("products", productId);
  if (!product) return null;
  const supplier = product.supplierId
    ? await store.get("parties", product.supplierId)
    : null;
  return {
    country: countryKey(supplier?.country),
    lineId: product.lineId,
    family: index.lineFamily.get(product.lineId) ?? `ln:${product.lineId}`,
  };
}

/**
 * Os países de origem dos produtos do catálogo. Produto sem país não é
 * vendido (dono, 15/11/2026): fica fora da lista e da busca do pedido.
 */
export async function originCountries(): Promise<OriginCountry[]> {
  const index = await originIndex();
  const counts = new Map<string, number>();
  for (const { country } of index.byProduct.values())
    if (country) counts.set(country, (counts.get(country) ?? 0) + 1);
  return [...counts.entries()]
    .map(([key, products]) => ({
      key,
      name: key ? (index.countryNames.get(key) ?? key) : "",
      products,
    }))
    .sort((a, b) =>
      !a.key ? 1 : !b.key ? -1 : a.name.localeCompare(b.name, "pt"),
    );
}

/** As famílias com produto do catálogo no país escolhido. */
export async function originGroups(country: string): Promise<OriginGroup[]> {
  if (!country) return [];
  const index = await originIndex();
  const counts = new Map<string, number>();
  for (const o of index.byProduct.values())
    if (o.country === country)
      counts.set(o.family, (counts.get(o.family) ?? 0) + 1);
  return [...counts.entries()]
    .map(([id, products]) => ({
      id,
      name: index.families.get(id)?.name ?? id,
      products,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt"));
}

/** Nome e linhas de uma família (nulo = não existe). */
export async function originFamily(
  key: string,
): Promise<{ name: string; lineIds: string[] } | null> {
  const family = (await originIndex()).families.get(key);
  return family ? { name: family.name, lineIds: [...family.lineIds] } : null;
}

/** O nome do país (chave) como a tela mostra; "" = não informado. */
export async function originCountryName(key: string): Promise<string> {
  if (!key) return "";
  return (await originIndex()).countryNames.get(key) ?? key;
}

/** Os produtos (ids) do país e da família escolhidos: para filtrar a busca. */
export async function productIdsOfOrigin(
  country: string,
  family: string,
): Promise<Set<string>> {
  const ids = new Set<string>();
  if (!country) return ids;
  const index = await originIndex();
  for (const [id, o] of index.byProduct)
    if (o.country === country && o.family === family) ids.add(id);
  return ids;
}

/**
 * Produto do portal, país e família de cada código do Sankhya (CODPROD),
 * para o histórico de compras do cliente (docs/ORDER_TERMS.md seção 10):
 * só os do catálogo (ativos, fora do Booking).
 */
export async function originsByCode(
  codes: Array<number | null>,
): Promise<Map<number, ProductOrigin & { productId: string }>> {
  const index = await originIndex();
  const out = new Map<number, ProductOrigin & { productId: string }>();
  for (const code of codes) {
    if (code === null || out.has(code)) continue;
    const productId = index.byCode.get(String(code));
    const origin = productId ? index.byProduct.get(productId) : null;
    if (productId && origin) out.set(code, { ...origin, productId });
  }
  return out;
}

/** Um filtro "visto" (dono, 15/11/2026): as escolhas dos quatro níveis. */
export type BrowseCombo = BrowseLevels;

export interface BrowseFacetOption {
  key: string;
  name: string;
  products: number;
  /** Quantos destes já entraram num filtro marcado como visto. */
  seen: number;
}

export interface BrowseResult {
  facets: BrowseFacetOption[][];
  items: Array<{
    id: string;
    name: string;
    sku: string | null;
    photoId: string | null;
    seen: boolean;
  }>;
  total: number;
  page: number;
  pages: number;
  /** A família inteira: produtos e quantos já foram vistos. */
  family: { products: number; seen: number };
}

const comboMatches = (combo: BrowseCombo, levels: BrowseLevels) =>
  combo.every((v, i) => !v || levels[i] === v);

/**
 * Seletor de produtos da Nova solicitação (dono, 15/11/2026;
 * docs/ORDER_TERMS.md 11.5): os produtos do país e da família do pedido,
 * filtrados por Categoria do grupo, Grupo, Sub grupo e Coleção do grupo. As
 * categorias são só as da Família escolhida. Cada filtro mostra as
 * opções que sobram com os outros (as contas andam juntas) e quantos
 * produtos de cada uma já foram vistos (filtros marcados como vistos).
 */
export async function browseOrigin(input: {
  country: string;
  family: string;
  filters: BrowseLevels;
  seen: BrowseCombo[];
  page: number;
  perPage: number;
}): Promise<BrowseResult> {
  const index = await originIndex();
  const inFamily: Array<[string, ProductFace]> = [];
  for (const [id, o] of index.byProduct) {
    if (o.country !== input.country || o.family !== input.family) continue;
    const face = index.faces.get(id);
    if (face) inFamily.push([id, face]);
  }
  const seenIds = new Set(
    inFamily
      .filter(([, f]) => input.seen.some((c) => comboMatches(c, f.levels)))
      .map(([id]) => id),
  );
  const facets: BrowseFacetOption[][] = [];
  for (let level = 0; level < BROWSE_LEVELS; level++) {
    const counts = new Map<string, { products: number; seen: number }>();
    for (const [id, f] of inFamily) {
      const key = f.levels[level];
      if (!key) continue;
      // As outras escolhas valem; a deste nível, não (para trocar).
      const others = input.filters.every(
        (v, i) => i === level || !v || f.levels[i] === v,
      );
      if (!others) continue;
      const c = counts.get(key) ?? { products: 0, seen: 0 };
      c.products++;
      if (seenIds.has(id)) c.seen++;
      counts.set(key, c);
    }
    facets.push(
      [...counts.entries()]
        .map(([key, c]) => ({
          key,
          name: index.levelNames.get(key) ?? key,
          ...c,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt")),
    );
  }
  const matching = inFamily
    .filter(([, f]) => comboMatches(input.filters, f.levels))
    .sort(
      ([a, fa], [b, fb]) =>
        fa.name.localeCompare(fb.name, "pt") || a.localeCompare(b),
    );
  const pages = Math.max(1, Math.ceil(matching.length / input.perPage));
  const page = Math.min(Math.max(1, input.page), pages);
  return {
    facets,
    items: matching
      .slice((page - 1) * input.perPage, page * input.perPage)
      .map(([id, f]) => ({
        id,
        name: f.name,
        sku: f.sku,
        photoId: f.photoId,
        seen: seenIds.has(id),
      })),
    total: matching.length,
    page,
    pages,
    family: { products: inFamily.length, seen: seenIds.size },
  };
}

/**
 * Os produtos com foto, para a busca por foto (docs/WANTED_PRODUCTS.md): os
 * do país e da família ou, sem eles (tela do cliente), o catálogo inteiro.
 */
export async function photoFacesOfOrigin(
  origin: { country: string; family: string } | null,
): Promise<
  {
    id: string;
    name: string;
    sku: string | null;
    photoId: string;
    /** Nome da família (a busca no catálogo inteiro começa por ela). */
    family: string;
  }[]
> {
  const index = await originIndex();
  const out = [];
  for (const [id, o] of index.byProduct) {
    if (origin && (o.country !== origin.country || o.family !== origin.family))
      continue;
    const face = index.faces.get(id);
    if (face?.photoId)
      out.push({
        id,
        name: face.name,
        sku: face.sku,
        photoId: face.photoId,
        family: index.families.get(o.family)?.name ?? "",
      });
  }
  return out;
}
