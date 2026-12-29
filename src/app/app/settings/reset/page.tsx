import { redirect } from "next/navigation";

/**
 * Endereço antigo das limpezas de teste ("Limpar dados de teste", "Limpar os
 * cadastros do Sankhya" e "Apagar os testes do portal"). Saíram em
 * 21/12/2026 (decisão D3 do dono, docs/LIMPEZA_GO_LIVE.md), com o portal em
 * uso real. O endereço leva às Configurações.
 */
export default function ResetPage() {
  redirect("/app/settings");
}
