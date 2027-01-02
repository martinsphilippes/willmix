import "server-only";

import { assertWellmix } from "@/lib/auth/permissions";
import { isProfileView, viewActsOn } from "@/lib/auth/profile-view";
import { assertScreen } from "@/lib/auth/screens";
import { getStore, type Product, type User } from "@/lib/db";
import { ProfileViewReadonlyError } from "@/lib/db/cached-store";
import {
  FEATURE_FIELDS,
  LAYOUT_ID,
  featureChanges,
  featureColumnsPayload,
  featureSubTabs,
  layoutEmptied,
  pickFeatureValues,
  typedFeatureValues,
} from "@/lib/product-features";
import {
  MULTI_NAME_SEPARATOR,
  cleanValues,
  isColumnName,
  nameKey,
  resolveColumns,
  subTabDiff,
  valuesFromSankhyaRow,
  type ColumnResolution,
  type RegistrationValues,
} from "@/lib/product-registration";
import { audit } from "./audit";
import {
  registrationLookups,
  type ListKind,
  type RegistrationLookups,
} from "./sankhya-lookups";

/*
 * Características na ficha do produto (dono, 18/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Características na ficha do produto"): o
 * bloco do Cadastrar produto lido do Sankhya pelo CODPROD (a TGFPRO e as
 * sub-abas de composição, cores e Pantone) e gravado lá pelo "Salvar ficha",
 * só o que a pessoa mudou. Sem o Sankhya no ar, o quadro só avisa: nunca
 * mostra campos vazios no lugar do que o Sankhya tem, nem grava às cegas.
 */

export type ProductFeaturesErrorCode =
  "off" | "no_code" | "failed" | "layout_required";

export class ProductFeaturesError extends Error {
  constructor(
    readonly reason: ProductFeaturesErrorCode,
    readonly detail: string | null = null,
  ) {
    super(`product_features_${reason}`);
  }
}

export type ProductFeaturesView =
  | {
      state: "ready";
      code: string;
      /** O que o Sankhya tem (só o bloco). */
      values: RegistrationValues;
      columns: Record<string, ColumnResolution>;
      lists: RegistrationLookups["lists"];
    }
  /** Sem credencial do Sankhya, execução desligada ou cópia só do portal. */
  | { state: "off" }
  /** O produto ainda não tem CODPROD. */
  | { state: "no_code" }
  | { state: "error"; detail: string };

const CODPROD = /^\d{1,12}$/;

const errorText = (error: unknown) => {
  const e = error as { code?: string; detail?: string; message?: string };
  return (e.detail ?? e.message ?? String(error)).slice(0, 500);
};

/** O Sankhya aceita leitura e gravação agora (credencial e execução ligada)? */
export async function sankhyaOn(): Promise<boolean> {
  const { getSankhyaConfigStatus, getSankhyaErpSettings } =
    await import("@/lib/integrations/sankhya-settings");
  const [credentials, erp] = await Promise.all([
    getSankhyaConfigStatus(),
    getSankhyaErpSettings(),
  ]);
  return !!credentials.config && !!erp.ordersEnabled;
}

/** O de-para dos campos do Cadastrar produto (o mesmo do envio). */
async function featureColumns(): Promise<Record<string, ColumnResolution>> {
  const registration = await import("./product-registration");
  const [dictionary, overrides] = await Promise.all([
    registration.readProductDictionary(),
    registration.readFieldOverrides(),
  ]);
  return resolveColumns(dictionary, overrides);
}

const codeOf = (product: Pick<Product, "sankhyaCode">) =>
  product.sankhyaCode?.trim() ?? "";

/** O produto tem o CODPROD (as Características podem ser lidas)? */
export const hasFeatureCode = (product: Pick<Product, "sankhyaCode">) =>
  CODPROD.test(codeOf(product));

async function subTabRows(entity: string, code: string): Promise<string[]> {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const rows = await executeQuery(
    `SELECT CODIGO FROM ${entity} WHERE CODPROD = ${Number(code)}`,
  );
  return [
    ...new Set(
      rows.rows
        .map((r) => Number(r.CODIGO))
        .filter((n) => Number.isInteger(n))
        .map(String),
    ),
  ];
}

/**
 * O bloco como está no Sankhya. Qualquer leitura que falhe (a TGFPRO ou uma
 * sub-aba) deixa o quadro só com o aviso: com uma parte faltando, gravar
 * apagaria o que a pessoa nem viu.
 */
export async function readProductFeatures(
  product: Pick<Product, "sankhyaCode" | "portalOnly">,
): Promise<ProductFeaturesView> {
  // A cópia de teste só do portal nunca vai ao Sankhya (dono, 15/12/2026).
  if (product.portalOnly) return { state: "off" };
  const code = codeOf(product);
  if (!CODPROD.test(code)) return { state: "no_code" };
  try {
    if (!(await sankhyaOn())) return { state: "off" };
    const [columns, lookups] = await Promise.all([
      featureColumns(),
      registrationLookups(),
    ]);
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const wanted = [
      ...new Set(
        FEATURE_FIELDS.map((f) => columns[f.id]?.column ?? null).filter(
          (c): c is string => !!c && isColumnName(c),
        ),
      ),
    ];
    const raw: Record<string, string> = {};
    if (wanted.length) {
      const result = await executeQuery(
        `SELECT ${wanted.join(", ")} FROM TGFPRO WHERE CODPROD = ${Number(code)}`,
      );
      const row = result.rows[0];
      if (!row)
        return {
          state: "error",
          detail: `CODPROD ${code} não achado no Sankhya`,
        };
      Object.assign(
        raw,
        valuesFromSankhyaRow(row, columns, (field, value) =>
          field.id === LAYOUT_ID
            ? (lookups.lists.layout?.options.find((o) => o.code === value)
                ?.name ?? null)
            : null,
        ),
      );
    }
    for (const field of FEATURE_FIELDS) {
      if (field.type !== "multi" || !field.subEntity) continue;
      if (!isColumnName(field.subEntity)) continue;
      const codes = await subTabRows(field.subEntity, code);
      if (!codes.length) continue;
      const options: ReadonlyArray<{ code: string; name: string }> =
        (field.lookup && lookups.lists[field.lookup as ListKind]?.options) ||
        [];
      raw[field.id] = codes.join(",");
      raw[nameKey(field.id)] = codes
        .map((c) => options.find((o) => o.code === c)?.name ?? c)
        .join(MULTI_NAME_SEPARATOR);
    }
    return {
      state: "ready",
      code,
      values: pickFeatureValues(cleanValues(raw)),
      columns,
      lists: lookups.lists,
    };
  } catch (error) {
    console.error("[product-features] leitura no Sankhya", code, error);
    return { state: "error", detail: errorText(error) };
  }
}

/** Os cadastros do Cadastrar produto deste produto. */
const registrationsOf = async (productId: string) =>
  (
    await getStore().list("supplier_requests", { filter: { productId } })
  ).filter((r) => !!r.registration);

export interface PortalLayout {
  values: RegistrationValues;
  options: RegistrationLookups["lists"]["layout"];
}

/** Fora do Sankhya: sem CODPROD ou só do portal. */
const outOfSankhya = (product: Pick<Product, "sankhyaCode" | "portalOnly">) =>
  !!product.portalOnly || !hasFeatureCode(product);

/**
 * O Layout do produto que não está no Sankhya: o do Cadastrar produto ou, sem
 * ele, o escolhido na ficha (`products.packageLayoutCode`). Nulo: produto do
 * Sankhya, que tem o layout dele lá.
 */
export async function readPortalLayout(
  product: Pick<
    Product,
    | "id"
    | "sankhyaCode"
    | "portalOnly"
    | "packageLayoutCode"
    | "packageLayoutName"
  >,
): Promise<PortalLayout | null> {
  if (!outOfSankhya(product)) return null;
  const [latest] = (await registrationsOf(product.id))
    .filter((r) => r.registration!.values?.[LAYOUT_ID])
    .sort((a, b) =>
      (b.registration!.savedAt ?? "").localeCompare(
        a.registration!.savedAt ?? "",
      ),
    );
  const all: Record<string, string | null | undefined> = latest?.registration!
    .values ?? {
    [LAYOUT_ID]: product.packageLayoutCode,
    [nameKey(LAYOUT_ID)]: product.packageLayoutName,
  };
  const values: RegistrationValues = {};
  for (const key of [LAYOUT_ID, nameKey(LAYOUT_ID)])
    if (all[key]) values[key] = all[key]!;
  const lookups = await registrationLookups().catch(() => null);
  return { values, options: lookups?.lists.layout };
}

/**
 * O Layout trocado também no Cadastrar produto: a aba "Cadastro no Sankhya",
 * o manual que a agência abre e um reenvio ao Sankhya leem de lá, e o
 * reenvio desfaria a troca.
 */
async function writeRegistrationLayout(
  productId: string,
  next: RegistrationValues,
): Promise<void> {
  const rows = await registrationsOf(productId);
  for (const row of rows)
    await getStore().update("supplier_requests", row.id, {
      registration: {
        ...row.registration!,
        values: {
          ...row.registration!.values,
          [LAYOUT_ID]: next[LAYOUT_ID] ?? "",
          [nameKey(LAYOUT_ID)]: next[nameKey(LAYOUT_ID)] ?? "",
        },
      },
    });
}

/**
 * Grava no Sankhya o que a pessoa mudou no bloco: a base é o que a ficha
 * mostrou ao abrir. Sem mudança, não chama o Sankhya. Falhou: nada da ficha
 * é salvo (quem chama grava o portal depois) e a pessoa tenta de novo.
 */
export async function saveProductFeatures(
  user: User,
  product: Pick<Product, "id" | "name" | "sankhyaCode" | "portalOnly">,
  base: RegistrationValues,
  next: RegistrationValues,
): Promise<{ changed: string[]; skipped: string[] }> {
  assertWellmix(user);
  assertScreen(user, "products");
  // Visão por perfil (docs/PROFILE_VIEW.md): só consulta. O Sankhya não
  // passa pelo banco do portal, então a recusa é aqui.
  if (isProfileView(user) && !viewActsOn(user, product.id))
    throw new ProfileViewReadonlyError();
  const changed = featureChanges(
    pickFeatureValues(base),
    pickFeatureValues(next),
  );
  if (!changed.length) return { changed, skipped: [] };
  if (layoutEmptied(base, next))
    throw new ProductFeaturesError("layout_required");
  // Fora do Sankhya, o quadro só tem o Layout, e ele fica no portal.
  if (outOfSankhya(product) && changed.every((id) => id === LAYOUT_ID)) {
    await getStore().update("products", product.id, {
      packageLayoutCode: next[LAYOUT_ID].trim().slice(0, 40),
      packageLayoutName:
        (next[nameKey(LAYOUT_ID)] ?? "").trim().slice(0, 120) || null,
    });
    await writeRegistrationLayout(product.id, next);
    await audit(
      user,
      "product.features",
      "product",
      product.id,
      `Layout da embalagem no cadastro do portal: ${
        next[nameKey(LAYOUT_ID)] || next[LAYOUT_ID]
      }`,
    );
    return { changed, skipped: [] };
  }
  if (product.portalOnly) throw new ProductFeaturesError("off");
  const code = codeOf(product);
  if (!CODPROD.test(code)) throw new ProductFeaturesError("no_code");
  if (!(await sankhyaOn())) throw new ProductFeaturesError("off");
  const parts: string[] = [];
  let skipped: string[] = [];
  try {
    const columns = await featureColumns();
    const payload = featureColumnsPayload(changed, next, columns);
    skipped = payload.skipped;
    const { datasetSave, datasetRemove } =
      await import("@/lib/integrations/sankhya-client");
    if (Object.keys(payload.values).length) {
      await datasetSave({
        entity: "Produto",
        pk: { CODPROD: code },
        values: payload.values,
      });
      parts.push(Object.keys(payload.values).join(", "));
    }
    for (const tab of featureSubTabs(changed, next)) {
      if (!isColumnName(tab.entity)) continue;
      let wanted: string[];
      if ("names" in tab) {
        // O Pantone em texto aberto acha o código na lista do Sankhya ou
        // entra nela (dono, 11/12/2026), como no Cadastrar produto.
        const { ensurePantone } = await import("./sankhya-registry");
        wanted = [];
        for (const name of tab.names)
          wanted.push((await ensurePantone(user, name)).code);
        wanted = [...new Set(wanted)];
      } else wanted = tab.codes;
      const diff = subTabDiff(wanted, await subTabRows(tab.entity, code));
      for (const item of diff.add)
        await datasetSave({
          entity: tab.entity,
          values: { CODPROD: code, CODIGO: item },
        });
      for (const item of diff.remove)
        await datasetRemove({
          entity: tab.entity,
          pk: { CODPROD: code, CODIGO: item },
        });
      if (diff.add.length || diff.remove.length)
        parts.push(`${tab.entity}: +${diff.add.length} -${diff.remove.length}`);
    }
  } catch (error) {
    console.error("[product-features] envio ao Sankhya", code, error);
    throw new ProductFeaturesError("failed", errorText(error));
  }
  // O Sankhya já gravou: uma falha aqui não desfaz nem recusa a ficha.
  try {
    if (changed.includes(LAYOUT_ID) && !skipped.includes(LAYOUT_ID))
      await writeRegistrationLayout(product.id, next);
    const { expireServiceOrder } = await import("./service-order");
    await expireServiceOrder(code);
  } catch (error) {
    console.error("[product-features] cópias no portal", code, error);
  }
  await audit(
    user,
    "product.features",
    "product",
    product.id,
    `Características no Sankhya (CODPROD ${code}): ${changed.join(", ")}${
      parts.length ? ` · ${parts.join(" · ")}` : ""
    }${skipped.length ? ` · sem coluna: ${skipped.join(", ")}` : ""}`.slice(
      0,
      1000,
    ),
  );
  return { changed, skipped };
}

// ---------------------------------------------------------------------------
// O que foi digitado e não chegou ao Sankhya
// ---------------------------------------------------------------------------

/*
 * Na volta de um "Salvar ficha" que não salvou (o Sankhya recusou, um campo da
 * ficha foi recusado), o rascunho da tela devolve o que foi digitado, mas o
 * quadro das Características chega depois dele (lido do Sankhya à parte) e
 * voltava com o que está no Sankhya, como se nada tivesse sido digitado. O
 * que mudou no quadro fica guardado por login e produto (`form_drafts`) desde
 * o envio até o Sankhya gravar, e o quadro o mostra por cima na tela do erro.
 */

/** A chave do rascunho na tabela (até 60 caracteres). */
const typedKey = (productId: string) => `features:${productId}`.slice(0, 60);

/** O rascunho só vale na volta do envio (a tela do erro), não dias depois. */
const TYPED_MAX_AGE_MS = 30 * 60 * 1000;

async function typedRow(user: User, productId: string) {
  const [row] = await getStore().list("form_drafts", {
    filter: { userId: user.id, form: typedKey(productId) },
    limit: 1,
  });
  return row ?? null;
}

/**
 * Guarda o que mudou no quadro em relação ao que a ficha mostrou (nada mudou:
 * apaga o que havia). A visão por perfil não grava nada.
 */
export async function rememberTypedFeatures(
  user: User,
  productId: string,
  base: RegistrationValues,
  next: RegistrationValues,
): Promise<boolean> {
  if (isProfileView(user) && !viewActsOn(user, productId)) return false;
  const typed = typedFeatureValues(base, next);
  const store = getStore();
  const row = await typedRow(user, productId);
  if (!Object.keys(typed).length) {
    if (row) await store.remove("form_drafts", row.id);
    return false;
  }
  if (row) await store.update("form_drafts", row.id, { payload: typed });
  else
    await store.create("form_drafts", {
      userId: user.id,
      form: typedKey(productId),
      payload: typed,
    });
  return true;
}

/** O Sankhya gravou: o digitado já está lá. */
export async function forgetTypedFeatures(
  user: User,
  productId: string,
): Promise<void> {
  if (isProfileView(user) && !viewActsOn(user, productId)) return;
  const row = await typedRow(user, productId);
  if (row) await getStore().remove("form_drafts", row.id);
}

/** O digitado que não chegou ao Sankhya (nulo sem rascunho ou antigo). */
export async function typedFeaturesDraft(
  user: User,
  productId: string,
  now = Date.now(),
): Promise<RegistrationValues | null> {
  if (isProfileView(user) && !viewActsOn(user, productId)) return null;
  const row = await typedRow(user, productId);
  if (!row) return null;
  const at = Date.parse(row.updatedAt);
  if (!Number.isFinite(at) || now - at > TYPED_MAX_AGE_MS) return null;
  const raw: unknown = row.payload;
  if (!raw || typeof raw !== "object") return null;
  const typed = pickFeatureValues(raw as Record<string, unknown>);
  for (const key of Object.keys(typed)) typed[key] = typed[key].slice(0, 4000);
  return Object.keys(typed).length ? typed : null;
}
