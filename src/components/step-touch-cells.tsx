import type { Translate } from "@/i18n";
import type {
  StepTouchCellView,
  StepTouchCells,
} from "@/lib/services/step-touch";
import type { StepTouchPlain } from "./step-touch-plain";
import { Td, Th } from "./ui";

/*
 * As colunas "1º acesso" e "1º download" da tabela do passo (dono,
 * 17/12/2026; docs/STEP_TOUCHES.md): a data e a hora (Brasília) da 1ª vez,
 * pela regra de quem vê (a Wellmix vê a de quem é de fora; quem é de fora, a
 * da empresa dele); quem foi fica na dica. Uma informação por coluna.
 */

/** Data e hora no horário de Brasília (o mesmo do histórico do passo). */
export function stepTouchTime(value: string, t: Translate) {
  return new Date(value).toLocaleString(t.intl, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

export function StepTouchHeads({ t }: { t: Translate }) {
  return (
    <>
      <Th className="whitespace-nowrap" data-step-touch-head="access">
        <span title={t("stepTouch.col.access.hint")}>
          {t("stepTouch.col.access")}
        </span>
      </Th>
      <Th className="whitespace-nowrap" data-step-touch-head="download">
        <span title={t("stepTouch.col.download.hint")}>
          {t("stepTouch.col.download")}
        </span>
      </Th>
    </>
  );
}

function Cell({
  t,
  kind,
  value,
}: {
  t: Translate;
  kind: "access" | "download";
  value: StepTouchCellView | null;
}) {
  return (
    <Td
      className="whitespace-nowrap tabular-nums"
      data-step-touch={kind}
      data-step-touch-at={value?.at ?? ""}
      // Ordena pela data (a busca e a ordem da tabela leem `data-sort`).
      data-sort={value?.at ?? ""}
    >
      {value ? (
        <time
          dateTime={value.at}
          title={
            value.name ? t("stepTouch.by", { name: value.name }) : undefined
          }
        >
          {stepTouchTime(value.at, t)}
        </time>
      ) : (
        <span className="text-zinc-400">—</span>
      )}
    </Td>
  );
}

export function StepTouchTds({
  t,
  cells,
}: {
  t: Translate;
  cells: StepTouchCells | null | undefined;
}) {
  return (
    <>
      <Cell t={t} kind="access" value={cells?.access ?? null} />
      <Cell t={t} kind="download" value={cells?.download ?? null} />
    </>
  );
}

/**
 * Os textos das duas células para uma tabela que roda no navegador
 * (`StepTouchPlainValue`, em step-touch-plain.tsx).
 */
export function stepTouchPlain(
  t: Translate,
  cells: StepTouchCells | null | undefined,
): StepTouchPlain {
  const view = (v: StepTouchCellView | null | undefined) =>
    v
      ? {
          text: stepTouchTime(v.at, t),
          title: v.name ? t("stepTouch.by", { name: v.name }) : null,
          at: v.at,
        }
      : null;
  return { access: view(cells?.access), download: view(cells?.download) };
}
