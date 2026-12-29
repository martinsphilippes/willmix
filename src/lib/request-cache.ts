import { AsyncLocalStorage } from "node:async_hooks";
import { cache as renderCache } from "react";

/*
 * A memória de uma requisição (docs/AMBIENTE.md): a mesma leitura, com os
 * mesmos argumentos, sai uma vez só.
 *
 * O `cache` do React só guarda enquanto uma página é desenhada. Num endereço
 * (`route.ts`) ele chama a função de novo a cada vez, e o balão do menu, que
 * confere a cada minuto, ia ao banco pela mesma leitura até 12 vezes (dono,
 * 24/12/2026: "Acelerar o menu"). Este `cache` faz o mesmo que o do React na
 * página e, dentro de `withRequestCache`, guarda também no endereço.
 *
 * Só para endereço de leitura: a ação e a rotina, que gravam no meio do
 * caminho, seguem lendo o banco a cada vez.
 */

interface Node {
  /** O próximo argumento da chamada. */
  next: Map<unknown, Node>;
  result?: { value: unknown };
}

type AnyFunction = (...args: never[]) => unknown;
type Memory = Map<AnyFunction, Node>;

const newNode = (): Node => ({ next: new Map() });

// No global, como o banco (src/lib/db/index.ts): o Next pode carregar este
// módulo mais de uma vez, e a memória tem de ser a mesma para todos.
const globalRef = globalThis as unknown as {
  __wellmixRequestMemory?: AsyncLocalStorage<Memory>;
};
const memoryOf = (globalRef.__wellmixRequestMemory ??=
  new AsyncLocalStorage<Memory>());

/** O `cache` do React, que vale também dentro de `withRequestCache`. */
export function cache<F extends AnyFunction>(fn: F): F {
  const inRender = renderCache(fn);
  const cached = (...args: Parameters<F>) => {
    const memory = memoryOf.getStore();
    if (!memory) return inRender(...args);
    let node = memory.get(fn);
    if (!node) memory.set(fn, (node = newNode()));
    for (const arg of args) {
      let next = node.next.get(arg);
      if (!next) node.next.set(arg, (next = newNode()));
      node = next;
    }
    node.result ??= { value: fn(...args) };
    return node.result.value;
  };
  return cached as F;
}

/** O endereço de leitura com a memória da requisição, como numa página. */
export function withRequestCache<T>(work: () => Promise<T>): Promise<T> {
  return memoryOf.getStore() ? work() : memoryOf.run(new Map(), work);
}
