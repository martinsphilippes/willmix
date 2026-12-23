import { getStore, type Order, type User } from "@/lib/db";
import type { Translate } from "@/i18n";
import { brasiliaDay } from "@/lib/dates";
import { etdChangeView } from "@/lib/services/etd-change";
import {
  decideEtdChangeAction,
  requestEtdChangeAction,
} from "@/app/app/actions/production";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  Table,
  Td,
  Th,
  formatDate,
  rowClass,
} from "./ui";
import { SubmitButton } from "./submit-button";

/*
 * ETD do pedido (dono, 23/12/2026; docs/PRODUCTION.md, "Mudança do ETD"): a
 * data que vale para o pedido inteiro, o pedido de mudança (Supplier ou
 * Wellmix), a decisão da Diretoria de compras e o histórico.
 */
export async function EtdChangeCard({
  t,
  user,
  order,
  returnTo,
}: {
  t: Translate;
  user: User;
  order: Order;
  returnTo?: string;
}) {
  const view = await etdChangeView(user, order);
  if (!view) return null;
  const { track, pending } = view;
  const orderId = view.order.id;
  const last =
    track.etdRequestStatus === "rejected" ? (track.etdRequest ?? null) : null;
  const history = track.etdHistory ?? [];
  const ids = [
    ...new Set(
      [
        pending?.byUserId,
        ...history.flatMap((h) => [h.byUserId, h.approvedByUserId]),
      ].filter((x): x is string => !!x),
    ),
  ];
  const people = ids.length
    ? await getStore().list("users", { filter: { id: ids } })
    : [];
  const name = (id: string | null | undefined) =>
    people.find((u) => u.id === id)?.name ?? "—";
  const day = (iso: string | null | undefined) =>
    iso ? formatDate(iso, t) : "—";
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={orderId} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  return (
    <Card title={t("etdChange.title")}>
      <div id="etd" className="space-y-3" data-etd-change="">
        <p className="text-sm text-zinc-600">
          <strong className="text-zinc-900" data-etd-current="">
            ETD {day(track.etd)}
          </strong>
          {" · "}
          {t("etdChange.hint")}
        </p>
        {pending ? (
          <Alert tone="warning">
            <p data-etd-pending="">
              {t("etdChange.pending", {
                from: day(pending.from),
                to: day(pending.to),
                who: name(pending.byUserId),
              })}
            </p>
            <p className="mt-1">{pending.reason}</p>
          </Alert>
        ) : null}
        {last ? (
          <p className="text-sm text-zinc-600" data-etd-rejected="">
            {t("etdChange.rejected", {
              to: day(last.to),
              note: last.note ?? "—",
            })}
          </p>
        ) : null}
        {view.canDecide ? (
          <form
            action={decideEtdChangeAction}
            className="flex flex-wrap items-end gap-2"
            data-etd-decide=""
          >
            {hidden}
            <Field label={t("etdChange.note")}>
              <Input name="note" maxLength={1000} />
            </Field>
            <SubmitButton name="decision" value="approve">
              {t("etdChange.approve")}
            </SubmitButton>
            <SubmitButton name="decision" value="reject" variant="secondary">
              {t("etdChange.reject")}
            </SubmitButton>
          </form>
        ) : null}
        {view.canRequest ? (
          <form
            action={requestEtdChangeAction}
            className="flex flex-wrap items-end gap-2"
            data-etd-request=""
          >
            {hidden}
            <Field label={t("etdChange.new")}>
              <Input type="date" name="etd" min={brasiliaDay()} required />
            </Field>
            <Field label={t("etdChange.reason")}>
              <Input name="etdReason" maxLength={1000} required />
            </Field>
            <SubmitButton variant="secondary">
              {t("etdChange.request")}
            </SubmitButton>
          </form>
        ) : null}
        {!pending && !view.canRequest ? (
          <Badge tone="neutral">{t("etdChange.locked")}</Badge>
        ) : null}
        {history.length ? (
          <details>
            <summary className="cursor-pointer text-sm font-medium text-zinc-700">
              {t("production.etdHistory")} ({history.length})
            </summary>
            <div className="mt-2">
              <Table tools={false}>
                <thead>
                  <tr>
                    <Th>{t("production.col.from")}</Th>
                    <Th>{t("production.col.to")}</Th>
                    <Th>{t("production.col.who")}</Th>
                    <Th>{t("etdChange.approvedBy")}</Th>
                    <Th>{t("production.col.when")}</Th>
                    <Th>{t("production.col.reason")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h, i) => (
                    <tr key={i} className={rowClass}>
                      <Td className="whitespace-nowrap tabular-nums">
                        {day(h.from)}
                      </Td>
                      <Td className="whitespace-nowrap tabular-nums">
                        {day(h.to)}
                      </Td>
                      <Td className="whitespace-nowrap">{name(h.byUserId)}</Td>
                      <Td className="whitespace-nowrap">
                        {name(h.approvedByUserId)}
                      </Td>
                      <Td className="whitespace-nowrap tabular-nums">
                        {day(h.at)}
                      </Td>
                      <Td>{h.reason ?? "—"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </details>
        ) : null}
      </div>
    </Card>
  );
}
