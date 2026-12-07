import "server-only";
import type { User } from "@/lib/db";
import { itemsInStep, type FlowStep } from "@/lib/flow";
import { itemIdOf } from "@/lib/purchase-lanes";
import { flowCasesOf } from "./flow";

/**
 * Prazo das pendências de quem vê no passo, por produto do pedido (o mais
 * próximo; atrasado se alguma estiver): a coluna Prazo da tabela dos
 * produtos (docs/FLOW_MENU.md, "Pedido, depois produto").
 */
export async function productDues(
  user: User,
  step: FlowStep,
  orderId: string,
): Promise<Map<string, { dueAt: string | null; overdue: boolean }>> {
  const out = new Map<string, { dueAt: string | null; overdue: boolean }>();
  const cases = await flowCasesOf(user, step).catch(() => []);
  for (const task of cases) {
    if (task.orderId !== orderId || task.kind !== "requirement") continue;
    for (const item of itemsInStep(step, task)) {
      const product = itemIdOf(item.key);
      if (!product) continue;
      const prev = out.get(product) ?? { dueAt: null, overdue: false };
      out.set(product, {
        dueAt:
          task.dueAt && (!prev.dueAt || task.dueAt < prev.dueAt)
            ? task.dueAt
            : prev.dueAt,
        overdue: prev.overdue || !!task.overdue,
      });
    }
  }
  return out;
}
