import { redirect } from "next/navigation";

/*
 * Linhas de produto saiu (dono, 03/12/2026, "Regras pela Família"): a "linha"
 * do portal é o grupo do Sankhya, e as regras (checklist da Preparação,
 * certificações, prompts de IA, agência de arte e divisão) ficam na família,
 * em Cadastros → Famílias (Categoria). O endereço antigo leva para lá.
 */
export default function LinesPage() {
  redirect("/app/registry/family");
}
