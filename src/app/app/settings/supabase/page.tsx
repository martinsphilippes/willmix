import { redirect } from "next/navigation";

/**
 * Endereço antigo da cópia Appwrite → Supabase (docs/SUPABASE.md, etapa 4).
 * A cópia foi feita em 11/11/2026 e a tela saiu em 21/12/2026 (limpeza do
 * go-live, docs/LIMPEZA_GO_LIVE.md, onda B). O endereço leva às Configurações.
 */
export default function SupabaseCopyPage() {
  redirect("/app/settings");
}
