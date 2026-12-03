import { ownsParty, ownsRequester } from "@/lib/auth/profile-view";
import type { Order, Request, Role, User } from "@/lib/db/schema";

export const WELLMIX_ROLES: Role[] = ["admin", "operator"];

export const isWellmix = (user: Pick<User, "role">) =>
  WELLMIX_ROLES.includes(user.role);
export const isAdmin = (user: Pick<User, "role">) => user.role === "admin";

/** Parceiros da operação: cada um vê no pedido só a parte dele. */
export const PARTNER_ROLES: Role[] = [
  "agency",
  "broker",
  "shipping_line",
  "carrier",
  "comex",
  "logistics",
  "ocp",
  "marketing_agency",
];
export const isPartner = (user: Pick<User, "role">) =>
  PARTNER_ROLES.includes(user.role);

/**
 * Quem certifica pelo pedido: o despachante ou a certificadora (OCP) do
 * pedido. Vale para ler o pedido, a ficha e os documentos de certificação.
 * O despachante faz o laudo e o registro (decisão do dono, 13/11/2026); o
 * memorial descritivo e o selo são só da certificadora do pedido
 * (`isOrderOcp`, dono, 14/11/2026).
 */
export function isOrderCertifier(
  user: Pick<User, "role" | "partyId">,
  order: Partial<Pick<Order, "brokerId" | "ocpId">>,
): boolean {
  if (!user.partyId) return false;
  if (user.role === "broker") return ownsParty(user, order.brokerId);
  if (user.role === "ocp") return ownsParty(user, order.ocpId);
  return false;
}

/** O pedido tem quem certifique (o despachante)? */
export const hasCertifier = (order: Partial<Pick<Order, "brokerId">>) =>
  !!order.brokerId;

/**
 * A certificadora (OCP) vinculada ao pedido (Parceiros do pedido). Só ela
 * preenche e envia o memorial descritivo e o selo de certificação (dono,
 * 14/11/2026): nem a Wellmix, nem o despachante.
 */
export function isOrderOcp(
  user: Pick<User, "role" | "partyId">,
  order: Partial<Pick<Order, "ocpId">>,
): boolean {
  return user.role === "ocp" && !!user.partyId && ownsParty(user, order.ocpId);
}

/** O pedido tem certificadora (OCP) vinculada? */
export const hasOcp = (order: Partial<Pick<Order, "ocpId">>) => !!order.ocpId;

export class ForbiddenError extends Error {
  constructor(message = "forbidden") {
    super(message);
  }
}

export function assertWellmix(user: User) {
  if (!isWellmix(user)) throw new ForbiddenError();
}

export function assertRole(user: User, roles: Role[]) {
  if (!roles.includes(user.role)) throw new ForbiddenError();
}

/**
 * Cliente vê só as solicitações do próprio login (as que criou ou que a Wellmix
 * abriu em nome dele); outros logins da mesma empresa não. Wellmix vê todas.
 */
export function canViewRequest(user: User, request: Request): boolean {
  if (isWellmix(user)) return true;
  if (user.role === "customer")
    return (
      ownsParty(user, request.customerId) &&
      (ownsRequester(user, request.requestedForUserId) ||
        ownsRequester(user, request.createdByUserId) ||
        forAllCustomerLogins(request))
    );
  return false;
}

/**
 * Venda da Wellmix ao cliente sem um login escolhido (dono, 18/11/2026): a
 * solicitação vai para todos os logins daquele cliente (veem, confirmam e
 * recebem o aviso). Só as de venda ao cliente (com as condições do pedido);
 * as antigas sem login continuam só da Wellmix.
 */
export function forAllCustomerLogins(
  request: Pick<Request, "requestedForUserId" | "orderTerms">,
): boolean {
  return !request.requestedForUserId && !!request.orderTerms;
}

/**
 * Quem pode abrir um pedido:
 * - Wellmix: todos;
 * - cliente: só os do próprio login (quem solicitou), nunca os de outros logins;
 * - fornecedor: os seus;
 * - agência, despachante, armador, transportador, comex, agente de carga: os
 *   pedidos em que foram designados;
 * - jurídico: todos (somente leitura, multas).
 */
/** Campos do pedido que decidem quem o vê (canViewOrder). */
export const ORDER_ACCESS_FIELDS = [
  "customerId",
  "requestedByUserId",
  "supplierId",
  "agencyId",
  "brokerId",
  "shippingLineId",
  "carrierId",
  "comexId",
  "logisticsId",
  "ocpId",
  "marketingAgencyId",
] as const;

export function canViewOrder(
  user: User,
  order: Pick<Order, (typeof ORDER_ACCESS_FIELDS)[number]>,
): boolean {
  if (isWellmix(user) || user.role === "legal") return true;
  if (!user.partyId) return false;
  const mine = (id: string | null | undefined) => ownsParty(user, id);
  switch (user.role) {
    case "customer":
      return (
        mine(order.customerId) && ownsRequester(user, order.requestedByUserId)
      );
    case "supplier":
      return mine(order.supplierId);
    case "agency":
      return mine(order.agencyId);
    case "broker":
      return mine(order.brokerId);
    case "shipping_line":
      return mine(order.shippingLineId);
    case "carrier":
      return mine(order.carrierId);
    case "comex":
      return mine(order.comexId);
    case "logistics":
      return mine(order.logisticsId);
    case "ocp":
      return mine(order.ocpId);
    case "marketing_agency":
      return mine(order.marketingAgencyId);
    default:
      return false;
  }
}

/** Campos financeiros internos: só Wellmix. */
export const canSeeInternalCosts = (user: User) => isWellmix(user);
/**
 * Identidade do fornecedor: cliente nunca vê; o transportador também não (só
 * leva a carga do porto ao destino; despachante e companhia precisam do
 * exportador).
 */
export const canSeeSupplier = (user: User) =>
  user.role !== "customer" && user.role !== "carrier";
/** Valor de venda ao cliente: fornecedor nunca vê. */
export const canSeeSellPrice = (user: User) =>
  isWellmix(user) || user.role === "customer";

/**
 * Quem cria pedido (encomenda do cliente, /app/requests/new): a Wellmix e o
 * cliente, com a tela de solicitações liberada (dono, 14/11/2026: o botão
 * "Criar pedido" no bloco Pedido e na tela Pedidos).
 */
export const canCreateOrder = (
  user: Pick<User, "role">,
  canOpenRequests: boolean,
) => canOpenRequests && (isWellmix(user) || user.role === "customer");
