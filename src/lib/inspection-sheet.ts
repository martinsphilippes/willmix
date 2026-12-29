import type {
  InspectionEvidenceReview,
  InspectionSheet,
  InspectionSheetStatus,
  Order,
  OrderItem,
  Product,
} from "@/lib/db/schema";
import { completion, type Completion } from "@/lib/completion";

/*
 * Inspeção por produto (docs/INSPECTION_SHEET.md). Desde 20/12/2026 (dono,
 * seção 10, o mapa "INSPEÇÃO"; vale por cima das seções anteriores), o que se
 * pede ao Supplier é, nesta ordem:
 *
 * 0. Fotos do sistema: a primeira foto do item no book (na balança, sobre a
 *    lousa branca com as anotações), para o Supplier comparar com o que foi
 *    vendido. Só para ver.
 * 1. Produto sem embalagem na balança.
 * 2. Produto com os 6 lados da embalagem.
 * 3. Produto com as cores misturadas (sortimento).
 * 4. Etiqueta do produto na embalagem.
 * 5. Caixa master, com o DUN legível.
 * 6. Caixa inner, com o DUN da inner legível.
 * 7. Foto comercial (a agência faz; o portal traz sozinho).
 * Vídeo do produto com e sem embalagem, funcionando.
 * Dados: EAN, DUN da master, peças na caixa, peso líquido,
 * peso bruto, CBM, peças na inner e DUN da inner. O portal mostra o que tem,
 * o Supplier informa o que leu, e o que passa de 5% (os códigos: diferente)
 * acende o alerta na hora.
 *
 * A Wellmix (ou o GP do book) diz Sim ou Não a cada foto, ao vídeo e a cada
 * dado; o Não leva o motivo, e o Supplier troca só o que foi recusado. Uma
 * linha por produto, não por variação: a foto do sortimento mostra as cores.
 * Aqui só a regra, sem banco.
 */

/** Versão do relatório: a linha gravada antes do mapa recomeça (seção 10). */
export const INSPECTION_MODEL = 2;

/** Uma foto (ou o vídeo) pedida ao Supplier. */
export interface PhotoSlot {
  key: string;
  /** Número no mapa (1 a 6; o vídeo não tem). */
  n: number | null;
  /**
   * "assortment": só com mais de uma variação ou cor; "inner": só com caixa
   * inner (peças na inner); "battery": só no produto com pilha ou bateria.
   */
  required: boolean | "assortment" | "inner" | "battery";
  /** Vídeo: arquivo, sem a redução de foto. */
  video?: boolean;
}

export const INSPECTION_PHOTO_SLOTS: PhotoSlot[] = [
  { key: "scale_unpacked", n: 1, required: true },
  { key: "package_sides", n: 2, required: true },
  { key: "assortment", n: 3, required: "assortment" },
  { key: "package_label", n: 4, required: true },
  { key: "master_dun", n: 5, required: true },
  { key: "inner_dun", n: 6, required: "inner" },
  // Depois da foto 7 (a comercial, que o portal traz; dono, 22/12/2026).
  { key: "battery_closure", n: 8, required: "battery" },
];
export const INSPECTION_VIDEO_SLOT: PhotoSlot = {
  key: "video",
  n: null,
  required: true,
  video: true,
};
/** Tudo o que o Supplier sobe: as fotos e o vídeo. */
export const INSPECTION_UPLOAD_SLOTS: PhotoSlot[] = [
  ...INSPECTION_PHOTO_SLOTS,
  INSPECTION_VIDEO_SLOT,
];
/** Foto 7: a foto comercial da agência, que o portal traz. */
export const COMMERCIAL_KEY = "commercial";

export const isInspectionPhotoSlot = (key: string) =>
  INSPECTION_UPLOAD_SLOTS.some((s) => s.key === key);

/** Fotos por grupo (ângulos a mais; os 6 lados cabem). */
export const INSPECTION_SLOT_MAX = 8;
/** Vídeos: um basta; sobra para o com e o sem embalagem separados. */
export const INSPECTION_VIDEO_MAX = 3;
export const slotMax = (key: string) =>
  key === INSPECTION_VIDEO_SLOT.key
    ? INSPECTION_VIDEO_MAX
    : INSPECTION_SLOT_MAX;

/**
 * Os oito dados do mapa, na ordem dele (o Wellmix confere um a um). O código
 * do item não entra: é ele que diz qual produto está sendo inspecionado
 * (`SheetRow.code`; dono, 23/12/2026).
 */
export const INSPECTION_CHECK_FIELDS = [
  "ean13",
  "dun14Master",
  "masterQty",
  "netUnitKg",
  "grossUnitKg",
  "cbmPerCarton",
  "innerQty",
  "dun14Inner",
] as const;

/**
 * Medidas da embalagem e das caixas (dono, 20/12/2026, resposta 6): continuam
 * pedidas (o Cadastrar produto e o Sankhya só as têm daqui), mas não passam
 * pela validação.
 */
export const INSPECTION_MEASURE_FIELDS = [
  "packLengthCm",
  "packWidthCm",
  "packHeightCm",
  "masterLengthCm",
  "masterWidthCm",
  "masterHeightCm",
  "innerLengthCm",
  "innerWidthCm",
  "innerHeightCm",
] as const;

export const INSPECTION_FIELDS = [
  ...INSPECTION_CHECK_FIELDS,
  ...INSPECTION_MEASURE_FIELDS,
] as const;
export type InspectionField = (typeof INSPECTION_FIELDS)[number];
export type InspectionCheckField = (typeof INSPECTION_CHECK_FIELDS)[number];

type FieldKind = "decimal" | "integer" | "ean13" | "dun14";

interface FieldRule {
  kind: FieldKind;
  /**
   * "check": o Supplier informa o que leu e o portal compara; "fill": o Supplier informa quando
   * o portal não tem (as medidas).
   */
  source: "check" | "fill";
  /** Comparação com o portal: igual (códigos) ou até 5% (números). */
  tolerance?: "exact" | "percent";
  /** Só com caixa inner. */
  inner?: boolean;
}

export const INSPECTION_FIELD_RULES: Record<InspectionField, FieldRule> = {
  ean13: { kind: "ean13", source: "check", tolerance: "exact" },
  dun14Master: { kind: "dun14", source: "check", tolerance: "exact" },
  masterQty: { kind: "integer", source: "check", tolerance: "percent" },
  netUnitKg: { kind: "decimal", source: "check", tolerance: "percent" },
  grossUnitKg: { kind: "decimal", source: "check", tolerance: "percent" },
  cbmPerCarton: { kind: "decimal", source: "check", tolerance: "percent" },
  innerQty: {
    kind: "integer",
    source: "check",
    tolerance: "percent",
    inner: true,
  },
  dun14Inner: {
    kind: "dun14",
    source: "check",
    tolerance: "exact",
    inner: true,
  },
  packLengthCm: { kind: "decimal", source: "fill" },
  packWidthCm: { kind: "decimal", source: "fill" },
  packHeightCm: { kind: "decimal", source: "fill" },
  masterLengthCm: { kind: "decimal", source: "fill" },
  masterWidthCm: { kind: "decimal", source: "fill" },
  masterHeightCm: { kind: "decimal", source: "fill" },
  innerLengthCm: { kind: "decimal", source: "fill", inner: true },
  innerWidthCm: { kind: "decimal", source: "fill", inner: true },
  innerHeightCm: { kind: "decimal", source: "fill", inner: true },
};

/** A tolerância da regra do mapa: 5% para cima ou para baixo. */
export const INSPECTION_TOLERANCE = 0.05;

export type SheetValue = string | number | null;

export interface SheetCell {
  /** O que vale na linha: o informado pelo Supplier ou, sem ele, o portal. */
  value: SheetValue;
  /** O que o portal tem (linha roxa do mapa). */
  system: SheetValue;
  /** O que o Supplier informou (linha laranja do mapa). */
  informed: SheetValue;
  from: "portal" | "supplier" | null;
  /** O Supplier informa este dado. */
  fillable: boolean;
  /** Informado fora da tolerância do portal (alerta). */
  outOfRange: boolean;
}

/**
 * O Cadastrar produto diz que o produto usa pilha ou bateria (também a do
 * acessório). Vale para o memorial de certificação e para a inspeção.
 */
export function usesBattery(
  registration: Readonly<Record<string, unknown>> | null | undefined,
): boolean {
  const r = registration ?? {};
  const text = (v: unknown) => typeof v === "string" && !!v.trim();
  return (
    Number(r.batteryQty || 0) + Number(r.accessoryBatteryQty || 0) > 0 ||
    text(r.batteryType) ||
    text(r.accessoryBatteryType)
  );
}

/** Dado do relatório → campo do cadastro (o que a validação copia). */
export const INSPECTION_PRODUCT_FIELDS: Partial<
  Record<InspectionField, keyof Product>
> = {
  ean13: "ean",
  masterQty: "masterBoxQty",
  innerQty: "innerBoxQty",
  netUnitKg: "netWeightKg",
  grossUnitKg: "grossWeightKg",
  cbmPerCarton: "cbm",
  packLengthCm: "packLengthCm",
  packWidthCm: "packWidthCm",
  packHeightCm: "packHeightCm",
  masterLengthCm: "boxLengthCm",
  masterWidthCm: "boxWidthCm",
  masterHeightCm: "boxHeightCm",
  innerLengthCm: "innerBoxLengthCm",
  innerWidthCm: "innerBoxWidthCm",
  innerHeightCm: "innerBoxHeightCm",
};

/** Os dados de cada variação (o EAN é de cada SKU). */
const PER_SKU_FIELDS: readonly InspectionField[] = ["ean13"];

/** Tem valor: zero (ou negativo) no cadastro é dado que falta. */
const known = (v: unknown): v is string | number =>
  typeof v === "number" ? Number.isFinite(v) && v > 0 : !!v && v !== "";

const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

const digits = (v: SheetValue) => String(v ?? "").replace(/\D/g, "");

/**
 * O informado bate com o portal: o código igual (só os dígitos), o número
 * dentro dos 5%. Sem um dos dois, não há o que comparar.
 */
export function withinTolerance(
  field: InspectionField,
  informed: SheetValue,
  system: SheetValue,
): boolean {
  if (!known(informed) || !known(system)) return true;
  const rule = INSPECTION_FIELD_RULES[field];
  if (rule.tolerance === "exact") return digits(informed) === digits(system);
  const [a, b] = [Number(informed), Number(system)];
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return true;
  return Math.abs(a - b) <= Math.abs(b) * INSPECTION_TOLERANCE + 1e-9;
}

export interface SheetRowInput {
  order: Pick<Order, "sankhyaTrackId">;
  /** O primeiro item do produto (a linha); as variações em `variants`. */
  item: Pick<OrderItem, "quantity" | "variant" | "colors">;
  product: Partial<Product> | null;
  /** Quantas variações (itens do pedido) a linha junta. */
  variants?: number;
  sheet: Pick<
    InspectionSheet,
    "photos" | "values" | "status" | "model" | "review" | "alerts" | "aiCheck"
  > | null;
  /** A foto comercial da agência existe (foto 7). */
  hasCommercial?: boolean;
  /** O produto usa pilha ou bateria: pede a foto do fechamento dela. */
  battery?: boolean;
  /**
   * Os produtos de todas as variações da linha: o EAN e os DUNs são de cada
   * variação, e o Supplier lê os da que inspecionou, qualquer uma delas.
   */
  products?: ReadonlyArray<Partial<Product>>;
}

export interface SheetRow {
  status: InspectionSheetStatus;
  /** Os códigos do portal que valem na linha (EAN e DUNs das variações). */
  codes: Partial<Record<InspectionField, SheetValue[]>>;
  /**
   * O código do item (SKU ou o do Sankhya): só identifica o produto que está
   * sendo inspecionado; não se informa nem se valida.
   */
  code: string | null;
  cells: Record<InspectionField, SheetCell>;
  /** Mais de uma variação ou cor: a foto do sortimento é exigida. */
  assortment: boolean;
  /** Com caixa inner: a foto 6, as peças e o DUN da inner são exigidos. */
  inner: boolean;
  /** Usa pilha ou bateria: a foto do fechamento é exigida. */
  battery: boolean;
  missingFields: InspectionField[];
  missingSlots: string[];
  /** Peso bruto menor ou igual ao líquido. */
  weightIssue: boolean;
  complete: boolean;
  /** Dados fora da tolerância (alerta ao Supplier e, enviado, à Wellmix). */
  alerts: InspectionField[];
  /** Fotos que a IA leu e não batem com o dado (peso, EAN, DUN). */
  aiAlerts: string[];
  /** Dados que a leitura da foto confirmou. */
  aiReads: InspectionCheckField[];
  /** O que a Wellmix valida nesta linha, na ordem do mapa. */
  evidence: string[];
  reviews: Record<string, InspectionEvidenceReview>;
  /** Evidências ainda sem decisão (enviada). */
  pendingReview: string[];
  /** Evidências com Não: o Supplier troca só estas. */
  rejectedEvidence: string[];
}

/**
 * O Sim ou Não do código do item, que saiu da validação (dono, 23/12/2026):
 * o que ficou gravado não segura mais o produto.
 */
const RETIRED_CODE_EVIDENCE = "f.itemCode";

/**
 * A situação que vale: a linha gravada antes do mapa (sem `model`) volta a
 * rascunho, a não ser que já tenha sido validada (dono: os pedidos em
 * inspeção passam para o modelo novo).
 */
export function sheetStatusOf(
  sheet:
    | (Pick<InspectionSheet, "status" | "model"> &
        Partial<Pick<InspectionSheet, "review" | "reviewedAt">>)
    | null,
): InspectionSheetStatus {
  if (!sheet) return "draft";
  if ((sheet.model ?? 1) < INSPECTION_MODEL && sheet.status !== "approved")
    return "draft";
  // Até 23/12/2026 a inspeção parcial punha em rascunho o relatório já
  // aprovado; o aprovado vale nas inspeções seguintes. Sai quando não houver
  // mais pedido partido antes dessa data.
  if (sheet.status === "draft" && sheet.reviewedAt) {
    const given = Object.entries(sheet.review ?? {}).filter(
      ([key]) => key !== RETIRED_CODE_EVIDENCE,
    );
    if (given.length && given.every(([, r]) => r?.ok === true))
      return "approved";
  }
  // Um Não já devolve ao Supplier, mesmo com o resto sem decisão (dono,
  // 23/12/2026); vale também para o que ficou gravado como enviado.
  if (
    sheet.status === "submitted" &&
    Object.entries(sheet.review ?? {}).some(
      ([key, r]) => key !== RETIRED_CODE_EVIDENCE && r?.ok === false,
    )
  )
    return "rejected";
  return sheet.status;
}

/** Os códigos de barras: o portal os valida sozinho (dono, 28/12/2026). */
export const INSPECTION_CODE_FIELDS = [
  "ean13",
  "dun14Master",
  "dun14Inner",
] as const satisfies readonly InspectionCheckField[];

const isCodeField = (f: InspectionField) =>
  (INSPECTION_CODE_FIELDS as readonly string[]).includes(f);

/**
 * O DUN é do produto quando os 12 dígitos do meio são os do EAN dele (o
 * primeiro é o da caixa e o último, o dígito verificador).
 */
export function dunMatchesEan(dun: SheetValue, ean: SheetValue): boolean {
  const d = digits(dun);
  const e = digits(ean);
  return (
    d.length === 14 && e.length === 13 && d.slice(1, 13) === e.slice(0, 12)
  );
}

/**
 * Código que o portal ainda não tem no cadastro (dono, 28/12/2026): vale o
 * dígito verificador, que o campo já confere ao gravar; e o DUN precisa ser
 * o do EAN do produto ou o que a leitura da foto confirmou.
 */
function codeValid(
  row: Pick<SheetRow, "cells" | "codes" | "aiReads">,
  f: InspectionCheckField,
) {
  const informed = row.cells[f].informed;
  if (!gtinCheckDigitOk(digits(informed))) return false;
  if (f === "ean13" || row.aiReads.includes(f)) return true;
  return [row.cells.ean13.informed, ...(row.codes.ean13 ?? [])].some((ean) =>
    dunMatchesEan(informed, ean),
  );
}

/**
 * Os dados que o portal valida sozinho no envio (dono, 23/12/2026): o
 * informado bate com o do portal (a regra dos 5%; código, igual). O EAN e o
 * DUN, também sem nada no portal, quando são válidos (`codeValid`; dono,
 * 28/12/2026). Fica para a Wellmix o outro dado que o portal não tem, o que a
 * IA leu diferente na foto, o código de outro produto e o que já levou um Não.
 */
export function autoApprovedEvidence(
  row: Pick<SheetRow, "evidence" | "cells" | "codes" | "aiAlerts" | "aiReads">,
  reviews: Record<string, InspectionEvidenceReview>,
): string[] {
  const doubted = new Set<string>(row.aiAlerts.map((s) => AI_READ_TARGETS[s]));
  return INSPECTION_CHECK_FIELDS.filter((f) => {
    const review = reviews[fieldEvidence(f)];
    if (!row.evidence.includes(fieldEvidence(f))) return false;
    if (typeof review?.ok === "boolean" || review?.prevNote) return false;
    if (review?.conflict) return false;
    const cell = row.cells[f];
    if (cell.informed === null || cell.outOfRange || doubted.has(f))
      return false;
    return cell.system !== null || (isCodeField(f) && codeValid(row, f));
  }).map(fieldEvidence);
}

/** O que o portal já tem de cada dado (variação do pedido antes do cadastro). */
export function portalValues(
  input: Pick<SheetRowInput, "item" | "product">,
): Record<InspectionField, SheetValue> {
  const { item, product: p } = input;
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
    ean13: pick(p?.ean),
    dun14Master: pick(p?.dun14Master),
    masterQty: pick(v?.masterBoxQty, p?.masterBoxQty),
    netUnitKg: pick(v?.netWeightKg, p?.netWeightKg),
    grossUnitKg: pick(v?.grossWeightKg, p?.grossWeightKg),
    cbmPerCarton: pick(v?.cbm, p?.cbm, boxCbm),
    innerQty: pick(v?.innerBoxQty, p?.innerBoxQty),
    dun14Inner: pick(p?.dun14Inner),
    packLengthCm: pick(p?.packLengthCm),
    packWidthCm: pick(p?.packWidthCm),
    packHeightCm: pick(p?.packHeightCm),
    masterLengthCm: pick(p?.boxLengthCm),
    masterWidthCm: pick(p?.boxWidthCm),
    masterHeightCm: pick(p?.boxHeightCm),
    innerLengthCm: pick(p?.innerBoxLengthCm),
    innerWidthCm: pick(p?.innerBoxWidthCm),
    innerHeightCm: pick(p?.innerBoxHeightCm),
  };
}

/** Item com sortimento (mais de uma cor, ou a variação diz o sortimento). */
export const hasAssortment = (item: SheetRowInput["item"]) =>
  (item.colors?.length ?? 0) > 1 || !!item.variant?.colorAssortment?.trim();

/** Chave da evidência de um dado na validação. */
export const fieldEvidence = (field: InspectionField) => `f.${field}`;
/**
 * Leitura da IA de cada foto (seção 10.5): a balança da foto 1 com o peso
 * líquido, a etiqueta da foto 4 com o EAN, as caixas das fotos 5 e 6 com os
 * DUNs.
 */
export const AI_READ_TARGETS: Record<string, InspectionCheckField> = {
  scale_unpacked: "netUnitKg",
  package_label: "ean13",
  master_dun: "dun14Master",
  inner_dun: "dun14Inner",
};

/**
 * O que a IA escreve nos campos pelas balanças das fotos (dono, 20/12/2026,
 * seção 10.9): o peso líquido pelo visor da foto 1; o peso bruto do item
 * pelo peso da caixa master da foto 5 dividido pelas peças na master (sem
 * ele, o da caixa inner da foto 6 pelas peças na inner). Só no campo vazio:
 * o que o Supplier digitou fica.
 */
export function aiWeightFill(input: {
  slot: string;
  /** Leitura do visor: o peso do produto (foto 1) ou da caixa (5 e 6), em kg. */
  weightKg: number | null;
  /** Peças na caixa (informadas ou, sem elas, as do portal). */
  qty: number | null;
  values: Record<string, unknown>;
}): { field: InspectionField; value: number } | null {
  const { slot, weightKg, qty, values } = input;
  if (!(typeof weightKg === "number" && weightKg > 0)) return null;
  const empty = (f: string) => !known(values[f]);
  if (slot === "scale_unpacked")
    return empty("netUnitKg")
      ? { field: "netUnitKg", value: round(weightKg, 4) }
      : null;
  if ((slot === "master_dun" || slot === "inner_dun") && empty("grossUnitKg"))
    return qty && qty > 0
      ? { field: "grossUnitKg", value: round(weightKg / qty, 4) }
      : null;
  return null;
}

/** A linha do relatório de um produto: cada dado, o que falta e a validação. */
/** Os dados que são de cada variação: valem os de qualquer uma da linha. */
const VARIATION_CODES = {
  ean13: "ean",
  dun14Master: "dun14Master",
  dun14Inner: "dun14Inner",
} as const satisfies Partial<Record<InspectionField, keyof Product>>;

/**
 * O valor do portal com que o informado se compara (dono, 23/12/2026): no EAN
 * e nos DUNs, o da variação que o Supplier leu; sem nenhuma igual, o da linha.
 */
export function systemFor(
  row: Pick<SheetRow, "codes">,
  field: InspectionField,
  informed: SheetValue,
  own: SheetValue,
): SheetValue {
  if (!known(informed)) return own;
  return (
    row.codes[field]?.find((code) => withinTolerance(field, informed, code)) ??
    own
  );
}

export function sheetRow(input: SheetRowInput): SheetRow {
  const portal = portalValues(input);
  const codes: SheetRow["codes"] = {};
  for (const [field, column] of Object.entries(VARIATION_CODES))
    codes[field as InspectionField] = (input.products ?? [])
      .map((p) => p[column] ?? null)
      .filter(known);
  const legacy = (input.sheet?.model ?? 1) < INSPECTION_MODEL;
  const supplied = input.sheet?.values ?? {};
  const cells = {} as Record<InspectionField, SheetCell>;
  for (const key of INSPECTION_FIELDS) {
    const rule = INSPECTION_FIELD_RULES[key];
    // Na linha antiga, o dado do portal não foi lido pelo Supplier: o
    // informado só conta nas medidas (o "preencher o que falta" de antes).
    const own =
      legacy && rule.source === "check" ? null : (supplied[key] ?? null);
    const informed = known(own) ? own : null;
    const system = systemFor({ codes }, key, informed, portal[key]);
    if (rule.source === "fill" && known(system)) {
      cells[key] = {
        value: system,
        system,
        informed: null,
        from: "portal",
        fillable: false,
        outOfRange: false,
      };
      continue;
    }
    cells[key] = {
      value: informed ?? (known(system) ? system : null),
      system: known(system) ? system : null,
      informed,
      from: informed !== null ? "supplier" : known(system) ? "portal" : null,
      fillable: true,
      outOfRange:
        rule.source === "check" && !withinTolerance(key, informed, system),
    };
  }
  const assortment = (input.variants ?? 1) > 1 || hasAssortment(input.item);
  const inner = Number(cells.innerQty.value) > 0;
  const applies = (required: PhotoSlot["required"]) =>
    required === true ||
    (required === "assortment" && assortment) ||
    (required === "inner" && inner) ||
    (required === "battery" && !!input.battery);
  const photos = input.sheet?.photos ?? {};
  const missingSlots = INSPECTION_UPLOAD_SLOTS.filter(
    (s) => applies(s.required) && !photos[s.key]?.length,
  ).map((s) => s.key);
  const missingFields = INSPECTION_FIELDS.filter((key) => {
    const rule = INSPECTION_FIELD_RULES[key];
    const cell = cells[key];
    if (!cell.fillable || (rule.inner && !inner)) return false;
    // Dado do mapa: o Supplier informa sempre (é o que ele leu no produto).
    return rule.source === "check"
      ? cell.informed === null
      : !known(cell.value);
  });
  const g = Number(cells.grossUnitKg.value);
  const n = Number(cells.netUnitKg.value);
  const weightIssue =
    known(cells.grossUnitKg.value) && known(cells.netUnitKg.value) && !(g > n);
  const alerts = INSPECTION_CHECK_FIELDS.filter(
    (k) => cells[k].outOfRange,
  ) as InspectionField[];
  const ai = input.sheet?.aiCheck ?? {};
  const aiAlerts = Object.keys(AI_READ_TARGETS).filter(
    (slot) =>
      ai[slot]?.ok === false &&
      (photos[slot] ?? []).includes(ai[slot]!.documentId),
  );
  const evidence = [
    ...INSPECTION_PHOTO_SLOTS.filter((s) => applies(s.required)).map(
      (s) => s.key,
    ),
    ...(input.hasCommercial ? [COMMERCIAL_KEY] : []),
    INSPECTION_VIDEO_SLOT.key,
    ...INSPECTION_CHECK_FIELDS.filter(
      (k) => !INSPECTION_FIELD_RULES[k].inner || inner,
    ).map(fieldEvidence),
  ];
  const status = sheetStatusOf(input.sheet);
  const reviews: Record<string, InspectionEvidenceReview> = legacy
    ? {}
    : { ...(input.sheet?.review ?? {}) };
  const aiReads = Object.entries(AI_READ_TARGETS)
    .filter(
      ([slot]) =>
        ai[slot]?.ok === true &&
        (photos[slot] ?? []).includes(ai[slot]!.documentId),
    )
    .map(([, field]) => field);
  // O enviado antes de 28/12/2026 espera decisão nos códigos que o portal
  // hoje valida sozinho: já aparecem com o Sim.
  if (status === "submitted")
    for (const key of autoApprovedEvidence(
      { evidence, cells, codes, aiAlerts, aiReads },
      reviews,
    ).filter((k) =>
      (INSPECTION_CODE_FIELDS as readonly string[]).includes(k.slice(2)),
    ))
      reviews[key] = {
        ok: true,
        note: null,
        byUserId: null,
        at: null,
        auto: true,
      };
  return {
    status,
    codes,
    code: input.product?.sku || input.product?.sankhyaCode || null,
    cells,
    assortment,
    inner,
    battery: !!input.battery,
    missingFields,
    missingSlots,
    weightIssue,
    complete: !missingFields.length && !missingSlots.length && !weightIssue,
    alerts,
    aiAlerts,
    aiReads,
    evidence,
    reviews,
    pendingReview:
      status === "submitted"
        ? evidence.filter((k) => typeof reviews[k]?.ok !== "boolean")
        : [],
    rejectedEvidence: evidence.filter((k) => reviews[k]?.ok === false),
  };
}

/**
 * As partes do produto que contam na completude (dono, 28/12/2026): cada
 * foto, o vídeo e cada dado, enviados pelo Supplier e com o Sim da validação.
 * A foto comercial é da agência e não conta. O que levou um Não volta a
 * contar quando o Supplier o corrige e reenvia.
 */
export interface SheetParts {
  total: number;
  sent: number;
  approved: number;
}

export function sheetParts(row: SheetRow): SheetParts {
  const evidence = row.evidence.filter((k) => k !== COMMERCIAL_KEY);
  const total = evidence.length;
  if (row.status === "approved") return { total, sent: total, approved: total };
  const missing = new Set<string>([
    ...row.missingSlots,
    ...row.missingFields.map(fieldEvidence),
  ]);
  const ok = evidence.filter((k) => row.reviews[k]?.ok !== false);
  return {
    total,
    sent: ok.filter((k) => !missing.has(k)).length,
    approved: ok.filter((k) => row.reviews[k]?.ok === true).length,
  };
}

/** A completude do produto: 100% só com ele aprovado. */
export function sheetCompletion(row: SheetRow): Completion {
  const { total, sent, approved } = sheetParts(row);
  const done = sent + approved;
  return completion(
    row.status === "approved" ? total * 2 : Math.min(done, total * 2 - 1),
    total * 2,
  );
}

/**
 * O que o Supplier pode mexer agora: no rascunho, tudo; na linha com Não,
 * só o que foi recusado (e as medidas, que não passam pela validação); na
 * linha reprovada pela qualidade sem nenhum Não, tudo.
 */
export function editableEvidence(row: SheetRow): Set<string> | "all" | null {
  if (row.status === "draft") return "all";
  if (row.status !== "rejected") return null;
  if (!row.rejectedEvidence.length) return "all";
  return new Set([
    ...row.rejectedEvidence,
    ...INSPECTION_MEASURE_FIELDS.map(fieldEvidence),
    // O que a correção passou a pedir (ex.: com inner, a foto e o DUN dela).
    ...row.missingSlots,
    ...row.missingFields.map(fieldEvidence),
  ]);
}

export const canEditEvidence = (row: SheetRow, key: string) => {
  const open = editableEvidence(row);
  return open === "all" || (!!open && open.has(key));
};

/**
 * O resultado da validação, com as decisões gravadas: algum Não = restrição
 * (volta ao Supplier na hora, mesmo com o resto sem decisão; dono,
 * 23/12/2026); todas Sim = aprovado; falta alguma = segue enviado.
 */
export function reviewOutcome(
  evidence: string[],
  reviews: Record<string, Pick<InspectionEvidenceReview, "ok">>,
): "approved" | "rejected" | "submitted" {
  if (evidence.some((k) => reviews[k]?.ok === false)) return "rejected";
  return evidence.every((k) => reviews[k]?.ok === true)
    ? "approved"
    : "submitted";
}

/**
 * O que a validação da linha copia para o cadastro do produto: o que o
 * Supplier informou e o cadastro não tem; com `useInformed`, também o que
 * ele informou diferente (por cima do cadastro). O EAN é de cada variação:
 * só com uma variação na linha. Nunca o DUN (o Sankhya gera).
 */
export function productPatchOf(
  row: SheetRow,
  product: Partial<Product>,
  useInformed: boolean,
  single = true,
): Partial<Product> {
  const patch: Record<string, string | number> = {};
  for (const key of INSPECTION_FIELDS) {
    const column = INSPECTION_PRODUCT_FIELDS[key];
    if (!column || (!single && PER_SKU_FIELDS.includes(key))) continue;
    const cell = row.cells[key];
    if (cell.from !== "supplier" || !known(cell.informed)) continue;
    if (!known(product[column])) patch[column] = cell.informed;
    else if (useInformed && String(product[column]) !== String(cell.informed))
      patch[column] = cell.informed;
  }
  return patch as Partial<Product>;
}

export class InspectionSheetValueError extends Error {
  constructor(public field: InspectionField) {
    super("inspection_sheet_invalid");
  }
}

/**
 * Dígito verificador do GTIN (EAN-13 e DUN-14, módulo 10): da direita para a
 * esquerda, sem o último, os dígitos valem 3, 1, 3, 1…
 */
export function gtinCheckDigitOk(code: string): boolean {
  if (!/^\d{8,14}$/.test(code)) return false;
  const body = code.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i++)
    sum += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(code.slice(-1));
}

/**
 * Por que o valor digitado não vale (dono, 21/12/2026: a validação na hora
 * em que a célula muda, não só no Salvar): "eanLength" (EAN sem 13 dígitos),
 * "dunLength" (DUN sem 14), "checkDigit" (o dígito verificador não confere), "integer"
 * (inteiro maior que zero), "number" (número maior que zero). Nulo: vale (vazio também, que apaga).
 */
export type SheetValueProblem =
  "eanLength" | "dunLength" | "checkDigit" | "integer" | "number";

export function sheetValueProblem(
  field: InspectionField,
  raw: string,
): SheetValueProblem | null {
  const text = raw.trim();
  if (!text) return null;
  const { kind } = INSPECTION_FIELD_RULES[field];
  switch (kind) {
    case "ean13":
    case "dun14": {
      const d = text.replace(/[\s.-]/g, "");
      if (!new RegExp(`^\\d{${kind === "ean13" ? 13 : 14}}$`).test(d))
        return kind === "ean13" ? "eanLength" : "dunLength";
      return gtinCheckDigitOk(d) ? null : "checkDigit";
    }
    default: {
      const n = Number(text.replace(/\s/g, "").replace(",", "."));
      if (!Number.isFinite(n) || n <= 0 || n > 1e9)
        return kind === "integer" ? "integer" : "number";
      if (kind === "integer" && !Number.isInteger(n)) return "integer";
      return null;
    }
  }
}

/**
 * Valor digitado pelo Supplier: vazio = nulo (apaga); número com vírgula ou
 * ponto; EAN-13 e DUN-14 só com os dígitos certos e o dígito verificador
 * que confere.
 */
export function parseSheetValue(
  field: InspectionField,
  raw: string,
): string | number | null {
  const text = raw.trim();
  if (!text) return null;
  if (sheetValueProblem(field, text))
    throw new InspectionSheetValueError(field);
  const { kind } = INSPECTION_FIELD_RULES[field];
  if (kind === "ean13" || kind === "dun14") return text.replace(/[\s.-]/g, "");
  return Number(text.replace(/\s/g, "").replace(",", "."));
}

/** O Supplier pode mexer na linha: rascunho ou em restrição. */
export const sheetEditable = (status: InspectionSheetStatus) =>
  status === "draft" || status === "rejected";

/**
 * Uma linha por produto, não por variação (dono, 20/12/2026): os itens do
 * pedido com a mesma chave (o item do book de onde vieram) ficam juntos, na
 * ordem do pedido; sem chave, cada item é um produto.
 */
export function inspectionGroups<T extends { id: string }>(
  items: T[],
  keyOf: (item: T) => string | null,
): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item) ?? `item:${item.id}`;
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()];
}

export interface SheetProgress {
  total: number;
  draft: number;
  submitted: number;
  approved: number;
  rejected: number;
  /** Todas enviadas (ou já aprovadas): a parte do Supplier está feita. */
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
