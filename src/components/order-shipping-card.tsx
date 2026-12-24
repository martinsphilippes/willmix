import type { ReactNode } from "react";
import type { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { errorTextFor, errorTextsFor } from "@/i18n/error-text";
import {
  boxCbm,
  canEditShipping,
  lineKey,
  SAMPLE_SUPPLIER_FIELDS,
  shippingEditable,
} from "@/lib/order-shipping";
import type { ShippingView } from "@/lib/services/order-shipping";
import {
  Alert,
  Badge,
  Card,
  Input,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  cx,
  formatDate,
  intlOf,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { ActionError } from "@/components/action-error";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { PhotoInput } from "@/components/photo-input";
import { QuickDialog } from "@/components/quick-dialog";
import { FormDoneSignal, SubmitButton } from "@/components/submit-button";
import type { ExtraStage } from "@/components/step-flow-bar";
import { ShippingContactFields } from "@/components/shipping-contact-fields";
import { YesNoReview } from "@/components/yes-no-review";
import { SuggestInput } from "@/components/suggest-input";
import { ChatOpenButton } from "@/components/chat-open-button";
import { CartonBalance } from "@/components/carton-balance";
import { ActionsTd, ActionsTh, ItemName } from "@/components/table-parts";
import {
  addShippingBoxStateAction,
  openNextInspectionAction,
  removeShippingBoxAction,
  reviewOrderShippingAction,
  saveOrderShippingAction,
} from "@/app/app/actions/order-shipping";

type T = Awaited<ReturnType<typeof getT>>;
const k = (key: string) => key as DictionaryKey;

const statusTone = {
  draft: "neutral",
  submitted: "warning",
  approved: "success",
  rejected: "danger",
} as const;

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11): o quadro no passo Inspeção (pedido de compra) e no passo Amostra
 * (pedido de amostras). O Supplier informa o local de envio do container, o
 * porto de origem e as caixas; o portal põe o porto de destino e calcula os
 * totais; a Wellmix (ou o GP) diz Sim ou Não às caixas de cada produto e põe o
 * porto de destino e a carga perigosa que valem (dono, 23/12/2026).
 *
 * No pedido de amostras (dono, 22/12/2026) são dois blocos da tela: os dados
 * do pedido, com a data da retirada (`part` "data"), e a Montagem de caixas,
 * por modal, com o resumo das caixas, o envio para a Wellmix e a validação
 * (`part` "boxes").
 */
export function OrderShippingCard({
  t,
  view,
  returnTo,
  error = null,
  done = null,
  part = null,
  title = null,
}: {
  t: T;
  view: ShippingView;
  returnTo: string;
  /** Pedido de amostras: qual dos dois blocos; nulo no pedido de compra. */
  part?: "data" | "boxes" | null;
  /** Título, quando a tela numera os blocos. */
  title?: string | null;
  error?: string | null;
  done?: string | null;
}) {
  const { order, kind, shipping, status, review } = view;
  const editing = view.canFill && shippingEditable(status);
  const can = (key: string) =>
    editing && canEditShipping(status, shipping?.review ?? null, key);
  const reviewing = view.canReview && status === "submitted";
  const reviewId = `order-shipping-review-${order.id}`;
  const formId = `order-shipping-form-${order.id}`;
  const pickupDate = shipping?.pickupDate ?? "";
  const danger = shipping?.dangerousGoods;
  const number = (n: number | null, places = 3) =>
    n === null
      ? "—"
      : n.toLocaleString(intlOf(t), { maximumFractionDigits: places });
  const errorText = error
    ? errorTextFor(t, error, ["orderShipping.error", "inspectionSheet.error"])
    : null;
  const doneKey = k(`orderShipping.done.${done ?? ""}`);
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {part ? <input type="hidden" name="at" value={part} /> : null}
    </>
  );
  // Todos os produtos do pedido, também o que já saiu inteiro nas inspeções
  // anteriores, só para ver (dono, 23/12/2026).
  const cartonLines = view.cartonLines;
  const inspected = cartonLines.reduce((a, l) => a + l.inspected, 0);
  const remaining = cartonLines.reduce((a, l) => a + l.remaining, 0);
  const address = shipping?.address ?? view.suggestedAddress ?? "";
  const originPort = shipping?.originPort ?? view.defaultPort ?? "";
  const refused = Object.entries(review).filter(([, r]) => r?.ok === false);

  /** Um dado com a decisão da Wellmix e, para quem valida, o Sim e o Não. */
  const decision = (key: string, label: string): ReactNode => {
    const r = review[key];
    const pending = reviewing && view.pendingReview.includes(key);
    return (
      <div className="mt-1.5 space-y-1" data-shipping-evidence={key}>
        {r?.ok === true ? (
          <Badge tone="success">{t("inspectionV2.review.yes")}</Badge>
        ) : r?.ok === false ? (
          <p className="text-xs font-medium text-red-700">
            {t("inspectionV2.review.refused", { note: r.note ?? "" })}
          </p>
        ) : null}
        {r?.prevNote ? (
          <p className="text-xs text-zinc-500">
            {t("inspectionV2.review.prev", { note: r.prevNote })}
          </p>
        ) : null}
        {pending ? (
          <fieldset className="space-y-1" data-shipping-review={key}>
            <legend className="sr-only">{label}</legend>
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  form={reviewId}
                  name={`d.${key}`}
                  value="yes"
                  data-shipping-yes={key}
                />
                {t("inspectionV2.review.yes")}
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  form={reviewId}
                  name={`d.${key}`}
                  value="no"
                  data-shipping-no={key}
                />
                {t("inspectionV2.review.no")}
              </label>
            </div>
            <Textarea
              dense
              form={reviewId}
              name={`n.${key}`}
              maxLength={1000}
              placeholder={t("inspectionV2.review.note")}
              aria-label={t("inspectionV2.review.note")}
              className="w-full sm:max-w-md"
            />
          </fieldset>
        ) : null}
      </div>
    );
  };

  const field = (key: string, label: string, body: ReactNode) => (
    <div
      className={cx(
        "min-w-0 rounded-lg border p-3",
        review[key]?.ok === false
          ? "border-red-300 bg-red-50/60"
          : "border-zinc-200 bg-white",
      )}
      id={`ship-${key}`}
    >
      <p className="text-xs font-medium text-zinc-600">{label}</p>
      <div className="mt-1">{body}</div>
      {/* No pedido de compra só as linhas das caixas se validam (dono,
          23/12/2026). */}
      {kind === "sample" ? decision(key, label) : null}
    </div>
  );

  /** Pedido de compra: o Sim ou Não das caixas do produto, na linha dele. */
  const reviewColumn =
    kind === "purchase" &&
    (reviewing || view.evidence.some((e) => !!review[e]));
  const lineDecision = (key: string, label: string): ReactNode => {
    const given = review[key];
    return (
      <div className="space-y-1" data-shipping-evidence={key}>
        {given?.ok === true ? (
          <Badge tone="success">{t("inspectionV2.review.yes")}</Badge>
        ) : given?.ok === false ? (
          <p className="text-xs font-medium text-red-700">
            {t("inspectionV2.review.refused", { note: given.note ?? "" })}
          </p>
        ) : null}
        {given?.prevNote ? (
          <p className="text-xs text-zinc-500">
            {t("inspectionV2.review.prev", { note: given.prevNote })}
          </p>
        ) : null}
        {reviewing && view.pendingReview.includes(key) ? (
          <YesNoReview
            form={reviewId}
            name={key}
            label={label}
            texts={{
              yes: t("inspectionV2.review.yes"),
              no: t("inspectionV2.review.no"),
              note: t("inspectionV2.review.note"),
            }}
          />
        ) : null}
      </div>
    );
  };

  const missingText = view.missing.length ? (
    <p className="text-xs text-amber-700" data-shipping-missing>
      {t("orderShipping.missing", {
        list: view.missing
          .map((m) => t(k(`orderShipping.missing.${m}`)))
          .join(", "),
      })}
    </p>
  ) : null;

  const reviewForm = reviewing ? (
    <form
      id={reviewId}
      action={reviewOrderShippingAction}
      className="space-y-2 border-t border-zinc-200 pt-3"
      data-shipping-review-form
    >
      {hidden}
      {kind === "sample" && !view.destinationPort ? (
        <label className="block max-w-sm text-xs text-zinc-600">
          {t("orderShipping.destinationInput")}
          <Input
            name="destinationPort"
            maxLength={120}
            className="mt-0.5"
            data-shipping-destination-input
          />
        </label>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton
          pendingText={t("requirement.sending")}
          data-shipping-review-save
        >
          {t("inspectionV2.review.save")}
        </SubmitButton>
        <p className="text-xs text-zinc-500 sm:max-w-md">
          {t(
            part === "boxes"
              ? "orderShipping.reviewHint.sample"
              : "orderShipping.reviewHint",
          )}
        </p>
      </div>
    </form>
  ) : null;

  const notices = (
    <>
      <ActionError t={t}>{errorText}</ActionError>
      {t(doneKey) !== doneKey ? (
        <Alert tone="success">
          <span data-order-shipping-done={done ?? undefined}>{t(doneKey)}</span>
        </Alert>
      ) : null}
    </>
  );

  if (part === "boxes")
    return (
      <div id="order-boxes" className="scroll-mt-24" data-order-boxes>
        <Card
          title={title ?? t("orderShipping.boxes.title")}
          actions={
            <Badge tone={statusTone[status]}>
              {t(k(`orderShipping.status.${status}`))}
            </Badge>
          }
        >
          <div className="space-y-3">
            {notices}
            <p className="max-w-3xl text-xs leading-relaxed text-zinc-500">
              {t("orderShipping.boxes.hint")}
            </p>
            <SampleBoxes
              t={t}
              view={view}
              hidden={hidden}
              editing={can("boxes")}
              decision={decision}
              number={number}
            />
            {editing ? (
              // O envio leva junto o que está no bloco 1, ainda sem salvar.
              <div className="flex flex-col gap-2 border-t border-zinc-200 pt-3 sm:flex-row sm:flex-wrap sm:items-center">
                <SubmitButton
                  form={formId}
                  name="intent"
                  value="submit"
                  pendingText={t("requirement.sending")}
                  data-shipping-submit
                >
                  {t("orderShipping.submit")}
                </SubmitButton>
                {missingText}
              </div>
            ) : null}
            {reviewForm}
          </div>
        </Card>
      </div>
    );

  return (
    <div
      id="order-shipping"
      className="scroll-mt-24"
      data-order-shipping={kind}
    >
      <Card
        title={title ?? t("orderShipping.title")}
        actions={
          <Badge tone={statusTone[status]}>
            {t(k(`orderShipping.status.${status}`))}
          </Badge>
        }
      >
        <div className="space-y-3">
          {notices}
          <p className="max-w-3xl text-xs leading-relaxed text-zinc-500">
            {t(
              kind === "sample"
                ? "orderShipping.hint.sample"
                : "orderShipping.hint.purchase",
            )}
          </p>
          {refused.length && view.canFill ? (
            <Alert tone="danger">{t("orderShipping.refused")}</Alert>
          ) : null}

          <form
            id={formId}
            action={saveOrderShippingAction}
            className="space-y-3"
            data-order-shipping-form
          >
            {hidden}
            {part ? <FormDoneSignal /> : null}
            <div
              className={cx(
                "grid gap-3",
                kind === "sample"
                  ? "sm:grid-cols-2 xl:grid-cols-4"
                  : "lg:grid-cols-3",
              )}
            >
              {field(
                "address",
                t("orderShipping.field.address"),
                can("address") ? (
                  <div className="space-y-1.5">
                    <SuggestInput
                      name="address"
                      options={view.addresses.map((a) => a.address)}
                      defaultValue={address}
                      maxLength={500}
                      placeholder={t("orderShipping.addressPlaceholder")}
                      data-shipping-address
                    />
                    {view.addresses.length ? (
                      <p className="text-[11px] text-zinc-500">
                        {t("orderShipping.addressList", {
                          n: String(view.addresses.length),
                        })}
                      </p>
                    ) : null}
                    <label className="block text-xs text-zinc-600">
                      {t("orderShipping.saveAs")}
                      <Select
                        dense
                        name="saveAs"
                        defaultValue=""
                        className="mt-0.5"
                        data-shipping-save-as
                      >
                        <option value="">
                          {t("orderShipping.saveAs.none")}
                        </option>
                        {view.factory ? (
                          <option value={view.factory.id}>
                            {t("orderShipping.saveAs.factory", {
                              name: view.factory.name,
                            })}
                          </option>
                        ) : null}
                        {view.supplier &&
                        view.supplier.id !== view.factory?.id ? (
                          <option value={view.supplier.id}>
                            {t("orderShipping.saveAs.supplier", {
                              name: view.supplier.name,
                            })}
                          </option>
                        ) : null}
                      </Select>
                    </label>
                  </div>
                ) : (
                  <p className="text-sm whitespace-pre-line text-zinc-900">
                    {shipping?.address || "—"}
                  </p>
                ),
              )}
              {field(
                "originPort",
                t("orderShipping.field.originPort"),
                can("originPort") ? (
                  view.ports.length ? (
                    <Select
                      search
                      name="originPort"
                      defaultValue={originPort}
                      data-shipping-origin
                    >
                      <option value="">—</option>
                      {[
                        ...new Set([originPort, ...view.ports].filter(Boolean)),
                      ].map((p) => (
                        <option key={p} value={p}>
                          {p}
                          {p === view.defaultPort
                            ? ` · ${t("orderShipping.priority")}`
                            : ""}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    // Sem portos do país do Supplier na lista: texto livre.
                    <Input
                      name="originPort"
                      defaultValue={originPort}
                      maxLength={120}
                      data-shipping-origin
                    />
                  )
                ) : (
                  <p className="text-sm text-zinc-900">
                    {shipping?.originPort || "—"}
                  </p>
                ),
              )}
              {field(
                "destinationPort",
                t("orderShipping.field.destinationPort"),
                // Da Wellmix na validação, e vale o que ela puser (dono,
                // 23/12/2026).
                kind === "purchase" && reviewing ? (
                  <Input
                    form={reviewId}
                    name="destinationPort"
                    defaultValue={view.destinationPort ?? ""}
                    maxLength={120}
                    aria-label={t("orderShipping.field.destinationPort")}
                    data-shipping-destination-input
                  />
                ) : (
                  <p
                    className="text-sm text-zinc-900"
                    data-shipping-destination
                  >
                    {view.destinationPort ?? (
                      <span className="text-amber-700">
                        {t("orderShipping.destinationMissing")}
                      </span>
                    )}
                  </p>
                ),
              )}
              {/* Uma data por pedido (dono, 22/12/2026). */}
              {kind === "sample"
                ? field(
                    "pickupDate",
                    t("orderShipping.field.pickupDate"),
                    can("pickupDate") ? (
                      <Input
                        type="date"
                        name="pickupDate"
                        defaultValue={pickupDate}
                        aria-label={t("orderShipping.field.pickupDate")}
                        data-shipping-pickup
                      />
                    ) : (
                      <p className="text-sm text-zinc-900">
                        {pickupDate ? formatDate(pickupDate, t) : "—"}
                      </p>
                    ),
                  )
                : null}
              {/* Para a ficha do agente de carga (dono, 22/12/2026;
                  docs/FREIGHT_BOOKING.md). */}
              {kind === "purchase" ? (
                <>
                  {field(
                    "contact",
                    t("orderShipping.field.contact"),
                    can("contact") ? (
                      <ShippingContactFields
                        contacts={view.contacts}
                        value={view.contact}
                        texts={{
                          pick: t("orderShipping.contact.pick"),
                          other: t("orderShipping.contact.new"),
                          name: t("orderShipping.contact.name"),
                          email: t("orderShipping.contact.email"),
                          phone: t("orderShipping.contact.phone"),
                          saved: t("orderShipping.contact.saved"),
                        }}
                      />
                    ) : (
                      <p className="text-sm whitespace-pre-line text-zinc-900">
                        {[
                          shipping?.contactName,
                          shipping?.contactEmail,
                          shipping?.contactPhone,
                        ]
                          .filter(Boolean)
                          .join("\n") || "—"}
                      </p>
                    ),
                  )}
                  {field(
                    "dangerousGoods",
                    t("orderShipping.field.dangerousGoods"),
                    <>
                      {can("dangerousGoods") || reviewing ? (
                        <Select
                          form={reviewing ? reviewId : undefined}
                          name="dangerousGoods"
                          defaultValue={
                            typeof danger === "boolean"
                              ? danger
                                ? "yes"
                                : "no"
                              : ""
                          }
                          aria-label={t("orderShipping.field.dangerousGoods")}
                          {...(reviewing
                            ? { "data-shipping-dangerous-review": "" }
                            : { "data-shipping-dangerous": "" })}
                        >
                          <option value="">—</option>
                          <option value="yes">{t("freightBooking.yes")}</option>
                          <option value="no">{t("freightBooking.no")}</option>
                        </Select>
                      ) : (
                        <p className="text-sm text-zinc-900">
                          {typeof danger === "boolean"
                            ? t(
                                danger
                                  ? "freightBooking.yes"
                                  : "freightBooking.no",
                              )
                            : t("orderShipping.dangerous.unknown")}
                        </p>
                      )}
                      {view.battery ? (
                        <p className="mt-1 text-[11px] text-amber-700">
                          {t("orderShipping.dangerous.battery")}
                        </p>
                      ) : null}
                    </>,
                  )}
                </>
              ) : null}
            </div>

            {kind === "purchase" ? (
              <div className="space-y-2">
                <Table tools={false}>
                  <thead>
                    <tr>
                      <Th>{t("orderShipping.col.product")}</Th>
                      <Th>{t("orderShipping.col.orderCartons")}</Th>
                      <Th>{t("orderShipping.col.orderPieces")}</Th>
                      <Th>{t("orderShipping.col.cartonsLeft")}</Th>
                      <Th>{t("orderShipping.col.piecesLeft")}</Th>
                      <Th>{t("orderShipping.col.cartonsNow")}</Th>
                      <Th>{t("orderShipping.col.balance")}</Th>
                      <Th>{t("orderShipping.col.balancePieces")}</Th>
                      <Th>{t("orderShipping.col.perCarton")}</Th>
                      <Th>{t("orderShipping.col.net")}</Th>
                      <Th>{t("orderShipping.col.gross")}</Th>
                      <Th>{t("orderShipping.col.cbm")}</Th>
                      {reviewColumn ? (
                        <Th>{t("orderShipping.col.review")}</Th>
                      ) : null}
                      <ActionsTh label={t("tableParts.actions")} />
                    </tr>
                  </thead>
                  <tbody>
                    {cartonLines.map((l) => {
                      const c = l.cartons ?? 0;
                      const open = l.remaining > 0;
                      return (
                        <tr key={l.key} data-shipping-line={l.key}>
                          <Td>
                            <ItemName
                              name={productNameText(t, l.name)}
                              code={l.code}
                            />
                          </Td>
                          <Td
                            className="tabular-nums"
                            data-shipping-order-cartons={l.key}
                          >
                            <CartonHistory
                              t={t}
                              id={l.key}
                              total={number(l.ordered, 0)}
                              history={l.history}
                            />
                          </Td>
                          <Td
                            className="tabular-nums"
                            data-shipping-order-pieces={l.key}
                          >
                            {number(l.orderedPieces, 0)}
                          </Td>
                          <Td
                            className="tabular-nums"
                            data-shipping-cartons-left={l.key}
                          >
                            {number(open ? l.suggested : 0, 0)}
                          </Td>
                          <Td
                            className="tabular-nums"
                            data-shipping-pieces-left={l.key}
                          >
                            {number(l.remaining, 0)}
                          </Td>
                          <Td>
                            {!open ? (
                              <span
                                className="text-[11px] text-zinc-500"
                                data-shipping-all-out={l.key}
                              >
                                {t("orderShipping.allOut")}
                              </span>
                            ) : can(lineKey(l.key)) ? (
                              <Input
                                dense
                                name={`cartons_${l.key}`}
                                inputMode="numeric"
                                maxLength={7}
                                defaultValue={String(
                                  l.cartons ?? l.suggested ?? "",
                                )}
                                className="w-24"
                                aria-label={t("orderShipping.col.cartonsNow")}
                                data-shipping-cartons={l.key}
                              />
                            ) : (
                              String(l.cartons ?? "—")
                            )}
                            {l.suggested ? (
                              <span className="block text-[11px] text-zinc-500">
                                {t("orderShipping.suggested", {
                                  n: String(l.suggested),
                                })}
                              </span>
                            ) : null}
                            {/* Inspeção parcial (docs/FREIGHT_BOOKING.md):
                                quanto falta e quanto as caixas cobrem. */}
                            {open &&
                            (l.items.some((i) => i.taken > 0) ||
                              l.inspected < l.remaining) ? (
                              <span
                                className="block text-[11px] text-zinc-600"
                                data-shipping-pieces={l.key}
                              >
                                {t("inspectionSplit.line", {
                                  inspected: number(l.inspected, 0),
                                  remaining: number(l.remaining, 0),
                                })}
                              </span>
                            ) : null}
                            {/* Parcial: as peças de cada cor do item que não
                                vai inteiro (dono, 21/12/2026). */}
                            {l.items
                              .filter((i) => i.needsColors)
                              .map((i) => (
                                <div
                                  key={i.id}
                                  className="mt-2 space-y-1 rounded-md border border-amber-200 bg-amber-50/60 p-2"
                                  data-shipping-colors={i.id}
                                >
                                  <p className="text-[11px] font-medium text-zinc-700">
                                    {t("inspectionSplit.colors", {
                                      name: i.name,
                                      share: number(i.share, 0),
                                    })}
                                  </p>
                                  {i.colors.map((c, idx) => (
                                    <label
                                      key={c.color}
                                      className="flex items-center gap-2 text-[11px] text-zinc-700"
                                    >
                                      <span className="w-24 truncate">
                                        {c.color}
                                      </span>
                                      {can(lineKey(l.key)) ? (
                                        <>
                                          <input
                                            type="hidden"
                                            name={`colorname_${i.id}_${idx}`}
                                            value={c.color}
                                          />
                                          <Input
                                            dense
                                            name={`color_${i.id}_${idx}`}
                                            inputMode="numeric"
                                            maxLength={7}
                                            defaultValue={String(
                                              shipping?.colorPieces?.[i.id]?.[
                                                c.color
                                              ] ?? "",
                                            )}
                                            className="w-20"
                                            aria-label={c.color}
                                            data-shipping-color={`${i.id}:${idx}`}
                                          />
                                        </>
                                      ) : (
                                        <span className="font-semibold tabular-nums">
                                          {String(
                                            shipping?.colorPieces?.[i.id]?.[
                                              c.color
                                            ] ?? "—",
                                          )}
                                        </span>
                                      )}
                                      <span className="text-zinc-500">
                                        {t("inspectionSplit.colorLeft", {
                                          n: number(c.quantity, 0),
                                        })}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              ))}
                          </Td>
                          {/* Caixas que ainda ficam no pedido (dono,
                              23/12/2026): acompanha o que se digita. */}
                          <Td data-shipping-balance={l.key}>
                            <CartonBalance
                              field={`cartons_${l.key}`}
                              left={open ? l.suggested : 0}
                              cartons={
                                !open
                                  ? 0
                                  : (l.cartons ??
                                    (can(lineKey(l.key)) ? l.suggested : null))
                              }
                              intl={intlOf(t)}
                            />
                          </Td>
                          <Td data-shipping-balance-pieces={l.key}>
                            <CartonBalance
                              field={`cartons_${l.key}`}
                              left={open ? l.suggested : 0}
                              cartons={
                                !open
                                  ? 0
                                  : (l.cartons ??
                                    (can(lineKey(l.key)) ? l.suggested : null))
                              }
                              intl={intlOf(t)}
                              pieces={{
                                left: l.remaining,
                                perCarton: l.masterQty,
                              }}
                            />
                          </Td>
                          <Td className="tabular-nums">
                            {number(l.masterQty, 0)}
                          </Td>
                          <Td className="tabular-nums">
                            {c && l.masterQty && l.netUnitKg
                              ? number(c * l.masterQty * l.netUnitKg)
                              : "—"}
                          </Td>
                          <Td className="tabular-nums">
                            {c && l.masterQty && l.grossUnitKg
                              ? number(c * l.masterQty * l.grossUnitKg)
                              : "—"}
                          </Td>
                          <Td className="tabular-nums">
                            {c && l.cbmPerCarton
                              ? number(c * l.cbmPerCarton, 4)
                              : "—"}
                          </Td>
                          {reviewColumn ? (
                            <Td>
                              {lineDecision(
                                lineKey(l.key),
                                productNameText(t, l.name),
                              )}
                            </Td>
                          ) : null}
                          {/* P7: a conversa de cada produto na linha (o
                              primeiro item do produto, a chave da linha). */}
                          <ActionsTd>
                            <ChatOpenButton
                              target={{
                                orderId: order.id,
                                orderItemId: l.key,
                              }}
                              label={`${t("chat.openItem")}: ${productNameText(t, l.name)}`}
                            />
                          </ActionsTd>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
                <div
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                  data-shipping-totals
                >
                  {field(
                    "cartons",
                    t("orderShipping.field.cartons"),
                    <p className="text-sm font-semibold tabular-nums">
                      {number(view.totals.cartons, 0)}
                    </p>,
                  )}
                  {field(
                    "netTotal",
                    t("orderShipping.field.netTotal"),
                    <p className="text-sm font-semibold tabular-nums">
                      {number(view.totals.netKg)} kg
                    </p>,
                  )}
                  {field(
                    "grossTotal",
                    t("orderShipping.field.grossTotal"),
                    <p className="text-sm font-semibold tabular-nums">
                      {number(view.totals.grossKg)} kg
                    </p>,
                  )}
                  {field(
                    "cbmTotal",
                    t("orderShipping.field.cbmTotal"),
                    <p className="text-sm font-semibold tabular-nums">
                      {number(view.totals.cbm, 4)} m³
                    </p>,
                  )}
                </div>
                {/* Inspeção parcial: as caixas cobrem menos do que falta. O
                    resto fica no pedido, sem data, e o Supplier abre a nova
                    inspeção depois (dono, 23/12/2026). */}
                {view.partial ? (
                  <div data-shipping-partial-alert>
                    <Alert tone="warning">
                      {t("inspectionSplit.partial", {
                        inspected: number(inspected, 0),
                        remaining: number(remaining, 0),
                      })}
                    </Alert>
                  </div>
                ) : null}
              </div>
            ) : null}

            {editing ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <SubmitButton
                  variant="secondary"
                  name="intent"
                  value="save"
                  pendingText={t("requirement.sending")}
                  data-shipping-save
                >
                  {t("orderShipping.save")}
                </SubmitButton>
                {part ? null : (
                  <>
                    <SubmitButton
                      name="intent"
                      value="submit"
                      pendingText={t("requirement.sending")}
                      data-shipping-submit
                    >
                      {t("orderShipping.submit")}
                    </SubmitButton>
                    {missingText}
                  </>
                )}
              </div>
            ) : null}
          </form>

          {part ? null : reviewForm}
        </div>
      </Card>
    </div>
  );
}

/**
 * As caixas do produto no pedido; com inspeções já feitas, abre a lista do que
 * saiu em cada uma (dono, 23/12/2026).
 */
function CartonHistory({
  t,
  id,
  total,
  history,
}: {
  t: T;
  id: string;
  total: string;
  history: ShippingView["cartonLines"][number]["history"];
}) {
  if (!history.length) return <>{total}</>;
  const number = (n: number | null) =>
    n === null ? "—" : n.toLocaleString(intlOf(t));
  return (
    <details className="group/history" data-shipping-history={id}>
      <summary
        className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1 rounded font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden"
        title={t("orderShipping.history.open")}
      >
        {total}
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          className="h-3.5 w-3.5 transition-transform group-open/history:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 8l5 5 5-5" />
        </svg>
      </summary>
      <ul className="mt-1 space-y-0.5 text-[11px] whitespace-nowrap text-zinc-600">
        {history.map((h) => (
          <li key={h.part}>
            {t("orderShipping.history.line", {
              part: h.label,
              cartons: number(h.cartons),
              pieces: number(h.pieces),
            })}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Inspeção parcial (dono, 23/12/2026): o que falta fica no pedido, sem data,
 * e o Supplier abre a nova inspeção daqui. No lugar do quadro dos dados do
 * booking, que é de cada inspeção.
 */
export function InspectionRemainderCard({
  t,
  view,
  returnTo,
  error = null,
}: {
  t: T;
  view: ShippingView;
  returnTo: string;
  error?: string | null;
}) {
  const number = (n: number | null) =>
    n === null ? "—" : n.toLocaleString(intlOf(t));
  return (
    <div id="order-shipping" className="scroll-mt-24" data-inspection-remainder>
      <Card title={t("inspectionSplit.rest")}>
        <div className="space-y-3">
          <ActionError t={t}>
            {error ? errorTextFor(t, error, ["orderShipping.error"]) : null}
          </ActionError>
          <p className="max-w-3xl text-sm text-zinc-700">
            {t(
              view.canOpen
                ? "inspectionSplit.open.hint"
                : "inspectionSplit.open.waiting",
            )}
          </p>
          <Table dense>
            <thead>
              <tr>
                <Th>{t("orderShipping.col.product")}</Th>
                <Th>{t("inspectionSplit.rest.col")}</Th>
                <Th>{t("orderShipping.col.cartons")}</Th>
              </tr>
            </thead>
            <tbody>
              {view.cartonLines
                .filter((l) => l.remaining > 0)
                .map((l) => (
                  <tr key={l.key} data-inspection-remainder-line={l.key}>
                    <Td>
                      {l.code ? `${l.code} - ` : ""}
                      {productNameText(t, l.name)}
                    </Td>
                    <Td className="tabular-nums">{number(l.remaining)}</Td>
                    <Td className="tabular-nums">{number(l.suggested)}</Td>
                  </tr>
                ))}
            </tbody>
          </Table>
          {view.canOpen ? (
            <form action={openNextInspectionAction}>
              <input type="hidden" name="orderId" value={view.order.id} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <SubmitButton
                pendingText={t("requirement.sending")}
                data-inspection-open-next
              >
                {t("inspectionSplit.open")}
              </SubmitButton>
            </form>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

/**
 * As partes do "Como este passo anda" que não são por produto (dono,
 * 22/12/2026): os dados do pedido antes, as caixas e a validação depois.
 */
export function sampleStages(
  t: T,
  view: ShippingView,
): { before: ExtraStage[]; after: ExtraStage[] } {
  const filled = SAMPLE_SUPPLIER_FIELDS.filter(
    (f) => !!view.shipping?.[f]?.trim(),
  ).length;
  const ordered = view.units.reduce((n, u) => n + u.ordered, 0);
  const boxed = view.units.reduce((n, u) => n + u.boxed, 0);
  const yes = view.evidence.filter((e) => view.review[e]?.ok === true).length;
  const stage = (
    id: "data" | "boxes" | "validation",
    who: ExtraStage["who"],
    done: number,
    total: number,
  ): ExtraStage => ({
    id: `sample-${id}`,
    label: t(`orderShipping.stage.${id}`),
    who,
    done,
    total,
    count: t(`orderShipping.stage.${id}.count`, {
      done: String(done),
      total: String(total),
    }),
  });
  const trading = view.supplier?.type === "trading" ? "trading" : "supplier";
  return {
    before: [stage("data", trading, filled, SAMPLE_SUPPLIER_FIELDS.length)],
    after: [
      stage("boxes", trading, boxed, ordered),
      stage("validation", "wellmix", yes, view.evidence.length),
    ],
  };
}

/**
 * Montagem de caixas do pedido de amostras (dono, 22/12/2026): o modal que
 * monta e fecha cada caixa, só com os produtos aprovados, e o resumo das
 * caixas na tela.
 */
function SampleBoxes({
  t,
  view,
  hidden,
  editing,
  decision,
  number,
}: {
  t: T;
  /** O pedido de amostras: a conversa de cada produto na linha (P7). */
  view: ShippingView;
  hidden: ReactNode;
  editing: boolean;
  decision: (key: string, label: string) => ReactNode;
  number: (n: number | null, places?: number) => string;
}) {
  const left = view.units.filter((u) => u.remaining > 0);
  // Só o produto com a amostra aprovada entra nas caixas.
  const ready = left.filter((u) => u.approved);
  const waiting = [
    ...new Set(
      view.units
        .filter((u) => !u.approved)
        .map((u) => productNameText(t, u.name)),
    ),
  ];
  const ordered = view.units.reduce((n, u) => n + u.ordered, 0);
  const boxed = view.units.reduce((n, u) => n + u.boxed, 0);
  const cbm = view.boxes.reduce((n, b) => n + (boxCbm(b) ?? 0), 0);
  const unitName = (u: { name: string; variation: string | null }) =>
    `${productNameText(t, u.name)}${u.variation ? ` · ${u.variation}` : ""}`;
  const newBox = () => (
    <ActionForm
      action={addShippingBoxStateAction}
      errors={errorTextsFor(t, ["orderShipping.error", "orders.error"])}
      fallbackError={`${t("common.error")} ({code})`}
      pendingLabel={t("requirement.sending")}
      data-shipping-new-box
    >
      {hidden}
      <div className="space-y-3">
        <p className="text-xs text-zinc-500">{t("orderShipping.newBoxHint")}</p>
        {/* O buscador filtra ao digitar (nome, variação ou código); a
            quantidade da linha escondida continua valendo (dono,
            23/12/2026). */}
        <Table
          alwaysSearch
          paginated={false}
          className="max-h-[45vh] overflow-y-auto"
          data-shipping-box-products
        >
          <thead className="sticky top-0 z-10">
            <tr>
              <Th className="bg-zinc-50">{t("orderShipping.col.product")}</Th>
              <Th className="bg-zinc-50">{t("orderShipping.col.remaining")}</Th>
              <Th className="bg-zinc-50">{t("orderShipping.col.inBox")}</Th>
            </tr>
          </thead>
          <tbody>
            {ready.map((u, i) => (
              <tr key={`${u.orderItemId}|${u.variation ?? ""}`}>
                <Td>
                  {unitName(u)}
                  {u.code ? (
                    <span className="block font-mono text-xs text-zinc-500">
                      {u.code}
                    </span>
                  ) : null}
                </Td>
                <Td className="tabular-nums">{number(u.remaining, 0)}</Td>
                <Td>
                  <input
                    type="hidden"
                    name={`unit_${i}`}
                    value={`${u.orderItemId}|${u.variation ?? ""}`}
                  />
                  <Input
                    dense
                    type="number"
                    min={0}
                    max={u.remaining}
                    name={`qty_${i}`}
                    defaultValue="0"
                    className="w-24"
                    aria-label={`${t("orderShipping.col.inBox")}: ${unitName(u)}`}
                    data-shipping-box-qty={i}
                  />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <div className="grid gap-2 sm:grid-cols-4">
          {(["lengthCm", "widthCm", "heightCm"] as const).map((f) => (
            <label key={f} className="text-xs text-zinc-600">
              {t(k(`orderShipping.${f}`))}
              <Input
                name={f}
                inputMode="decimal"
                maxLength={10}
                required
                className="mt-0.5"
                data-shipping-box-size={f}
              />
            </label>
          ))}
          <label className="text-xs text-zinc-600">
            {t("orderShipping.label")}
            <Input
              name="label"
              maxLength={80}
              required
              className="mt-0.5"
              data-shipping-box-label
            />
          </label>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <PhotoInput
            name="photo"
            multiple={false}
            direct
            required
            label={t("orderShipping.boxPhoto")}
            pendingLabel={t("requirement.sending")}
            uploadingLabel={t("photo.uploading")}
            failedLabel={t("photo.failed")}
          />
          {/* A foto e o vídeo da caixa (dono, 23/12/2026). */}
          <label className="text-xs text-zinc-600">
            {t("orderShipping.boxVideo")}
            <Input
              type="file"
              name="video"
              accept="video/*"
              required
              className="mt-0.5"
              data-shipping-box-video
            />
          </label>
        </div>
        <SubmitButton
          pendingText={t("requirement.sending")}
          data-shipping-box-close
        >
          {t("orderShipping.closeBox")}
        </SubmitButton>
      </div>
    </ActionForm>
  );
  return (
    <div className="space-y-3" data-shipping-boxes>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {editing && left.length ? (
          <QuickDialog
            // Caixa fechada: o modal renasce fechado e em branco.
            key={view.boxes.length}
            label={t("orderShipping.buildBox")}
            title={t("orderShipping.box", { n: String(view.boxes.length + 1) })}
            closeLabel={t("bulkFill.close")}
            tone="primary"
            size="lg"
            disabled={!ready.length}
            closeOnSubmit={false}
            className="px-4! py-2! text-sm"
            data-shipping-build-box="1"
          >
            {newBox()}
          </QuickDialog>
        ) : null}
        <p className="text-sm text-zinc-700" data-shipping-boxes-summary>
          {t("orderShipping.boxes.summary", {
            boxes: String(view.boxes.length),
            done: String(boxed),
            total: String(ordered),
            cbm: number(view.boxes.length ? cbm : null, 4),
          })}
        </p>
      </div>
      {waiting.length ? (
        <p
          className="text-xs text-amber-700"
          data-shipping-boxes-waiting={waiting.length}
        >
          {t("orderShipping.boxes.waiting", { list: waiting.join(", ") })}
        </p>
      ) : null}

      {view.boxes.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {view.boxes.map((b, index) => (
            <div
              key={b.id}
              className={cx(
                "rounded-lg border p-3",
                view.review[`box.${b.id}`]?.ok === false
                  ? "border-red-300 bg-red-50/60"
                  : "border-zinc-200",
              )}
              data-shipping-box={b.id}
            >
              <div className="flex items-start gap-3">
                {b.photoDocumentId ? (
                  <a
                    href={`/api/files/${b.photoDocumentId}`}
                    target="_blank"
                    rel="noopener"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */}
                    <img
                      src={`/api/files/${b.photoDocumentId}`}
                      alt={t("orderShipping.boxPhoto")}
                      className="h-20 w-20 rounded-lg border border-zinc-200 object-cover"
                    />
                  </a>
                ) : null}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold text-zinc-900">
                    {t("orderShipping.box", { n: String(index + 1) })}
                    {b.label ? ` · ${b.label}` : ""}
                  </p>
                  <p className="text-xs text-zinc-600">
                    {number(b.lengthCm, 1)} × {number(b.widthCm, 1)} ×{" "}
                    {number(b.heightCm, 1)} cm · {number(boxCbm(b), 4)} m³
                  </p>
                  {b.videoDocumentId ? (
                    <a
                      href={`/api/files/${b.videoDocumentId}`}
                      target="_blank"
                      rel="noopener"
                      className="text-xs font-medium text-brand-700 hover:underline"
                      data-shipping-box-video-link={b.id}
                    >
                      ▶ {t("orderShipping.boxVideo.open")}
                    </a>
                  ) : null}
                  <ul className="mt-1 text-xs text-zinc-700">
                    {b.items.map((i) => {
                      const u = view.units.find(
                        (x) =>
                          x.orderItemId === i.orderItemId &&
                          (x.variation ?? null) === (i.variation ?? null),
                      );
                      return (
                        <li key={`${i.orderItemId}|${i.variation ?? ""}`}>
                          {u ? unitName(u) : i.orderItemId}: {i.qty}
                        </li>
                      );
                    })}
                  </ul>
                </div>
                {editing ? (
                  <form action={removeShippingBoxAction}>
                    {hidden}
                    <input type="hidden" name="boxId" value={b.id} />
                    <ConfirmDeleteButton
                      label={t("orderShipping.removeBox")}
                      confirmText={t("orderShipping.removeBoxConfirm")}
                      className="h-7! w-7!"
                    />
                  </form>
                ) : null}
              </div>
              {decision(
                `box.${b.id}`,
                t("orderShipping.box", { n: String(index + 1) }),
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
