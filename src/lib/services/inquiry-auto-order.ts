import "server-only";

import { createHash } from "node:crypto";
import { getStore, type SupplierRequest } from "@/lib/db";
import { defaultPicked } from "@/lib/inquiry-order";
import { inquiryRegistrant } from "@/lib/registration-lock";
import { groupRequests } from "@/lib/supplier-requests";
import {
  requestDecided,
  requestOrderState,
} from "@/lib/supplier-request-closing";

/*
 * A Pre-order confirmada vira pedido na hora (dono, 28/12/2026;
 * docs/INQUIRY_ORDER.md, seção 20): com todos os itens decididos e os
 * aprovados cadastrados, o portal cria o pedido pelas mesmas regras da tela
 * "Criar pedido" (container com 98%, comprador, dados do Sankhya), em nome de
 * quem cadastrou os produtos. O que não passar fica para essa pessoa, com o
 * motivo, no "Criar pedido" da lista. A Pre-order de compra tem a rotina dela
 * (`quote-round.ts`).
 */

const BUDGET_MS = 240_000;
const ROOM_MS = 60_000;

const isDuplicate = (error: unknown) =>
  error instanceof Error &&
  /unique|duplica|already exists|conflict/i.test(error.message);

/** Uma tentativa por conjunto de itens: quem grava o registro fica com ela. */
async function claim(anchor: SupplierRequest, ids: readonly string[]) {
  const key = createHash("sha256")
    .update([...ids].sort().join("|"))
    .digest("hex")
    .slice(0, 32);
  try {
    await getStore().create("audit_log", {
      id: `io-${key}`,
      userId: null,
      action: "supplier_request.auto_order",
      entity: "supplier_request",
      entityId: anchor.id,
      summary: `Pre-order nº ${anchor.number}: o portal cria o pedido`,
      before: null,
      after: null,
    });
    return true;
  } catch (error) {
    if (isDuplicate(error)) return false;
    throw error;
  }
}

export type AutoOrderResult =
  | { kind: "none" }
  | { kind: "created"; orderIds: string[] }
  | {
      kind: "manual";
      error: string;
    };

/** Cria o pedido da Pre-order de um item, se ela já está pronta para isso. */
export async function autoOrderInquiry(
  requestId: string,
  options: { deadline?: number } = {},
): Promise<AutoOrderResult> {
  const store = getStore();
  const request = await store.get("supplier_requests", requestId);
  if (!request) return { kind: "none" };
  const rows = request.batchId
    ? await store.list("supplier_requests", {
        filter: { batchId: request.batchId },
      })
    : [request];
  const state = requestOrderState(rows);
  if (
    state.kind !== "ready" ||
    !requestDecided(rows) ||
    // A de compra tem a rotina dela; com rascunho, alguém já está montando.
    rows.some((r) => r.quoteResponseId || r.orderDraft)
  )
    return { kind: "none" };
  const { actorOf } = await import("./quote-round");
  const actor = await actorOf(
    inquiryRegistrant(rows) ??
      rows.find((r) => r.status === "approved")?.decidedByUserId ??
      null,
  );
  const { PURCHASE_ORDER_MAX_ITEMS } = await import("./purchase-order");
  const { confirmInquiryOrder, inquiryOrderView } =
    await import("./inquiry-order");
  // O produto ainda sem o código do Sankhya espera a próxima passada.
  if (actor) {
    const view = await inquiryOrderView(actor, requestId);
    if (!view?.summary.canOrder) return { kind: "none" };
  }
  const anchor = rows.toSorted((a, b) => a.number - b.number)[0];
  if (!(await claim(anchor, state.requestIds))) return { kind: "none" };

  const orderIds: string[] = [];
  let error: string | null = actor ? null : "inquiry_order_buyer_not_buyer";
  const deadline = options.deadline ?? Date.now() + BUDGET_MS;
  // Um pedido por programação, como a tela já marca os itens.
  while (actor && !error) {
    const view = await inquiryOrderView(actor, requestId);
    const ready = (view?.items ?? []).filter((i) => i.state === "ready");
    const picked = new Set(
      defaultPicked(
        ready.map((i) => ({ id: i.request.id, scheduleKey: i.scheduleKey })),
        PURCHASE_ORDER_MAX_ITEMS,
      ),
    );
    if (!picked.size) break;
    if (deadline - Date.now() < ROOM_MS) {
      error = "inquiry_order_interrupted";
      break;
    }
    try {
      const { order } = await confirmInquiryOrder(
        actor,
        requestId,
        ready
          .filter((i) => picked.has(i.request.id))
          .map((i) => ({
            requestId: i.request.id,
            quantity: i.request.quantity,
            rounds: null,
          })),
        null,
        { deadline },
      );
      orderIds.push(order.id);
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : String(cause);
      const known = /^[a-z0-9_]{3,80}$/.test(text);
      if (!known) console.error("[inquiry-auto-order]", requestId, cause);
      error = known ? text : "inquiry_order_interrupted";
    }
  }
  if (!error)
    return orderIds.length ? { kind: "created", orderIds } : { kind: "none" };

  const { notify } = await import("./notifications");
  const { errorTextFor } = await import("@/i18n/error-text");
  const { wellmixHolders } = await import("./purchase-quote");
  const users = actor
    ? [actor.id]
    : (await wellmixHolders("purchaseOrder.generate")).map((u) => u.id);
  if (users.length)
    await notify(
      { userIds: users },
      {
        kind: "action",
        link: `/app/supplier-requests/${anchor.id}/order`,
        text: (t) => ({
          subject: t("inquiryOrder.auto.failed.subject", { n: anchor.number }),
          body: t("inquiryOrder.auto.failed.body", {
            reason: errorTextFor(t, error, REASONS),
          }),
        }),
      },
    ).catch((e) => console.error("notify(inquiry-auto-order)", e));
  return { kind: "manual", error };
}

const REASONS = ["inquiryOrder.error", "purchaseOrder.error", "common"];

/** Depois da resposta da tela que decidiu ou cadastrou o último item. */
export async function autoOrderAfterResponse(requestId: string): Promise<void> {
  try {
    const { after } = await import("next/server");
    after(() =>
      autoOrderInquiry(requestId).then(
        () => undefined,
        (error) => console.error("[inquiry-auto-order]", requestId, error),
      ),
    );
  } catch {
    // Fora de uma requisição: o agendamento cria.
  }
}

/** As prontas que ficaram para trás (o código do Sankhya chegou depois). */
export async function autoOrderWaiting(): Promise<number> {
  const deadline = Date.now() + BUDGET_MS;
  const approved = await getStore().list("supplier_requests", {
    filter: { status: "approved" },
  });
  const free = approved.filter((r) => !r.orderId && !r.quoteResponseId);
  let created = 0;
  for (const [first] of groupRequests(free)) {
    if (deadline - Date.now() < ROOM_MS) break;
    const result = await autoOrderInquiry(first.id, { deadline }).catch(
      (error) => {
        console.error("[inquiry-auto-order]", first.id, error);
        return null;
      },
    );
    if (result?.kind === "created") created += result.orderIds.length;
  }
  return created;
}
