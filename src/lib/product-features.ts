import {
  MULTI_NAME_SEPARATOR,
  REGISTRATION_FIELDS,
  freeTextNames,
  multiCodes,
  nameKey,
  pantoneKey,
  sankhyaPayload,
  type ColumnResolution,
  type RegistrationField,
  type RegistrationValues,
} from "@/lib/product-registration";
import { parseNumberInput } from "@/lib/number-input";
import { cutAtSeparator } from "@/lib/pantone/color-text";

/*
 * Características na ficha do produto (dono, 18/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Características na ficha do produto"): o
 * bloco "Características" do Cadastrar produto, com os mesmos campos e as
 * mesmas listas, na aba Cadastro da ficha. Lido do Sankhya pelo CODPROD e
 * gravado lá pelo "Salvar ficha", só o que a pessoa mudou: o campo que ela
 * não tocou não vai, e o Sankhya fica como está nele.
 *
 * Regras puras: os campos, o valor de partida, o que mudou e o que vai à
 * TGFPRO e às sub-abas.
 */

/** Os campos do bloco, na ordem do Cadastrar produto. */
export const CHARACTERISTIC_FIELDS: readonly RegistrationField[] =
  REGISTRATION_FIELDS.filter(
    (f) =>
      f.section === "features" &&
      !f.fixed &&
      !f.header &&
      !f.inspectionOnly &&
      !f.fromBook &&
      !f.generated,
  );

/**
 * O Layout da embalagem na ficha (dono, 02/01/2027: "no cadastro do produto,
 * tem que ser possível o usuário editar o Layout"): num quadro à parte, lido
 * e gravado junto com as Características.
 */
export const LAYOUT_ID = "packageLayout";
export const LAYOUT_FIELDS: readonly RegistrationField[] =
  REGISTRATION_FIELDS.filter((f) => f.id === LAYOUT_ID);

/** Tudo o que a ficha lê e grava no Sankhya. */
export const FEATURE_FIELDS: readonly RegistrationField[] = [
  ...LAYOUT_FIELDS,
  ...CHARACTERISTIC_FIELDS,
];

const BY_ID = new Map(FEATURE_FIELDS.map((f) => [f.id, f]));

/** As chaves do bloco no formulário: o campo e o nome ao lado, nas listas. */
export const featureKeys = (field: RegistrationField): string[] =>
  field.type === "multi" || field.type === "lookup"
    ? [field.id, nameKey(field.id)]
    : [field.id];

/** Só os valores do bloco (o resto do cadastro fica de fora). */
export function pickFeatureValues(
  values: Record<string, unknown>,
): RegistrationValues {
  const out: RegistrationValues = {};
  for (const field of FEATURE_FIELDS)
    for (const key of featureKeys(field)) {
      const v = values[key];
      if (typeof v === "string") out[key] = v;
    }
  return out;
}

/** O texto do Pantone mostrado no campo: o digitado, ou os nomes dos códigos. */
export function freeTextOf(
  values: RegistrationValues,
  field: RegistrationField,
  options: ReadonlyArray<{ code: string; name: string }>,
): string {
  const typed = values[nameKey(field.id)]?.trim();
  if (typed) return typed.split(MULTI_NAME_SEPARATOR).join(", ");
  return multiCodes(values[field.id])
    .map((code) => options.find((o) => o.code === code)?.name ?? code)
    .join(", ");
}

/**
 * O que o formulário mostra de partida, que volta no envio como a base da
 * comparação: o Sim/Não vazio no Sankhya aparece como "Não", como no
 * Cadastrar produto; o Pantone, o texto do campo.
 */
export function shownFeatureValues(
  values: RegistrationValues,
  lists: Partial<
    Record<string, { options: ReadonlyArray<{ code: string; name: string }> }>
  > = {},
): RegistrationValues {
  const out: RegistrationValues = {};
  for (const field of FEATURE_FIELDS) {
    if (field.type === "yesno") {
      out[field.id] = values[field.id] === "S" ? "S" : "N";
      continue;
    }
    if (field.type === "multi" && field.freeText) {
      out[nameKey(field.id)] = freeTextOf(
        values,
        field,
        (field.lookup && lists[field.lookup]?.options) || [],
      );
      continue;
    }
    for (const key of featureKeys(field)) {
      const v = values[key];
      if (v) out[key] = v;
    }
  }
  return out;
}

/**
 * Material, cor e Pantone do portal a partir do quadro (dono, 22/12/2026: na
 * ficha, esses três só existem em Características). Vem o texto dos nomes,
 * no limite de cada coluna. Campo vazio no quadro só limpa o do portal se a
 * pessoa o esvaziou agora (a base tinha); vazio desde antes, fica o do portal.
 */
export function featureLook(
  base: RegistrationValues,
  next: RegistrationValues,
): Partial<Record<"material" | "color" | "pantone", string | null>> {
  const names = (values: RegistrationValues, id: string) =>
    id === "pantone"
      ? freeTextNames(values[nameKey(id)])
      : (values[nameKey(id)] ?? "")
          .split(MULTI_NAME_SEPARATOR)
          .map((n) => n.trim())
          .filter(Boolean);
  const out: Partial<Record<"material" | "color" | "pantone", string | null>> =
    {};
  for (const [key, id, max] of [
    ["material", "composition", 120],
    ["color", "requestedColor", 60],
    ["pantone", "pantone", 40],
  ] as const) {
    if (!(nameKey(id) in next)) continue;
    const list = names(next, id);
    if (list.length) out[key] = cutAtSeparator(list.join(" / "), max);
    else if (names(base, id).length) out[key] = null;
  }
  return out;
}

/**
 * "80ML", "80 ml" e "80" → 80; "1,8L" → 1800. Outra unidade ("500G") ou
 * texto: nulo.
 */
export function capacityMlOf(text: string | null | undefined): number | null {
  const m = /^([\d.,]+)\s*(ML|L|LITROS?)?$/i.exec((text ?? "").trim());
  if (!m) return null;
  const liters = /^L/i.test(m[2] ?? "");
  // Mililitros: "1.000ML" é mil; litros: "1.8L" é 1,8.
  const n = parseNumberInput(m[1], { int: !liters });
  if (n === null || !Number.isFinite(n) || n <= 0) return null;
  return liters ? Math.round(n * 1000) : n;
}

/**
 * A capacidade da ficha mestre a partir do quadro (dono, 23/12/2026: um campo
 * só, o do Sankhya). Trocada agora, vale a nova; sem mexer, só completa a
 * ficha que está vazia. `undefined`: a ficha fica como está.
 */
export function featureCapacity(
  base: RegistrationValues,
  next: RegistrationValues,
  current: number | null | undefined,
): number | null | undefined {
  if (!("capacity" in next)) return undefined;
  const to = capacityMlOf(next.capacity);
  const changed = (base.capacity ?? "").trim() !== next.capacity.trim();
  if (changed) return to === (current ?? null) ? undefined : to;
  return current ? undefined : (to ?? undefined);
}

/** Número digitado com vírgula ou ponto; nulo se não for número. */
function numberOf(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = Number(
    t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t,
  );
  return Number.isFinite(n) ? n : null;
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length &&
  [...a].sort().join("\n") === [...b].sort().join("\n");

/** O Pantone digitado como conjunto (a mesma cor escrita de outro jeito vale). */
const pantoneSet = (text: string | undefined) =>
  freeTextNames(text).map((name) => pantoneKey(name));

/**
 * Os campos que a pessoa mudou: a base é o que o formulário mostrou (o
 * Sankhya na hora de abrir a ficha). O que ela não tocou não vai, nem se o
 * Sankhya mudou nesse meio tempo.
 */
export function featureChanges(
  base: RegistrationValues,
  next: RegistrationValues,
): string[] {
  const changed: string[] = [];
  for (const field of FEATURE_FIELDS) {
    // Sem o campo no envio (lista sem o Sankhya, campo fora da tela): nada.
    const keys = featureKeys(field);
    if (!keys.some((k) => k in next)) continue;
    let same: boolean;
    if (field.type === "multi" && field.freeText) {
      same = sameSet(
        pantoneSet(base[nameKey(field.id)]),
        pantoneSet(next[nameKey(field.id)]),
      );
    } else if (field.type === "multi") {
      same = sameSet(multiCodes(base[field.id]), multiCodes(next[field.id]));
    } else if (field.type === "yesno") {
      same = (base[field.id] || "N") === (next[field.id] || "N");
    } else {
      const a = (base[field.id] ?? "").trim();
      const b = (next[field.id] ?? "").trim();
      const na = field.type === "text" ? null : numberOf(a);
      const nb = field.type === "text" ? null : numberOf(b);
      same = na !== null && nb !== null ? na === nb : a === b;
    }
    if (!same) changed.push(field.id);
  }
  return changed;
}

/**
 * O Layout é obrigatório no Sankhya (dono, 30/12/2026): dá para trocar, não
 * para esvaziar o que já estava preenchido.
 */
export const layoutEmptied = (
  base: RegistrationValues,
  next: RegistrationValues,
): boolean =>
  LAYOUT_ID in next && !!base[LAYOUT_ID]?.trim() && !next[LAYOUT_ID].trim();

/**
 * O que a pessoa digitou no quadro e ainda não está no Sankhya: só os campos
 * que mudaram, com o nome ao lado nas listas. Guardado até a ficha salvar,
 * para voltar ao quadro na tela do erro (o quadro chega depois do rascunho da
 * tela e não seria restaurado por ele).
 */
export function typedFeatureValues(
  base: RegistrationValues,
  next: RegistrationValues,
): RegistrationValues {
  const b = pickFeatureValues(base);
  const n = pickFeatureValues(next);
  const changed = new Set(featureChanges(b, n));
  const out: RegistrationValues = {};
  for (const field of FEATURE_FIELDS) {
    if (!changed.has(field.id)) continue;
    for (const key of featureKeys(field)) if (key in n) out[key] = n[key];
  }
  return out;
}

/**
 * O que vai à TGFPRO: os campos da tabela que mudaram, no formato do envio
 * do Cadastrar produto; o que a pessoa esvaziou vai vazio (limpa a coluna).
 * Campo sem coluna no Sankhya fica de fora (`skipped`).
 */
export function featureColumnsPayload(
  changed: readonly string[],
  next: RegistrationValues,
  columns: Record<string, ColumnResolution>,
): { values: Record<string, string | null>; skipped: string[] } {
  const filled: RegistrationValues = {};
  const values: Record<string, string | null> = {};
  const skipped: string[] = [];
  for (const id of changed) {
    const field = BY_ID.get(id);
    if (!field || field.type === "multi") continue;
    const column = columns[id]?.column;
    if (!column) {
      skipped.push(id);
      continue;
    }
    const raw = next[id]?.trim() ?? "";
    if (raw) filled[id] = raw;
    else values[column] = null;
  }
  const payload = sankhyaPayload(filled, columns, null);
  for (const s of payload.skipped)
    if (!skipped.includes(s.id)) skipped.push(s.id);
  return { values: { ...values, ...payload.values }, skipped };
}

/**
 * As sub-abas que mudaram (composição, cores e Pantone): os códigos
 * escolhidos na lista ou, no Pantone (texto aberto), os nomes digitados, que
 * acham o código na lista do Sankhya no envio.
 */
export function featureSubTabs(
  changed: readonly string[],
  next: RegistrationValues,
): Array<
  | { id: string; entity: string; codes: string[] }
  | { id: string; entity: string; names: string[] }
> {
  const out: Array<
    | { id: string; entity: string; codes: string[] }
    | { id: string; entity: string; names: string[] }
  > = [];
  for (const id of changed) {
    const field = BY_ID.get(id);
    if (!field || field.type !== "multi" || !field.subEntity) continue;
    if (field.freeText)
      out.push({
        id,
        entity: field.subEntity,
        names: freeTextNames(next[nameKey(id)]),
      });
    else out.push({ id, entity: field.subEntity, codes: multiCodes(next[id]) });
  }
  return out;
}
