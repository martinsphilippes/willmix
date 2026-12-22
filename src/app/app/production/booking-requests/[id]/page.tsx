import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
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
  Th,
  formatDate,
} from "@/components/ui";
import { DirectFileInput } from "@/components/sheet-file-input";
import {
  answerFreightBookingAction,
  cancelFreightBookingAction,
  reviewFreightBookingAction,
  sendFreightBookingAction,
} from "@/app/app/actions/freight-booking";
import {
  FREIGHT_BOOKING_PATH,
  bookingDetail,
  logisticsAgents,
} from "@/lib/services/freight-booking";

/*
 * Uma Solicitação de Booking (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): o
 * resumo (Supplier, porto, família, containers e a ocupação de cada um), os
 * produtos com as caixas e os pedidos com o booking de cada um. A Wellmix
 * escolhe o agente e envia, ou cancela; o agente responde o booking de
 * todos os pedidos de uma vez; a Wellmix valida ou recusa.
 */

export default async function BookingRequestPage({
  params,
  searchParams,
}: PageProps<"/app/production/booking-requests/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${FREIGHT_BOOKING_PATH}/${id}`);
  const wellmix = isWellmix(user);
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
    [t("freightBooking.sheet.ready"), formatDate(s.cargoReadyAt, t)],
    ...(booking.mode === "sea"
      ? ([
          [t("freightBooking.sheet.quantity"), num(s.containers, 0)],
          [
            t("freightBooking.sheet.type"),
            s.containerCode ? `${s.containerCode} - Standard` : "—",
          ],
        ] as Array<[string, string]>)
      : []),
    [
      t("freightBooking.sheet.commodity"),
      [
        booking.category
          ? tk(`freightBooking.category.${booking.category}`)
          : null,
        s.commodity,
      ]
        .filter(Boolean)
        .join(": ") || "—",
    ],
    [
      t("freightBooking.sheet.gross"),
      s.grossKg !== null && s.grossPerContainerKg !== null
        ? t("freightBooking.sheet.grossValue", {
            total: num(s.grossKg, 0),
            each: num(s.grossPerContainerKg, 0),
          })
        : num(s.grossKg),
    ],
    [t("freightBooking.sheet.cbm"), num(s.totalCbm, 3)],
    [t("freightBooking.sheet.pol"), s.originPort ?? "—"],
    [t("freightBooking.sheet.pod"), s.destinationPort ?? "—"],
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
    [t("freightBooking.sheet.instructions"), booking.notes ?? "—"],
  ];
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
            <Badge
              tone={
                booking.status === "sent"
                  ? "success"
                  : booking.status === "draft"
                    ? "warning"
                    : "neutral"
              }
            >
              {tk(`freightBooking.status.${booking.status}`)}
            </Badge>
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
          <Card title={t("freightBooking.detail.summary")}>
            <DescriptionList
              items={[
                [t("freightBooking.col.supplier"), detail.supplierName ?? "—"],
                [t("freightBooking.col.agent"), detail.agentName ?? "—"],
                ...(wellmix && booking.autoReason
                  ? ([
                      [
                        t("freightBooking.auto.title"),
                        t("freightBooking.detail.auto", {
                          reason: tk(
                            `freightBooking.reason.${booking.autoReason}`,
                          ),
                        }),
                      ],
                    ] as Array<[string, string]>)
                  : []),
              ]}
            />
            {booking.shares?.length ? (
              <div className="mt-3 flex flex-wrap gap-2" data-freight-shares="">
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
          </Card>
          <Card title={t("freightBooking.detail.lines")}>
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
                    <Td>#{l.orderNumber}</Td>
                    <Td>{l.name}</Td>
                    <Td className="text-right tabular-nums">
                      {num(l.cartons, 0)}
                    </Td>
                    <Td className="text-right tabular-nums">{num(l.cbm, 3)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title={t("freightBooking.detail.ordersTitle")}>
            <ul className="space-y-1 text-sm" data-freight-orders="">
              {detail.orders.map((o) => (
                <li key={o.id} className="flex justify-between gap-2">
                  <a
                    href={`/app/flow/production/booking/${o.id}`}
                    className="font-medium hover:underline"
                  >
                    #{o.number}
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
            {detail.allValidated ? (
              <div className="mt-3">
                <Alert tone="success">
                  {t("freightBooking.detail.allValidated")}
                </Alert>
              </div>
            ) : null}
          </Card>
          {wellmix && booking.status === "draft" ? (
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
                <Button type="submit" data-freight-send="">
                  {t("freightBooking.detail.send")}
                </Button>
              </form>
            </Card>
          ) : null}
          {canAnswer ? (
            <Card title={t("freightBooking.detail.answer")}>
              <form action={answerFreightBookingAction} className="space-y-2">
                <input type="hidden" name="id" value={booking.id} />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    {t("freightBooking.detail.answerField")}
                  </span>
                  <Input name="value" required maxLength={120} />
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
                <p className="text-xs text-zinc-600">
                  {t("freightBooking.detail.answerHint")}
                </p>
                <Button type="submit" data-freight-answer="">
                  {t("freightBooking.detail.answerSend")}
                </Button>
              </form>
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
          {wellmix && booking.status !== "cancelled" && !detail.allSubmitted ? (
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
