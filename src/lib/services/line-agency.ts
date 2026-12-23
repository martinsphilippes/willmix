import "server-only";

import { getStore, type Order } from "@/lib/db";
import { familyIndex } from "./families";
import { lineWithRules } from "./family-rules";

/*
 * Agência de arte (dono, 13/11/2026; pela família desde 03/12/2026, "Regras
 * pela Família"): a família do grupo do pedido diz qual agência faz a arte.
 * O pedido novo herda a agência da família; ao salvar a agência na família,
 * os pedidos abertos dos grupos dela ainda sem agência a recebem (quem já tem
 * agência fica como está). Sem agência na família vale a regra de antes (a
 * única agência ativa, ou a designação no pedido).
 */

/**
 * Desligado desde 18/12/2026 (dono; docs/AGENCY_POOL.md): a Wellmix não
 * vincula mais a agência ao pedido, nem pela família. O pedido fica no
 * bolsão e a agência que inicia o trabalho fica com ele.
 */
const FAMILY_AGENCY_APPLIES: boolean = false;

const OPEN_STATUSES = [
  "ORDER_CREATED",
  "PREPARATION",
  "SUPPLIER_PAYMENT",
  "PACKAGING",
  "INSPECTION",
] as const;

/** Agência ativa da família do grupo do pedido (nula sem grupo, sem agência ou agência inativa). */
export async function lineAgencyOf(
  lineId: string | null | undefined,
): Promise<string | null> {
  if (!lineId || !FAMILY_AGENCY_APPLIES) return null;
  const store = getStore();
  const line = await lineWithRules(lineId);
  const agencyId = line?.agencyId ?? null;
  if (!agencyId) return null;
  const party = await store.get("parties", agencyId);
  return party && party.type === "agency" && party.active ? party.id : null;
}

/**
 * Designa a agência no pedido e faz o que a troca em "Parceiros do pedido"
 * faz: a arte ainda não enviada passa a ser da agência e quem faz a arte é
 * avisado do selo que já chegou.
 */
export async function assignOrderAgency(order: Order, agencyId: string) {
  const store = getStore();
  await store.update("orders", order.id, { agencyId });
  const { reassignOrderArt } = await import("./packaging");
  await reassignOrderArt(order.id);
  try {
    const updated = await store.get("orders", order.id);
    const { notifySealPartner } = await import("./import-flow");
    if (updated) await notifySealPartner(updated, "agencyId", null);
  } catch (error) {
    console.error("[line-agency] aviso do selo à agência", error);
  }
}

/**
 * Pedidos abertos dos grupos da família sem agência: recebem a agência da
 * família. Devolve quantos.
 */
export async function applyFamilyAgency(familyCode: string): Promise<number> {
  // Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): a agência
  // da família não é mais aplicada aos pedidos; fica só gravada na família.
  if (!FAMILY_AGENCY_APPLIES) return 0;
  const store = getStore();
  const family = (
    await store.list("families", { filter: { code: familyCode } })
  )[0];
  const agencyId = family?.agencyId ?? null;
  if (!agencyId) return 0;
  const party = await store.get("parties", agencyId);
  if (!party || party.type !== "agency" || !party.active) return 0;
  const lineIds = (
    await store.list("product_lines", {
      filter: {
        familyCode: (await familyIndex())
          .categoriesOf(familyCode)
          .map((c) => c.code),
      },
    })
  ).map((l) => l.id);
  if (!lineIds.length) return 0;
  const orders = (
    await store.list("orders", {
      filter: { lineId: lineIds, status: [...OPEN_STATUSES] },
    })
  ).filter((o) => !o.agencyId);
  for (const order of orders) await assignOrderAgency(order, agencyId);
  return orders.length;
}
