import {
  SHEET_CURRENCIES,
  SHEET_INCOTERMS,
  type BookingItem,
  type BookingLot,
  type BookingLotStatus,
  type Party,
} from "@/lib/db/schema";
import type { ReactNode } from "react";
import { parseNumberInput } from "@/lib/number-input";
import type { StepTouchPlain } from "@/components/step-touch-plain";
import type { Completion } from "@/lib/completion";
import type { TurnParty } from "@/lib/turn";

/*
 * Booking por planilha (docs/BOOKING.md, "Booking por planilha"): regras
 * puras, sem banco. O booking é a planilha de um fornecedor; os itens são as
 * linhas dela e não são produtos do cadastro.
 */

/**
 * Campos do item que o booking exige para fechar (os com * na planilha).
 * Sem o INNER (peças por caixa inner): opcional desde 16/11/2026 (dono);
 * em branco fica sem valor (nulo, nunca zero) e não trava salvar, enviar
 * para conferência nem fechar. Preenchido, segue as regras de número.
 * Sem a Capacidade (ml ou tamanho): opcional desde 30/12/2026 (dono), porque
 * nem todo produto tem volume.
 */
export const BOOKING_ITEM_REQUIRED = [
  "incoterm",
  "currency",
  "price",
  "masterCartonQty",
  "netWeightPcKg",
  "grossWeightPcKg",
  "cbmPerCarton",
  "lengthCm",
  "widthCm",
  "heightCm",
  "packageType",
  "material",
  "moq",
  // FUNCTION / BATTERY / 110 / 220: obrigatório desde 10/12/2026 (dono).
  "powerDetail",
  // NCM: por aproximação com o cadastro ou preenchido pelo despachante.
  "ncm",
] as const satisfies readonly (keyof BookingItem)[];
export type BookingItemRequiredField = (typeof BOOKING_ITEM_REQUIRED)[number];

const TEXT_FIELDS = {
  itemNumber: 40,
  factoryItemCode: 60,
  productName: 160,
  description: 2000,
  packageType: 120,
  material: 200,
  colorAssortment: 200,
  powerDetail: 60,
  purchaseSchedule: 80,
  departureIntervalDays: 40,
} as const;
const INT_FIELDS = [
  "masterCartonQty",
  "innerQty",
  "moq",
  "purchaseQty",
  "plannedQty",
] as const;
/** Campos decimais do item (os demais números são inteiros). */
export const DECIMAL_FIELDS = [
  "price",
  "netWeightPcKg",
  "grossWeightPcKg",
  "cbmPerCarton",
  "lengthCm",
  "widthCm",
  "heightCm",
  "capacityMl",
] as const;

type TextField = keyof typeof TEXT_FIELDS;
type IntField = (typeof INT_FIELDS)[number];
type DecimalField = (typeof DECIMAL_FIELDS)[number];

/** Campos do item que a tela edita, na ordem da planilha do booking. */
export const BOOKING_ITEM_FIELDS = [
  "itemNumber",
  "factoryItemCode",
  "description",
  "incoterm",
  "currency",
  "price",
  "masterCartonQty",
  "innerQty",
  "netWeightPcKg",
  "grossWeightPcKg",
  "cbmPerCarton",
  "lengthCm",
  "widthCm",
  "heightCm",
  "capacityMl",
  "packageType",
  "material",
  "moq",
  "productName",
  "colorAssortment",
  "powerDetail",
  "purchaseSchedule",
  "departureIntervalDays",
  "purchaseQty",
  "plannedQty",
] as const satisfies readonly (
  TextField | IntField | DecimalField | "incoterm" | "currency"
)[];
export type BookingItemField = (typeof BOOKING_ITEM_FIELDS)[number];

export const isBookingItemField = (f: string): f is BookingItemField =>
  (BOOKING_ITEM_FIELDS as readonly string[]).includes(f);

export const isRequiredItemField = (f: string) =>
  (BOOKING_ITEM_REQUIRED as readonly string[]).includes(f);

/** Como o campo do item é digitado na tela: texto, número ou uma das listas. */
export const bookingItemFieldKind = (
  field: BookingItemField,
): "text" | "number" | "incoterm" | "currency" =>
  field === "incoterm"
    ? "incoterm"
    : field === "currency"
      ? "currency"
      : (INT_FIELDS as readonly string[]).includes(field) ||
          (DECIMAL_FIELDS as readonly string[]).includes(field)
        ? "number"
        : "text";

/** Teto dos números do item (peças e medidas absurdas são recusadas). */
const MAX_NUMBER = 1e9;

export class BookingItemValueError extends Error {
  constructor() {
    super("booking_item_invalid");
  }
}

/**
 * Valor digitado → valor do item. Vazio apaga (null). Número que não dá para
 * ler, zero ou negativo, ou incoterm/moeda fora da lista: recusa.
 */
export function readBookingItemValue(
  field: BookingItemField,
  raw: string,
): string | number | null {
  const value = raw.replace(/\s+/g, " ").trim();
  if (!value) return null;
  if (field === "incoterm") {
    const v = value.toUpperCase().replace(/[^A-Z]/g, "");
    const found = SHEET_INCOTERMS.find((i) => i === v);
    if (!found) throw new BookingItemValueError();
    return found;
  }
  if (field === "currency") {
    const v = value.toUpperCase();
    const code = v === "CNY" ? "RMB" : v === "US$" || v === "U$" ? "USD" : v;
    const found = SHEET_CURRENCIES.find((c) => c === code);
    if (!found) throw new BookingItemValueError();
    return found;
  }
  if (field in TEXT_FIELDS)
    return value.slice(0, TEXT_FIELDS[field as TextField]);
  const int = (INT_FIELDS as readonly string[]).includes(field);
  const n = parseNumberInput(value, { int });
  if (n === null || !Number.isFinite(n) || n <= 0 || n > MAX_NUMBER)
    throw new BookingItemValueError();
  return int ? Math.round(n) : n;
}

const filled = (v: unknown) =>
  v !== null && v !== undefined && !(typeof v === "string" && !v.trim());

/* ------------------------------------------------------------------------ */
/* Capacidade: mililitros ou, quando o produto não tem volume, o tamanho      */
/* ------------------------------------------------------------------------ */

/*
 * A coluna "capacity" da planilha traz mililitros quando o produto tem
 * volume ("350", "350 ml", "1,5 L") e um tamanho quando não tem ("8X10",
 * "A4", como nos porta-retratos). O número fica em `capacityMl`; o texto,
 * em `sizeText` (o leitor da planilha já separa assim). A coluna da tela
 * mostra o que houver e aceita os dois (dono, 12/11/2026: a capacidade com
 * letras vinha da planilha e sumia da tela).
 */
type ItemCapacity = Pick<BookingItem, "capacityMl" | "sizeText">;

const VOLUME = /^([\d.,]+)\s*(ml|l)?$/i;

/** "350", "350 ml" → 350; "1,5 L" → 1500; texto ("8X10", "A4") → null. */
export function parseCapacityMl(raw: string): number | null {
  const m = VOLUME.exec(raw.replace(/\s+/g, " ").trim());
  if (!m) return null;
  const n = parseNumberInput(m[1]);
  if (n === null || !Number.isFinite(n)) return null;
  return (m[2] ?? "").toLowerCase() === "l" ? Math.round(n * 1000) : n;
}

/** O que a coluna Capacidade mostra: os mililitros ou o tamanho em texto. */
export const bookingCapacityShown = (
  item: Partial<ItemCapacity>,
): number | string | null =>
  typeof item.capacityMl === "number"
    ? item.capacityMl
    : filled(item.sizeText)
      ? (item.sizeText as string)
      : null;

/**
 * Valor digitado na coluna Capacidade → o que gravar. Número (com ou sem
 * "ml"/"L") vira mililitros; qualquer outro texto fica como tamanho; vazio
 * apaga. O tamanho só é trocado quando era ele que a coluna mostrava (um
 * tamanho que veio da coluna de medidas e estava guardado não se perde ao
 * digitar os mililitros).
 */
export function readBookingCapacity(
  raw: string,
  current: Partial<ItemCapacity>,
): ItemCapacity {
  const value = raw.replace(/\s+/g, " ").trim();
  const keptText =
    typeof current.capacityMl === "number" ? (current.sizeText ?? null) : null;
  if (!value) return { capacityMl: null, sizeText: keptText };
  if (VOLUME.test(value)) {
    const ml = parseCapacityMl(value);
    if (ml === null || ml <= 0 || ml > MAX_NUMBER)
      throw new BookingItemValueError();
    return { capacityMl: ml, sizeText: keptText };
  }
  return { capacityMl: null, sizeText: value.slice(0, 60) };
}

/* ------------------------------------------------------------------------ */
/* O que gravar: um campo (a célula) ou vários (o preenchimento em massa)    */
/* ------------------------------------------------------------------------ */

type PatchableItem = Pick<BookingItem, BookingItemField> &
  Partial<Pick<BookingItem, "sizeText">>;

/**
 * O que gravar no item para o valor digitado num campo: a mesma regra na
 * célula e no preenchimento em massa (dono, 16/11/2026). null quando nada
 * muda; valor que não dá para ler: BookingItemValueError.
 */
export function bookingItemPatch(
  item: PatchableItem,
  field: BookingItemField,
  raw: string,
): Partial<BookingItem> | null {
  const patch = bookingItemFieldPatch(item, field, raw);
  if (patch) assertBookingWeights({ ...item, ...patch });
  return patch;
}

/* ------------------------------------------------------------------------ */
/* Peso bruto: maior que o líquido e a fórmula "=*1,07" (dono, 25/11/2026)    */
/* ------------------------------------------------------------------------ */

/** Peso bruto menor ou igual ao líquido do mesmo item: recusado. */
export class BookingWeightError extends Error {
  constructor(code: "booking_gross_not_above_net" | "booking_gross_formula") {
    super(code);
  }
}

/**
 * Fórmula do peso bruto: um múltiplo do peso líquido, digitado como
 * "=*1,07" (também "=*1.07", "= * 1,07" e "=x1,07"). Devolve o fator ou
 * null quando o texto não começa com "=" (é um número comum).
 * Fórmula que não dá para ler: BookingWeightError("booking_gross_formula").
 */
export function grossWeightFactor(raw: string): number | null {
  const value = raw.replace(/\s+/g, "").trim();
  if (!value.startsWith("=")) return null;
  const m = /^=[*xX×]([\d.,]+)$/.exec(value);
  const n = m ? parseNumberInput(m[1]) : null;
  if (n === null || !Number.isFinite(n) || n <= 0 || n > 1000)
    throw new BookingWeightError("booking_gross_formula");
  return n;
}

/** Peso líquido × fator, com 4 casas (sem lixo de ponto flutuante). */
export const grossFromNet = (net: number, factor: number) =>
  Math.round(net * factor * 10000) / 10000;

/**
 * Regra do item (e do gatilho do banco, booking_items_weight_guard): com os
 * dois pesos preenchidos, o bruto é maior que o líquido.
 */
export function bookingWeightsOk(
  item: Partial<Pick<BookingItem, "netWeightPcKg" | "grossWeightPcKg">>,
): boolean {
  const net = item.netWeightPcKg;
  const gross = item.grossWeightPcKg;
  return typeof net !== "number" || typeof gross !== "number" || gross > net;
}

export function assertBookingWeights(
  item: Partial<Pick<BookingItem, "netWeightPcKg" | "grossWeightPcKg">>,
): void {
  if (!bookingWeightsOk(item))
    throw new BookingWeightError("booking_gross_not_above_net");
}

/**
 * Pesos lidos da planilha: bruto menor ou igual ao líquido não entra (fica
 * em branco e o item mostra o campo a preencher), porque o banco recusa.
 */
export function importedWeights<
  T extends Pick<BookingItem, "netWeightPcKg" | "grossWeightPcKg">,
>(item: T): T {
  return bookingWeightsOk(item) ? item : { ...item, grossWeightPcKg: null };
}

/**
 * O campo sozinho, sem a regra dos pesos: quem chama confere no fim
 * (bookingItemPatch e bookingItemPatches).
 */
export function bookingItemFieldPatch(
  item: PatchableItem,
  field: BookingItemField,
  raw: string,
): Partial<BookingItem> | null {
  // Peso bruto pela fórmula: o líquido do item × o fator.
  if (field === "grossWeightPcKg") {
    const factor = grossWeightFactor(raw);
    if (factor !== null) {
      const net = item.netWeightPcKg;
      if (typeof net !== "number")
        throw new BookingWeightError("booking_gross_formula");
      const gross = grossFromNet(net, factor);
      return item.grossWeightPcKg === gross ? null : { grossWeightPcKg: gross };
    }
  }
  // Capacidade: mililitros ou o tamanho em texto (os dois campos juntos).
  if (field === "capacityMl") {
    const next = readBookingCapacity(raw, item);
    return next.capacityMl === item.capacityMl &&
      next.sizeText === (item.sizeText ?? null)
      ? null
      : next;
  }
  const value = readBookingItemValue(field, raw);
  return item[field] === value
    ? null
    : ({ [field]: value } as Partial<BookingItem>);
}

/**
 * Vários campos no mesmo item (preenchimento em massa): um a um, na ordem,
 * sobre o item já com os anteriores. null quando nada muda.
 */
export function bookingItemPatches(
  item: PatchableItem,
  values: ReadonlyArray<readonly [BookingItemField, string]>,
): Partial<BookingItem> | null {
  let current = item;
  let patch: Partial<BookingItem> | null = null;
  for (const [field, raw] of bulkOrder(values)) {
    const next = bookingItemFieldPatch(current, field, raw);
    if (!next) continue;
    patch = { ...(patch ?? {}), ...next };
    current = { ...current, ...next } as PatchableItem;
  }
  // Os pesos conferidos no fim: líquido e bruto podem mudar juntos.
  if (patch) assertBookingWeights(current);
  return patch;
}

/**
 * Ordem dos campos no preenchimento em massa: o peso bruto por último, para a
 * fórmula usar o líquido que entra junto.
 */
export function bulkOrder<T extends readonly [BookingItemField, string]>(
  values: ReadonlyArray<T>,
): T[] {
  return [...values].sort(
    (a, b) =>
      Number(a[0] === "grossWeightPcKg") - Number(b[0] === "grossWeightPcKg"),
  );
}

/**
 * Valor do preenchimento em massa que a gravação aceita: as mesmas leituras
 * da célula (número acima de zero, incoterm e moeda da lista, NCM com 8
 * dígitos). Vazio não é valor (a coluna fica como está).
 */
export function bulkValueValid(
  field: BookingItemField | "ncm",
  raw: string,
): boolean {
  const value = raw.trim();
  if (!value) return false;
  // A mesma conta de normalizeNcm (src/lib/fiscal.ts): só os dígitos, 8.
  if (field === "ncm") return value.replace(/\D/g, "").length === 8;
  try {
    if (field === "capacityMl") readBookingCapacity(value, {});
    // Peso bruto: um número ou a fórmula "=*1,07" (o líquido de cada item).
    else if (field === "grossWeightPcKg" && grossWeightFactor(value) !== null)
      return true;
    else readBookingItemValue(field, value);
    return true;
  } catch {
    return false;
  }
}

/** O que o botão "N/A" grava na Função / bateria / 110 / 220. */
export const NO_POWER_DETAIL = "N/A";

/**
 * FUNCTION / BATTERY / 110 / 220 sem energia: obrigatório no book desde
 * 10/12/2026, o item sem energia leva "N/A", "Não", "Sem"... Esse texto não
 * é um tipo de alimentação (não vai para o Cadastrar produto).
 */
export function isNoPowerDetail(value: string | null | undefined): boolean {
  const v = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[\s./_-]+/g, "");
  return [
    "",
    "NA",
    "NAO",
    "NO",
    "NONE",
    "SEM",
    "NENHUM",
    "NENHUMA",
    "无",
  ].includes(v);
}

/**
 * O que pode faltar num item: os campos obrigatórios e, nos books que exigem
 * (`bookVideoRequiredFor`), o vídeo (dono, 10/12/2026).
 */
export type BookingItemMissingField = BookingItemRequiredField | "video";

/**
 * O book exige o vídeo de cada item: a chave das Configurações ligada e o
 * book subido depois de ligada (dono, 10/12/2026: "vale apenas para os books
 * que subirem a partir daquela data").
 */
export function bookVideoRequiredFor(
  lot: Pick<BookingLot, "createdAt">,
  settings: {
    bookVideoRequired: boolean;
    bookVideoRequiredSince: string | null;
  },
): boolean {
  if (!settings.bookVideoRequired || !settings.bookVideoRequiredSince)
    return false;
  return (
    Date.parse(lot.createdAt) >= Date.parse(settings.bookVideoRequiredSince)
  );
}

/** Campos obrigatórios que faltam no item. */
export function missingItemFields(
  item: Pick<BookingItem, BookingItemRequiredField> &
    Partial<Pick<BookingItem, "videoDocumentId">>,
  options: { video?: boolean } = {},
): BookingItemMissingField[] {
  const missing: BookingItemMissingField[] = BOOKING_ITEM_REQUIRED.filter(
    (f) => !filled(item[f]),
  );
  if (options.video && !item.videoDocumentId) missing.push("video");
  return missing;
}

/** O que falta para fechar o booking: no cabeçalho e em cada item. */
export interface BookingLotPending {
  supplier: boolean;
  date: boolean;
  noItems: boolean;
  /** Item id → campos que faltam (só os itens incompletos). */
  items: Map<string, BookingItemMissingField[]>;
}

export function bookingLotPending(
  lot: Pick<BookingLot, "supplierId" | "bookingDate">,
  items: BookingItem[],
  options: { video?: boolean } = {},
): BookingLotPending {
  const map = new Map<string, BookingItemMissingField[]>();
  for (const item of items) {
    const missing = missingItemFields(item, options);
    if (missing.length) map.set(item.id, missing);
  }
  return {
    supplier: !lot.supplierId,
    date: !lot.bookingDate,
    noItems: items.length === 0,
    items: map,
  };
}

/** Itens sem o vídeo, num book que o exige. */
export const itemsWithoutVideo = (
  items: ReadonlyArray<Pick<BookingItem, "videoDocumentId">>,
) => items.filter((i) => !i.videoDocumentId).length;

export const bookingLotReady = (p: BookingLotPending) =>
  !p.supplier && !p.date && !p.noItems && p.items.size === 0;

/** Item incompleto na lista de pendências do fechamento. */
export interface IncompleteBookingItem {
  itemId: string;
  /** Nome do item (sem ele, a descrição, encurtada). */
  name: string | null;
  /** SKU / código da fábrica (sem ele, o nº do item da planilha). */
  code: string | null;
  /** Linha na tabela (a coluna #): identifica o item sem nome nem código. */
  line: number;
  /** Campos obrigatórios que faltam, na ordem da validação. */
  fields: BookingItemMissingField[];
}

const shown = (v: string | null | undefined, max: number) => {
  const text = (v ?? "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

/**
 * Lista de pendências do aviso de "Fechar e analisar" (dono, 14/11/2026):
 * os itens incompletos, na ordem da tabela, cada um com os campos que faltam.
 * Sai de `bookingLotPending`, a mesma validação que trava o fechamento: a
 * lista e o "Falta para fechar" contam os mesmos itens.
 */
export function incompleteBookingItems(
  items: readonly BookingItem[],
  pending: Pick<BookingLotPending, "items">,
): IncompleteBookingItem[] {
  return items
    .filter((item) => pending.items.has(item.id))
    .map((item) => ({
      itemId: item.id,
      name: shown(item.productName, 80) ?? shown(item.description, 60),
      code: shown(item.factoryItemCode, 60) ?? shown(item.itemNumber, 40),
      line: item.position + 1,
      fields: pending.items.get(item.id) ?? [],
    }));
}

/** Só o rascunho é editável (fornecedor, data e itens). */
export const bookingLotEditable = (status: BookingLotStatus) =>
  status === "draft";

/**
 * Em preenchimento pelo parceiro que lançou (docs/BOOKING.md, "Booking do
 * Trading"): ele confere e corrige os campos antes de enviar. Para a Wellmix
 * o booking ainda não existe: fica fora das listas, da seleção, do NCM e das
 * telas dela.
 */
export const bookingLotPreparing = (status: BookingLotStatus) =>
  status === "preparing";

/**
 * Para onde o status vai à mão. Fechar o rascunho é a ação própria (exige os
 * campos e roda a análise); o resto é escolha da equipe.
 */
const MOVES: Record<BookingLotStatus, BookingLotStatus[]> = {
  // Em preenchimento pelo parceiro: só ele manda adiante (vira rascunho).
  preparing: [],
  draft: ["cancelled"],
  closed: ["in_progress", "done", "cancelled"],
  in_progress: ["closed", "done", "cancelled"],
  done: ["in_progress"],
  cancelled: ["draft"],
};

export function bookingLotMoves(status: BookingLotStatus): BookingLotStatus[] {
  return MOVES[status];
}

export const canMoveBookingLot = (
  from: BookingLotStatus,
  to: BookingLotStatus,
) => MOVES[from].includes(to);

/* ------------------------------------------------------------------------ */
/* Fornecedor estimado pela planilha                                         */
/* ------------------------------------------------------------------------ */

/** Palavras de razão social que não ajudam a reconhecer o fornecedor. */
const COMPANY_WORDS =
  /\b(CO|COMPANY|LTD|LIMITED|LTDA|INC|CORP|CORPORATION|TRADING|FACTORY|INDUSTRIAL|INDUSTRY|IMPORT|EXPORT|IMP|EXP|GROUP|THE|E|AND)\b/g;

export function supplierKey(name: string | null | undefined): string {
  return (name ?? "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Z0-9一-鿿]+/g, " ")
    .replace(COMPANY_WORDS, " ")
    .replace(/\s+/g, "")
    .trim();
}

const digits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");
const storeKey = (s: string | null | undefined) =>
  (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * Fornecedor do cadastro que corresponde ao da planilha: o mesmo nome (sem
 * pontuação nem "Co., Ltd."), senão o mesmo telefone (8 dígitos finais ou
 * mais), senão (planilha sem nome) o mesmo nº de loja. Só fornecedores ativos.
 */
export function matchSheetSupplier(
  suppliers: Party[],
  hint: { name: string | null; phone: string | null; store: string | null },
): Party | null {
  const active = suppliers.filter(
    (s) => BOOK_FACTORY_MATCH_TYPES.includes(s.type) && s.active,
  );
  const name = supplierKey(hint.name);
  if (name) {
    const byName = active.find((s) => supplierKey(s.name) === name);
    if (byName) return byName;
  }
  const phone = digits(hint.phone);
  if (phone.length >= 8) {
    const tail = phone.slice(-8);
    const byPhone = active.find((s) => digits(s.phone).slice(-8) === tail);
    if (byPhone) return byPhone;
  }
  // A loja só vale quando a planilha não diz o nome: nome diferente com a
  // mesma loja é outro fornecedor (ou a loja mudou de dono).
  const store = storeKey(hint.store);
  if (!name && store.length >= 3) {
    const byStore = active.find((s) => storeKey(s.storeNumber) === store);
    if (byStore) return byStore;
  }
  return null;
}

/**
 * O valor mais frequente entre as linhas (a planilha de um fornecedor repete
 * o nome, a loja e a data em todas); empate: o primeiro que apareceu.
 */
export function mostCommon(values: Array<string | null | undefined>) {
  const counts = new Map<string, number>();
  let best: string | null = null;
  let bestCount = 0;
  for (const raw of values) {
    const v = (raw ?? "").trim();
    if (!v) continue;
    const n = (counts.get(v) ?? 0) + 1;
    counts.set(v, n);
    if (n > bestCount) {
      best = v;
      bestCount = n;
    }
  }
  return best;
}

/** "2026-10-13T00:00:00.000Z" ou "2026.10.13" → data ISO (meia-noite UTC). */
export function bookingDateOf(raw: string | null | undefined): string | null {
  const m = /(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(raw ?? "");
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/* ------------------------------------------------------------------------ */
/* Lista dos bookings: busca e ordenação                                     */
/* ------------------------------------------------------------------------ */

/** Linha da tabela de bookings (o que a tela mostra e a busca procura). */
export interface BookingLotRow {
  id: string;
  number: number;
  status: BookingLotStatus;
  /** Texto do status no idioma da tela (a busca procura por ele também). */
  statusLabel: string;
  origin: string;
  /**
   * Supplier (o Fornecedor, dono do book; dono, 25/11/2026): o "Supplier"
   * digitado na importação (`supplierName`) ou, sem ele, o parceiro
   * responsável. Fábrica: o cadastro estimado pela planilha (`supplierId`),
   * com o nº da loja (o código da fábrica) para a busca e quando falta o
   * cadastro. Antes iam misturados em "Loja / Supplier".
   */
  supplier: string;
  factory: string;
  factoryStore: string;
  /** Data do booking (ISO) e como a tela mostra. */
  date: string | null;
  dateText: string;
  fileName: string;
  itemCount: number;
  /** Itens com algum campo obrigatório faltando. */
  pendingItems: number;
  /** Sinais da previsão de preço. */
  viable: number;
  below: number;
  loss: number;
  missing: number;
  owner: string;
  createdAt: string;
  createdText: string;
  /** Tipo de item (já no idioma da tela). */
  itemType: string;
  /** Itens trabalhados na Seleção de itens: percentual e "3 de 10". */
  /** Completude da linha (docs/ORDER_TABLES.md); nula, "—". */
  completion: Completion | null;
  workedPct: number;
  workedText: string;
  /** Com quem está o book (trava); vazio = livre. */
  holder: string;
  /** Na lista do fornecedor: de quem é a vez, já no idioma dele. */
  turn?: { party: TurnParty; you: boolean; text: string } | null;
  /**
   * O prazo da atividade do book sem trava (`bookDueAt`; dono, 24/12/2026),
   * já desenhado no servidor; travado, vale o relógio da trava.
   */
  due?: { state: string; node: ReactNode } | null;
  /** A trava: id, se é de quem vê, se é do tipo de item, há quanto tempo e o prazo. */
  lockId: string | null;
  lockMine: boolean;
  /** Quem vê pode liberar (o gestor de quem travou ou quem supervisiona). */
  lockCanRelease: boolean;
  lockByType: boolean;
  heldMinutes: number | null;
  heldText: string;
  /**
   * O prazo explicado (dono, 24/11/2026; `bookClock`): desde quando está com
   * a pessoa (ISO; nulo sem trava) e a hora em que todos os itens ficaram
   * trabalhados (ISO; nulo se falta). A tela calcula "Faltam…", "Atrasado…"
   * e "Feito há…" com a hora de agora, e o relógio anda sozinho.
   */
  heldSince: string | null;
  workDoneAt: string | null;
  /**
   * Uma informação por coluna (dono, 07/12/2026): FOB ou EXW do book, quantos
   * itens já trabalhados (o total é a coluna Itens) e como está travado
   * ("Pelo tipo", "Pelo book"; vazio = livre), cada um na sua coluna.
   */
  incoterm: string;
  workedCount: number;
  lockScope: string;
  /**
   * 1º acesso e 1º download do passo Book (dono, 17/12/2026;
   * docs/STEP_TOUCHES.md): a data ISO de cada um (a ordem da coluna) e os
   * textos já prontos no idioma de quem vê (`stepTouchPlain`, no servidor).
   * Sem eles, "—".
   */
  firstAccess?: string | null;
  firstDownload?: string | null;
  touch?: StepTouchPlain | null;
}

export const BOOKING_LOT_SORT_KEYS = [
  "number",
  "status",
  "origin",
  "supplier",
  "date",
  "fileName",
  "itemCount",
  "pendingItems",
  "viable",
  "owner",
  "createdAt",
  "itemType",
  "factory",
  "workedPct",
  "holder",
  "heldMinutes",
  "factoryStore",
  "incoterm",
  "workedCount",
  "lockScope",
  "below",
  "loss",
  "missing",
  "firstAccess",
  "firstDownload",
] as const satisfies readonly (keyof BookingLotRow)[];
export type BookingLotSortKey = (typeof BOOKING_LOT_SORT_KEYS)[number];

const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Pastas da lista de books (dono, 30/12/2026): todos numa lista só. */
export const ALL_BOOKS_FOLDER = "all";
/** A pasta dos books sem o Supplier informado. */
export const NO_SUPPLIER_FOLDER = "none";

const folderKey = (supplier: string) =>
  fold(supplier).replace(/\s+/g, " ").trim() || NO_SUPPLIER_FOLDER;

/** Uma pasta por Supplier, com o que mostra por fora. */
export interface BookFolder {
  key: string;
  /** Vazio: os books sem Supplier. */
  name: string;
  books: number;
  items: number;
  drafts: number;
  /** O book mais novo da pasta (texto pronto). */
  lastText: string;
}

/**
 * Os books em pastas por Supplier, como num drive (dono, 30/12/2026), em
 * ordem alfabética e com os sem Supplier no fim. O mesmo nome com outra
 * caixa ou acento cai na mesma pasta.
 */
export function bookFolders(rows: readonly BookingLotRow[]): BookFolder[] {
  const map = new Map<string, BookFolder & { last: string }>();
  for (const row of rows) {
    const key = folderKey(row.supplier);
    const f = map.get(key) ?? {
      key,
      name: row.supplier.trim(),
      books: 0,
      items: 0,
      drafts: 0,
      last: "",
      lastText: "",
    };
    f.books += 1;
    f.items += row.itemCount;
    if (row.status === "draft") f.drafts += 1;
    if (row.createdAt > f.last) {
      f.last = row.createdAt;
      f.lastText = row.createdText;
    }
    map.set(key, f);
  }
  const none = (f: BookFolder) => Number(f.key === NO_SUPPLIER_FOLDER);
  return [...map.values()]
    .sort((a, b) => none(a) - none(b) || a.name.localeCompare(b.name, "pt"))
    .map((f) => ({
      key: f.key,
      name: f.name,
      books: f.books,
      items: f.items,
      drafts: f.drafts,
      lastText: f.lastText,
    }));
}

/** Os books da pasta aberta (`all`: todos). */
export const booksInFolder = (
  rows: readonly BookingLotRow[],
  folder: string,
): BookingLotRow[] =>
  folder === ALL_BOOKS_FOLDER
    ? [...rows]
    : rows.filter((row) => folderKey(row.supplier) === folder);

/** Filtra pela busca: cada palavra tem de aparecer em algum campo da linha. */
export function searchBookingLots(
  rows: BookingLotRow[],
  query: string,
): BookingLotRow[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const hay = fold(
      [
        row.number,
        row.statusLabel,
        row.origin,
        row.supplier,
        row.dateText,
        row.date ?? "",
        row.fileName,
        row.itemCount,
        row.owner,
        row.createdText,
        row.itemType,
        row.factory,
        row.factoryStore,
        row.holder,
        row.incoterm,
        row.lockScope,
      ].join(" "),
    );
    return words.every((w) => hay.includes(w));
  });
}

/** Ordena por uma coluna; vazios sempre no fim. */
export function sortBookingLots(
  rows: BookingLotRow[],
  key: BookingLotSortKey,
  direction: "asc" | "desc",
): BookingLotRow[] {
  const sign = direction === "desc" ? -1 : 1;
  const value = (r: BookingLotRow) =>
    key === "status" ? r.statusLabel : (r[key] as string | number | null);
  return [...rows].sort((a, b) => {
    const av = value(a);
    const bv = value(b);
    const empty = (v: unknown) => v === null || v === undefined || v === "";
    if (empty(av) && empty(bv)) return 0;
    if (empty(av)) return 1;
    if (empty(bv)) return -1;
    const cmp =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : fold(String(av)).localeCompare(fold(String(bv)), "pt", {
            numeric: true,
          });
    return cmp * sign || b.number - a.number;
  });
}

/**
 * Tipos que podem ser a Factory do book (`booking_lots.supplierId`): só a
 * Factory (dono, 04/12/2026). A fábrica cadastrada pelo book nasce Factory.
 */
export const BOOK_FACTORY_TYPES = ["factory"] as const;

/**
 * Tipos que podem ser o Supplier do book (`booking_lots.partnerId`): só o
 * Supplier/Trading (dono, 04/12/2026). O Supplier cadastrado pelo book nasce
 * Supplier/Trading. O valor já gravado de outro tipo continua aparecendo.
 */
export const BOOK_SUPPLIER_TYPES = ["trading", "supplier_partner"] as const;

/**
 * Reconhecer pelo nome (a fábrica da planilha, o Supplier digitado na
 * importação) acha também o cadastro antigo de Fornecedor ainda não
 * classificado, para não nascer um cadastro repetido. A busca nos campos e
 * a escolha à mão ficam só com o tipo certo.
 */
export const BOOK_FACTORY_MATCH_TYPES = [...BOOK_FACTORY_TYPES, "supplier"];
export const BOOK_SUPPLIER_MATCH_TYPES = [...BOOK_SUPPLIER_TYPES, "supplier"];

export const isBookSupplier = (p: Pick<Party, "type">) =>
  (BOOK_SUPPLIER_TYPES as readonly string[]).includes(p.type);

/**
 * Tipos que podem ser o responsável pelo booking: o fornecedor, os parceiros
 * à parte (Trading, Factory, Supplier, GP) e os tipos criados no painel.
 */
export const BOOKING_PARTNER_TYPES = [
  "supplier",
  "trading",
  "factory",
  "supplier_partner",
  "gp",
  "partner",
] as const;

export const isBookingPartner = (p: Pick<Party, "type">) =>
  (BOOKING_PARTNER_TYPES as readonly string[]).includes(p.type);

/**
 * Para quem vão as solicitações do booking: o Supplier (o responsável,
 * `partnerId`). Desde 04/12/2026 (dono; docs/SUPPLIER_PRIMACY.md), nunca a
 * fábrica por falta dele: o book só fecha com o Supplier, e a Factory só age
 * com a autorização da Wellmix.
 */
export function bookingRecipientId(
  lot: Pick<BookingLot, "supplierId" | "partnerId">,
): string | null {
  return lot.partnerId ?? null;
}

/* ------------------------------------------------------------------------ */
/* Fabricante: a Fábrica do book × a planilha, linha a linha                 */
/* ------------------------------------------------------------------------ */

/*
 * Dono, 24/11/2026 (docs/BOOKING.md, "Fábrica, Fornecedor e Fabricante"): o
 * Fabricante é identificado pelo nº da loja. Quem importa digita o nº da
 * loja; a coluna Fabricante repete esse número em todas as linhas e compara
 * com o nº da loja que a planilha traz em cada uma. Um book tem itens de um
 * fabricante só: linha divergente é removida, ou a importação é cancelada
 * para refazer. O Supplier digitado (`supplierName`) é o Fornecedor, o dono
 * do book: não entra nesta conta.
 */

/**
 * O Fabricante do book (dono, 24/11/2026): o nº da loja digitado na
 * importação; sem ele (books antigos), o nº da loja mais frequente da
 * planilha. É o que a coluna Fabricante repete em todas as linhas.
 */
export function bookManufacturer(
  lot: Pick<BookingLot, "supplierHint"> & { storeNumber?: string | null },
): string | null {
  const clean = (v: string | null | undefined) =>
    (v ?? "").replace(/\s+/g, " ").trim() || null;
  return clean(lot.storeNumber) ?? clean(lot.supplierHint?.store);
}

type ManufacturerItem = {
  sheetStore?: string | null;
  manufacturerOkAt?: string | null;
};

/**
 * A linha diverge: a planilha traz outro nº de loja nesta linha. Sem loja na
 * linha (ou no book), não há o que comparar. Letras e números iguais, sem
 * espaços nem pontuação, contam como a mesma loja ("A 154678" = "a-154678").
 */
export function manufacturerMismatch(
  item: ManufacturerItem,
  manufacturer: string | null,
): boolean {
  if (item.manufacturerOkAt) return false;
  const sheet = storeKey(item.sheetStore);
  const book = storeKey(manufacturer);
  return !!sheet && !!book && sheet !== book;
}

/** Nº da loja digitado × o da planilha: diferentes (os dois preenchidos)? */
export function storeNumberMismatch(
  typed: string | null | undefined,
  sheet: string | null | undefined,
): boolean {
  const a = storeKey(typed);
  const b = storeKey(sheet);
  return !!a && !!b && a !== b;
}

/** Situações em que o book pode ser travado: depois do rascunho, em trabalho. */
export const LOCKABLE_LOT_STATUSES: readonly BookingLotStatus[] = [
  "closed",
  "in_progress",
  "done",
];
export const bookingLotLockable = (status: BookingLotStatus) =>
  LOCKABLE_LOT_STATUSES.includes(status);
