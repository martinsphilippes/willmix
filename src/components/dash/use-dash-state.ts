"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dashQuery, type DashState } from "./dash-query";

/**
 * Estado do dashboard no endereço: a conta é feita na hora no navegador e o
 * endereço acompanha, para o link e o Voltar trazerem a mesma leitura (e a
 * tabela de baixo, que vem do servidor, seguir os filtros).
 */
export function useDashState(
  initial: DashState,
  defaults: { period: string; metric: string },
  keep: Record<string, string>,
) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState(initial);
  const query = dashQuery(state, defaults, keep);
  const written = useRef(query);
  useEffect(() => {
    if (written.current === query) return;
    written.current = query;
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }, [query, pathname, router]);

  const toggle = (dim: string, key: string, add = false) =>
    setState((s) => {
      const now = s.picks[dim] ?? [];
      const next = now.includes(key)
        ? add
          ? now.filter((k) => k !== key)
          : now.length > 1
            ? [key]
            : []
        : add
          ? [...now, key]
          : [key];
      const picks = { ...s.picks, [dim]: next };
      if (!next.length) delete picks[dim];
      return { ...s, picks };
    });
  return {
    state,
    query,
    toggle,
    remove: (dim: string, key: string) =>
      setState((s) => {
        const next = (s.picks[dim] ?? []).filter((k) => k !== key);
        const picks = { ...s.picks, [dim]: next };
        if (!next.length) delete picks[dim];
        return { ...s, picks };
      }),
    clear: () => setState((s) => ({ ...s, picks: {} })),
    setPeriod: (period: string) => setState((s) => ({ ...s, period })),
    setCurrency: (currency: string) => setState((s) => ({ ...s, currency })),
    setMetric: (metric: string) => setState((s) => ({ ...s, metric })),
  };
}
