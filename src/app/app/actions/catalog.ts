"use server";

import { isMainSupplierType } from "@/lib/sankhya-supplier";
import { z } from "zod";
import { parsePantoneRefs } from "@/lib/pantone";
import { cutAtSeparator } from "@/lib/pantone/color-text";
import { assertWellmix, ForbiddenError } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { assertScreen } from "@/lib/auth/screens";
import {
  getStore,
  MEASUREMENT_KINDS,
  PHOTO_KINDS,
  SCHEDULE_STATUSES,
} from "@/lib/db";
import { cbmFromDimensions } from "@/lib/logistics/cbm";
import { audit } from "@/lib/services/audit";
import { parsePriceTiers } from "@/lib/services/opportunities";
import {
  addMeasurement,
  addPhotos,
  setPrimaryPhoto,
} from "@/lib/services/sourcing";
import {
  field,
  files,
  num,
  requireUser,
  run,
  str,
  uploadedPhotoKeys,
} from "./helpers";
import { parseCurrency } from "@/lib/currencies";
import { awaitingApproval } from "@/lib/product-approval";

/*
 * Ficha de produto, fotos, medições, programação de compra e dados extras do
 * parceiro. Tudo só Wellmix. Fotos e medições reutilizam o serviço de sourcing.
 */

const optionalText = (max: number) => z.string().max(max).nullable();
const optionalNumber = z.number().finite().nonnegative().nullable();
const optionalInt = z.number().int().nonnegative().nullable();
const currencySchema = z
  .string()
  .regex(/^[A-Za-z]{3}$/)
  .transform((s) => s.toUpperCase())
  .nullable();

/** "2026-11-05" (input date) → ISO; vazio → null. */
function dateToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error("invalid_date");
  return d.toISOString();
}

const sheetSchema = z.object({
  name: z.string().min(2).max(160),
  lineId: z.string().min(1),
  sku: optionalText(60),
  category: optionalText(80),
  specification: z.string().nullable(),
  active: z.boolean(),
  supplierId: z.string().nullable(),
  supplierSku: optionalText(60),
  price: optionalNumber,
  currency: currencySchema,
  moq: optionalInt,
  negotiatedAt: z.string().nullable(),
  material: optionalText(120),
  brand: optionalText(80),
  color: optionalText(60),
  pantone: optionalText(40),
  lengthCm: optionalNumber,
  widthCm: optionalNumber,
  heightCm: optionalNumber,
  netWeightKg: optionalNumber,
  grossWeightKg: optionalNumber,
  masterBoxQty: optionalInt,
  innerBoxQty: optionalInt,
  boxLengthCm: optionalNumber,
  boxWidthCm: optionalNumber,
  boxHeightCm: optionalNumber,
  cbm: optionalNumber,
  notes: z.string().max(4000).nullable(),
  // Texto único das observações: vai ou não para o e-commerce.
  notesToEcommerce: z.boolean().nullable(),
});

type SheetInput = z.infer<typeof sheetSchema>;

/**
 * Campos da ficha no envio do formulário (tela do produto e "Novo produto").
 * `before`: o produto gravado, para os campos que o formulário não manda
 * (fica como estava); no produto novo, nulo.
 */
function readSheetForm(
  form: FormData,
  before: { brand?: string | null; notesToEcommerce?: boolean | null } | null,
): SheetInput {
  return sheetSchema.parse({
    name: str(form, "name"),
    lineId: str(form, "lineId"),
    sku: str(form, "sku") || null,
    category: str(form, "category") || null,
    specification: str(form, "specification") || null,
    // O formulário envia o hidden "off" antes do checkbox "on"; form.get() devolveria sempre "off".
    active: form.getAll("active").includes("on"),
    supplierId: str(form, "supplierId") || null,
    supplierSku: str(form, "supplierSku") || null,
    price: num(form, "price"),
    currency: str(form, "currency")
      ? parseCurrency(str(form, "currency"))
      : null,
    moq: num(form, "moq"),
    negotiatedAt: dateToIso(str(form, "negotiatedAt")),
    material: str(form, "material") || null,
    // Marca (TGFPRO.MARCA): sem o campo no envio, fica como estava.
    brand: form.has("brand")
      ? str(form, "brand") || null
      : (before?.brand ?? null),
    color: str(form, "color") || null,
    pantone: str(form, "pantone") || null,
    lengthCm: num(form, "lengthCm"),
    widthCm: num(form, "widthCm"),
    heightCm: num(form, "heightCm"),
    netWeightKg: num(form, "netWeightKg"),
    grossWeightKg: num(form, "grossWeightKg"),
    masterBoxQty: num(form, "masterBoxQty"),
    innerBoxQty: num(form, "innerBoxQty"),
    boxLengthCm: num(form, "boxLengthCm"),
    boxWidthCm: num(form, "boxWidthCm"),
    boxHeightCm: num(form, "boxHeightCm"),
    cbm: num(form, "cbm"),
    notes: str(form, "notes") || null,
    // Hidden "off" antes do checkbox "on" (como em `active`). Formulário
    // sem o campo: fica como estava.
    notesToEcommerce: form.has("notesToEcommerce")
      ? form.getAll("notesToEcommerce").includes("on")
      : (before?.notesToEcommerce ?? null),
  });
}

/** CBM, cores Pantone e cor calculados do envio (o que é gravado). */
function sheetValues(form: FormData, parsed: SheetInput) {
  // CBM por caixa: das dimensões da caixa master quando existem; senão o informado.
  const cbm =
    cbmFromDimensions(
      parsed.boxLengthCm,
      parsed.boxWidthCm,
      parsed.boxHeightCm,
    ) ?? (parsed.cbm && parsed.cbm > 0 ? parsed.cbm : null);
  // Cores Pantone do seletor: só entram quando o campo veio (cores ou usuário
  // mexeu); o texto "pantone" e a cor (se vazia) ganham os códigos.
  const pantoneField = form.has("colorPantones")
    ? { colorPantones: parsePantoneRefs(str(form, "colorPantones")) }
    : {};
  const codes = pantoneField.colorPantones?.map((c) => c.code) ?? [];
  const pantoneText = form.has("colorPantones")
    ? codes.length
      ? cutAtSeparator(codes.join(" / "), 40)
      : null
    : parsed.pantone;
  const color =
    parsed.color ??
    (codes.length
      ? cutAtSeparator(codes.map((c) => `PANTONE ${c}`).join(" / "), 60)
      : null);
  return {
    ...parsed,
    pantone: pantoneText,
    color,
    cbm,
    ...pantoneField,
  };
}

/**
 * Novo produto (dono, 17/11/2026; docs/NEW_PRODUCT.md): a ficha em branco,
 * com os mesmos campos da tela do produto. O produto nasce inativo e vai
 * para a aprovação do administrador ou do superior de quem criou; abre na
 * tela dele, onde fotos, medições e o resto da ficha são completados.
 */
export async function createProductSheetAction(form: FormData) {
  const user = await requireUser();
  await run("/app/products/new", async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    // "XPTO" é texto de exemplo, não nome (docs/PURCHASE_ORDER.md).
    const { assertRealProductName } = await import("@/lib/placeholder-name");
    assertRealProductName(str(form, "name"));
    const parsed = readSheetForm(form, null);
    // Preço de compra: quem não vê não grava (docs/LINHA_DE_VISAO.md).
    if (!canSeePurchasePrice(user)) {
      parsed.price = null;
      parsed.currency = null;
    }
    // A situação não vem do formulário: o produto nasce inativo e só a
    // aprovação o ativa.
    const values: Partial<ReturnType<typeof sheetValues>> &
      Omit<ReturnType<typeof sheetValues>, "active"> = sheetValues(
      form,
      parsed,
    );
    delete values.active;
    // Formulário sem a caixa do e-commerce: a coluna não é gravada.
    if (values.notesToEcommerce === null)
      delete (values as { notesToEcommerce?: boolean | null }).notesToEcommerce;
    // Especificação vazia ou ainda a automática: montada com os dados.
    if (str(form, "specificationAuto") === "1" || !parsed.specification) {
      const { autoProductSpec } = await import("@/lib/services/product-sheet");
      const { PRODUCT_EXTRA_DEFAULTS } = await import("@/lib/db");
      const now = new Date().toISOString();
      values.specification =
        autoProductSpec(
          {
            ...PRODUCT_EXTRA_DEFAULTS,
            ...values,
            id: "",
            createdAt: now,
            updatedAt: now,
            active: false,
          },
          null,
        ) || null;
    }
    const { createProductForApproval } =
      await import("@/lib/services/product-approval");
    const product = await createProductForApproval(user, values);
    return `/app/products/${product.id}?created=1`;
  });
}

/*
 * Características na ficha do produto (dono, 18/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Características na ficha do produto"): os campos "f.<campo>" do quadro e
 * a base, o que o quadro mostrou do Sankhya ao abrir (só o que mudou vai).
 */
const FEATURE_BASE = z.record(z.string().max(80), z.string().max(4000));

function featureForm(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries())
    if (key.startsWith("f.") && typeof value === "string")
      out[key.slice(2)] = value.slice(0, 4000);
  return out;
}

function featureBase(form: FormData): Record<string, string> {
  let raw: unknown;
  try {
    raw = JSON.parse(str(form, "features.base") || "{}");
  } catch {
    throw new Error("invalid_input");
  }
  return FEATURE_BASE.parse(raw);
}

/** O quadro das Características no envio (nulo se a base não for lida). */
function featuresOf(
  form: FormData,
): { base: Record<string, string>; next: Record<string, string> } | null {
  try {
    return { base: featureBase(form), next: featureForm(form) };
  } catch {
    return null;
  }
}

export async function updateProductSheetAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  await run(`/app/products/${id}`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    const store = getStore();
    const product = await store.get("products", id);
    if (!product) throw new Error("product_not_found");
    // Características (dono, 18/12/2026): o que mudou no quadro fica guardado
    // até o Sankhya gravar, para voltar ao quadro se a ficha não salvar (o
    // quadro chega depois do rascunho da tela e não seria restaurado por ele).
    const featuresOn = str(form, "features.on") === "1";
    let typedKept = false;
    const typed = featuresOn ? featuresOf(form) : null;
    if (typed) {
      const { rememberTypedFeatures } =
        await import("@/lib/services/product-features");
      typedKept = await rememberTypedFeatures(
        user,
        id,
        typed.base,
        typed.next,
      ).catch((error) => {
        console.error("[product-features] rascunho do digitado", id, error);
        return false;
      });
    }
    // "XPTO" é texto de exemplo, não nome (docs/PURCHASE_ORDER.md).
    const { assertRealProductName } = await import("@/lib/placeholder-name");
    assertRealProductName(str(form, "name"));
    const parsed = readSheetForm(form, product);
    // Preço de compra: quem não vê não edita (dono, 15/11/2026;
    // docs/LINHA_DE_VISAO.md). Os campos não vêm no formulário dele; sem isto
    // o envio apagaria o preço e a moeda gravados.
    if (!canSeePurchasePrice(user)) {
      parsed.price = product.price;
      parsed.currency = product.currency;
    }
    // Produto novo aguardando a aprovação (ou recusado): fica inativo até ser
    // aprovado (docs/NEW_PRODUCT.md); a caixa "Produto ativo" não o ativa.
    if (awaitingApproval(product)) parsed.active = false;
    if (!(await store.get("product_lines", parsed.lineId)))
      throw new Error("line_not_found");
    if (parsed.supplierId) {
      const supplier = await store.get("parties", parsed.supplierId);
      if (!supplier || !isMainSupplierType(supplier.type))
        throw new Error("supplier_not_found");
    }
    const next = sheetValues(form, parsed);
    const cbm = next.cbm;
    // Formulário sem a caixa e produto que nunca a teve: a coluna não é gravada.
    if (next.notesToEcommerce === null)
      delete (next as { notesToEcommerce?: boolean | null }).notesToEcommerce;
    // Especificação: vazia ou ainda a automática de antes → montada com os
    // dados enviados agora; escrita à mão fica como veio.
    {
      const { autoProductSpec, getProductSheet } =
        await import("@/lib/services/product-sheet");
      const { sameSpec } = await import("@/lib/product-spec");
      const master = await getProductSheet(id);
      const typed = parsed.specification;
      const after = autoProductSpec({ ...product, ...next }, master);
      // Automática (o campo diz, ou o texto é o montado com os dados de
      // antes ou de agora): monta com o que fica gravado.
      if (
        str(form, "specificationAuto") === "1" ||
        !typed ||
        sameSpec(typed, autoProductSpec(product, master)) ||
        sameSpec(typed, after)
      )
        next.specification = after || null;
    }
    // Características (dono, 18/12/2026): o Sankhya depois de ler e conferir
    // a ficha inteira e antes de gravar no portal; recusado, nada da ficha é
    // salvo e o que foi digitado volta pelo rascunho do formulário.
    if (featuresOn) {
      const { saveProductFeatures, forgetTypedFeatures } =
        await import("@/lib/services/product-features");
      await saveProductFeatures(
        user,
        product,
        featureBase(form),
        featureForm(form),
      );
      if (typedKept)
        await forgetTypedFeatures(user, id).catch((error) =>
          console.error("[product-features] rascunho do digitado", id, error),
        );
    }
    const ps = await import("@/lib/services/product-suppliers");
    // Troca de fornecedor pelo cadastro: a mesma troca do "Tornar principal"
    // (código, preço, moeda e MOQ do antigo ficam no vínculo dele; o novo
    // traz os dele). Campo que o usuário mudou neste envio prevalece.
    const switched =
      !!parsed.supplierId && parsed.supplierId !== product.supplierId;
    if (switched) {
      await store.update("products", id, {
        ...next,
        supplierId: product.supplierId,
        supplierSku: product.supplierSku,
        price: product.price,
        currency: product.currency,
        moq: product.moq,
      });
      try {
        await ps.setMainSupplier(user, id, parsed.supplierId!);
        const typed: Partial<typeof next> = {};
        if (parsed.price !== product.price) typed.price = parsed.price;
        if (parsed.currency !== product.currency)
          typed.currency = parsed.currency;
        if (parsed.moq !== product.moq) typed.moq = parsed.moq;
        if (Object.keys(typed).length)
          await store.update("products", id, typed);
        if ((parsed.supplierSku ?? "") !== (product.supplierSku ?? ""))
          await ps.setProductSupplierCode(
            user,
            id,
            parsed.supplierId!,
            parsed.supplierSku,
          );
      } catch (error) {
        // Esquema ainda sem a tabela de fornecedores: grava como antes.
        if (!(error instanceof ps.ProductSupplierError)) throw error;
        console.warn("[catalog] supplier switch fallback", error);
        await store.update("products", id, next);
      }
    } else if (!parsed.supplierId && product.supplierId) {
      // Principal retirado: os dados dele vão para o vínculo dele; o produto
      // fica sem dado de fornecedor (só o que foi digitado neste envio fica).
      await store.update("products", id, next);
      const typed: Partial<typeof next> = {};
      if ((parsed.supplierSku ?? "") !== (product.supplierSku ?? ""))
        typed.supplierSku = parsed.supplierSku;
      if (parsed.price !== product.price) typed.price = parsed.price;
      if (parsed.currency !== product.currency)
        typed.currency = parsed.currency;
      if (parsed.moq !== product.moq) typed.moq = parsed.moq;
      await ps.releaseMainSupplier(user, id, product, typed);
    } else {
      await store.update("products", id, next);
      // Principal na lista de fornecedores do produto, com o seu código.
      await ps.syncMainSupplierLink(user, product, next, id);
    }
    // Ficha mestre do produto (se existir) acompanha preço, caixa, medidas, cor e material.
    const { syncMasterFromProduct } =
      await import("@/lib/services/product-sheet");
    await syncMasterFromProduct(id);
    await audit(user, "product.update", "product", id, parsed.name, product, {
      ...next,
      cbm,
    });
    // O nome chega aos pedidos e às tarefas que estavam sem ele.
    const { fillProductNameCopies } =
      await import("@/lib/services/product-name-copies");
    await fillProductNameCopies(user, { id, name: parsed.name });
    // Pedido de compra aberto com o produto: a ficha pode ter fechado.
    const { refreshGatesForProduct } =
      await import("@/lib/services/purchase-gates");
    await refreshGatesForProduct(id, user);
    return `/app/products/${id}?saved=1`;
  });
}

export async function addProductPhotosAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId");
  // Erro volta para o card Fotos (from=photos), onde a pessoa está.
  await run(`/app/products/${productId}?from=photos#photos`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    const parsed = z
      .object({
        kind: z.enum(PHOTO_KINDS),
        caption: optionalText(200),
      })
      .parse({
        kind: str(form, "kind") || "original",
        caption: str(form, "caption") || null,
      });
    if (!(await getStore().get("products", productId)))
      throw new Error("product_not_found");
    const photos = [...files(form, "photos"), ...uploadedPhotoKeys(form)];
    if (photos.length === 0) throw new Error("file_required");
    const added = await addPhotos(user, { productId }, photos, parsed.kind, {
      caption: parsed.caption,
    });
    await audit(
      user,
      "product.photo.add",
      "product",
      productId,
      `${added.length} foto(s) ${parsed.kind}`,
    );
    // Pedido de compra aberto com o produto: a ficha pode ter fechado.
    const { refreshGatesForProduct } =
      await import("@/lib/services/purchase-gates");
    await refreshGatesForProduct(productId, user);
    return `/app/products/${productId}#photos`;
  });
}

export async function setPrimaryPhotoAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId");
  await run(`/app/products/${productId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    const photoId = z.string().min(1).parse(str(form, "photoId"));
    const photo = await getStore().get("product_photos", photoId);
    if (!photo || photo.productId !== productId)
      throw new Error("photo_not_found");
    await setPrimaryPhoto(user, photoId);
    await audit(user, "product.photo.primary", "product", productId, photoId);
    return `/app/products/${productId}#photos`;
  });
}

export async function addProductMeasurementAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId");
  await run(`/app/products/${productId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    const parsed = z
      .object({
        kind: z.enum(MEASUREMENT_KINDS),
        declaredValue: optionalNumber,
        measuredValue: z.number().finite().nonnegative(),
        unit: z.string().min(1).max(20),
        note: optionalText(500),
      })
      .parse({
        kind: str(form, "kind"),
        declaredValue: num(form, "declaredValue"),
        measuredValue: num(form, "measuredValue"),
        unit: str(form, "unit"),
        note: str(form, "note") || null,
      });
    if (!(await getStore().get("products", productId)))
      throw new Error("product_not_found");
    const [photo] = files(form, "photo");
    await addMeasurement(user, "product", productId, {
      ...parsed,
      photo: photo ?? null,
    });
    return `/app/products/${productId}#measurements`;
  });
}

export async function savePurchaseScheduleAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId");
  await run(`/app/products/${productId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    const store = getStore();
    const product = await store.get("products", productId);
    if (!product) throw new Error("product_not_found");
    const parsed = z
      .object({
        sequence: optionalInt,
        quantity: z.number().finite().positive(),
        unit: z.string().min(1).max(20),
        scheduledFor: z.string().nullable(),
        periodLabel: optionalText(60),
        supplierId: z.string().nullable(),
        customerId: z.string().nullable(),
        price: optionalNumber,
        currency: currencySchema,
        status: z.enum(SCHEDULE_STATUSES),
        notes: z.string().nullable(),
      })
      .parse({
        sequence: num(form, "sequence"),
        quantity: num(form, "quantity"),
        unit: str(form, "unit") || "un",
        scheduledFor: dateToIso(str(form, "scheduledFor")),
        periodLabel: str(form, "periodLabel") || null,
        supplierId: str(form, "supplierId") || null,
        customerId: str(form, "customerId") || null,
        price: num(form, "price"),
        currency: str(form, "currency")
          ? parseCurrency(str(form, "currency"))
          : null,
        status: str(form, "status") || "planned",
        notes: str(form, "notes") || null,
      });
    // Fornecedor e cliente, quando informados, precisam existir com o tipo certo.
    for (const [key, type] of [
      ["supplierId", "supplier"],
      ["customerId", "customer"],
    ] as const) {
      const partyId = parsed[key];
      if (!partyId) continue;
      const party = await store.get("parties", partyId);
      if (!party || party.type !== type) throw new Error(`${type}_not_found`);
    }
    const existing = await store.list("purchase_schedules", {
      filter: { productId },
    });
    const sequence =
      parsed.sequence ??
      existing.reduce((max, s) => Math.max(max, s.sequence), 0) + 1;
    const schedule = await store.create("purchase_schedules", {
      ...parsed,
      sequence,
      productId,
      sourcingItemId: product.sourcingItemId ?? null,
      requestId: null,
      orderId: null,
      createdByUserId: user.id,
    });
    await audit(
      user,
      "schedule.create",
      "purchase_schedule",
      schedule.id,
      `${product.name}: #${sequence} ${parsed.quantity} ${parsed.unit}`,
    );
    return `/app/products/${productId}#schedules`;
  });
}

export async function setScheduleStatusAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId");
  await run(`/app/products/${productId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    const parsed = z
      .object({
        scheduleId: z.string().min(1),
        status: z.enum(SCHEDULE_STATUSES),
      })
      .parse({
        scheduleId: str(form, "scheduleId"),
        status: str(form, "status"),
      });
    const store = getStore();
    const schedule = await store.get("purchase_schedules", parsed.scheduleId);
    if (!schedule || schedule.productId !== productId)
      throw new Error("schedule_not_found");
    await store.update("purchase_schedules", parsed.scheduleId, {
      status: parsed.status,
    });
    await audit(
      user,
      "schedule.status",
      "purchase_schedule",
      parsed.scheduleId,
      `${schedule.status} → ${parsed.status}`,
    );
    return `/app/products/${productId}#schedules`;
  });
}

/** Campos de sourcing do parceiro (cidade, endereço, contato, WeChat); o cadastro básico segue em savePartyAction. */
export async function updatePartyExtraAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  await run(`/app/parties/${id}`, async () => {
    assertWellmix(user);
    assertScreen(user, "parties");
    const party = await getStore().get("parties", id);
    if (!party) throw new Error("party_not_found");
    // A mesma gravação do Salvar único da ficha (dono, 06/12/2026).
    const { applyPartyExtra, parsePartyExtra } =
      await import("@/lib/services/party-record-save");
    await applyPartyExtra(user, party, parsePartyExtra(form), form);
    return `/app/parties/${id}?saved=1`;
  });
}

/* ------------------------------------------------------------------------ */
/* Segunda Onda: faixas de preço e demanda de cliente                        */
/* ------------------------------------------------------------------------ */

/** Faixas negociadas da ficha (base da oportunidade de compra). Texto "quantidade;preço" por linha. */
export async function saveProductPriceTiersAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId");
  await run(`/app/products/${productId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "products");
    // Faixas são preço de compra (dono, 15/11/2026; docs/LINHA_DE_VISAO.md).
    if (!canSeePurchasePrice(user)) throw new ForbiddenError();
    const store = getStore();
    const product = await store.get("products", productId);
    if (!product) throw new Error("product_not_found");
    const tiers = parsePriceTiers(field(form, "tiers", z.string().max(5000)));
    await store.update("products", productId, {
      priceTiers: tiers.length ? tiers : null,
    });
    await audit(
      user,
      "product.priceTiers",
      "product",
      productId,
      `${product.name}: ${tiers.length} faixa(s)`,
      { priceTiers: product.priceTiers },
      { priceTiers: tiers },
    );
    const qty = num(form, "qty");
    return `/app/products/${productId}${qty ? `?qty=${qty}` : ""}#opportunity`;
  });
}

/** Faixas negociadas no item de sourcing; copiadas para a ficha ao promover. */
export async function saveSourcingPriceTiersAction(form: FormData) {
  const user = await requireUser();
  const itemId = str(form, "itemId");
  await run(`/app/sourcing/items/${itemId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "sourcing");
    // Faixas são preço de compra: só com "Ver preço de compra" (dono,
    // 15/11/2026; docs/LINHA_DE_VISAO.md, seção 7).
    if (!canSeePurchasePrice(user)) throw new ForbiddenError();
    const store = getStore();
    const item = await store.get("sourcing_items", itemId);
    if (!item) throw new Error("item_not_found");
    const tiers = parsePriceTiers(field(form, "tiers", z.string().max(5000)));
    await store.update("sourcing_items", itemId, {
      priceTiers: tiers.length ? tiers : null,
    });
    await audit(
      user,
      "sourcing.priceTiers",
      "sourcing_item",
      itemId,
      `${item.name}: ${tiers.length} faixa(s)`,
      { priceTiers: item.priceTiers },
      { priceTiers: tiers },
    );
    return `/app/sourcing/items/${itemId}#tiers`;
  });
}

/** Vincula (ou desvincula) o item de sourcing à solicitação do cliente que o motivou. */
export async function linkSourcingItemRequestAction(form: FormData) {
  const user = await requireUser();
  const itemId = str(form, "itemId");
  await run(`/app/sourcing/items/${itemId}`, async () => {
    assertWellmix(user);
    assertScreen(user, "sourcing");
    const store = getStore();
    const item = await store.get("sourcing_items", itemId);
    if (!item) throw new Error("item_not_found");
    const requestId = z
      .string()
      .max(80)
      .nullable()
      .parse(str(form, "requestId") || null);
    if (requestId) {
      const request = await store.get("requests", requestId);
      if (!request) throw new Error("request_not_found");
      // Só solicitações sem produto do catálogo (ou já apontando para o produto deste item).
      if (request.productId && request.productId !== item.productId)
        throw new Error("request_has_product");
    }
    await store.update("sourcing_items", itemId, { requestId });
    await audit(
      user,
      "sourcing.request",
      "sourcing_item",
      itemId,
      `${item.name}: ${item.requestId ?? "—"} → ${requestId ?? "—"}`,
      { requestId: item.requestId },
      { requestId },
    );
    return `/app/sourcing/items/${itemId}#tiers`;
  });
}
