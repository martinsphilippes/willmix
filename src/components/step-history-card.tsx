import type { Translate } from "@/i18n";
import { requirementLabel } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { WELLMIX_ROLES } from "@/lib/auth/permissions";
import type { StepHistoryEntry } from "@/lib/services/step-history";
import type { StepHistoryKind } from "@/lib/step-history";
import type { StepTouchEntry } from "@/lib/services/step-touch";
import type { ItemHistoryEntry } from "@/lib/services/item-history";
import type { StepEventEntry } from "@/lib/services/step-events";
import { stepEventSummary } from "@/lib/step-events";
import { StepEventBody, stepEventDot } from "./step-event-item";
import { StepTouchHistoryItem } from "./step-touch-history";
import { isMoneyRequirement, formatMoneyValue } from "@/lib/workflow/money";
import { Card, cx, formatDate } from "./ui";
import { formatDateTime } from "@/lib/dates";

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

/** Códigos que o portal grava ao concluir sozinho: não são texto de tela. */
const PORTAL_CODES = new Set([
  "approved",
  "auto",
  "book",
  "complete",
  "confirmed",
  "current_account",
  "downloaded",
  "not_applicable",
  "paid",
  "rejected",
  "sent",
  "valid",
]);

type Row =
  | { type: "item"; at: string; e: StepHistoryEntry }
  | { type: "touch"; at: string; e: StepTouchEntry }
  | { type: "event"; at: string; e: StepEventEntry }
  | { type: "action"; at: string; e: ItemHistoryEntry };

export function StepHistoryCard({
  t,
  entries,
  touches = [],
  events = [],
  actions = [],
  itemNames,
  product = false,
  title,
}: {
  t: Translate;
  entries: StepHistoryEntry[];
  /**
   * A 1ª vez de cada login na tela do passo e em cada artefato (dono,
   * 17/12/2026; docs/STEP_TOUCHES.md), no meio dos eventos pela data.
   */
  touches?: StepTouchEntry[];
  /**
   * O que não é uma ação do passo (dono, 28/12/2026): as fotos que entraram e
   * saíram, os envios e as rodadas de validação (src/lib/step-events.ts).
   */
  events?: StepEventEntry[];
  /** As ações da tela que não é de um passo (src/lib/item-history.ts). */
  actions?: ItemHistoryEntry[];
  /** Nome do produto de cada item (a 1ª vez na tela de um produto). */
  itemNames?: ReadonlyMap<string, string>;
  /** Produto aberto: o histórico só dele (o título diz). */
  product?: boolean;
  /** Título no lugar de "Histórico do passo". */
  title?: string;
}) {
  const shown = (e: StepHistoryEntry, v: string | null) => {
    if (!v || PORTAL_CODES.has(v)) return null;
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
  const rows: Row[] = [
    ...entries.map((e) => ({ type: "item" as const, at: e.at, e })),
    ...touches.map((e) => ({ type: "touch" as const, at: e.at, e })),
    ...events.map((e) => ({ type: "event" as const, at: e.at, e })),
    ...actions.map((e) => ({ type: "action" as const, at: e.at, e })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const summary = stepEventSummary(events);
  const sideOf = (actor: { role: string } | null) =>
    !actor
      ? "system"
      : (WELLMIX_ROLES as readonly string[]).includes(actor.role)
        ? "wellmix"
        : "partner";
  const header = (at: string, actor: { name: string; role: string } | null) => {
    const side = sideOf(actor);
    return (
      <>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <time
            dateTime={at}
            className="text-xs font-medium tabular-nums text-zinc-500"
          >
            {formatDateTime(at, t)}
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
                : t(`role.${actor!.role}` as DictionaryKey)}
          </span>
        </div>
        {actor ? (
          <p
            className="text-[11px] italic leading-tight text-zinc-500"
            data-step-history-actor
          >
            {actor.name}
          </p>
        ) : null}
      </>
    );
  };
  return (
    <Card
      title={
        <span data-step-history-title>
          {title ??
            t(product ? "stepHistory.titleProduct" : "stepHistory.title")}
        </span>
      }
    >
      {summary.rounds ? (
        <p
          className="mb-3 rounded-md bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-700"
          data-step-history-rounds={summary.rounds}
        >
          {t("stepEvent.summary", {
            rounds: String(summary.rounds),
            yes: String(summary.yes),
            no: String(summary.no),
          })}
        </p>
      ) : null}
      {rows.length ? (
        <ol
          className="relative ml-2 max-h-[28rem] overflow-y-auto border-l-2 border-zinc-200 pr-1"
          data-step-history
        >
          {rows.map((row) => {
            if (row.type === "touch")
              return (
                <StepTouchHistoryItem
                  key={row.e.id}
                  t={t}
                  entry={row.e}
                  name={
                    !product && row.e.itemId
                      ? itemNames?.get(row.e.itemId)
                      : null
                  }
                />
              );
            if (row.type === "event") {
              const name =
                !product && row.e.itemId ? itemNames?.get(row.e.itemId) : null;
              return (
                <li
                  key={row.e.id}
                  className="relative pb-4 pl-5 last:pb-0"
                  data-step-history-entry={row.e.kind}
                  data-step-history-event={row.e.subject ?? "product"}
                >
                  <span
                    aria-hidden
                    className={cx(
                      "absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white",
                      stepEventDot(row.e),
                    )}
                  />
                  {header(row.e.at, row.e.actor)}
                  <StepEventBody t={t} event={row.e} name={name} />
                </li>
              );
            }
            if (row.type === "action")
              return (
                <li
                  key={row.e.id}
                  className="relative pb-4 pl-5 last:pb-0"
                  data-step-history-entry="action"
                  data-step-history-action={row.e.action}
                >
                  <span
                    aria-hidden
                    className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-sky-500 ring-4 ring-white"
                  />
                  {header(row.e.at, row.e.actor)}
                  <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                    {t(`itemHistory.action.${row.e.action}` as DictionaryKey)}
                  </p>
                </li>
              );
            const e = row.e;
            const value = shown(e, e.value);
            const previous = shown(e, e.previous);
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
                {header(e.at, e.actor)}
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
