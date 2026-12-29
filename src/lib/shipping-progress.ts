import type { OrderShippingStatus } from "@/lib/db/schema";
import type { ShippingKind } from "@/lib/order-shipping";

/*
 * O que falta do pedido (não dos produtos) para o passo concluir (dono,
 * 22/12/2026; docs/SAMPLE_FLOW.md, "Passo Amostra em três blocos"): os dados
 * do pedido para o booking, as caixas e a validação deles. Com os produtos
 * aprovados e isto por fazer, a lista do passo não mostra o pedido como
 * concluído. Regra pura, usada pelas listas do passo e pelas Pendências.
 */

export type ShippingAction = "fix" | "data" | "boxes" | "send" | "validate";

export interface ShippingPending {
  action: ShippingAction;
  party: "supplier" | "wellmix";
  /** Quanto já foi feito, quando se conta (dados informados, peças). */
  done: number | null;
  total: number | null;
}

export interface ShippingFacts {
  kind: ShippingKind;
  status: OrderShippingStatus;
  /** A retirada (ou a Inspeção) já fechou: nada mais a fazer. */
  closed: boolean;
  /** Dados que o Supplier informa, no pedido de amostras. */
  data: { done: number; total: number };
  /** Peças do pedido de amostras: pedidas, nas caixas e as que já podem entrar. */
  pieces: { ordered: number; boxed: number; ready: number };
}

export function shippingPending(f: ShippingFacts): ShippingPending[] {
  if (f.closed || f.status === "approved") return [];
  const one = (
    action: ShippingAction,
    party: ShippingPending["party"],
    done: number | null = null,
    total: number | null = null,
  ): ShippingPending => ({ action, party, done, total });
  if (f.status === "submitted") return [one("validate", "wellmix")];
  if (f.status === "rejected") return [one("fix", "supplier")];
  if (f.kind === "purchase") return [one("data", "supplier")];
  const out: ShippingPending[] = [];
  if (f.data.done < f.data.total)
    out.push(one("data", "supplier", f.data.done, f.data.total));
  // Só o produto aprovado entra na caixa: sem nenhum, a vez é da aprovação.
  if (f.pieces.ready > 0)
    out.push(one("boxes", "supplier", f.pieces.boxed, f.pieces.ordered));
  if (!out.length && f.pieces.boxed >= f.pieces.ordered)
    out.push(one("send", "supplier"));
  return out;
}

/**
 * Pedido desmembrado em mais de uma inspeção (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md, "Inspeção parcial"): com partes já inspecionadas
 * e algo por inspecionar, está parcialmente concluído; sem nada mais a
 * inspecionar, concluído em partes. Nulo sem nenhuma parte.
 */
export interface SplitProgress {
  state: "partial" | "done";
  parts: number;
  pieces: number;
  total: number;
}

export function splitProgress(input: {
  parts: number;
  pieces: number;
  total: number;
  splitDoneAt: string | null | undefined;
}): SplitProgress | null {
  if (!input.parts) return null;
  return {
    state: input.splitDoneAt ? "done" : "partial",
    parts: input.parts,
    pieces: Math.min(input.pieces, input.total),
    total: input.total,
  };
}
