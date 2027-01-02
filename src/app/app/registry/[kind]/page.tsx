import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { registryLabels } from "@/lib/registry-labels";
import { REGISTRY_KINDS, type RegistryKind } from "@/lib/sankhya-registry";
import {
  canCreateLayout,
  canCreateRegistry,
  groupRegistry,
  listLayouts,
  listUnsyncedLayouts,
  registryWritable,
  type LayoutRow,
} from "@/lib/services/sankhya-registry";
import {
  registrationLookups,
  type RegistrationLookups,
} from "@/lib/services/sankhya-lookups";
import { Alert, PageHeader, Table, Td, Th, rowClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ActionError } from "@/components/action-error";
import { errorTextFor } from "@/i18n/error-text";
import { RegistryCreateButton } from "@/components/registry-create";
import { listManuals } from "@/lib/services/identity-manuals";
import { refreshRegistryAction } from "../../actions/sankhya-registry";
import { ManualDialog, ManualsAndLayouts } from "./_components/manuals";

/*
 * Cadastros → Grupos de produto, Cód. da Linha e Layouts de embalagem
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"): o que o Sankhya tem em cada cadastro e o
 * "Novo", que inclui lá (o código nasce no Sankhya). Quem abre Produtos vê;
 * cria o administrador e quem tem a tela Cadastrar produto. Tabela padrão do
 * portal (dono, 03/12/2026): todas as linhas, com busca, ordenação e
 * paginação do <Table>. Os layouts ficam agrupados pelo Manual de identidade
 * visual e são só do Marketing (dono, 30/12/2026).
 */

export default async function RegistryPage({
  params,
  searchParams,
}: PageProps<"/app/registry/[kind]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { kind: rawKind } = await params;
  // Manuais e layouts: só o Marketing da Wellmix (dono, 30/12/2026).
  requireScreen(user, rawKind === "layout" ? "visualIdentity" : "products");
  if (!isWellmix(user)) notFound();
  const kind = REGISTRY_KINDS.find((k) => k === rawKind) as
    RegistryKind | undefined;
  if (!kind) notFound();
  const sp = await searchParams;
  const t = await getT();
  const errorCode = typeof sp.error === "string" ? sp.error : "";
  const [writable, lookups] = await Promise.all([
    registryWritable().catch(() => false),
    registrationLookups().catch((): RegistrationLookups => ({
      loadedAt: null,
      lists: {},
    })),
  ]);
  const canCreate =
    kind === "layout" ? canCreateLayout(user) : canCreateRegistry(user);
  const labels = registryLabels(t);
  const manualDone = ["saved", "moved", "removed"].find((k) => k === sp.manual);

  const groups = kind === "group" ? await groupRegistry() : null;
  const [layouts, manuals, unsynced] =
    kind === "layout"
      ? await Promise.all([listLayouts(), listManuals(), listUnsyncedLayouts()])
      : [null, [], []];
  const lines = kind === "line" ? lookups.lists.line : null;

  const groupRows = groups?.groups ?? [];
  const lineRows = lines?.options ?? [];
  // Sankhya fora do ar: os nomes da última leitura guardada no portal.
  const layoutRows: LayoutRow[] = layouts?.error
    ? (lookups.lists.layout?.options ?? []).map((o) => ({
        ...o,
        link: null,
        active: true,
      }))
    : (layouts?.rows ?? []);
  const syncDone = ["synced", "pending", "wait"].find((k) => k === sp.sync);
  const total =
    kind === "group"
      ? groupRows.length
      : kind === "line"
        ? lineRows.length
        : layoutRows.length;
  const readError =
    kind === "group"
      ? groups?.fromSankhya
        ? null
        : "empty"
      : kind === "line"
        ? (lines?.error ?? (lines ? null : "empty"))
        : (layouts?.error ?? null);
  // Uma informação por coluna (dono, 06/12/2026): o código e o nome do
  // Sub grupo, da Coleção e da Categoria em colunas separadas.
  const codeCell = (code: string | null | undefined) => (
    <Td className="whitespace-nowrap text-xs tabular-nums text-zinc-600">
      {code || "—"}
    </Td>
  );
  const nameCell = (code: string | null | undefined, name: string | null) => (
    <Td>{name || code || "—"}</Td>
  );

  return (
    <div data-registry={kind}>
      <PageHeader
        title={t(`registry.page.${kind}.title` as DictionaryKey)}
        subtitle={t(`registry.page.${kind}.subtitle` as DictionaryKey)}
        actions={
          canCreate ? (
            <div className="flex flex-wrap items-center gap-2">
              {kind === "layout" ? <ManualDialog t={t} /> : null}
              {/* O layout nasce no portal, com ou sem o Sankhya. */}
              {writable || kind === "layout" ? (
                <RegistryCreateButton
                  kind={kind}
                  labels={labels}
                  data={{
                    parents: groups?.parents ?? [],
                    manuals: manuals.map((m) => ({ id: m.id, name: m.name })),
                  }}
                />
              ) : null}
              <form action={refreshRegistryAction}>
                <input type="hidden" name="kind" value={kind} />
                <SubmitButton variant="secondary" data-registry-refresh>
                  {t("registry.page.refresh")}
                </SubmitButton>
              </form>
            </div>
          ) : undefined
        }
      />
      <ActionError t={t}>
        {errorCode
          ? errorTextFor(t, errorCode, [
              "identityManual.error",
              "registry.error",
            ])
          : null}
      </ActionError>
      {manualDone ? (
        <div className="mb-3" role="status" data-identity-manual-done>
          <Alert tone="success">
            {t(`identityManual.${manualDone}` as DictionaryKey)}
          </Alert>
        </div>
      ) : null}
      {syncDone ? (
        <div className="mb-3" role="status" data-registry-sync={syncDone}>
          <Alert tone={syncDone === "synced" ? "success" : "warning"}>
            {t(`registry.sync.${syncDone}` as DictionaryKey)}
          </Alert>
        </div>
      ) : null}
      {typeof sp.refreshed === "string" ? (
        <div className="mb-3" role="status">
          <Alert tone="success">{t("registry.page.refreshed")}</Alert>
        </div>
      ) : null}
      {!writable ? (
        <div className="mb-3" data-registry-off>
          <Alert tone="warning">
            {t(
              kind === "layout"
                ? "registry.page.offLayout"
                : "registry.page.off",
            )}
          </Alert>
        </div>
      ) : null}
      {readError ? (
        <div className="mb-3" data-registry-read-error>
          <Alert tone="warning">
            {readError === "empty" || readError === "not_configured"
              ? t("registry.page.noSankhya")
              : t("registry.page.readError", { detail: readError })}
          </Alert>
        </div>
      ) : null}

      <p className="mb-2 text-xs text-zinc-500" data-registry-count>
        {t("registry.page.count", { n: total })}
        {unsynced.length
          ? ` · ${t("registry.page.countUnsynced", { n: unsynced.length })}`
          : null}
      </p>
      <>
        {kind === "group" ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("registry.col.code")}</Th>
                <Th>{t("registry.col.group")}</Th>
                <Th>{t("registry.col.subgroupCode")}</Th>
                <Th>{t("registry.subgroup")}</Th>
                <Th>{t("registry.col.collectionCode")}</Th>
                <Th>{t("registry.collection")}</Th>
                <Th>{t("registry.col.categoryCode")}</Th>
                <Th>{t("registry.category")}</Th>
              </tr>
            </thead>
            <tbody>
              {groupRows.map((g) => (
                <tr key={g[0]} className={rowClass} data-registry-row={g[1]}>
                  <Td className="tabular-nums">{g[1]}</Td>
                  <Td className="font-medium">{g[2]}</Td>
                  {codeCell(g[3])}
                  {nameCell(g[3], g[4])}
                  {codeCell(g[5])}
                  {nameCell(g[5], g[6])}
                  {codeCell(g[7])}
                  {nameCell(g[7], g[8])}
                </tr>
              ))}
            </tbody>
          </Table>
        ) : kind === "line" ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("registry.col.code")}</Th>
                <Th>{t("registry.col.line")}</Th>
              </tr>
            </thead>
            <tbody>
              {lineRows.map((o) => (
                <tr
                  key={o.code}
                  className={rowClass}
                  data-registry-row={o.code}
                >
                  <Td className="tabular-nums">{o.code}</Td>
                  <Td className="font-medium">{o.name}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <ManualsAndLayouts
            t={t}
            manuals={manuals}
            layouts={[...unsynced, ...layoutRows]}
            loaded={!layouts?.error}
          />
        )}
        {total === 0 && kind !== "layout" ? (
          <p className="mt-3 text-sm text-zinc-600" data-registry-empty>
            {t("registry.page.empty")}
          </p>
        ) : null}
      </>
    </div>
  );
}
