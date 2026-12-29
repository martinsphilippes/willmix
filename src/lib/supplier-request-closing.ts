import type { SupplierRequest } from "@/lib/db/schema";
import { samplingApproved } from "@/lib/supplier-request-sampling";

/*
 * Solicitação encerrada e "Gerar pedido" (dono, 18/11/2026;
 * docs/SUPPLIER_REQUESTS.md, "Abas e gerar pedido"): regras puras, sem banco.
 * Uma solicitação é a linha da lista (os produtos abertos juntos para o
 * fornecedor).
 */

type Row = Pick<
  SupplierRequest,
  | "id"
  | "status"
  | "productId"
  | "orderId"
  | "decidedAt"
  | "updatedAt"
  | "sampling"
  | "samplingNeed"
>;

const FINAL = new Set(["approved", "declined", "cancelled"]);

type Decided = Pick<
  Row,
  "status" | "orderId" | "decidedAt" | "updatedAt" | "sampling" | "samplingNeed"
>;

/**
 * Decidida: todos os produtos aprovados, recusados ou cancelados e, nos
 * aprovados, a amostra que não segura mais nada (dono, 24/11 e 10/12/2026).
 */
export const requestDecided = (products: readonly Decided[]) =>
  products.length > 0 &&
  products.every(
    (p) =>
      FINAL.has(p.status) &&
      (p.status !== "approved" || !!p.orderId || samplingApproved(p)),
  );

/**
 * Encerrada: decidida e com todos os aprovados já em pedido (dono,
 * 28/12/2026). A confirmada vira pedido na hora; a que ainda não virou (falta
 * cadastrar, ou o portal não conseguiu) segue em "Em andamento".
 */
export const requestClosed = (products: readonly Decided[]) =>
  requestDecided(products) &&
  products.every((p) => p.status !== "approved" || !!p.orderId);

export type RequestOrderState =
  /** Nenhum produto aprovado: não vira pedido. */
  | { kind: "none" }
  /** Todos os aprovados já estão em pedido. */
  | { kind: "ordered" }
  /** Aprovado sem produto cadastrado (ou associado). */
  | { kind: "missingProduct"; missing: number }
  /** Produto cadastrado, mas a amostra ainda não foi aprovada. */
  | { kind: "waitingSample"; waiting: number }
  /** Pronta: os aprovados fora de pedido, todos com produto e amostra. */
  | { kind: "ready"; requestIds: string[] };

/**
 * Se a solicitação encerrada vira pedido: só quando todos os produtos
 * aprovados (fora de pedido) existem no cadastro e têm a amostra aprovada.
 */
export function requestOrderState(products: Row[]): RequestOrderState {
  const approved = products.filter((p) => p.status === "approved");
  if (!approved.length) return { kind: "none" };
  const free = approved.filter((p) => !p.orderId);
  if (!free.length) return { kind: "ordered" };
  const missing = free.filter((p) => !p.productId).length;
  if (missing) return { kind: "missingProduct", missing };
  const waiting = free.filter((p) => !samplingApproved(p)).length;
  if (waiting) return { kind: "waitingSample", waiting };
  return { kind: "ready", requestIds: free.map((p) => p.id) };
}
