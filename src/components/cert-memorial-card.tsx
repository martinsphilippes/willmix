import { ActionError } from "./action-error";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  CERT_COLUMNS,
  MEMORIAL_COLUMNS,
  type MemorialCell,
  type MemorialColumn,
  type MemorialGroup,
} from "@/lib/cert-memorial";
import type { MemorialLine, MemorialView } from "@/lib/services/cert-memorial";
import {
  saveCertMemorialAction,
  saveCertMemorialResultAction,
} from "@/app/app/actions/cert-memorial";
import { SubmitButton } from "./submit-button";
import { ChatOpenButton } from "./chat-open-button";
import { ActionsTd, ActionsTh, ItemCode } from "./table-parts";
import {
  Alert,
  Badge,
  Card,
  Input,
  Select,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  rowClass,
} from "./ui";

/*
 * Memorial de certificação no passo Certificação (dono, 06/12/2026;
 * docs/CERTIFICATION.md, "Memorial de certificação por produto"): no pedido,
 * uma linha por produto com o que falta e a planilha para baixar; no produto
 * aberto, as colunas da planilha em blocos, com a origem de cada dado, o que
 * falta em vermelho, o envio à certificadora e a parte da certificadora.
 */

const colLabel = (t: Translate, id: string) =>
  t(`certMemorial.col.${id}` as DictionaryKey);

function stateOf(line: MemorialLine): {
  key: DictionaryKey;
  tone: "success" | "warning" | "danger" | "info";
} {
  if (Object.keys(line.cert).length)
    return { key: "certMemorial.state.certDone", tone: "success" };
  if (line.sent) return { key: "certMemorial.state.sent", tone: "info" };
  if (line.missing.length)
    return { key: "certMemorial.state.missing", tone: "danger" };
  return { key: "certMemorial.state.ready", tone: "warning" };
}

const ERRORS = new Set([
  "cert_memorial_incomplete",
  "cert_memorial_number",
  "cert_memorial_item",
  "cert_memorial_closed",
  "stage_not_active",
]);

function YesNo({
  t,
  name,
  value,
  missing,
}: {
  t: Translate;
  name: string;
  value: string | null;
  missing: boolean;
}) {
  return (
    <Select
      dense
      name={name}
      defaultValue={value ?? ""}
      className={missing ? "field-missing" : undefined}
    >
      <option value="">{t("certMemorial.choose")}</option>
      <option value="Sim">{t("certMemorial.yes")}</option>
      <option value="Não">{t("certMemorial.no")}</option>
    </Select>
  );
}

function FieldInput({
  t,
  column,
  value,
  missing,
  disabled,
}: {
  t: Translate;
  column: MemorialColumn;
  value: string | null;
  missing: boolean;
  disabled?: boolean;
}) {
  const name = `m_${column.id}`;
  if (disabled)
    return (
      <span className="text-sm text-zinc-900">
        {column.kind === "yesno" && value
          ? t(value === "Sim" ? "certMemorial.yes" : "certMemorial.no")
          : column.kind === "date" && value
            ? formatDate(value, t)
            : (value ?? "—")}
      </span>
    );
  if (column.kind === "yesno")
    return <YesNo t={t} name={name} value={value} missing={missing} />;
  return (
    <Input
      dense
      name={name}
      type={column.kind === "date" ? "date" : "text"}
      inputMode={column.kind === "int" ? "numeric" : undefined}
      defaultValue={value ?? ""}
      maxLength={300}
      className={missing ? "field-missing" : undefined}
    />
  );
}

function GroupFields({
  t,
  group,
  cells,
  editable,
  photoId,
  name,
}: {
  t: Translate;
  group: MemorialGroup;
  cells: MemorialCell[];
  editable: boolean;
  photoId: string | null;
  name: string;
}) {
  const columns = MEMORIAL_COLUMNS.filter((c) => c.group === group);
  return (
    <fieldset className="space-y-2" data-cert-memorial-group={group}>
      <legend className="text-sm font-semibold text-zinc-700">
        {t(`certMemorial.group.${group}` as DictionaryKey)}
      </legend>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {columns.map((column) => {
          const cell = cells.find((c) => c.id === column.id);
          if (!cell) return null;
          return (
            <div
              key={column.id}
              data-cert-memorial-field={column.id}
              data-missing={cell.missing ? "1" : undefined}
              className="min-w-0"
            >
              <div className="mb-0.5 flex flex-wrap items-center gap-1 text-xs text-zinc-600">
                <span
                  className={
                    cell.missing ? "font-medium text-amber-800" : undefined
                  }
                >
                  {colLabel(t, column.id)}
                  {cell.required ? " *" : ""}
                </span>
                <span className="text-zinc-400">({column.col})</span>
                {cell.origin && cell.value ? (
                  <span className="text-zinc-400">
                    · {t(`certMemorial.origin.${cell.origin}` as DictionaryKey)}
                  </span>
                ) : null}
              </div>
              {column.kind === "photo" ? (
                photoId ? (
                  <a
                    href={`/api/files/${photoId}`}
                    target="_blank"
                    rel="noopener"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/files/${photoId}`}
                      alt={name}
                      className="h-16 w-16 rounded border border-zinc-200 object-contain"
                    />
                  </a>
                ) : (
                  <span className="text-sm text-zinc-400">—</span>
                )
              ) : (
                <FieldInput
                  t={t}
                  column={column}
                  value={cell.value}
                  missing={cell.missing}
                  disabled={!editable}
                />
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CertMemorialCard({
  t,
  view,
  focusItemId,
  returnTo,
  hrefOf,
  done,
  error,
  codes,
}: {
  /** Código do produto de cada item, em cinza embaixo do nome (`orderItemCodes`). */
  codes: ReadonlyMap<string, string>;
  t: Translate;
  view: MemorialView;
  /** Produto aberto (?item=); nulo: a tabela do pedido. */
  focusItemId: string | null;
  returnTo: string;
  hrefOf: (itemId: string) => string;
  done: string | null;
  error: string | null;
}) {
  const download = (
    <TextLink
      href={`/api/orders/${view.order.id}/cert-memorial`}
      data-cert-memorial-download
    >
      {t("certMemorial.download")}
    </TextLink>
  );
  const notices = (
    <>
      {done && ["saved", "sent", "certSaved"].includes(done) ? (
        <div className="mb-3" data-cert-memorial-done={done}>
          <Alert tone="success">
            {t(`certMemorial.done.${done}` as DictionaryKey)}
          </Alert>
        </div>
      ) : null}
      {error && ERRORS.has(error) ? (
        <div className="mb-3" data-cert-memorial-error={error}>
          <ActionError t={t}>
            {t(`certMemorial.error.${error}` as DictionaryKey)}
          </ActionError>
        </div>
      ) : null}
    </>
  );
  const line = focusItemId
    ? (view.lines.find((l) => l.item.id === focusItemId) ?? null)
    : null;

  if (!line) {
    return (
      <div id="cert-memorial" className="scroll-mt-24">
        <Card title={t("certMemorial.title")} actions={download}>
          {notices}
          <p className="mb-3 text-sm text-zinc-600">{t("certMemorial.hint")}</p>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("certMemorial.col.product")}</Th>
                <Th>{t("certMemorial.col.state")}</Th>
                <Th>{t("certMemorial.col.missing")}</Th>
                <Th />
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {view.lines.map((l) => {
                const state = stateOf(l);
                return (
                  <tr
                    key={l.item.id}
                    className={rowClass}
                    data-cert-memorial-row={l.item.id}
                  >
                    <Td>
                      {l.item.name}
                      <ItemCode code={codes.get(l.item.id)} />
                    </Td>
                    <Td>
                      <Badge tone={state.tone}>
                        {t(state.key, { n: String(l.missing.length) })}
                      </Badge>
                    </Td>
                    <Td className="text-xs text-zinc-600">
                      {l.sent
                        ? "—"
                        : l.missing.map((id) => colLabel(t, id)).join(", ") ||
                          "—"}
                    </Td>
                    <Td>
                      <TextLink href={`${hrefOf(l.item.id)}#cert-memorial`}>
                        {t("certMemorial.openProduct")}
                      </TextLink>
                    </Td>
                    {/* P7: a conversa de cada produto na linha. */}
                    <ActionsTd>
                      <ChatOpenButton
                        target={{
                          orderId: view.order.id,
                          orderItemId: l.item.id,
                        }}
                        label={`${t("chat.openItem")}: ${l.item.name}`}
                      />
                    </ActionsTd>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </div>
    );
  }

  const state = stateOf(line);
  const editable = view.canFill;
  const certAnswerable = view.canAnswer;
  const formId = `cert-memorial-${line.item.id}`;
  return (
    <div id="cert-memorial" className="scroll-mt-24">
      <Card
        title={t("certMemorial.title")}
        actions={
          <span className="flex flex-wrap items-center gap-3">
            <Badge tone={state.tone}>
              {t(state.key, { n: String(line.missing.length) })}
            </Badge>
            {download}
          </span>
        }
      >
        {notices}
        <p className="mb-3 text-sm text-zinc-600">{t("certMemorial.hint")}</p>
        {!editable ? (
          <p className="mb-3 text-xs text-zinc-500">
            {line.sent ? t("certMemorial.readOnly") : t("certMemorial.waiting")}
          </p>
        ) : null}
        <form
          id={formId}
          action={saveCertMemorialAction}
          className="space-y-5"
          data-cert-memorial-form={line.item.id}
        >
          <input type="hidden" name="orderId" value={view.order.id} />
          <input type="hidden" name="itemId" value={line.item.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          {(["base", "extra"] as const).map((group) => (
            <GroupFields
              key={group}
              t={t}
              group={group}
              cells={line.cells}
              editable={editable}
              photoId={line.photoDocumentId}
              name={line.item.name}
            />
          ))}
          {editable ? (
            <div className="flex flex-wrap gap-2">
              <SubmitButton
                variant="secondary"
                name="intent"
                value="save"
                data-cert-memorial-save
              >
                {t("certMemorial.save")}
              </SubmitButton>
              <SubmitButton name="intent" value="send" data-cert-memorial-send>
                {t(line.sent ? "certMemorial.resend" : "certMemorial.send")}
              </SubmitButton>
            </div>
          ) : null}
        </form>

        <form
          action={saveCertMemorialResultAction}
          className="mt-6 space-y-3 border-t border-zinc-100 pt-4"
          data-cert-memorial-cert={line.item.id}
        >
          <input type="hidden" name="orderId" value={view.order.id} />
          <input type="hidden" name="itemId" value={line.item.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <fieldset className="space-y-2" data-cert-memorial-group="cert">
            <legend className="text-sm font-semibold text-zinc-700">
              {t("certMemorial.group.cert")}
            </legend>
            <p className="text-xs text-zinc-500">
              {t("certMemorial.certHint")}
            </p>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-5">
              {CERT_COLUMNS.map((column) => (
                <div key={column.id} data-cert-memorial-field={column.id}>
                  <div className="mb-0.5 text-xs text-zinc-600">
                    {colLabel(t, column.id)}{" "}
                    <span className="text-zinc-400">({column.col})</span>
                  </div>
                  <FieldInput
                    t={t}
                    column={column}
                    value={line.cert[column.id] ?? null}
                    missing={false}
                    disabled={!certAnswerable}
                  />
                </div>
              ))}
            </div>
          </fieldset>
          {certAnswerable ? (
            <SubmitButton variant="secondary" data-cert-memorial-cert-save>
              {t("certMemorial.certSave")}
            </SubmitButton>
          ) : null}
        </form>
      </Card>
    </div>
  );
}
