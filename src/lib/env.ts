export type DataMode = "memory" | "supabase";

/**
 * Modo de dados (docs/AMBIENTE.md, "Modos de dados"). `DATA_MODE` com
 * `memory` ou `supabase` manda. Sem ela (ou com um valor que não existe
 * mais), a produção na Vercel fica no Supabase, que é o banco, e o resto
 * (desenvolvimento, testes, prévias) no modo memória. A volta sozinha para o
 * Appwrite, parado desde 11/11/2026, saiu em 24/12/2026.
 */
export function dataMode(): DataMode {
  const forced = process.env.DATA_MODE;
  if (forced === "memory" || forced === "supabase") return forced;
  return process.env.VERCEL_ENV === "production" ? "supabase" : "memory";
}

/** Supabase (docs/SUPABASE.md): URL e chave service_role. */
export function supabaseEnv() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

/**
 * Diretório do modo memória. Testes usam diretórios isolados.
 * Na Vercel o sistema de arquivos é somente leitura fora de /tmp: o modo memória
 * ali serve apenas para demonstração (dados efêmeros).
 */
export const dataDir = () =>
  process.env.DATA_DIR ?? (process.env.VERCEL ? "/tmp/wellmix-data" : ".data");

/** Segredo para assinar o cookie de sessão no modo memória. */
export const sessionSecret = () =>
  process.env.SESSION_SECRET ?? "wellmix-dev-secret-troque-em-producao";
