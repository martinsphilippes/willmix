"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { requireUser, run, str } from "./helpers";

/*
 * Pedido de compra (docs/PURCHASE_ORDER.md). A geração do pedido saiu
 * daqui (dono, 01/12/2026): o pedido só nasce pela tela de criação do
 * pedido da Consulta (actions/inquiry-order.ts).
 */

/** Incoterm do pedido de compra (FOB ou EXW; mapa R17?): só a Wellmix troca. */
export async function setPurchaseIncotermAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  await run(`/app/orders/${orderId}#container-origin`, async () => {
    assertScreen(user, "orders");
    const input = z
      .object({
        orderId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/),
        incoterm: z.enum(["FOB", "EXW"]),
      })
      .parse({ orderId, incoterm: str(form, "incoterm") });
    const { setPurchaseIncoterm } =
      await import("@/lib/services/purchase-order");
    await setPurchaseIncoterm(user, input.orderId, input.incoterm);
    return `/app/orders/${input.orderId}?incoterm=saved#container-origin`;
  });
}
