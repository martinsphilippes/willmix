import type { Translate } from "@/i18n";
import { productNameText } from "@/i18n";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import type { StepEventEntry } from "@/lib/services/step-events";
import { HoverZoomPhoto } from "./hover-zoom-photo";

/*
 * Um evento do passo no histórico (dono, 28/12/2026; docs/ARQUITETURA.md,
 * "Histórico e conversa à direita"): a foto que entrou ou saiu continua à
 * vista, e a validação diz a rodada, quantos Sim, quantos Não e o motivo de
 * cada recusa.
 */

const tr = (t: Translate, key: string) =>
  key in dictionaries.pt ? t(key as DictionaryKey) : null;

/** O nome da evidência ou da parte do passo; o que não tem texto, como veio. */
export function stepEventLabel(t: Translate, key: string): string {
  return (
    tr(t, `stepEvent.subject.${key}`) ??
    (key.startsWith("f.")
      ? tr(t, `inspectionV2.field.${key.slice(2)}`)
      : tr(t, `inspectionV2.slot.${key}`)) ??
    productNameText(t, key)
  );
}

export function stepEventDot(
  e: Pick<StepEventEntry, "kind" | "outcome" | "no">,
) {
  switch (e.kind) {
    case "photoAdd":
      return "bg-sky-400";
    case "photoRemove":
      return "bg-zinc-400";
    case "review":
      return e.outcome === "rejected" || (e.no ?? 0) > 0
        ? "bg-red-600"
        : "bg-emerald-600";
    case "fail":
    case "decline":
    case "cancel":
      return "bg-red-600";
    case "close":
      return "bg-emerald-600";
    case "change":
      return "bg-amber-500";
    default:
      return "bg-sky-500";
  }
}

export function StepEventBody({
  t,
  event: e,
  name,
}: {
  t: Translate;
  event: StepEventEntry;
  /** O produto, quando a tela tem vários. */
  name?: string | null;
}) {
  const about = [e.subject ? stepEventLabel(t, e.subject) : null, name ?? null]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <p className="mt-0.5 text-sm text-zinc-900">
        <span className="font-semibold">
          {t(`stepEvent.kind.${e.kind}` as DictionaryKey)}
        </span>
        {about ? `: ${about}` : null}
      </p>
      {e.kind === "review" ? (
        <p
          className="mt-0.5 text-xs tabular-nums text-zinc-700"
          data-step-event-round={e.round}
        >
          {t("stepEvent.round", {
            n: String(e.round),
            yes: String(e.yes ?? 0),
            no: String(e.no ?? 0),
          })}
        </p>
      ) : null}
      {e.refused?.length ? (
        <ul className="mt-1 space-y-0.5 text-xs text-red-700">
          {e.refused.map((r, i) => (
            <li key={`${r.key}-${i}`} data-step-event-refused={r.key}>
              {stepEventLabel(t, r.key)}
              {r.note ? `: ${r.note}` : null}
            </li>
          ))}
        </ul>
      ) : null}
      {e.note ? (
        <p
          className={
            e.kind === "fail" || e.kind === "decline"
              ? "mt-0.5 text-xs text-red-700"
              : "mt-0.5 text-xs text-zinc-600"
          }
        >
          {e.note}
        </p>
      ) : null}
      {e.documents.length ? (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {e.documents.map((d) =>
            d.mime.startsWith("image/") ? (
              <a
                key={d.id}
                href={`/api/files/${d.id}`}
                target="_blank"
                rel="noopener"
                title={d.name}
                data-step-event-photo={d.id}
              >
                <HoverZoomPhoto photoId={d.id} size="h-14 w-14" />
              </a>
            ) : (
              <a
                key={d.id}
                href={`/api/files/${d.id}`}
                target="_blank"
                rel="noopener"
                className="max-w-full truncate rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs text-brand-700 hover:underline"
                data-step-event-photo={d.id}
              >
                {d.name}
              </a>
            ),
          )}
        </div>
      ) : null}
    </>
  );
}
