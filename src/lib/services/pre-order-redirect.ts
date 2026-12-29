import "server-only";

import { getStore, type Order, type ProcessEvent, type User } from "@/lib/db";
import type { Request } from "@/lib/db/schema";
import { IMPORT_ORDER_FIXED } from "@/lib/inquiry-order-terms";
import { audit } from "./audit";

/*
 * A Pre-order 1100 original sai do Sankhya quando o portal gera o pedido novo
 * (dono, 23/12/2026; docs/INQUIRY_ORDER.md, seção 19): "Cancela a original do
 * Sankhya com observação apontando para qual pedido ela foi redirecionada."
 *
 * A reposição da carga guarda a nota de onde veio (`requests.preOrder`). Uma
 * nota tem vários produtos, que podem ir para pedidos diferentes, e o Sankhya
 * só cancela a nota inteira: ela é cancelada quando todos os produtos dela
 * estão em pedidos que já existem no Sankhya, e a observação cita todos.
 *
 * Nada aqui lança para quem criou o pedido: o que falhou fica no registro de
 * Processos e na tela, e o job diário e o "Enviar ao Sankhya de novo" tentam
 * outra vez.
 */

/** Evento no registro de Processos; `nunotaBefore` é a nota original. */
export const PRE_ORDER_REDIRECT_EVENT = "order:sankhya_redirect";

/** Folga de uma nota: as leituras, a observação e o cancelamento. */
const NOTE_BUDGET_MS = 80_000;

/** Limite do texto da justificativa do cancelamento. */
const JUSTIFICATION_MAX = 250;

const NUNOTA = /^\d+$/;

export interface PreOrderRedirect {
  nunota: string;
  track: string | null;
  /**
   * `cancelled`: já saiu do Sankhya. `waiting`: há produto dela sem pedido no
   * Sankhya. `ready`: falta só cancelar. `error`: a última tentativa falhou.
   */
  state: "cancelled" | "waiting" | "ready" | "error";
  /** Produtos da nota que ainda não estão num pedido do Sankhya. */
  waiting: number;
  /** O motivo da última falha. */
  detail: string | null;
  /** Os pedidos para onde os produtos foram, do menor número ao maior. */
  orders: Order[];
  /** Itens da nota que o portal conhece (SEQUENCIA). */
  sequences: number[];
  lotId: string | null;
}

/** O pedido inteiro (o pai e cada entrega) já está no Sankhya. */
const inSankhya = (order: Order | undefined): order is Order =>
  !!order &&
  order.status !== "CANCELLED" &&
  !order.portalOnly &&
  !!order.sankhyaCode &&
  (order.purchaseRounds ?? []).every((r) => !!r.sankhyaCode);

/** O texto da observação: para qual pedido a nota foi. */
export function redirectText(
  orders: readonly Pick<Order, "number" | "sankhyaCode" | "sankhyaTrackId">[],
): string {
  const list = orders.map(
    (o) =>
      `nº ${o.number} (Sankhya ${o.sankhyaCode}${o.sankhyaTrackId ? `, track ${o.sankhyaTrackId}` : ""})`,
  );
  return `Redirecionada no portal Wellmix para ${list.length > 1 ? "os pedidos" : "o pedido"} ${list.join("; ")}`;
}

/** As notas originais das reposições dadas, com a situação de cada uma. */
async function redirectsOf(
  demands: readonly Request[],
): Promise<PreOrderRedirect[]> {
  const store = getStore();
  const notes = new Map<string, Request[]>();
  for (const d of demands) {
    const nunota = d.preOrder?.nunota?.trim();
    if (d.origin === "replenishment" && nunota && NUNOTA.test(nunota))
      notes.set(nunota, []);
  }
  if (!notes.size) return [];
  // Os produtos da nota são as reposições do mesmo lote (um lote por track).
  const lots = [
    ...new Set(demands.map((d) => d.groupId).filter((x): x is string => !!x)),
  ];
  const mates = lots.length
    ? await store.list("requests", { filter: { groupId: lots } })
    : [];
  const all = new Map([...demands, ...mates].map((r) => [r.id, r]));
  for (const r of all.values())
    notes.get(r.preOrder?.nunota?.trim() ?? "")?.push(r);
  const orderIds = [
    ...new Set(
      [...notes.values()]
        .flat()
        .map((r) => r.orderId)
        .filter((x): x is string => !!x),
    ),
  ];
  const [orders, events] = await Promise.all([
    orderIds.length
      ? store.list("orders", { filter: { id: orderIds } })
      : ([] as Order[]),
    store.list("process_events", {
      filter: {
        event: PRE_ORDER_REDIRECT_EVENT,
        nunotaBefore: [...notes.keys()],
      },
    }),
  ]);
  const orderOf = new Map(orders.map((o) => [o.id, o]));
  const last = new Map<string, ProcessEvent>();
  for (const e of events) {
    const before = last.get(e.nunotaBefore!);
    // Cancelada é definitivo: nenhuma tentativa depois muda isso.
    if (before?.status === "done") continue;
    if (!before || e.status === "done" || before.createdAt < e.createdAt)
      last.set(e.nunotaBefore!, e);
  }
  return [...notes].map(([nunota, rows]) => {
    // O produto cancelado no portal não vai ser comprado: não segura a nota.
    const open = rows.filter((r) => r.status !== "CANCELLED");
    const placed = open.filter((r) =>
      inSankhya(r.orderId ? orderOf.get(r.orderId) : undefined),
    );
    const waiting = open.length - placed.length;
    const event = last.get(nunota);
    return {
      nunota,
      track: rows[0]?.preOrder?.track ?? null,
      state:
        event?.status === "done"
          ? "cancelled"
          : waiting || !placed.length
            ? "waiting"
            : event?.status === "error"
              ? "error"
              : "ready",
      waiting,
      detail: event?.status === "error" ? event.detail : null,
      orders: [...new Set(placed.map((r) => r.orderId!))]
        .map((id) => orderOf.get(id)!)
        .sort((a, b) => a.number - b.number),
      sequences: rows
        .map((r) => Number(r.sankhyaCode?.split("-")[1]))
        .filter((n) => Number.isInteger(n)),
      lotId: rows[0]?.groupId ?? null,
    };
  });
}

/** As notas originais de cada pedido, para a tela de criação do pedido. */
export async function preOrderRedirects(
  orders: readonly Order[],
): Promise<Map<string, PreOrderRedirect[]>> {
  const out = new Map<string, PreOrderRedirect[]>();
  const ids = [...new Set(orders.flatMap((o) => o.demandIds ?? []))];
  if (!ids.length) return out;
  const demands = await getStore().list("requests", { filter: { id: ids } });
  const all = await redirectsOf(demands);
  for (const order of orders) {
    const own = new Set(
      demands
        .filter((d) => order.demandIds?.includes(d.id))
        .map((d) => d.preOrder?.nunota?.trim()),
    );
    const notes = all.filter((n) => own.has(n.nunota));
    if (notes.length) out.set(order.id, notes);
  }
  return out;
}

const errorText = (error: unknown) => {
  const e = error as { code?: string; detail?: string; message?: string };
  return (
    e?.code && e.detail ? `${e.code}: ${e.detail}` : (e?.message ?? `${error}`)
  ).slice(0, 600);
};

/**
 * Cancela uma nota original: confere no Sankhya, grava a observação e cancela.
 * Devolve o que fez; lança quando a nota continua lá.
 */
async function cancelNote(note: PreOrderRedirect): Promise<string> {
  const { executeQuery, datasetSave, cancelNotes } =
    await import("@/lib/integrations/sankhya-client");
  const text = redirectText(note.orders);
  const read = async () =>
    (
      await executeQuery(
        `SELECT CODTIPOPER, PENDENTE, OBSERVACAO FROM TGFCAB WHERE NUNOTA = ${note.nunota}`,
      )
    ).rows[0];
  const head = await read();
  // A nota cancelada sai do TGFCAB: alguém já cancelou, ou foi a tentativa
  // anterior, cuja resposta não chegou.
  if (!head) return `a Pre-order ${note.nunota} já não estava no Sankhya`;
  const observation = String(head.OBSERVACAO ?? "").trim();
  const pending = String(head.PENDENTE ?? "").trim() === "S";
  if (!pending && observation.includes(text))
    return `a Pre-order ${note.nunota} já estava cancelada: ${text}`;
  const top = Number(head.CODTIPOPER);
  if (top !== IMPORT_ORDER_FIXED.top || !pending)
    throw new Error(
      `a nota ${note.nunota} não é mais uma Pre-order pendente no Sankhya (TOP ${top}): conferir lá`,
    );
  // Item posto na nota depois da carga: cancelar levaria junto um produto que
  // não foi para pedido nenhum. (SEQUENCIA negativa é componente de kit.)
  const known = new Set(note.sequences);
  const unknown = (
    await executeQuery(
      `SELECT SEQUENCIA FROM TGFITE WHERE NUNOTA = ${note.nunota}`,
    )
  ).rows
    .map((r) => Number(r.SEQUENCIA))
    .filter((n) => n > 0 && !known.has(n));
  if (unknown.length)
    throw new Error(
      `a nota ${note.nunota} tem item que o portal não conhece (sequência ${unknown.join(", ")}): conferir e cancelar no Sankhya`,
    );
  // A observação vai antes: depois de cancelada a nota não aceita alteração.
  // Se o Sankhya não deixa alterar, a justificativa do cancelamento leva o
  // mesmo texto.
  let warning = "";
  if (!observation.includes(text))
    try {
      await datasetSave({
        entity: "CabecalhoNota",
        pk: { NUNOTA: note.nunota },
        values: {
          OBSERVACAO: observation ? `${text} · ${observation}` : text,
        },
      });
    } catch (error) {
      warning = `; o texto ficou só na justificativa do cancelamento (${errorText(error)})`;
    }
  await cancelNotes([note.nunota], text.slice(0, JUSTIFICATION_MAX));
  const after = await read();
  if (after && String(after.PENDENTE ?? "").trim() === "S")
    throw new Error(
      `o Sankhya respondeu ao cancelamento, mas a nota ${note.nunota} continua pendente`,
    );
  return `Pre-order ${note.nunota} cancelada: ${text}${warning}`;
}

async function cancelReady(
  actor: User | null,
  notes: readonly PreOrderRedirect[],
  options: { orderId?: string; deadline?: number } = {},
): Promise<{ cancelled: number; failed: number }> {
  const result = { cancelled: 0, failed: 0 };
  const todo = notes.filter((n) => n.state === "ready" || n.state === "error");
  if (!todo.length) return result;
  const { getSankhyaErpSettings, getSankhyaConfigStatus } =
    await import("@/lib/integrations/sankhya-settings");
  const [erp, credentials] = await Promise.all([
    getSankhyaErpSettings(),
    getSankhyaConfigStatus(),
  ]);
  if (!credentials.config || !erp.ordersEnabled) return result;
  const store = getStore();
  for (const note of todo) {
    // O que não couber no tempo da tela fica para o job diário.
    if (options.deadline && Date.now() + NOTE_BUDGET_MS > options.deadline)
      break;
    const order =
      note.orders.find((o) => o.id === options.orderId) ?? note.orders.at(-1)!;
    let status: ProcessEvent["status"] = "done";
    let detail: string;
    try {
      detail = await cancelNote(note);
      result.cancelled++;
    } catch (error) {
      status = "error";
      detail = errorText(error);
      result.failed++;
    }
    await store.create("process_events", {
      event: PRE_ORDER_REDIRECT_EVENT,
      requestId: null,
      orderId: order.id,
      stockAction: "none",
      sankhyaAction: "cancel_note",
      top: IMPORT_ORDER_FIXED.top,
      status,
      detail: detail.slice(0, 3000),
      nunotaBefore: note.nunota,
      nunotaAfter: order.sankhyaCode ?? null,
      createdByUserId: actor?.id ?? null,
    });
    if (status === "done")
      await audit(
        actor,
        "order.pre_order_redirect",
        "order",
        order.id,
        `Sankhya: ${detail}`.slice(0, 1000),
      );
    else if (note.state !== "error") {
      // Só na primeira falha: as tentativas do job diário não repetem o aviso.
      const [item] = await store.list("supplier_requests", {
        filter: { orderId: order.id },
        limit: 1,
      });
      const { notifyWellmix } = await import("./notifications");
      await notifyWellmix({
        kind: "action",
        subject: `Pre-order ${note.nunota} não cancelada no Sankhya`,
        body: `${redirectText(note.orders)}, mas a original continua aberta: ${detail}. O portal tenta de novo todo dia; se preferir, cancele no Sankhya.`,
        link: item
          ? `/app/supplier-requests/${item.id}/order`
          : `/app/orders/${order.id}`,
      });
    }
  }
  return result;
}

/** Depois do envio de um pedido ao Sankhya. Nunca lança. */
export async function cancelRedirectedOf(
  actor: User | null,
  orderId: string,
  options: { deadline?: number } = {},
): Promise<void> {
  try {
    const order = await getStore().get("orders", orderId);
    if (!order || !inSankhya(order)) return;
    const notes = (await preOrderRedirects([order])).get(order.id) ?? [];
    await cancelReady(actor, notes, { ...options, orderId });
  } catch (error) {
    console.error("[pre-order-redirect]", orderId, error);
  }
}

/** Job diário: as notas que faltam cancelar (falha ou tela cortada). */
export async function cancelRedirectedPreOrders(): Promise<{
  cancelled: number;
  failed: number;
}> {
  const demands = await getStore().list("requests", {
    filter: { origin: "replenishment", status: "ORDERED" },
  });
  return cancelReady(null, await redirectsOf(demands));
}
