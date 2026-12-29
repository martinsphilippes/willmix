import Link from "next/link";
import type { getT } from "@/i18n/server";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { errorTextFor } from "@/i18n/error-text";
import { getStore } from "@/lib/db";
import {
  INSPECTION_CHECK_FIELDS,
  INSPECTION_FIELD_RULES,
  INSPECTION_MEASURE_FIELDS,
  INSPECTION_UPLOAD_SLOTS,
  canEditEvidence,
  fieldEvidence,
  sheetCompletion,
  sheetEditable,
  type InspectionField,
} from "@/lib/inspection-sheet";
import type {
  InspectionSheetLine,
  InspectionSheetView,
} from "@/lib/services/inspection-sheet";
import {
  Alert,
  Badge,
  Card,
  OpenLink,
  Table,
  Td,
  TextLink,
  Th,
  cx,
  formatDate,
} from "@/components/ui";
import { ActionError } from "@/components/action-error";
import { CompletionBar, CompletionTd } from "@/components/situation-cells";
import { ActionsTd, ActionsTh } from "@/components/table-parts";
import { ChatOpenButton } from "@/components/chat-open-button";
import { SubmitButton } from "@/components/submit-button";
import {
  reviewInspectionSheetAction,
  saveInspectionSheetAction,
} from "@/app/app/actions/inspection-sheet";
import { Input } from "@/components/ui";
import { InspectionToleranceWatch } from "@/components/inspection-tolerance-watch";
import {
  BulkFillScope,
  BulkSelectAll,
  BulkSelectRow,
  BulkSelectionBar,
} from "@/components/step-bulk-fill";
import {
  InspectionBulkFillButton,
  type InspectionBulkLabels,
} from "@/components/inspection-bulk-fill";
import {
  sheetValueMessages,
  toleranceProps,
} from "@/components/inspection-field-props";

type T = Awaited<ReturnType<typeof getT>>;

const FORM_ID = "inspection-sheet-form";

/** Os dados na tabela: os do mapa e as medidas. */
const TABLE_FIELDS: InspectionField[] = [
  ...INSPECTION_CHECK_FIELDS,
  ...INSPECTION_MEASURE_FIELDS,
];

export const inspectionStatusTone = {
  draft: "neutral",
  submitted: "warning",
  approved: "success",
  rejected: "danger",
} as const;

/** Fotos e vídeo enviados × pedidos; dados informados × pedidos. */
function counts(line: InspectionSheetLine) {
  const { row } = line;
  const slots = INSPECTION_UPLOAD_SLOTS.filter((s) =>
    s.key === "video" ? true : row.evidence.includes(s.key),
  );
  const photosDone = slots.filter((s) => line.photos[s.key]?.length).length;
  const fields = INSPECTION_CHECK_FIELDS.filter((f) =>
    row.evidence.includes(fieldEvidence(f)),
  );
  const fieldsDone = fields.filter(
    (f) => row.cells[f].informed !== null,
  ).length;
  const yes = row.evidence.filter((e) => row.reviews[e]?.ok === true).length;
  return {
    photos: `${photosDone}/${slots.length}`,
    data: `${fieldsDone}/${fields.length}`,
    yes,
    no: row.rejectedEvidence.length,
    total: row.evidence.length,
    alerts: row.alerts.length + row.aiAlerts.length,
  };
}

/*
 * A lista dos produtos da inspeção (docs/INSPECTION_SHEET.md, seção 10):
 * uma linha por produto do pedido (as variações juntas), com o andamento das
 * fotos, dos dados e da validação. Tudo se faz na tela do produto, aberta
 * pelo nome ou pelo ícone padrão no fim da linha (`hrefOf`). No celular em
 * pé (`phoneList`), a lista no lugar da tabela.
 */
export async function InspectionSheetCard({
  t,
  view,
  returnTo = null,
  error = null,
  done = null,
  hrefOf,
  phoneList = false,
}: {
  t: T;
  view: InspectionSheetView;
  returnTo?: string | null;
  error?: string | null;
  done?: string | null;
  /** A tela do produto. */
  hrefOf: (itemId: string) => string;
  phoneList?: boolean;
}) {
  const { order, lines, progress, canReview } = view;
  const errorCode = error ?? "";
  const errorText = errorCode
    ? errorTextFor(t, errorCode, [
        "inspectionSheet.error",
        "production.error",
        "orders.error",
      ])
    : null;
  const doneKey = `inspectionSheet.done.${done ?? ""}` as DictionaryKey;
  const senderIds = [
    ...new Set(
      lines.map((l) => l.sheet?.submittedByUserId).filter(Boolean) as string[],
    ),
  ];
  const senders = new Map(
    (senderIds.length
      ? await getStore().list("users", { filter: { id: senderIds } })
      : []
    ).map((u) => [u.id, u.name]),
  );
  // "Aprovar todos": os enviados sem nenhum Não gravado.
  const approvable = lines.filter(
    (l) => l.row.status === "submitted" && !l.row.rejectedEvidence.length,
  );
  const phoneOnly = phoneList && lines.length > 0;
  // Linhas que o Supplier (ou a Wellmix por ele) preenche na tabela.
  const fillable = lines.filter(
    (l) => view.canFill && sheetEditable(l.row.status),
  );
  // Preenchimento em massa (dono, 21/12/2026, como na Embalagem): por
  // coluna, os produtos com o campo aberto.
  const bulkIds = new Map(
    TABLE_FIELDS.map((f) => [
      f,
      lines.filter((l) => fieldOpen(view, l, f)).map((l) => l.item.id),
    ]),
  );
  const bulkOn = [...bulkIds.values()].some((ids) => ids.length > 0);
  const messages = sheetValueMessages(t);
  const bulkLabels: InspectionBulkLabels = {
    button: t("bulkFill.button"),
    buttonHint: t("bulkFill.buttonHint"),
    title: t("bulkFill.title"),
    close: t("bulkFill.close"),
    applies: t("inspectionV2.bulk.applies"),
    skipped: t("inspectionV2.bulk.skipped"),
    none: t("inspectionV2.bulk.none"),
    value: t("inspectionV2.bulk.value"),
    apply: t("bulkFill.apply"),
  };
  // Com a caixa de marcar, ela é a primeira coluna fixa.
  const left = bulkOn
    ? { photo: "left-10", product: "left-24" }
    : { photo: "left-0", product: "left-14" };

  return (
    <div id="inspection-sheet" className="scroll-mt-24 space-y-3">
      <ActionError t={t}>{errorText}</ActionError>
      {t(doneKey) !== doneKey ? (
        <Alert tone="success">{t(doneKey)}</Alert>
      ) : null}
      {view.doneOutside ? (
        <Alert tone="info">
          <span data-inspection-sheet-outside>
            {t("inspectionSheet.doneOutside")}
          </span>
        </Alert>
      ) : null}
      {progress.approvedAll ? (
        <Alert tone="success">
          <span data-inspection-sheet-concluded>
            {t("inspectionSheet.review.concluded")}
          </span>
        </Alert>
      ) : null}

      <Card
        title={t("inspectionSheet.open")}
        actions={
          <span className="flex flex-wrap items-center gap-3">
            <span
              className="text-xs text-zinc-500"
              data-inspection-sheet-progress
            >
              {t("inspectionSheet.orderProgress", {
                approved: String(progress.approved),
                total: String(progress.total),
                submitted: String(progress.submitted),
              })}
            </span>
            {returnTo ? (
              <TextLink
                href={`/app/orders/${order.id}/inspection-sheet`}
                data-inspection-sheet-full
              >
                {t("inspectionSheet.fullScreen")}
              </TextLink>
            ) : null}
          </span>
        }
      >
        <p
          className={cx(
            "mb-3 max-w-4xl text-xs leading-relaxed text-zinc-500",
            phoneOnly && "hidden sm:block",
          )}
        >
          {t("inspectionV2.legend")}
        </p>
        {phoneOnly ? (
          <ProductPhoneList t={t} lines={lines} hrefOf={hrefOf} />
        ) : null}
        {lines.length === 0 ? (
          <p className="text-sm text-zinc-500">
            {t("inspectionSheet.noProducts")}
          </p>
        ) : (
          <BulkFillScope>
            <div className={cx(phoneOnly && "hidden sm:block")}>
              {bulkOn ? (
                <BulkSelectionBar
                  labels={{
                    selected: t("bulkFill.selected"),
                    clear: t("bulkFill.clear"),
                    hint: t("inspectionV2.bulk.hint"),
                  }}
                />
              ) : null}
              {/* A busca filtra a tabela ao digitar, em todas as colunas e no
              valor dos campos (dono, 21/12/2026, como na Embalagem). */}
              <Table
                alwaysSearch
                paginated={false}
                className="max-h-[75vh] overflow-y-auto"
              >
                <thead className="sticky top-0 z-20">
                  <tr>
                    {bulkOn ? (
                      <Th className="sticky left-0 z-10 w-10 bg-zinc-50">
                        <BulkSelectAll
                          ids={fillable.map((l) => l.item.id)}
                          label={t("bulkFill.selectAll")}
                        />
                      </Th>
                    ) : null}
                    <Th
                      className={cx("sticky z-10 w-14 bg-zinc-50", left.photo)}
                    >
                      {t("stepProducts.col.photo")}
                    </Th>
                    <Th
                      className={cx(
                        "sticky z-10 min-w-48 bg-zinc-50",
                        left.product,
                      )}
                    >
                      {t("inspectionSheet.col.product")}
                    </Th>
                    <Th className="bg-zinc-50">{t("stepItems.col.status")}</Th>
                    {/* Completude de cada produto (dono, 28/12/2026). */}
                    <Th className="bg-zinc-50" data-inspection-completion-head>
                      {t("orderTable.head.completion")}
                    </Th>
                    <Th className="bg-zinc-50">
                      {t("inspectionV2.col.photos")}
                    </Th>
                    <Th className="bg-zinc-50">{t("inspectionV2.col.data")}</Th>
                    {/* Os dados preenchidos na própria tabela (dono, 20/12/2026). */}
                    {TABLE_FIELDS.map((f) => {
                      const label = t(
                        `inspectionV2.field.${f}` as DictionaryKey,
                      );
                      const ids = bulkIds.get(f) ?? [];
                      return (
                        <Th
                          key={f}
                          className="min-w-32 bg-zinc-50 normal-case"
                          data-inspection-col={f}
                        >
                          <span className="block">{label}</span>
                          {ids.length ? (
                            <InspectionBulkFillButton
                              field={f}
                              fieldLabel={label}
                              fillable={ids}
                              labels={bulkLabels}
                              messages={messages}
                            />
                          ) : null}
                        </Th>
                      );
                    })}
                    <Th className="bg-zinc-50">
                      {t("inspectionV2.col.alerts")}
                    </Th>
                    <Th className="bg-zinc-50">
                      {t("inspectionV2.col.review")}
                    </Th>
                    <Th className="min-w-48 bg-zinc-50">
                      {t("stepItems.col.note")}
                    </Th>
                    <Th className="bg-zinc-50">{t("stepItems.col.sentBy")}</Th>
                    <Th className="bg-zinc-50">{t("stepItems.col.sentAt")}</Th>
                    <ActionsTh label={t("tableParts.actions")} />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => {
                    const c = counts(line);
                    const sent =
                      line.sheet?.submittedAt && line.row.status !== "draft";
                    return (
                      <tr
                        key={line.item.id}
                        id={`item-${line.item.id}`}
                        data-inspection-sheet-row={line.item.id}
                        data-inspection-sheet-status={line.row.status}
                        className="scroll-mt-24"
                      >
                        {bulkOn ? (
                          <Td className="sticky left-0 z-10 w-10 bg-white">
                            {fillable.includes(line) ? (
                              <BulkSelectRow
                                id={line.item.id}
                                label={t("bulkFill.select", {
                                  name: productNameText(t, line.item.name),
                                })}
                              />
                            ) : null}
                          </Td>
                        ) : null}
                        <Td
                          className={cx(
                            "sticky z-10 w-14 bg-white",
                            left.photo,
                          )}
                        >
                          <PhotoGallery
                            name={productNameText(t, line.item.name)}
                            className="h-10 w-10"
                            {...galleryProps(
                              t,
                              line.photoId
                                ? [{ documentId: line.photoId, kind: null }]
                                : [],
                            )}
                          />
                        </Td>
                        <Td
                          className={cx("sticky z-10 bg-white", left.product)}
                        >
                          <Link
                            href={hrefOf(line.item.id)}
                            className="font-medium text-zinc-900 hover:text-brand-700 hover:underline"
                            data-inspection-sheet-name
                          >
                            {index + 1}. {productNameText(t, line.item.name)}
                          </Link>
                          {/* O código do produto em cinza abaixo do nome (P17). */}
                          {line.row.code ? (
                            <span className="block font-mono text-xs text-zinc-500">
                              {line.row.code}
                            </span>
                          ) : null}
                          {line.items.length > 1 ? (
                            <span className="block text-xs text-zinc-500">
                              {t("inspectionV2.variants", {
                                n: String(line.items.length),
                              })}
                            </span>
                          ) : null}
                        </Td>
                        <Td className="whitespace-nowrap">
                          <Badge tone={inspectionStatusTone[line.row.status]}>
                            {t(
                              `inspectionSheet.status.${line.row.status}` as DictionaryKey,
                            )}
                          </Badge>
                        </Td>
                        <CompletionTd c={sheetCompletion(line.row)} t={t} />
                        <Td className="whitespace-nowrap tabular-nums">
                          {c.photos}
                        </Td>
                        <Td className="whitespace-nowrap tabular-nums">
                          {c.data}
                        </Td>
                        {TABLE_FIELDS.map((f) => (
                          <FieldCell
                            key={f}
                            t={t}
                            view={view}
                            line={line}
                            field={f}
                          />
                        ))}
                        <Td className="whitespace-nowrap">
                          {c.alerts ? (
                            <Badge tone="danger">{String(c.alerts)}</Badge>
                          ) : (
                            "—"
                          )}
                        </Td>
                        <Td className="whitespace-nowrap text-xs">
                          {line.row.status === "draft"
                            ? "—"
                            : t("inspectionV2.col.reviewCount", {
                                yes: String(c.yes),
                                no: String(c.no),
                                total: String(c.total),
                              })}
                        </Td>
                        <Td className="min-w-48 text-xs">
                          {line.row.rejectedEvidence.length ? (
                            <span
                              className="text-red-700"
                              data-inspection-sheet-note
                            >
                              {line.row.rejectedEvidence
                                .map((key) => line.row.reviews[key]?.note)
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          ) : line.row.status === "rejected" &&
                            line.sheet?.reviewNote ? (
                            <span
                              className="text-red-700"
                              data-inspection-sheet-note
                            >
                              {line.sheet.reviewNote}
                            </span>
                          ) : line.inspection?.result === "rejected" ? (
                            <span
                              className="font-medium text-red-700"
                              data-inspection-sheet-quality="rejected"
                            >
                              {t("inspectionSheet.quality.rejected", {
                                n: String(line.inspection.round),
                              })}
                            </span>
                          ) : (
                            "—"
                          )}
                        </Td>
                        <Td className="whitespace-nowrap">
                          {sent
                            ? (senders.get(
                                line.sheet?.submittedByUserId ?? "",
                              ) ?? "—")
                            : "—"}
                        </Td>
                        <Td className="whitespace-nowrap">
                          {sent
                            ? formatDate(line.sheet?.submittedAt ?? null, t)
                            : "—"}
                        </Td>
                        <ActionsTd>
                          {/* P7: a conversa de cada produto na linha. */}
                          <ChatOpenButton
                            target={{
                              orderId: order.id,
                              orderItemId: line.item.id,
                            }}
                            label={`${t("chat.openItem")}: ${productNameText(t, line.item.name)}`}
                          />
                          <OpenLink
                            href={hrefOf(line.item.id)}
                            label={t("stepProducts.open")}
                            data-inspection-sheet-open
                          />
                        </ActionsTd>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </BulkFillScope>
        )}
        {fillable.length ? (
          <form
            id={FORM_ID}
            action={saveInspectionSheetAction}
            className={cx(
              "mt-4 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center",
              phoneOnly ? "hidden sm:flex" : "flex",
            )}
            data-inspection-sheet-form
          >
            <InspectionToleranceWatch formId={FORM_ID} messages={messages} />
            <input type="hidden" name="orderId" value={order.id} />
            {returnTo ? (
              <input type="hidden" name="returnTo" value={returnTo} />
            ) : null}
            {fillable.map((l) => (
              <input
                key={l.item.id}
                type="hidden"
                name="itemId"
                value={l.item.id}
              />
            ))}
            <SubmitButton
              variant="secondary"
              name="intent"
              value="save"
              pendingText={t("requirement.sending")}
              data-inspection-sheet-save
            >
              {t("inspectionV2.table.save")}
            </SubmitButton>
            <SubmitButton
              name="intent"
              value="submit"
              pendingText={t("requirement.sending")}
              data-inspection-sheet-submit
            >
              {t("inspectionV2.table.submit")}
            </SubmitButton>
            <SubmitButton
              variant="danger"
              name="intent"
              value="submit_anyway"
              pendingText={t("requirement.sending")}
              hidden={!fillable.some((l) => l.row.alerts.length)}
              data-inspection-anyway
            >
              {t("inspectionV2.anyway")}
            </SubmitButton>
            <p className="text-xs text-zinc-500 sm:max-w-xl">
              {t("inspectionV2.table.hint")}
            </p>
          </form>
        ) : null}
        {canReview && approvable.length > 1 ? (
          <form action={reviewInspectionSheetAction} className="mt-4">
            <input type="hidden" name="orderId" value={order.id} />
            {returnTo ? (
              <input type="hidden" name="returnTo" value={returnTo} />
            ) : null}
            <input type="hidden" name="decision" value="approved" />
            {approvable.map((l) => (
              <input
                key={l.item.id}
                type="hidden"
                name="itemId"
                value={l.item.id}
              />
            ))}
            <SubmitButton
              pendingText={t("requirement.sending")}
              data-inspection-sheet-approve-all
            >
              {t("inspectionSheet.review.approveAll", {
                n: String(approvable.length),
              })}
            </SubmitButton>
          </form>
        ) : null}
      </Card>
    </div>
  );
}

/** Celular em pé: os produtos numa lista; o toque abre a tela do produto. */
function ProductPhoneList({
  t,
  lines,
  hrefOf,
}: {
  t: T;
  lines: InspectionSheetLine[];
  hrefOf: (itemId: string) => string;
}) {
  return (
    <div className="sm:hidden" data-inspection-phone-list>
      <p className="mb-2 text-xs leading-relaxed text-zinc-500">
        {t("inspectionSheet.phone.hint")}
      </p>
      <ul className="-mx-1 divide-y divide-zinc-200/80">
        {lines.map((line, index) => {
          const name = productNameText(t, line.item.name);
          const missing =
            line.row.missingSlots.length + line.row.missingFields.length;
          return (
            <li key={line.item.id}>
              <Link
                href={hrefOf(line.item.id)}
                className="flex min-h-14 items-center gap-3 rounded-lg px-1 py-2 active:bg-brand-50"
                data-inspection-phone-row={line.item.id}
              >
                {line.photoId ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */
                  <img
                    src={`/api/files/${line.photoId}`}
                    alt=""
                    loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-md border border-zinc-200 bg-zinc-50 object-cover"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="h-11 w-11 shrink-0 rounded-md border border-zinc-200 bg-zinc-50"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug text-zinc-900">
                    {index + 1}. {name}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone={inspectionStatusTone[line.row.status]}>
                      {t(
                        `inspectionSheet.status.${line.row.status}` as DictionaryKey,
                      )}
                    </Badge>
                    <CompletionBar c={sheetCompletion(line.row)} />
                    {sheetEditable(line.row.status) && missing ? (
                      <span className="text-xs text-amber-700">
                        {t("inspectionSheet.product.missingCount", {
                          n: String(missing),
                        })}
                      </span>
                    ) : null}
                  </span>
                </span>
                <span aria-hidden className="shrink-0 text-lg text-zinc-400">
                  ›
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** O campo do dado está aberto na linha para quem vê. */
function fieldOpen(
  view: InspectionSheetView,
  line: InspectionSheetLine,
  field: InspectionField,
) {
  const rule = INSPECTION_FIELD_RULES[field];
  const cell = line.row.cells[field];
  if (rule.inner && !line.row.inner && field !== "innerQty") return false;
  return (
    view.canFill &&
    sheetEditable(line.row.status) &&
    cell.fillable &&
    canEditEvidence(line.row, fieldEvidence(field))
  );
}

/**
 * Um dado na tabela (dono, 20/12/2026): o campo para quem preenche, já com
 * o alerta dos 5% (conferência cega para quem é de fora); para os outros, o
 * informado (em vermelho fora da tolerância).
 */
function FieldCell({
  t,
  view,
  line,
  field,
}: {
  t: T;
  view: InspectionSheetView;
  line: InspectionSheetLine;
  field: InspectionField;
}) {
  const rule = INSPECTION_FIELD_RULES[field];
  const cell = line.row.cells[field];
  if (rule.inner && !line.row.inner && field !== "innerQty")
    return <Td className="text-zinc-400">—</Td>;
  const open = fieldOpen(view, line, field);
  const name = `${field}_${line.item.id}`;
  const shown = rule.source === "check" ? cell.informed : cell.value;
  if (!open)
    return (
      <Td
        className={cx(
          "whitespace-nowrap tabular-nums",
          cell.outOfRange && "font-semibold text-red-700",
        )}
        data-inspection-cell={name}
      >
        {shown === null ? "—" : String(shown)}
      </Td>
    );
  const missing = line.row.missingFields.includes(field);
  return (
    <Td className="align-top" data-inspection-cell={name}>
      <Input
        dense
        form={FORM_ID}
        name={name}
        inputMode={rule.kind === "decimal" ? "decimal" : "numeric"}
        maxLength={20}
        defaultValue={
          rule.source === "check"
            ? cell.informed === null
              ? ""
              : String(cell.informed)
            : cell.from === "supplier" && cell.value !== null
              ? String(cell.value)
              : ""
        }
        aria-label={t(`inspectionV2.field.${field}` as DictionaryKey)}
        {...toleranceProps(view.blind, view.order.id, line, field)}
        className={cx(
          "w-28",
          cell.outOfRange
            ? "border-red-500 bg-red-50"
            : missing && "field-missing",
        )}
      />
      <p
        className="mt-0.5 max-w-28 text-[11px] font-medium text-red-700"
        data-field-error={name}
        hidden
      />
      {rule.tolerance ? (
        <p
          className="mt-0.5 max-w-28 text-[11px] font-medium text-red-700"
          data-tolerance-alert={name}
          hidden={!cell.outOfRange}
        >
          {rule.tolerance === "exact"
            ? t("inspectionV2.data.alertCode")
            : t("inspectionV2.data.alert")}
        </p>
      ) : null}
    </Td>
  );
}
