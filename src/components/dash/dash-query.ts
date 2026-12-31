/** Filtros da tela: período, métrica em foco e o que foi clicado por dimensão. */
export interface DashState {
  period: string;
  metric: string;
  picks: Record<string, string[]>;
  /** Moeda em que a tela mostra os valores (ausente: reais). */
  currency?: string;
}

/** Os parâmetros do endereço (o que não mudou do padrão fica fora). */
export function dashQuery(
  state: DashState,
  defaults: { period: string; metric: string },
  keep: Record<string, string>,
): string {
  const params = new URLSearchParams(keep);
  if (state.period !== defaults.period) params.set("p", state.period);
  if (state.metric !== defaults.metric) params.set("m", state.metric);
  if (state.currency && state.currency !== "BRL")
    params.set("c", state.currency);
  for (const [dim, keys] of Object.entries(state.picks))
    for (const key of keys) params.append(dim, key);
  return params.toString();
}
