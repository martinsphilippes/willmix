import { notFound, redirect } from "next/navigation";
import { ActionError } from "@/components/action-error";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Badge,
  Card,
  DescriptionList,
  Input,
  PageHeader,
  Textarea,
  TextLink,
  formatDate,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { answerFreightAdvanceAction } from "@/app/app/actions/freight-booking";
import { brasiliaDay } from "@/lib/dates";
import { advancesFor } from "@/lib/services/freight-closing";
import { ItemLayout } from "@/components/item-layout";
import { orderItemSide } from "@/components/item-side";
import { getStore } from "@/lib/db";

/*
 * Adiantar a produção (dono, 22/12/2026; docs/FREIGHT_BOOKING.md): o
 * Supplier diz se o pedido fica pronto até o novo ETD para completar outro
 * container do booking. No Sim, ele marca a nova data de inspeção.
 */
export default async function AdvancePage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]/advance">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const { id } = await params;
  const { error } = await searchParams;
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(id)) notFound();
  const [ask] = await advancesFor(user, { orderId: id });
  if (!ask) notFound();
  const t = await getT();
  const errorKey =
    `freightBooking.error.${typeof error === "string" ? error : ""}` as DictionaryKey;
  const date = formatDate(ask.requestedEtd, t);
  const n = String(ask.orderNumber);
  const today = brasiliaDay();
  const order = await getStore().get("orders", ask.orderId);
  return (
    <div data-freight-advance={ask.status}>
      <PageHeader
        title={t("freightAdvance.title", { n })}
        subtitle={
          <Badge
            tone={
              ask.status === "pending"
                ? "warning"
                : ask.status === "accepted"
                  ? "success"
                  : "neutral"
            }
          >
            {t(`freightAdvance.status.${ask.status}` as DictionaryKey)}
          </Badge>
        }
      />
      <ItemLayout
        name="advance"
        side={
          order
            ? await orderItemSide({
                t,
                user,
                order,
                screen: "advance",
                stepId: "production/inspection",
                stepLabel: t("freightAdvance.title", { n }),
                returnTo: `/app/orders/${order.id}/advance`,
              })
            : null
        }
      >
        {error ? (
          <div className="mb-3">
            <ActionError t={t}>
              {t(errorKey) !== errorKey
                ? t(errorKey)
                : t("freightBooking.error.generic")}
            </ActionError>
          </div>
        ) : null}
        <div className="space-y-4">
          <Card>
            <p className="mb-3 text-sm">
              {t("freightAdvance.intro", { date })}
            </p>
            <DescriptionList
              items={[
                [t("freightAdvance.current"), formatDate(ask.previousEtd, t)],
                [t("freightAdvance.requested"), date],
                [t("freightAdvance.address"), ask.loadingAddress ?? "—"],
                [t("freightAdvance.due"), formatDate(ask.dueAt, t)],
                ...(ask.note
                  ? ([[t("freightAdvance.note"), ask.note]] as Array<
                      [string, string]
                    >)
                  : []),
              ]}
            />
            {ask.status === "accepted" && ask.inspectionAt ? (
              <p className="mt-3 text-sm">
                {t("freightAdvance.answered", {
                  date: formatDate(ask.inspectionAt, t),
                })}{" "}
                <TextLink
                  href={`/app/flow/production/inspection/${ask.orderId}`}
                >
                  {t("freightAdvance.inspectionLink")}
                </TextLink>
              </p>
            ) : null}
          </Card>
          {ask.status === "pending" && user.role === "supplier" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Card title={t("freightAdvance.yes")}>
                <form action={answerFreightAdvanceAction} className="space-y-3">
                  <input type="hidden" name="id" value={ask.id} />
                  <input type="hidden" name="orderId" value={ask.orderId} />
                  <input type="hidden" name="answer" value="yes" />
                  <p className="text-xs text-zinc-600">
                    {t("freightAdvance.yesHint", { date })}
                  </p>
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-zinc-700">
                      {t("freightAdvance.inspectionAt")}
                    </span>
                    <Input
                      type="date"
                      name="inspectionAt"
                      required
                      min={today}
                      max={ask.requestedEtd}
                      data-advance-date
                    />
                  </label>
                  <SubmitButton data-advance-yes>
                    {t("freightAdvance.yes")}
                  </SubmitButton>
                </form>
              </Card>
              <Card title={t("freightAdvance.no")}>
                <form action={answerFreightAdvanceAction} className="space-y-3">
                  <input type="hidden" name="id" value={ask.id} />
                  <input type="hidden" name="orderId" value={ask.orderId} />
                  <input type="hidden" name="answer" value="no" />
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-zinc-700">
                      {t("freightAdvance.note")}
                    </span>
                    <Textarea name="note" rows={3} maxLength={1000} />
                  </label>
                  <SubmitButton variant="secondary" data-advance-no>
                    {t("freightAdvance.no")}
                  </SubmitButton>
                </form>
              </Card>
            </div>
          ) : null}
        </div>
      </ItemLayout>
    </div>
  );
}
