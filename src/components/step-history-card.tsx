import type { Translate } from "@/i18n";
import { requirementLabel } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type {
  StepHistoryAction,
  StepHistoryEntry,
} from "@/lib/services/step-history";
import { Badge, Card, intlOf } from "./ui";

/*
 * Histórico do passo na coluna da direita, acima da conversa (dono,
 * 17/12/2026, passo Embalagem): os eventos dos itens do passo, do mais
 * recente ao mais antigo. No pedido, de todos os produtos (cada linha diz o
 * produto); no produto aberto, só os dele. Os mais recentes à vista e o
 * resto em "Ver todos".
 */

const SHOWN = 12;

const TONE: Record<
  StepHistoryAction,
  "success" | "danger" | "neutral" | "info" | "warning"
> = {
  submit: "info",
  approve: "success",
  reject: "danger",
  clear: "warning",
  reopen: "warning",
  auto: "neutral",
};

export function StepHistoryCard({
  t,
  entries,
  products,
  lanes,
  focus,
}: {
  t: Translate;
  entries: readonly StepHistoryEntry[];
  /** Posição e nome de cada produto do pedido (pelo item do pedido). */
  products: ReadonlyMap<string, { seq: number; name: string }>;
  /** As raias do passo (o nome curto da coluna). */
  lanes: readonly string[];
  /** Produto aberto: sem repetir o produto em cada linha. */
  focus: boolean;
}) {
  const when = (at: string) =>
    new Date(at).toLocaleString(intlOf(t.intl), {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  const what = (e: StepHistoryEntry) =>
    lanes.includes(e.lane)
      ? t(`stepProducts.lane.${e.lane}` as DictionaryKey)
      : requirementLabel(t, e.requirement);
  const line = (e: StepHistoryEntry) => {
    const product = e.itemId ? products.get(e.itemId) : null;
    return (
      <li
        key={e.id}
        className="border-b border-zinc-100 py-1.5 last:border-b-0"
        data-step-history-entry={e.action}
        data-step-history-lane={e.lane}
      >
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <Badge tone={TONE[e.action]}>
            {t(`stepHistory.action.${e.action}` as DictionaryKey)}
          </Badge>
          <span className="text-xs font-medium text-zinc-900">{what(e)}</span>
          {e.value !== null ? (
            <span className="text-xs tabular-nums text-zinc-700">
              ·{" "}
              {Number.isFinite(Number(e.value))
                ? Number(e.value).toLocaleString(t.intl)
                : e.value}
            </span>
          ) : null}
        </div>
        {!focus && product ? (
          <div className="truncate text-xs text-zinc-600" title={product.name}>
            {t("stepProducts.focus", {
              n: String(product.seq),
              name: product.name,
            })}
          </div>
        ) : null}
        <div className="text-[11px] text-zinc-500">
          {when(e.at)} · {e.byName ?? t("stepHistory.system")}
        </div>
      </li>
    );
  };
  return (
    <Card title={t("stepHistory.title")}>
      <div data-step-history={entries.length}>
        <p className="mb-1 text-xs text-zinc-500">
          {t(focus ? "stepHistory.hint.product" : "stepHistory.hint.order")}
        </p>
        {entries.length ? (
          <>
            <ul>{entries.slice(0, SHOWN).map(line)}</ul>
            {entries.length > SHOWN ? (
              <details className="mt-1" data-step-history-more>
                <summary className="cursor-pointer text-xs font-medium text-brand-700">
                  {t("stepHistory.more", { n: String(entries.length) })}
                </summary>
                <ul className="max-h-96 overflow-y-auto">
                  {entries.slice(SHOWN).map(line)}
                </ul>
              </details>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-zinc-500">{t("stepHistory.empty")}</p>
        )}
      </div>
    </Card>
  );
}
