import { SaveBar } from "@/components/save-bar";
import { ActionError } from "@/components/action-error";
import { IMPORT_ORDER_FIXED } from "@/lib/inquiry-order-terms";
import { childKindLabel } from "@/lib/order-kind";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canOpenLink, linkInPhase } from "@/lib/auth/phase";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { referenceContainer } from "@/lib/services/request-occupancy";
import {
  compositionLabels,
  occupancyGateLabels,
} from "@/components/order-terms-labels";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { errorTextFor } from "@/i18n/error-text";
import { defaultPicked } from "@/lib/inquiry-order";
import { PLUS_CHARGE_CURRENCIES } from "@/lib/inquiry-order-fixed";
import {
  canOrderInquiry,
  inquiryOrderOrigin,
  inquiryOrderView,
} from "@/lib/services/inquiry-order";
import { PURCHASE_ORDER_MAX_ITEMS } from "@/lib/services/purchase-order";
import {
  Alert,
  Badge,
  Card,
  PageHeader,
  Table,
  Td,
  Th,
  formatDate,
  linkClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  confirmInquiryOrderAction,
  resendInquiryOrderAction,
  saveInquiryOrderDraftAction,
} from "../../../actions/inquiry-order";
import {
  InquiryOrderLines,
  type InquiryOrderLine,
} from "../../_components/inquiry-order-lines";
import {
  InquiryOrderSummaryCard,
  inquiryItemName,
} from "../../_components/inquiry-order-summary";
import { ItemLayout } from "@/components/item-layout";
import { itemHistoryCard, partyChatCard } from "@/components/item-side";

/*
 * "Criar pedido" e "Enviar ao Sankhya de novo" incluem o pedido pai e um
 * pedido por entrega, um depois do outro, e cada chamada ao Sankhya pode
 * levar até 25 s. Com o tempo padrão, a ação era cortada no meio. O serviço
 * para sozinho antes deste limite e deixa o resto para o "Enviar de novo"
 * (docs/INQUIRY_ORDER.md, seção 13).
 */
export const maxDuration = 300;

/*
 * Conferência do pedido da consulta (dono, 29/11/2026;
 * docs/INQUIRY_ORDER.md): tudo o que foi alinhado na Consulta, já com os
 * produtos cadastrados (de book, reposição ou encomenda), e a quantidade de
 * cada item para o último ajuste. "Criar pedido" gera o pedido de compra e o
 * inclui no Sankhya; o pedido segue no bloco Pedido.
 */
const ORDER_FORM = "inquiry-order-form";

export default async function InquiryOrderPage({
  params,
  searchParams,
}: PageProps<"/app/supplier-requests/[id]/order">) {
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/app/supplier-requests/${id}/order`);
  requireScreen(user, "quotes");
  // Só a Wellmix que gera pedido de compra; os outros voltam à Consulta.
  if (!isWellmix(user) || !canOrderInquiry(user))
    redirect(`/app/supplier-requests/${id}`);
  const query = await searchParams;
  const one = (k: string) => {
    const v = query[k];
    return typeof v === "string" ? v : "";
  };
  const t = await getT();
  const view = await inquiryOrderView(user, id);
  if (!view) notFound();
  const { anchor, supplier, customer, summary, sankhya } = view;
  const showPrice = canSeePurchasePrice(user);
  const intl = t.intl;
  const num = (n: number | null | undefined, digits = 4) =>
    n === null || n === undefined
      ? "—"
      : n.toLocaleString(intl, { maximumFractionDigits: digits });

  // Origem (Book, Encomenda ou Reposição), como na lista de Consultas.
  const demandIds = anchor.bookingLotId
    ? []
    : [...new Set(view.items.flatMap((i) => i.request.demandIds ?? []))];
  const demands = demandIds.length
    ? await getStore()
        .list("requests", { filter: { id: demandIds } })
        .catch(() => [])
    : [];
  // As origens desta Pre-order, pelo próprio lançamento (Book; ou as
  // demandas: encomenda e reposição).
  const originKinds = new Set<"book" | "order" | "replenishment">(
    anchor.bookingLotId
      ? ["book"]
      : [
          ...(demands.some((d) => d.origin !== "replenishment") ||
          !demands.length
            ? (["order"] as const)
            : []),
          ...(demands.some((d) => d.origin === "replenishment")
            ? (["replenishment"] as const)
            : []),
        ],
  );
  const ORIGIN_KINDS = ["book", "order", "replenishment"] as const;
  const origin = ORIGIN_KINDS.filter((k) => originKinds.has(k))
    .map((k) => t(`quotation.origin.${k}`))
    .join(" · ");

  const ready = view.items.filter((i) => i.state === "ready");
  // Origem book (só a 1ª compra do produto): o pedido nasce com os cinco
  // pedidos de amostra; book e fora de book não se misturam (dono, 17/12/2026).
  const bookOrigin = await inquiryOrderOrigin(ready.map((i) => i.request));
  const fromBook = bookOrigin === "book";
  const draft = view.draft;
  // Com rascunho, vale o que ele marcou e digitou.
  const picked = new Set(
    draft
      ? draft.picked
      : defaultPicked(
          ready.map((i) => ({ id: i.request.id, scheduleKey: i.scheduleKey })),
          PURCHASE_ORDER_MAX_ITEMS,
        ),
  );
  const initialTyped: Record<string, string> = {};
  for (const [id, qty] of Object.entries(draft?.quantities ?? {}))
    initialTyped[`qty_${id}`] = qty;
  for (const [id, list] of Object.entries(draft?.rounds ?? {}))
    list.forEach((qty, i) => {
      if (qty) initialTyped[`round_${id}_${i + 1}`] = qty;
    });
  const terms = view.terms;
  const fixed = view.fixed;
  const lines: InquiryOrderLine[] = ready.map((i) => {
    const r = i.request;
    const units = Math.max(1, r.variant?.units ?? 1);
    return {
      id: r.id,
      label: i.label,
      name: productNameText(t, inquiryItemName(i)),
      productHref:
        i.product && canOpenLink(user, "products")
          ? `/app/products/${i.product.id}`
          : null,
      sku: i.product?.sku ?? null,
      code: i.product?.sankhyaCode ?? null,
      photoId: r.item.photoDocumentId ?? null,
      variant:
        [
          r.variant?.variation,
          units > 1 ? t("inquiryOrder.line.set", { n: units }) : null,
        ]
          .filter(Boolean)
          .join(" · ") || null,
      price: showPrice ? i.price : null,
      currency: i.currency,
      moq: i.moq,
      leadTimeDays: i.leadTimeDays,
      incoterm: i.incoterm,
      masterQty: i.specs.masterCartonQty ?? null,
      cbmPerCarton: i.specs.cbmPerCarton ?? null,
      quantity: r.quantity,
      rounds: r.schedule?.items.length
        ? r.schedule.items.map((round, index) => ({
            index: index + 1,
            date: formatDate(round.expectedAt, intl),
            expectedAt: round.expectedAt,
            quantity: round.quantity,
          }))
        : null,
      roundsLocked: !!r.colorPlan?.rows.length,
      scheduleKey: i.scheduleKey,
      checked: picked.has(r.id),
    };
  });
  // Composição de containers e a ocupação mínima do "Criar pedido" (dono,
  // 07/12/2026): o container de referência das Configurações (o 40HC).
  const container = referenceContainer(
    [],
    (await getSettings()).containerTypes,
  );
  const outside = view.items.filter((i) => i.state !== "ready");
  const currencies = [...new Set(ready.map((i) => i.currency ?? "—"))];

  const error = one("error");
  const created = one("created");
  const ordersOpen = linkInPhase(user, "/app/orders");
  const sent = one("sent");
  const sendStatus = one("sankhya");
  const shown = view.orders.find((o) => o.order.id === (created || sent));

  return (
    <>
      <PageHeader
        title={t("inquiryOrder.title", { n: anchor.number })}
        subtitle={[supplier?.name, origin].filter(Boolean).join(" · ")}
      />
      <ItemLayout
        name="inquiryOrder"
        side={
          <>
            {await itemHistoryCard({
              t,
              user,
              screen: "preOrder",
              entity: "supplier_request",
              entityIds: view.items.map((i) => i.request.id),
            })}
            {await partyChatCard({ t, user, partyId: anchor.supplierId })}
          </>
        }
      >
        <div className="space-y-3">
          {one("draft") === "saved" ? (
            <Alert tone="success">{t("inquiryOrder.form.draftNotice")}</Alert>
          ) : null}
          {error ? (
            <ActionError t={t}>
              {errorTextFor(t, error, [
                "inquiryOrder.error",
                "purchaseOrder.error",
                "common",
              ])}
            </ActionError>
          ) : null}
          {shown && created ? (
            <div
              data-inquiry-order-created={shown.order.id}
              data-inquiry-order-send={sendStatus}
            >
              <Alert tone={sendStatus === "error" ? "warning" : "success"}>
                {t("inquiryOrder.notice.created", { n: shown.order.number })}{" "}
                {sendStatus === "done"
                  ? t("inquiryOrder.notice.sankhyaDone", {
                      nunota: shown.order.sankhyaCode ?? "—",
                    })
                  : sendStatus === "error"
                    ? t("inquiryOrder.notice.sankhyaError")
                    : t("inquiryOrder.notice.sankhyaOff")}{" "}
                {/* Go-live gradual: com a área Pedido fechada para o login,
                  o atalho para o pedido não aparece (docs/GO_LIVE.md). */}
                {ordersOpen ? (
                  <Link
                    href={`/app/orders/${shown.order.id}`}
                    className={linkClass}
                  >
                    {t("inquiryOrder.notice.openOrder")}
                  </Link>
                ) : null}
              </Alert>
            </div>
          ) : null}
          {shown && sent ? (
            <Alert tone={sendStatus === "done" ? "success" : "warning"}>
              {sendStatus === "done"
                ? t("inquiryOrder.notice.sankhyaDone", {
                    nunota: shown.order.sankhyaCode ?? "—",
                  })
                : sendStatus === "error"
                  ? t("inquiryOrder.notice.sankhyaError")
                  : t("inquiryOrder.notice.sankhyaOff")}
            </Alert>
          ) : null}

          <InquiryOrderSummaryCard
            view={view}
            canRegister={canOpen(user, "productRegistration")}
            withButton={false}
            t={t}
          />

          <Card title={t("inquiryOrder.terms.title")}>
            <dl
              className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4"
              data-inquiry-order-terms
            >
              {(
                [
                  ["supplier", supplier?.name ?? "—"],
                  ["supplierCode", supplier?.sankhyaCode ?? "—"],
                  // Importador pelo despachante (dono, 16/12/2026; seção 18.6).
                  // Código e, abaixo, a filial com o código (dono, 16/12/2026;
                  // docs/INQUIRY_ORDER.md, seção 18.8).
                  [
                    "buyer",
                    <span key="buyer" data-inquiry-order-importer>
                      {fixed.importer.kind === "trading"
                        ? t("inquiryOrder.terms.importerTrading", {
                            name: `${fixed.importer.code} - ${
                              fixed.importer.name ||
                              `Parceiro ${fixed.importer.code}`
                            }`,
                          })
                        : [
                            customer?.sankhyaCode,
                            fixed.importer.name || customer?.name,
                          ]
                            .filter(Boolean)
                            .join(" - ") || "—"}
                      <span
                        className="block text-xs font-normal text-zinc-500"
                        data-inquiry-order-importer-branch
                      >
                        {t("inquiryOrder.terms.importerBranch", {
                          emp: String(IMPORT_ORDER_FIXED.codEmp),
                          negoc: String(IMPORT_ORDER_FIXED.codEmpNegoc),
                        })}
                      </span>
                    </span>,
                  ],
                  ["origin", origin],
                  [
                    "incoterm",
                    [...new Set(ready.map((i) => i.incoterm ?? "—"))].join(
                      " / ",
                    ) || "—",
                  ],
                  ["currency", currencies.join(" / ") || "—"],
                  ["top", sankhya.top === null ? "—" : String(sankhya.top)],
                  [
                    "sankhya",
                    t(
                      sankhya.on
                        ? "inquiryOrder.terms.sankhyaOn"
                        : sankhya.configured
                          ? "inquiryOrder.terms.sankhyaOff"
                          : "inquiryOrder.terms.sankhyaNone",
                    ),
                  ],
                ] as const
              ).map(([key, value]) => (
                <div key={key}>
                  <dt className="text-xs text-zinc-500">
                    {t(`inquiryOrder.terms.${key}` as DictionaryKey)}
                  </dt>
                  <dd className="font-medium text-zinc-900">{value}</dd>
                </div>
              ))}
            </dl>
            {!customer ? (
              <div className="mt-3">
                <Alert tone="warning">
                  {t("purchaseOrder.error.purchase_order_customer_missing")}
                </Alert>
              </div>
            ) : null}
            {/* Condição, porto e despachante fixos (dono, 16/12/2026;
              docs/INQUIRY_ORDER.md, seção 17): não se escolhem aqui. */}
            <dl
              className="mt-4 grid gap-x-6 gap-y-3 border-t border-zinc-100 pt-3 text-sm sm:grid-cols-3"
              data-inquiry-order-fixed
            >
              {(
                [
                  [
                    "payment",
                    fixed.payment,
                    fixed.payment ? t("inquiryOrder.fixed.paymentFrom") : null,
                  ],
                  [
                    "port",
                    fixed.port,
                    fixed.portSource === "answer"
                      ? t("inquiryOrder.fixed.portFrom")
                      : fixed.portSource === "last"
                        ? t("inquiryOrder.fixed.portLast")
                        : t("inquiryOrder.fixed.portNone"),
                  ],
                  [
                    "broker",
                    fixed.broker,
                    fixed.brokerMatch
                      ? t("inquiryOrder.fixed.brokerMatch", fixed.brokerMatch)
                      : t("inquiryOrder.fixed.brokerDefault"),
                  ],
                ] as const
              ).map(([key, value, note]) => (
                <div key={key} data-inquiry-order-fixed-field={key}>
                  <dt className="text-xs text-zinc-500">
                    {t(`inquiryOrder.fixed.${key}` as DictionaryKey)}
                  </dt>
                  <dd
                    className="font-medium text-zinc-900"
                    data-inquiry-order-fixed-code={value?.code ?? ""}
                  >
                    {value
                      ? value.name
                        ? `${value.code} - ${value.name}`
                        : value.code
                      : "—"}
                  </dd>
                  {note ? (
                    <p className="mt-0.5 text-xs text-zinc-500">{note}</p>
                  ) : null}
                </div>
              ))}
            </dl>
            {sankhya.on && supplier?.sankhyaCode && !fixed.payment ? (
              <div className="mt-3" data-inquiry-order-payment-missing>
                <Alert tone="warning">
                  {t("inquiryOrder.fixed.paymentMissing", {
                    code: supplier.sankhyaCode,
                  })}
                </Alert>
              </div>
            ) : null}
            {sankhya.on && !supplier?.sankhyaCode ? (
              <div className="mt-3">
                <Alert tone="warning">
                  {t("inquiryOrder.error.inquiry_order_supplier_code")}
                </Alert>
              </div>
            ) : null}
            {sankhya.on &&
            currencies.some(
              (c) =>
                c !== "—" && c.toUpperCase() !== sankhya.currency.toUpperCase(),
            ) ? (
              <p className="mt-3 text-xs text-zinc-500">
                {t("inquiryOrder.terms.currencyNote", {
                  currency: sankhya.currency,
                })}
              </p>
            ) : null}
          </Card>

          {view.orders.length ? (
            <Card title={t("inquiryOrder.orders.title")}>
              <Table tools={false}>
                <thead>
                  <tr>
                    <Th>{t("inquiryOrder.orders.order")}</Th>
                    <Th>{t("inquiryOrder.orders.items")}</Th>
                    <Th>{t("inquiryOrder.orders.sankhya")}</Th>
                    <Th>{t("inquiryOrder.orders.detail")}</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {view.orders.map(
                    ({ order, parent, items, lastSend, redirects }) => (
                      <tr key={order.id} data-inquiry-order-record={order.id}>
                        <Td>
                          {ordersOpen ? (
                            <Link
                              href={`/app/orders/${order.id}`}
                              className={linkClass}
                            >
                              #{order.number}
                            </Link>
                          ) : (
                            <span>#{order.number}</span>
                          )}
                          {parent ? (
                            <span className="block text-xs text-zinc-500">
                              {t("inquiryOrder.orders.child", {
                                kind: childKindLabel(t, order),
                                parent: parent.number,
                              })}
                              {order.held
                                ? ` · ${t("inquiryOrder.orders.waiting")}`
                                : ""}
                            </span>
                          ) : null}
                        </Td>
                        <Td className="tabular-nums">{items}</Td>
                        <Td data-inquiry-order-sankhya={order.id}>
                          {order.sankhyaCode ? (
                            <Badge tone="success">
                              {t("inquiryOrder.orders.synced", {
                                nunota: order.sankhyaCode,
                              })}
                              {order.sankhyaTrackId
                                ? ` · ${t("inquiryOrder.orders.track", { track: order.sankhyaTrackId })}`
                                : ""}
                            </Badge>
                          ) : lastSend?.status === "error" ? (
                            <Badge tone="danger">
                              {t("inquiryOrder.orders.failed")}
                            </Badge>
                          ) : (
                            <Badge tone="warning">
                              {t("inquiryOrder.orders.pending")}
                            </Badge>
                          )}
                          {/* Um pedido filho por entrega, todos na confirmação. */}
                          {(order.purchaseRounds ?? []).map((round) => (
                            <span
                              key={round.index}
                              className="mt-1 block whitespace-nowrap text-xs text-zinc-600"
                              data-inquiry-order-round-doc={`${order.id}:${round.index}`}
                            >
                              {t("inquiryOrder.lines.delivery", {
                                n: round.index,
                              })}
                              {": "}
                              {round.sankhyaCode
                                ? `${round.sankhyaCode}${round.sankhyaTrackId ? ` · ${t("inquiryOrder.orders.track", { track: round.sankhyaTrackId })}` : ""}`
                                : t("inquiryOrder.orders.roundPending")}
                            </span>
                          ))}
                          {/* A Pre-order 1100 de onde os produtos vieram (dono,
                          23/12/2026; docs/INQUIRY_ORDER.md, seção 19). */}
                          {redirects.map((r) => (
                            <span
                              key={r.nunota}
                              className={`mt-1 block max-w-xs whitespace-normal text-xs ${r.state === "error" ? "text-red-700" : "text-zinc-600"}`}
                              data-pre-order-redirect={`${r.nunota}:${r.state}`}
                            >
                              {t(`inquiryOrder.redirect.${r.state}`, {
                                nunota: r.nunota,
                                n: r.waiting,
                                detail: r.detail ?? "",
                              })}
                            </span>
                          ))}
                        </Td>
                        <Td>
                          <span className="block max-w-xl whitespace-normal text-xs text-zinc-600">
                            {lastSend?.detail ?? "—"}
                          </span>
                        </Td>
                        <Td>
                          {/* Falta um documento, o track de um já incluído (o
                          envio lê de novo) ou cancelar a Pre-order original. */}
                          {!parent &&
                          (!order.sankhyaCode ||
                            !order.sankhyaTrackId ||
                            (order.purchaseRounds ?? []).some(
                              (r) => !r.sankhyaCode || !r.sankhyaTrackId,
                            ) ||
                            redirects.some(
                              (r) => r.state === "error" || r.state === "ready",
                            )) &&
                          order.status !== "CANCELLED" ? (
                            <form action={resendInquiryOrderAction}>
                              <input
                                type="hidden"
                                name="id"
                                value={anchor.id}
                              />
                              <input
                                type="hidden"
                                name="orderId"
                                value={order.id}
                              />
                              <SubmitButton
                                variant="secondary"
                                pendingText={t("inquiryOrder.pending")}
                                disabled={!sankhya.on}
                                title={
                                  sankhya.on
                                    ? undefined
                                    : t("inquiryOrder.terms.sankhyaOff")
                                }
                                data-inquiry-order-resend={order.id}
                              >
                                {t("inquiryOrder.orders.resend")}
                              </SubmitButton>
                            </form>
                          ) : null}
                        </Td>
                      </tr>
                    ),
                  )}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {lines.length ? (
            <form
              id={ORDER_FORM}
              action={confirmInquiryOrderAction}
              className="space-y-3"
            >
              <input type="hidden" name="id" value={anchor.id} />
              <Card title={t("inquiryOrder.form.title")}>
                {/* Nada se digita (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
                  seção 18): tudo vem do processo e do Sankhya. */}
                <p className="mb-3 text-sm text-zinc-600">
                  {t("inquiryOrder.form.hintFixed")}
                </p>
                {draft ? (
                  <p
                    className="mb-3 text-xs text-zinc-500"
                    data-inquiry-order-draft
                  >
                    {t("inquiryOrder.form.draftSaved", {
                      at: formatDate(draft.savedAt, intl),
                    })}
                  </p>
                ) : null}
                {!view.buyer.ok ? (
                  <div className="mb-3" data-inquiry-order-buyer-blocked>
                    <Alert tone="warning">
                      {t(
                        `inquiryOrder.buyer.${view.buyer.reason ?? "not_buyer"}` as DictionaryKey,
                        { name: view.buyer.registrantName ?? "—" },
                      )}
                    </Alert>
                  </div>
                ) : null}
                <dl
                  className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4"
                  data-inquiry-order-form
                >
                  {(
                    [
                      [
                        "buyerCode",
                        // Sem código de vendedor, só o nome de quem cadastrou
                        // (seção 18.7).
                        view.buyer.ok && terms.buyerCode
                          ? view.buyer.name
                            ? `${terms.buyerCode} - ${view.buyer.name}`
                            : terms.buyerCode
                          : (view.buyer.registrantName ?? "—"),
                      ],
                      ["incoterm", terms.incoterm || "—"],
                      [
                        "currency",
                        terms.fxRate
                          ? `${terms.currency} · R$ ${terms.fxRate}`
                          : terms.currency,
                      ],
                      // Origem de Compra no lugar do "É reposição?", com as
                      // variantes abaixo (dono, 17/12/2026; seção 18.9).
                      [
                        "replenishment",
                        <span key="origin" data-inquiry-order-purchase-origin>
                          {origin || "—"}
                          <span className="mt-1 flex flex-wrap gap-1">
                            {ORIGIN_KINDS.map((k) => (
                              <span
                                key={k}
                                data-origin-variant={k}
                                data-active={
                                  originKinds.has(k) ? "" : undefined
                                }
                                className={
                                  originKinds.has(k)
                                    ? "rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800"
                                    : "rounded-full border border-zinc-200 px-2 py-0.5 text-xs font-normal text-zinc-400"
                                }
                              >
                                {t(`quotation.origin.${k}`)}
                              </span>
                            ))}
                          </span>
                          <span className="mt-1 block text-xs font-normal text-zinc-500">
                            {t("inquiryOrder.form.replenishmentSankhya", {
                              value: t(
                                terms.replenishment
                                  ? "common.yes"
                                  : "common.no",
                              ),
                            })}
                          </span>
                        </span>,
                      ],
                      [
                        "importType",
                        t(
                          `inquiryOrder.form.importType.${terms.importType ?? "N"}` as DictionaryKey,
                        ),
                      ],
                      [
                        "commissionPct",
                        // Só no EXW, do cadastro do fornecedor no Sankhya
                        // (técnico do Sankhya, 16/12/2026; seção 18.5).
                        terms.incoterm.toUpperCase() !== "EXW"
                          ? t("inquiryOrder.form.commissionNotExw")
                          : fixed.exw?.commissionPct != null
                            ? `${fixed.exw.commissionPct.toLocaleString(intl)}%`
                            : t("inquiryOrder.form.commissionPending"),
                      ],
                      [
                        "plusChargeLabel",
                        terms.incoterm.toUpperCase() !== "EXW"
                          ? t("inquiryOrder.form.commissionNotExw")
                          : fixed.exw?.plusCharge != null
                            ? `${PLUS_CHARGE_CURRENCIES[fixed.exw.plusChargeCurrency ?? 3] ?? ""} ${fixed.exw.plusCharge.toLocaleString(intl)}${fixed.exw.perContainer ? ` ${t("inquiryOrder.form.perContainer")}` : ""}`.trim()
                            : t("inquiryOrder.form.commissionPending"),
                      ],
                    ] as const
                  ).map(([key, value]) => (
                    <div key={key} data-inquiry-order-term={key}>
                      <dt className="text-xs text-zinc-500">
                        {t(`inquiryOrder.form.${key}` as DictionaryKey)}
                      </dt>
                      <dd className="font-medium text-zinc-900">{value}</dd>
                    </div>
                  ))}
                </dl>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-zinc-800">
                  {t("inquiryOrder.form.deliveries")}
                </h3>
                <p className="mb-2 text-xs text-zinc-500">
                  {t("inquiryOrder.form.deliveriesFixed")}
                </p>
                <Table tools={false}>
                  <thead>
                    <tr>
                      <Th>{t("inquiryOrder.form.delivery")}</Th>
                      <Th>{t("deliveryDates.due")}</Th>
                      <Th>{t("inquiryOrder.form.etd")}</Th>
                      <Th>{t("inquiryOrder.form.eta")}</Th>
                      <Th>{t("inquiryOrder.form.wellmixAt")}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {terms.deliveries.map((d, i) => (
                      <tr
                        key={i}
                        data-inquiry-order-delivery={i + 1}
                        data-inquiry-order-etd={d.etd}
                      >
                        <Td className="whitespace-nowrap">
                          {terms.deliveries.length > 1
                            ? t("inquiryOrder.lines.delivery", { n: i + 1 })
                            : t("inquiryOrder.form.single")}
                        </Td>
                        <Td data-inquiry-order-due>
                          {formatDate(d.dueAt, intl)}
                        </Td>
                        <Td>{formatDate(d.etd, intl)}</Td>
                        <Td>{formatDate(d.eta, intl)}</Td>
                        <Td>{formatDate(d.wellmixAt, intl)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <Card title={t("inquiryOrder.lines.title")}>
                <p className="mb-3 text-sm text-zinc-600">
                  {t("inquiryOrder.lines.hint")}
                </p>
                <div className="space-y-3">
                  <InquiryOrderLines
                    lines={lines}
                    intl={intl}
                    showPrice={showPrice}
                    initialTyped={initialTyped}
                    max={PURCHASE_ORDER_MAX_ITEMS}
                    occupancy={{
                      formId: ORDER_FORM,
                      container,
                      composition: compositionLabels(t),
                      gate: {
                        ...occupancyGateLabels(t),
                        blockedText: t("inquiryOrder.gate.blockedText", {
                          min: "{min}",
                        }),
                        partialText: t("inquiryOrder.gate.partialText", {
                          min: "{min}",
                        }),
                        sendAnyway: t("inquiryOrder.gate.sendAnyway"),
                      },
                      confirmShort: terms.replenishment
                        ? {
                            text: t("inquiryOrder.gate.shortText", {
                              min: "{min}",
                            }),
                            send: t("inquiryOrder.gate.shortSend"),
                          }
                        : null,
                    }}
                    labels={{
                      include: t("purchaseOrder.col.include"),
                      number: t("inquiryOrder.col.number"),
                      product: t("purchaseOrder.col.product"),
                      price: t("purchaseOrder.col.price"),
                      moq: t("purchaseOrder.col.moq"),
                      leadTime: t("purchaseOrder.col.leadTime"),
                      incoterm: t("inquiryOrder.col.incoterm"),
                      perCarton: t("inquiryOrder.col.perCarton"),
                      quantity: t("purchaseOrder.col.quantity"),
                      cartons: t("inquiryOrder.col.cartons"),
                      cbm: t("inquiryOrder.col.cbm"),
                      total: t("inquiryOrder.col.total"),
                      totals: t("inquiryOrder.lines.totals"),
                      picked: t("inquiryOrder.lines.picked", { n: "{n}" }),
                      delivery: t("inquiryOrder.lines.delivery", { n: "{n}" }),
                      roundsLocked: t("inquiryOrder.lines.roundsLocked"),
                      belowMoq: t("inquiryOrder.lines.belowMoq"),
                      mixedSchedule: t(
                        "purchaseOrder.error.purchase_order_schedule_mixed",
                      ),
                      tooMany: t("purchaseOrder.error.purchase_order_too_many"),
                    }}
                  />
                  {/* Pedidos de amostra (dono, 17/12/2026): só no pedido de
                  origem book, e sempre nele; cinco filhos do pai, cada um
                  com 3 peças por variação (docs/SAMPLE_ORDER.md). */}
                  <p
                    className="text-sm text-zinc-800"
                    data-inquiry-order-samples={
                      bookOrigin === "mixed"
                        ? "mixed"
                        : fromBook
                          ? "book"
                          : "none"
                    }
                  >
                    <span className="font-medium">
                      {t("inquiryOrder.form.samples")}:
                    </span>{" "}
                    {bookOrigin === "mixed"
                      ? t("inquiryOrder.error.inquiry_order_mixed_origin")
                      : fromBook
                        ? t("inquiryOrder.form.samplesBook")
                        : t("inquiryOrder.form.samplesNone")}
                  </p>
                  {summary.canOrder ? null : (
                    <Alert tone="warning">
                      {t("inquiryOrder.blocked.pending")}
                    </Alert>
                  )}
                  <SaveBar
                    place="card"
                    hint={
                      summary.canOrder
                        ? t(
                            sankhya.on
                              ? "inquiryOrder.submitHint"
                              : "inquiryOrder.submitHintOff",
                          )
                        : null
                    }
                  >
                    <SubmitButton
                      variant="secondary"
                      formAction={saveInquiryOrderDraftAction}
                      pendingText={t("inquiryOrder.pending")}
                      data-inquiry-order-save-draft
                    >
                      {t("inquiryOrder.form.saveDraft")}
                    </SubmitButton>
                    {summary.canOrder ? (
                      <SubmitButton
                        pendingText={t("inquiryOrder.pending")}
                        disabled={
                          !customer ||
                          // Sem a condição preferencial no Sankhya, o pedido
                          // não sai (dono, 16/12/2026).
                          (sankhya.on && !fixed.payment) ||
                          // Só um Comprador cria o pedido (seção 18).
                          !view.buyer.ok
                        }
                        data-occupancy-gate=""
                        data-inquiry-order-submit
                      >
                        {t(
                          sankhya.on
                            ? "inquiryOrder.submit"
                            : "inquiryOrder.submitPortal",
                        )}
                      </SubmitButton>
                    ) : null}
                  </SaveBar>
                </div>
              </Card>
            </form>
          ) : !view.orders.length ? (
            <Alert tone="info">{t("inquiryOrder.lines.none")}</Alert>
          ) : null}

          {outside.length ? (
            <Card title={t("inquiryOrder.outside.title")}>
              <Table tools={false}>
                <thead>
                  <tr>
                    <Th>{t("inquiryOrder.col.number")}</Th>
                    <Th>{t("purchaseOrder.col.product")}</Th>
                    <Th>{t("purchaseOrder.col.quantity")}</Th>
                    <Th>{t("inquiryOrder.outside.state")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {outside.map((i) => (
                    <tr key={i.request.id} data-inquiry-order-outside={i.state}>
                      <Td className="whitespace-nowrap tabular-nums">
                        <Link
                          href={`/app/supplier-requests/${i.request.id}?view=item`}
                          className={linkClass}
                        >
                          {i.label}
                        </Link>
                      </Td>
                      <Td>
                        <span className="block max-w-96 whitespace-normal">
                          {productNameText(t, inquiryItemName(i))}
                        </span>
                      </Td>
                      <Td className="tabular-nums">
                        {num(i.request.quantity, 0)}
                      </Td>
                      <Td>
                        {t(`inquiryOrder.state.${i.state}` as DictionaryKey)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
        </div>
      </ItemLayout>
    </>
  );
}
