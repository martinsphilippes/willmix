import { getStore, type Order, type Role, type User } from "@/lib/db";
import { isPartnerActor, partnerOnOrder } from "@/lib/auth/partner-acts";
import { isWellmix } from "@/lib/auth/permissions";
import { ROLE_PARTY_FIELD } from "@/lib/workflow/templates";

/** O login do parceiro do pedido neste papel (o da base ou um novo). */
export async function partnerLogin(order: Order, role: Role): Promise<User> {
  const store = getStore();
  const partyId = order[ROLE_PARTY_FIELD[role]!] as string;
  const [found] = (
    await store.list("users", { filter: { partyId, role } })
  ).filter((u) => u.active);
  return (
    found ??
    store.create("users", {
      email: `${role}-${partyId}@teste.local`,
      name: `Login ${role}`,
      role,
      partyId,
      locale: "pt",
      active: true,
      passwordHash: null,
    } as never)
  );
}

/**
 * Quem registra o item: o que é do parceiro, só ele registra (dono,
 * 02/01/2027). O teste que percorre o pedido como a Wellmix passa a vez ao
 * login do parceiro; o que é da Wellmix segue com quem chamou.
 */
export async function actorOf(
  user: User,
  requirementId: string,
): Promise<User> {
  if (!isWellmix(user)) return user;
  const store = getStore();
  const r = (await store.get("requirements", requirementId))!;
  const order = (await store.get("orders", r.orderId))!;
  const base = r.key.split("__")[0];
  const role = ["art", "art_final"].includes(base)
    ? "agency"
    : base === "certificate"
      ? "ocp"
      : r.role;
  return isPartnerActor(role) && partnerOnOrder(order, role)
    ? partnerLogin(order, role)
    : user;
}
