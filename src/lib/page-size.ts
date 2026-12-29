import "server-only";
import { cookies } from "next/headers";
import { PAGE_SIZE_COOKIE, parsePageSize, type PageSize } from "./table-tools";

/**
 * Linhas por página escolhidas no aparelho (15, 25 ou 50; padrão P2,
 * docs/ARQUITETURA.md, "Paginação igual em toda tabela"): a mesma escolha da
 * tabela do navegador (`usePageSize`, src/components/pager.tsx), para a
 * lista feita no servidor.
 */
export async function currentPageSize(): Promise<PageSize> {
  return parsePageSize((await cookies()).get(PAGE_SIZE_COOKIE)?.value);
}
