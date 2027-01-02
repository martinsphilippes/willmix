import "server-only";

import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { getStore, type Order, type Product, type User } from "@/lib/db";
import { isoDate, nameKey, resolveColumns } from "@/lib/product-registration";
import { getSettings } from "@/lib/settings";
import {
  productRegistrationValues,
  readFieldOverrides,
  readProductDictionary,
} from "./product-registration";
import { packagingLists } from "./agency-rates";
import { supplierLot } from "./supplier-lot";

/*
 * Os dados da ordem de serviço do marketing na tela do trabalho da agência
 * (dono, 31/12/2026; docs/ARTWORK.md, "Os dados da ordem de serviço"): o
 * cadastro do produto no Sankhya, completado pelo portal. Vão só os campos
 * desta lista: nunca o preço de compra nem o nome do fornecedor.
 */

/** Campos do cadastro (`REGISTRATION_FIELDS`) que a ordem de serviço traz. */
const FIELDS = [
  "descrPt",
  "descrSale",
  "brandWellmix",
  "brand",
  "composition",
  "requestedColor",
  "pantone",
  "packageStatus",
  "packageType",
  "piecesPerPackage",
  "piecesPerDisplay",
  "height",
  "width",
  "depth",
  "powerType",
  "batteryType",
  "batteryQty",
  "accessoryPowerType",
  "accessoryBatteryType",
  "accessoryBatteryQty",
  "sound",
  "light",
  "movement",
  "assortmentQty",
  "dunInner",
  "country",
] as const;

/**
 * Colunas da TGFPRO que o formulário do cadastro não lê: as medidas com a
 * embalagem (metros) e a certificação.
 */
const MEASURES = {
  packHeight: "ALTURA",
  packWidth: "LARGURA",
  packDepth: "ESPESSURA",
} as const;
const CERTIFICATE = {
  certNumber: "AD_CERTIFICADONUMERO",
  certRegistration: "AD_CERTIFICADOREGISTRO",
  certValidUntil: "AD_CERTIFICADODTVALIDADE",
  certAnatelHomolog: "AD_CERTIFICADOHOMOLOGANATEL",
  certAnatel: "AD_CERTIFICADOANATEL",
} as const;

type Values = Partial<Record<string, string>>;
interface Copy {
  at: string;
  values: Values;
}

/** A cópia do cadastro vale meio dia; o Sankhya fora do ar usa a última. */
const FRESH_MS = 12 * 3_600_000;

const clean = (v: unknown) => (v == null ? "" : String(v).trim());

/** Cada grupo falha sozinho: uma coluna que não existe não leva as outras. */
async function extraValues(code: string): Promise<Values> {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const read = async (columns: Record<string, string>) => {
    try {
      const { rows } = await executeQuery(
        `SELECT ${Object.values(columns).join(", ")} FROM TGFPRO WHERE CODPROD = ${Number(code)}`,
      );
      return rows[0] ?? {};
    } catch (error) {
      console.error("[service-order]", Object.keys(columns).join(), error);
      return {};
    }
  };
  const [measures, certificate] = await Promise.all([
    read(MEASURES),
    read(CERTIFICATE),
  ]);
  const out: Values = {};
  for (const [id, column] of Object.entries(MEASURES)) {
    const n = Number(measures[column]);
    if (n > 0) out[id] = String(Math.round(n * 1e6) / 1e6).replace(".", ",");
  }
  for (const [id, column] of Object.entries(CERTIFICATE)) {
    const v = clean(certificate[column]);
    if (v) out[id] = id === "certValidUntil" ? (isoDate(v) ?? v) : v;
  }
  return out;
}

/** Os campos da lista, com o nome no lugar do código. */
async function registrationValues(product: Product) {
  const [{ values, fromSankhya }, dictionary, overrides, packaging] =
    await Promise.all([
      productRegistrationValues(product),
      readProductDictionary(),
      readFieldOverrides(),
      packagingLists(),
    ]);
  const columns = resolveColumns(dictionary, overrides);
  const out: Values = {};
  for (const id of FIELDS) {
    const raw = clean(values[id]);
    const option = dictionary?.options[columns[id]?.column ?? ""]?.find(
      (o) => o.value === raw,
    )?.label;
    const name = clean(values[nameKey(id)]) || option || raw;
    if (name) out[id] = name;
  }
  // Os códigos da embalagem acham o preço da agência (docs/AGENCY_RATES.md).
  if (values.packageStatus) out.packageStatusCode = values.packageStatus;
  if (values.packageType) out.packageTypeCode = values.packageType;
  // O Layout acha o Manual de identidade visual (`productManual`).
  if (values.packageLayout) {
    out.packageLayoutCode = values.packageLayout;
    out.packageLayoutName =
      values[nameKey("packageLayout")] || values.packageLayout;
  }
  const type = packaging.types.find((o) => o.code === values.packageType);
  if (type) out.packageType = type.name;
  return { values: out, fromSankhya };
}

const copyKey = (code: string) => `sankhya.serviceOrder.${code}`;

/** O cadastro mudou pelo portal: a próxima leitura vai ao Sankhya. */
export async function expireServiceOrder(code: string): Promise<void> {
  const { readSetting, writeSetting } =
    await import("@/lib/integrations/sankhya-settings");
  const copy = await readSetting<Copy>(copyKey(code));
  if (copy)
    await writeSetting(copyKey(code), {
      ...copy,
      at: new Date(0).toISOString(),
    });
}

/** O Layout da embalagem do produto no Sankhya (nulo sem layout). */
export async function sankhyaLayout(
  product: Product,
): Promise<{ code: string; name: string } | null> {
  const { packageLayoutCode: code, packageLayoutName: name } =
    await productSheet(product);
  return code ? { code, name: name || code } : null;
}

/** O cadastro do produto para a ordem de serviço, da cópia ou do Sankhya. */
async function productSheet(product: Product): Promise<Values> {
  const code = product.sankhyaCode ?? "";
  if (!/^\d{1,12}$/.test(code))
    return (await registrationValues(product)).values;
  const { readSetting, writeSetting } =
    await import("@/lib/integrations/sankhya-settings");
  const key = copyKey(code);
  const copy = await readSetting<Copy>(key);
  if (copy && Date.now() - Date.parse(copy.at) < FRESH_MS) return copy.values;
  const read = await registrationValues(product);
  if (!read.fromSankhya) return { ...read.values, ...copy?.values };
  const values = { ...read.values, ...(await extraValues(code)) };
  await writeSetting(key, {
    at: new Date().toISOString(),
    values,
  } satisfies Copy);
  return values;
}

export interface ServiceOrder {
  values: Values;
  lot: string | null;
  importedBy: string | null;
  trackId: string | null;
  sankhyaNumber: string | null;
  /** O valor combinado com a agência do trabalho, da tabela de preços dela. */
  price: { amount: number; currency: string } | null;
}

async function servicePrice(
  user: User,
  agencyId: string | null | undefined,
  values: Values,
): Promise<ServiceOrder["price"]> {
  const { packageStatusCode: packageStatus, packageTypeCode: packageType } =
    values;
  if (!agencyId || !packageStatus || !packageType) return null;
  // O preço de uma agência, só ela e a Wellmix veem.
  if (!isWellmix(user) && !ownsParty(user, agencyId)) return null;
  const [rate] = await getStore()
    .list("agency_rates", { filter: { agencyId, packageStatus, packageType } })
    .catch(() => []);
  return rate?.price
    ? { amount: rate.price, currency: rate.currency ?? "BRL" }
    : null;
}

export async function productServiceOrder(
  user: User,
  product: Product,
  work: { order?: Order | null; agencyId?: string | null },
): Promise<ServiceOrder> {
  const store = getStore();
  const { order } = work;
  const [sheet, certificates, supplier, settings] = await Promise.all([
    productSheet(product),
    store
      .list("certifications", {
        filter: { entity: "product", entityId: product.id },
      })
      .catch(() => []),
    order?.supplierId
      ? store.get("parties", order.supplierId).catch(() => null)
      : null,
    getSettings(),
  ]);
  const certificate = certificates
    .filter((c) => c.number)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const values: Values = {
    ...(certificate?.number ? { certNumber: certificate.number } : {}),
    ...(certificate?.validUntil
      ? { certValidUntil: certificate.validUntil.slice(0, 10) }
      : {}),
    ...(product.dun14Inner ? { dunInner: product.dun14Inner } : {}),
    ...sheet,
  };
  return {
    values,
    lot: await supplierLot([
      supplier?.sankhyaCode,
      product.sankhyaRefs?.CODPARCFORN,
    ]),
    importedBy: String(settings.importedByText ?? "").trim() || null,
    trackId: order?.sankhyaTrackId ?? null,
    sankhyaNumber: order?.sankhyaCode ?? null,
    price: await servicePrice(user, work.agencyId ?? order?.agencyId, values),
  };
}
