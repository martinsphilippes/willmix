import type { ReactNode } from "react";
import type { SupplierRequest, SupplierRequestEvent } from "@/lib/db/schema";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { requestTimeline, type TimelineEntry } from "@/lib/supplier-requests";
import { Card, cx } from "@/components/ui";
import type { StepTouchEntry } from "@/lib/services/step-touch";
import { StepTouchHistoryItem } from "@/components/step-touch-history";
import { dateTime } from "./negotiation";

/*
 * Linha do tempo da solicitação (docs/SUPPLIER_REQUESTS.md, "Linha do
 * tempo"): cada interação com data e hora, o lado, o nome de quem executou
 * (abaixo da data, menor e em itálico; dono, 16/12/2026) e o que ficou
 * resolvido nela (abertura, respostas, contrapropostas, mensagens, decisão, produto).
 */

const DOT: Record<string, string> = {
  opened: "bg-zinc-500",
  answer: "bg-sky-500",
  proposal: "bg-violet-500",
  accept: "bg-emerald-500",
  counter: "bg-amber-500",
  reject: "bg-red-500",
  message: "bg-zinc-300",
  terms: "bg-brand-500",
  decided: "bg-brand-600",
  product: "bg-emerald-600",
  showcase: "bg-emerald-600",
  erp: "bg-emerald-600",
  sampling: "bg-amber-500",
};

const DECIDED_DOT: Record<string, string> = {
  approved: "bg-emerald-600",
  declined: "bg-red-600",
  cancelled: "bg-zinc-500",
};

export function RequestTimeline({
  request: r,
  legacyAnswers = [],
  showPrice = true,
  answerDetail,
  actorName,
  touches,
  t,
}: {
  request: SupplierRequest;
  /** Respostas antigas (auditoria): hora e se faz. */
  legacyAnswers?: Array<{ at: string; canDo: "yes" | "no" | null }>;
  /** Preço de cada passo: falso para a Wellmix sem "Ver preço de compra". */
  showPrice?: boolean;
  /**
   * Ícone ao lado da resposta do fornecedor (a mais recente) que abre a
   * resposta detalhada num modal (dono, 27/11/2026, tela do fornecedor).
   */
  answerDetail?: ReactNode;
  /**
   * Nome de quem executou o passo, abaixo da data e hora (dono, 16/12/2026).
   * Nulo quando quem vê não pode saber (privacidade do fornecedor,
   * `negotiationPeople`) ou o portal não guardou: a linha não aparece.
   */
  actorName?: (userId: string) => string | null;
  /**
   * 1º acesso e 1º download de cada login no produto (dono, 17/12/2026;
   * docs/STEP_TOUCHES.md), intercalados pela data com as interações.
   */
  touches?: readonly StepTouchEntry[];
  t: Translate;
}) {
  const entries = requestTimeline(r, legacyAnswers);
  // O ícone da resposta detalhada fica na resposta mais recente (o modal
  // mostra a oferta de hoje e as rodadas anteriores).
  const lastAnswerKey =
    [...entries].reverse().find((e) => e.kind === "answer")?.key ?? null;
  const k = (key: string, vars?: Record<string, string | number>) =>
    t(`supplierRequests.timeline.${key}` as DictionaryKey, vars);
  const num = (n: number | null | undefined, digits = 4) =>
    n === null || n === undefined
      ? null
      : n.toLocaleString(t.intl, { maximumFractionDigits: digits });

  /** Os valores de um passo em pedaços curtos ("FOB", "USD 1,40", "MOQ 1.000"…). */
  const values = (e: SupplierRequestEvent) =>
    [
      e.incoterm ?? null,
      showPrice && num(e.price) !== null
        ? `${e.currency ?? ""} ${num(e.price)}`.trim()
        : null,
      num(e.moq, 0) !== null ? `MOQ ${num(e.moq, 0)}` : null,
      num(e.leadTimeDays, 0) !== null
        ? k("days", { n: num(e.leadTimeDays, 0)! })
        : null,
    ].filter((v): v is string => !!v);

  /** O que ficou resolvido no passo, numa frase. */
  const resolved = (entry: TimelineEntry): string => {
    const e = entry.event;
    switch (entry.kind) {
      case "opened":
        return k("opened", { n: r.quantity.toLocaleString(t.intl) });
      case "answer":
        return e?.canDo === "no"
          ? k("answerNo")
          : k(e?.onBehalf ? "answerYesOnBehalf" : "answerYes");
      case "proposal":
        return k("proposal");
      case "accept":
        return k("accept");
      case "counter":
        return k("counter");
      case "reject":
        return k("reject");
      case "message":
        return e?.documentId && !e.text ? k("file") : k("message");
      case "keep":
        return k("keep");
      case "terms":
        return k("terms");
      case "decided":
        return k(`decided.${entry.outcome ?? "approved"}`);
      case "product":
        return k(
          entry.outcome === "linked" ? "productLinked" : "productCreated",
        );
      case "showcase":
        return k("showcase");
      case "erp":
        return k("erp");
      case "sampling":
        return t(
          `sampling.timeline.${entry.outcome ?? "submit"}` as DictionaryKey,
        );
    }
  };

  const items: Array<{ at: string; node: ReactNode }> = entries.map((entry) => {
    const e = entry.event;
    const chips = e ? values(e) : [];
    const actor =
      actorName && entry.byUserId ? actorName(entry.byUserId) : null;
    const dot =
      entry.kind === "sampling"
        ? entry.outcome === "approve"
          ? "bg-emerald-600"
          : entry.outcome === "reject"
            ? "bg-red-600"
            : DOT.sampling
        : entry.kind === "decided"
          ? (DECIDED_DOT[entry.outcome ?? ""] ?? DOT.decided)
          : (DOT[entry.kind] ?? "bg-zinc-400");
    return {
      at: entry.at,
      node: (
        <li
          key={entry.key}
          className="relative pb-5 pl-6 last:pb-0"
          data-timeline-entry={entry.kind}
        >
          <span
            aria-hidden
            className={cx(
              "absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white",
              dot,
            )}
          />
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <time
              dateTime={entry.at}
              className="text-xs font-medium tabular-nums text-zinc-500"
            >
              {dateTime(entry.at, t)}
            </time>
            <span
              className={cx(
                "rounded-full px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
                entry.side === "wellmix"
                  ? "bg-sky-100 text-sky-800"
                  : "bg-amber-100 text-amber-900",
              )}
            >
              {t(`supplierRequests.negotiation.side.${entry.side}`)}
            </span>
          </div>
          {actor ? (
            <p
              className="text-[11px] italic leading-tight text-zinc-500"
              data-timeline-actor
            >
              {actor}
            </p>
          ) : null}
          {/* div, não p: o botão leva o modal (<dialog> com <h2>), que
                  não cabe num parágrafo; com o p, o navegador fechava o
                  parágrafo antes do modal e a hidratação falhava (o React
                  redesenhava a tela e o arquivo já escolhido da amostra se
                  perdia). */}
          <div className="mt-0.5 flex items-start justify-between gap-2 text-sm font-semibold text-zinc-900">
            <span>{resolved(entry)}</span>
            {answerDetail && entry.key === lastAnswerKey ? (
              <div className="shrink-0" data-timeline-answer-detail>
                {answerDetail}
              </div>
            ) : null}
          </div>
          {chips.length ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {chips.map((c) => (
                <span
                  key={c}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs tabular-nums text-zinc-700"
                >
                  {c}
                </span>
              ))}
            </div>
          ) : null}
          {e?.text ? (
            <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">
              {e.text}
            </p>
          ) : null}
          {entry.note ? (
            <p className="mt-1 text-sm text-zinc-700">{entry.note}</p>
          ) : null}
          {e?.documentId ? (
            <a
              href={`/api/files/${e.documentId}`}
              target="_blank"
              rel="noopener"
              className="mt-1 inline-block text-sm text-sky-700 underline"
              data-negotiation-file
            >
              {e.fileName ?? t("supplierRequests.negotiation.file")}
            </a>
          ) : null}
        </li>
      ),
    };
  });
  // A 1ª vez de cada login na tela e nos arquivos do produto, na ordem das
  // datas (a ordenação mantém a interação antes na mesma hora).
  for (const e of touches ?? [])
    items.push({
      at: e.at,
      node: <StepTouchHistoryItem key={`touch:${e.id}`} t={t} entry={e} />,
    });
  items.sort((a, b) => (a.at === b.at ? 0 : a.at < b.at ? -1 : 1));

  return (
    <Card title={k("title")}>
      <ol className="relative ml-2 border-l-2 border-zinc-200" data-timeline>
        {items.map((x) => x.node)}
      </ol>
    </Card>
  );
}
