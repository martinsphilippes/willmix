import { isMainSupplierType } from "@/lib/sankhya-supplier";
import { BOOK_FACTORY_MATCH_TYPES } from "@/lib/booking-lots";
import "server-only";

import {
  PARTY_EXTRA_DEFAULTS,
  PRODUCT_EXTRA_DEFAULTS,
  SHEET_CURRENCIES,
  getStore,
  type ImportBatch,
  type Party,
  type PartyType,
  type Product,
  type SheetCurrency,
  type SheetIncoterm,
  type User,
} from "@/lib/db";
import { randomUUID } from "node:crypto";
import { assertWellmix } from "@/lib/auth/permissions";
import { audit } from "./audit";
import { registerUploadedDocument, uploadDocument } from "./documents";
import { isSchemaMissing } from "@/lib/db/errors";
import {
  getProductSheet,
  productSheetMissing,
  saveProductSheet,
} from "./product-sheet";
import { syncMainSupplierLink } from "./product-suppliers";
import {
  setProductVariantPhoto,
  syncProductFromVariants,
  upsertProductVariant,
  type VariantInput,
} from "./product-variants";
import type { SheetInput } from "./purchase-sheet";
import type { SheetMissing } from "./purchase-sheet-calc";
import {
  READING_FIELDS,
  normalizeReading,
  type ReadingField,
  type ReadingValues,
} from "./sheet-reading-calc";
import { addPhotos } from "./sourcing";
import {
  imageCol,
  imageRow,
  openWorkbook,
  type SheetImage,
  type Workbook,
} from "./xlsx";
import { openXlsWorkbook } from "./xls";

/*
 * Cadastro de produtos pela planilha da ficha técnica (o modelo "SUPPLIER
 * INFO" da visita ao fornecedor: uma linha por cor, fotos coladas na coluna
 * PHOTO e o cartão do fornecedor na coluna dele). Em um passo: lê a aba,
 * agrupa as linhas (mesmo código, descrição, tamanho e preço; cores juntas),
 * cadastra o fornecedor que faltar e, conforme o modo:
 * - "variants" (padrão): UM produto por planilha; cada grupo vira uma
 *   variação (upsert pela chave código + nome), com a foto da coluna PHOTO
 *   como foto da variação; a ficha mestre e as colunas do produto espelham a
 *   variação de referência (docs/PRODUCT_VARIANTS.md);
 * - "products": um produto por grupo, com ficha mestre e fotos (o
 *   comportamento anterior, mantido).
 * Devolve o que ainda falta em cada produto (a mesma regra da ficha mestre).
 *
 * A leitura é determinística (sem IA): os cabeçalhos são reconhecidos por
 * sinônimos (inglês do modelo, português e chinês), com duas linhas de
 * cabeçalho quando há subcolunas (SIZE → LENGTH, WIDTH, HEIGHT).
 */

export class SheetImportError extends Error {}

/** Entidade do lote em `import_batches` (histórico e evidência do arquivo). */
export const SHEET_IMPORT_ENTITY = "product_sheets";
export const MAX_SHEET_ROWS = 2000;
/**
 * Produtos por importação: cada um são ~20 gravações no banco (produto,
 * ficha, vínculo, fotos, auditoria); mais que isso não cabe no tempo de uma
 * requisição na Vercel. Planilha maior: dividir.
 */
export const MAX_SHEET_PRODUCTS = 80;
/** Abas examinadas para achar a da ficha. */
const MAX_SHEETS = 12;
/** Fotos lidas: só as colunas de foto e cartão; o Excel grava várias âncoras por célula. */
const MAX_IMAGES = 5000;
// Foto de celular de hoje passa de 8 MB (dono, 26/11/2026: fotos que não
// entravam); o arquivo do portal aceita até 50 MB.
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_IMAGES_TOTAL_BYTES = 120 * 1024 * 1024;
/** Tetos do que se descompacta do arquivo (proteção contra "zip bomb"). */
const WORKBOOK_MAX_BYTES = 192 * 1024 * 1024;
const SHEET_XML_MAX_BYTES = 64 * 1024 * 1024;

export type SheetColumn =
  | ReadingField
  | "lengthCm"
  | "widthCm"
  | "heightCm"
  | "sizeText"
  | "description"
  | "name"
  | "photo"
  | "businessCard"
  | "schedule"
  | "interval"
  | "purchaseQty"
  | "plannedQty"
  | "itemNumber";

/**
 * Sinônimos de cabeçalho por coluna (comparados sem acento, sem caixa e só
 * com letras e números). Primeiro vale a igualdade exata; depois, regras
 * especiais (preço, pesos da caixa) e o cabeçalho que começa com o sinônimo.
 */
const HEADERS: ReadonlyArray<[SheetColumn, string[]]> = [
  [
    "photo",
    [
      "PHOTO",
      "PHOTOS",
      "FOTO",
      "FOTOS",
      "PICTURE",
      "PICTURES",
      "IMAGE",
      "IMAGES",
      "IMAGEM",
      "IMAGENS",
      "图片",
      "照片",
      "产品图片",
    ],
  ],
  [
    "businessCard",
    [
      "SUPPLIER BUSINESS CARD",
      "BUSINESS CARD",
      "CARTAO",
      "CARTAO DO FORNECEDOR",
      "名片",
    ],
  ],
  ["sheetDate", ["DATE", "DATA", "日期"]],
  ["location", ["LOCAL", "LOCATION", "CITY", "CIDADE", "MARKET", "MERCADO"]],
  [
    "supplierStore",
    [
      "SUPPLIER STORE NO YIWU",
      "SUPPLIER STORE NO",
      "STORE NO",
      "STORE",
      "LOJA",
      "BOOTH",
      "店铺",
    ],
  ],
  [
    "supplierPhone",
    [
      "SUPPLIER PHONE NO",
      "SUPPLIER PHONE",
      "PHONE",
      "TEL",
      "TELEFONE",
      "MOBILE",
      "电话",
    ],
  ],
  [
    "supplierName",
    ["SUPPLIER NAME", "SUPPLIER", "FORNECEDOR", "VENDOR", "FACTORY", "供应商"],
  ],
  [
    "factoryItemCode",
    [
      "SKU FACTORY ITEM CODE",
      "FACTORY ITEM CODE",
      "ITEM CODE",
      "ITEM NO",
      "SKU",
      "CODIGO",
      "CODE",
      "MODEL NO",
      "型号",
      "货号",
    ],
  ],
  ["incoterm", ["FOB EXW", "INCOTERM", "FOB", "EXW"]],
  ["price", ["PRICE", "PRECO", "UNIT PRICE", "单价", "价格"]],
  [
    "currency",
    // "CONI US $/RMB": a moeda na planilha de booking do fornecedor.
    ["CURRENCY", "MOEDA", "币种", "CONI US RMB", "COIN US RMB", "CONI", "COIN"],
  ],
  [
    "masterCartonQty",
    [
      "QTY BOX",
      "QTY CTN",
      "PCS CTN",
      "QTY CARTON",
      "PCS BOX",
      "QTD CAIXA",
      "QTD POR CAIXA",
      "装箱数",
      "外箱装量",
    ],
  ],
  [
    "innerQty",
    ["QTY INNER", "INNER", "PCS INNER", "QTD INNER", "INNER BOX", "内盒"],
  ],
  [
    "netWeightPcKg",
    ["N W PC", "NW PC", "N W", "NW", "NET WEIGHT", "PESO LIQUIDO", "净重"],
  ],
  [
    "grossWeightPcKg",
    ["G W PC", "GW PC", "G W", "GW", "GROSS WEIGHT", "PESO BRUTO", "毛重"],
  ],
  ["cbmPerCarton", ["CBM", "CBM CTN", "CBM BOX", "CBM CAIXA", "体积"]],
  [
    "lengthCm",
    ["SIZE LENGTH", "SIZE CM LENGTH", "LENGTH", "COMPRIMENTO", "长"],
  ],
  ["widthCm", ["SIZE WIDTH", "SIZE CM WIDTH", "WIDTH", "LARGURA", "宽"]],
  ["heightCm", ["SIZE HEIGHT", "SIZE CM HEIGHT", "HEIGHT", "ALTURA", "高"]],
  ["sizeText", ["SIZE", "TAMANHO", "MEDIDAS", "DIMENSIONS", "尺寸"]],
  ["capacityMl", ["CAPACITY ML", "CAPACITY", "CAPACIDADE", "容量"]],
  ["packageType", ["PACKAGE", "PACKING", "PACKAGING", "EMBALAGEM", "包装"]],
  [
    "colorAssortment",
    [
      "COLOR ASSOLTMENT",
      "COLOR ASSORTMENT",
      "COLOUR ASSORTMENT",
      "COLOR",
      "COLOUR",
      "COR",
      "CORES",
      "颜色",
    ],
  ],
  ["material", ["MATERIAL", "材质"]],
  [
    "powerDetail",
    [
      "FUNCION BATERRY 110 220",
      "FUNCTION BATTERY 110 220",
      "FUNCTION",
      "FUNCION",
      "BATTERY",
      "VOLTAGE",
      "POWER",
      "FUNCAO",
    ],
  ],
  ["moq", ["MOQ", "MIN ORDER", "PEDIDO MINIMO", "起订量"]],
  [
    "description",
    [
      "OBS 1 LINHA",
      "OBS",
      "DESCRIPTION",
      // Como o modelo de book da Wellmix escreve (dono, 24/11/2026).
      "DESCRITION",
      "DESCRICAO",
      "REMARK",
      "REMARKS",
      "MODEL",
      "MODELO",
      "DESIGN",
      "备注",
    ],
  ],
  [
    "name",
    ["PRODUCT NAME", "NAME", "NOME", "PRODUTO", "ITEM NAME", "产品名称"],
  ],
  ["schedule", ["PURCHASE SCHEDULE", "PROGRAMACAO"]],
  ["interval", ["DEPARTURE INTERVAL IN DAYS", "DEPARTURE INTERVAL"]],
  ["purchaseQty", ["PURCHASE QTY IN PCS", "PURCHASE QTY"]],
  // Plano de compra da Wellmix na planilha da feira: total de peças da linha.
  [
    "plannedQty",
    ["TT PCS", "TOTAL PCS", "TT ORDER PCS", "TOTAL DE PECAS", "TOTAL PECAS"],
  ],
  // Número do item na planilha do booking (PRODUCT NUMBER LIST). Por último e
  // só por igualdade: "NO" no começo de outro cabeçalho ("NO OF CTN") não é ele.
  [
    "itemNumber",
    [
      "PRODUCT NUMBER LIST",
      "PRODUCT NUMBER",
      "PRODUCT NO",
      "ITEM NUMBER",
      "NO",
      "NR",
      "NUMERO",
      "SEQ",
      "序号",
    ],
  ],
];

/** Colunas que, preenchidas, dizem que a linha é um produto. */
const DATA_COLUMNS: SheetColumn[] = [
  "supplierName",
  "factoryItemCode",
  "price",
  "description",
  "name",
  "colorAssortment",
  "masterCartonQty",
  "moq",
];
/** Cabeçalho feito só de moedas, duas ou mais ("RMB USD", "USD OR RMB"). */
const CURRENCY_ONLY_HEADER =
  /^(RMB|CNY|USD|US|BRL|R|EUR)( (OR|OU|E|AND))?( (RMB|CNY|USD|US|BRL|R|EUR))+$/;
/** Cabeçalhos que abrem um grupo de subcolunas (SIZE → LENGTH, WIDTH, HEIGHT). */
const GROUP_HEADER = /\b(SIZE|TAMANHO|MEDIDAS?|DIMENSIONS?|DIMENSOES)\b|尺寸/;
/** Cabeçalho que fala de foto do item (singular, plural, pt, en e zh). */
const PHOTO_WORD =
  /\b(PHOTOS?|FOTOS?|PICTURES?|IMAGES?|IMAGEM|IMAGENS)\b|图片|照片/;
/** Cabeçalho do cartão do fornecedor (não é a foto do item). */
const CARD_WORD = /\b(CARD|CARTAO)\b|名片/;
/** Peso da caixa (não é por peça): fica de fora. */
const CARTON_WORD = /\b(CTN|CARTON|BOX|CX|CAIXA|MASTER)\b/;

export function normalizeHeader(raw: string): string {
  return raw
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Z0-9一-鿿]+/g, " ")
    .trim();
}

function matchColumn(header: string): SheetColumn | null {
  const h = normalizeHeader(header);
  if (!h) return null;
  for (const [column, synonyms] of HEADERS)
    if (synonyms.includes(h)) return column;
  // "RMB/USD", "USD / RMB", "US$ OR RMB": só nomes de moeda no cabeçalho é a
  // coluna da moeda de cada linha (planilha de booking de Yiwu).
  if (CURRENCY_ONLY_HEADER.test(h)) return "currency";
  // "FOB PRICE", "PRICE USD", "UNIT PRICE RMB": é o preço (o incoterm vem junto).
  if (/\b(PRICE|PRECO)\b|单价|价格/.test(h) && !/\bTOTAL\b/.test(h))
    return "price";
  // "PRODUCT PHOTO", "ITEM PICTURE", "PHOTO OF SAMPLE": a foto do item
  // (dono, 26/11/2026: "PHOTOS" no plural deixava a aba sem nenhuma foto).
  // O cartão do fornecedor ("BUSINESS CARD PHOTO") ficou acima, exato.
  if (PHOTO_WORD.test(h) && !CARD_WORD.test(h)) return "photo";
  // "N.W/CTN", "G.W BOX": peso da caixa, não da peça: ignorado.
  if (
    /\b(N ?W|G ?W|NET WEIGHT|GROSS WEIGHT|PESO)\b/.test(h) &&
    CARTON_WORD.test(h)
  )
    return null;
  for (const [column, synonyms] of HEADERS) {
    if (column === "incoterm" || column === "itemNumber") continue;
    for (const syn of synonyms) if (h.startsWith(`${syn} `)) return column;
  }
  return null;
}

/** Moeda escrita no cabeçalho do preço ("PRICE / U$", "PREÇO R$", "单价 RMB"). */
export function currencyInHeader(header: string): SheetCurrency | null {
  const h = header.toUpperCase();
  if (/BRL|R\$|REAL|REAIS/.test(h)) return "BRL";
  if (/RMB|CNY|¥|元|YUAN/.test(h)) return "RMB";
  if (/EUR|€/.test(h)) return "EUR";
  if (/USD|US\$|U\$|DOLLAR|美元/.test(h) || /(^|[^A-Z])\$/.test(h))
    return "USD";
  return null;
}

/** Incoterm escrito no cabeçalho do preço ("FOB PRICE"). */
function incotermInHeader(header: string): SheetIncoterm | null {
  const h = normalizeHeader(header);
  if (/\bFOB\b/.test(h) && !/\bEXW\b/.test(h)) return "FOB";
  if (/\bEXW\b/.test(h) && !/\bFOB\b/.test(h)) return "EXW";
  return null;
}

const num = (raw: string | undefined): number | null => {
  if (!raw) return null;
  // NFKC: dígitos e pontuação de largura total ("１７．８", comum nas
  // planilhas chinesas) viram os comuns antes de ler.
  let s = raw
    .normalize("NFKC")
    .trim()
    .replace(/[^\d.,-]/g, "");
  if (!s) return null;
  if (s.includes(",") && !s.includes(".")) s = s.replace(",", ".");
  else if (s.includes(",") && s.includes("."))
    s =
      s.lastIndexOf(",") > s.lastIndexOf(".")
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const text = (raw: string | undefined, max = 200): string | null => {
  const v = (raw ?? "").replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : null;
};

/** Data gravada como número de série do Excel (dias desde 1899-12-30) → ISO. */
function excelSerialDate(raw: string): string | null {
  if (!/^\d{5}(\.\d+)?$/.test(raw.trim())) return null;
  const days = Math.floor(Number(raw));
  if (days < 20000 || days > 80000) return null;
  return new Date(Date.UTC(1899, 11, 30) + days * 86_400_000).toISOString();
}

/** "350", "350 ml" → 350; "1.5L", "1,5 l" → 1500; texto ("A4") → null. */
function capacityMl(raw: string): number | null {
  const s = raw.trim();
  if (/^[\d.,]+\s*ML$/i.test(s) || /^[\d.,]+$/.test(s)) return num(s);
  if (/^[\d.,]+\s*L$/i.test(s)) {
    const l = num(s);
    return l === null ? null : Math.round(l * 1000);
  }
  return null;
}

export interface ParsedRow {
  /** Linha da aba como no Excel (1 = primeira). */
  row: number;
  values: Partial<Record<SheetColumn, string>>;
  /** Colunas sem campo próprio (cabeçalho original → valor), para guardar como informação. */
  extras?: Record<string, string>;
}

export interface ProductGroup {
  index: number;
  /** Linhas da aba (como no Excel) que formam o produto. */
  firstRow: number;
  lastRow: number;
  reading: ReadingValues;
  colors: string[];
  name: string | null;
  description: string | null;
  sizeText: string | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  notes: string | null;
  /**
   * Peças planejadas pela Wellmix na planilha (coluna "TT PCS"), somadas nas
   * linhas do grupo (cada cor tem a sua). Nulo: a planilha não traz.
   */
  plannedQty: number | null;
  /** A foto principal: a primeira de `photos`. */
  photo: SheetImage | null;
  /**
   * Todas as fotos do item na coluna da foto (de cima para baixo; a
   * primeira é a principal). Grupos antigos: só `photo`.
   */
  photos?: SheetImage[];
  card: SheetImage | null;
  /** PRODUCT NUMBER LIST da primeira linha do grupo. */
  itemNumber?: string | null;
  /** Programação, intervalo de saída e quantidade de compra, como a planilha escreveu. */
  schedule?: string | null;
  interval?: string | null;
  purchaseQty?: number | null;
  /** Colunas sem campo próprio, das linhas do grupo (valores diferentes juntos com " / "). */
  extras?: Record<string, string>;
}

export interface ParsedSheet {
  sheetName: string;
  /** Linha do cabeçalho (como no Excel). */
  headerRow: number;
  /** Coluna de cada campo reconhecido (índice do zero). */
  columns: Partial<Record<SheetColumn, number>>;
  /** Cabeçalho original de cada campo reconhecido. */
  headers: Partial<Record<SheetColumn, string>>;
  currency: SheetCurrency | null;
  rows: ParsedRow[];
  groups: ProductGroup[];
  warnings: string[];
  /** Cabeçalhos sem campo próprio (guardados em `extras`). */
  extraHeaders?: string[];
}

const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0];

/** Excel antigo (.xls, binário OLE): vai para o leitor BIFF8. */
export function isLegacyXls(bytes: Uint8Array): boolean {
  return OLE_SIGNATURE.every((b, i) => bytes[i] === b);
}

type Cells = string[][];

/** Quantas colunas conhecidas a linha tem (para achar o cabeçalho). */
function headerScore(line: string[] | undefined) {
  const found = new Set<SheetColumn>();
  for (const cell of line ?? []) {
    const col = cell && matchColumn(cell);
    if (col) found.add(col);
  }
  return found.size;
}

/** Linha do cabeçalho entre as 12 primeiras (a que mais colunas conhecidas tem). */
function findHeader(cells: Cells) {
  let index = -1;
  let best = 0;
  for (let r = 0; r < Math.min(cells.length, 12); r++) {
    const score = headerScore(cells[r]);
    if (score > best) {
      best = score;
      index = r;
    }
  }
  return { index, score: best };
}

/**
 * Lê a aba da ficha (a escolhida, ou a que tem o cabeçalho mais parecido) e
 * agrupa as linhas em produtos. Linhas seguidas com o mesmo código, descrição,
 * tamanho, preço e embalagem são o mesmo produto em cores diferentes.
 */
export function parseProductSheet(
  bytes: Uint8Array,
  options: {
    sheet?: string | null;
    defaultCurrency?: SheetCurrency | null;
    /**
     * Teto de produtos da aba (padrão `MAX_SHEET_PRODUCTS`, o da importação
     * de produtos). `null`: sem teto aqui; o book confere o total pelas
     * Configurações (`bookingMaxItems`, dono, 05/12/2026).
     */
    maxProducts?: number | null;
  } = {},
): ParsedSheet {
  // Excel atual (.xlsx, ZIP) ou antigo (.xls, OLE/BIFF8): o mesmo leitor por trás.
  let workbook: Workbook;
  try {
    workbook = isLegacyXls(bytes)
      ? openXlsWorkbook(bytes, { maxTotalBytes: WORKBOOK_MAX_BYTES })
      : openWorkbook(bytes, { maxTotalBytes: WORKBOOK_MAX_BYTES });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    // Excel 95 ou anterior (BIFF5): salvar como .xlsx.
    if (code === "xls_unsupported") throw new SheetImportError("xls_format");
    // Planilha com senha (.xls ou .xlsx): tirar a senha e enviar de novo.
    if (code === "xls_encrypted") throw new SheetImportError("sheet_encrypted");
    if (code === "xlsx_too_large") throw new SheetImportError("too_large");
    throw new SheetImportError("invalid_file");
  }
  const names = workbook.sheetNames();
  if (!names.length) throw new SheetImportError("invalid_file");
  const limits = {
    maxRows: MAX_SHEET_ROWS + 12,
    maxCols: 120,
    maxCellChars: 500,
    maxXmlBytes: SHEET_XML_MAX_BYTES,
  };
  const read = (name: string): Cells => {
    try {
      return workbook.readCells(name, limits).cells;
    } catch (error) {
      if (error instanceof Error && error.message === "xlsx_too_large")
        throw new SheetImportError("too_large");
      throw new SheetImportError("invalid_file");
    }
  };
  // Aba: a pedida; senão, entre as primeiras, a de cabeçalho mais parecido.
  let sheetName: string | null = null;
  let cells: Cells = [];
  let header = { index: -1, score: 0 };
  if (options.sheet && names.includes(options.sheet)) {
    sheetName = options.sheet;
    cells = read(sheetName);
    header = findHeader(cells);
  } else {
    for (const name of names.slice(0, MAX_SHEETS)) {
      const candidate = read(name);
      const found = findHeader(candidate);
      if (found.score > header.score) {
        sheetName = name;
        cells = candidate;
        header = found;
      }
      if (found.score >= 8) break;
    }
  }
  if (!sheetName || header.index < 0 || header.score < 4)
    throw new SheetImportError("no_header");
  const headerIndex = header.index;
  const row1 = cells[headerIndex] ?? [];
  const row2 = cells[headerIndex + 1] ?? [];
  const warnings: string[] = [];

  // Colunas: cabeçalho de uma linha ou de duas (grupo + subcoluna).
  const columns: Partial<Record<SheetColumn, number>> = {};
  const headers: Partial<Record<SheetColumn, string>> = {};
  const width = Math.max(row1.length, row2.length);
  const take = (col: SheetColumn | null, index: number, header: string) => {
    if (!col || columns[col] !== undefined) return false;
    columns[col] = index;
    headers[col] = header;
    return true;
  };
  // Colunas reconhecidas pelo cabeçalho da 1ª linha (sem grupo): se a 2ª linha
  // tiver valor numa delas, a 2ª linha é dado, não subcabeçalho. Rótulos
  // soltos que não são coluna ("45 DAYS") não contam.
  const plainRow1 = new Set<number>();
  let carry: string | null = null;
  for (let c = 0; c < width; c++) {
    const h1 = (row1[c] ?? "").trim();
    const h2 = (row2[c] ?? "").trim();
    if (h1) {
      const opensGroup = !!h2 && GROUP_HEADER.test(normalizeHeader(h1));
      carry = opensGroup ? h1 : null;
      if (opensGroup) {
        if (!take(matchColumn(`${h1} ${h2}`), c, `${h1} ${h2}`))
          take(matchColumn(h2), c, h2);
      } else {
        const own = matchColumn(h1);
        if (own) plainRow1.add(c);
        // Rótulo na 1ª linha e subcoluna na 2ª ("PRODUCT SIZE (CM)" / LENGTH).
        if (!take(own, c, h1) && h2) {
          if (!take(matchColumn(`${h1} ${h2}`), c, `${h1} ${h2}`))
            take(matchColumn(h2), c, h2);
        }
      }
    } else if (h2 && carry) {
      if (!take(matchColumn(`${carry} ${h2}`), c, `${carry} ${h2}`))
        take(matchColumn(h2), c, h2);
    } else {
      carry = null;
    }
  }
  const secondIsHeader =
    row2.some((v) => v && v.trim()) &&
    !row2.some((v, c) => !!(v && v.trim()) && plainRow1.has(c));
  if (secondIsHeader)
    for (let c = 0; c < width; c++) {
      const h2 = (row2[c] ?? "").trim();
      if (h2 && !(row1[c] ?? "").trim()) take(matchColumn(h2), c, h2);
    }
  const dataStart = headerIndex + (secondIsHeader ? 2 : 1);
  // Colunas sem campo próprio: guardadas como informação (cabeçalho original,
  // com a subcoluna quando o cabeçalho tem duas linhas). Repetido ganha "(2)".
  const taken = new Set(Object.values(columns));
  const extraColumns: Array<[number, string]> = [];
  const extraNames = new Set<string>();
  for (let c = 0; c < width; c++) {
    if (taken.has(c)) continue;
    const h1 = (row1[c] ?? "").replace(/\s+/g, " ").trim();
    const h2 = secondIsHeader
      ? (row2[c] ?? "").replace(/\s+/g, " ").trim()
      : "";
    let label = [h1, h2].filter(Boolean).join(" ").slice(0, 80);
    if (!label) continue;
    for (let n = 2; extraNames.has(label); n++) label = `${label} (${n})`;
    extraNames.add(label);
    extraColumns.push([c, label]);
  }
  const priceHeader = headers.price ?? "";
  const currency = currencyInHeader(priceHeader);
  const incoterm = incotermInHeader(priceHeader);

  // Linhas de produto.
  const rows: ParsedRow[] = [];
  let truncated = false;
  for (let r = dataStart; r < cells.length; r++) {
    const line = cells[r] ?? [];
    const values: Partial<Record<SheetColumn, string>> = {};
    for (const [col, index] of Object.entries(columns) as Array<
      [SheetColumn, number]
    >) {
      const v = (line[index] ?? "").trim();
      if (v) values[col] = v;
    }
    if (!DATA_COLUMNS.some((col) => values[col])) continue;
    if (rows.length >= MAX_SHEET_ROWS) {
      truncated = true;
      break;
    }
    const extras: Record<string, string> = {};
    for (const [index, label] of extraColumns) {
      const v = (line[index] ?? "").replace(/\s+/g, " ").trim();
      if (v) extras[label] = v.slice(0, 300);
    }
    rows.push({
      row: r + 1,
      values,
      ...(Object.keys(extras).length ? { extras } : {}),
    });
  }
  if (!rows.length) throw new SheetImportError("no_rows");
  if (truncated) warnings.push(`rows_truncated:${MAX_SHEET_ROWS}`);

  // Fotos (docs/BOOKING.md, "Fotos da planilha"): todas as imagens da aba.
  // A principal vem da coluna da foto; as das outras colunas da linha (fora
  // a do cartão) são fotos adicionais do item (dono, 26/11/2026: "nem
  // sempre existe essa coluna adicional", então vale qualquer coluna, e
  // sem ela nada muda). Sem coluna de foto reconhecida no cabeçalho, a
  // coluna da foto é a que tem mais imagens (fora a do cartão).
  const images = workbook.readImages(sheetName, {
    maxImages: MAX_IMAGES,
    maxImageBytes: MAX_IMAGE_BYTES,
    maxTotalBytes: MAX_IMAGES_TOTAL_BYTES,
  });
  let photoColumn = columns.photo;
  if (photoColumn === undefined) {
    photoColumn = busiestImageColumn(images, columns.businessCard);
    if (photoColumn !== undefined)
      warnings.push(`photo_column_guessed:${photoColumn + 1}`);
  }
  const groups = groupRows(
    rows,
    columns,
    images,
    currency ?? options.defaultCurrency ?? null,
    incoterm,
    warnings,
    photoColumn,
  );
  const maxProducts =
    options.maxProducts === undefined
      ? MAX_SHEET_PRODUCTS
      : options.maxProducts;
  if (maxProducts !== null && groups.length > maxProducts)
    throw new SheetImportError("too_many");
  return {
    sheetName,
    headerRow: headerIndex + 1,
    columns,
    headers,
    currency,
    rows,
    groups,
    warnings,
    extraHeaders: extraColumns.map(([, label]) => label),
  };
}

/** "33.5x24.8x1.5", "33,5 X 24,8 X 1,5 cm" → medidas; o resto é texto. */
function parseSize(input: string | undefined) {
  if (!input) return null;
  const raw = input.normalize("NFKC");
  const m =
    /(\d+(?:[.,]\d+)?)\s*[x×X*]\s*(\d+(?:[.,]\d+)?)\s*[x×X*]\s*(\d+(?:[.,]\d+)?)/.exec(
      raw,
    );
  if (!m) return null;
  const [l, w, h] = [m[1], m[2], m[3]].map((s) => num(s));
  return l && w && h ? { lengthCm: l, widthCm: w, heightCm: h } : null;
}

function groupRows(
  rows: ParsedRow[],
  columns: Partial<Record<SheetColumn, number>>,
  images: SheetImage[],
  currency: SheetCurrency | null,
  incoterm: SheetIncoterm | null,
  warnings: string[],
  photoColumn: number | undefined = columns.photo,
): ProductGroup[] {
  const groups: ProductGroup[] = [];
  let lastKey: string | null = null;
  for (const { row, values, extras } of rows) {
    const raw: Record<string, unknown> = {};
    for (const field of READING_FIELDS)
      if (values[field] !== undefined) raw[field] = values[field];
    // Moeda e incoterm: coluna própria, cabeçalho do preço ou a escolhida na
    // tela (só acompanham um preço; sem preço, a moeda não entra).
    raw.currency = values.price
      ? (values.currency ?? currency ?? undefined)
      : values.currency;
    if (!values.incoterm && incoterm) raw.incoterm = incoterm;
    // Data gravada como número de série do Excel.
    if (values.sheetDate)
      raw.sheetDate = excelSerialDate(values.sheetDate) ?? values.sheetDate;
    // Capacidade: ml (ou litros); "A4" / "8X10" é o tamanho (vai para o nome).
    const capacity = values.capacityMl;
    const ml = capacity ? capacityMl(capacity) : null;
    if (capacity) {
      if (ml !== null) raw.capacityMl = ml;
      else delete raw.capacityMl;
    }
    const reading = normalizeReading(raw);
    if (values.price && reading.price === undefined && !raw.currency)
      warnings.push(`row_${row}:price_without_currency`);
    const dims = parseSize(values.sizeText);
    // A medida inteira ("17.8x13.8x17.8") escrita na coluna do comprimento
    // (ou da largura, ou da altura): cada eixo sai dela.
    const cellDims =
      parseSize(values.lengthCm) ??
      parseSize(values.widthCm) ??
      parseSize(values.heightCm);
    const axis = (
      raw: string | undefined,
      key: "lengthCm" | "widthCm" | "heightCm",
    ) => {
      const whole = parseSize(raw);
      if (whole) return whole[key];
      // Dois números soltos ("60x40", "17.8-18"): não é uma medida só (antes
      // viravam um número colado, 6040).
      const numbers = (raw ?? "").normalize("NFKC").match(/\d+(?:[.,]\d+)?/g);
      return numbers && numbers.length > 1 ? null : num(raw);
    };
    const lengthCm =
      axis(values.lengthCm, "lengthCm") ??
      cellDims?.lengthCm ??
      dims?.lengthCm ??
      null;
    const widthCm =
      axis(values.widthCm, "widthCm") ??
      cellDims?.widthCm ??
      dims?.widthCm ??
      null;
    const heightCm =
      axis(values.heightCm, "heightCm") ??
      cellDims?.heightCm ??
      dims?.heightCm ??
      null;
    const sizeText =
      (capacity && ml === null ? text(capacity, 60) : null) ??
      (values.sizeText && !dims ? text(values.sizeText, 60) : null);
    const description = text(values.description, 120);
    const name = text(values.name, 160);
    const color = text(values.colorAssortment, 200);
    const noteParts = [
      values.schedule
        ? `Purchase schedule: ${text(values.schedule, 80)}`
        : null,
      values.interval
        ? `Departure interval (days): ${text(values.interval, 40)}`
        : null,
      values.purchaseQty
        ? `Purchase qty (pcs): ${text(values.purchaseQty, 40)}`
        : null,
    ].filter(Boolean) as string[];
    const key = JSON.stringify([
      reading.factoryItemCode ?? "",
      name ?? "",
      description ?? "",
      sizeText ?? "",
      lengthCm,
      widthCm,
      heightCm,
      reading.price ?? null,
      reading.currency ?? null,
      reading.masterCartonQty ?? null,
      reading.innerQty ?? null,
      reading.cbmPerCarton ?? null,
      reading.netWeightPcKg ?? null,
      reading.grossWeightPcKg ?? null,
      reading.moq ?? null,
      reading.material ?? "",
      reading.packageType ?? "",
      reading.incoterm ?? "",
    ]);
    const plannedRaw = num(values.plannedQty);
    const planned =
      plannedRaw !== null && plannedRaw > 0 && plannedRaw <= 1e9
        ? Math.round(plannedRaw)
        : null;
    const purchaseRaw = num(values.purchaseQty);
    const purchaseQty =
      purchaseRaw !== null && purchaseRaw <= 1e9
        ? Math.round(purchaseRaw)
        : null;
    const last = groups[groups.length - 1];
    if (last && key === lastKey) {
      last.lastRow = row;
      if (planned !== null) last.plannedQty = (last.plannedQty ?? 0) + planned;
      if (purchaseQty !== null)
        last.purchaseQty = (last.purchaseQty ?? 0) + purchaseQty;
      if (extras) {
        const merged = { ...(last.extras ?? {}) };
        for (const [k, v] of Object.entries(extras)) {
          const parts = (merged[k] ?? "").split(" / ").filter(Boolean);
          if (!parts.includes(v))
            merged[k] = [...parts, v].join(" / ").slice(0, 300);
        }
        last.extras = merged;
      }
      if (
        color &&
        !last.colors.some((c) => c.toLowerCase() === color.toLowerCase())
      )
        last.colors.push(color);
      continue;
    }
    lastKey = key;
    groups.push({
      index: groups.length,
      firstRow: row,
      lastRow: row,
      reading,
      colors: color ? [color] : [],
      name,
      description,
      sizeText,
      lengthCm,
      widthCm,
      heightCm,
      notes: noteParts.length ? noteParts.join("; ") : null,
      plannedQty: planned,
      photo: null,
      card: null,
      itemNumber: text(values.itemNumber, 40),
      schedule: text(values.schedule, 80),
      interval: text(values.interval, 40),
      purchaseQty,
      ...(extras ? { extras: { ...extras } } : {}),
    });
  }
  // Fotos: as imagens da coluna da foto cujo centro cai nas linhas do
  // grupo (a principal é a de cima); depois, as das outras colunas nas
  // linhas do grupo (fotos adicionais); o cartão, a primeira da coluna dele.
  const photos = assignImages(
    groups,
    images,
    photoColumn,
    columns.businessCard,
  );
  const cards = assignImages(groups, images, columns.businessCard, photoColumn);
  const taken = new Set<SheetImage>();
  for (const list of [...photos.values(), ...cards.values()])
    for (const img of list) taken.add(img);
  const others = assignOtherImages(
    groups,
    images.filter((img) => !taken.has(img)),
    [photoColumn, columns.businessCard],
  );
  for (const g of groups) {
    const mine = [
      ...(photos.get(g.index) ?? []),
      ...(others.get(g.index) ?? []),
    ];
    g.photos = mine;
    g.photo = mine[0] ?? null;
    g.card = cards.get(g.index)?.[0] ?? null;
    g.reading.colorAssortment = g.colors.length
      ? g.colors.join(" / ").slice(0, 200)
      : g.reading.colorAssortment;
  }
  return groups;
}

/**
 * As imagens de outras colunas (nem a da foto nem a do cartão) cujo centro
 * cai nas linhas de um grupo: as fotos adicionais do item, da esquerda para
 * a direita e de cima para baixo. Imagem fora das linhas dos itens (o logo
 * acima do cabeçalho, por exemplo) fica de fora.
 */
export function assignOtherImages(
  groups: ReadonlyArray<Pick<ProductGroup, "index" | "firstRow" | "lastRow">>,
  images: SheetImage[],
  exclude: ReadonlyArray<number | undefined>,
): Map<number, SheetImage[]> {
  const out = new Map<number, SheetImage[]>();
  const skip = new Set(exclude.filter((c): c is number => c !== undefined));
  const byRow = [...groups].sort((a, b) => a.firstRow - b.firstRow);
  for (const img of images) {
    if (skip.has(imageCol(img))) continue;
    const row = imageRow(img);
    const g = byRow.find((x) => row >= x.firstRow - 1 && row <= x.lastRow - 1);
    if (!g) continue;
    const list = out.get(g.index) ?? [];
    list.push(img);
    out.set(g.index, list);
  }
  for (const list of out.values())
    list.sort(
      (a, b) => imageCol(a) - imageCol(b) || a.row - b.row || a.col - b.col,
    );
  return out;
}

/**
 * A coluna com mais imagens (pelo centro de cada uma), fora a do cartão:
 * a coluna da foto quando o cabeçalho não diz qual é.
 */
function busiestImageColumn(
  images: SheetImage[],
  cardColumn: number | undefined,
): number | undefined {
  const counts = new Map<number, number>();
  for (const img of images) {
    const c = imageCol(img);
    if (c === cardColumn) continue;
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let best: number | undefined;
  let most = 0;
  for (const [c, n] of counts)
    if (n > most || (n === most && best !== undefined && c < best)) {
      best = c;
      most = n;
    }
  return best;
}

/** Linhas do grupo na aba, do zero (a 1ª linha do Excel é a 0). */
const groupSpan = (g: Pick<ProductGroup, "firstRow" | "lastRow">) =>
  [g.firstRow - 1, g.lastRow - 1] as const;

/**
 * Imagens de uma coluna → grupos (docs/BOOKING.md, "Fotos da planilha").
 * Vale a célula do centro da imagem: a foto que começa um pouco acima da
 * linha (o canto na linha de cima) é da linha em que está quase toda. Na
 * coluna: a do centro, ou qualquer uma que a imagem cubra quando o centro
 * não cai na outra coluna de imagem (a foto larga demais que invade a
 * vizinha). Depois, o grupo que ficou sem foto pega a imagem que encosta
 * nas linhas dele: a que nenhum grupo pegou ou a segunda de um grupo
 * vizinho. Cada imagem vai para um grupo só; as de cada grupo ficam de
 * cima para baixo.
 */
export function assignImages(
  groups: ReadonlyArray<Pick<ProductGroup, "index" | "firstRow" | "lastRow">>,
  images: SheetImage[],
  column: number | undefined,
  otherColumn: number | undefined,
): Map<number, SheetImage[]> {
  const out = new Map<number, SheetImage[]>();
  if (column === undefined || !groups.length) return out;
  const candidates = images.filter((img) => {
    const center = imageCol(img);
    if (center === column) return true;
    if (center === otherColumn) return false;
    const last = Math.max(img.col, img.toCol ?? img.col);
    return img.col <= column && column <= last;
  });
  const byRow = [...groups].sort((a, b) => a.firstRow - b.firstRow);
  const groupAt = (row: number) => {
    let lo = 0;
    let hi = byRow.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const [first, last] = groupSpan(byRow[mid]);
      if (row < first) hi = mid - 1;
      else if (row > last) lo = mid + 1;
      else return byRow[mid];
    }
    return null;
  };
  const add = (index: number, img: SheetImage) => {
    const list = out.get(index) ?? [];
    list.push(img);
    out.set(index, list);
  };
  const loose: SheetImage[] = [];
  for (const img of candidates) {
    const g = groupAt(imageRow(img));
    if (g) add(g.index, img);
    else loose.push(img);
  }
  const touches = (
    img: SheetImage,
    g: Pick<ProductGroup, "firstRow" | "lastRow">,
  ) => {
    const [first, last] = groupSpan(g);
    return img.row <= last && Math.max(img.row, img.toRow ?? img.row) >= first;
  };
  const distance = (
    img: SheetImage,
    g: Pick<ProductGroup, "firstRow" | "lastRow">,
  ) => {
    const [first, last] = groupSpan(g);
    const row = imageRow(img);
    return row < first ? first - row : row > last ? row - last : 0;
  };
  for (const g of byRow) {
    if (out.get(g.index)?.length) continue;
    // A imagem solta (centro fora de qualquer grupo) que encosta no grupo.
    let best: { img: SheetImage; from: number | null } | null = null;
    let bestDistance = Infinity;
    for (const img of loose)
      if (touches(img, g) && distance(img, g) < bestDistance) {
        best = { img, from: null };
        bestDistance = distance(img, g);
      }
    // Ou a segunda de um grupo vizinho que encosta neste.
    if (!best)
      for (const [index, list] of out) {
        if (list.length < 2) continue;
        for (const img of list.slice(1))
          if (touches(img, g) && distance(img, g) < bestDistance) {
            best = { img, from: index };
            bestDistance = distance(img, g);
          }
      }
    if (!best) continue;
    if (best.from === null) loose.splice(loose.indexOf(best.img), 1);
    else {
      const list = out.get(best.from) ?? [];
      list.splice(list.indexOf(best.img), 1);
    }
    add(g.index, best.img);
  }
  for (const list of out.values())
    list.sort(
      (a, b) => a.row - b.row || imageRow(a) - imageRow(b) || a.col - b.col,
    );
  return out;
}

/* ------------------------------------------------------------------------ */
/* Importação                                                                */
/* ------------------------------------------------------------------------ */

/**
 * Resultado da importação: um produto com variações (o padrão de quem não
 * informa o modo) ou um produto por linha.
 */
export type SheetImportMode = "variants" | "products";
export const SHEET_IMPORT_MODES: readonly SheetImportMode[] = [
  "variants",
  "products",
];

export interface SheetImportOptions {
  lineId: string;
  /**
   * "Um produto com variações": o nome do produto. "Um produto por linha":
   * entra antes da descrição e do tamanho no nome ("Porta-retrato").
   */
  namePrefix?: string | null;
  /** Moeda do preço quando a planilha não diz. */
  defaultCurrency?: SheetCurrency | null;
  sheet?: string | null;
  /** Padrão "variants". */
  mode?: SheetImportMode | null;
  /**
   * Fornecedor escolhido no formulário (cadastro ativo): todos os produtos
   * desta importação são dele, qualquer que seja o nome escrito na planilha.
   * Sem ele vale o da coluna SUPPLIER NAME, como antes.
   */
  supplierId?: string | null;
}

/** Planilha enviada no formulário ou já subida direto ao armazenamento. */
export type SheetSource =
  | File
  | { fileKey: string; fileName?: string | null }
  /** Link de uma planilha do Google Sheets compartilhada com o link. */
  | { url: string }
  /**
   * Arquivo já guardado de uma importação anterior (o documento do lote): é
   * lido de novo e o lote novo aponta para o mesmo documento. Nada é enviado
   * outra vez e o arquivo guardado nunca é apagado.
   */
  | { documentId: string };

/** Uma variação criada/atualizada no modo "um produto com variações". */
export interface SheetImportVariantResult {
  /** Grupo da planilha (índice do zero). */
  index: number;
  rows: string;
  variantId: string | null;
  name: string;
  price: number | null;
  currency: string | null;
  moq: number | null;
  /** A variação tem foto (da planilha agora ou de antes). */
  photo: boolean;
  status: "created" | "updated" | "error";
  error: string | null;
}

export interface SheetImportRowResult {
  index: number;
  rows: string;
  name: string;
  productId: string | null;
  status: "created" | "updated" | "error";
  error: string | null;
  supplierName: string | null;
  photos: number;
  missing: SheetMissing[];
  /** Só no modo "variants": as variações do produto, na ordem da planilha. */
  variants?: SheetImportVariantResult[];
}

export interface SheetImportSummary extends Record<string, number> {
  groups: number;
  rows: number;
  /** Produtos criados/atualizados/com erro (no modo "variants", o produto único). */
  created: number;
  updated: number;
  errors: number;
  suppliersCreated: number;
  photos: number;
  /** Modo "variants": variações criadas, atualizadas e com erro. */
  variantsCreated: number;
  variantsUpdated: number;
  variantErrors: number;
}

export interface SheetImportResult {
  batchId: string;
  sheetName: string;
  summary: SheetImportSummary;
  results: SheetImportRowResult[];
  warnings: string[];
}

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Nome do produto: prefixo + descrição + tamanho; ou a coluna NAME quando existe. */
export function productNameFor(
  group: ProductGroup,
  prefix: string | null | undefined,
): string {
  const base =
    group.name ??
    [
      prefix?.trim() || null,
      group.description,
      group.sizeText ?? dimsText(group),
    ]
      .filter(Boolean)
      .join(" ");
  const fallback = group.reading.factoryItemCode
    ? `${prefix?.trim() || "Item"} ${group.reading.factoryItemCode}`
    : `${prefix?.trim() || "Item"} ${group.firstRow}`;
  return (base.trim() || fallback).slice(0, 160);
}

function dimsText(g: ProductGroup) {
  return g.lengthCm && g.widthCm && g.heightCm
    ? `${g.lengthCm}×${g.widthCm}×${g.heightCm} cm`
    : null;
}

function sheetInputFrom(r: ReadingValues, notes: string | null): SheetInput {
  const n = (k: ReadingField) =>
    typeof r[k] === "number" ? (r[k] as number) : undefined;
  const s = (k: ReadingField) =>
    typeof r[k] === "string" ? (r[k] as string) : undefined;
  return {
    sheetDate: s("sheetDate"),
    location: s("location"),
    supplierName: s("supplierName"),
    supplierStore: s("supplierStore"),
    supplierPhone: s("supplierPhone"),
    factoryItemCode: s("factoryItemCode"),
    incoterm: s("incoterm") as SheetIncoterm | undefined,
    currency: s("currency") as SheetCurrency | undefined,
    price: n("price"),
    moq: n("moq"),
    masterCartonQty: n("masterCartonQty"),
    innerQty: n("innerQty"),
    netWeightPcKg: n("netWeightPcKg"),
    grossWeightPcKg: n("grossWeightPcKg"),
    cbmPerCarton: n("cbmPerCarton"),
    capacityMl: n("capacityMl"),
    packageType: s("packageType"),
    colorAssortment: s("colorAssortment"),
    material: s("material"),
    powerDetail: s("powerDetail"),
    ...(notes ? { notes } : {}),
  };
}

/**
 * Fornecedor da linha: o cadastrado com o mesmo nº de loja ou o mesmo nome;
 * senão, cadastra (nome, loja, telefone, cidade). O cadastro que existe
 * ganha o que lhe falta (loja, telefone), sem trocar o que já tem.
 */
async function resolveSupplier(
  user: User,
  reading: ReadingValues,
  suppliers: Party[],
): Promise<{ party: Party; created: boolean } | null> {
  const store = getStore();
  const name =
    typeof reading.supplierName === "string" ? reading.supplierName : null;
  const code =
    typeof reading.supplierStore === "string" ? reading.supplierStore : null;
  const phone =
    typeof reading.supplierPhone === "string" ? reading.supplierPhone : null;
  const city = typeof reading.location === "string" ? reading.location : null;
  const found =
    (code && suppliers.find((p) => norm(p.storeNumber) === norm(code))) ||
    (name && suppliers.find((p) => norm(p.name) === norm(name))) ||
    null;
  if (found) {
    const patch: Partial<Party> = {};
    if (!found.storeNumber && code) patch.storeNumber = code.slice(0, 60);
    if (!found.phone && phone) patch.phone = phone.slice(0, 40);
    if (!found.city && city) patch.city = city.slice(0, 80);
    if (Object.keys(patch).length) {
      const updated = await store.update("parties", found.id, patch);
      Object.assign(found, updated);
    }
    return { party: found, created: false };
  }
  if (!name) return null;
  const party = await store.create("parties", {
    ...PARTY_EXTRA_DEFAULTS,
    // O fornecedor que vem de dentro da planilha (nome ou nº da loja) é a
    // fábrica: nasce Factory (dono, 07/12/2026). O escolhido na tela já é
    // um cadastro e não passa por aqui.
    type: "factory",
    name: name.slice(0, 160),
    country: "China",
    email: null,
    phone: phone?.slice(0, 40) ?? null,
    taxId: null,
    notes: "Cadastrado pela importação da ficha técnica.",
    city: city?.slice(0, 80) ?? null,
    address: null,
    contactName: null,
    wechat: null,
    storeNumber: code?.slice(0, 60) ?? null,
    active: true,
  });
  await audit(
    user,
    "party.create",
    "party",
    party.id,
    `${party.name} (importação da ficha técnica)`,
  );
  suppliers.push(party);
  return { party, created: true };
}

async function attachPhoto(
  user: User,
  productId: string,
  image: SheetImage | null,
  kind: "supplier" | "business_card",
  existingKinds: Set<string>,
): Promise<number> {
  if (!image || existingKinds.has(kind)) return 0;
  const file = new File([new Uint8Array(image.bytes)], image.name, {
    type: image.mime,
  });
  const photos = await addPhotos(user, { productId }, [file], kind);
  if (photos.length) existingKinds.add(kind);
  return photos.length;
}

/** Bytes e nome da planilha: do formulário ou do arquivo já subido direto. */
export async function sheetBytes(source: SheetSource) {
  if (source instanceof File) {
    if (source.size === 0) throw new SheetImportError("file_required");
    return {
      bytes: new Uint8Array(await source.arrayBuffer()),
      name: source.name || "ficha.xlsx",
    };
  }
  if ("url" in source) {
    const { fetchGoogleSheetXlsx, GoogleSheetError } =
      await import("./google-sheet");
    try {
      return await fetchGoogleSheetXlsx(source.url);
    } catch (error) {
      if (error instanceof GoogleSheetError)
        throw new SheetImportError(error.message);
      throw new SheetImportError("sheet_fetch_failed");
    }
  }
  if ("documentId" in source) {
    // Arquivo guardado de uma importação anterior: só leitura.
    const store = getStore();
    const doc = await store.get("documents", source.documentId);
    const kept = doc ? await store.getFile(doc.storageKey) : null;
    if (!doc || !kept || kept.bytes.length === 0)
      throw new SheetImportError("file_gone");
    return { bytes: kept.bytes, name: doc.name || kept.name || "ficha.xlsx" };
  }
  const stored = await getStore().getFile(source.fileKey);
  if (!stored || stored.bytes.length === 0)
    throw new SheetImportError("file_required");
  return {
    bytes: stored.bytes,
    name: source.fileName || stored.name || "ficha.xlsx",
  };
}

/** O que as duas formas de importar compartilham. */
interface ImportContext {
  user: User;
  options: SheetImportOptions;
  mode: SheetImportMode;
  parsed: ParsedSheet;
  /** Id do lote, gerado antes para as variações apontarem para ele. */
  batchId: string;
  /** Nome do arquivo lido. */
  fileName: string;
  suppliers: Party[];
  /** Fornecedor escolhido no formulário (vale no lugar do da planilha). */
  chosenSupplier: Party | null;
  /** Produtos em que um grupo pode cair. */
  products: Product[];
  summary: SheetImportSummary;
  results: SheetImportRowResult[];
  decisions: Record<string, string>;
  warnings: string[];
}

const rowsLabel = (g: Pick<ProductGroup, "firstRow" | "lastRow">) =>
  g.firstRow === g.lastRow ? String(g.firstRow) : `${g.firstRow}–${g.lastRow}`;

const errorText = (error: unknown) =>
  (error instanceof Error ? error.message : "unexpected").slice(0, 120);

/**
 * Importa a planilha: cada produto é cadastrado ou atualizado (mesmo nome na
 * mesma linha de produto e mesmo fornecedor), com a ficha mestre e as fotos,
 * e o resultado diz o que falta em cada um. No modo padrão a planilha inteira
 * é um produto e cada grupo de linhas, uma variação. O arquivo fica guardado
 * como evidência do lote.
 */
export async function importProductSheet(
  user: User,
  source: SheetSource,
  options: SheetImportOptions,
): Promise<SheetImportResult> {
  assertWellmix(user);
  const mode: SheetImportMode =
    options.mode === "products" ? options.mode : "variants";
  const store = getStore();
  const line = options.lineId
    ? await store.get("product_lines", options.lineId)
    : null;
  if (!line) throw new SheetImportError("line_required");
  const chosenSupplier = options.supplierId
    ? await store.get("parties", options.supplierId)
    : null;
  if (
    options.supplierId &&
    (!chosenSupplier ||
      !isMainSupplierType(chosenSupplier.type) ||
      !chosenSupplier.active)
  )
    throw new SheetImportError("supplier_invalid");
  const currency =
    options.defaultCurrency &&
    (SHEET_CURRENCIES as readonly string[]).includes(options.defaultCurrency)
      ? options.defaultCurrency
      : null;
  const file = await sheetBytes(source);
  const parsed = parseProductSheet(file.bytes, {
    sheet: options.sheet,
    defaultCurrency: currency,
  });

  const [suppliers, products] = await Promise.all([
    // O fornecedor de dentro da planilha é a fábrica: procurado entre as
    // Factory e o cadastro antigo de Fornecedor (dono, 07/12/2026).
    store.list("parties", {
      filter: { type: [...BOOK_FACTORY_MATCH_TYPES] as PartyType[] },
    }),
    store.list("products"),
  ]);
  const ctx: ImportContext = {
    user,
    options,
    mode,
    parsed,
    batchId: randomUUID(),
    fileName: file.name,
    suppliers,
    chosenSupplier,
    products,
    summary: {
      groups: parsed.groups.length,
      rows: parsed.rows.length,
      created: 0,
      updated: 0,
      errors: 0,
      suppliersCreated: 0,
      photos: 0,
      variantsCreated: 0,
      variantsUpdated: 0,
      variantErrors: 0,
    },
    results: [],
    decisions: {},
    warnings: parsed.warnings,
  };
  if (mode === "variants") await importAsVariants(ctx);
  else await importAsProducts(ctx);
  const { summary, results, decisions } = ctx;

  // Lote: evidência (arquivo guardado) e histórico do que entrou. A planilha
  // baixada do Google fica guardada como se tivesse sido enviada. Arquivo de
  // uma importação anterior: o lote novo aponta para o mesmo documento (nada
  // é enviado de novo nem apagado).
  const fileDocumentId =
    !(source instanceof File) && "documentId" in source
      ? source.documentId
      : ((
          await (
            source instanceof File
              ? uploadDocument(user, source, {
                  type: "attachment",
                  visibility: "internal",
                })
              : "url" in source
                ? uploadDocument(
                    user,
                    new File([new Uint8Array(file.bytes)], file.name, {
                      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    }),
                    { type: "attachment", visibility: "internal" },
                  )
                : registerUploadedDocument(user, source.fileKey, {
                    type: "attachment",
                    visibility: "internal",
                  })
          ).catch(() => null)
        )?.id ?? null);
  const headers = Object.values(parsed.headers).filter(Boolean) as string[];
  const batch: ImportBatch = await store.create("import_batches", {
    id: ctx.batchId,
    entity: SHEET_IMPORT_ENTITY,
    fileDocumentId,
    fileName: file.name.slice(0, 255),
    sheetName: parsed.sheetName.slice(0, 120),
    headers,
    rows: parsed.rows
      .slice(0, 500)
      .map((r) =>
        Object.fromEntries(
          (Object.entries(r.values) as Array<[SheetColumn, string]>).map(
            ([col, v]) => [parsed.headers[col] ?? col, v],
          ),
        ),
      ),
    mapping: {
      __lineId: options.lineId,
      __namePrefix: options.namePrefix?.trim() || "",
      __currency: parsed.currency ?? currency ?? "",
      __mode: mode,
      ...(chosenSupplier ? { __supplierId: chosenSupplier.id } : {}),
      ...Object.fromEntries(
        (Object.entries(parsed.headers) as Array<[SheetColumn, string]>).map(
          ([col, h]) => [h, col],
        ),
      ),
    },
    decisions,
    status: "imported",
    summary,
    rowCount: parsed.rows.length,
    createdByUserId: user.id,
  });
  await audit(
    user,
    "import.sheet",
    "import_batch",
    batch.id,
    `Ficha técnica ${batch.fileName}: ${summary.created} criados, ${summary.updated} atualizados, ${summary.errors} erros, ${summary.suppliersCreated} fornecedor(es) novo(s), ${summary.photos} foto(s)` +
      (mode === "variants"
        ? `, ${summary.variantsCreated} variação(ões) criada(s), ${summary.variantsUpdated} atualizada(s), ${summary.variantErrors} com erro`
        : ""),
  );
  return {
    batchId: batch.id,
    sheetName: parsed.sheetName,
    summary,
    results,
    warnings: parsed.warnings,
  };
}

/**
 * Fotos do grupo no produto: a da coluna PHOTO entra como foto do fornecedor
 * (imagem do produto no catálogo, provisória) e a do cartão vira o cartão do
 * fornecedor. Nunca repete: o tipo de foto que o produto já tem não entra de
 * novo. A foto original (evidência) é da equipe: continua pendente na ficha.
 * Devolve quantas entraram.
 */
async function attachGroupPhotos(
  user: User,
  productId: string,
  group: ProductGroup,
): Promise<number> {
  const kinds = new Set(
    (await getStore().list("product_photos", { filter: { productId } })).map(
      (p) => p.kind as string,
    ),
  );
  // Produto que já tem a foto original (da equipe, ou a da planilha guardada
  // assim pela versão anterior) não precisa da foto do fornecedor de novo.
  if (kinds.has("original")) kinds.add("supplier");
  return (
    (await attachPhoto(user, productId, group.photo, "supplier", kinds)) +
    (await attachPhoto(user, productId, group.card, "business_card", kinds))
  );
}

/**
 * Produto do grupo: o que existe na mesma linha com o mesmo nome e o mesmo
 * fornecedor (ou sem fornecedor); nome igual de outro fornecedor vira produto
 * novo, com o fornecedor no nome.
 */
/**
 * O fornecedor principal do produto: o escolhido na tela ou o cadastro antigo
 * de Fornecedor achado pela planilha; a Factory fica fora (dono, 07/12/2026).
 */
const mainSupplierId = (party: Party | null | undefined) =>
  party && isMainSupplierType(party.type) ? party.id : null;

async function matchProduct(
  products: Product[],
  lineId: string,
  name: string,
  supplierId: string | null,
  supplierName: string | null,
  factory: Party | null = null,
): Promise<{ existing: Product | undefined; name: string }> {
  const sameName = products.filter(
    (p) => p.lineId === lineId && norm(p.name) === norm(name),
  );
  let existing: Product | undefined;
  if (factory && !supplierId) {
    // Só a Factory da planilha (ela não é o fornecedor principal; dono,
    // 07/12/2026): o produto dela é o sem fornecedor principal cuja ficha
    // mestre é da mesma fábrica (nome ou nº da loja) ou não diz a fábrica.
    for (const p of sameName) {
      if (p.supplierId) continue;
      const sheet = await getProductSheet(p.id).catch(() => null);
      const sheetName = norm(sheet?.supplierName);
      const sheetStore = norm(sheet?.supplierStore);
      const same =
        (!sheetName && !sheetStore) ||
        (!!sheetName && sheetName === norm(factory.name)) ||
        (!!sheetStore && sheetStore === norm(factory.storeNumber));
      if (same) {
        existing = p;
        break;
      }
    }
  } else
    existing = sameName.find(
      (p) => !p.supplierId || !supplierId || p.supplierId === supplierId,
    );
  if (!existing && sameName.length && supplierName)
    return { existing, name: `${name} · ${supplierName}`.slice(0, 160) };
  return { existing, name };
}

/** Um produto por grupo (modo "products"). */
async function importAsProducts(ctx: ImportContext): Promise<void> {
  const {
    user,
    options,
    parsed,
    suppliers,
    chosenSupplier,
    products,
    summary,
    results,
    decisions,
  } = ctx;
  const store = getStore();
  const namesUsed = new Set<string>();
  for (const group of parsed.groups) {
    const result: SheetImportRowResult = {
      index: group.index,
      rows: rowsLabel(group),
      name: productNameFor(group, options.namePrefix),
      productId: null,
      status: "error",
      error: null,
      supplierName: null,
      photos: 0,
      missing: [],
    };
    results.push(result);
    try {
      const supplier = chosenSupplier
        ? { party: chosenSupplier, created: false }
        : await resolveSupplier(user, group.reading, suppliers);
      if (supplier?.created) summary.suppliersCreated++;
      result.supplierName = supplier?.party.name ?? null;
      // A Factory da planilha não é o fornecedor principal do produto.
      const supplierId = mainSupplierId(supplier?.party);
      const supplierSku =
        typeof group.reading.factoryItemCode === "string"
          ? group.reading.factoryItemCode.slice(0, 60)
          : null;
      const sizes = {
        lengthCm: group.lengthCm,
        widthCm: group.widthCm,
        heightCm: group.heightCm,
      };
      // Mesmo nome na mesma linha: só do mesmo fornecedor (ou sem fornecedor).
      // Nome igual de outro fornecedor: produto novo, com o fornecedor no nome.
      const matched = await matchProduct(
        products,
        options.lineId,
        result.name,
        supplierId,
        supplier?.party.name ?? null,
        supplierId ? null : (supplier?.party ?? null),
      );
      let existing = matched.existing;
      let name = matched.name;
      // Dois grupos da planilha com o mesmo nome: código da fábrica, depois um contador.
      if (namesUsed.has(norm(name))) {
        const code = group.reading.factoryItemCode;
        const withCode = code ? `${name} · ${code}`.slice(0, 160) : null;
        if (withCode && !namesUsed.has(norm(withCode))) name = withCode;
        else {
          const base = withCode ?? name;
          let n = 2;
          while (namesUsed.has(norm(`${base} (${n})`))) n++;
          name = `${base} (${n})`.slice(0, 160);
        }
        existing = undefined;
      }
      namesUsed.add(norm(name));
      result.name = name;
      let product: Product;
      if (existing) {
        const patch: Partial<Product> = {};
        if (supplierId) patch.supplierId = supplierId;
        if (supplierSku) patch.supplierSku = supplierSku;
        for (const [k, v] of Object.entries(sizes) as Array<
          [keyof typeof sizes, number | null]
        >)
          if (v !== null) patch[k] = v;
        product = Object.keys(patch).length
          ? await store.update("products", existing.id, patch)
          : existing;
        if (supplierId)
          await syncMainSupplierLink(
            user,
            {
              supplierId: existing.supplierId,
              supplierSku: existing.supplierSku,
            },
            { supplierId, supplierSku: supplierSku ?? existing.supplierSku },
            product.id,
          );
        result.status = "updated";
        summary.updated++;
      } else {
        product = await store.create("products", {
          ...PRODUCT_EXTRA_DEFAULTS,
          lineId: options.lineId,
          name,
          sku: null,
          specification: null,
          supplierId,
          supplierSku,
          material:
            typeof group.reading.material === "string"
              ? group.reading.material.slice(0, 120)
              : null,
          ...sizes,
          active: true,
          source: "import",
        });
        products.push(product);
        // Já existe: uma falha daqui em diante fica registrada com o produto
        // (a tentativa seguinte sabe qual completar).
        result.productId = product.id;
        if (supplierId)
          await syncMainSupplierLink(
            user,
            { supplierId: null, supplierSku: null },
            { supplierId, supplierSku },
            product.id,
          );
        await audit(
          user,
          "product.create",
          "product",
          product.id,
          `${name} (importação da ficha técnica)`,
        );
        result.status = "created";
        summary.created++;
      }
      result.productId = product.id;
      const saved = await saveProductSheet(
        user,
        product.id,
        sheetInputFrom(group.reading, group.notes),
      );
      result.photos += await attachGroupPhotos(user, product.id, group);
      summary.photos += result.photos;
      result.missing = saved.missing;
      decisions[String(group.index)] = `${result.status}:${product.id}`;
    } catch (error) {
      // Falha depois de criar o produto: ele existe (fica no resultado), mas
      // o grupo conta como erro, não duas vezes.
      if (result.status === "created") summary.created--;
      if (result.status === "updated") summary.updated--;
      result.status = "error";
      result.error = errorText(error);
      summary.errors++;
      decisions[String(group.index)] =
        `error:${result.productId ?? "-"}:${result.error}`;
    }
  }
}

/** Valores de uma variação a partir do grupo da planilha. */
function variantInputFrom(
  group: ProductGroup,
  sortOrder: number,
): VariantInput {
  const r = group.reading;
  const n = (k: ReadingField) =>
    typeof r[k] === "number" ? (r[k] as number) : null;
  const s = (k: ReadingField) =>
    typeof r[k] === "string" ? (r[k] as string) : null;
  return {
    name: productNameFor(group, null),
    factoryItemCode: s("factoryItemCode"),
    sizeText: group.sizeText,
    price: n("price"),
    currency: s("currency"),
    moq: n("moq"),
    masterBoxQty: n("masterCartonQty"),
    innerBoxQty: n("innerQty"),
    netWeightKg: n("netWeightPcKg"),
    grossWeightKg: n("grossWeightPcKg"),
    cbm: n("cbmPerCarton"),
    lengthCm: group.lengthCm,
    widthCm: group.widthCm,
    heightCm: group.heightCm,
    colorAssortment: s("colorAssortment"),
    material: s("material"),
    packageType: s("packageType"),
    capacityMl: n("capacityMl"),
    notes: group.notes,
    sortOrder,
  };
}

/**
 * Um produto por planilha; cada grupo vira uma variação (upsert pela chave
 * código + nome, para reimportar sem duplicar). Nome do produto: o "Nome
 * base" informado, senão o nome do primeiro grupo. Fornecedor: o do primeiro
 * grupo (grupos com outro fornecedor entram no mesmo produto, com aviso). A
 * foto da coluna PHOTO é a foto da variação; o cartão vale para o produto. No
 * fim, a ficha mestre e as colunas do produto espelham a variação de
 * referência, e o que falta sai dessa ficha. Variação que sumiu da planilha
 * fica como está (nunca se apaga).
 */
async function importAsVariants(ctx: ImportContext): Promise<void> {
  const {
    user,
    options,
    parsed,
    batchId,
    suppliers,
    chosenSupplier,
    products,
    summary,
    results,
    decisions,
    warnings,
  } = ctx;
  const store = getStore();
  const groups = parsed.groups;
  const first = groups[0];
  const prefix = options.namePrefix?.trim() || "";
  const result: SheetImportRowResult = {
    index: 0,
    rows: rowsLabel({
      firstRow: first.firstRow,
      lastRow: groups[groups.length - 1].lastRow,
    }),
    name: prefix ? prefix.slice(0, 160) : productNameFor(first, null),
    productId: null,
    status: "error",
    error: null,
    supplierName: null,
    photos: 0,
    missing: [],
    variants: [],
  };
  results.push(result);
  const variants = result.variants as SheetImportVariantResult[];
  try {
    const supplier = chosenSupplier
      ? { party: chosenSupplier, created: false }
      : await resolveSupplier(user, first.reading, suppliers);
    if (supplier?.created) summary.suppliersCreated++;
    result.supplierName = supplier?.party.name ?? null;
    const supplierId = mainSupplierId(supplier?.party);
    const supplierOf = (g: ProductGroup) =>
      typeof g.reading.supplierName === "string" ? g.reading.supplierName : "";
    const others = [
      ...new Set(
        groups
          .map(supplierOf)
          .filter((n) => n && norm(n) !== norm(supplierOf(first))),
      ),
    ];
    if (others.length && !chosenSupplier)
      warnings.push(`supplier_mixed:${others.join(", ").slice(0, 120)}`);
    const supplierSku =
      typeof first.reading.factoryItemCode === "string"
        ? first.reading.factoryItemCode.slice(0, 60)
        : null;
    const matched = await matchProduct(
      products,
      options.lineId,
      result.name,
      supplierId,
      supplier?.party.name ?? null,
      supplierId ? null : (supplier?.party ?? null),
    );
    const existing = matched.existing;
    const name = matched.name;
    result.name = name;
    let product: Product;
    if (existing) {
      // Código e medidas vêm da variação de referência (sync); aqui só o fornecedor.
      product =
        supplierId && existing.supplierId !== supplierId
          ? await store.update("products", existing.id, { supplierId })
          : existing;
      if (supplierId)
        await syncMainSupplierLink(
          user,
          {
            supplierId: existing.supplierId,
            supplierSku: existing.supplierSku,
          },
          { supplierId, supplierSku: existing.supplierSku ?? supplierSku },
          product.id,
        );
      result.status = "updated";
      summary.updated++;
    } else {
      product = await store.create("products", {
        ...PRODUCT_EXTRA_DEFAULTS,
        lineId: options.lineId,
        name,
        sku: null,
        specification: null,
        supplierId,
        supplierSku,
        material:
          typeof first.reading.material === "string"
            ? first.reading.material.slice(0, 120)
            : null,
        lengthCm: first.lengthCm,
        widthCm: first.widthCm,
        heightCm: first.heightCm,
        active: true,
        source: "import",
      });
      products.push(product);
      if (supplierId)
        await syncMainSupplierLink(
          user,
          { supplierId: null, supplierSku: null },
          { supplierId, supplierSku },
          product.id,
        );
      await audit(
        user,
        "product.create",
        "product",
        product.id,
        `${name} (importação da ficha técnica, com variações)`,
      );
      result.status = "created";
      summary.created++;
    }
    result.productId = product.id;
    decisions["0"] = `${result.status}:${product.id}`;

    // Variações: uma por grupo, na ordem da planilha; a foto da coluna PHOTO
    // é a da variação (tipo supplier, com variantId), uma só por variação.
    const photos = await store.list("product_photos", {
      filter: { productId: product.id },
    });
    for (const [i, group] of groups.entries()) {
      const vr: SheetImportVariantResult = {
        index: group.index,
        rows: rowsLabel(group),
        variantId: null,
        name: productNameFor(group, null),
        price: null,
        currency: null,
        moq: null,
        photo: false,
        status: "error",
        error: null,
      };
      variants.push(vr);
      try {
        const { variant, created } = await upsertProductVariant(
          user,
          product.id,
          variantInputFrom(group, i),
          { importBatchId: batchId },
        );
        vr.variantId = variant.id;
        vr.name = variant.name;
        vr.price = variant.price;
        vr.currency = variant.currency;
        vr.moq = variant.moq;
        vr.status = created ? "created" : "updated";
        if (created) summary.variantsCreated++;
        else summary.variantsUpdated++;
        let photo =
          photos.find(
            (p) => p.variantId === variant.id && p.kind === "supplier",
          ) ?? null;
        if (!photo && group.photo) {
          const image = group.photo;
          const fileOf = new File([new Uint8Array(image.bytes)], image.name, {
            type: image.mime,
          });
          [photo = null] = await addPhotos(
            user,
            { productId: product.id, variantId: variant.id },
            [fileOf],
            "supplier",
          );
          if (photo) {
            photos.push(photo);
            result.photos++;
          }
        }
        if (photo) {
          vr.photo = true;
          if (variant.photoDocumentId !== photo.documentId)
            await setProductVariantPhoto(user, variant.id, photo.documentId);
        } else vr.photo = !!variant.photoDocumentId;
        decisions[`variant:${group.index}`] = `${vr.status}:${variant.id}`;
      } catch (error) {
        // Tabela das variações ainda não publicada: o produto fica, a
        // importação avisa para publicar o esquema (nada de variações pela metade).
        if (isSchemaMissing(error))
          throw new SheetImportError("schema_outdated");
        vr.status = "error";
        vr.error = errorText(error);
        summary.variantErrors++;
        decisions[`variant:${group.index}`] =
          `error:${vr.variantId ?? "-"}:${vr.error}`;
      }
    }
    // Cartão de visita: um por produto (o primeiro que a planilha tiver).
    const kinds = new Set(photos.map((p) => p.kind as string));
    const card = groups.find((g) => g.card)?.card ?? null;
    result.photos += await attachPhoto(
      user,
      product.id,
      card,
      "business_card",
      kinds,
    );
    summary.photos += result.photos;
    // Ficha mestre e colunas do produto = variação de referência (menor preço).
    await syncProductFromVariants(product.id, user);
    // Cabeçalho da planilha (comum a todas as variações): FOB/EXW, data, local,
    // fornecedor, loja, telefone e energia vão para a ficha mestre também.
    const head = sheetInputFrom(first.reading, null);
    const header: SheetInput = {};
    for (const k of [
      "incoterm",
      "sheetDate",
      "location",
      "supplierName",
      "supplierStore",
      "supplierPhone",
      "powerDetail",
    ] as const)
      if (head[k] !== undefined)
        (header as Record<string, unknown>)[k] = head[k];
    if (Object.keys(header).length)
      await saveProductSheet(user, product.id, header);
    result.missing = await productSheetMissing(
      product.id,
      await getProductSheet(product.id),
    );
  } catch (error) {
    if (result.status === "created") summary.created--;
    if (result.status === "updated") summary.updated--;
    result.status = "error";
    result.error = errorText(error);
    summary.errors++;
    decisions["0"] = `error:${result.productId ?? "-"}:${result.error}`;
  }
}

/** Decisão de um grupo do lote: situação, produto (se existe) e erro. */
export function batchDecision(decision: string): {
  status: "created" | "updated" | "error";
  productId: string | null;
  error: string | null;
} {
  const [status, ...rest] = decision.split(":");
  if (status === "created" || status === "updated")
    return { status, productId: rest.join(":") || null, error: null };
  const [productId, ...message] = rest;
  return {
    status: "error",
    productId: productId && productId !== "-" ? productId : null,
    error: message.join(":") || null,
  };
}

const VARIANT_DECISION = /^variant:(\d+)$/;

/** Lote de ficha técnica: produtos (ids) de cada grupo, para a tela de resultado. */
export function batchProductIds(batch: ImportBatch): string[] {
  return Object.entries(batch.decisions)
    .filter(([key]) => !VARIANT_DECISION.test(key))
    .map(([, d]) => batchDecision(d).productId)
    .filter((id): id is string => !!id);
}

/**
 * Modo com que o lote foi importado (lotes anteriores à opção: um produto
 * por linha; os do antigo "Mandar para o Booking" também eram um produto por
 * linha).
 */
export function importBatchMode(batch: ImportBatch): SheetImportMode {
  return batch.mapping?.__mode === "variants" ? "variants" : "products";
}

/** Lote no modo "variants": decisão de cada variação (grupo da planilha), na ordem. */
export function batchVariantDecisions(batch: ImportBatch): Array<{
  index: number;
  status: "created" | "updated" | "error";
  variantId: string | null;
  error: string | null;
}> {
  return Object.entries(batch.decisions)
    .map(([key, d]) => {
      const m = VARIANT_DECISION.exec(key);
      if (!m) return null;
      const { status, productId, error } = batchDecision(d);
      return { index: Number(m[1]), status, variantId: productId, error };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null)
    .sort((a, b) => a.index - b.index);
}
