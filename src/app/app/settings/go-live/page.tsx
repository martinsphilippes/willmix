import { redirect } from "next/navigation";

/**
 * Endereço antigo do "Histórico em espera" (Go-live do histórico do Sankhya).
 * A tela saiu em 21/12/2026 (decisão D2 do dono, docs/LIMPEZA_GO_LIVE.md):
 * os pedidos do Sankhya voltam ao portal pela carga quando o de-para da
 * situação sair (D12b), sem espera. O endereço leva às Configurações.
 */
export default function GoLivePage() {
  redirect("/app/settings");
}
