/*
 * Importar vários books de uma vez (dono, 05/12/2026; docs/BOOKING.md,
 * "Importar vários books"): as regras de uma carga, que quem importa escolhe
 * na tela, e o plano que sai delas. Sem servidor nem banco: o molde do nome do
 * arquivo, as partes (`_part1`, `_part2`…) e o que forma um book.
 *
 * Exemplo do dono: `YIWU_1016_D3-7993_Glass Cup_part7.xls` com o molde
 * `CIDADE_DIAMES_LOJA_TIPO`: cidade YIWU, dia 1016, Nº da loja D3-7993, Tipo
 * de item "Glass Cup", parte 7. Mesma loja, mesmo dia e mesmo tipo formam um
 * book só, com as planilhas na ordem das partes.
 */

import type { SheetCurrency, SheetIncoterm } from "@/lib/db/schema";

/** Peças do molde do nome do arquivo, separadas por "_". */
export const BATCH_NAME_TOKENS = [
  "CIDADE",
  "DIAMES",
  "LOJA",
  "TIPO",
  "IGNORAR",
] as const;
export type BatchNameToken = (typeof BATCH_NAME_TOKENS)[number];

export const DEFAULT_BATCH_TEMPLATE = "CIDADE_DIAMES_LOJA_TIPO";

export interface BookingBatchRules {
  /** Molde do nome, ex.: "CIDADE_DIAMES_LOJA_TIPO". */
  nameTemplate: string;
  /** "_part1", "_part 2"… no fim do nome: a parte sai do tipo e as partes se juntam. */
  joinParts: boolean;
  /** O que precisa ser igual para as planilhas formarem o mesmo book. */
  groupByStore: boolean;
  groupByDay: boolean;
  groupByType: boolean;
  /** Moeda padrão (a da coluna da planilha vale por cima, como na importação de um book). */
  currency: SheetCurrency | null;
  incoterm: SheetIncoterm;
  /** Com EXW, o valor do EXW (acima de zero). */
  exwValue: number | null;
  /**
   * O Supplier escolhido para todos os books da carga (dono, 05/12/2026):
   * o parceiro (Supplier/Trading) e o nome dele. Vazio: o nome do supplier
   * de dentro de cada planilha (como antes).
   */
  supplierId?: string | null;
  supplierName?: string | null;
}

export const DEFAULT_BATCH_RULES: BookingBatchRules = {
  nameTemplate: DEFAULT_BATCH_TEMPLATE,
  joinParts: true,
  groupByStore: true,
  groupByDay: true,
  groupByType: true,
  currency: "RMB",
  incoterm: "EXW",
  exwValue: null,
  supplierId: null,
  supplierName: null,
};

/** Um arquivo da origem (pasta do Drive ou .zip). */
export interface BookingBatchFile {
  /** `drive:<id>`, `gsheet:<id>` ou `zip:<caminho no .zip>`. */
  ref: string;
  name: string;
}

export type BookingBatchBookStatus =
  "pending" | "running" | "done" | "error" | "skipped";

export interface BookingBatchBook {
  key: string;
  city: string | null;
  day: string | null;
  store: string | null;
  itemType: string | null;
  /** Na ordem das partes (sem parte primeiro, depois 1, 2, 3…). */
  files: BookingBatchFile[];
  status: BookingBatchBookStatus;
  lotId: string | null;
  lotNumber: number | null;
  items: number | null;
  /** Código do erro (textos em bookingBatch.error.* ou da importação). */
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  /**
   * O book já existia no portal (mesmos arquivos, loja e tipo): a carga
   * ligou a ele em vez de criar outro (carga repetida ou retomada).
   */
  reused?: boolean;
  /**
   * O Tipo de item gravado no book: o do nome do arquivo traduzido para o
   * português, em maiúsculas (dono, 05/12/2026; `translateItemType`).
   */
  bookItemType?: string | null;
}

/** Arquivo que não vira book: não é planilha ou o nome não segue o molde. */
export interface BookingBatchIgnored {
  name: string;
  reason: "not_sheet" | "name_pattern" | "no_type";
}

export interface BatchNameParts {
  city: string | null;
  day: string | null;
  store: string | null;
  itemType: string | null;
  part: number | null;
}

const SHEET_EXT = /\.(xlsx|xls)$/i;
const PART = /[\s_-]*part[\s_-]*(\d{1,3})$/i;

export function isSheetFileName(name: string): boolean {
  return SHEET_EXT.test(name.trim());
}

/** Google Sheets da pasta: sem extensão, vale como planilha. */
export function isBatchSheet(file: BookingBatchFile): boolean {
  return file.ref.startsWith("gsheet:") || isSheetFileName(file.name);
}

/** As peças do molde; peça desconhecida vira IGNORAR. */
export function templateTokens(template: string): BatchNameToken[] {
  const tokens = template
    .toUpperCase()
    .split("_")
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) =>
      (BATCH_NAME_TOKENS as readonly string[]).includes(t)
        ? (t as BatchNameToken)
        : "IGNORAR",
    );
  return tokens.length ? tokens : templateTokens(DEFAULT_BATCH_TEMPLATE);
}

/** O molde tem o Tipo de item (obrigatório no book). */
export function templateHasType(template: string): boolean {
  return templateTokens(template).includes("TIPO");
}

const clean = (s: string | undefined) => {
  const v = (s ?? "").replace(/\s+/g, " ").trim();
  return v ? v : null;
};

/**
 * Lê o nome pelo molde. A última peça do molde fica com o resto do nome (o
 * tipo pode ter "_"). Com uma peça a menos e DIAMES no molde, o arquivo sem
 * a data também vale (`YIWU_B3-6604_ceramic cup.xls`). Nulo: o nome não
 * segue o molde.
 */
export function parseBatchFileName(
  name: string,
  rules: Pick<BookingBatchRules, "nameTemplate" | "joinParts">,
): BatchNameParts | null {
  let base = name
    .trim()
    .replace(/^.*[\\/]/, "")
    .replace(SHEET_EXT, "")
    .trim();
  let part: number | null = null;
  if (rules.joinParts) {
    const m = PART.exec(base);
    if (m) {
      part = Number(m[1]);
      base = base.slice(0, m.index).trim();
    }
  }
  let tokens = templateTokens(rules.nameTemplate);
  let pieces = base.split("_");
  if (pieces.length < tokens.length) {
    const dayAt = tokens.indexOf("DIAMES");
    if (
      dayAt < 0 ||
      pieces.length !== tokens.length - 1 ||
      /^\d{3,4}$/.test(pieces[dayAt] ?? "")
    )
      return null;
    tokens = tokens.filter((_, i) => i !== dayAt);
  }
  if (pieces.length > tokens.length)
    pieces = [
      ...pieces.slice(0, tokens.length - 1),
      pieces.slice(tokens.length - 1).join("_"),
    ];
  const out: BatchNameParts = {
    city: null,
    day: null,
    store: null,
    itemType: null,
    part,
  };
  tokens.forEach((token, i) => {
    const value = clean(pieces[i]);
    if (token === "CIDADE") out.city = value;
    else if (token === "DIAMES") out.day = value;
    else if (token === "LOJA") out.store = value;
    else if (token === "TIPO") out.itemType = value;
  });
  return out;
}

const keyOf = (s: string | null) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

/**
 * O plano da carga: cada grupo de planilhas vira um book, pela regra do que
 * precisa ser igual. Os books saem na ordem do primeiro arquivo de cada um.
 */
export function planBatchBooks(
  files: BookingBatchFile[],
  rules: BookingBatchRules,
): { books: BookingBatchBook[]; ignored: BookingBatchIgnored[] } {
  const ignored: BookingBatchIgnored[] = [];
  const groups = new Map<
    string,
    { parts: BatchNameParts; files: { file: BookingBatchFile; part: number }[] }
  >();
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { numeric: true }),
  );
  for (const file of sorted) {
    if (!isBatchSheet(file)) {
      ignored.push({ name: file.name, reason: "not_sheet" });
      continue;
    }
    const parts = parseBatchFileName(file.name, rules);
    if (!parts) {
      ignored.push({ name: file.name, reason: "name_pattern" });
      continue;
    }
    if (!parts.itemType) {
      ignored.push({ name: file.name, reason: "no_type" });
      continue;
    }
    const key = [
      rules.groupByStore ? keyOf(parts.store) : "",
      rules.groupByDay ? keyOf(parts.day) : "",
      rules.groupByType ? keyOf(parts.itemType) : "",
      // Nada em comum escolhido: cada planilha é um book.
      !rules.groupByStore && !rules.groupByDay && !rules.groupByType
        ? file.ref
        : "",
    ].join("|");
    const group = groups.get(key) ?? { parts, files: [] };
    group.files.push({ file, part: parts.part ?? 0 });
    groups.set(key, group);
  }
  const books: BookingBatchBook[] = [...groups.entries()].map(
    ([key, group]) => ({
      key,
      city: group.parts.city,
      day: group.parts.day,
      store: group.parts.store,
      itemType: group.parts.itemType,
      files: group.files
        .sort((a, b) => a.part - b.part)
        .map(({ file }) => file),
      status: "pending",
      lotId: null,
      lotNumber: null,
      items: null,
      error: null,
      startedAt: null,
      finishedAt: null,
    }),
  );
  return { books, ignored };
}

/** Book parado em "running" há mais que isto (aba fechada no meio): volta à fila. */
export const BATCH_STUCK_MS = 10 * 60 * 1000;

/**
 * O "Arquivo" que a importação grava no book (`booking_lots.fileName`): os
 * nomes das planilhas, sem a pasta, unidos por " + ". É por ele (com a loja
 * e o tipo) que a carga reconhece um book já importado e não cria outro.
 */
export function batchBookFileName(book: Pick<BookingBatchBook, "files">) {
  return book.files
    .map((f) => f.name.replace(/^.*\//, "").slice(0, 255))
    .join(" + ")
    .slice(0, 255);
}

/** O próximo book a importar: o primeiro pendente ou o que ficou parado no meio. */
export function nextBatchBook(
  books: BookingBatchBook[],
  now = Date.now(),
): number {
  return books.findIndex(
    (b) =>
      b.status === "pending" ||
      (b.status === "running" &&
        (!b.startedAt || now - Date.parse(b.startedAt) > BATCH_STUCK_MS)),
  );
}

export interface BatchProgress {
  total: number;
  done: number;
  error: number;
  pending: number;
  running: number;
  skipped: number;
  items: number;
}

export function batchProgress(books: BookingBatchBook[]): BatchProgress {
  const count = (s: BookingBatchBookStatus) =>
    books.filter((b) => b.status === s).length;
  return {
    total: books.length,
    done: count("done"),
    error: count("error"),
    pending: count("pending"),
    running: count("running"),
    skipped: count("skipped"),
    items: books.reduce((sum, b) => sum + (b.items ?? 0), 0),
  };
}
