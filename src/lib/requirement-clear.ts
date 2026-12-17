import type { Requirement } from "./db/schema";
import {
  LANE_KEYS,
  approvalSourceOf,
  baseKeyOf,
  isAutoGateKey,
  isSampleOrderKey,
  milestoneApprovalOf,
  prerequisitesOf,
} from "./purchase-lanes";
import { isOrderDocumentKey } from "./workflow/templates";

/*
 * "Limpar" uma linha do "Já feito" na tela do passo (dono, 17/12/2026;
 * docs/FLOW_MENU.md, "Editar e limpar o que já foi feito"): a ação volta para
 * as abertas, sem o que foi informado. As mesmas regras do envio (quem pode
 * enviar, o marco liberado); aqui, o que nunca se limpa por esta linha e o
 * que a limpeza mexe nas outras ações do pedido.
 */

/**
 * Itens que só se refazem pela tela própria (documento e assinaturas do
 * pedido, pedido de amostras, memorial de certificação, ficha de compra) ou
 * que o sistema conclui sozinho (NCM validado, ficha completa, sinal):
 * nenhum se limpa pela linha do "Já feito".
 */
export function isClearableKey(key: string): boolean {
  return !(
    isAutoGateKey(key) ||
    isOrderDocumentKey(key) ||
    isSampleOrderKey(key) ||
    baseKeyOf(key) === LANE_KEYS.memorial ||
    key === "purchase_sheet"
  );
}

/**
 * O pedido mínimo e o prazo que o portal fecha sozinho com o combinado na
 * consulta (Configurações → Pedido e produção, sem a reconferência; dono,
 * 15/12/2026): limpos, voltariam fechados no próximo conferir; só se editam
 * (pelo Die Cut).
 */
export function clearableNow(
  key: string,
  options: { autoMoqLeadTime: boolean },
): boolean {
  const base = baseKeyOf(key);
  return (
    isClearableKey(key) &&
    !(
      options.autoMoqLeadTime &&
      (base === LANE_KEYS.moq || base === LANE_KEYS.leadTime)
    )
  );
}

type Row = Pick<Requirement, "id" | "key" | "status">;

/**
 * O que limpar o item `key` mexe no pedido:
 * - `approvals`: as aprovações que conferiam este item (a validação da arte,
 *   a aprovação do Material de arte pelo Comprador…) voltam a pendentes, como
 *   no reenvio do item;
 * - `blockers`: itens já feitos que só puderam ser feitos depois deste (a
 *   arte depois do die cut): enquanto existirem, o item não se limpa.
 */
export function clearImpact(
  key: string,
  requirements: readonly Row[],
): { approvals: Row[]; blockers: Row[] } {
  const approvals: Row[] = [];
  const blockers: Row[] = [];
  const base = baseKeyOf(key);
  for (const s of requirements) {
    if (s.key === key || s.status === "pending") continue;
    const checks =
      approvalSourceOf(s.key) === key ||
      (key === "art" && s.key === "art_approval") ||
      (
        (milestoneApprovalOf(s.key)?.requires ?? []) as readonly string[]
      ).includes(base);
    if (checks) {
      approvals.push(s);
      continue;
    }
    if (s.status === "done" && prerequisitesOf(s.key).includes(key))
      blockers.push(s);
  }
  return { approvals, blockers };
}
