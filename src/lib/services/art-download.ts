import "server-only";
import { getStore } from "@/lib/db";
import type { Document, Requirement, User } from "@/lib/db/schema";
import { isWellmix } from "@/lib/auth/permissions";
import {
  LANE_KEYS,
  baseKeyOf,
  blockedBy,
  itemIdOf,
  laneKey,
} from "@/lib/purchase-lanes";
import { withoutPlaceholder } from "@/lib/placeholder-name";
import { isOrderSupplier } from "./order-signature";
import { audit } from "./audit";

/*
 * Artwork pronto (dono, 17/12/2026; docs/FLOW_MENU.md, "Contrato antes da
 * Embalagem"): a agência sobe o artwork de cada produto, sem a validação da
 * Wellmix, e o Supplier do pedido o baixa. O download conclui o item
 * "Artwork baixado pelo Supplier" (`art_downloaded__<item>`); com ele e o
 * sinal pago, o pedido vai para a Pré-produção.
 */

const ART_BASES: readonly string[] = [LANE_KEYS.art, LANE_KEYS.artFinal];

/** O Supplier abre o artwork do produto (a arte ou a arte com o selo)? */
export async function supplierSeesArtwork(
  user: User,
  order: { id: string; supplierId: string; flow?: string | null },
  doc: Pick<Document, "id" | "requirementId">,
): Promise<boolean> {
  if (!doc.requirementId || !isOrderSupplier(user, order)) return false;
  if (order.flow !== "supplier_request") return false;
  const req = await getStore().get("requirements", doc.requirementId);
  return (
    !!req &&
    req.status === "done" &&
    !!itemIdOf(req.key) &&
    ART_BASES.includes(baseKeyOf(req.key))
  );
}

/**
 * O Supplier baixou um arquivo: se é o artwork pronto de um produto de um
 * pedido dele (o arquivo da arte com o selo quando ela existe; senão o da
 * arte), o item do download fica feito e os marcos andam. Nunca derruba o
 * download.
 */
export async function noteArtworkDownload(
  user: User,
  docId: string,
): Promise<number> {
  if (isWellmix(user) || user.role !== "supplier") return 0;
  try {
    const store = getStore();
    const sources = (
      await store.list("requirements", { filter: { documentId: docId } })
    ).filter(
      (r) =>
        r.status === "done" &&
        !!itemIdOf(r.key) &&
        ART_BASES.includes(baseKeyOf(r.key)),
    );
    let done = 0;
    for (const source of sources) {
      const item = itemIdOf(source.key)!;
      const order = await store.get("orders", source.orderId);
      if (!order || !isOrderSupplier(user, order)) continue;
      const all = await store.list("requirements", {
        filter: { orderId: order.id },
      });
      const gate = all.find(
        (r) => r.key === laneKey(LANE_KEYS.artDownloaded, item),
      );
      if (!gate || gate.status === "done") continue;
      if (blockedBy(gate.key, all).length) continue;
      // Com a arte com o selo, é ela o artwork pronto.
      const final = all.find(
        (r) => r.key === laneKey(LANE_KEYS.artFinal, item),
      );
      if (final && baseKeyOf(source.key) !== LANE_KEYS.artFinal) continue;
      await markDownloaded(user, gate);
      done += 1;
      const { syncMilestones } = await import("./order-milestones");
      await syncMilestones(order.id, { user });
    }
    return done;
  } catch (error) {
    console.error("[art-download]", docId, error);
    return 0;
  }
}

async function markDownloaded(user: User, gate: Requirement) {
  const at = new Date().toISOString();
  await getStore().update("requirements", gate.id, {
    status: "done",
    value: "downloaded",
    note: `Artwork baixado por ${user.name}`,
    submittedByUserId: user.id,
    submittedAt: at,
  });
  await audit(
    user,
    "requirement.auto",
    "requirement",
    gate.id,
    `${withoutPlaceholder(gate.label)}: baixado por ${user.name}`,
    { status: gate.status },
    { status: "done", value: "downloaded" },
  );
}
