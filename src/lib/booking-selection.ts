import type {
  BookingItem,
  BookingLotStatus,
  SelectionGroup,
} from "@/lib/db/schema";
import { itemKeywords, searchWords } from "@/lib/supplier-requests";
import { supplierKey } from "@/lib/booking-lots";

/*
 * Seleção de itens (docs/SUPPLIER_REQUESTS.md, "Abas Itens e Seleção"):
 * filtros dos bookings e blocos sugeridos de itens parecidos. Regras puras.
 */

/** Status que entram na seleção; o cancelado só quando pedido no filtro. */
export const SELECTION_STATUSES: BookingLotStatus[] = [
  "draft",
  "closed",
  "in_progress",
  "done",
  "cancelled",
];
export const DEFAULT_SELECTION_STATUSES: BookingLotStatus[] = [
  "draft",
  "closed",
  "in_progress",
  "done",
];

/**
 * Books fechados (dono, 26/11/2026): as abas Itens e Blocos Sugeridos
 * mostram só os itens ainda não trabalhados dos books fechados (fechado, em
 * andamento ou concluído), sem o filtro de status.
 */
export const CLOSED_SELECTION_STATUSES: BookingLotStatus[] = [
  "closed",
  "in_progress",
  "done",
];

/** Itens num grupo para comparar (o endereço leva os ids). */
export const GROUP_MAX = 60;

export interface SelectionFilters {
  /** Vazio: os padrões (todos menos cancelado). */
  statuses: BookingLotStatus[];
  /** AAAA-MM-DD, inclusive. */
  from: string | null;
  to: string | null;
  /**
   * Fornecedor = o Supplier do book (dono, 25/11/2026): o nome, comparado
   * sem pontuação nem "Co., Ltd." (`supplierKey`). Não é a fábrica.
   */
  supplierId: string | null;
  /** Cidade do fornecedor (origem do booking). */
  origin: string | null;
  /**
   * Nº do book (dono, 26/11/2026): para trabalhar um book inteiro. Nulo:
   * todos. Ausente nos filtros de antes.
   */
  lotNumber?: number | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Lê os filtros do endereço, descartando o que não vale. */
export function parseSelectionFilters(
  query: Record<string, string | string[] | undefined>,
): SelectionFilters {
  const list = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v : v ? [v] : []).flatMap((s) => s.split(","));
  const one = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 200) || null;
  const statuses = list(query.status).filter((s): s is BookingLotStatus =>
    (SELECTION_STATUSES as string[]).includes(s),
  );
  const day = (v: string | string[] | undefined) => {
    const s = one(v);
    return s && DAY.test(s) ? s : null;
  };
  let from = day(query.from);
  let to = day(query.to);
  if (from && to && from > to) [from, to] = [to, from];
  const book = one(query.book);
  const lotNumber = book && /^\d{1,9}$/.test(book) ? Number(book) : null;
  return {
    statuses: [...new Set(statuses)],
    from,
    to,
    supplierId: one(query.supplier),
    origin: one(query.origin),
    lotNumber,
  };
}

/**
 * Abas da Seleção de itens, nesta ordem (dono, 26/11/2026; antes, 14/11/2026,
 * a Seleção vinha em segundo): Itens → Blocos Sugeridos → Seleção → Com
 * Solicitação Aberta. Cada aba mostra só o conteúdo dela.
 */
export const SELECTION_TABS = [
  "items",
  "blocks",
  "selection",
  "requested",
  // Recusados (dono, 08/12/2026): os itens recusados, com "Voltar para a
  // seleção".
  "refused",
] as const;
export type SelectionTab = (typeof SELECTION_TABS)[number];

/**
 * Medidas do item na tabela, uma coluna cada (dono, 18/11/2026;
 * docs/SUPPLIER_REQUESTS.md, "Medidas em três colunas"), na ordem da
 * planilha do Book (SIZE (CM) LENGTH, WIDTH, HEIGHT) e do cadastro do
 * produto: Comprimento = `lengthCm`, Largura = `widthCm`, Altura =
 * `heightCm`. Cada coluna lê o seu campo; nada é separado de texto.
 */
export const SELECTION_DIMENSIONS = [
  { key: "length", field: "lengthCm" },
  { key: "width", field: "widthCm" },
  { key: "height", field: "heightCm" },
] as const satisfies ReadonlyArray<{
  key: string;
  field: keyof Pick<BookingItem, "lengthCm" | "widthCm" | "heightCm">;
}>;

/**
 * Medida em cm com as casas gravadas (8,3; 20,125; 7), no separador decimal
 * do idioma da tela (vírgula em português). Sem valor: "—", que a ordenação
 * da tabela deixa sempre no fim.
 */
export function formatMeasure(
  value: number | null | undefined,
  intl: string,
): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toLocaleString(intl, {
    maximumFractionDigits: storedDecimals(value),
  });
}

/**
 * Casas decimais do número como foi gravado (a escrita mais curta dele, que
 * é a digitada: "8.3" → 1). Teto de 10 casas: além disso, em cm, é resto de
 * conta com ponto flutuante (0,1 + 0,2), não precisão digitada.
 */
export function storedDecimals(value: number): number {
  const [digits, exponent = "0"] = String(Math.abs(value)).split("e");
  const decimals = (digits.split(".")[1] ?? "").length - Number(exponent);
  return Math.min(10, Math.max(0, decimals));
}

/** A aba do endereço (`tab=`); sem ela, ou com um valor que não existe, Itens. */
export function parseSelectionTab(
  v: string | string[] | undefined,
): SelectionTab {
  const one = Array.isArray(v) ? v[0] : v;
  return SELECTION_TABS.find((k) => k === one) ?? "items";
}

/** Os ids de um grupo (`ids=a,b,c`), sem repetição, até GROUP_MAX. */
export function parseGroupIds(v: string | string[] | undefined): string[] {
  const raw = (Array.isArray(v) ? v.join(",") : (v ?? "")).split(",");
  return [
    ...new Set(
      raw.map((s) => s.trim()).filter((s) => /^[A-Za-z0-9_-]{1,64}$/.test(s)),
    ),
  ].slice(0, GROUP_MAX);
}

export interface LotForFilter {
  status: BookingLotStatus;
  /** Nº do book (o filtro do book; ausente: não filtra por ele). */
  number?: number;
  bookingDate: string | null;
  /** O Supplier do book (`bookSupplierLabel`). */
  supplier: string | null;
  origin: string | null;
}

/**
 * O Supplier do book (dono, 25/11/2026: na Seleção de itens o fornecedor é
 * sempre ele): o "Supplier" digitado na importação (`supplierName`) ou, sem
 * ele, o nome do parceiro responsável (`partnerId`). Vazio: sem Supplier.
 */
export function bookSupplierLabel(
  lot: { supplierName?: string | null },
  partnerName?: string | null,
): string {
  return (
    (lot.supplierName ?? "").replace(/\s+/g, " ").trim() ||
    (partnerName ?? "").trim()
  );
}

/** Chave do Supplier para o filtro e a contagem (sem pontuação nem "Ltd."). */
export function supplierFilterKey(name: string | null | undefined): string {
  return supplierKey(name) || (name ?? "").trim().toLowerCase();
}

/** O booking passa nos filtros (status, intervalo de datas, fornecedor, origem)? */
export function lotMatchesFilters(
  lot: LotForFilter,
  f: SelectionFilters,
): boolean {
  const statuses = f.statuses.length ? f.statuses : DEFAULT_SELECTION_STATUSES;
  if (!statuses.includes(lot.status)) return false;
  const day = lot.bookingDate ? lot.bookingDate.slice(0, 10) : null;
  if (f.from && (!day || day < f.from)) return false;
  if (f.to && (!day || day > f.to)) return false;
  if (
    f.supplierId &&
    supplierFilterKey(lot.supplier) !== supplierFilterKey(f.supplierId)
  )
    return false;
  if (f.origin && fold(lot.origin ?? "") !== fold(f.origin)) return false;
  if (f.lotNumber && lot.number !== undefined && lot.number !== f.lotNumber)
    return false;
  return true;
}

const fold = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Os filtros como parâmetros do endereço (para links que os mantêm). */
export function filtersToParams(f: SelectionFilters, q = ""): URLSearchParams {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  for (const s of f.statuses) p.append("status", s);
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (f.supplierId) p.set("supplier", f.supplierId);
  if (f.origin) p.set("origin", f.origin);
  if (f.lotNumber) p.set("book", String(f.lotNumber));
  return p;
}

export interface BlockInput {
  item: Pick<BookingItem, "id" | "description" | "productName">;
  /** O Supplier do book (a contagem de fornecedores do bloco). */
  supplierId: string | null;
}

export interface SelectionBlock {
  /** Palavras que os itens têm em comum (o nome do bloco). */
  label: string[];
  ids: string[];
  suppliers: number;
}

/** Palavra em mais itens do que isso não liga itens (ex.: "cup" em tudo). */
const COMMON_LIMIT = 400;

/**
 * Blocos de itens parecidos pelo nome: dois itens ficam juntos quando as
 * palavras significativas se parecem (Jaccard ≥ `threshold`), e a ligação é
 * transitiva. Só blocos com 2 ou mais itens; primeiro os com mais
 * fornecedores, depois os maiores.
 */
export function suggestBlocks(
  rows: BlockInput[],
  { threshold = 0.5, max = 60 }: { threshold?: number; max?: number } = {},
): SelectionBlock[] {
  const words = rows.map((r) => new Set(itemKeywords(r.item)));
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const byWord = new Map<string, number[]>();
  words.forEach((set, i) => {
    for (const w of set) {
      const list = byWord.get(w) ?? [];
      list.push(i);
      byWord.set(w, list);
    }
  });
  const seen = new Set<string>();
  for (const list of byWord.values()) {
    if (list.length < 2 || list.length > COMMON_LIMIT) continue;
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        const i = list[a];
        const j = list[b];
        const key = `${i}:${j}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (find(i) === find(j)) continue;
        if (jaccard(words[i], words[j]) >= threshold) parent[find(i)] = find(j);
      }
  }
  const groups = new Map<number, number[]>();
  rows.forEach((_, i) => {
    if (!words[i].size) return;
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), i]);
  });
  const blocks: SelectionBlock[] = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const firstWords = itemKeywords(rows[members[0]].item);
    const order = (w: string) => {
      const i = firstWords.indexOf(w);
      return i < 0 ? 999 : i;
    };
    const count = new Map<string, number>();
    for (const i of members)
      for (const w of words[i]) count.set(w, (count.get(w) ?? 0) + 1);
    const label = [...count.entries()]
      .filter(([, n]) => n >= Math.ceil(members.length / 2))
      // Mais frequentes primeiro; empate na ordem da descrição do 1º item.
      .sort((x, y) => y[1] - x[1] || order(x[0]) - order(y[0]))
      .slice(0, 3)
      .map(([w]) => w);
    blocks.push({
      label,
      ids: members.map((i) => rows[i].item.id),
      suppliers: new Set(
        members.map((i) => rows[i].supplierId ?? `?${rows[i].item.id}`),
      ).size,
    });
  }
  return blocks
    .sort(
      (a, b) =>
        b.suppliers - a.suppliers ||
        b.ids.length - a.ids.length ||
        a.label.join(" ").localeCompare(b.label.join(" ")),
    )
    .slice(0, max);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * Sugestões da busca (autocompletar): valores distintos dos campos dos
 * itens mostrados (descrição, código, material, fornecedor, origem...).
 */
export function searchSuggestions(
  values: Array<string | null | undefined>,
  max = 400,
): string[] {
  const out = new Map<string, string>();
  for (const v of values) {
    const s = (v ?? "").trim();
    if (s.length < 2 || s.length > 120) continue;
    const key = searchWords(s).join(" ");
    if (key && !out.has(key)) out.set(key, s);
    if (out.size >= max) break;
  }
  return [...out.values()].sort((a, b) => a.localeCompare(b, "pt"));
}

/**
 * A escolha gravada de um bloco: o grupo cujo ganhador está no bloco. Com
 * mais de um, vale a que ainda não virou solicitação e, entre iguais, a mais
 * nova.
 */
export function groupForBlock<
  G extends Pick<SelectionGroup, "chosenItemId" | "status" | "updatedAt">,
>(blockIds: string[], groups: G[]): G | null {
  const ids = new Set(blockIds);
  return (
    groups
      .filter((g) => ids.has(g.chosenItemId))
      .sort(
        (a, b) =>
          Number(b.status === "saved") - Number(a.status === "saved") ||
          b.updatedAt.localeCompare(a.updatedAt),
      )[0] ?? null
  );
}

/**
 * Os itens comparados que não ganharam, na ordem dada: os que `find` acha e
 * quantos não existem mais (ex.: item apagado do book). O ganhador nunca
 * entra, e um id repetido conta uma vez só.
 */
export function otherGroupItems<T>(
  ids: string[],
  chosenId: string,
  find: (id: string) => T | null | undefined,
): { rows: T[]; missing: number } {
  const rows: T[] = [];
  let missing = 0;
  for (const id of new Set(ids)) {
    if (id === chosenId) continue;
    const row = find(id);
    if (row) rows.push(row);
    else missing++;
  }
  return { rows, missing };
}
