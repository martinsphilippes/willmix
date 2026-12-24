import { orderItemCodes } from "@/lib/services/product-codes";
import { ItemCode } from "@/components/table-parts";
import { can } from "@/lib/auth/function-access";
import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { familyNameOf } from "@/lib/services/families";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Button,
  Card,
  DescriptionList,
  Input,
  PageHeader,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  formatDate,
} from "@/components/ui";
import { QuickDialog } from "@/components/quick-dialog";
import { DirectFileInput } from "@/components/sheet-file-input";
import {
  answerFreightBookingAction,
  cancelFreightBookingAction,
  declineFreightBookingAction,
  reviewFreightBookingAction,
  sendFreightBookingAction,
} from "@/app/app/actions/freight-booking";
import {
  FREIGHT_BOOKING_PATH,
  bookingDetail,
  logisticsAgents,
} from "@/lib/services/freight-booking";
import { bookingAnswerState } from "@/lib/freight-booking";
import { answerLabel, answerTone } from "../_answer";

/*
 * Uma Solicitação de Booking (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): o
 * essencial no alto, a ficha, a carga com a ocupação de cada container e os
 * pedidos com o booking de cada um. A Wellmix escolhe o agente e envia, ou
 * cancela; o agente responde o booking de todos os pedidos de uma vez, com o
 * navio e as datas, ou diz que não consegue reservar; a Wellmix valida ou
 * recusa.
 */

export default async function BookingRequestPage({
  params,
  searchParams,
}: PageProps<"/app/production/booking-requests/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${FREIGHT_BOOKING_PATH}/${id}`);
  const wellmix = isWellmix(user);
  const manages = can(user, "freightBooking.manage");
  if (!wellmix && user.role !== "logistics") notFound();
  requireScreen(user, wellmix ? "production" : "orders");
  const detail = await bookingDetail(user, id);
  if (!detail) notFound();
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? String(sp[k]) : "");
  const t = await getT();
  const tk = (k: string, vars?: Record<string, string>) =>
    t(k as DictionaryKey, vars);
  const { booking } = detail;
  // O código em cinza embaixo do nome dos produtos (P17).
  const codes = await orderItemCodes(booking.lines.map((l) => l.orderId));
  const agents =
    wellmix && booking.status === "draft" ? await logisticsAgents() : [];
  const num = (n: number | null | undefined, d = 2) =>
    typeof n === "number"
      ? n.toLocaleString(t.intl, { maximumFractionDigits: d })
      : "—";
  const s = detail.sheet;
  const sheetItems: Array<[string, string]> = [
    [
      t("freightBooking.sheet.orders"),
      s.orderNumbers.map((n) => `#${n}`).join(", ") || "—",
    ],
    [t("freightBooking.sheet.supplier"), s.supplierName ?? "—"],
    [t("freightBooking.sheet.address"), s.loadingAddress ?? "—"],
    [t("freightBooking.sheet.contact"), s.contactName ?? "—"],
    [
      t("freightBooking.sheet.reach"),
      [s.contactEmail, s.contactPhone].filter(Boolean).join(" / ") || "—",
    ],
    [
      t("freightBooking.sheet.incoterm"),
      [s.incoterm, s.namedPlace].filter(Boolean).join(" ") || "—",
    ],
    [
      t("freightBooking.sheet.commodity"),
      [await familyNameOf(booking.category, t.locale), s.commodity]
        .filter(Boolean)
        .join(": ") || "—",
    ],
    [
      t("freightBooking.sheet.inspection"),
      t(
        s.inspected
          ? "freightBooking.sheet.inspection.ok"
          : "freightBooking.sheet.inspection.no",
      ),
    ],
    [
      t("freightBooking.sheet.dangerous"),
      s.dangerousGoods === null
        ? "—"
        : t(s.dangerousGoods ? "freightBooking.yes" : "freightBooking.no"),
    ],
    [
      t("freightBooking.sheet.reference"),
      detail.answer ?? t("freightBooking.sheet.reference.none"),
    ],
  ];
  // O essencial para reservar, no alto (dono, 22/12/2026).
  const highlights: Array<[string, string]> = [
    [
      t("freightAnswer.route"),
      `${s.originPort ?? "—"} → ${s.destinationPort ?? "—"}`,
    ],
    [t("freightBooking.col.ready"), formatDate(s.cargoReadyAt, t)],
    ...(booking.mode === "sea"
      ? ([
          [
            t("freightBooking.col.containers"),
            s.containers ? `${s.containers} × ${s.containerCode ?? ""}` : "—",
          ],
        ] as Array<[string, string]>)
      : []),
    [t("freightBooking.sheet.gross"), num(s.grossKg, 0)],
    [t("freightBooking.sheet.cbm"), num(s.totalCbm)],
  ];
  const answer =
    booking.status === "sent"
      ? bookingAnswerState(detail.orders.map((o) => o.step?.status))
      : null;
  const rejected = detail.orders.find((o) => o.step?.status === "rejected");
  const voyage: Array<[string, string]> = booking.vessel
    ? [
        [
          t(
            booking.mode === "air"
              ? "freightAnswer.flight"
              : "freightAnswer.vessel",
          ),
          booking.vessel,
        ],
        [t("freightAnswer.etd"), formatDate(booking.vesselEtd, t)],
        [t("freightAnswer.eta"), formatDate(booking.vesselEta, t)],
        [t("freightAnswer.cutoff"), formatDate(booking.cargoCutoffAt, t)],
      ]
    : [];
  const done = get("done");
  const error = get("error");
  const submitted = detail.orders.some((o) => o.step?.status === "submitted");
  // O agente responde; sem agente na solicitação, a Wellmix responde.
  const canAnswer =
    (wellmix ? !booking.logisticsId : true) &&
    booking.status === "sent" &&
    detail.orders.some(
      (o) =>
        !o.step || o.step.status === "pending" || o.step.status === "rejected",
    );
  return (
    <div data-freight-booking-detail={booking.number}>
      <PageHeader
        title={t("freightBooking.detail.title", { n: String(booking.number) })}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {tk(`freightBooking.mode.${booking.mode}`)}
            </Badge>
            <Badge tone={answerTone(booking, answer, detail.overdue)}>
              {tk(answerLabel(booking, answer, !!rejected))}
            </Badge>
            {detail.dueAt ? (
              <span
                className={
                  detail.overdue
                    ? "text-sm font-medium text-red-700"
                    : "text-sm text-zinc-600"
                }
                data-freight-due=""
              >
                {t(
                  detail.overdue ? "freightAnswer.late" : "freightAnswer.due",
                  { date: formatDate(detail.dueAt, t) },
                )}
              </span>
            ) : null}
          </span>
        }
      />
      {done ? (
        <div className="mb-3">
          <Alert tone="success">{tk(`freightBooking.done.${done}`)}</Alert>
        </div>
      ) : null}
      {error ? (
        <div className="mb-3">
          <ActionError t={t}>
            {(() => {
              for (const k of [
                `freightBooking.error.${error}`,
                `importFlow.error.${error}`,
              ]) {
                const text = tk(k);
                if (text !== k) return text;
              }
              return t("freightBooking.error.generic");
            })()}
          </ActionError>
        </div>
      ) : null}
      {wellmix && booking.status === "draft" && booking.declinedAt ? (
        <div className="mb-3" data-freight-declined="">
          <Alert tone="warning">
            {t("freightAnswer.declinedNotice", {
              agent: detail.agentName ?? "—",
              date: formatDate(booking.declinedAt, t),
              reason: booking.declineReason ?? "—",
            })}
          </Alert>
        </div>
      ) : null}
      <dl
        className="mb-4 grid grid-cols-2 gap-4 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-3 lg:grid-cols-5"
        data-freight-highlights=""
      >
        {highlights.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {label}
            </dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-zinc-900">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* A ficha que vai ao agente de carga (dono, 22/12/2026). */}
          <Card
            title={t("freightBooking.sheet.title")}
            actions={
              <a
                href={`/api/freight-bookings/${booking.id}/sheet`}
                target="_blank"
                rel="noopener"
                className="text-sm font-medium text-brand-700 underline"
                data-freight-sheet-pdf=""
              >
                {t("freightBooking.sheet.pdf")}
              </a>
            }
          >
            <div data-freight-sheet="">
              <DescriptionList items={sheetItems} />
              {booking.notes ? (
                <div className="mt-3">
                  <Alert tone="warning">
                    <span className="font-semibold">
                      {t("freightBooking.sheet.instructions")}:{" "}
                    </span>
                    {booking.notes}
                  </Alert>
                </div>
              ) : null}
            </div>
            {detail.answerDocumentId ? (
              <p className="mt-3 text-sm">
                <a
                  href={`/api/files/${detail.answerDocumentId}`}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-brand-700 underline"
                  data-freight-document=""
                >
                  {t("freightBooking.detail.documentOpen")}
                </a>
              </p>
            ) : null}
          </Card>
          <Card title={t("freightAnswer.cargo")}>
            {booking.shares?.length ? (
              <div className="mb-3 flex flex-wrap gap-2" data-freight-shares="">
                {booking.shares.map((s, i) => (
                  <div
                    key={i}
                    className="w-24 rounded-md border border-zinc-200 bg-white p-1.5"
                  >
                    <div className="text-xs text-zinc-500">#{i + 1}</div>
                    <div className="h-2 overflow-hidden rounded bg-zinc-100">
                      <div
                        className="h-full bg-emerald-500"
                        style={{
                          width: `${Math.min(100, Math.round(s * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="text-xs font-semibold tabular-nums text-emerald-700">
                      {Math.round(s * 100)}%
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            <Table>
              <thead>
                <tr>
                  <Th>{t("freightBooking.col.order")}</Th>
                  <Th>{t("freightBooking.col.products")}</Th>
                  <Th className="text-right">
                    {t("freightBooking.col.cartons")}
                  </Th>
                  <Th className="text-right">{t("freightBooking.col.cbm")}</Th>
                </tr>
              </thead>
              <tbody>
                {booking.lines.map((l) => (
                  <tr key={`${l.orderId}:${l.itemId}`}>
                    <Td>#{l.orderCode ?? l.orderNumber}</Td>
                    <Td>
                      {l.name}
                      <ItemCode code={codes.get(l.itemId)} />
                    </Td>
                    <Td className="text-right tabular-nums">
                      {num(l.cartons, 0)}
                    </Td>
                    <Td className="text-right tabular-nums">{num(l.cbm, 3)}</Td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold" data-freight-total="">
                  <Td>{t("freightAnswer.total")}</Td>
                  <Td />
                  <Td className="text-right tabular-nums">
                    {num(
                      booking.lines.reduce((a, l) => a + (l.cartons ?? 0), 0),
                      0,
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {num(
                      booking.lines.reduce((a, l) => a + (l.cbm ?? 0), 0),
                      3,
                    )}
                  </Td>
                </tr>
              </tfoot>
            </Table>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title={t("freightBooking.detail.ordersTitle")}>
            {wellmix ? (
              <p className="mb-2 text-sm text-zinc-600">
                {t("freightBooking.col.agent")}: {detail.agentName ?? "—"}
                {booking.autoReason
                  ? ` · ${t("freightBooking.detail.auto", {
                      reason: tk(`freightBooking.reason.${booking.autoReason}`),
                    })}`
                  : ""}
              </p>
            ) : null}
            <ul className="space-y-1 text-sm" data-freight-orders="">
              {detail.orders.map((o) => (
                <li key={o.id} className="flex justify-between gap-2">
                  <a
                    href={
                      wellmix
                        ? `/app/flow/production/booking/${o.id}`
                        : `/app/orders/${o.id}`
                    }
                    className="font-medium hover:underline"
                  >
                    #{o.code}
                  </a>
                  <span
                    className="text-zinc-600"
                    data-freight-step={o.step?.status ?? "none"}
                  >
                    {o.step?.value ? `${o.step.value} · ` : ""}
                    {tk(`freightBooking.step.${o.step?.status ?? "none"}`, {
                      reason: o.step?.rejectReason ?? "—",
                    })}
                  </span>
                </li>
              ))}
            </ul>
            {voyage.length ? (
              <div
                className="mt-3 border-t border-zinc-100 pt-3"
                data-freight-voyage=""
              >
                <DescriptionList items={voyage} />
              </div>
            ) : null}
            {detail.allValidated ? (
              <div className="mt-3">
                <Alert tone="success">
                  {t("freightBooking.detail.allValidated")}
                </Alert>
              </div>
            ) : null}
          </Card>
          {manages && booking.status === "draft" ? (
            <Card title={t("freightBooking.detail.send")}>
              <form action={sendFreightBookingAction} className="space-y-2">
                <input type="hidden" name="id" value={booking.id} />
                {!booking.logisticsId ? (
                  <p className="text-sm text-amber-800">
                    {t("freightBooking.detail.noAgent")}
                  </p>
                ) : null}
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightBooking.agent")}
                  </span>
                  <Select
                    search
                    name="logisticsId"
                    defaultValue={booking.logisticsId ?? ""}
                  >
                    <option value="">{t("freightBooking.agent.choose")}</option>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </label>
                {booking.declinedAt ? (
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-zinc-700">
                      {t("freightBooking.sheet.ready")}
                    </span>
                    <Input
                      type="date"
                      name="cargoReadyAt"
                      required
                      defaultValue={booking.cargoReadyAt ?? ""}
                    />
                  </label>
                ) : null}
                <Button type="submit" data-freight-send="">
                  {t("freightBooking.detail.send")}
                </Button>
              </form>
            </Card>
          ) : null}
          {canAnswer ? (
            <Card title={t("freightBooking.detail.answer")}>
              {rejected?.step?.rejectReason ? (
                <div className="mb-3">
                  <Alert tone="warning">
                    {tk("freightBooking.step.rejected", {
                      reason: rejected.step.rejectReason,
                    })}
                  </Alert>
                </div>
              ) : null}
              <form action={answerFreightBookingAction} className="space-y-2">
                <input type="hidden" name="id" value={booking.id} />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightBooking.detail.answerField")}
                  </span>
                  <Input
                    name="value"
                    required
                    maxLength={120}
                    defaultValue={rejected ? (detail.answer ?? "") : ""}
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightBooking.detail.answerDate")}
                  </span>
                  <Input type="date" name="bookingDate" />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightBooking.detail.document")}
                  </span>
                  <DirectFileInput
                    name="file"
                    className="block w-full text-xs"
                    label={t("importFlow.file")}
                    uploadingLabel={t("requirement.file.uploading")}
                    failedLabel={t("requirement.file.failed")}
                    tooBigLabel={t("requirement.file.tooBig")}
                    chosenLabel={t("importFlow.fileReady")}
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t(
                      booking.mode === "air"
                        ? "freightAnswer.flight"
                        : "freightAnswer.vessel",
                    )}
                  </span>
                  <Input
                    name="vessel"
                    required
                    maxLength={200}
                    defaultValue={booking.vessel ?? ""}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["vesselEtd", "freightAnswer.etd", booking.vesselEtd],
                      ["vesselEta", "freightAnswer.eta", booking.vesselEta],
                    ] as const
                  ).map(([name, label, value]) => (
                    <label key={name} className="block text-sm">
                      <span className="mb-1 block font-medium text-zinc-700">
                        {t(label)}
                      </span>
                      <Input
                        type="date"
                        name={name}
                        required
                        defaultValue={value ?? ""}
                      />
                    </label>
                  ))}
                </div>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightAnswer.cutoffOptional")}
                  </span>
                  <Input
                    type="date"
                    name="cargoCutoffAt"
                    defaultValue={booking.cargoCutoffAt ?? ""}
                  />
                </label>
                <p className="text-xs text-zinc-600">
                  {t("freightBooking.detail.answerHint")}
                </p>
                <Button type="submit" data-freight-answer="">
                  {t("freightBooking.detail.answerSend")}
                </Button>
              </form>
              {!wellmix && !submitted && !detail.allValidated ? (
                <div className="mt-3 border-t border-zinc-100 pt-3">
                  <QuickDialog
                    label={t("freightAnswer.decline")}
                    title={t("freightAnswer.decline")}
                    closeLabel={t("internalTeam.panel.close")}
                    tone="danger"
                    data-freight-decline=""
                  >
                    <form
                      action={declineFreightBookingAction}
                      className="space-y-3"
                    >
                      <input type="hidden" name="id" value={booking.id} />
                      <p className="text-sm text-zinc-600">
                        {t("freightAnswer.declineHint")}
                      </p>
                      <label className="block text-sm">
                        <span className="mb-1 block font-medium text-zinc-700">
                          {t("freightAnswer.declineReason")}
                        </span>
                        <Textarea
                          name="declineReason"
                          required
                          minLength={3}
                          maxLength={1000}
                          rows={3}
                        />
                      </label>
                      <Button
                        type="submit"
                        variant="danger"
                        data-freight-decline-send=""
                      >
                        {t("freightAnswer.declineSend")}
                      </Button>
                    </form>
                  </QuickDialog>
                </div>
              ) : null}
            </Card>
          ) : null}
          {wellmix && submitted ? (
            <Card title={t("freightBooking.detail.review")}>
              {detail.answer ? (
                <p className="mb-2 text-sm">
                  {t("freightBooking.detail.answered", {
                    value: detail.answer,
                  })}
                </p>
              ) : null}
              <form action={reviewFreightBookingAction} className="mb-3">
                <input type="hidden" name="id" value={booking.id} />
                <input type="hidden" name="decision" value="validated" />
                <Button type="submit" data-freight-validate="">
                  {t("freightBooking.detail.validate")}
                </Button>
              </form>
              <form action={reviewFreightBookingAction} className="space-y-2">
                <input type="hidden" name="id" value={booking.id} />
                <input type="hidden" name="decision" value="rejected" />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightBooking.detail.rejectReason")}
                  </span>
                  <Input name="reason" required maxLength={1000} />
                </label>
                <Button type="submit" variant="danger">
                  {t("freightBooking.detail.reject")}
                </Button>
              </form>
            </Card>
          ) : null}
          {manages && booking.status !== "cancelled" && !detail.allSubmitted ? (
            <Card title={t("freightBooking.detail.cancel")}>
              <form action={cancelFreightBookingAction} className="space-y-2">
                <input type="hidden" name="id" value={booking.id} />
                <p className="text-xs text-zinc-600">
                  {t("freightBooking.detail.cancelHint")}
                </p>
                <Button type="submit" variant="danger" data-freight-cancel="">
                  {t("freightBooking.detail.cancel")}
                </Button>
              </form>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
