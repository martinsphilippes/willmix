/*
 * Endereços da reposição (dono, 11/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição vinda do Sankhya"): o lote e o produto da reposição abrem
 * debaixo de /app/replenishment, para o menu acender Reposição (e não
 * Encomendas). São as mesmas telas de /app/requests/batch/<lote> e
 * /app/requests/<id>; os endereços antigos levam até aqui.
 */
export const REPLENISHMENT_PATH = "/app/replenishment";

export const replenishmentBatchPath = (groupId: string) =>
  `${REPLENISHMENT_PATH}/batch/${encodeURIComponent(groupId)}`;

export const replenishmentProductPath = (id: string) =>
  `${REPLENISHMENT_PATH}/product/${encodeURIComponent(id)}`;

/** A tela está num endereço da reposição? */
export const underReplenishment = (path: string | null | undefined) =>
  !!path && path.startsWith(`${REPLENISHMENT_PATH}/`);

/** O mesmo destino com a busca de agora (avisos e erros vêm na busca). */
export function withSearch(
  path: string,
  search: Record<string, string | string[] | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(search))
    if (typeof v === "string") query.set(k, v);
    else if (Array.isArray(v)) for (const x of v) query.append(k, x);
  const s = query.toString();
  return s ? `${path}?${s}` : path;
}
