import "server-only";

import { childSortKey } from "@/lib/order-kind";
import { assertCan, can } from "@/lib/auth/function-access";
import { assertWellmix, isAdmin, isWellmix } from "@/lib/auth/permissions";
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
  IMPORT_ORDER_COMPANY_LABEL,
  IMPORT_ORDER_FIXED,
  defaultTerms,
  missingTerms,
  portalNoteDocOf,
  portalNoteKey,
  portalNoteKeyPrefix,
  deliveryFromDue,
  deliveryFromEtd,
  sampleNoteDoc,
  termsForContainers,
  type InquiryOrderDraft,
  type InquiryOrderTerms,
  type PortalNoteDoc,
} from "@/lib/inquiry-order-terms";
import { PURCHASING_FUNCTIONS } from "@/lib/db/schema";
import { fxRateOf } from "@/lib/fx-convert";
import { deliveryRulesOf } from "@/lib/delivery-dates";
import { getSettings } from "@/lib/settings";
import { inquiryRegistrant } from "@/lib/registration-lock";
import {
  brokerForProducts,
  buyerCheck,
  exwCharges,
  type ExwCharges,
  parseBrokerTerms,
  portFromAnswer,
  withQuotedPlus,
  type BuyerCheck,
} from "@/lib/inquiry-order-fixed";
import { audit } from "./audit";
import {
  cancelRedirectedOf,
  preOrderRedirects,
  type PreOrderRedirect,
} from "./pre-order-redirect";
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
import { brasiliaDay, formatDate } from "@/lib/dates";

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
  /** Pre-orders 1100 de onde os produtos vieram (seção 19). */
  redirects: PreOrderRedirect[];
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
  /** Condição, porto e despachante fixos (dono, 16/12/2026; seção 17). */
  fixed: InquiryOrderFixed;
  /** Quem abriu a tela pode ser o comprador do pedido (seção 18)? */
  buyer: BuyerCheck & {
    code: string;
    name: string;
    /** Quem cadastrou os produtos (o analista do pedido), para o aviso. */
    registrantId: string | null;
    registrantName: string | null;
  };
  /** Nomes dos códigos, para a tela sugerir (o que o portal já tem). */
  options: Record<"buyers" | "payments" | "brokers" | "ports", CodeOption[]>;
}

export interface CodeOption {
  code: string;
  name: string;
}

/**
 * Campos do pedido que não se escolhem na tela (dono, 16/12/2026;
 * docs/INQUIRY_ORDER.md, seção 17): a condição preferencial do cadastro do
 * fornecedor no Sankhya, o porto que ele respondeu na consulta (sem
 * resposta, o do último pedido) e o despachante pela regra das
 * Configurações. Vão por cima do que vier do formulário ou do rascunho.
 */
export interface InquiryOrderFixed {
  payment: CodeOption | null;
  port: CodeOption | null;
  portSource: "answer" | "last" | null;
  broker: CodeOption;
  brokerMatch: { product: string; term: string } | null;
  /**
   * Comissão e plus charge do pedido EXW, do cadastro do fornecedor no
   * Sankhya (seção 18.5); nulo nos outros incoterms.
   */
  exw: ExwCharges | null;
  /**
   * Importador pelo despachante (seção 18.6): a WELLMIX - SC (empresa do
   * pedido) com o despachante padrão; a trading (AD_TRADECHINA) com o da
   * regra.
   */
  importer: { kind: "company" | "trading"; code: string; name: string };
  /** Dados do fornecedor lidos para a regra (para o pedido e o envio). */
  inputs: {
    answeredPorts: string[];
    lastPortCode: string | null;
    supplierRow: Record<string, unknown> | null;
    incoterm: string;
    quotedPlus: { value: number; currency: string } | null;
  };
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

export async function sankhyaState(): Promise<InquirySankhyaState> {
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
 * Códigos do último pré-pedido do fornecedor no Sankhya (porto e incoterm;
 * o despachante não é mais usado, seção 17). Sem pedido anterior ou com
 * erro: nulo.
 */
async function lastSupplierTerms(codParc: string) {
  if (!/^\d+$/.test(codParc)) return null;
  try {
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const where = `CODTIPOPER = ${IMPORT_ORDER_FIXED.top} AND CODPARC = ${codParc}`;
    const table = await executeQuery(
      `SELECT TOP 1 AD_PORTOEMBARQUE, AD_INCOTERM FROM TGFCAB WHERE ${where} ORDER BY NUNOTA DESC`,
    );
    const row = table.rows[0];
    if (!row) return null;
    const text = (v: unknown) => (v == null ? "" : String(v).trim());
    return {
      brokerCode: "",
      portCode: text(row.AD_PORTOEMBARQUE),
      incoterm: text(row.AD_INCOTERM).toUpperCase(),
    };
  } catch (error) {
    console.error("[inquiry-order] last terms", error);
    return null;
  }
}

/**
 * A condição de pagamento preferencial do cadastro do fornecedor no Sankhya
 * (técnico do Sankhya, 16/12/2026: `COD_COND_PAGTO_PREFERENCIAL` e
 * `COND_PAGTO_PREFERENCIAL` na view de fornecedores, com o código da
 * `VW_AD_CONDPAGTO_IMPORT_WELL`). Vazia no cadastro ou com erro: nulo.
 */
async function supplierRecord(codParc: string): Promise<{
  payment: CodeOption | null;
  row: Record<string, unknown> | null;
}> {
  const none = { payment: null, row: null };
  if (!/^\d+$/.test(codParc)) return none;
  try {
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const { SUPPLIER_VIEW } = await import("@/lib/integrations/sankhya-views");
    // A linha inteira: a condição preferencial e, desde 16/12/2026, a
    // condição de compra (INCOTERM_PADRAO), a comissão e o plus charge.
    const table = await executeQuery(
      `SELECT TOP 1 V.* FROM ${SUPPLIER_VIEW} V WHERE V.COD_FORNECEDOR = ${codParc}`,
    );
    const row = (table.rows[0] as Record<string, unknown> | undefined) ?? null;
    const code = String(row?.COD_COND_PAGTO_PREFERENCIAL ?? "").trim();
    return {
      payment:
        !code || code === "0"
          ? null
          : { code, name: String(row?.COND_PAGTO_PREFERENCIAL ?? "").trim() },
      row,
    };
  } catch (error) {
    console.error("[inquiry-order] supplier record", error);
    return none;
  }
}

/** O que o fornecedor respondeu nas cotações dos itens: portos e plus charge. */
async function quotedAnswers(requests: readonly SupplierRequest[]): Promise<{
  ports: string[];
  plus: { value: number; currency: string } | null;
}> {
  const ids = [
    ...new Set(requests.map((r) => r.quoteResponseId).filter(Boolean)),
  ] as string[];
  if (!ids.length) return { ports: [], plus: null };
  const responses = await getStore()
    .list("purchase_quote_responses", { filter: { id: ids } })
    .catch(() => []);
  // O pedido sai de uma resposta só; com mais de uma, vale o cadastro.
  const [only] = responses;
  return {
    ports: responses.map((r) => r.port?.trim() ?? "").filter(Boolean),
    plus:
      responses.length === 1 &&
      only.incoterm === "EXW" &&
      only.currency &&
      typeof only.incotermValue === "number"
        ? { value: only.incotermValue, currency: only.currency }
        : null,
  };
}

/**
 * Condição, porto e despachante do pedido (seção 17). O despachante olha os
 * nomes dos produtos dos itens que vão no pedido (`items`).
 */
async function fixedTerms(input: {
  items: readonly InquiryOrderItem[];
  options: InquiryOrderView["options"];
  payment: CodeOption | null;
  answeredPorts: string[];
  lastPortCode: string | null;
  /** A linha do fornecedor na view (comissão e plus charge). */
  supplierRow: Record<string, unknown> | null;
  /** Incoterm do pedido (o da Pre-order). */
  incoterm: string;
  /** Plus charge por container respondido na Pre-order de compra. */
  quotedPlus?: { value: number; currency: string } | null;
}): Promise<InquiryOrderFixed> {
  const settings = await getSettings();
  const rule = {
    terms: parseBrokerTerms(settings.inquiryBrokerTerms),
    matchCode: String(settings.inquiryBrokerMatchCode),
    defaultCode: String(settings.inquiryBrokerDefaultCode),
  };
  const names = input.items.flatMap((i) => [
    i.product?.name,
    i.request.item.productName,
    i.request.item.description,
  ]);
  const broker = brokerForProducts(names, rule);
  const tradeCode = String(settings.inquiryTradeChinaCode ?? "").trim();
  const trading = broker.code === rule.matchCode && !!tradeCode;
  const tradingParty = trading
    ? (
        await getStore()
          .list("parties", { filter: { sankhyaCode: tradeCode } })
          .catch(() => [])
      )[0]
    : null;
  const named = (list: CodeOption[], code: string): CodeOption =>
    list.find((o) => o.code === code) ?? { code, name: "" };
  let port: CodeOption | null = null;
  let portSource: InquiryOrderFixed["portSource"] = null;
  for (const answer of input.answeredPorts) {
    port = portFromAnswer(answer, input.options.ports);
    if (port) break;
  }
  if (port) portSource = "answer";
  else if (input.lastPortCode) {
    port = named(input.options.ports, input.lastPortCode);
    portSource = "last";
  }
  return {
    payment: input.payment
      ? {
          code: input.payment.code,
          name:
            input.payment.name ||
            named(input.options.payments, input.payment.code).name,
        }
      : null,
    port,
    portSource,
    broker: named(input.options.brokers, broker.code),
    brokerMatch: broker.matched,
    exw: withQuotedPlus(
      exwCharges(input.supplierRow, input.incoterm),
      input.quotedPlus,
    ),
    importer: trading
      ? { kind: "trading", code: tradeCode, name: tradingParty?.name ?? "" }
      : // O nome curto da empresa, não a razão social (seção 18.10).
        { kind: "company", code: "", name: IMPORT_ORDER_COMPANY_LABEL },
    inputs: {
      answeredPorts: input.answeredPorts,
      lastPortCode: input.lastPortCode,
      supplierRow: input.supplierRow,
      incoterm: input.incoterm,
      quotedPlus: input.quotedPlus ?? null,
    },
  };
}

/** Os campos fixos por cima dos dados digitados ou do rascunho. */
const withFixed = (
  terms: InquiryOrderTerms,
  fixed: InquiryOrderFixed,
): InquiryOrderTerms => ({
  ...terms,
  paymentCode: fixed.payment?.code ?? "",
  portCode: fixed.port?.code ?? "",
  brokerCode: fixed.broker.code,
  // Só o EXW leva comissão e plus charge (seção 18.5); sem o valor no
  // cadastro, não vai e o Sankhya preenche com o do fornecedor.
  commissionPct:
    fixed.exw?.commissionPct != null ? String(fixed.exw.commissionPct) : "",
  commissionValue: "",
  plusCharge: fixed.exw?.plusCharge != null ? String(fixed.exw.plusCharge) : "",
  plusChargeCurrency:
    fixed.exw?.plusChargeCurrency != null
      ? String(fixed.exw.plusChargeCurrency)
      : "",
  ...(fixed.exw?.perContainer && fixed.exw.plusCharge != null
    ? { plusChargePerContainer: String(fixed.exw.plusCharge) }
    : {}),
  tradeChinaCode: fixed.importer.kind === "trading" ? fixed.importer.code : "",
});

/**
 * As datas das entregas do pedido: as do primeiro item (todos têm as mesmas);
 * nas Pre-orders que nasceram da Pre-order de compra, as de todos, juntas.
 */
const orderRoundDates = (requests: readonly SupplierRequest[]): string[] => {
  const merged = requests.every((r) => !!r.quoteResponseId);
  const dates = (merged ? requests : requests.slice(0, 1)).flatMap((r) =>
    (r.schedule?.items ?? [])
      .filter((i) => !merged || i.quantity > 0)
      .map((i) => i.expectedAt),
  );
  return merged ? [...new Set(dates)].sort() : dates;
};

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
  const redirects = await preOrderRedirects(orders);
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
      // Da Pre-order de compra, as datas diferentes vão no mesmo pedido
      // (dono, 23/12/2026).
      scheduleKey: request.quoteResponseId
        ? "merged"
        : scheduleKey(request.schedule),
    };
  });
  // Dados do pedido: o que a consulta já diz, os códigos do último pedido
  // do fornecedor no Sankhya e, por cima, o rascunho.
  const ready = items.filter((i) => i.state === "ready");
  const sample = ready[0] ?? items[0];
  const draft = rows[0]?.orderDraft ?? null;
  const originCurrency = sample?.currency ?? null;
  const demandIds = [...new Set(rows.flatMap((r) => r.demandIds ?? []))];
  const codParc = sankhya.on ? (detail.supplier?.sankhyaCode ?? null) : null;
  const [fx, last, demands, options, record, answers] = await Promise.all([
    import("./fx").then((m) => m.getFxRates()).catch(() => null),
    codParc ? lastSupplierTerms(codParc) : null,
    demandIds.length
      ? store.list("requests", { filter: { id: demandIds } }).catch(() => [])
      : [],
    codeOptions(),
    codParc ? supplierRecord(codParc) : null,
    quotedAnswers(rows),
  ]);
  // Moeda do pedido = a negociada com o fornecedor, com a taxa do dia em R$
  // (dono, 16/12/2026; seção 18): a de origem é a mesma, com taxa 1.
  const orderCurrency = originCurrency ?? sankhya.currency;
  const orderRate = fx ? fxRateOf(orderCurrency, fx.rates) : null;
  // Tipo de importação: Trading encomenda só com encomenda de Vendas TS;
  // o resto, Normal. Reposição: só a que nasceu de uma Reposição.
  const fromTs = demands.some(
    (d) => d.origin !== "replenishment" && d.orderTerms?.operationType === "ts",
  );
  // Quem cadastrou os produtos da Pre-order é a analista do pedido (a trava
  // do cadastro; nas antigas, quem cadastrou o primeiro; seções 18.4 e 18.6).
  const registrant = inquiryRegistrant(rows);
  const registrantUser = registrant
    ? await store.get("users", registrant).catch(() => null)
    : null;
  const base = defaultTerms({
    // O Prazo de entrega sem programação conta do dia da Pre-order (dono,
    // 22/12/2026; docs/PRODUCTION.md).
    preOrderAt: brasiliaDay(rows.map((r) => r.createdAt).sort()[0]),
    rules: deliveryRulesOf(await getSettings()),
    roundDates: orderRoundDates(
      (ready.length ? ready : items.slice(0, 1)).map((i) => i.request),
    ),
    originCurrency: orderCurrency,
    orderCurrency,
    fxRate: orderRate,
    originRate: 1,
    incoterm: sample?.incoterm ?? null,
    replenishment:
      demands.length > 0 && demands.every((d) => d.origin === "replenishment"),
    customerOrder: fromTs,
    // Analista do pedido: quem cadastrou os produtos, também quando o
    // administrador cria (seção 18.6); sem ninguém, quem abriu a tela. Sem
    // código de vendedor na ficha, em branco: o pedido vai sem CODVEND
    // (seção 18.7).
    buyerCode:
      (registrantUser ? registrantUser.sellerCode : user.sellerCode)?.trim() ||
      null,
    // Condição, porto e despachante: fixos, por cima (seção 17).
    paymentCode: null,
    last,
  });
  const fixed = await fixedTerms({
    items: ready.length ? ready : items,
    options,
    payment: record?.payment ?? null,
    answeredPorts: answers.ports,
    quotedPlus: answers.plus,
    supplierRow: record?.row ?? null,
    incoterm: base.incoterm,
    lastPortCode: last?.portCode || null,
  });
  // Nada dos dados do pedido se digita (dono, 16/12/2026; seção 18): o
  // rascunho guarda só os itens marcados e as quantidades.
  const terms = withFixed(base, fixed);
  return {
    terms,
    draft,
    termsFromLast: !!last,
    fixed,
    buyer: {
      ...buyerCheck({
        hasBuyerFunction: (user.functions ?? []).some((f) =>
          PURCHASING_FUNCTIONS.includes(f),
        ),
        registrantId: registrant,
        userId: user.id,
        isAdmin: isAdmin(user),
      }),
      code: terms.buyerCode,
      name: options.buyers.find((o) => o.code === terms.buyerCode)?.name ?? "",
      registrantId: registrant,
      registrantName: registrantUser?.name ?? null,
    },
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
          redirects: redirects.get(order.id) ?? [],
        },
        ...children
          .filter((c) => c.parentOrderId === order.id)
          // O pedido de amostras (dono, 17/12/2026) depois das entregas.
          .sort((a, b) => childSortKey(a) - childSortKey(b))
          .map((child) => ({
            order: child,
            parent: order,
            items: childItems.filter((i) => i.orderId === child.id).length,
            lastSend: childSends.get(child.id) ?? null,
            redirects: [],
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

/** O motivo com o texto do Sankhya (o `message` do erro é só o código). */
const errorText = (error: unknown) => {
  const e = error as { code?: string; detail?: string; message?: string };
  return (
    e?.code && e.detail
      ? `${e.code}: ${e.detail}`
      : error instanceof Error
        ? error.message
        : String(error)
  ).slice(0, 600);
};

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

/**
 * O AD_TRACKID (o código do pedido no Sankhya) de várias notas, numa consulta.
 * Lança se a consulta falha: quem chama decide o que fazer e registra.
 */
async function readTracks(nunotas: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(nunotas.filter((n) => /^\d+$/.test(n)))];
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  for (let i = 0; i < ids.length; i += 200) {
    const table = await executeQuery(
      `SELECT NUNOTA, AD_TRACKID FROM TGFCAB WHERE NUNOTA IN (${ids.slice(i, i + 200).join(", ")})`,
    );
    for (const row of table.rows) {
      const track = String(row.AD_TRACKID ?? "").trim();
      if (track) out.set(String(row.NUNOTA), track);
    }
  }
  return out;
}

/**
 * O track de uma nota recém-incluída. Não lança (a nota já está no Sankhya e
 * o envio segue), mas devolve o motivo: ele vai para o registro do envio, e o
 * track que ficou sem ler é lido de novo depois (`refreshPortalTracks`).
 */
async function trackOf(
  nunota: string,
): Promise<{ track: string | null; error: string | null }> {
  try {
    const track = (await readTracks([nunota])).get(nunota) ?? null;
    return {
      track,
      error: track ? null : "o Sankhya ainda não mostra o track",
    };
  } catch (error) {
    console.error("[inquiry-order] track", nunota, error);
    return { track: null, error: errorText(error) };
  }
}

const trackNote = (t: { track: string | null; error: string | null }) =>
  t.track
    ? `, track ${t.track}`
    : `; track ainda não lido (${t.error ?? "sem motivo"}): o portal lê de novo`;

/**
 * Relê no Sankhya o track dos pedidos do portal que ficaram sem ele (a
 * leitura depois da inclusão falhou). A carga diária reconhece o pedido do
 * portal pelo track e pelo NUNOTA; com o track gravado, o pedido também
 * mostra o código certo (docs/INQUIRY_ORDER.md, seção 13). Olha o documento
 * do pedido e o de cada entrega da programação. Lança se o Sankhya não
 * responde: quem chama registra e tenta na rodada seguinte.
 */
export async function refreshPortalTracks(
  orderIds?: string[],
): Promise<{ read: number; missing: number }> {
  const store = getStore();
  const orders = (
    await store.list("orders", {
      filter: orderIds?.length
        ? { id: orderIds }
        : { flow: "supplier_request" },
    })
  ).filter((o) => !o.id.startsWith("snk-"));
  const numeric = (v: string | null | undefined): v is string =>
    !!v && /^\d+$/.test(v);
  const wanted = new Set<string>();
  for (const order of orders) {
    if (numeric(order.sankhyaCode) && !order.sankhyaTrackId)
      wanted.add(order.sankhyaCode);
    for (const round of order.purchaseRounds ?? [])
      if (numeric(round.sankhyaCode) && !round.sankhyaTrackId)
        wanted.add(round.sankhyaCode);
  }
  if (!wanted.size) return { read: 0, missing: 0 };
  const tracks = await readTracks([...wanted]);
  for (const order of orders) {
    const own =
      numeric(order.sankhyaCode) && !order.sankhyaTrackId
        ? tracks.get(order.sankhyaCode)
        : undefined;
    let changed = false;
    const rounds = (order.purchaseRounds ?? []).map((round) => {
      const track =
        numeric(round.sankhyaCode) && !round.sankhyaTrackId
          ? tracks.get(round.sankhyaCode)
          : undefined;
      if (!track) return round;
      changed = true;
      return { ...round, sankhyaTrackId: track };
    });
    if (own || changed)
      await store.update("orders", order.id, {
        ...(own ? { sankhyaTrackId: own } : {}),
        ...(changed ? { purchaseRounds: rounds } : {}),
      });
    // O pedido da entrega que já nasceu no portal leva o mesmo track.
    for (const round of rounds) {
      if (!round.orderId || !round.sankhyaTrackId) continue;
      const before = order.purchaseRounds?.find((r) => r.index === round.index);
      if (before?.sankhyaTrackId) continue;
      await store.update("orders", round.orderId, {
        sankhyaTrackId: round.sankhyaTrackId,
      });
    }
  }
  return { read: tracks.size, missing: wanted.size - tracks.size };
}

/** Documento do pedido que o Sankhya já tem (achado pela chave do portal). */
interface SentDocument {
  nunota: string;
  track: string | null;
  /** Outras notas com a mesma chave (já duplicadas no Sankhya). */
  others: string[];
}

/**
 * Os documentos deste pedido que o Sankhya já gravou, pela chave do portal na
 * observação (`portalNoteKey`), entre as notas do fornecedor nas TOPs do
 * pedido de importação e do pedido de amostras. É a conferência de antes de
 * incluir: o envio que estourou o tempo pode ter sido gravado sem o portal
 * saber. Lança se a consulta falha (sem conferir, nada é incluído).
 */
async function sentDocuments(
  orderId: string,
  supplierCode: string,
): Promise<Map<PortalNoteDoc, SentDocument>> {
  const prefix = portalNoteKeyPrefix(orderId);
  if (!prefix) throw new Error(`id do pedido fora do padrão: ${orderId}`);
  if (!/^\d+$/.test(supplierCode))
    throw new Error(`CODPARC do fornecedor não é número: ${supplierCode}`);
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const table = await executeQuery(
    `SELECT NUNOTA, AD_TRACKID, OBSERVACAO FROM TGFCAB WHERE CODTIPOPER IN (${IMPORT_ORDER_FIXED.top}, ${IMPORT_ORDER_FIXED.sampleTop}) AND CODPARC = ${supplierCode} AND OBSERVACAO LIKE '%${prefix}%' ORDER BY NUNOTA`,
  );
  const out = new Map<PortalNoteDoc, SentDocument>();
  const read = table.rows.map((row) => ({
    nunota: String(row.NUNOTA ?? "").trim(),
    track: String(row.AD_TRACKID ?? "").trim() || null,
    doc: portalNoteDocOf(orderId, String(row.OBSERVACAO ?? "")),
  }));
  // O Sankhya achou a chave do pedido, mas não deu para ler de qual
  // documento é (observação cortada ou devolvida de outro jeito): sem saber,
  // nada é incluído.
  const unreadable = read.filter((r) => r.doc === null);
  if (unreadable.length)
    throw new Error(
      `o Sankhya tem ${unreadable.length} nota(s) com a chave deste pedido cuja observação o portal não conseguiu ler (NUNOTA ${unreadable.map((r) => r.nunota || "?").join(", ")})`,
    );
  const rows = read
    .filter((r) => /^\d+$/.test(r.nunota))
    .sort((a, b) => Number(a.nunota) - Number(b.nunota));
  for (const row of rows) {
    const first = out.get(row.doc!);
    // A mais antiga é a do pedido; as outras ficam no aviso.
    if (first) first.others.push(row.nunota);
    else
      out.set(row.doc!, { nunota: row.nunota, track: row.track, others: [] });
  }
  return out;
}

/**
 * Começo do motivo do envio que ficou sem resposta: o Sankhya pode ter
 * gravado a nota. É por ele que o reenvio espera (`SEND_COOLDOWN_MS`).
 */
export const SEND_UNCERTAIN = "Sem resposta do Sankhya";
/** Espera antes de enviar de novo depois de um envio sem resposta. */
export const SEND_COOLDOWN_MS = 120_000;
/** Tempo do envio dentro da tela (a página dá 300 s à ação). */
const SEND_BUDGET_MS = 240_000;
/** Folga de um documento: inclusão, conferência e track (25 s cada). */
const SEND_DOCUMENT_MS = 80_000;

/** Sem resposta (tempo, rede, erro do gateway): não se sabe se gravou. */
const uncertain = (error: unknown) => {
  const e = error as { code?: string; status?: number };
  return (
    e?.code === "sankhya_network" ||
    (e?.code === "sankhya_http" && (e.status ?? 0) >= 500)
  );
};

class UncertainSend extends Error {}

const duplicatesNote = (doc: SentDocument) =>
  doc.others.length
    ? `. Atenção: há mais ${doc.others.length} nota(s) com a mesma chave no Sankhya (${doc.others.join(", ")}): conferir e cancelar lá`
    : "";

/**
 * Inclui o pedido de importação no Sankhya (dono e técnico, 01/12/2026;
 * docs/INQUIRY_ORDER.md, seções 7 e 13): o pedido pai e, com programação de
 * compra, um pedido filho por entrega (`AD_NUNOTAPAI`), todos na
 * confirmação. Cada documento vai uma vez só:
 *
 * - o NUNOTA gravado (no pedido ou na entrega) não vai de novo;
 * - antes de incluir, o portal procura no Sankhya as notas que já levam a
 *   chave deste pedido (`sentDocuments`) e fica com elas em vez de incluir
 *   outra (o envio anterior que estourou o tempo, ou a tela cortada no meio);
 * - o envio que fica sem resposta é conferido na hora e, se a nota ainda não
 *   aparece, o reenvio espera `SEND_COOLDOWN_MS`;
 * - o NUNOTA é gravado assim que volta, antes da leitura do track.
 *
 * Nunca lança: o que deu errado fica no pedido ("falhou"), no registro de
 * Processos e na página.
 */
async function sendNote(
  actor: User | null,
  order: Order,
  reference: string | null,
  options: { deadline?: number } = {},
): Promise<InquirySendResult> {
  const store = getStore();
  // A cópia de teste só do portal nunca vai ao Sankhya (dono, 15/12/2026).
  // A parte de uma inspeção parcial também não (dono, 21/12/2026).
  if (order.portalOnly || order.splitOfOrderId) return { status: "off" };
  const deadline = options.deadline ?? Date.now() + SEND_BUDGET_MS;
  // O pedido de amostras filho do pai (dono, 17/12/2026) vai junto, na TOP
  // do pedido (1100) com o tipo de importação A, depois das entregas.
  // Cinco pedidos de amostra, e mais cinco emergenciais (dono, 17/12/2026).
  const { sampleOrdersOf } = await import("./purchase-rounds");
  const sampleChildren = order.samplesApart
    ? await sampleOrdersOf(order.id)
    : [];
  const toSend = (o: Order) =>
    !o.sankhyaCode ||
    (o.purchaseRounds ?? []).some((r) => !r.sankhyaCode) ||
    sampleChildren.some((c) => !c.sankhyaCode);
  const trackless = (o: Order) =>
    (!!o.sankhyaCode && !o.sankhyaTrackId) ||
    (o.purchaseRounds ?? []).some((r) => r.sankhyaCode && !r.sankhyaTrackId);
  if (!toSend(order) && !trackless(order))
    return { status: "done", nunota: order.sankhyaCode! };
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
    if (!toSend(order)) return { status: "done", nunota: order.sankhyaCode! };
    await log(
      "simulated",
      !credentials.config
        ? "Sankhya sem credencial: pedido só no portal"
        : "Execução no Sankhya desligada: pedido só no portal",
    );
    return { status: "off" };
  }
  // Documentos já incluídos cujo track ficou sem ler: lê de novo agora.
  if (trackless(order)) {
    try {
      const result = await refreshPortalTracks([order.id]);
      order = (await store.get("orders", order.id)) ?? order;
      if (result.read)
        await log(
          "done",
          `Sankhya: track lido de novo (${result.read} documento(s))`,
          order.sankhyaCode ?? null,
        );
    } catch (error) {
      await log(
        "error",
        `track ainda não lido: ${errorText(error)}`,
        order.sankhyaCode ?? null,
      );
    }
    if (!toSend(order)) return { status: "done", nunota: order.sankhyaCode! };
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
    const supplierCode = supplier.sankhyaCode;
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
    // O último envio ficou sem resposta há pouco: o Sankhya ainda pode estar
    // gravando aquela nota, e a conferência de agora não a veria.
    const lastUncertain = (
      await store.list("process_events", {
        filter: { orderId: order.id, event: INQUIRY_ORDER_EVENT },
      })
    )
      .filter(
        (e) => e.status === "error" && e.detail?.startsWith(SEND_UNCERTAIN),
      )
      .reduce((latest, e) => Math.max(latest, Date.parse(e.createdAt)), 0);
    const waitMs = lastUncertain + SEND_COOLDOWN_MS - Date.now();
    if (waitMs > 0) {
      const detail = `Aguarde ${Math.ceil(waitMs / 1000)} s para enviar de novo: o último envio ficou sem resposta e o Sankhya ainda pode estar gravando a nota. Nada foi enviado agora.`;
      await log("error", detail, order.sankhyaCode ?? null);
      return { status: "error", detail };
    }
    const currency = await currencyCodes(
      [terms.currency, terms.originCurrency],
      erp,
    );
    if (!currency.ok) return fail(currency.reason);
    // Antes de incluir: o que o Sankhya já tem deste pedido.
    let found: Map<PortalNoteDoc, SentDocument>;
    try {
      found = await sentDocuments(order.id, supplierCode);
    } catch (error) {
      return fail(
        `não deu para conferir no Sankhya se o pedido já foi incluído, então nada foi enviado: ${errorText(error)}`,
      );
    }
    const { createNote } = await import("@/lib/integrations/sankhya-client");
    /** Fica com a nota que já existe; senão inclui e confere a sem resposta. */
    const send = async (
      doc: PortalNoteDoc,
      build: () => ReturnType<typeof buildImportNote>,
    ): Promise<SentDocument & { adopted: boolean }> => {
      const known = found.get(doc);
      if (known) return { ...known, adopted: true };
      let reason = "o Sankhya não devolveu o número da nota (NUNOTA)";
      try {
        const created = await createNote(build());
        if (created.nunota)
          return {
            nunota: created.nunota,
            track: null,
            others: [],
            adopted: false,
          };
      } catch (error) {
        if (!uncertain(error)) throw error;
        reason = errorText(error);
      }
      // Sem resposta, ou sem o NUNOTA: a nota pode ter sido gravada.
      const again = await sentDocuments(order.id, supplierCode)
        .then((m) => m.get(doc))
        .catch(() => undefined);
      if (again) return { ...again, adopted: true };
      throw new UncertainSend(reason);
    };
    const dateRules = deliveryRulesOf(await getSettings());
    const outOfTime = () => Date.now() + SEND_DOCUMENT_MS > deadline;
    const today = formatDate(new Date());
    const common = {
      terms,
      supplierCode,
      currencyCode: currency.codes.get(terms.currency)!,
      originCurrencyCode: currency.codes.get(terms.originCurrency)!,
      today,
    };
    const note = (terms.note ?? "").trim();
    const observation = (doc: PortalNoteDoc, ...extra: string[]) =>
      [
        `Portal Wellmix: pedido #${order.number} (${portalNoteKey(order.id, doc)})`,
        reference,
        ...extra,
        note,
      ]
        .filter(Boolean)
        .join(" · ");
    const adoptedNote =
      "já estava no Sankhya (envio anterior sem resposta): nada foi incluído de novo";

    // 1. O pedido pai: o total dos itens, com as datas da 1ª entrega.
    let parentNunota = order.sankhyaCode ?? null;
    if (!parentNunota) {
      let sent: Awaited<ReturnType<typeof send>>;
      try {
        sent = await send("parent", () =>
          buildImportNote({
            ...common,
            delivery: terms.deliveries[0],
            items: orderItems.map((i) => ({
              ...lineOf.get(i.productId!)!,
              quantity: i.quantity,
            })),
            parentNunota: null,
            observation: observation("parent"),
          }),
        );
      } catch (error) {
        if (!(error instanceof UncertainSend)) throw error;
        return fail(
          `${SEND_UNCERTAIN} na inclusão do pedido pai (${error.message}). O Sankhya pode ter gravado a nota: aguarde ${SEND_COOLDOWN_MS / 60_000} minutos e use "Enviar ao Sankhya de novo"; o portal confere antes de incluir.`,
        );
      }
      parentNunota = sent.nunota;
      // O NUNOTA fica gravado já: se a tela for cortada daqui em diante, o
      // pedido não vai de novo.
      await store.update("orders", order.id, {
        sankhyaCode: parentNunota,
        erpNumber:
          erp.erpNumberField === "NUNOTA"
            ? parentNunota
            : (order.erpNumber ?? parentNunota),
      });
      // O TRACK_ID é o código do pedido no Sankhya: o Sankhya gera, o
      // portal lê e guarda, e a carga reconhece o pedido por ele (e pelo
      // NUNOTA, enquanto o track não é lido).
      const track = sent.track
        ? { track: sent.track, error: null }
        : await trackOf(parentNunota);
      if (track.track)
        await store.update("orders", order.id, {
          sankhyaTrackId: track.track,
        });
      await audit(
        actor,
        "order.erp_sync",
        "order",
        order.id,
        `Sankhya: pedido de importação ${parentNunota} ${sent.adopted ? "reconhecido pela chave do portal" : "incluído"} (TOP ${IMPORT_ORDER_FIXED.top}${track.track ? `, track ${track.track}` : ""})`,
      );
      await log(
        "done",
        `Sankhya: pedido pai ${parentNunota} ${sent.adopted ? adoptedNote : "incluído"}${trackNote(track)}${duplicatesNote(sent)}`,
        parentNunota,
      );
    }

    // 2. Um pedido filho por entrega da programação, todos agora.
    const rounds = (
      (await store.get("orders", order.id))?.purchaseRounds ??
      order.purchaseRounds ??
      []
    ).map((r) => ({ ...r }));
    for (const round of rounds) {
      if (round.sankhyaCode) continue;
      const label = `programação ${round.index} de ${rounds.length}`;
      // A tela tem tempo contado: o que não coube fica para o "Enviar de
      // novo", em vez de a ação ser cortada no meio de uma inclusão.
      if (outOfTime())
        return fail(
          `o tempo da tela acabou antes da ${label}: ${rounds.filter((r) => r.sankhyaCode).length} de ${rounds.length} entregas no Sankhya. Use "Enviar ao Sankhya de novo" para completar.`,
        );
      const delivery =
        terms.deliveries[round.index - 1] ?? terms.deliveries.at(-1)!;
      let sent: Awaited<ReturnType<typeof send>>;
      try {
        sent = await send(round.index, () =>
          buildImportNote({
            ...common,
            terms: termsForContainers(terms, delivery.containers),
            delivery,
            items: round.items
              .filter((it) => it.quantity > 0 && lineOf.has(it.productId))
              .map((it) => ({
                ...lineOf.get(it.productId)!,
                quantity: it.quantity,
              })),
            parentNunota,
            observation: observation(round.index, label),
          }),
        );
      } catch (error) {
        if (error instanceof UncertainSend)
          return fail(
            `${SEND_UNCERTAIN} na inclusão da ${label} (${error.message}). O Sankhya pode ter gravado a nota: aguarde ${SEND_COOLDOWN_MS / 60_000} minutos e use "Enviar ao Sankhya de novo"; o portal confere antes de incluir.`,
          );
        return fail(`${label}: ${errorText(error)}`);
      }
      round.sankhyaCode = sent.nunota;
      await store.update("orders", order.id, { purchaseRounds: rounds });
      const track = sent.track
        ? { track: sent.track, error: null }
        : await trackOf(sent.nunota);
      if (track.track) {
        round.sankhyaTrackId = track.track;
        await store.update("orders", order.id, { purchaseRounds: rounds });
      }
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
        `Sankhya: ${label} ${sent.adopted ? adoptedNote : "incluída"} como ${sent.nunota}, filho de ${parentNunota}${trackNote(track)}${duplicatesNote(sent)}`,
        sent.nunota,
      );
    }

    // 3. O pedido de amostras filho do pai (dono, 17/12/2026): a TOP do
    // pedido (técnico do Sankhya, 17/12/2026: não mais a 1003),
    // tipo de importação A, as peças de amostra e o preço negociado.
    for (const sampleChild of sampleChildren) {
      if (sampleChild.sankhyaCode) continue;
      const sampleDoc = sampleNoteDoc(sampleChild.sampleIndex);
      const sampleName = `pedido de amostra ${sampleChild.sampleIndex ?? 1}${sampleChild.sampleUrgent ? " (emergencial)" : ""}`;
      if (outOfTime())
        return fail(
          `o tempo da tela acabou antes do ${sampleName}. Use "Enviar ao Sankhya de novo" para completar.`,
        );
      const sampleItems = (
        await store.list("order_items", {
          filter: { orderId: sampleChild.id },
        })
      )
        .filter((it) => it.productId && it.quantity > 0)
        .filter((it) => lineOf.has(it.productId!))
        .map((it) => ({
          ...lineOf.get(it.productId!)!,
          quantity: it.quantity,
        }));
      if (sampleItems.length) {
        let sent: Awaited<ReturnType<typeof send>>;
        try {
          sent = await send(sampleDoc, () =>
            buildImportNote({
              ...common,
              terms: termsForContainers(terms, 1),
              // A emergencial sai com o ETD dela (hoje + X dias).
              delivery: sampleChild.sampleEtd
                ? deliveryFromEtd(sampleChild.sampleEtd, dateRules)
                : terms.deliveries[0],
              items: sampleItems,
              parentNunota,
              observation: observation(
                sampleDoc,
                sampleChild.sampleUrgent ? "amostras emergenciais" : "amostras",
              ),
              sample: true,
            }),
          );
        } catch (error) {
          if (error instanceof UncertainSend)
            return fail(
              `${SEND_UNCERTAIN} na inclusão do ${sampleName} (${error.message}). O Sankhya pode ter gravado a nota: aguarde ${SEND_COOLDOWN_MS / 60_000} minutos e use "Enviar ao Sankhya de novo"; o portal confere antes de incluir.`,
            );
          return fail(`${sampleName}: ${errorText(error)}`);
        }
        await store.update("orders", sampleChild.id, {
          sankhyaCode: sent.nunota,
          erpNumber: sent.nunota,
          erpSyncStatus: "synced",
        });
        const track = sent.track
          ? { track: sent.track, error: null }
          : await trackOf(sent.nunota);
        if (track.track)
          await store.update("orders", sampleChild.id, {
            sankhyaTrackId: track.track,
          });
        await log(
          "done",
          `Sankhya: ${sampleName} ${sent.adopted ? adoptedNote : "incluído"} como ${sent.nunota} (TOP ${IMPORT_ORDER_FIXED.sampleTop}), filho de ${parentNunota}${trackNote(track)}${duplicatesNote(sent)}`,
          sent.nunota,
        );
      }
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
  // A confirmação foi cortada antes de os pedidos das entregas nascerem (o
  // pai ainda nem foi ao Sankhya): completa aqui, como na confirmação. Quem
  // já nasceu fica como está.
  if (order.importTerms && !order.sankhyaCode) {
    try {
      const { spawnWaitingRounds, spawnSampleOrders } =
        await import("./purchase-rounds");
      await spawnWaitingRounds(user, order.id);
      if (order.importTerms.samples) await spawnSampleOrders(user, order.id);
      order = (await store.get("orders", order.id)) ?? order;
    } catch (error) {
      console.error("[inquiry-order] entregas no reenvio", order.id, error);
    }
  } else if (order.importTerms?.samples && order.samplesApart) {
    // A confirmação cortada depois do pai: o pedido de amostras que faltou.
    try {
      const { spawnSampleOrders } = await import("./purchase-rounds");
      await spawnSampleOrders(user, order.id);
    } catch (error) {
      console.error("[inquiry-order] amostras no reenvio", order.id, error);
    }
  }
  const deadline = Date.now() + SEND_BUDGET_MS;
  const sent = await sendNote(user, order, reference, { deadline });
  if (sent.status === "done")
    await cancelRedirectedOf(user, order.id, { deadline });
  return sent;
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
    // O pedido de uma inspeção parcial fica só no portal: o documento da
    // entrega é do original (dono, 21/12/2026; docs/FREIGHT_BOOKING.md).
    if (!child.parentOrderId || child.sankhyaCode || child.splitOfOrderId)
      return;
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
 * docs/INQUIRY_ORDER.md, seção 11): um pedido à parte na TOP do pedido
 * (desde 17/12/2026; antes a 1003), tipo de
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
      // Antes de incluir: a nota de amostras deste pedido que o Sankhya já
      // tenha (um envio anterior sem resposta), pela chave do portal.
      const existing = (
        await sentDocuments(order.id, supplier.sankhyaCode)
      ).get("sample");
      if (existing) {
        await log(
          "done",
          `Sankhya: pedido de amostras ${existing.nunota} já estava no Sankhya (envio anterior sem resposta): nada foi incluído de novo${duplicatesNote(existing)}`,
          existing.nunota,
        );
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
          today: formatDate(new Date()),
          items: noteItems,
          parentNunota: parent.sankhyaCode,
          observation: `Portal Wellmix: amostras do pedido #${order.number} (${portalNoteKey(order.id, "sample")})`,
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
        `Sankhya: pedido de amostras ${created.nunota} incluído, filho de ${parent.sankhyaCode}${track.track ? `, track ${track.track}` : ""}`,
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
/**
 * A Composição de containers do pedido da consulta, refeita no servidor com
 * as peças que vão no pedido (a quantidade ajustada de cada entrega, ou a da
 * solicitação) e a caixa master e o CBM do item.
 */
export async function inquiryOccupancy(
  items: readonly InquiryOrderItem[],
  lines: readonly PurchaseOrderLine[],
) {
  const byId = new Map(items.map((i) => [i.request.id, i]));
  const { itemsOccupancy } = await import("./request-occupancy");
  const { alignRoundsByDate } = await import("@/lib/consulta-rounds");
  const picked = lines.flatMap((line) => {
    const item = byId.get(line.requestId);
    if (!item) return [];
    const r = item.request;
    const rounds = r.schedule?.items ?? [];
    return [
      {
        item,
        pieces: rounds.length
          ? rounds.map((round, i) => line.rounds?.[i] ?? round.quantity)
          : [line.quantity ?? r.quantity],
        dates: rounds.map((round) => round.expectedAt),
      },
    ];
  });
  // As entregas somam pela data, como a Composição da Seleção e a da
  // Consulta (dono, 10/12/2026: o 98% do "Criar pedido" pela mesma conta).
  const aligned = alignRoundsByDate(picked);
  return itemsOccupancy(
    picked.map(({ item }, i) => ({
      key: item.request.id,
      name: item.label,
      masterCartonQty: item.specs.masterCartonQty ?? null,
      cbmPerCarton: item.specs.cbmPerCarton ?? null,
      pieces: aligned.pieces[i],
    })),
  );
}

/**
 * Origem do pedido (dono, 17/12/2026): item de book é o que veio de book na
 * primeira compra do produto (a consulta ligada a um item do book e o
 * produto sem compra anterior, em pedido não cancelado); o resto é de fora.
 * "mixed": as duas origens juntas, o que não pode acontecer num pedido.
 */
export async function inquiryOrderOrigin(
  requests: Array<{ bookingItemId?: string | null; productId?: string | null }>,
): Promise<"book" | "other" | "mixed" | "none"> {
  if (!requests.length) return "none";
  const store = getStore();
  const productIds = [
    ...new Set(
      requests
        .filter((r) => r.bookingItemId && r.productId)
        .map((r) => r.productId!),
    ),
  ];
  const bought = new Set<string>();
  if (productIds.length) {
    const items = await store.list("order_items", {
      filter: { productId: productIds },
    });
    const orderIds = [...new Set(items.map((i) => i.orderId))];
    const live = new Set(
      (orderIds.length
        ? await store.list("orders", { filter: { id: orderIds } })
        : []
      )
        .filter((o) => o.status !== "CANCELLED")
        .map((o) => o.id),
    );
    for (const i of items)
      if (i.productId && live.has(i.orderId)) bought.add(i.productId);
  }
  const isBook = (r: (typeof requests)[number]) =>
    !!r.bookingItemId && !(r.productId && bought.has(r.productId));
  const book = requests.filter(isBook).length;
  return book === requests.length ? "book" : book ? "mixed" : "other";
}

/** As datas de cada entrega dos itens; sem programação, a única da tela. */
async function deliveriesFor(
  requests: readonly SupplierRequest[],
  terms: InquiryOrderTerms,
) {
  const dates = orderRoundDates(requests);
  if (!dates.length) return terms.deliveries.slice(0, 1);
  const rules = deliveryRulesOf(await getSettings());
  return dates.map((d) => deliveryFromDue(d, rules));
}

/**
 * Plus charge por container (dono, 23/12/2026): o pedido leva o valor vezes
 * os containers dele, e cada entrega guarda quantos são os seus.
 */
function withContainers(
  terms: InquiryOrderTerms,
  containers: readonly number[],
): InquiryOrderTerms {
  if (!terms.plusChargePerContainer) return terms;
  const deliveries = terms.deliveries.map((d, i) => ({
    ...d,
    containers: Math.max(1, containers[i] ?? 1),
  }));
  return termsForContainers(
    { ...terms, deliveries },
    deliveries.reduce((sum, d) => sum + d.containers, 0),
  );
}

export async function confirmInquiryOrder(
  user: User,
  id: string,
  lines: PurchaseOrderLine[],
  terms: InquiryOrderTerms | null,
  /**
   * "Pedido de amostras" da tela (dono, 17/12/2026): ligado, a amostra nasce
   * já agora como pedido filho do pai. Ausente: ligado.
   * `shortConfirmed`: o Comprador viu o aviso e confirmou os containers
   * incompletos; só vale na reposição (dono, 23/12/2026).
   */
  options: {
    samples?: boolean;
    shortConfirmed?: boolean;
    deadline?: number;
  } = {},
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
  // Ocupação mínima dos containers (dono, 07/12/2026; docs/INQUIRY_ORDER.md,
  // "Ocupação mínima para criar o pedido"): cada container de cada entrega
  // com pelo menos 98% (de 98% a 100% a tela já avisou).
  const check = await inquiryOccupancy(view.items, lines);
  if (
    check?.blocked.length &&
    !(options.shortConfirmed && view.terms.replenishment)
  )
    throw new PurchaseOrderError("container_occupancy");
  // Condição, porto e despachante fixos (seção 17); o despachante pelos
  // produtos que vão neste pedido.
  const picked = new Set(lines.map((l) => l.requestId));
  const fixed = await fixedTerms({
    items: view.items.filter((i) => picked.has(i.request.id)),
    options: view.options,
    payment: view.fixed.payment,
    answeredPorts: view.fixed.inputs.answeredPorts,
    lastPortCode: view.fixed.inputs.lastPortCode,
    supplierRow: view.fixed.inputs.supplierRow,
    incoterm: view.fixed.inputs.incoterm,
    quotedPlus: view.fixed.inputs.quotedPlus,
  });
  // A moeda de origem é a do preço negociado, nunca a digitada.
  // Nada se digita (seção 18): os dados do pedido são os da tela, com o
  // despachante pelos itens deste pedido.
  void terms;
  if (!view.buyer.ok)
    throw new PurchaseOrderError(`inquiry_order_buyer_${view.buyer.reason}`);
  // Amostras só no pedido de origem book, e sempre nele (dono, 17/12/2026):
  // cinco pedidos de amostra filhos do pai. Book e fora de book não se
  // misturam num pedido.
  const origin = await inquiryOrderOrigin(
    view.items.filter((i) => picked.has(i.request.id)).map((i) => i.request),
  );
  if (origin === "mixed")
    throw new PurchaseOrderError("inquiry_order_mixed_origin");
  const withSamples = origin === "book";
  const dated = view.items
    .filter((i) => picked.has(i.request.id))
    .map((i) => i.request);
  const merged = withContainers(
    {
      ...withFixed(view.terms, fixed),
      // As entregas são as dos itens que vão neste pedido.
      ...(dated.every((r) => !!r.quoteResponseId)
        ? { deliveries: await deliveriesFor(dated, view.terms) }
        : {}),
      samples: withSamples,
    },
    check?.containers ?? [],
  );
  if (view.sankhya.on) {
    if (!fixed.payment)
      throw new PurchaseOrderError("inquiry_order_supplier_payment");
    if (!view.supplier?.sankhyaCode)
      throw new PurchaseOrderError("inquiry_order_supplier_code");
    if (missingTerms(merged).length)
      throw new PurchaseOrderError("inquiry_order_terms");
  }
  const store = getStore();
  // O tempo do envio conta desde aqui: a tela inteira cabe nos 300 s da
  // página, e o que não couber fica para o "Enviar ao Sankhya de novo".
  const deadline = Math.min(
    options.deadline ?? Infinity,
    Date.now() + SEND_BUDGET_MS,
  );
  // O pedido já nasce com os dados do pedido de importação: é a marca que o
  // mantém fora da nota genérica, mesmo que a tela seja cortada no meio.
  const order = await createPurchaseOrder(user, lines, {
    importTerms: merged,
    // A analista do pedido é quem cadastrou, também quando o administrador
    // cria (seção 18.6).
    ownerUserId: view.buyer.registrantId ?? user.id,
    // A amostra é um pedido filho à parte, e o pedido de uma entrega também
    // vira pai (dono, 17/12/2026; docs/SAMPLE_ORDER.md).
    samplesApart: true,
  });
  // Os pedidos filhos nascem no portal já na confirmação (dono, 01/12/2026),
  // em espera até a Preparação do pai; o documento de cada um vai agora.
  // O pedido de amostras nasce junto, como mais um filho (dono, 17/12/2026).
  const { spawnWaitingRounds, spawnSampleOrders } =
    await import("./purchase-rounds");
  await spawnWaitingRounds(user, order.id);
  if (withSamples) await spawnSampleOrders(user, order.id);
  // O rascunho virou pedido.
  const first = view.items[0]?.request;
  if (first?.orderDraft)
    await store.update("supplier_requests", first.id, { orderDraft: null });
  const sankhya = await sendNote(
    user,
    (await store.get("orders", order.id)) ?? order,
    `consulta nº ${view.anchor.number}`,
    { deadline },
  );
  // A Pre-order 1100 original é cancelada só com o pedido novo já no Sankhya
  // (dono, 23/12/2026; seção 19).
  if (sankhya.status === "done")
    await cancelRedirectedOf(user, order.id, { deadline });
  return { order: (await store.get("orders", order.id)) ?? order, sankhya };
}
