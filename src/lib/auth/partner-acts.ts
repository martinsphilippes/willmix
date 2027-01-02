import type { Order, Role, User } from "@/lib/db/schema";
import { isWellmix } from "./permissions";

/*
 * O que é do parceiro, só ele registra (dono, 02/01/2027; docs/ACCESS.md,
 * "O que é do parceiro, só ele registra"): com o parceiro ligado ao pedido, a
 * Wellmix, o administrador inclusive, não envia, não preenche e não assina no
 * lugar dele. Sem parceiro ligado não há de quem ser a vez: a Wellmix liga um
 * ou, nos passos em que isso já era assim, faz. A companhia marítima não
 * entra no portal (dono, 28/12/2026) e fica fora desta lista. O cliente não é
 * parceiro: a encomenda em nome dele segue com Vendas.
 */
const PARTNER_ORDER_FIELD = {
  supplier: "supplierId",
  agency: "agencyId",
  broker: "brokerId",
  carrier: "carrierId",
  comex: "comexId",
  logistics: "logisticsId",
  ocp: "ocpId",
  marketing_agency: "marketingAgencyId",
} as const satisfies Partial<Record<Role, keyof Order>>;

export type PartnerActor = keyof typeof PARTNER_ORDER_FIELD;

export const isPartnerActor = (role: string): role is PartnerActor =>
  Object.hasOwn(PARTNER_ORDER_FIELD, role);

/** O pedido tem o parceiro deste papel? */
export const partnerOnOrder = (order: Partial<Order>, role: string) =>
  isPartnerActor(role) && !!order[PARTNER_ORDER_FIELD[role]];

/** A Wellmix estaria agindo no lugar de um parceiro que o pedido tem? */
export const inPartnersPlace = (
  user: Pick<User, "role">,
  order: Partial<Order>,
  role: string,
) => isWellmix(user) && partnerOnOrder(order, role);
