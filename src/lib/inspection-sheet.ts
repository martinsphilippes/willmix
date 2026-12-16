import type {
  InspectionSheet,
  InspectionSheetStatus,
  Order,
  OrderItem,
  Product,
} from "@/lib/db/schema";

/*
 * Relatório de inspeção por produto do pedido (planilha FOR-CI-0001_02 da
 * Wellmix; docs/INSPECTION_SHEET.md). Aqui só a regra, sem banco: as colunas
 * da planilha na ordem dela, as fotos de cada coluna divididas em grupos, de
 * onde vem cada dado (o portal ou o fornecedor) e o que falta para enviar.
 */

/** Uma foto pedida dentro de uma coluna de foto da planilha. */
export interface PhotoSlot {
  key: string;
  /** "assortment": só quando o item tem sortimento (cores ou variações). */
  required: boolean | "assortment";
  /** Arquivo sem fundo (PNG ou PSD): não passa pela redução de foto. */
  file?: boolean;
}

/** Coluna de foto da planilha (D a H) e os grupos em que ela foi dividida. */
export interface PhotoColumn {
  key: string;
  slots: PhotoSlot[];
}

export const INSPECTION_PHOTO_COLUMNS: PhotoColumn[] = [
  {
    // D: "The item inside the package (Front – Back – Sides)".
    key: "packed",
    slots: [
      { key: "packed_front", required: true },
      { key: "packed_back", required: true },
      { key: "packed_sides", required: true },
    ],
  },
  {
    // E: "The item outside the package. In the case of assortment, photos
    // are required".
    key: "unpacked",
    slots: [
      { key: "unpacked", required: true },
      { key: "assortment", required: "assortment" },
    ],
  },
  {
    // F: "The item on the scale without the package" (o exemplo da planilha
    // traz também o item com a embalagem na balança).
    key: "scale",
    slots: [
      { key: "scale_unpacked", required: true },
      { key: "scale_packed", required: true },
    ],
  },
  {
    // G: "Photo of the master box on the scale, showing shipping marks".
    key: "master",
    slots: [
      { key: "master_scale", required: true },
      { key: "master_marks", required: true },
    ],
  },
  {
    // H: "Photo of the item without background (transparent). PSD or PNG".
    key: "cutout",
    slots: [{ key: "cutout", required: true, file: true }],
  },
];

export const INSPECTION_PHOTO_SLOTS: PhotoSlot[] =
  INSPECTION_PHOTO_COLUMNS.flatMap((c) => c.slots);

export const isInspectionPhotoSlot = (key: string) =>
  INSPECTION_PHOTO_SLOTS.some((s) => s.key === key);

/** Fotos por grupo: sobra para variações do sortimento e ângulos a mais. */
export const INSPECTION_SLOT_MAX = 8;

/** Colunas de dado da planilha (A a C e I a AC), na ordem dela. */
export const INSPECTION_FIELDS = [
  "trackNumber",
  "wellmixCode",
  "factoryCode",
  "productLengthCm",
  "productWidthCm",
  "productHeightCm",
  "packLengthCm",
  "packWidthCm",
  "packHeightCm",
  "ean13",
  "dun14Master",
  "dun14Inner",
  "currency",
  "price",
  "masterQty",
  "innerQty",
  "cartons",
  "pieces",
  // Medidas da caixa master (dono, 11/12/2026): só aqui; saíram do
  // Cadastrar produto. A validação leva ao cadastro e ao Sankhya (TGFVOA CX).
  "masterLengthCm",
  "masterWidthCm",
  "masterHeightCm",
  // Medidas da caixa inner (dono, 15/12/2026): também só aqui; exigidas
  // quando o produto tem inner. A validação leva ao Sankhya (TGFVOA IN).
  "innerLengthCm",
  "innerWidthCm",
  "innerHeightCm",
  "cbmPerCarton",
  "cbmTotal",
  "grossUnitKg",
  "netUnitKg",
  "grossMasterKg",
  "netMasterKg",
] as const;
export type InspectionField = (typeof INSPECTION_FIELDS)[number];

/** As três primeiras colunas ficam antes das fotos, como na planilha. */
export const INSPECTION_LEAD_FIELDS: InspectionField[] = [
  "trackNumber",
  "wellmixCode",
  "factoryCode",
];
export const INSPECTION_DATA_FIELDS: InspectionField[] =
  INSPECTION_FIELDS.filter((f) => !INSPECTION_LEAD_FIELDS.includes(f));

type FieldKind =
  "text" | "decimal" | "integer" | "ean13" | "dun14" | "currency";

interface FieldRule {
  kind: FieldKind;
  /**
   * "portal": só o portal informa; "fill": o fornecedor informa quando o
   * portal não tem; "calc": conta feita das outras colunas.
   */
  source: "portal" | "fill" | "calc";
  /** Pode ficar em branco no envio (ex.: produto sem caixa inner). */
  optional?: boolean;
}

export const INSPECTION_FIELD_RULES: Record<InspectionField, FieldRule> = {
  trackNumber: { kind: "text", source: "portal", optional: true },
  wellmixCode: { kind: "text", source: "portal", optional: true },
  factoryCode: { kind: "text", source: "fill" },
  productLengthCm: { kind: "decimal", source: "fill" },
  productWidthCm: { kind: "decimal", source: "fill" },
  productHeightCm: { kind: "decimal", source: "fill" },
  packLengthCm: { kind: "decimal", source: "fill" },
  packWidthCm: { kind: "decimal", source: "fill" },
  packHeightCm: { kind: "decimal", source: "fill" },
  ean13: { kind: "ean13", source: "fill" },
  // DUN-14 (dono, 15/12/2026): gerado pelo Sankhya (STP_CALCULA_EAN14) e
  // lido da consulta de produto; o fornecedor não informa nem contesta.
  dun14Master: { kind: "dun14", source: "portal", optional: true },
  dun14Inner: { kind: "dun14", source: "portal", optional: true },
  currency: { kind: "currency", source: "fill" },
  price: { kind: "decimal", source: "fill" },
  masterQty: { kind: "integer", source: "fill" },
  innerQty: { kind: "integer", source: "fill", optional: true },
  cartons: { kind: "integer", source: "calc", optional: true },
  pieces: { kind: "integer", source: "portal", optional: true },
  masterLengthCm: { kind: "decimal", source: "fill" },
  masterWidthCm: { kind: "decimal", source: "fill" },
  masterHeightCm: { kind: "decimal", source: "fill" },
  innerLengthCm: { kind: "decimal", source: "fill", optional: true },
  innerWidthCm: { kind: "decimal", source: "fill", optional: true },
  innerHeightCm: { kind: "decimal", source: "fill", optional: true },
  cbmPerCarton: { kind: "decimal", source: "fill" },
  cbmTotal: { kind: "decimal", source: "calc", optional: true },
  grossUnitKg: { kind: "decimal", source: "fill" },
  netUnitKg: { kind: "decimal", source: "fill" },
  grossMasterKg: { kind: "decimal", source: "fill" },
  netMasterKg: { kind: "decimal", source: "fill" },
};

/** Moedas da planilha ("Currency USD/RMB"). */
export const INSPECTION_CURRENCIES = ["USD", "RMB"] as const;

export type SheetValue = string | number | null;

export interface SheetCell {
  value: SheetValue;
  /** Quem informou: o portal, o fornecedor (no relatório) ou a conta. */
  from: "portal" | "supplier" | "calc" | null;
  /** O fornecedor informa esta coluna (o portal não tem o dado). */
  fillable: boolean;
  /**
   * O portal tem o dado e o fornecedor pode informar o que mediu, se for
   * diferente (coluna "medido").
   */
  contestable: boolean;
  /** O que o fornecedor mediu, diferente do portal; nulo = não contestou. */
  measured: SheetValue;
}

/**
 * Coluna do relatório → campo do cadastro do produto: o que a validação da
 * Wellmix copia para o cadastro e o que o fornecedor pode contestar. Track,
 * código Wellmix, moeda, preço e peças do pedido não são do cadastro.
 */
export const INSPECTION_PRODUCT_FIELDS: Partial<
  Record<InspectionField, keyof Product>
> = {
  factoryCode: "supplierSku",
  productLengthCm: "lengthCm",
  productWidthCm: "widthCm",
  productHeightCm: "heightCm",
  packLengthCm: "packLengthCm",
  packWidthCm: "packWidthCm",
  packHeightCm: "packHeightCm",
  ean13: "ean",
  masterQty: "masterBoxQty",
  innerQty: "innerBoxQty",
  masterLengthCm: "boxLengthCm",
  masterWidthCm: "boxWidthCm",
  masterHeightCm: "boxHeightCm",
  innerLengthCm: "innerBoxLengthCm",
  innerWidthCm: "innerBoxWidthCm",
  innerHeightCm: "innerBoxHeightCm",
  cbmPerCarton: "cbm",
  grossUnitKg: "grossWeightKg",
  netUnitKg: "netWeightKg",
  grossMasterKg: "masterGrossWeightKg",
  netMasterKg: "masterNetWeightKg",
};

/** Medidas da caixa inner: exigidas só com peças na inner. */
export const INNER_SIZE_FIELDS: readonly InspectionField[] = [
  "innerLengthCm",
  "innerWidthCm",
  "innerHeightCm",
];

export const isContestableField = (key: InspectionField) =>
  key in INSPECTION_PRODUCT_FIELDS;

/** Mesmo valor (número com vírgula ou ponto, texto sem caixa nem espaço). */
export function sameSheetValue(a: SheetValue, b: SheetValue): boolean {
  if (a === null || b === null) return a === b;
  const [x, y] = [Number(a), Number(b)];
  if (typeof a === "number" || typeof b === "number")
    return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < 1e-9;
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

export interface SheetRowInput {
  order: Pick<Order, "sankhyaTrackId" | "fobCurrency">;
  item: Pick<OrderItem, "quantity" | "unitPrice" | "variant" | "colors">;
  product: Partial<Product> | null;
  sheet: Pick<
    InspectionSheet,
    "photos" | "values" | "status" | "measured"
  > | null;
}

export interface SheetRow {
  status: InspectionSheetStatus;
  cells: Record<InspectionField, SheetCell>;
  /** Item com sortimento: as fotos de cada variação são obrigatórias. */
  assortment: boolean;
  missingFields: InspectionField[];
  missingSlots: string[];
  /** Peso bruto menor ou igual ao líquido (peça ou caixa master). */
  weightIssue: boolean;
  complete: boolean;
  /** Colunas em que o fornecedor mediu diferente do portal. */
  divergent: InspectionField[];
}

/** Tem valor: zero (ou negativo) no cadastro é dado que falta. */
const known = (v: unknown): v is string | number =>
  typeof v === "number" ? Number.isFinite(v) && v > 0 : !!v && v !== "";

const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** O que o portal já tem de cada coluna (variação do pedido antes do cadastro). */
export function portalValues(
  input: Omit<SheetRowInput, "sheet">,
): Record<InspectionField, SheetValue> {
  const { order, item, product: p } = input;
  const v = item.variant ?? null;
  const pick = (...values: unknown[]): SheetValue => {
    for (const x of values) if (known(x)) return x;
    return null;
  };
  const boxCbm =
    p?.boxLengthCm && p.boxWidthCm && p.boxHeightCm
      ? round((p.boxLengthCm * p.boxWidthCm * p.boxHeightCm) / 1_000_000, 4)
      : null;
  return {
    trackNumber: pick(order.sankhyaTrackId),
    wellmixCode: pick(p?.sku, p?.sankhyaCode),
    factoryCode: pick(v?.factoryItemCode, p?.supplierSku),
    productLengthCm: pick(v?.lengthCm, p?.lengthCm),
    productWidthCm: pick(v?.widthCm, p?.widthCm),
    productHeightCm: pick(v?.heightCm, p?.heightCm),
    packLengthCm: pick(p?.packLengthCm),
    packWidthCm: pick(p?.packWidthCm),
    packHeightCm: pick(p?.packHeightCm),
    ean13: pick(p?.ean),
    dun14Master: pick(p?.dun14Master),
    dun14Inner: pick(p?.dun14Inner),
    currency: known(item.unitPrice)
      ? pick(v?.currency, order.fobCurrency, p?.currency)
      : null,
    price: pick(item.unitPrice),
    masterQty: pick(v?.masterBoxQty, p?.masterBoxQty),
    innerQty: pick(v?.innerBoxQty, p?.innerBoxQty),
    cartons: null,
    pieces: item.quantity,
    masterLengthCm: pick(p?.boxLengthCm),
    masterWidthCm: pick(p?.boxWidthCm),
    masterHeightCm: pick(p?.boxHeightCm),
    innerLengthCm: pick(p?.innerBoxLengthCm),
    innerWidthCm: pick(p?.innerBoxWidthCm),
    innerHeightCm: pick(p?.innerBoxHeightCm),
    cbmPerCarton: pick(v?.cbm, p?.cbm, boxCbm),
    cbmTotal: null,
    grossUnitKg: pick(v?.grossWeightKg, p?.grossWeightKg),
    netUnitKg: pick(v?.netWeightKg, p?.netWeightKg),
    grossMasterKg: pick(p?.masterGrossWeightKg),
    netMasterKg: pick(p?.masterNetWeightKg),
  };
}

/** Item com sortimento (mais de uma cor, ou a variação diz o sortimento). */
export const hasAssortment = (item: SheetRowInput["item"]) =>
  (item.colors?.length ?? 0) > 1 || !!item.variant?.colorAssortment?.trim();

/** A linha do relatório de um item: cada coluna, de onde veio e o que falta. */
export function sheetRow(input: SheetRowInput): SheetRow {
  const portal = portalValues(input);
  const supplied = input.sheet?.values ?? {};
  const measuredBy = input.sheet?.measured ?? {};
  const cells = {} as Record<InspectionField, SheetCell>;
  const plain = { contestable: false, measured: null };
  for (const key of INSPECTION_FIELDS) {
    const rule = INSPECTION_FIELD_RULES[key];
    const fromPortal = portal[key];
    if (rule.source === "calc") {
      cells[key] = { value: null, from: null, fillable: false, ...plain };
      continue;
    }
    if (known(fromPortal)) {
      const contestable = isContestableField(key);
      const own = contestable ? measuredBy[key] : null;
      cells[key] = {
        value: fromPortal,
        from: "portal",
        fillable: false,
        contestable,
        measured: known(own) && !sameSheetValue(own, fromPortal) ? own : null,
      };
      continue;
    }
    const fillable = rule.source === "fill";
    const own = fillable ? supplied[key] : null;
    cells[key] = known(own)
      ? { value: own, from: "supplier", fillable, ...plain }
      : { value: null, from: null, fillable, ...plain };
  }
  // Caixas do pedido e CBM total: conta das colunas já resolvidas.
  const pieces = Number(cells.pieces.value);
  const perBox = Number(cells.masterQty.value);
  const cartons =
    Number.isFinite(pieces) && perBox > 0 ? Math.ceil(pieces / perBox) : null;
  cells.cartons = {
    value: cartons,
    from: cartons === null ? null : "calc",
    fillable: false,
    ...plain,
  };
  const cbm = Number(cells.cbmPerCarton.value);
  const total = cartons !== null && cbm > 0 ? round(cbm * cartons, 3) : null;
  cells.cbmTotal = {
    value: total,
    from: total === null ? null : "calc",
    fillable: false,
    ...plain,
  };

  const assortment = hasAssortment(input.item);
  const photos = input.sheet?.photos ?? {};
  const missingSlots = INSPECTION_PHOTO_SLOTS.filter(
    (s) =>
      (s.required === true || (s.required === "assortment" && assortment)) &&
      !photos[s.key]?.length,
  ).map((s) => s.key);
  // Com caixa inner (peças na inner), as medidas dela são exigidas.
  const withInner = Number(cells.innerQty.value) > 0;
  const missingFields = INSPECTION_FIELDS.filter(
    (key) =>
      cells[key].fillable &&
      (!INSPECTION_FIELD_RULES[key].optional ||
        (withInner && INNER_SIZE_FIELDS.includes(key))) &&
      !known(cells[key].value),
  );
  const heavier = (gross: InspectionField, net: InspectionField) => {
    const g = Number(cells[gross].value);
    const n = Number(cells[net].value);
    return known(cells[gross].value) && known(cells[net].value) && !(g > n);
  };
  // Só acusa o peso que o fornecedor pode corrigir aqui.
  const weightIssue =
    (heavier("grossUnitKg", "netUnitKg") &&
      (cells.grossUnitKg.fillable || cells.netUnitKg.fillable)) ||
    heavier("grossMasterKg", "netMasterKg");
  return {
    status: input.sheet?.status ?? "draft",
    cells,
    assortment,
    missingFields,
    missingSlots,
    weightIssue,
    complete: !missingFields.length && !missingSlots.length && !weightIssue,
    divergent: INSPECTION_FIELDS.filter((k) => cells[k].measured !== null),
  };
}

/**
 * O que a validação da linha copia para o cadastro do produto: o que o
 * fornecedor informou e o cadastro não tem; com `useMeasured`, também o que
 * ele mediu diferente (por cima do cadastro).
 */
export function productPatchOf(
  row: SheetRow,
  product: Partial<Product>,
  useMeasured: boolean,
): Partial<Product> {
  const patch: Record<string, string | number> = {};
  for (const key of INSPECTION_FIELDS) {
    const column = INSPECTION_PRODUCT_FIELDS[key];
    if (!column) continue;
    const cell = row.cells[key];
    if (cell.from === "supplier" && known(cell.value)) {
      if (!known(product[column])) patch[column] = cell.value;
    } else if (useMeasured && known(cell.measured))
      patch[column] = cell.measured;
  }
  return patch as Partial<Product>;
}

export class InspectionSheetValueError extends Error {
  constructor(public field: InspectionField) {
    super("inspection_sheet_invalid");
  }
}

/**
 * Valor digitado pelo fornecedor numa coluna: vazio = nulo (apaga); número
 * com vírgula ou ponto; EAN-13 e DUN-14 só com os dígitos certos.
 */
export function parseSheetValue(
  field: InspectionField,
  raw: string,
): string | number | null {
  const text = raw.trim();
  if (!text) return null;
  const { kind } = INSPECTION_FIELD_RULES[field];
  const fail = () => {
    throw new InspectionSheetValueError(field);
  };
  switch (kind) {
    case "text":
      return text.length <= 60 ? text : fail();
    case "currency": {
      const code = text.toUpperCase();
      return (INSPECTION_CURRENCIES as readonly string[]).includes(code)
        ? code
        : fail();
    }
    case "ean13":
    case "dun14": {
      const digits = text.replace(/[\s.-]/g, "");
      return new RegExp(`^\\d{${kind === "ean13" ? 13 : 14}}$`).test(digits)
        ? digits
        : fail();
    }
    default: {
      const n = Number(text.replace(/\s/g, "").replace(",", "."));
      if (!Number.isFinite(n) || n <= 0 || n > 1e9) return fail();
      if (kind === "integer" && !Number.isInteger(n)) return fail();
      return n;
    }
  }
}

/** O fornecedor pode mexer na linha: rascunho ou devolvida pela Wellmix. */
export const sheetEditable = (status: InspectionSheetStatus) =>
  status === "draft" || status === "rejected";

export interface SheetProgress {
  total: number;
  draft: number;
  submitted: number;
  approved: number;
  rejected: number;
  /** Todas enviadas (ou já aprovadas): a parte do fornecedor está feita. */
  sent: boolean;
  /** Todas aprovadas: a Wellmix validou o relatório. */
  approvedAll: boolean;
}

export function sheetProgress(
  statuses: InspectionSheetStatus[],
): SheetProgress {
  const count = (s: InspectionSheetStatus) =>
    statuses.filter((x) => x === s).length;
  const total = statuses.length;
  const approved = count("approved");
  const submitted = count("submitted");
  return {
    total,
    draft: count("draft"),
    submitted,
    approved,
    rejected: count("rejected"),
    sent: total > 0 && submitted + approved === total,
    approvedAll: total > 0 && approved === total,
  };
}
