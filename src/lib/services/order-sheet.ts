import "server-only";
import { orderRequest } from "@/lib/services/order-request";

import { realName, withoutPlaceholder } from "@/lib/placeholder-name";
import { childSentValues, productPatch } from "@/lib/product-registration";
import { getStore, type Order } from "@/lib/db";
import type { OrderDocument, OrderSignature } from "./order-signature";

/*
 * Folha do pedido no formato do modelo da Wellmix (o pedido de compra que o
 * fornecedor assina): cabeçalho com os dados do pedido, cada item em duas
 * faixas (identificação e, embaixo, embalagem, medidas, pesos, quantidades e
 * valores), os totais e a página de procedimentos. Serve à página do
 * documento e ao PDF (docs/ORDER_SIGNATURE.md).
 *
 * É a apresentação: o que as partes assinam (a "versão", impressão digital)
 * continua sendo o `OrderDocument`. Campo sem dado no portal fica em branco:
 * nada é inventado. Fontes de cada coluna e o momento em que o processo
 * deveria ter o dado: docs/ORDER_SIGNATURE.md, seção 2e.
 */

export interface OrderSheetHeader {
  company: string;
  issuedBy: string | null;
  /** ISO. */
  issuedAt: string;
  lot: string;
  partner: string;
  forwardingAgent: string | null;
  incoterm: string | null;
  paymentCondition: string | null;
  /** AAAA-MM-DD. */
  etd: string | null;
  /** Número do pedido no ERP (Sankhya), quando já existe. */
  purchaseOrder: string | null;
  wellmixNumber: number;
  /** Assinatura da Wellmix: quando o pedido foi enviado ao fornecedor (ISO). */
  sentToPartnerAt: string | null;
  /** Comissão do pedido de importação (%), quando informada. */
  commissionPct: number | null;
  /** Observação do pedido de importação (quadro geral de comentários). */
  note: string | null;
}

export interface OrderSheetItem {
  n: number;
  contact: string | null;
  artwork: string | null;
  /** Produto do item: o "Link Artwork" abre as imagens dele (link público). */
  productId?: string | null;
  /** Foto principal do produto (documento), para o PDF embutir. */
  photoDocumentId: string | null;
  tradingCode: string | null;
  ean: string | null;
  dunMaster: string | null;
  dunInner: string | null;
  /** Licença de importação antes do embarque (LI); o portal ainda não tem. */
  li: string | null;
  pantone: string | null;
  factoryCode: string | null;
  wellmixCode: string | null;
  description: string;
  descriptionPt: string | null;
  batteries: string | null;
  ncm: string | null;
  packing: string | null;
  /** Medidas da peça, em metros. */
  lengthM: number | null;
  widthM: number | null;
  heightM: number | null;
  /** Medidas da embalagem da peça, em metros. */
  packLengthM: number | null;
  packWidthM: number | null;
  packHeightM: number | null;
  cbmCarton: number | null;
  totalCbm: number | null;
  netKg: number | null;
  totalNetKg: number | null;
  grossKg: number | null;
  totalGrossKg: number | null;
  piecesPerInner: number | null;
  piecesPerMaster: number | null;
  masterCartons: number | null;
  quantity: number;
  unit: string;
  /** A quantidade está em peças (caixas e totais valem). */
  pieces: boolean;
  price: number | null;
  total: number | null;
  comments: string | null;
  factory: string | null;
}

export interface OrderSheet {
  header: OrderSheetHeader;
  currency: string;
  items: OrderSheetItem[];
  totals: {
    cbm: number | null;
    netKg: number | null;
    grossKg: number | null;
    value: number | null;
    /** Comissão sobre o valor (só com o percentual informado). */
    commission: number | null;
    valueWithCommission: number | null;
  };
  /** Do documento assinado: pedido mínimo e prazo. */
  moq: number | null;
  leadTimeDays: number | null;
  /** Fábrica que produz, quando não é o fornecedor do pedido (trading). */
  manufacturers: string[];
}

const round = (n: number, digits: number) =>
  Math.round(n * 10 ** digits) / 10 ** digits;
const clean = (v: string | null | undefined) => v?.trim() || null;
const cmToM = (cm: number | null | undefined) =>
  cm === null || cm === undefined ? null : round(cm / 100, 3);
const times = (a: number | null, b: number | null, digits: number) =>
  a === null || b === null ? null : round(a * b, digits);
/** Soma só quando todos os itens têm o valor (total parcial enganaria). */
const sumAll = (values: Array<number | null>, digits: number) =>
  values.length && values.every((v) => v !== null)
    ? round(
        values.reduce<number>((s, v) => s + (v ?? 0), 0),
        digits,
      )
    : null;
/** "12,5" ou "12.5" → 12.5; vazio ou inválido → nulo. */
const parseDecimal = (v: string | null | undefined) => {
  const text = v?.trim().replace(",", ".");
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};
// LI como na folha do Sankhya (decidida na Mesa do NCM, copiada ao produto
// no Cadastrar produto).
export function importLicenseText(
  li: string | null | undefined,
): string | null {
  if (li === "no") return "NO";
  if (li === "pre") return "YES - PRE BOARDING";
  if (li === "post") return "YES - POST BOARDING";
  return null;
}

const isPieces = (unit: string) =>
  /^(un|und|unid|unidade|unidades|pc|pcs|pç|pçs|peça|peças|piece|pieces)\.?$/i.test(
    unit.trim(),
  );

/**
 * Monta a folha do pedido. Quem chama já conferiu que o usuário pode ver o
 * documento (`canViewOrderDocument`): a folha tem o preço de compra.
 */
export async function buildOrderSheet(
  order: Order,
  doc: OrderDocument,
  wellmixSignature: Pick<OrderSignature, "at"> | null,
): Promise<OrderSheet> {
  const store = getStore();
  const [items, [sheet], supplier, agent, [track], request, owner] =
    await Promise.all([
      store.list("order_items", { filter: { orderId: order.id } }),
      store.list("purchase_sheets", {
        filter: { orderId: order.id },
        limit: 1,
      }),
      store.get("parties", order.supplierId),
      order.logisticsId ? store.get("parties", order.logisticsId) : null,
      store
        .list("production_tracks", { filter: { orderId: order.id }, limit: 1 })
        // Tabela ainda não publicada: sem ETD, como pedido sem produção.
        .catch(() => []),
      orderRequest(order, store),
      order.ownerUserId ? store.get("users", order.ownerUserId) : null,
    ]);
  // Pedido de importação (a tela de criação do pedido da Consulta): o
  // despachante, a condição, a comissão, o ETD e a observação vêm dele.
  const importOrder = await import("./import-order").then((m) =>
    m.importOrderOf(order).catch(() => null),
  );
  const terms = importOrder?.importTerms ?? null;
  const quiet = <T>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
  const [brokers, [payment]] = await Promise.all([
    terms?.brokerCode
      ? quiet(store.list("parties", { filter: { type: "broker" } }), [])
      : [],
    terms?.paymentCode && Number.isFinite(Number(terms.paymentCode))
      ? quiet(
          store.list("payment_conditions", {
            filter: { code: Number(terms.paymentCode) },
            limit: 1,
          }),
          [],
        )
      : [],
  ]);
  const broker =
    brokers.find((b) => clean(b.sankhyaCode) === clean(terms?.brokerCode)) ??
    null;
  const productIds = [
    ...new Set(
      items.map((i) => i.productId).filter((id): id is string => !!id),
    ),
  ];
  const products = productIds.length
    ? await store.list("products", { filter: { id: productIds } })
    : [];
  const productOf = new Map(products.map((p) => [p.id, p]));
  // Cadastrar produto (docs/PRODUCT_REGISTRATION.md): as descrições em
  // português e inglês e o código da fábrica, como foram ao Sankhya.
  const registrations = productIds.length
    ? await quiet(
        store.list("supplier_requests", { filter: { productId: productIds } }),
        [],
      )
    : [];
  const registrationOf = new Map(
    registrations
      .filter((r) => r.productId && r.registration?.values)
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
      .map((r) => [
        r.productId as string,
        childSentValues(r.registration?.values ?? {}),
      ]),
  );
  // Trading Code (dono, 06/12/2026): o código que o fornecedor informou na
  // resposta da Consulta; o do fornecedor deste pedido primeiro.
  const tradingCodeOf = new Map<string, string>();
  for (const r of [...registrations]
    .filter((r) => r.productId && clean(r.supplierTradingCode))
    .sort(
      (a, b) =>
        Number(a.supplierId === order.supplierId) -
          Number(b.supplierId === order.supplierId) ||
        a.updatedAt.localeCompare(b.updatedAt),
    ))
    tradingCodeOf.set(r.productId as string, clean(r.supplierTradingCode)!);
  // Foto da linha (dono, 17/12/2026: o PDF saía sem foto): a "Foto
  // Marketing", a arte de cada variação que subiu na Seleção de itens
  // (`variant.artDocumentId`), a da solicitação deste pedido (ou do pai) e
  // do fornecedor dele primeiro; sem ela, a do cadastro (a principal, senão
  // a primeira que não é a da balança).
  const orderIds = [order.id, order.parentOrderId].filter(
    (x): x is string => !!x,
  );
  const marketingOf = new Map<string, string>();
  for (const r of [...registrations]
    .filter((r) => r.productId && r.variant?.artDocumentId)
    .sort(
      (a, b) =>
        Number(orderIds.includes(a.orderId ?? "")) * 2 +
          Number(a.supplierId === order.supplierId) -
          (Number(orderIds.includes(b.orderId ?? "")) * 2 +
            Number(b.supplierId === order.supplierId)) ||
        a.updatedAt.localeCompare(b.updatedAt),
    ))
    marketingOf.set(r.productId as string, r.variant!.artDocumentId!);
  const catalogPhotos = productIds.length
    ? await quiet(
        store.list("product_photos", { filter: { productId: productIds } }),
        [],
      )
    : [];
  const { productThumbId } = await import("./product-list");
  const { describeTerms } = await import("@/components/supplier-terms-text");
  const { translator } = await import("@/i18n");
  const t = translator("en");

  // O nome de cada tipo de embalagem da lista do Sankhya (AD_TIPOSEMBALAGEM).
  const packageNames = new Map(
    (
      (
        await import("./sankhya-lookups")
          .then((m) => m.readLookups())
          .catch(() => null)
      )?.lists.packageType?.options ?? []
    ).map((o) => [String(o.code), o.name]),
  );
  const packageTypeName = (reg: Record<string, string>) => {
    const code = clean(reg.packageType);
    if (!code) return null;
    return packageNames.get(code) ?? clean(reg["packageType:name"]) ?? code;
  };
  const sorted = [...items].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const rows: OrderSheetItem[] = sorted.map((item, index) => {
    const product = item.productId ? productOf.get(item.productId) : null;
    const reg = (item.productId && registrationOf.get(item.productId)) || {};
    const variant = item.variant ?? null;
    // O que o Cadastrar produto gravou (em centímetros e quilos), para o
    // produto sem a medida no cadastro do portal: o filho da variação nem
    // sempre ganha as medidas (dono, 18/12/2026: só o 1º item da folha
    // vinha com elas).
    const regPatch = productPatch(reg);
    const priced = doc.items[index];
    const piecesPerMaster =
      variant?.masterBoxQty ??
      sheet?.masterCartonQty ??
      product?.masterBoxQty ??
      null;
    const cbmCarton =
      variant?.cbm ?? sheet?.cbmPerCarton ?? product?.cbm ?? null;
    const netKg =
      variant?.netWeightKg ??
      sheet?.netWeightPcKg ??
      product?.netWeightKg ??
      regPatch.netWeightKg ??
      null;
    const grossKg =
      variant?.grossWeightKg ??
      sheet?.grossWeightPcKg ??
      product?.grossWeightKg ??
      regPatch.grossWeightKg ??
      null;
    // Caixas e totais só para quantidade em peças (em outra unidade a conta
    // de caixas não vale).
    const pieces = isPieces(item.unit) ? item.quantity : null;
    const masterCartons =
      pieces !== null && piecesPerMaster
        ? Math.ceil(pieces / piecesPerMaster)
        : null;
    const color =
      clean(variant?.colorAssortment) ??
      clean(sheet?.colorAssortment) ??
      clean(product?.color);
    // Códigos Pantone escolhidos; o que o texto da cor já diz não repete.
    const pantones = (sheet?.colorPantones ?? product?.colorPantones ?? [])
      .map((c) => c.code)
      .filter(
        (code) =>
          !!code && !(color ?? "").toLowerCase().includes(code.toLowerCase()),
      )
      .join(", ");
    const power = sheet?.powerSource ?? null;
    // Nome de exemplo ("Produto novo XPTO") vale como ausente.
    const itemName = realName(item.name) ?? "";
    const name = variant
      ? [itemName, variant.name].filter(Boolean).join(" - ")
      : itemName;
    const requestText = clean(withoutPlaceholder(request?.description ?? ""));
    return {
      n: index + 1,
      contact:
        [clean(sheet?.supplierStore), clean(sheet?.supplierPhone)]
          .filter(Boolean)
          .join(" · ") || null,
      // O link da arte da embalagem do pedido (a página da arte no portal).
      artwork:
        `Link Artwork\nSupplier Outline - ${clean(product?.sku) ?? ""}`.trim(),
      productId: item.productId ?? null,
      photoDocumentId:
        (item.productId && marketingOf.get(item.productId)) ||
        (product ? productThumbId(product, catalogPhotos) : null),
      tradingCode:
        (item.productId && tradingCodeOf.get(item.productId)) || null,
      ean: clean(product?.ean),
      dunMaster: clean(product?.dun14Master),
      dunInner: clean(product?.dun14Inner),
      li: importLicenseText(product?.importLicense),
      pantone: [color, pantones].filter(Boolean).join(" · ") || null,
      factoryCode:
        clean(variant?.factoryItemCode) ??
        clean(sheet?.factoryItemCode) ??
        clean(reg.factoryCode) ??
        clean(product?.supplierSku),
      wellmixCode: clean(product?.sku),
      description: clean(reg.descrEn) ?? name,
      descriptionPt:
        clean(reg.descrPt) ??
        clean(sheet?.ecommerceDescription) ??
        (requestText && requestText !== item.name ? requestText : null),
      batteries:
        power === null
          ? null
          : power === "battery"
            ? `YES${clean(sheet?.powerDetail) ? ` - ${clean(sheet?.powerDetail)}` : ""}`
            : "NO",
      ncm: clean(sheet?.ncm) ?? clean(product?.ncm),
      // Packing (dono, 18/12/2026): o tipo de embalagem do Cadastrar
      // produto, o que vai ao Sankhya em AD_CODTIPOEMB, pelo nome da lista;
      // sem ele, o da variação ou o da ficha de compra, como antes.
      packing:
        packageTypeName(reg) ??
        clean(variant?.packageType) ??
        clean(sheet?.packageType),
      lengthM: cmToM(
        variant?.lengthCm ??
          sheet?.lengthCm ??
          product?.lengthCm ??
          regPatch.lengthCm,
      ),
      widthM: cmToM(
        variant?.widthCm ??
          sheet?.widthCm ??
          product?.widthCm ??
          regPatch.widthCm,
      ),
      heightM: cmToM(
        variant?.heightCm ??
          sheet?.heightCm ??
          product?.heightCm ??
          regPatch.heightCm,
      ),
      packLengthM: cmToM(product?.packLengthCm ?? regPatch.packLengthCm),
      packWidthM: cmToM(product?.packWidthCm ?? regPatch.packWidthCm),
      packHeightM: cmToM(product?.packHeightCm ?? regPatch.packHeightCm),
      cbmCarton,
      totalCbm: times(masterCartons, cbmCarton, 4),
      netKg,
      totalNetKg: times(pieces, netKg, 3),
      grossKg,
      totalGrossKg: times(pieces, grossKg, 3),
      piecesPerInner:
        variant?.innerBoxQty ?? sheet?.innerQty ?? product?.innerBoxQty ?? null,
      piecesPerMaster,
      masterCartons,
      quantity: item.quantity,
      unit: item.unit,
      pieces: pieces !== null,
      price: priced?.unitPrice ?? null,
      total: priced?.total ?? null,
      comments: clean(sheet?.notes),
      // Factory do cadastro (CODFAB); sem ela, a fábrica da produção.
      factory: clean(reg.factory) ?? clean(track?.factoryName),
    };
  });

  // ETD: a entrega deste pedido no pedido de importação (o filho tem a dele;
  // o pai, a primeira); sem ela, o da produção.
  const deliveries = (terms?.deliveries ?? []).filter((d) => clean(d.etd));
  const ownDelivery =
    order.roundIndex && deliveries[order.roundIndex - 1]
      ? deliveries[order.roundIndex - 1]
      : [...deliveries].sort((a, b) => a.etd.localeCompare(b.etd))[0];
  // Amostra emergencial (dono, 17/12/2026): o ETD dela, hoje + X dias.
  const etd =
    clean(order.sampleEtd)?.slice(0, 10) ??
    clean(ownDelivery?.etd)?.slice(0, 10) ??
    clean(track?.etd)?.slice(0, 10) ??
    null;
  const commissionPct = parseDecimal(terms?.commissionPct);
  const commission =
    commissionPct !== null && doc.total !== null
      ? round((doc.total * commissionPct) / 100, 4)
      : null;
  const coded = (code: string | null | undefined, name: string | null) =>
    [clean(code), clean(name)].filter(Boolean).join(" - ") || null;
  const year = (etd ?? order.createdAt).slice(0, 4);
  return {
    header: {
      company: doc.buyerName,
      issuedBy: owner?.name ?? null,
      issuedAt: order.createdAt,
      lot: `${order.number}-${year}`,
      partner:
        coded(
          supplier?.sankhyaCode,
          doc.supplierName || supplier?.name || "",
        ) ?? "",
      // Despachante do pedido de importação ("código - nome" e o e-mail,
      // como no Sankhya); sem ele, o agente de carga do pedido.
      forwardingAgent: broker
        ? [coded(broker.sankhyaCode, broker.name), clean(broker.email)]
            .filter(Boolean)
            .join("\n")
        : agent
          ? [coded(agent.sankhyaCode, agent.name), clean(agent.email)]
              .filter(Boolean)
              .join("\n")
          : null,
      incoterm: clean(terms?.incoterm) ?? doc.incoterm,
      paymentCondition: payment
        ? coded(String(payment.code), payment.name)
        : doc.paymentTerms.length
          ? describeTerms(t, doc.paymentTerms)
          : null,
      etd,
      purchaseOrder: clean(order.erpNumber) ?? clean(order.sankhyaCode),
      wellmixNumber: order.number,
      sentToPartnerAt: wellmixSignature?.at ?? null,
      commissionPct,
      note: clean(terms?.note),
    },
    currency: doc.currency,
    items: rows,
    totals: {
      cbm: sumAll(
        rows.map((r) => r.totalCbm),
        4,
      ),
      netKg: sumAll(
        rows.map((r) => r.totalNetKg),
        3,
      ),
      grossKg: sumAll(
        rows.map((r) => r.totalGrossKg),
        3,
      ),
      value: doc.total,
      commission,
      valueWithCommission:
        commission !== null && doc.total !== null
          ? round(doc.total + commission, 4)
          : null,
    },
    moq: doc.moq,
    leadTimeDays: doc.leadTimeDays,
    manufacturers: doc.manufacturers ?? [],
  };
}
