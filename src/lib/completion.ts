/*
 * Completude de uma linha (dono, 27/11 e 24/12/2026): quanto do que ela pede
 * já foi feito. Regra pura, uma só para todas as tabelas de nível 1.
 */
export interface Completion {
  done: number;
  total: number;
  /** 0 a 100, arredondado para baixo (só 100 com tudo resolvido). */
  percent: number;
}

export function completion(done: number, total: number): Completion {
  const d = Math.max(0, Math.min(done, total));
  return {
    done: d,
    total,
    percent: total > 0 ? Math.floor((d / total) * 100) : 0,
  };
}
