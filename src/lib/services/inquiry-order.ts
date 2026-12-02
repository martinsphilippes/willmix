import "server-only";

import { assertCan, can } from "@/lib/auth/function-access";
import { assertWellmix, isWellmix } from "@/lib/auth/permissions";
import { assertScreen, canOpen } from "@/lib/auth/screens";
import {
  getStore,
  type Order,
  type Party,
  type ProcessEvent,
  type Product,
  type SupplierRequest,
  type User,
} from "@/lib/db";
import {
  currencyCodeOf,
  inquiryItemState,
  inquiryOrderSummary,
  scheduleKey,
  type InquiryItemState,
  type InquiryOrderSummary,
} from "@/lib/inquiry-order";
import {
  requestItemSpecs,
  type RequestItemSpecs,
} from "@/lib/supplier-request-specs";
import {
  buildImportNote,
  IMPORT_ORDER_FIXED,
  defaultTerms,
  mergeTerms,
  missingTerms,
  type InquiryOrderDraft,
  type InquiryOrderTerms,
} from "@/lib/inquiry-order-terms";
import { fxRateOf } from "@/lib/fx-convert";
import { audit } from "./audit";
import {
  createPurchaseOrder,
  PurchaseOrderError,
  purchaseOrderCustomer,
  type PurchaseOrderLine,
} from "./purchase-order";
import { agreedConditions } from "./supplier-request-product";
import {
  getSupplierRequest,
  requestBookSpecs,
  supplierRequestGroup,
} from "./supplier-requests";

/*
 * Pedido da consulta (dono, 29/11/2026; docs/INQUIRY_ORDER.md). Com a decisão
 * de cada item tomada e os aprovados cadastrados, a Consulta leva à página de
 * conferência: os itens com o que foi combinado, os produtos já cadastrados
 * (vindos de book, reposição ou encomenda) e a quantidade para o último
 * ajuste. Confirmar cria o pedido de compra no portal (o mesmo de
 * docs/PURCHASE_ORDER.md) e inclui o pedido no Sankhya (CACSP.incluirNota com
 * a TOP do pedido de compra das Configurações), só com a execução ligada.
 */

/** Evento do envio no registro de Processos (`process_events`). */
export const INQUIRY_ORDER_EVENT = "order:sankhya_send";

export interface InquiryOrderItem {
  request: SupplierRequest;
  /** Nº do item na consulta ("12.3"; a de um produto só, "12"). */
  label: string;
  state: InquiryItemState;
  product: Product | null;
  specs: RequestItemSpecs;
  /** Preço e moeda que vão para o pedido; MOQ, prazo e incoterm combinados. */
  price: number | null;
  currency: string | null;
  moq: number | null;
  leadTimeDays: number | null;
  incoterm: string | null;
  scheduleKey: string;
}

export interface InquirySankhyaState {
  /** Credenciais do Sankhya gravadas. */
  configured: boolean;
  /** Execução no Sankhya ligada (com as credenciais): o pedido vai ao ERP. */
  on: boolean;
  /** TOP do pedido de compra (Configurações → Sankhya). */
  top: number | null;
  /** Moeda das Configurações do Sankhya. */
  currency: string;
  /** Comprador e tipo de negociação padrão das Configurações. */
  buyerCode: string | null;
  paymentCode: string | null;
}

export interface InquiryOrderRecord {
  order: Order;
  /** Pedido pai (a entrega de uma programação); nulo no pedido da consulta. */
  parent: Order | null;
  items: number;
  /** Último envio ao Sankhya registrado. */
  lastSend: ProcessEvent | null;
}

export interface InquiryOrderView {
  anchor: SupplierRequest;
  supplier: Party | null;
  /** O comprador: a Wellmix que emite o pedido (docs/PURCHASE_ORDER.md). */
  customer: Party | null;
  items: InquiryOrderItem[];
  summary: InquiryOrderSummary;
  sankhya: InquirySankhyaState;
  /** Pedidos já criados com itens desta consulta. */
  orders: InquiryOrderRecord[];
  /** Dados do pedido de importação: o padrão com o rascunho por cima. */
  terms: InquiryOrderTerms;
  /** Rascunho gravado (no primeiro produto da consulta). */
  draft: InquiryOrderDraft | null;
  /** Os códigos vieram do último pedido do fornecedor no Sankhya. */
  termsFromLast: boolean;
  /** Nomes dos códigos, para a tela sugerir (o que o portal já tem). */
  options: Record<"buyers" | "payments" | "brokers" | "ports", CodeOption[]>;
}

export interface CodeOption {
  code: string;
  name: string;
}

/**
 * Listas com nome para os códigos do pedido (técnico do Sankhya,
 * 02/12/2026): comprador = vendedores (TGFVEN), tipo de negociação = TGFTPV,
 * despachante = parceiro, porto = AD_PORTO. Só o que o portal já guarda;
 * lista que falha vem vazia (o campo aceita o código digitado).
 */
async function codeOptions(): Promise<InquiryOrderView["options"]> {
  const store = getStore();
  const quiet = <T>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
  const [sellers, payments, brokers, lookups] = await Promise.all([
    quiet(
      import("./rca").then((m) => m.loadRcaList()).then((l) => l.sellers),
      [],
    ),
    quiet(store.list("payment_conditions", { filter: { active: true } }), []),
    quiet(store.list("parties", { filter: { type: "broker" } }), []),
    quiet(
      import("./sankhya-lookups").then((m) => m.readLookups()),
      null,
    ),
  ]);
  const sort = (rows: CodeOption[]) =>
    rows
      .filter((r) => r.code)
      .sort((a, b) => a.name.localeCompare(b.name, "pt"))
      .slice(0, 2000);
  return {
    buyers: sort(
      sellers
        .filter((x) => x.active !== false)
        .map((x) => ({ code: x.code, name: x.name })),
    ),
    payments: sort(
      payments.map((x) => ({ code: String(x.code), name: x.name })),
    ),
    brokers: sort(
      brokers
        .filter((x) => x.active && x.sankhyaCode)
        .map((x) => ({ code: x.sankhyaCode!, name: x.name })),
    ),
    ports: sort(
      (lookups?.lists.port?.options ?? []).map((x) => ({
        code: x.code,
        name: x.name,
      })),
    ),
  };
}

/** Quem cria o pedido da consulta: Wellmix, com Pedidos e "Gerar pedido". */
export const canOrderInquiry = (user: User) =>
  isWellmix(user) &&
  canOpen(user, "orders") &&
  can(user, "purchaseOrder.generate");

async function sankhyaState(): Promise<InquirySankhyaState> {
  const { getSankhyaErpSettings, getSankhyaConfigStatus } =
    await import("@/lib/integrations/sankhya-settings");
  const [erp, credentials] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
  ]);
  const configured = !!credentials.config;
  return {
    configured,
    on: configured && erp.ordersEnabled,
    top: IMPORT_ORDER_FIXED.top,
    currency: erp.currency,
    buyerCode: erp.codVend ? String(erp.codVend) : null,
    paymentCode: erp.codTipVenda ? String(erp.codTipVenda) : null,
  };
}

async function lastSends(orderIds: string[]) {
  const out = new Map<string, ProcessEvent>();
  if (!orderIds.length) return out;
  const rows = await getStore()
    .list("process_events", { filter: { orderId: orderIds } })
    .catch(() => [] as ProcessEvent[]);
  for (const row of rows) {
    if (row.event !== INQUIRY_ORDER_EVENT || !row.orderId) continue;
    const previous = out.get(row.orderId);
    if (!previous || previous.createdAt < row.createdAt)
      out.set(row.orderId, row);
  }
  return out;
}

/**
 * Códigos do último pré-pedido do fornecedor no Sankhya (comprador, tipo de
 * negociação, despachante, porto e incoterm), para a tela já abrir com eles.
 * Sem pedido anterior ou com erro: nulo (a tela pede).
 */
async function lastSupplierTerms(codParc: string) {
  if (!/^\d+$/.test(codParc)) return null;
  try {
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const table = await executeQuery(
      `SELECT TOP 1 CODVEND, CODTIPVENDA, AD_CODDESPACHANTE, AD_PORTOEMBARQUE, AD_INCOTERM FROM TGFCAB WHERE CODTIPOPER = ${IMPORT_ORDER_FIXED.top} AND CODPARC = ${codParc} ORDER BY NUNOTA DESC`,
    );
    const row = table.rows[0];
    if (!row) return null;
    const text = (v: unknown) => (v == null ? "" : String(v).trim());
    return {
      buyerCode: text(row.CODVEND),
      paymentCode: text(row.CODTIPVENDA),
      brokerCode: text(row.AD_CODDESPACHANTE),
      portCode: text(row.AD_PORTOEMBARQUE),
      incoterm: text(row.AD_INCOTERM).toUpperCase(),
    };
  } catch (error) {
    console.error("[inquiry-order] last terms", error);
    return null;
  }
}

/**
 * A consulta pronta para a conferência: cada item com a situação para o
 * pedido, o produto cadastrado e o que foi combinado. Nulo: consulta que o
 * usuário não vê.
 */
export async function inquiryOrderView(
  user: User,
  id: string,
): Promise<InquiryOrderView | null> {
  assertWellmix(user);
  const detail = await getSupplierRequest(user, id);
  if (!detail) return null;
  const anchor = detail.request;
  const rows = await supplierRequestGroup(user, anchor);
  const store = getStore();
  const productIds = [
    ...new Set(rows.map((r) => r.productId).filter((x): x is string => !!x)),
  ];
  const orderIds = [
    ...new Set(rows.map((r) => r.orderId).filter((x): x is string => !!x)),
  ];
  const [products, orders, book, sankhya, customer, sends] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : ([] as Product[]),
    orderIds.length
      ? store.list("orders", { filter: { id: orderIds } })
      : ([] as Order[]),
    requestBookSpecs(user, rows),
    sankhyaState(),
    purchaseOrderCustomer(),
    lastSends(orderIds),
  ]);
  // As entregas já nascidas dos pedidos pai (cada uma é um pedido).
  const children = orderIds.length
    ? await store
        .list("orders", { filter: { parentOrderId: orderIds } })
        .catch(() => [] as Order[])
    : [];
  const childSends = await lastSends(children.map((c) => c.id));
  const childItems = children.length
    ? await store.list("order_items", {
        filter: { orderId: children.map((c) => c.id) },
      })
    : [];
  const productOf = new Map(products.map((p) => [p.id, p]));
  const many = !!anchor.batchId && rows.length > 1;
  const items = rows.map((request, index): InquiryOrderItem => {
    const product = request.productId
      ? (productOf.get(request.productId) ?? null)
      : null;
    const deal = agreedConditions(request);
    return {
      request,
      label: many ? `${request.number}.${index + 1}` : String(request.number),
      state: inquiryItemState(request, product, sankhya.on),
      product,
      specs: requestItemSpecs(request, book.get(request.id) ?? null),
      // Os mesmos do pedido (`createPurchaseOrder`).
      price: request.supplierPrice ?? request.item.price ?? null,
      currency: request.supplierCurrency ?? request.item.currency ?? null,
      moq: deal.moq,
      leadTimeDays: deal.leadTimeDays,
      incoterm: deal.incoterm,
      scheduleKey: scheduleKey(request.schedule),
    };
  });
  // Dados do pedido: o que a consulta já diz, os códigos do último pedido
  // do fornecedor no Sankhya e, por cima, o rascunho.
  const ready = items.filter((i) => i.state === "ready");
  const sample = ready[0] ?? items[0];
  const draft = rows[0]?.orderDraft ?? null;
  const originCurrency = sample?.currency ?? null;
  const demandIds = anchor.bookingLotId
    ? []
    : [...new Set(rows.flatMap((r) => r.demandIds ?? []))];
  const [fx, last, demands, options] = await Promise.all([
    import("./fx").then((m) => m.getFxRates()).catch(() => null),
    sankhya.on && detail.supplier?.sankhyaCode
      ? lastSupplierTerms(detail.supplier.sankhyaCode)
      : null,
    demandIds.length
      ? store.list("requests", { filter: { id: demandIds } }).catch(() => [])
      : [],
    codeOptions(),
  ]);
  const orderRate = fx ? fxRateOf(sankhya.currency, fx.rates) : null;
  const originRateBrl =
    fx && originCurrency ? fxRateOf(originCurrency, fx.rates) : null;
  const base = defaultTerms({
    today: new Date().toISOString().slice(0, 10),
    roundDates: (sample?.request.schedule?.items ?? []).map(
      (i) => i.expectedAt,
    ),
    leadTimeDays: sample?.leadTimeDays ?? null,
    originCurrency,
    orderCurrency: sankhya.currency,
    fxRate: orderRate,
    originRate: orderRate && originRateBrl ? originRateBrl / orderRate : null,
    incoterm: sample?.incoterm ?? null,
    replenishment:
      demands.length > 0 && demands.every((d) => d.origin === "replenishment"),
    customerOrder:
      demands.length > 0 && demands.some((d) => d.origin !== "replenishment"),
    buyerCode: user.sellerCode ?? sankhya.buyerCode,
    paymentCode: sankhya.paymentCode,
    last,
  });
  return {
    terms: mergeTerms(base, draft?.terms),
    draft,
    termsFromLast: !!last,
    options,
    anchor,
    supplier: detail.supplier,
    customer,
    items,
    summary: inquiryOrderSummary(items.map((i) => i.state)),
    sankhya,
    orders: orders
      .sort((a, b) => a.number - b.number)
      .flatMap((order): InquiryOrderRecord[] => [
        {
          order,
          parent: null,
          items: rows.filter((r) => r.orderId === order.id).length,
          lastSend: sends.get(order.id) ?? null,
        },
        ...children
          .filter((c) => c.parentOrderId === order.id)
          .sort((a, b) => (a.roundIndex ?? 0) - (b.roundIndex ?? 0))
          .map((child) => ({
            order: child,
            parent: order,
            items: childItems.filter((i) => i.orderId === child.id).length,
            lastSend: childSends.get(child.id) ?? null,
          })),
      ]),
  };
}

export type InquirySendResult =
  /** Incluído no Sankhya (ou já estava): o NUNOTA do pedido pai. */
  | { status: "done"; nunota: string }
  /** Execução desligada ou sem credencial: o pedido fica só no portal. */
  | { status: "off" }
  | { status: "error"; detail: string };

const errorText = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 600);

/** CODMOEDA de uma moeda: o das Configurações ou o da tabela do Sankhya. */
async function currencyCodes(
  currencies: string[],
  erp: { currency: string; codMoeda: number | null },
): Promise<
  { ok: true; codes: Map<string, number> } | { ok: false; reason: string }
> {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const table = await executeQuery(
    "SELECT CODMOEDA, NOMEMOEDA FROM TSIMOE ORDER BY CODMOEDA",
  );
  const rows = table.rows.map((r) => ({
    code: Number(r.CODMOEDA),
    name: String(r.NOMEMOEDA ?? ""),
  }));
  const codes = new Map<string, number>();
  for (const currency of new Set(currencies)) {
    const code =
      erp.codMoeda != null &&
      currency.toUpperCase() === erp.currency.toUpperCase()
        ? erp.codMoeda
        : currencyCodeOf(currency, rows);
    if (code === null)
      return {
        ok: false,
        reason: `moeda ${currency} sem código único no Sankhya (TSIMOE)`,
      };
    codes.set(currency, code);
  }
  return { ok: true, codes };
}

/** O AD_TRACKID que o Sankhya gerou para a nota (o código do pedido). */
async function trackOf(nunota: string): Promise<string | null> {
  if (!/^\d+$/.test(nunota)) return null;
  try {
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const table = await executeQuery(
      `SELECT AD_TRACKID FROM TGFCAB WHERE NUNOTA = ${nunota}`,
    );
    const track = String(table.rows[0]?.AD_TRACKID ?? "").trim();
    return track || null;
  } catch (error) {
    console.error("[inquiry-order] track", error);
    return null;
  }
}

/**
 * Inclui o pedido de importação no Sankhya (dono e técnico, 01/12/2026;
 * docs/INQUIRY_ORDER.md, seção 7): o pedido pai e, com programação de
 * compra, um pedido filho por entrega (`AD_NUNOTAPAI`), todos na
 * confirmação. Cada documento vai uma vez só: o NUNOTA gravado (no pedido ou
 * na entrega) não vai de novo, e o "Enviar de novo" completa o que faltou.
 * Nunca lança: o que deu errado fica no pedido ("falhou"), no registro de
 * Processos e na página.
 */
async function sendNote(
  actor: User | null,
  order: Order,
  reference: string | null,
): Promise<InquirySendResult> {
  const store = getStore();
  const pendingRounds = (order.purchaseRounds ?? []).filter(
    (r) => !r.sankhyaCode,
  );
  if (order.sankhyaCode && !pendingRounds.length)
    return { status: "done", nunota: order.sankhyaCode };
  const { getSankhyaErpSettings, getSankhyaConfigStatus } =
    await import("@/lib/integrations/sankhya-settings");
  const [erp, credentials] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
  ]);
  const log = (
    status: ProcessEvent["status"],
    detail: string,
    nunota: string | null = null,
  ) =>
    store
      .create("process_events", {
        event: INQUIRY_ORDER_EVENT,
        requestId: order.requestId ?? null,
        orderId: order.id,
        stockAction: "none",
        sankhyaAction: "create_note",
        top: IMPORT_ORDER_FIXED.top,
        status,
        detail: detail.slice(0, 3000),
        nunotaBefore: null,
        nunotaAfter: nunota,
        createdByUserId: actor?.id ?? null,
      })
      .catch((error) => console.error("[inquiry-order] log", error));
  if (!credentials.config || !erp.ordersEnabled) {
    await log(
      "simulated",
      !credentials.config
        ? "Sankhya sem credencial: pedido só no portal"
        : "Execução no Sankhya desligada: pedido só no portal",
    );
    return { status: "off" };
  }
  const fail = async (detail: string): Promise<InquirySendResult> => {
    await store.update("orders", order.id, { erpSyncStatus: "failed" });
    await log("error", detail, order.sankhyaCode ?? null);
    return { status: "error", detail };
  };
  const terms = order.importTerms ?? null;
  if (!terms) return fail("faltam os dados do pedido de importação");
  const missing = missingTerms(terms);
  if (missing.length)
    return fail(`dados do pedido incompletos: ${missing.join(", ")}`);
  try {
    const supplier = order.supplierId
      ? await store.get("parties", order.supplierId)
      : null;
    if (!supplier?.sankhyaCode)
      return fail(
        `fornecedor ${supplier?.name ?? "—"} sem código do Sankhya (CODPARC)`,
      );
    const orderItems = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    const productIds = orderItems
      .map((i) => i.productId)
      .filter((x): x is string => !!x);
    const products = productIds.length
      ? await store.list("products", { filter: { id: productIds } })
      : [];
    const lineOf = new Map<string, { code: string; price: number | null }>();
    for (const item of orderItems) {
      const product = products.find((p) => p.id === item.productId);
      if (!product?.sankhyaCode)
        return fail(`produto ${item.name} sem código do Sankhya (CODPROD)`);
      // Sem o preço na moeda de origem o Sankhya não calcula o valor.
      if (item.unitPrice == null)
        return fail(`produto ${item.name} sem o preço negociado`);
      lineOf.set(product.id, {
        code: product.sankhyaCode,
        price: item.unitPrice,
      });
    }
    const currency = await currencyCodes(
      [terms.currency, terms.originCurrency],
      erp,
    );
    if (!currency.ok) return fail(currency.reason);
    const { createNote } = await import("@/lib/integrations/sankhya-client");
    const today = new Date().toLocaleDateString("pt-BR", {
      timeZone: "America/Sao_Paulo",
    });
    const common = {
      terms,
      supplierCode: supplier.sankhyaCode,
      currencyCode: currency.codes.get(terms.currency)!,
      originCurrencyCode: currency.codes.get(terms.originCurrency)!,
      today,
    };
    const base = [`Portal Wellmix: pedido #${order.number}`, reference]
      .filter(Boolean)
      .join(" · ");
    const note = (terms.note ?? "").trim();

    // 1. O pedido pai: o total dos itens, com as datas da 1ª entrega.
    let parentNunota = order.sankhyaCode ?? null;
    if (!parentNunota) {
      const created = await createNote(
        buildImportNote({
          ...common,
          delivery: terms.deliveries[0],
          items: orderItems.map((i) => ({
            ...lineOf.get(i.productId!)!,
            quantity: i.quantity,
          })),
          parentNunota: null,
          observation: [base, note].filter(Boolean).join(" · "),
        }),
      );
      if (!created.nunota)
        return fail("o Sankhya não devolveu o número da nota (NUNOTA)");
      parentNunota = created.nunota;
      // O TRACK_ID é o código do pedido no Sankhya: o Sankhya gera, o
      // portal lê e guarda, e é por ele que a carga reconhece o pedido.
      const track = await trackOf(parentNunota);
      await store.update("orders", order.id, {
        sankhyaCode: parentNunota,
        ...(track ? { sankhyaTrackId: track } : {}),
        erpNumber:
          erp.erpNumberField === "NUNOTA"
            ? parentNunota
            : (order.erpNumber ?? parentNunota),
      });
      await audit(
        actor,
        "order.erp_sync",
        "order",
        order.id,
        `Sankhya: pedido de importação ${parentNunota} incluído (TOP ${IMPORT_ORDER_FIXED.top}${track ? `, track ${track}` : ""})`,
      );
      await log(
        "done",
        `Sankhya: pedido pai ${parentNunota} incluído${track ? `, track ${track}` : ""}`,
        parentNunota,
      );
    }

    // 2. Um pedido filho por entrega da programação, todos agora.
    const rounds = (order.purchaseRounds ?? []).map((r) => ({ ...r }));
    for (const round of rounds) {
      if (round.sankhyaCode) continue;
      const delivery =
        terms.deliveries[round.index - 1] ?? terms.deliveries.at(-1)!;
      let created: { nunota: string | null };
      try {
        created = await createNote(
          buildImportNote({
            ...common,
            delivery,
            items: round.items
              .filter((it) => it.quantity > 0 && lineOf.has(it.productId))
              .map((it) => ({
                ...lineOf.get(it.productId)!,
                quantity: it.quantity,
              })),
            parentNunota,
            observation: [
              base,
              `programação ${round.index} de ${rounds.length}`,
              note,
            ]
              .filter(Boolean)
              .join(" · "),
          }),
        );
      } catch (error) {
        return fail(
          `programação ${round.index} de ${rounds.length}: ${errorText(error)}`,
        );
      }
      if (!created.nunota)
        return fail(
          `programação ${round.index}: o Sankhya não devolveu o NUNOTA`,
        );
      round.sankhyaCode = created.nunota;
      round.sankhyaTrackId = await trackOf(created.nunota);
      await store.update("orders", order.id, { purchaseRounds: rounds });
      // O pedido da entrega já nasceu no portal: o documento é dele.
      if (round.orderId)
        await store.update("orders", round.orderId, {
          sankhyaCode: round.sankhyaCode,
          ...(round.sankhyaTrackId
            ? { sankhyaTrackId: round.sankhyaTrackId }
            : {}),
          erpNumber: round.sankhyaCode,
          erpSyncStatus: "synced",
        });
      await log(
        "done",
        `Sankhya: programação ${round.index} incluída como ${created.nunota}, filho de ${parentNunota}`,
        created.nunota,
      );
    }
    await store.update("orders", order.id, { erpSyncStatus: "synced" });
    return { status: "done", nunota: parentNunota };
  } catch (error) {
    return fail(errorText(error));
  }
}

/** O envio pelo botão da página: só a Wellmix que gera pedido de compra. */
export async function sendOrderToSankhya(
  user: User,
  orderId: string,
  reference: string | null = null,
): Promise<InquirySendResult> {
  assertWellmix(user);
  assertScreen(user, "orders");
  assertCan(user, "purchaseOrder.generate");
  const store = getStore();
  let order = await store.get("orders", orderId);
  // O pedido de uma entrega vai junto com o pai (é o pai que tem os dados).
  if (order?.parentOrderId)
    order = await store.get("orders", order.parentOrderId);
  if (!order || order.flow !== "supplier_request")
    throw new PurchaseOrderError("not_found");
  return sendNote(user, order, reference);
}

/**
 * O pedido de uma entrega acabou de nascer no portal
 * (docs/PURCHASE_SCHEDULE.md): o documento dela já foi incluído no Sankhya
 * na confirmação do pedido pai; aqui o NUNOTA e o track passam para o pedido
 * filho. Nunca lança (o nascimento do pedido não depende disso).
 */
export async function sendRoundOrderToSankhya(
  _actor: User | null,
  child: Order,
): Promise<void> {
  try {
    if (!child.parentOrderId || child.sankhyaCode) return;
    const store = getStore();
    const parent = await store.get("orders", child.parentOrderId);
    const round = parent?.purchaseRounds?.find(
      (r) => r.index === child.roundIndex,
    );
    if (!round?.sankhyaCode) return;
    await store.update("orders", child.id, {
      sankhyaCode: round.sankhyaCode,
      ...(round.sankhyaTrackId ? { sankhyaTrackId: round.sankhyaTrackId } : {}),
      erpNumber: round.sankhyaCode,
      erpSyncStatus: "synced",
    });
  } catch (error) {
    console.error("[inquiry-order] round", error);
  }
}

/** Evento do pedido de amostras no registro de Processos. */
export const SAMPLE_ORDER_EVENT = "order:sankhya_sample";

/**
 * Pedido de amostras no Sankhya (dono e técnico, 02/12/2026;
 * docs/INQUIRY_ORDER.md, seção 11): um pedido à parte na TOP 1003, tipo de
 * importação A, filho do mesmo pedido pai (`AD_NUNOTAPAI`), com as peças de
 * amostra de cada produto e o preço negociado. Vai quando o fornecedor
 * aceita o pedido de amostras, uma vez só. Nunca lança.
 */
export async function sendSampleOrderToSankhya(
  actor: User | null,
  orderId: string,
  lines: ReadonlyArray<{ productId: string | null; quantity: number }>,
): Promise<void> {
  const store = getStore();
  try {
    const order = await store.get("orders", orderId);
    if (!order || order.flow !== "supplier_request") return;
    // O pai: o pedido que nasceu na tela (o da entrega aponta para ele).
    const parent = order.parentOrderId
      ? await store.get("orders", order.parentOrderId)
      : order;
    const terms = parent?.importTerms ?? null;
    // Só os pedidos que foram ao Sankhya pela tela de criação do pedido.
    if (!parent?.sankhyaCode || !terms) return;
    const sent = await store.list("process_events", {
      filter: { orderId: order.id, event: SAMPLE_ORDER_EVENT, status: "done" },
      limit: 1,
    });
    if (sent.length) return;
    const log = (
      status: ProcessEvent["status"],
      detail: string,
      nunota: string | null = null,
    ) =>
      store
        .create("process_events", {
          event: SAMPLE_ORDER_EVENT,
          requestId: order.requestId ?? null,
          orderId: order.id,
          stockAction: "none",
          sankhyaAction: "create_note",
          top: IMPORT_ORDER_FIXED.sampleTop,
          status,
          detail: detail.slice(0, 3000),
          nunotaBefore: parent.sankhyaCode ?? null,
          nunotaAfter: nunota,
          createdByUserId: actor?.id ?? null,
        })
        .catch((error) => console.error("[inquiry-order] sample log", error));
    const { getSankhyaErpSettings, getSankhyaConfigStatus } =
      await import("@/lib/integrations/sankhya-settings");
    const [erp, credentials] = await Promise.all([
      getSankhyaErpSettings(),
      getSankhyaConfigStatus(),
    ]);
    if (!credentials.config || !erp.ordersEnabled) {
      await log(
        "simulated",
        "Execução no Sankhya desligada: amostras só no portal",
      );
      return;
    }
    try {
      const supplier = order.supplierId
        ? await store.get("parties", order.supplierId)
        : null;
      if (!supplier?.sankhyaCode) {
        await log("error", "fornecedor sem código do Sankhya (CODPARC)");
        return;
      }
      const items = await store.list("order_items", {
        filter: { orderId: order.id },
      });
      const productIds = lines
        .map((l) => l.productId)
        .filter((x): x is string => !!x);
      const products = productIds.length
        ? await store.list("products", { filter: { id: productIds } })
        : [];
      const noteItems = [];
      for (const line of lines) {
        if (!line.productId || line.quantity <= 0) continue;
        const product = products.find((p) => p.id === line.productId);
        if (!product?.sankhyaCode) {
          await log("error", `produto ${product?.name ?? "—"} sem CODPROD`);
          return;
        }
        noteItems.push({
          code: product.sankhyaCode,
          quantity: line.quantity,
          price:
            items.find((i) => i.productId === line.productId)?.unitPrice ??
            null,
        });
      }
      if (!noteItems.length) return;
      const currency = await currencyCodes(
        [terms.currency, terms.originCurrency],
        erp,
      );
      if (!currency.ok) {
        await log("error", currency.reason);
        return;
      }
      const { createNote } = await import("@/lib/integrations/sankhya-client");
      const created = await createNote(
        buildImportNote({
          terms,
          delivery:
            terms.deliveries[(order.roundIndex ?? 1) - 1] ??
            terms.deliveries[0],
          supplierCode: supplier.sankhyaCode,
          currencyCode: currency.codes.get(terms.currency)!,
          originCurrencyCode: currency.codes.get(terms.originCurrency)!,
          today: new Date().toLocaleDateString("pt-BR", {
            timeZone: "America/Sao_Paulo",
          }),
          items: noteItems,
          parentNunota: parent.sankhyaCode,
          observation: `Portal Wellmix: amostras do pedido #${order.number}`,
          sample: true,
        }),
      );
      if (!created.nunota) {
        await log("error", "o Sankhya não devolveu o NUNOTA das amostras");
        return;
      }
      const track = await trackOf(created.nunota);
      await audit(
        actor,
        "order.erp_sample",
        "order",
        order.id,
        `Sankhya: pedido de amostras ${created.nunota} incluído (TOP ${IMPORT_ORDER_FIXED.sampleTop}), filho de ${parent.sankhyaCode}`,
      );
      await log(
        "done",
        `Sankhya: pedido de amostras ${created.nunota} incluído, filho de ${parent.sankhyaCode}${track ? `, track ${track}` : ""}`,
        created.nunota,
      );
    } catch (error) {
      await log("error", errorText(error));
    }
  } catch (error) {
    console.error("[inquiry-order] sample", error);
  }
}

/** Grava o rascunho do pedido na consulta (no primeiro produto dela). */
export async function saveInquiryOrderDraft(
  user: User,
  id: string,
  draft: Omit<InquiryOrderDraft, "savedAt" | "savedByUserId">,
): Promise<void> {
  assertWellmix(user);
  assertScreen(user, "orders");
  assertCan(user, "purchaseOrder.generate");
  const detail = await getSupplierRequest(user, id);
  if (!detail) throw new PurchaseOrderError("not_found");
  const rows = await supplierRequestGroup(user, detail.request);
  const first = rows[0] ?? detail.request;
  await getStore().update("supplier_requests", first.id, {
    orderDraft: {
      ...draft,
      savedAt: new Date().toISOString(),
      savedByUserId: user.id,
    },
  });
}

/**
 * Confirma a conferência: cria o pedido de compra com os itens marcados (as
 * quantidades ajustadas), guarda nele os dados do pedido de importação e
 * inclui tudo no Sankhya (o pai e uma entrega por filho). O que o Sankhya
 * exige (dados do pedido, fornecedor com CODPARC, produtos com CODPROD) é
 * conferido antes, para o pedido não nascer sem ter como ir.
 */
export async function confirmInquiryOrder(
  user: User,
  id: string,
  lines: PurchaseOrderLine[],
  terms: InquiryOrderTerms,
): Promise<{ order: Order; sankhya: InquirySendResult }> {
  assertWellmix(user);
  assertScreen(user, "orders");
  assertCan(user, "purchaseOrder.generate");
  const view = await inquiryOrderView(user, id);
  if (!view) throw new PurchaseOrderError("not_found");
  if (!lines.length)
    throw new PurchaseOrderError("purchase_order_choose_items");
  if (view.summary.undecided)
    throw new PurchaseOrderError("inquiry_order_undecided");
  if (!view.summary.canOrder)
    throw new PurchaseOrderError("inquiry_order_not_ready");
  const stateOf = new Map(view.items.map((i) => [i.request.id, i.state]));
  for (const line of lines) {
    const state = stateOf.get(line.requestId);
    if (!state) throw new PurchaseOrderError("not_found");
    if (state === "ordered")
      throw new PurchaseOrderError("purchase_order_taken");
    if (state !== "ready")
      throw new PurchaseOrderError("inquiry_order_not_ready");
  }
  // A moeda de origem é a do preço negociado, nunca a digitada.
  const merged = mergeTerms(view.terms, terms);
  if (view.sankhya.on) {
    if (!view.supplier?.sankhyaCode)
      throw new PurchaseOrderError("inquiry_order_supplier_code");
    if (missingTerms(merged).length)
      throw new PurchaseOrderError("inquiry_order_terms");
  }
  const store = getStore();
  const order = await createPurchaseOrder(user, lines);
  await store.update("orders", order.id, { importTerms: merged });
  // Os pedidos filhos nascem no portal já na confirmação (dono, 01/12/2026),
  // em espera até a Preparação do pai; o documento de cada um vai agora.
  const { spawnWaitingRounds } = await import("./purchase-rounds");
  await spawnWaitingRounds(user, order.id);
  // O rascunho virou pedido.
  const first = view.items[0]?.request;
  if (first?.orderDraft)
    await store.update("supplier_requests", first.id, { orderDraft: null });
  const sankhya = await sendNote(
    user,
    (await store.get("orders", order.id)) ?? order,
    `consulta nº ${view.anchor.number}`,
  );
  return { order: (await store.get("orders", order.id)) ?? order, sankhya };
}
