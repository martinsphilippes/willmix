/*
 * Memorial de certificação (dono, 06/12/2026; docs/CERTIFICATION.md,
 * "Memorial de certificação por produto"): a planilha MEMORIAL_CERTIFICAÇÃO
 * que a Wellmix entrega à certificadora (OCP) para ela certificar cada item
 * do pedido e devolver o certificado. Uma linha por produto, nas colunas da
 * planilha, em três blocos:
 *
 * - "Arquivo base - memorial geral" e "Informações complementares": da
 *   Wellmix. O que o portal já tem (cadastro do produto, Cadastrar produto,
 *   o grupo do Sankhya, a foto do item do book) vem preenchido; o que falta
 *   é pedido à Wellmix no passo Certificação, antes do certificado.
 * - "Certificação": da certificadora (precisa de registro, número, link,
 *   validade e lote).
 *
 * Regras puras (sem banco): as colunas, de onde vem cada dado, o que é
 * obrigatório e a planilha para baixar.
 */

export type MemorialGroup = "base" | "extra" | "cert";
export type MemorialKind = "text" | "yesno" | "int" | "date" | "photo";
export type MemorialOrigin = "product" | "registration" | "derived" | "answer";

/** O que o portal já sabe do produto (montado pelo serviço). */
export interface MemorialSource {
  /** Código Wellmix (SKU / REFFORN). */
  code: string | null;
  ean: string | null;
  name: string | null;
  brand: string | null;
  masterBoxQty: number | null;
  material: string | null;
  /** Valores do Cadastrar produto (`supplier_requests.registration.values`). */
  registration: Record<string, string>;
  /** Coleção e Categoria do grupo do Sankhya ("código - nome"). */
  collection: string | null;
  category: string | null;
  /** O produto nasceu do book (produto novo): "Lançamento" = Sim. */
  fromBook: boolean;
  /** Tem foto principal. */
  hasPhoto: boolean;
}

export interface MemorialColumn {
  id: string;
  /** Coluna na planilha (letra). */
  col: string;
  /** Cabeçalho exato da planilha. */
  label: string;
  group: MemorialGroup;
  kind: MemorialKind;
  /** Obrigatório para enviar à certificadora (só os da Wellmix). */
  required?: boolean | ((values: Record<string, string>) => boolean);
  /** Só aparece/pede quando... (ex.: dados da pilha só com pilha). */
  when?: (values: Record<string, string>) => boolean;
  /** O que o portal já tem. */
  auto?: (
    s: MemorialSource,
  ) => { value: string; origin: MemorialOrigin } | null;
}

const YES = "Sim";
const NO = "Não";

/** "S"/"N" (e variações) → "Sim"/"Não"; vazio → nulo. */
export function yesNo(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return null;
  if (["s", "sim", "y", "yes", "true", "1"].includes(v)) return YES;
  if (["n", "não", "nao", "no", "false", "0"].includes(v)) return NO;
  return null;
}

const reg = (id: string, transform?: (v: string) => string | null) => {
  return (s: MemorialSource) => {
    const raw = s.registration[id]?.trim();
    if (!raw) return null;
    const value = transform ? transform(raw) : raw;
    return value ? { value, origin: "registration" as const } : null;
  };
};

/** Nome do campo de lista do cadastro ("<id>:name"), senão o código. */
const regName = (id: string) => (s: MemorialSource) => {
  const name = s.registration[`${id}:name`]?.trim();
  const raw = s.registration[id]?.trim();
  const value = name || raw;
  return value ? { value, origin: "registration" as const } : null;
};

const fromProduct = (value: string | number | null | undefined) =>
  value === null || value === undefined || String(value).trim() === ""
    ? null
    : { value: String(value).trim(), origin: "product" as const };

const either =
  (
    ...list: Array<
      (s: MemorialSource) => { value: string; origin: MemorialOrigin } | null
    >
  ) =>
  (s: MemorialSource) => {
    for (const fn of list) {
      const v = fn(s);
      if (v) return v;
    }
    return null;
  };

const hasBattery = (v: Record<string, string>) => v.battery === YES;

/** As colunas da planilha, na ordem dela. */
export const MEMORIAL_COLUMNS: readonly MemorialColumn[] = [
  // Arquivo base - memorial geral.
  {
    id: "photo",
    col: "C",
    label: "Foto",
    group: "base",
    kind: "photo",
    auto: (s) => (s.hasPhoto ? { value: "✓", origin: "product" } : null),
  },
  {
    id: "code",
    col: "E",
    label: "Código Wellmix",
    group: "base",
    kind: "text",
    required: true,
    auto: (s) => fromProduct(s.code),
  },
  {
    id: "ean",
    col: "G",
    label: "EAN WELLMIX",
    group: "base",
    kind: "text",
    required: true,
    auto: (s) => fromProduct(s.ean),
  },
  {
    id: "discontinued",
    col: "I",
    label: "Descontinuado",
    group: "base",
    kind: "yesno",
    required: true,
    auto: either(reg("discontinued", yesNo), () => ({
      value: NO,
      origin: "derived",
    })),
  },
  {
    id: "description",
    col: "J",
    label: "Descrição",
    group: "base",
    kind: "text",
    required: true,
    auto: either(reg("descrPt"), (s) => fromProduct(s.name)),
  },
  {
    id: "features",
    col: "K",
    label: "Características",
    group: "base",
    kind: "text",
    auto: reg("descrSale"),
  },
  {
    id: "assortment",
    col: "L",
    label: "Sortimento",
    group: "base",
    kind: "int",
    auto: reg("assortmentQty"),
  },
  {
    id: "brand",
    col: "M",
    label: "Marca",
    group: "base",
    kind: "text",
    required: true,
    auto: either(regName("brand"), (s) => fromProduct(s.brand)),
  },
  {
    id: "collection",
    col: "N",
    label: "Coleção",
    group: "base",
    kind: "text",
    auto: (s) =>
      s.collection ? { value: s.collection, origin: "registration" } : null,
  },
  {
    id: "line",
    col: "O",
    label: "Linha",
    group: "base",
    kind: "text",
    auto: (s) =>
      s.category ? { value: s.category, origin: "registration" } : null,
  },
  {
    id: "masterBox",
    col: "P",
    label: "Caixa Master",
    group: "base",
    kind: "int",
    required: true,
    auto: either(reg("masterQty"), (s) => fromProduct(s.masterBoxQty)),
  },
  {
    id: "launch",
    col: "Q",
    label: "Lançamento",
    group: "base",
    kind: "yesno",
    required: true,
    auto: (s) => (s.fromBook ? { value: YES, origin: "derived" } : null),
  },
  {
    id: "packaging",
    col: "R",
    label: "Embalagem",
    group: "base",
    kind: "text",
    required: true,
    auto: regName("packageType"),
  },
  {
    id: "ageIndication",
    col: "S",
    label: "Indicação Faixa Etária",
    group: "base",
    kind: "text",
    required: true,
    auto: reg("ageRange", (v) =>
      /^\d{1,2}$/.test(v) ? `MAIORES DE ${Number(v)} ANOS` : v,
    ),
  },
  {
    id: "ageRestriction",
    col: "T",
    label: "Restrição Faixa Etária",
    group: "base",
    kind: "text",
    required: true,
    auto: reg("cmAgeRestriction"),
  },
  {
    id: "eva",
    col: "U",
    label: "Possui EVA (Sim/Não)",
    group: "base",
    kind: "yesno",
    required: true,
    auto: reg("cmEva", yesNo),
  },
  // Informações complementares.
  {
    id: "powder",
    col: "W",
    label: "Possui Pó, Pasta, Líquido ou Gel (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmPowder", yesNo),
  },
  {
    id: "cord",
    col: "X",
    label: "Possui cordão (Sim/Não) ?",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmCord", yesNo),
  },
  {
    id: "magnet",
    col: "Y",
    label: "Possui imã ? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmMagnet", yesNo),
  },
  {
    id: "mechanism",
    col: "Z",
    label: "Mecanismo",
    group: "extra",
    kind: "text",
    auto: (s) => {
      const names: Array<[string, string]> = [
        ["friction", "A fricção"],
        ["windUp", "A corda"],
        ["bumpAndGo", "Bate e volta"],
        ["freeWheel", "Roda livre"],
        ["movement", "Movimento"],
      ];
      const on = names
        .filter(([id]) => yesNo(s.registration[id]) === YES)
        .map(([, label]) => label);
      return on.length
        ? { value: on.join(", "), origin: "registration" }
        : null;
    },
  },
  {
    id: "remote",
    col: "AA",
    label: "Possui Controle Remoto? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("remote", yesNo),
  },
  {
    id: "battery",
    col: "AB",
    label: "Utiliza Pilha,Bateria ou acumulador",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: (s) => {
      const r = s.registration;
      const qty =
        Number(r.batteryQty || 0) + Number(r.accessoryBatteryQty || 0);
      if (qty > 0 || r.batteryType?.trim() || r.accessoryBatteryType?.trim())
        return { value: YES, origin: "registration" };
      return null;
    },
  },
  {
    id: "batteryQty",
    col: "AC",
    label: "Se tiver bateria/Pilha, qual a quantidade?",
    group: "extra",
    kind: "int",
    when: hasBattery,
    required: hasBattery,
    auto: (s) => {
      const qty =
        Number(s.registration.batteryQty || 0) +
        Number(s.registration.accessoryBatteryQty || 0);
      return qty > 0 ? { value: String(qty), origin: "registration" } : null;
    },
  },
  {
    id: "batteryType",
    col: "AD",
    label: "Tipo de Pilha/Bateria",
    group: "extra",
    kind: "text",
    when: hasBattery,
    required: hasBattery,
    auto: (s) => {
      const list = [
        s.registration["batteryType:name"] || s.registration.batteryType,
        s.registration["accessoryBatteryType:name"] ||
          s.registration.accessoryBatteryType,
      ]
        .map((x) => x?.trim())
        .filter((x): x is string => !!x);
      return list.length
        ? { value: [...new Set(list)].join(", "), origin: "registration" }
        : null;
    },
  },
  {
    id: "batteryIncluded",
    col: "AE",
    label: "Pilha/Bateria inclusa no brinquedo? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    when: hasBattery,
    required: hasBattery,
    auto: reg("cmBatteryIncluded", yesNo),
  },
  {
    id: "laser",
    col: "AF",
    label: "Apresenta Laser? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmLaser", yesNo),
  },
  {
    id: "sound",
    col: "AG",
    label: "Emite som? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("sound", yesNo),
  },
  {
    id: "mainMaterial",
    col: "AH",
    label: "Tipo de Materia Prima Principal",
    group: "extra",
    kind: "text",
    required: true,
    auto: either(
      (s) => {
        const first = s.registration["composition:name"]?.split("|")[0]?.trim();
        return first ? { value: first, origin: "registration" } : null;
      },
      (s) => fromProduct(s.material),
    ),
  },
  {
    id: "secondaryMaterial",
    col: "AI",
    label: "Tipo de Materia Prima Secundária",
    group: "extra",
    kind: "text",
    auto: (s) => {
      const rest = (s.registration["composition:name"] ?? "")
        .split("|")
        .slice(1)
        .map((x) => x.trim())
        .filter(Boolean);
      return rest.length
        ? { value: rest.join(", "), origin: "registration" }
        : null;
    },
  },
  {
    id: "plushExterior",
    col: "AJ",
    label: "Material Exterior (Pelúcia)",
    group: "extra",
    kind: "text",
    auto: reg("cmPlushExterior"),
  },
  {
    id: "filling",
    col: "AK",
    label: "Tipo de Enchimento",
    group: "extra",
    kind: "text",
    auto: reg("cmFilling"),
  },
  {
    id: "seam",
    col: "AL",
    label: "Modo de Costura",
    group: "extra",
    kind: "text",
    auto: reg("cmSeam"),
  },
  {
    id: "fixing",
    col: "AM",
    label: "Método de fixação de componentes",
    group: "extra",
    kind: "text",
    auto: reg("cmFixing"),
  },
  {
    id: "staple",
    col: "AN",
    label: "Possui grampo? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmStaple", yesNo),
  },
  {
    id: "plasticBag",
    col: "AO",
    label: "Possui saco plástico? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmPlasticBag", yesNo),
  },
  {
    id: "metalClasp",
    col: "AP",
    label: "Possui fecho metálico? (Sim/Não)",
    group: "extra",
    kind: "yesno",
    required: true,
    auto: reg("cmMetalClasp", yesNo),
  },
  {
    id: "piecesInPackage",
    col: "AQ",
    label: "Qtde Peças na Embalagem",
    group: "extra",
    kind: "int",
    required: true,
    auto: reg("piecesPerPackage"),
  },
  // Certificação: da certificadora.
  {
    id: "needsRegistration",
    col: "AR",
    label: "Precisa de Registro? (Sim/Não)",
    group: "cert",
    kind: "yesno",
  },
  {
    id: "registrationNumber",
    col: "AS",
    label: "Nº Registro",
    group: "cert",
    kind: "text",
  },
  {
    id: "certificateLink",
    col: "AT",
    label: "Link do Certificado",
    group: "cert",
    kind: "text",
  },
  {
    id: "validUntil",
    col: "AU",
    label: "Data Validade (Certificado)",
    group: "cert",
    kind: "date",
  },
  { id: "lot", col: "AX", label: "Lote", group: "cert", kind: "text" },
];

export const MEMORIAL_GROUPS: readonly MemorialGroup[] = [
  "base",
  "extra",
  "cert",
];

/** Título do bloco na planilha. */
export const MEMORIAL_GROUP_TITLE: Record<MemorialGroup, string> = {
  base: "ARQUIVO BASE - MEMORIAL GERAL",
  extra: "INFORMAÇÕES COMPLEMENTARES",
  cert: "CERTIFICAÇÃO",
};

const BY_ID = new Map(MEMORIAL_COLUMNS.map((c) => [c.id, c]));
export const memorialColumn = (id: string) => BY_ID.get(id);

/** Colunas da Wellmix (os dois primeiros blocos). */
export const WELLMIX_COLUMNS = MEMORIAL_COLUMNS.filter(
  (c) => c.group !== "cert",
);
/** Colunas da certificadora. */
export const CERT_COLUMNS = MEMORIAL_COLUMNS.filter((c) => c.group === "cert");

/** Colunas que a Wellmix digita (a foto vem do produto). */
export const ANSWER_COLUMNS = WELLMIX_COLUMNS.filter((c) => c.kind !== "photo");

export interface MemorialCell {
  id: string;
  value: string | null;
  origin: MemorialOrigin | null;
  /** O que o portal tem (antes do que foi informado no passo). */
  auto: string | null;
  required: boolean;
  /** Aparece (os dados da pilha só com pilha). */
  shown: boolean;
  missing: boolean;
}

/** Normaliza o que foi digitado pelo tipo da coluna ("" = vazio). */
export function cleanMemorialValue(
  column: MemorialColumn,
  raw: unknown,
): string {
  if (typeof raw !== "string") return "";
  const v = raw.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!v) return "";
  if (column.kind === "yesno") return yesNo(v) ?? "";
  if (column.kind === "int") {
    const n = v.replace(/\D/g, "").slice(0, 9);
    return n ? String(Number(n)) : "";
  }
  if (column.kind === "date") return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  return v;
}

/**
 * As células da linha de um produto: o informado no passo vale por cima do
 * que o portal tem (`answers`); o resto, do cadastro.
 */
export function memorialCells(
  source: MemorialSource,
  answers: Record<string, string>,
): MemorialCell[] {
  const base = WELLMIX_COLUMNS.map((column) => {
    const auto = column.auto?.(source) ?? null;
    const answer = answers[column.id]?.trim() || null;
    return {
      column,
      auto,
      value: answer ?? auto?.value ?? null,
      origin: answer ? ("answer" as const) : (auto?.origin ?? null),
    };
  });
  const values = Object.fromEntries(
    base.filter((x) => x.value).map((x) => [x.column.id, x.value as string]),
  );
  return base.map(({ column, auto, value, origin }) => {
    const shown = column.when ? column.when(values) : true;
    const required =
      shown &&
      (typeof column.required === "function"
        ? column.required(values)
        : !!column.required);
    return {
      id: column.id,
      value: shown ? value : null,
      origin: shown ? origin : null,
      auto: auto?.value ?? null,
      required,
      shown,
      missing: required && !value,
    };
  });
}

/** O que falta para enviar à certificadora (ids das colunas). */
export const memorialMissing = (cells: readonly MemorialCell[]) =>
  cells.filter((c) => c.missing).map((c) => c.id);

/**
 * As respostas a guardar: só o que difere do que o portal tem (o que veio do
 * cadastro continua vindo dele, também quando o cadastro mudar).
 */
export function answersToKeep(
  source: MemorialSource,
  typed: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const column of ANSWER_COLUMNS) {
    if (!(column.id in typed)) continue;
    const value = cleanMemorialValue(column, typed[column.id]);
    const auto = column.auto?.(source)?.value ?? "";
    if (value && value !== auto) out[column.id] = value;
  }
  return out;
}

/** Os dados da certificadora, limpos. */
export function cleanCertValues(
  typed: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const column of CERT_COLUMNS) {
    const value = cleanMemorialValue(column, typed[column.id]);
    if (value) out[column.id] = value;
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* A planilha para baixar                                                     */
/* ------------------------------------------------------------------------ */

export interface MemorialSheetRow {
  /** Valor de cada coluna (id → texto). */
  values: Record<string, string | null>;
}

/** Letra da coluna → número (A = 1). */
export function columnNumber(col: string): number {
  let n = 0;
  for (const ch of col.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

const csvCell = (v: string | null | undefined) => {
  const s = (v ?? "").replace(/\r?\n/g, " ");
  return /[;"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * A planilha do memorial em CSV (";" e UTF-8 com BOM, que o Excel abre
 * direto), com as colunas nas mesmas letras da planilha da Wellmix: a linha
 * de Data e TrackID, a dos blocos, a dos cabeçalhos e uma por produto.
 */
export function memorialCsv(input: {
  date: string;
  trackId: string | null;
  rows: readonly MemorialSheetRow[];
}): string {
  const width = Math.max(...MEMORIAL_COLUMNS.map((c) => columnNumber(c.col)));
  const line = (cells: Map<number, string | null>) => {
    const out: string[] = [];
    for (let i = 1; i <= width; i++) out.push(csvCell(cells.get(i)));
    return out.join(";");
  };
  const head = new Map<number, string | null>([
    [columnNumber("F"), "Data:"],
    [columnNumber("G"), input.date],
    [columnNumber("I"), "TrackID:"],
    [columnNumber("J"), input.trackId ?? ""],
  ]);
  const groups = new Map<number, string | null>();
  for (const g of MEMORIAL_GROUPS) {
    const first = MEMORIAL_COLUMNS.find((c) => c.group === g)!;
    groups.set(columnNumber(first.col), MEMORIAL_GROUP_TITLE[g]);
  }
  const labels = new Map<number, string | null>(
    MEMORIAL_COLUMNS.map((c) => [columnNumber(c.col), c.label]),
  );
  const body = input.rows.map((r) =>
    line(
      new Map(
        MEMORIAL_COLUMNS.map((c) => [columnNumber(c.col), r.values[c.id]]),
      ),
    ),
  );
  return `﻿${[line(head), line(groups), line(labels), ...body].join("\r\n")}\r\n`;
}
