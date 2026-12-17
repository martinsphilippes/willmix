import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import {
  ORDER_ACCESS_FIELDS,
  canSeeSupplier,
  canViewOrder,
  isWellmix,
} from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { getSettings } from "@/lib/settings";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  CALENDAR_KINDS,
  calendarEvents,
  certCalendarEvents,
  calendarKindFilter,
  calendarMonth,
  deliveryContainers,
  monthWeeks,
  shiftMonth,
  type CalendarEvent,
  type CalendarState,
} from "@/lib/purchase-calendar";
import { Card, PageHeader, cx } from "@/components/ui";
import { OrdersViewToggle } from "@/components/orders-view-toggle";
import { FLOW_ORDERS_HREF, usesFlowOrders } from "@/lib/flow";
import { QuickDialog } from "@/components/quick-dialog";
import { CellText } from "@/components/cell-text";

/*
 * Programação de compra em calendário (dono, 04/12/2026;
 * docs/PURCHASE_SCHEDULE.md, "Calendário da programação"): cada entrega no
 * dia dela, com o dia combinado, o embarque, a chegada ao porto e a chegada
 * na Wellmix, e o filtro para ver só uma dessas datas. A Wellmix vê todos os
 * pedidos; quem é de fora, os que já vê em Pedidos (canViewOrder), sem preço.
 * Só leitura.
 */

/** Hoje em Brasília (AAAA-MM-DD). */
const brazilToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );

const STATE_STYLE: Record<CalendarState, string> = {
  planned: "border-sky-300 bg-sky-50 text-sky-900",
  waiting: "border-amber-300 bg-amber-50 text-amber-900",
  started: "border-emerald-300 bg-emerald-50 text-emerald-900",
  late: "border-red-300 bg-red-50 text-red-900",
  done: "border-zinc-200 bg-zinc-50 text-zinc-500",
};

/** Quantas datas cabem na célula do dia; o resto vai para o modal do dia. */
const DAY_LIMIT = 5;

const KIND_MARK: Record<CalendarEvent["kind"], string> = {
  delivery: "●",
  etd: "↗",
  eta: "⚓",
  wellmix: "⌂",
  cert: "◆",
};

export default async function OrdersCalendarPage({
  searchParams,
}: PageProps<"/app/orders/calendar">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const t = await getT();
  const params = await searchParams;
  const today = brazilToday();
  const month = calendarMonth(params.m, today);
  const kind = calendarKindFilter(params.k);
  const store = getStore();

  const orders = (
    await listColumns(store, "orders", [
      ...ORDER_ACCESS_FIELDS,
      "number",
      "status",
      "parentOrderId",
      "held",
      "purchaseRounds",
      "importTerms",
      "sankhyaRefs",
    ])
  ).filter((o) => canViewOrder(user, o));
  const weeks = monthWeeks(month);
  const first = weeks[0][0];
  const last = weeks.at(-1)!.at(-1)!;
  // Agenda da certificação (dono, 04/12/2026, H05): os compromissos dos
  // pedidos que o login vê e cuja agenda ele abre.
  const { certAgendaForOrders } = await import("@/lib/services/cert-agenda");
  const certRows = await certAgendaForOrders(user, orders).catch(() => []);
  const events = [
    ...calendarEvents(orders, today),
    ...certCalendarEvents(
      certRows,
      new Map(orders.map((o) => [o.id, o])),
      today,
    ),
  ].filter(
    (e) =>
      e.date >= first && e.date <= last && (kind === "all" || e.kind === kind),
  );
  const inMonth = events.filter((e) => e.date.startsWith(month));

  // Fornecedor (quem pode ver) e containers de cada entrega, só do que
  // aparece na tela.
  const showSupplier = canSeeSupplier(user) && user.role !== "supplier";
  const [suppliers, products, settings] = await Promise.all([
    showSupplier
      ? listByIds(store, "parties", [
          ...new Set(events.map((e) => e.supplierId)),
        ])
      : Promise.resolve([]),
    listByIds(store, "products", [
      ...new Set(events.flatMap((e) => e.items.map((i) => i.productId))),
    ]),
    getSettings(),
  ]);
  const supplierName = new Map(suppliers.map((p) => [p.id, p.name]));
  const packing = new Map(
    products.map((p) => [
      p.id,
      { masterBoxQty: p.masterBoxQty ?? null, cbm: p.cbm ?? null },
    ]),
  );
  const reference =
    [...settings.containerTypes].sort(
      (a, b) => b.capacityCbm - a.capacityCbm,
    )[0] ?? null;
  const containersOf = (e: CalendarEvent) =>
    deliveryContainers(e.items, packing, reference?.capacityCbm ?? null);

  const num = (n: number) => n.toLocaleString(t.intl);
  const href = (m: string, k: string) =>
    `/app/orders/calendar?m=${m}${k === "all" ? "" : `&k=${k}`}`;
  const monthLabel = new Date(`${month}-01T12:00:00Z`).toLocaleDateString(
    t.intl,
    { month: "long", year: "numeric", timeZone: "UTC" },
  );
  const weekdays = weeks[0].map((d) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString(t.intl, {
      weekday: "short",
      timeZone: "UTC",
    }),
  );
  const dayLabel = (d: string) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString(t.intl, {
      weekday: "long",
      day: "2-digit",
      month: "long",
      timeZone: "UTC",
    });
  const kindLabel = (k: CalendarEvent["kind"]) =>
    t(`purchaseCalendar.kind.${k}` as DictionaryKey);
  const stateLabel = (s: CalendarState) =>
    t(`purchaseCalendar.state.${s}` as DictionaryKey);
  // O compromisso da certificação abre o pedido no passo Certificação.
  const eventHref = (e: CalendarEvent) =>
    e.kind === "cert"
      ? `/app/flow/order/certification/${e.orderId}#cert-agenda`
      : `/app/orders/${e.orderId}`;
  const label = (e: CalendarEvent) =>
    `#${e.orderNumber}${e.round ? ` · ${e.round}/${e.rounds}` : ""}${
      e.cert
        ? ` · ${t(`certAgenda.kind.${e.cert.kind}` as DictionaryKey)}${e.cert.time ? ` ${e.cert.time}` : ""}`
        : ""
    }`;
  const title = (e: CalendarEvent) => {
    const containers = containersOf(e);
    return [
      `${kindLabel(e.kind)}: ${label(e)}`,
      showSupplier ? supplierName.get(e.supplierId) : null,
      e.pieces !== null
        ? t("purchaseCalendar.pieces", { n: num(e.pieces) })
        : null,
      containers !== null
        ? t("purchaseCalendar.containers", {
            n: num(containers),
            type: reference?.code ?? "",
          })
        : null,
      stateLabel(e.state),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  return (
    <>
      <PageHeader
        t={t}
        title={t("orders.title")}
        subtitle={t("purchaseCalendar.subtitle")}
        actions={
          <OrdersViewToggle
            view="calendar"
            t={t}
            listHref={
              usesFlowOrders(user, isWellmix(user))
                ? FLOW_ORDERS_HREF
                : "/app/orders"
            }
          />
        }
      />
      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link
              href={href(shiftMonth(month, -1), kind)}
              className="rounded-md border border-zinc-200 px-2 py-1 text-sm hover:bg-zinc-50"
              aria-label={t("purchaseCalendar.prev")}
              data-calendar-prev
            >
              ‹
            </Link>
            <h2
              className="min-w-40 text-center text-base font-semibold capitalize text-zinc-900"
              data-calendar-month={month}
            >
              {monthLabel}
            </h2>
            <Link
              href={href(shiftMonth(month, 1), kind)}
              className="rounded-md border border-zinc-200 px-2 py-1 text-sm hover:bg-zinc-50"
              aria-label={t("purchaseCalendar.next")}
              data-calendar-next
            >
              ›
            </Link>
            {month !== today.slice(0, 7) ? (
              <Link
                href={href(today.slice(0, 7), kind)}
                className="ml-1 text-xs font-medium text-brand-700 hover:underline"
              >
                {t("purchaseCalendar.today")}
              </Link>
            ) : null}
          </div>
          <div
            role="group"
            aria-label={t("purchaseCalendar.filter")}
            className="flex flex-wrap gap-1 text-xs"
          >
            {(["all", ...CALENDAR_KINDS] as const).map((k) => (
              <Link
                key={k}
                href={href(month, k)}
                aria-current={kind === k ? "true" : undefined}
                className={cx(
                  "rounded-full border px-2.5 py-1 font-medium",
                  kind === k
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-zinc-200 text-zinc-600 hover:bg-zinc-50",
                )}
                data-calendar-kind={k}
              >
                {k === "all"
                  ? t("purchaseCalendar.kind.all")
                  : `${KIND_MARK[k]} ${kindLabel(k)}`}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-zinc-600">
          {(Object.keys(STATE_STYLE) as CalendarState[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span
                className={cx(
                  "inline-block size-3 rounded border",
                  STATE_STYLE[s],
                )}
              />
              {stateLabel(s)}
            </span>
          ))}
        </div>
      </Card>

      <div className="overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-7 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 gap-px">
          {weekdays.map((w) => (
            <div
              key={w}
              className="bg-zinc-50 px-2 py-1 text-center text-[11px] font-semibold uppercase text-zinc-500"
            >
              {w}
            </div>
          ))}
          {weeks.flat().map((d) => {
            const list = byDay.get(d) ?? [];
            const out = !d.startsWith(month);
            return (
              <div
                key={d}
                className={cx(
                  "min-h-24 bg-white p-1.5",
                  out && "bg-zinc-50/70",
                )}
                data-calendar-day={d}
              >
                <div
                  className={cx(
                    "mb-1 text-right text-xs",
                    d === today
                      ? "font-bold text-brand-700"
                      : out
                        ? "text-zinc-400"
                        : "text-zinc-600",
                  )}
                >
                  {Number(d.slice(8))}
                </div>
                <div className="flex flex-col gap-1">
                  {list.slice(0, DAY_LIMIT).map((e, i) => (
                    <Link
                      key={`${e.orderId}-${e.kind}-${e.round ?? 0}-${i}`}
                      href={eventHref(e)}
                      title={title(e)}
                      className={cx(
                        "truncate rounded border px-1.5 py-0.5 text-[11px] font-medium hover:brightness-95",
                        STATE_STYLE[e.state],
                      )}
                      data-calendar-event={e.kind}
                      data-calendar-state={e.state}
                    >
                      {KIND_MARK[e.kind]} {label(e)}
                    </Link>
                  ))}
                  {list.length > DAY_LIMIT ? (
                    // Dia cheio (dono, 04/12/2026): só os 5 primeiros na
                    // célula, para não deformar o calendário; o resto no
                    // modal do dia, com todos.
                    <QuickDialog
                      label={t("purchaseCalendar.more", {
                        n: list.length - DAY_LIMIT,
                      })}
                      hint={t("purchaseCalendar.moreHint")}
                      title={t("purchaseCalendar.dayTitle", {
                        date: dayLabel(d),
                        n: list.length,
                      })}
                      closeLabel={t("purchaseCalendar.close")}
                      size="lg"
                      className="w-full border-0 bg-transparent px-1 py-0 text-[11px] text-brand-700 underline hover:bg-zinc-50"
                      data-calendar-more={d}
                    >
                      <ul
                        className="max-h-[60vh] space-y-1 overflow-y-auto"
                        data-calendar-day-list={d}
                      >
                        {list.map((e, i) => {
                          const containers = containersOf(e);
                          return (
                            <li
                              key={`${e.orderId}-${e.kind}-${e.round ?? 0}-${i}`}
                            >
                              <Link
                                href={eventHref(e)}
                                className={cx(
                                  "flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded border px-2 py-1 text-xs hover:brightness-95",
                                  STATE_STYLE[e.state],
                                )}
                                data-calendar-day-item={e.kind}
                              >
                                <span className="font-semibold">
                                  {KIND_MARK[e.kind]} {label(e)}
                                </span>
                                <span>{kindLabel(e.kind)}</span>
                                {showSupplier ? (
                                  <span>
                                    {supplierName.get(e.supplierId) ?? "—"}
                                  </span>
                                ) : null}
                                {e.pieces !== null ? (
                                  <span>
                                    {t("purchaseCalendar.pieces", {
                                      n: num(e.pieces),
                                    })}
                                  </span>
                                ) : null}
                                {containers !== null ? (
                                  <span>
                                    {t("purchaseCalendar.containers", {
                                      n: num(containers),
                                      type: reference?.code ?? "",
                                    })}
                                  </span>
                                ) : null}
                                <span className="ml-auto">
                                  {stateLabel(e.state)}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </QuickDialog>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Card className="mt-4">
        <h3 className="mb-2 text-sm font-semibold text-zinc-900">
          {t("purchaseCalendar.listTitle", { n: inMonth.length })}
        </h3>
        {inMonth.length === 0 ? (
          <p className="text-sm text-zinc-500" data-calendar-empty>
            {t("purchaseCalendar.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-calendar-list>
              <thead className="text-left text-xs text-zinc-500">
                <tr>
                  <th className="py-1 pr-3">
                    <CellText max="">{t("purchaseCalendar.col.date")}</CellText>
                  </th>
                  <th className="py-1 pr-3">
                    <CellText max="">{t("purchaseCalendar.col.kind")}</CellText>
                  </th>
                  <th className="py-1 pr-3">
                    <CellText max="">
                      {t("purchaseCalendar.col.order")}
                    </CellText>
                  </th>
                  {showSupplier ? (
                    <th className="py-1 pr-3">
                      <CellText max="">
                        {t("purchaseCalendar.col.supplier")}
                      </CellText>
                    </th>
                  ) : null}
                  <th className="py-1 pr-3 text-right">
                    <CellText max="">
                      {t("purchaseCalendar.col.pieces")}
                    </CellText>
                  </th>
                  <th className="py-1 pr-3 text-right">
                    <CellText max="">
                      {t("purchaseCalendar.col.containers", {
                        type: reference?.code ?? "",
                      })}
                    </CellText>
                  </th>
                  <th className="py-1">
                    <CellText max="">
                      {t("purchaseCalendar.col.state")}
                    </CellText>
                  </th>
                </tr>
              </thead>
              <tbody>
                {inMonth.map((e, i) => {
                  const containers = containersOf(e);
                  return (
                    <tr
                      key={`${e.orderId}-${e.kind}-${e.round ?? 0}-${i}`}
                      className="border-t border-zinc-100"
                      data-calendar-row={e.kind}
                    >
                      <td className="py-1 pr-3 tabular-nums">
                        <CellText>
                          {new Date(`${e.date}T12:00:00Z`).toLocaleDateString(
                            t.intl,
                            {
                              day: "2-digit",
                              month: "2-digit",
                              timeZone: "UTC",
                            },
                          )}
                        </CellText>
                      </td>
                      <td className="py-1 pr-3">
                        <CellText>
                          {KIND_MARK[e.kind]} {kindLabel(e.kind)}
                        </CellText>
                      </td>
                      <td className="py-1 pr-3">
                        <Link
                          href={eventHref(e)}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          {label(e)}
                        </Link>
                        {e.source === "sankhya" ? (
                          <span className="ml-1 text-[11px] text-zinc-400">
                            {t("purchaseCalendar.fromSankhya")}
                          </span>
                        ) : null}
                      </td>
                      {showSupplier ? (
                        <td className="py-1 pr-3">
                          <CellText>
                            {supplierName.get(e.supplierId) ?? "—"}
                          </CellText>
                        </td>
                      ) : null}
                      <td className="py-1 pr-3 text-right tabular-nums">
                        <CellText>
                          {e.pieces !== null ? num(e.pieces) : "—"}
                        </CellText>
                      </td>
                      <td className="py-1 pr-3 text-right tabular-nums">
                        <CellText>
                          {containers !== null ? num(containers) : "—"}
                        </CellText>
                      </td>
                      <td className="py-1">
                        <span
                          className={cx(
                            "rounded border px-1.5 py-0.5 text-[11px]",
                            STATE_STYLE[e.state],
                          )}
                        >
                          {stateLabel(e.state)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
