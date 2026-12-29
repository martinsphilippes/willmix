/**
 * Executa `fn` para cada item, alguns de cada vez: um bloco da Estratégia de
 * compra tem centenas de demandas, e uma de cada vez passaria do tempo da
 * ação.
 */
export async function forEachInChunks<T>(
  items: readonly T[],
  fn: (item: T) => Promise<unknown>,
  size = 20,
): Promise<void> {
  for (let i = 0; i < items.length; i += size)
    await Promise.all(items.slice(i, i + size).map(fn));
}
