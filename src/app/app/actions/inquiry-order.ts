"use server";

import { z } from "zod";
import { parseNumberInput } from "@/lib/number-input";
import { requireUser, run, str } from "./helpers";

/*
 * Pedido da consulta (docs/INQUIRY_ORDER.md): a conferência dos itens da
 * Consulta cria o pedido de compra e o inclui no Sankhya. O serviço confere
 * papel, tela, a situação de cada item e a moeda de novo.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** Peças digitadas: inteiro positivo; vazio = a quantidade da consulta. */
function pieces(form: FormData, key: string): number | null {
  const raw = str(form, key);
  if (!raw) return null;
  const n = parseNumberInput(raw, { int: true });
  if (n === null || !Number.isInteger(n) || n <= 0 || n > 1e9)
    throw new Error("purchase_order_qty_invalid");
  return n;
}

export async function confirmInquiryOrderAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  const back = `/app/supplier-requests/${id}/order`;
  await run(back, async () => {
    const ids = z
      .array(ID)
      .max(60)
      .parse(
        form
          .getAll("requestIds")
          .filter((v): v is string => typeof v === "string"),
      );
    if (!ids.length) throw new Error("purchase_order_choose_items");
    const lines = ids.map((requestId) => {
      const count = Number(str(form, `rounds_${requestId}`)) || 0;
      const rounds =
        count > 0 && count <= 60
          ? Array.from({ length: count }, (_, i) =>
              pieces(form, `round_${requestId}_${i + 1}`),
            )
          : null;
      return { requestId, quantity: pieces(form, `qty_${requestId}`), rounds };
    });
    const { confirmInquiryOrder } =
      await import("@/lib/services/inquiry-order");
    const { order, sankhya } = await confirmInquiryOrder(user, id, lines);
    return `${back}?created=${order.id}&sankhya=${sankhya.status}`;
  });
}

/** "Enviar ao Sankhya de novo": o pedido criado que ainda não tem a nota. */
export async function resendInquiryOrderAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  const back = `/app/supplier-requests/${id}/order`;
  await run(back, async () => {
    const orderId = ID.parse(str(form, "orderId"));
    const { inquiryOrderView, sendOrderToSankhya } =
      await import("@/lib/services/inquiry-order");
    // Só um pedido desta consulta (a que o usuário vê).
    const view = await inquiryOrderView(user, id);
    if (!view?.orders.some((o) => o.order.id === orderId))
      throw new Error("not_found");
    const sankhya = await sendOrderToSankhya(
      user,
      orderId,
      `consulta nº ${view.anchor.number}`,
    );
    return `${back}?sent=${orderId}&sankhya=${sankhya.status}`;
  });
}
