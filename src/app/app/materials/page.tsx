import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { canRefreshMaterials, listMaterials } from "@/lib/services/materials";
import {
  Alert,
  Badge,
  Card,
  PageHeader,
  Table,
  Td,
  Th,
  cx,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ActionError } from "@/components/action-error";
import { refreshMaterialsAction } from "../actions/materials";

/*
 * Cadastros → Materiais (dono, 21/11/2026; 03/12/2026; docs/PURCHASE_DEMAND.md,
 * "Materiais = Composição do Sankhya"): a lista que o fornecedor escolhe na
 * ficha técnica da consulta, sem texto livre. É a lista de composições do
 * Sankhya (AD_COMPOSICOES), com código e nome; a tradução automática mostra
 * o nome no idioma de quem vê. Incluir ou corrigir material é no Sankhya;
 * aqui só o "Atualizar do Sankhya". Tabela padrão (busca, ordem e páginas).
 */
export default async function MaterialsPage({
  searchParams,
}: PageProps<"/app/materials">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "products");
  if (!isWellmix(user)) notFound();
  const sp = await searchParams;
  const t = await getT();
  const canRefresh = canRefreshMaterials(user);
  const errorCode = typeof sp.error === "string" ? sp.error : "";
  const errorKey = `materials.error.${errorCode}` as DictionaryKey;
  const errorText = errorCode && t(errorKey) !== errorKey ? t(errorKey) : null;
  const synced = typeof sp.synced === "string" ? sp.synced : null;
  const skipped = typeof sp.skipped === "string" ? sp.skipped : null;

  const all = await listMaterials({ includeInactive: true });
  const activeCount = all.filter((m) => m.active).length;
  const fromSankhya = all.some((m) => m.code);

  return (
    <div data-materials>
      <PageHeader
        t={t}
        title={t("materials.title")}
        subtitle={t("materials.subtitle")}
      />
      <ActionError t={t} code={errorCode} text={errorText} fields={null} />
      {synced !== null ? (
        <div className="mb-3" role="status" data-materials-notice="synced">
          <Alert tone="success">{t("materials.synced", { n: synced })}</Alert>
        </div>
      ) : null}
      {skipped ? (
        <div className="mb-3" role="status" data-materials-notice="skipped">
          <Alert tone="warning">
            {t("materials.skipped", { reason: skipped })}
          </Alert>
        </div>
      ) : null}

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="text-xs text-zinc-600" data-materials-count>
            {t("materials.count", { n: all.length, active: activeCount })}
          </span>
          {!fromSankhya ? (
            <span className="text-xs text-amber-800" data-materials-not-synced>
              {t("materials.notSynced")}
            </span>
          ) : null}
          {canRefresh ? (
            <form
              action={refreshMaterialsAction}
              className="ml-auto flex items-center gap-2"
            >
              <span className="hidden text-xs text-zinc-500 sm:inline">
                {t("materials.refreshHint")}
              </span>
              <SubmitButton variant="secondary" data-materials-refresh>
                {t("materials.refresh")}
              </SubmitButton>
            </form>
          ) : null}
        </div>
        <Table>
          <thead>
            <tr>
              <Th>{t("materials.col.code")}</Th>
              <Th>{t("materials.col.name")}</Th>
              <Th>{t("materials.col.status")}</Th>
            </tr>
          </thead>
          <tbody>
            {all.map((m) => (
              <tr
                key={m.id}
                className={cx(rowClass, !m.active && "text-zinc-400")}
                data-material-row={m.id}
                data-material-active={m.active ? "1" : "0"}
              >
                <Td className="whitespace-nowrap tabular-nums">
                  {m.code ?? "—"}
                </Td>
                <Td className="font-medium">{m.name}</Td>
                <Td>
                  <Badge tone={m.active ? "success" : "neutral"}>
                    {m.active ? t("materials.active") : t("materials.inactive")}
                  </Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
