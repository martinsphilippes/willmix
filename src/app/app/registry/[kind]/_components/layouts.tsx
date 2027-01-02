import type { Translate } from "@/i18n";
import type {
  LayoutHistoryEntry,
  LayoutRow,
} from "@/lib/services/sankhya-registry";
import { formatDateTime } from "@/lib/dates";
import { LAYOUT_NAME_MAX, layoutDocumentId } from "@/lib/sankhya-registry";
import { ActionForm } from "@/components/action-form";
import { QuickDialog } from "@/components/quick-dialog";
import { RowToggle } from "@/components/row-toggle";
import { SubmitButton } from "@/components/submit-button";
import { ActionsTd, ActionsTh, PencilIcon } from "@/components/table-parts";
import {
  Badge,
  Field,
  Input,
  Table,
  Td,
  Th,
  linkClass,
  rowClass,
} from "@/components/ui";
import {
  retryLayoutSyncAction,
  toggleLayoutAction,
  updateLayoutAction,
} from "../../../actions/sankhya-registry";

/*
 * Cadastros → Layouts de embalagem (dono, 02/01/2027;
 * docs/PRODUCT_REGISTRATION.md, "Layouts de embalagem"): uma tabela só. O
 * Manual de identidade visual é o arquivo do layout; a situação é um toggle e
 * o lápis troca o nome ou o arquivo, com o histórico embaixo.
 */

/** O arquivo do portal abre no endereço de quem vê; o de fora, no dele. */
const hrefOf = (link: string | null | undefined) => {
  const id = layoutDocumentId(link);
  if (id) return `/api/files/${id}`;
  return link && /^https?:\/\//i.test(link) ? link : null;
};

function ManualLink({
  link,
  children,
}: {
  link: string | null | undefined;
  children: string;
}) {
  const href = hrefOf(link);
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
      data-layout-manual
    >
      {children}
    </a>
  ) : null;
}

function History({
  t,
  entries,
}: {
  t: Translate;
  entries: LayoutHistoryEntry[];
}) {
  return (
    <section
      className="mt-4 border-t border-zinc-100 pt-3"
      data-layout-history={String(entries.length)}
    >
      <h3 className="mb-2 text-xs font-semibold text-zinc-700">
        {t("itemHistory.title")}
      </h3>
      {entries.length ? (
        <ol className="max-h-60 space-y-2 overflow-y-auto text-sm">
          {entries.map((e) => (
            <li key={e.id} data-layout-history-entry={e.action}>
              <p className="text-xs text-zinc-500">
                <time dateTime={e.at}>{formatDateTime(e.at, t)}</time>
                {e.actor ? (
                  <span data-no-translate>{` · ${e.actor}`}</span>
                ) : null}
              </p>
              {e.action === "packaging_layout.create" ? (
                <p>{t("registry.history.created")}</p>
              ) : null}
              {e.active != null ? (
                <p>
                  {t(
                    e.active
                      ? "registry.history.activated"
                      : "registry.history.deactivated",
                  )}
                </p>
              ) : null}
              {e.name ? (
                <p>
                  {t("registry.history.name")}{" "}
                  <span data-no-translate>{`${e.name[0]} → ${e.name[1]}`}</span>
                </p>
              ) : null}
              {e.link ? (
                <p className="flex flex-wrap gap-x-3">
                  {t("registry.history.manual")}
                  <ManualLink link={e.link[0]}>
                    {t("registry.history.manualOld")}
                  </ManualLink>
                  <ManualLink link={e.link[1]}>
                    {t("registry.history.manualNew")}
                  </ManualLink>
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-zinc-500">{t("registry.history.empty")}</p>
      )}
    </section>
  );
}

export function LayoutsTable({
  t,
  layouts,
  history,
  canEdit,
}: {
  t: Translate;
  layouts: LayoutRow[];
  history: Map<string, LayoutHistoryEntry[]>;
  canEdit: boolean;
}) {
  const errors = {
    registry_sankhya_off: t("registry.error.sankhya_offEdit"),
    registry_exists: t("registry.error.exists"),
    registry_forbidden: t("registry.error.forbidden"),
    registry_invalid: t("registry.error.invalid"),
    registry_upload: t("registry.error.upload"),
    registry_failed: t("registry.error.failedEdit"),
    layout_not_found: t("registry.error.layout_not_found"),
    layout_unsynced: t("registry.error.layout_unsynced"),
    layout_file_pdf: t("registry.filePdf"),
  };
  const title = t("registry.edit.title");
  return (
    <Table>
      <thead>
        <tr>
          <Th>{t("registry.col.code")}</Th>
          <Th>{t("registry.col.layout")}</Th>
          <Th>{t("registry.link")}</Th>
          <Th>{t("registry.col.status")}</Th>
          {canEdit ? <ActionsTh label={t("registry.col.actions")} /> : null}
        </tr>
      </thead>
      <tbody>
        {layouts.map((r) => {
          const entries = history.get(r.code) ?? [];
          const unsynced = r.unsynced != null;
          const status = unsynced
            ? t("registry.unsynced")
            : t(r.active ? "registry.active" : "registry.inactive");
          const href = hrefOf(r.link);
          return (
            <tr key={r.code} className={rowClass} data-registry-row={r.code}>
              <Td className="tabular-nums">{unsynced ? "—" : r.code}</Td>
              <Td className="font-medium" data-no-translate="">
                {r.name || "—"}
              </Td>
              <Td>
                {href ? (
                  <ManualLink link={r.link}>
                    {t("identityManual.open")}
                  </ManualLink>
                ) : (
                  <span className="text-zinc-500">
                    {t("identityManual.noFile")}
                  </span>
                )}
              </Td>
              <Td data-sort={status}>
                {unsynced ? (
                  <form
                    action={retryLayoutSyncAction}
                    className="max-w-xs space-y-1"
                    data-layout-unsynced={r.code}
                  >
                    <input type="hidden" name="id" value={r.code} />
                    <Badge tone="warning">{status}</Badge>
                    {r.unsynced ? (
                      <p className="whitespace-normal text-xs text-zinc-500">
                        {r.unsynced === "sankhya_off"
                          ? t("registry.error.sankhya_off")
                          : t("registry.detail", { detail: r.unsynced })}
                      </p>
                    ) : null}
                    <SubmitButton variant="secondary" data-layout-sync={r.code}>
                      {t("registry.sync.send")}
                    </SubmitButton>
                  </form>
                ) : canEdit ? (
                  <div className="flex items-center gap-2">
                    <RowToggle
                      action={toggleLayoutAction}
                      fields={{ layout: r.code }}
                      on={r.active}
                      label={`${t("registry.col.status")}: ${r.name || r.code}`}
                      errors={errors}
                      fallbackError={t("common.error")}
                      data-layout-toggle={r.code}
                    />
                    <span className="text-xs text-zinc-600">{status}</span>
                  </div>
                ) : (
                  <Badge tone={r.active ? "success" : "neutral"}>
                    {status}
                  </Badge>
                )}
              </Td>
              {canEdit ? (
                <ActionsTd>
                  <QuickDialog
                    // Gravado: a caixa fecha com a troca da chave.
                    key={entries[0]?.id ?? "new"}
                    label={<PencilIcon />}
                    hint={`${title}: ${r.name || r.code}`}
                    title={title}
                    closeLabel={t("internalTeam.panel.close")}
                    closeOnSubmit={false}
                    lazy
                    data-layout-edit={r.code}
                  >
                    <ActionForm
                      action={updateLayoutAction}
                      errors={errors}
                      fallbackError={t("common.error")}
                      data-layout-form={r.code}
                    >
                      <div className="space-y-3">
                        <input type="hidden" name="layout" value={r.code} />
                        <Field label={t("registry.name.layout")}>
                          <Input
                            name="name"
                            defaultValue={r.name}
                            maxLength={LAYOUT_NAME_MAX}
                            required
                          />
                        </Field>
                        <Field
                          label={t("registry.file")}
                          hint={href ? t("registry.edit.fileKeep") : undefined}
                        >
                          <Input
                            type="file"
                            name="file"
                            accept="application/pdf"
                          />
                        </Field>
                        <SubmitButton data-layout-save>
                          {t("registry.edit.save")}
                        </SubmitButton>
                      </div>
                    </ActionForm>
                    <History t={t} entries={entries} />
                  </QuickDialog>
                </ActionsTd>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
