import type { Translate } from "@/i18n";
import type { IdentityManual } from "@/lib/db";
import type { LayoutRow } from "@/lib/services/sankhya-registry";
import { ActionForm } from "@/components/action-form";
import { AutoSubmit } from "@/components/auto-submit";
import { QuickDialog } from "@/components/quick-dialog";
import { SubmitButton } from "@/components/submit-button";
import { PencilIcon } from "@/components/table-parts";
import {
  Badge,
  Card,
  Field,
  Input,
  Select,
  Table,
  Td,
  Th,
  linkClass,
  rowClass,
} from "@/components/ui";
import {
  moveLayoutAction,
  removeManualAction,
  saveManualAction,
} from "../../../actions/identity-manuals";
import { retryLayoutSyncAction } from "../../../actions/sankhya-registry";

/*
 * Cadastros → Manuais e layouts (dono, 30/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Manuais de identidade visual"): um quadro por manual, com o arquivo dele e
 * os layouts de embalagem que ele agrega; no fim, os que estão sem manual. O
 * manual do layout se troca na própria linha.
 */

/** "Novo manual" (sem `manual`) ou o lápis que o altera ou exclui. */
export function ManualDialog({
  t,
  manual,
}: {
  t: Translate;
  manual?: IdentityManual;
}) {
  const title = manual
    ? t("identityManual.edit", { name: manual.name })
    : t("identityManual.new");
  return (
    <QuickDialog
      label={manual ? <PencilIcon /> : title}
      hint={manual ? title : undefined}
      title={title}
      closeLabel={t("internalTeam.panel.close")}
      tone={manual ? "secondary" : "primary"}
      closeOnSubmit={false}
      // Ao lado de "Atualizar do Sankhya", do tamanho dele.
      className={manual ? undefined : "h-9 rounded-lg px-3.5! text-sm!"}
      // Gravado: a caixa fecha com a troca da chave.
      key={manual?.updatedAt ?? "new"}
      data-identity-manual-open={manual?.id ?? "new"}
    >
      <ActionForm
        action={saveManualAction}
        errors={{
          identity_name_required: t(
            "identityManual.error.identity_name_required",
          ),
          identity_name_taken: t("identityManual.error.identity_name_taken"),
          identity_not_found: t("identityManual.error.identity_not_found"),
          identity_file_pdf: t("identityManual.error.identity_file_pdf"),
        }}
        fallbackError={t("common.error")}
        data-identity-manual-form={manual?.id ?? "new"}
      >
        <div className="space-y-3">
          <input type="hidden" name="id" value={manual?.id ?? ""} />
          <Field label={t("identityManual.name")}>
            <Input
              name="name"
              defaultValue={manual?.name ?? ""}
              maxLength={120}
              required
            />
          </Field>
          <Field
            label={t("identityManual.file")}
            hint={manual?.documentId ? t("identityManual.fileKeep") : undefined}
          >
            <Input
              type="file"
              name="file"
              accept="application/pdf"
              required={!manual?.documentId}
            />
          </Field>
          <SubmitButton data-identity-manual-save>
            {t("identityManual.save")}
          </SubmitButton>
        </div>
      </ActionForm>
      {manual ? (
        <form
          action={removeManualAction}
          className="mt-4 space-y-2 border-t border-zinc-100 pt-3"
        >
          <input type="hidden" name="id" value={manual.id} />
          <p className="text-xs text-zinc-500">
            {t("identityManual.removeHint")}
          </p>
          <SubmitButton variant="danger" data-identity-manual-remove>
            {t("identityManual.remove")}
          </SubmitButton>
        </form>
      ) : null}
    </QuickDialog>
  );
}

type Row = LayoutRow & { missing?: boolean };

function LayoutsTable({
  t,
  rows,
  manuals,
  manualId,
}: {
  t: Translate;
  rows: Row[];
  manuals: IdentityManual[];
  manualId: string;
}) {
  return (
    <Table dense>
      <thead>
        <tr>
          <Th>{t("registry.col.code")}</Th>
          <Th>{t("registry.col.layout")}</Th>
          <Th>{t("registry.link")}</Th>
          <Th>{t("registry.col.status")}</Th>
          <Th>{t("identityManual.one")}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.code} className={rowClass} data-registry-row={r.code}>
            <Td className="tabular-nums">
              {r.unsynced == null ? r.code : "—"}
            </Td>
            <Td className="font-medium">
              {r.missing ? (
                <span className="font-normal text-zinc-500">
                  {t("identityManual.missing")}
                </span>
              ) : (
                r.name || "—"
              )}
            </Td>
            <Td className="max-w-xs truncate">
              {r.link && /^https?:\/\//i.test(r.link) ? (
                <a
                  href={r.link}
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  {r.link}
                </a>
              ) : (
                (r.link ?? "—")
              )}
            </Td>
            <Td>
              {r.missing ? (
                "—"
              ) : r.unsynced != null ? (
                <form
                  action={retryLayoutSyncAction}
                  className="max-w-xs space-y-1"
                  data-layout-unsynced={r.code}
                >
                  <input type="hidden" name="id" value={r.code} />
                  <Badge tone="warning">{t("registry.unsynced")}</Badge>
                  {r.unsynced ? (
                    <p className="text-xs text-zinc-500">
                      {r.unsynced === "sankhya_off"
                        ? t("registry.error.sankhya_off")
                        : t("registry.detail", { detail: r.unsynced })}
                    </p>
                  ) : null}
                  <SubmitButton variant="secondary" data-layout-sync={r.code}>
                    {t("registry.sync.send")}
                  </SubmitButton>
                </form>
              ) : (
                <Badge tone={r.active ? "success" : "neutral"}>
                  {r.active ? t("registry.active") : t("registry.inactive")}
                </Badge>
              )}
            </Td>
            <Td>
              <form action={moveLayoutAction} className="min-w-44">
                <input type="hidden" name="layout" value={r.code} />
                <AutoSubmit />
                <Select
                  dense
                  search
                  name="manualId"
                  defaultValue={manualId}
                  aria-label={`${t("identityManual.one")} · ${r.name || r.code}`}
                  data-auto-submit
                >
                  <option value="">{t("identityManual.none")}</option>
                  {manuals.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </form>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export function ManualsAndLayouts({
  t,
  manuals,
  layouts,
  loaded,
}: {
  t: Translate;
  manuals: IdentityManual[];
  layouts: LayoutRow[];
  /** A lista do Sankhya foi lida: o código que falta nela saiu de lá. */
  loaded: boolean;
}) {
  const byCode = new Map(layouts.map((l) => [l.code, l]));
  const grouped = new Set(manuals.flatMap((m) => m.layoutCodes ?? []));
  const loose = layouts.filter((l) => !grouped.has(l.code));
  const rowsOf = (m: IdentityManual): Row[] =>
    (m.layoutCodes ?? []).map(
      (code) =>
        byCode.get(code) ?? {
          code,
          name: "",
          link: null,
          active: true,
          missing: loaded,
        },
    );
  return (
    <div className="space-y-3">
      {!manuals.length ? (
        <p className="text-sm text-zinc-600" data-identity-manual-empty>
          {t("identityManual.noManuals")}
        </p>
      ) : null}
      {manuals.map((m) => {
        const rows = rowsOf(m);
        return (
          <div key={m.id} data-identity-manual={m.id}>
            <Card
              title={m.name}
              actions={
                <div className="flex items-center gap-3">
                  <span className="text-xs text-zinc-500">
                    {t("identityManual.count", {
                      n: m.layoutCodes?.length ?? 0,
                    })}
                  </span>
                  {m.documentId ? (
                    <a
                      href={`/api/files/${m.documentId}`}
                      target="_blank"
                      rel="noopener"
                      className={`${linkClass} text-sm`}
                      data-identity-manual-file
                    >
                      {t("identityManual.open")}
                    </a>
                  ) : (
                    <span className="text-sm text-amber-700">
                      {t("identityManual.noFile")}
                    </span>
                  )}
                  <ManualDialog t={t} manual={m} />
                </div>
              }
            >
              {rows.length ? (
                <LayoutsTable
                  t={t}
                  rows={rows}
                  manuals={manuals}
                  manualId={m.id}
                />
              ) : (
                <p className="text-sm text-zinc-500">
                  {t("identityManual.empty")}
                </p>
              )}
            </Card>
          </div>
        );
      })}
      {loose.length ? (
        <div data-identity-manual="none">
          <Card title={t("identityManual.none")}>
            <p className="mb-2 text-xs text-zinc-500">
              {t("identityManual.noneHint")}
            </p>
            <LayoutsTable t={t} rows={loose} manuals={manuals} manualId="" />
          </Card>
        </div>
      ) : null}
    </div>
  );
}
