/*
 * As colunas "1º acesso" e "1º download" (dono, 17/12/2026;
 * docs/STEP_TOUCHES.md) para as tabelas que rodam no navegador e não
 * recebem a tradução: o servidor monta os textos (`stepTouchPlain`, em
 * step-touch-cells.tsx) e a tabela só desenha.
 */

export interface StepTouchPlainCell {
  /** Data e hora de Brasília, já no idioma de quem vê. */
  text: string;
  /** "Por <nome>" (a dica). */
  title: string | null;
  /** A data ISO (ordenar a coluna). */
  at: string;
}

export interface StepTouchPlain {
  access: StepTouchPlainCell | null;
  download: StepTouchPlainCell | null;
}

/** O conteúdo de uma das duas células (o traço quando não há). */
export function StepTouchPlainValue({
  kind,
  value,
}: {
  kind: "access" | "download";
  value: StepTouchPlainCell | null | undefined;
}) {
  return value ? (
    <time
      dateTime={value.at}
      title={value.title ?? undefined}
      className="whitespace-nowrap tabular-nums"
      data-step-touch={kind}
      data-step-touch-at={value.at}
    >
      {value.text}
    </time>
  ) : (
    <span className="text-zinc-400" data-step-touch={kind}>
      —
    </span>
  );
}
