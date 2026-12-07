import "server-only";

/*
 * Cache compartilhado entre as instâncias da Vercel (desempenho, 07/12/2026).
 *
 * As listas que vêm do Sankhya (família e grupo de cada produto, fornecedor
 * principal) eram guardadas só na memória da instância: cada instância nova
 * (a Vercel abre várias e as troca o tempo todo) lia de novo o Sankhya, em
 * até 15 páginas seguidas, e a tela esperava. Aqui o resultado fica no cache
 * de dados da Vercel (`unstable_cache`), o mesmo para todas as instâncias,
 * e é renovado em segundo plano depois de `revalidateSeconds`.
 *
 * Só guarda o que deu certo: o `load` que falha ou volta vazio lança, e o
 * cache não grava. Fora do Next (testes, scripts) chama o `load` direto.
 */
export async function sharedCache<T>(
  key: string,
  revalidateSeconds: number,
  load: () => Promise<T>,
  isEmpty: (value: T) => boolean,
): Promise<T> {
  let cached: ((...args: unknown[]) => Promise<T>) | null = null;
  try {
    const { unstable_cache } = await import("next/cache");
    cached = unstable_cache(
      async () => {
        const value = await load();
        // Vazio não fica guardado: tenta de novo na próxima leitura.
        if (isEmpty(value)) throw new EmptyResult(value);
        return value;
      },
      ["wm-shared", key],
      { revalidate: revalidateSeconds, tags: [`wm-shared:${key}`] },
    );
  } catch {
    cached = null;
  }
  if (!cached) return load();
  try {
    return await cached();
  } catch (error) {
    if (error instanceof EmptyResult) return error.value as T;
    // Sem o cache do Next (fora de uma requisição): lê direto.
    if (isCacheUnavailable(error)) return load();
    throw error;
  }
}

class EmptyResult extends Error {
  constructor(readonly value: unknown) {
    super("empty");
  }
}

function isCacheUnavailable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /incrementalCache|static generation store|workStore|outside a request/i.test(
    message,
  );
}

/** Mapa ↔ lista de pares (o cache só guarda JSON). */
export const mapToEntries = <V>(map: Map<string, V>): [string, V][] => [
  ...map.entries(),
];
