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
import { isRoundsParent } from "@/lib/purchase-rounds";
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
    top: erp.topOrder,
    currency: erp.currency,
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
  return {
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
  /** Incluído no Sankhya (ou já estava): o NUNOTA. */
  | { status: "done"; nunota: string }
  /** Execução desligada ou sem credencial: o pedido fica só no portal. */
  | { status: "off" }
  /**
   * Pedido pai de uma programação de compra: não é um documento do Sankhya.
   * Cada entrega é um pedido próprio e vai quando o pedido dela nasce.
   */
  | { status: "rounds" }
  | { status: "error"; detail: string };

const errorText = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 600);

/** CODMOEDA do pedido: o das Configurações ou, noutra moeda, o da TSIMOE. */
async function orderCurrencyCode(
  order: Order,
  erp: { currency: string; codMoeda: number | null },
): Promise<{ ok: true; code: number | null } | { ok: false; reason: string }> {
  const currency = order.fobCurrency;
  if (!currency || currency.toUpperCase() === erp.currency.toUpperCase())
    return { ok: true, code: erp.codMoeda };
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const table = await executeQuery(
    "SELECT CODMOEDA, NOMEMOEDA FROM TSIMOE ORDER BY CODMOEDA",
  );
  const code = currencyCodeOf(
    currency,
    table.rows.map((r) => ({
      code: Number(r.CODMOEDA),
      name: String(r.NOMEMOEDA ?? ""),
    })),
  );
  return code === null
    ? {
        ok: false,
        reason: `moeda ${currency} sem código único no Sankhya (TSIMOE); a das Configurações é ${erp.currency}`,
      }
    : { ok: true, code };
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
 * Inclui um pedido de compra no Sankhya (uma vez: com o NUNOTA gravado, nada
 * vai de novo). Nunca lança: o que deu errado fica no pedido ("falhou"), no
 * registro de Processos e na página, com "Enviar de novo".
 *
 * O pedido pai de uma programação de compra não vai (dono, 29/11/2026): no
 * Sankhya cada entrega é um pedido, com o seu documento, faturamento e
 * pagamento; o pai só as reúne no portal. Fica o registro, que marca as
 * entregas dele para irem ao Sankhya quando nascerem.
 */
async function sendNote(
  actor: User | null,
  order: Order,
  reference: string | null,
): Promise<InquirySendResult> {
  const store = getStore();
  if (order.sankhyaCode) return { status: "done", nunota: order.sankhyaCode };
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
        top: erp.topOrder,
        status,
        detail: detail.slice(0, 3000),
        nunotaBefore: null,
        nunotaAfter: nunota,
        createdByUserId: actor?.id ?? null,
      })
      .catch((error) => console.error("[inquiry-order] log", error));
  if (isRoundsParent(order)) {
    await log(
      "skipped",
      "Pedido pai da programação: cada entrega vai ao Sankhya como um pedido próprio, quando nasce",
    );
    return { status: "rounds" };
  }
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
    await log("error", detail);
    return { status: "error", detail };
  };
  if (erp.topOrder == null)
    return fail("falta a TOP do pedido de compra nas Configurações do Sankhya");
  try {
    const { buildPortalNote } =
      await import("@/lib/integrations/sankhya-orders");
    const built = await buildPortalNote(erp, erp.topOrder, order, null);
    if (!built.ok) return fail(built.reason);
    const currency = await orderCurrencyCode(order, erp);
    if (!currency.ok) return fail(currency.reason);
    const note = {
      ...built.note,
      header: {
        ...built.note.header,
        CODMOEDA: currency.code ?? undefined,
        OBSERVACAO: [`Portal Wellmix: pedido #${order.number}`, reference]
          .filter(Boolean)
          .join(" · "),
      },
    };
    const { createNote } = await import("@/lib/integrations/sankhya-client");
    const created = await createNote(note);
    if (!created.nunota)
      return fail("o Sankhya não devolveu o número da nota (NUNOTA)");
    // O TRACK_ID é o código do pedido no Sankhya (docs/SANKHYA_TRACK_ID.md):
    // o Sankhya gera na inclusão; o portal lê e guarda, e é por ele que a
    // carga dos pedidos reconhece este pedido.
    const track = await trackOf(created.nunota);
    await store.update("orders", order.id, {
      sankhyaCode: created.nunota,
      ...(track ? { sankhyaTrackId: track } : {}),
      erpNumber:
        erp.erpNumberField === "NUNOTA"
          ? created.nunota
          : (order.erpNumber ?? created.nunota),
      erpSyncStatus: "synced",
    });
    await audit(
      actor,
      "order.erp_sync",
      "order",
      order.id,
      `Sankhya: pedido de compra ${created.nunota} incluído (TOP ${erp.topOrder}${track ? `, track ${track}` : ""})`,
    );
    await log(
      "done",
      `Sankhya: nota ${created.nunota} incluída (TOP ${erp.topOrder})${track ? `, track ${track}` : ", sem o TRACK_ID lido"}`,
      created.nunota,
    );
    return { status: "done", nunota: created.nunota };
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
  const order = await getStore().get("orders", orderId);
  if (!order || order.flow !== "supplier_request")
    throw new PurchaseOrderError("not_found");
  return sendNote(user, order, reference);
}

/**
 * O pedido de uma entrega acabou de nascer (docs/PURCHASE_SCHEDULE.md): se o
 * pai veio da conferência da consulta, a entrega vai ao Sankhya como um
 * pedido próprio. Nunca lança (o nascimento do pedido não depende disso).
 */
export async function sendRoundOrderToSankhya(
  actor: User | null,
  child: Order,
): Promise<void> {
  try {
    if (!child.parentOrderId) return;
    const store = getStore();
    const marks = await store.list("process_events", {
      filter: { orderId: child.parentOrderId, event: INQUIRY_ORDER_EVENT },
      limit: 1,
    });
    if (!marks.length) return;
    const parent = await store.get("orders", child.parentOrderId);
    await sendNote(
      actor,
      child,
      parent
        ? `programação ${child.roundIndex ?? "?"} do pedido pai #${parent.number}`
        : null,
    );
  } catch (error) {
    console.error("[inquiry-order] round", error);
  }
}

/**
 * Confirma a conferência: cria o pedido de compra com os itens marcados (as
 * quantidades ajustadas) e inclui o pedido no Sankhya. O que o Sankhya exige
 * (fornecedor com CODPARC, produtos com CODPROD) é conferido antes, para o
 * pedido não nascer sem ter como ir.
 */
export async function confirmInquiryOrder(
  user: User,
  id: string,
  lines: PurchaseOrderLine[],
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
  if (view.sankhya.on && !view.supplier?.sankhyaCode)
    throw new PurchaseOrderError("inquiry_order_supplier_code");
  const order = await createPurchaseOrder(user, lines);
  const sankhya = await sendOrderToSankhya(
    user,
    order.id,
    `consulta nº ${view.anchor.number}`,
  );
  return {
    order: (await getStore().get("orders", order.id)) ?? order,
    sankhya,
  };
}
