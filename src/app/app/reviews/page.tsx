import { ActionError } from "@/components/action-error";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getStore, REVIEW_STATUSES, type ReviewStatus } from "@/lib/db";
import { indexBy, listByIds } from "@/lib/db/lookup";
import { getT } from "@/i18n/server";
import type { Translate } from "@/i18n";
import { fallbackError } from "@/i18n/error-text";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Badge,
  Empty,
  Input,
  OpenLink,
  PageHeader,
  TextLink,
  formatDate,
} from "@/components/ui";
import { orderHeadText } from "@/components/order-standard-cells";
import {
  CompletionBar,
  SlaText,
  TurnBadge,
} from "@/components/situation-cells";
import { completion } from "@/lib/completion";
import { activityDueAt } from "@/lib/activity-due";
import { dueSla } from "@/lib/due";
import { activityDays } from "@/lib/services/activity-due";
import { partyOfRole, type TurnParty } from "@/lib/turn";
import { LinkTabs } from "@/components/link-tabs";
import { SubmitButton } from "@/components/submit-button";
import { decideReviewAction } from "../actions/reviews";
import { ChatOpenButton } from "@/components/chat-open-button";
import { stepTouchTime } from "@/components/step-touch-cells";
import {
  recordStepDeskAccess,
  stepTouchCells,
} from "@/lib/services/step-touch";

/** Regra traduzida quando conhecida; senão o código da regra. */
function ruleLabel(t: Translate, rule: string) {
  const key = `reviews.rule.${rule}` as DictionaryKey;
  const text = t(key);
  return text === key ? rule : text;
}

function errorMessage(t: Translate, code: string | string[] | undefined) {
  if (typeof code !== "string" || !code) return null;
  const key = `reviews.error.${code}` as DictionaryKey;
  const text = t(key);
  return text === key ? fallbackError(t, code) : text;
}

/** Fila "itens para revisão" (Wellmix): abertos por padrão; histórico por filtro. */
export default async function ReviewsPage({
  searchParams,
}: PageProps<"/app/reviews">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "reviews");
  const { status: statusParam, error } = await searchParams;
  const status: ReviewStatus =
    typeof statusParam === "string" &&
    (REVIEW_STATUSES as readonly string[]).includes(statusParam)
      ? (statusParam as ReviewStatus)
      : "open";
  const t = await getT();
  const days = await activityDays();
  const store = getStore();
  const [all, containers, users] = await Promise.all([
    store.list("review_items", { orderBy: "createdAt", direction: "desc" }),
    store.list("containers"),
    store.list("users"),
  ]);
  // Só os pedidos dos itens (auditoria de performance, 14/11/2026: antes, a
  // tabela inteira de pedidos, 16 mil com o histórico do Sankhya, e uma busca
  // nela por item).
  const orderById = indexBy(
    await listByIds(
      store,
      "orders",
      all.map((r) => r.orderId ?? r.entityId),
    ),
    "id",
  );
  // Item aberto de pedido cancelado (antes de o cancelamento descartar a
  // fila sozinho) aparece como descartado: não é mais trabalho a fazer.
  const orderOf = (r: (typeof all)[number]) =>
    orderById.get(r.orderId ?? (r.entity === "order" ? r.entityId : "")) ??
    null;
  const shown = all.map((r) =>
    r.status === "open" && orderOf(r)?.status === "CANCELLED"
      ? { ...r, status: "dismissed" as const }
      : r,
  );
  const items = shown.filter((r) => r.status === status);
  const counts = Object.fromEntries(
    REVIEW_STATUSES.map((s) => [s, shown.filter((r) => r.status === s).length]),
  ) as Record<ReviewStatus, number>;
  const entityLabel = (r: (typeof all)[number]) => {
    if (r.entity === "container") {
      const c = containers.find((x) => x.id === r.entityId);
      return `${t("reviews.entity.container")} ${c?.code ?? r.entityId}`;
    }
    const order = orderById.get(r.orderId ?? r.entityId) ?? null;
    return order
      ? t("orders.number", { number: order.number })
      : `${t("reviews.entity.order")} ${r.entityId}`;
  };
  const turnOf = (r: (typeof all)[number]): TurnParty | null =>
    r.status !== "open"
      ? null
      : ((r.responsibleRole && partyOfRole(r.responsibleRole)) ?? "wellmix");
  const reviewDue = (r: (typeof all)[number]) =>
    activityDueAt("review", r.createdAt, days);
  const userName = (id: string | null) =>
    users.find((u) => u.id === id)?.name ?? "—";
  const errorText = errorMessage(t, error);
  // 1º acesso e 1º download (dono, 17/12/2026; docs/STEP_TOUCHES.md): a fila
  // é a tela onde cada item aberto se resolve (a mesa grava a 1ª vez de quem
  // vê em cada um), e cada cartão mostra as duas datas.
  if (status === "open")
    recordStepDeskAccess(
      user,
      "review",
      items.map((r) => ({
        stepId: "order/review",
        subject: "review_item" as const,
        subjectId: r.id,
        itemId: null,
      })),
    );
  const touches = await stepTouchCells({
    user,
    subject: "review_item",
    subjectIds: items.map((r) => r.id),
    stepIds: ["order/review"],
  }).catch(() => null);
  const touchText = (v: { at: string; name: string | null } | null) =>
    v ? (
      <time
        dateTime={v.at}
        title={v.name ? t("stepTouch.by", { name: v.name }) : undefined}
      >
        {stepTouchTime(v.at, t)}
      </time>
    ) : (
      "—"
    );

  return (
    <>
      <PageHeader title={t("reviews.title")} subtitle={t("reviews.subtitle")} />
      <ActionError t={t}>{errorText}</ActionError>

      <LinkTabs
        label={t("common.status")}
        className="mt-3"
        tabs={REVIEW_STATUSES.map((s) => ({
          id: s,
          href: `/app/reviews?status=${s}`,
          count: counts[s],
          active: s === status,
          label: t(`reviews.filter.${s}`),
        }))}
      />

      {items.length === 0 ? (
        <Empty>
          {status === "open" ? t("reviews.none.open") : t("reviews.none")}
        </Empty>
      ) : (
        /* Dois itens por linha em telas grandes: menos rolagem na fila. */
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {items.map((r) => (
            <li
              key={r.id}
              className="min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm shadow-zinc-900/[0.03] sm:p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        r.status === "open"
                          ? r.rule.startsWith("inspection.")
                            ? "danger"
                            : "warning"
                          : r.status === "resolved"
                            ? "success"
                            : "neutral"
                      }
                    >
                      {ruleLabel(t, r.rule)}
                    </Badge>
                    {r.status !== "open" ? (
                      <Badge
                        tone={r.status === "resolved" ? "success" : "neutral"}
                      >
                        {t(`reviews.status.${r.status}`)}
                      </Badge>
                    ) : null}
                    {r.link ? (
                      <TextLink
                        href={r.link}
                        className="text-sm font-semibold text-zinc-900 no-underline hover:underline"
                      >
                        {entityLabel(r)}
                      </TextLink>
                    ) : (
                      <span className="text-sm font-semibold text-zinc-900">
                        {entityLabel(r)}
                      </span>
                    )}
                    {orderOf(r)?.status === "CANCELLED" ? (
                      <Badge tone="danger">{t("stage.CANCELLED")}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-sm text-zinc-800">{r.problem}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {t("reviews.openedAt", {
                      date: formatDate(r.createdAt, t),
                    })}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1">
                  {r.link ? (
                    <OpenLink href={r.link} label={t("tasks.open")} />
                  ) : null}
                  {orderOf(r) ? (
                    <ChatOpenButton
                      target={{ orderId: orderOf(r)!.id }}
                      label={t("chat.open")}
                    />
                  ) : null}
                </span>
              </div>

              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    {t("reviews.expected")}
                  </dt>
                  <dd className="mt-0.5 text-zinc-900">{r.expected ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    {t("reviews.found")}
                  </dt>
                  <dd className="mt-0.5 font-medium text-zinc-900">
                    {r.found ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    {t("common.responsible")}
                  </dt>
                  <dd className="mt-0.5 text-zinc-900">
                    {r.responsibleRole ? t(`role.${r.responsibleRole}`) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    {t("reviews.action")}
                  </dt>
                  <dd className="mt-0.5 text-zinc-900">{r.action ?? "—"}</dd>
                </div>
                {/* Com quem está, prazo e completude, como nas tabelas de
                    nível 1 (docs/ORDER_TABLES.md): quem corrige. */}
                <div>
                  <dt
                    className="text-xs font-semibold uppercase tracking-wide text-zinc-500"
                    title={t("orderTable.head.status.hint")}
                  >
                    {orderHeadText(t, "status")}
                  </dt>
                  <dd
                    className="mt-0.5 text-zinc-900"
                    data-row-turn={turnOf(r) ?? "none"}
                  >
                    <TurnBadge t={t} party={turnOf(r)} href={r.link} />
                  </dd>
                </div>
                <div>
                  <dt
                    className="text-xs font-semibold uppercase tracking-wide text-zinc-500"
                    title={t("orderTable.head.deadline.hint")}
                  >
                    {orderHeadText(t, "sla")}
                  </dt>
                  <dd
                    className="mt-0.5 text-zinc-900"
                    data-row-sla={
                      r.status === "open" ? dueSla(reviewDue(r)).state : "done"
                    }
                  >
                    {r.status === "open" ? (
                      <SlaText t={t} dueAt={reviewDue(r)} />
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div>
                  <dt
                    className="text-xs font-semibold uppercase tracking-wide text-zinc-500"
                    title={t("orderTable.head.completion.hint")}
                  >
                    {orderHeadText(t, "completion")}
                  </dt>
                  <dd
                    className="mt-0.5 text-zinc-900"
                    data-row-completion={r.status === "open" ? 0 : 100}
                  >
                    <CompletionBar
                      c={completion(r.status === "open" ? 0 : 1, 1)}
                    />
                  </dd>
                </div>
                <div>
                  <dt
                    className="text-xs font-semibold uppercase tracking-wide text-zinc-500"
                    title={t("stepTouch.col.access.hint")}
                  >
                    {t("stepTouch.col.access")}
                  </dt>
                  <dd
                    className="mt-0.5 tabular-nums text-zinc-900"
                    data-step-touch="access"
                  >
                    {touchText(touches?.get(r.id)?.access ?? null)}
                  </dd>
                </div>
                <div>
                  <dt
                    className="text-xs font-semibold uppercase tracking-wide text-zinc-500"
                    title={t("stepTouch.col.download.hint")}
                  >
                    {t("stepTouch.col.download")}
                  </dt>
                  <dd
                    className="mt-0.5 tabular-nums text-zinc-900"
                    data-step-touch="download"
                  >
                    {touchText(touches?.get(r.id)?.download ?? null)}
                  </dd>
                </div>
              </dl>

              {r.status === "open" ? (
                <form
                  action={decideReviewAction}
                  className="mt-3 flex flex-col gap-2 border-t border-zinc-100 pt-3 sm:flex-row sm:items-center"
                >
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="status" value={status} />
                  <Input
                    name="note"
                    maxLength={2000}
                    placeholder={t("reviews.noteHint")}
                    aria-label={t("common.note")}
                    className="py-2 text-base sm:flex-1 sm:py-1 sm:text-[13px]"
                  />
                  <div className="flex gap-2">
                    <SubmitButton
                      name="decision"
                      value="resolved"
                      className="flex-1 py-2 sm:flex-none sm:py-1.5"
                    >
                      {t("reviews.resolve")}
                    </SubmitButton>
                    <SubmitButton
                      name="decision"
                      value="dismissed"
                      variant="secondary"
                      className="flex-1 py-2 sm:flex-none sm:py-1.5"
                    >
                      {t("reviews.dismiss")}
                    </SubmitButton>
                  </div>
                </form>
              ) : (
                <p className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-600">
                  {t("reviews.decidedBy", {
                    name: userName(r.resolvedByUserId),
                    date: formatDate(r.resolvedAt, t),
                  })}
                  {r.resolutionNote ? ` · ${r.resolutionNote}` : ""}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
