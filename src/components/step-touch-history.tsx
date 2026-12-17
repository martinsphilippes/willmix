import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { dictionaries } from "@/i18n/dictionaries";
import { WELLMIX_ROLES } from "@/lib/auth/permissions";
import type { StepTouchEntry } from "@/lib/services/step-touch";
import { stepTouchTime } from "./step-touch-cells";
import { Card, cx } from "./ui";

/*
 * O que a 1ª vez foi, no histórico do passo (dono, 17/12/2026;
 * docs/STEP_TOUCHES.md): a tela aberta (`screen:<chave>`), o arquivo baixado
 * (`file:<documento>`, pelo nome) ou o artefato gerado (`contract.pdf:<id>`,
 * pelo rótulo dele).
 */
export function stepTouchTargetText(
  t: Translate,
  target: string,
  label: string | null,
): string {
  const [kind, ...rest] = target.split(":");
  void rest;
  if (kind === "screen") {
    const key = `stepTouch.screen.${target.slice("screen:".length)}`;
    return key in dictionaries.pt
      ? t(key as DictionaryKey)
      : t("stepTouch.screen.step");
  }
  if (kind === "file") return label || t("stepTouch.target.file");
  const key = `stepTouch.target.${kind}`;
  if (key in dictionaries.pt) return t(key as DictionaryKey);
  return label || kind;
}

/*
 * Histórico do passo nas telas que ainda não tinham um (Book, Seleção,
 * Encomendas, Cadastrar produto, a resposta do fornecedor…; dono,
 * 17/12/2026, docs/STEP_TOUCHES.md): a 1ª vez de cada login na tela e em
 * cada arquivo, do mais novo ao mais antigo, no desenho do histórico do
 * passo do pedido (data e hora de Brasília, o lado, quem e o quê).
 */
export function StepTouchHistoryCard({
  t,
  entries,
  nameOf,
  title,
}: {
  t: Translate;
  entries: readonly StepTouchEntry[];
  /** O nome da linha (o produto, o item do book), quando a tela tem várias. */
  nameOf?: (entry: StepTouchEntry) => string | null | undefined;
  /** Título no lugar de "Histórico do passo". */
  title?: string;
}) {
  return (
    <Card
      title={
        <span data-step-history-title>{title ?? t("stepHistory.title")}</span>
      }
    >
      <StepTouchHistoryList t={t} entries={entries} nameOf={nameOf} />
    </Card>
  );
}

/** A lista do histórico, para quem já tem o cartão (a linha do tempo da tela). */
export function StepTouchHistoryList({
  t,
  entries,
  nameOf,
}: {
  t: Translate;
  entries: readonly StepTouchEntry[];
  nameOf?: (entry: StepTouchEntry) => string | null | undefined;
}) {
  if (!entries.length)
    return (
      <p className="text-sm text-zinc-500" data-step-history-empty>
        {t("stepTouch.history.empty")}
      </p>
    );
  return (
    <ol
      className="relative ml-2 max-h-[28rem] overflow-y-auto border-l-2 border-zinc-200 pr-1"
      data-step-history
    >
      {entries.map((e) => (
        <StepTouchHistoryItem key={e.id} t={t} entry={e} name={nameOf?.(e)} />
      ))}
    </ol>
  );
}

/** Um evento (o `<li>` da linha do tempo), para quem intercala com os seus. */
export function StepTouchHistoryItem({
  t,
  entry: e,
  name,
}: {
  t: Translate;
  entry: StepTouchEntry;
  name?: string | null;
}) {
  const side = !e.actor
    ? "system"
    : (WELLMIX_ROLES as readonly string[]).includes(e.actor.role)
      ? "wellmix"
      : "partner";
  const target = stepTouchTargetText(t, e.target, e.label);
  return (
    <li
      className="relative pb-4 pl-5 last:pb-0"
      data-step-history-entry={e.kind}
      data-step-history-touch={e.target}
    >
      <span
        aria-hidden
        className={cx(
          "absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white",
          e.kind === "access" ? "bg-violet-400" : "bg-violet-600",
        )}
      />
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <time
          dateTime={e.at}
          className="text-xs font-medium tabular-nums text-zinc-500"
        >
          {stepTouchTime(e.at, t)}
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
        {name ? `${target} · ${name}` : target}
      </p>
    </li>
  );
}
