import type { Translate } from "@/i18n";
import { requirementLabel } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { WELLMIX_ROLES } from "@/lib/auth/permissions";
import type { StepHistoryEntry } from "@/lib/services/step-history";
import type { StepHistoryKind } from "@/lib/step-history";
import { isMoneyRequirement, formatMoneyValue } from "@/lib/workflow/money";
import { Card, cx, formatDate } from "./ui";

/*
 * Histórico do passo (dono, 17/12/2026; docs/FLOW_MENU.md, "Histórico do
 * passo"): na coluna da direita, acima das conversas, cada evento das ações
 * do passo (ou do produto aberto), do mais novo ao mais antigo, no desenho
 * da linha do tempo da Consulta: data e hora, o lado, quem fez (menor e em
 * itálico) e o que aconteceu, com o valor informado.
 */

const DOT: Record<StepHistoryKind, string> = {
  submit: "bg-sky-500",
  edit: "bg-amber-500",
  resubmit: "bg-sky-500",
  approve: "bg-emerald-600",
  reject: "bg-red-600",
  clear: "bg-zinc-500",
  reopen: "bg-amber-500",
  auto: "bg-emerald-500",
  photoAdd: "bg-sky-400",
  photoRemove: "bg-zinc-400",
};

/** Data e hora no horário de Brasília (o mesmo da linha do tempo da Consulta). */
function dateTime(value: string, t: Translate) {
  return new Date(value).toLocaleString(t.intl, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

export function StepHistoryCard({
  t,
  entries,
  product = false,
}: {
  t: Translate;
  entries: StepHistoryEntry[];
  /** Produto aberto: o histórico só dele (o título diz). */
  product?: boolean;
}) {
  const shown = (e: StepHistoryEntry, v: string | null) => {
    if (!v) return null;
    // A ficha de compra guarda o resumo com o preço: fica de fora.
    if (e.requirement.key === "purchase_sheet") return null;
    if (e.requirement.type === "approval") return null;
    if (e.requirement.type === "confirm" && e.kind !== "auto") return null;
    if (e.requirement.type === "date") return formatDate(v, t);
    if (isMoneyRequirement(e.requirement)) return formatMoneyValue(v, t.intl);
    return v;
  };
  // No produto aberto, o nome dele não se repete em cada linha.
  const label = (e: StepHistoryEntry) => {
    const text = requirementLabel(t, e.requirement);
    return product ? text.replace(/ · .*$/, "") : text;
  };
  return (
    <Card
      title={
        <span data-step-history-title>
          {t(product ? "stepHistory.titleProduct" : "stepHistory.title")}
        </span>
      }
    >
      {entries.length ? (
        <ol
          className="relative ml-2 max-h-[28rem] overflow-y-auto border-l-2 border-zinc-200 pr-1"
          data-step-history
        >
          {entries.map((e) => {
            const value = shown(e, e.value);
            const previous = shown(e, e.previous);
            const side = !e.actor
              ? "system"
              : WELLMIX_ROLES.includes(e.actor.role)
                ? "wellmix"
                : "partner";
            return (
              <li
                key={e.id}
                className="relative pb-4 pl-5 last:pb-0"
                data-step-history-entry={e.kind}
                data-step-history-item={e.requirement.key}
              >
                <span
                  aria-hidden
                  className={cx(
                    "absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white",
                    DOT[e.kind],
                  )}
                />
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <time
                    dateTime={e.at}
                    className="text-xs font-medium tabular-nums text-zinc-500"
                  >
                    {dateTime(e.at, t)}
                  </time>
                  <span
                    className={cx(
                      "rounded-full px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
                      side === "wellmix"
                        ? "bg-sky-100 text-sky-800"
                        : side === "partner"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-zinc-100 text-zinc-700",
                    )}
                  >
                    {side === "wellmix"
                      ? t("stepHistory.wellmix")
                      : side === "system"
                        ? t("stepHistory.system")
                        : t(`role.${e.actor!.role}` as DictionaryKey)}
                  </span>
                </div>
                {e.actor ? (
                  <p
                    className="text-[11px] italic leading-tight text-zinc-500"
                    data-step-history-actor
                  >
                    {e.actor.name}
                  </p>
                ) : null}
                <p className="mt-0.5 text-sm text-zinc-900">
                  <span className="font-semibold">
                    {t(`stepHistory.kind.${e.kind}` as DictionaryKey)}
                  </span>
                  {": "}
                  {label(e)}
                </p>
                {value || previous || e.files.length ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {previous ? (
                      <span className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs tabular-nums text-zinc-500 line-through">
                        {previous}
                      </span>
                    ) : null}
                    {value ? (
                      <span className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs tabular-nums text-zinc-700">
                        {value}
                      </span>
                    ) : null}
                    {e.files.map((f) => (
                      <span
                        key={f}
                        className="max-w-full truncate rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs text-zinc-600"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-zinc-500" data-step-history-empty>
          {t("stepHistory.empty")}
        </p>
      )}
    </Card>
  );
}
