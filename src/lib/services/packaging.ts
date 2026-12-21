import "server-only";

import { getStore, type Order } from "@/lib/db";
import { milestoneTitle } from "@/lib/milestones";
import {
  LANE_KEYS,
  baseKeyOf,
  isRetiredInspectionItem,
} from "@/lib/purchase-lanes";
import { artRole } from "@/lib/workflow/templates";
import { audit } from "./audit";
import { notify } from "./notifications";

/*
 * Arte do pedido clássico: quem travou o pedido no bolsão (a agência ou o
 * Designer da Wellmix, D6b) faz e envia a arte de cada produto; a Wellmix
 * aprova (dono, 05/12/2026, um processo só). Ao travar ou vencer a trava, a
 * arte ainda não enviada passa para quem faz a arte agora.
 *
 * Fase 5g (docs/MILESTONES.md): sem etapas. A passada que convertia os
 * pedidos de antes da inversão da arte (arte do fornecedor, aprovação da
 * agência) saiu com o registro das etapas; os pedidos abertos já tinham
 * passado por ela.
 */

/**
 * A arte ainda não enviada do pedido clássico vai para quem faz a arte agora
 * (a agência do pedido ou a Wellmix). Devolve se mudou algo. O pedido de
 * compra tem a arte nas raias (`syncLaneRoles`).
 */
export async function reassignOrderArt(orderId: string): Promise<boolean> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order || order.status === "CANCELLED" || order.status === "CLOSED")
    return false;
  if (order.flow === "supplier_request") return false;
  // Um processo só (dono, 05/12/2026): a arte de cada produto (`art__<item>`)
  // e, no pedido antigo ainda sem produtos, a arte do pedido inteiro.
  const arts = (
    await store.list("requirements", { filter: { orderId } })
  ).filter(
    (r) =>
      (r.key === "art" || baseKeyOf(r.key) === LANE_KEYS.art) &&
      r.status !== "done" &&
      !isRetiredInspectionItem(r),
  );
  if (!arts.length) return false;
  const want = artRole(order);
  const moved = arts.filter((a) => a.role !== want);
  if (!moved.length) return false;
  for (const a of moved)
    await store.update("requirements", a.id, { role: want });
  await audit(
    null,
    "order.art_role",
    "order",
    order.id,
    `Pedido #${order.number}: arte por ${want === "agency" ? "agência" : "Designer da Wellmix"}, aprovação pela Wellmix`,
  );
  // A arte mudou de dono com o marco dela liberado: o novo dono é avisado.
  const { requirementIsReleased } = await import("./order-milestones");
  for (const a of moved)
    if (await requirementIsReleased(a)) {
      await notifyArtOwner(order);
      break;
    }
  return true;
}

async function notifyArtOwner(order: Order) {
  // Quem faz a arte agora (a agência ou o Designer da Wellmix que travou);
  // ainda no bolsão, ninguém (D6b).
  const { artMakerRoute, loadRoutingContext, notifyTargetOf } =
    await import("./cert-art-routing");
  await notify(
    notifyTargetOf(artMakerRoute(order, await loadRoutingContext())),
    {
      kind: "action",
      link: `/app/orders/${order.id}`,
      text: (t) => ({
        subject: t("notif.stage.subject", {
          n: order.number,
          stage: milestoneTitle(t, "art"),
        }),
        body: t("notif.stage.body", { items: t("notif.packaging.item") }),
      }),
    },
  );
}
