import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { registryLabels } from "@/lib/registry-labels";
import { REGISTRY_KINDS, type RegistryKind } from "@/lib/sankhya-registry";
import {
  canCreateRegistry,
  groupRegistry,
  listLayouts,
  registryWritable,
} from "@/lib/services/sankhya-registry";
import {
  registrationLookups,
  type RegistrationLookups,
} from "@/lib/services/sankhya-lookups";
import {
  Alert,
  Badge,
  PageHeader,
  Table,
  Td,
  Th,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ActionError } from "@/components/action-error";
import { fallbackError } from "@/i18n/error-text";
import { RegistryCreateButton } from "@/components/registry-create";
import { refreshRegistryAction } from "../../actions/sankhya-registry";

/*
 * Cadastros → Grupos de produto, Cód. da Linha e Layouts de embalagem
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"): o que o Sankhya tem em cada cadastro e o
 * "Novo", que inclui lá (o código nasce no Sankhya). Quem abre Produtos vê;
 * cria o administrador e quem tem a tela Cadastrar produto. Tabela padrão do
 * portal (dono, 03/12/2026): todas as linhas, com busca, ordenação e
 * paginação do <Table>.
 */

export default async function RegistryPage({
  params,
  searchParams,
}: PageProps<"/app/registry/[kind]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "products");
  if (!isWellmix(user)) notFound();
  const { kind: rawKind } = await params;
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
  const canCreate = canCreateRegistry(user);
  const labels = registryLabels(t);
  const brands = lookups.lists.brandWellmix?.options ?? [];

  const groups = kind === "group" ? await groupRegistry() : null;
  const layouts = kind === "layout" ? await listLayouts() : null;
  const lines = kind === "line" ? lookups.lists.line : null;

  const groupRows = groups?.groups ?? [];
  const lineRows = lines?.options ?? [];
  const layoutRows = layouts?.rows ?? [];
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
  // Sub grupo, da Coleção, da Categoria e da Marca em colunas separadas.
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
        t={t}
        title={t(`registry.page.${kind}.title` as DictionaryKey)}
        subtitle={t(`registry.page.${kind}.subtitle` as DictionaryKey)}
        actions={
          canCreate ? (
            <div className="flex flex-wrap items-center gap-2">
              {writable ? (
                <RegistryCreateButton
                  kind={kind}
                  labels={labels}
                  data={{ parents: groups?.parents ?? [], brands }}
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
        {errorCode ? fallbackError(t, errorCode) : null}
      </ActionError>
      {typeof sp.refreshed === "string" ? (
        <div className="mb-3" role="status">
          <Alert tone="success">{t("registry.page.refreshed")}</Alert>
        </div>
      ) : null}
      {!writable ? (
        <div className="mb-3" data-registry-off>
          <Alert tone="warning">{t("registry.page.off")}</Alert>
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
          <Table>
            <thead>
              <tr>
                <Th>{t("registry.col.code")}</Th>
                <Th>{t("registry.col.layout")}</Th>
                <Th>{t("registry.col.brandCode")}</Th>
                <Th>{t("registry.brand")}</Th>
                <Th>{t("registry.link")}</Th>
                <Th>{t("registry.col.status")}</Th>
              </tr>
            </thead>
            <tbody>
              {layoutRows.map((r) => (
                <tr
                  key={r.code}
                  className={rowClass}
                  data-registry-row={r.code}
                >
                  <Td className="tabular-nums">{r.code}</Td>
                  <Td className="font-medium">{r.name}</Td>
                  {codeCell(r.brandCode)}
                  {nameCell(r.brandCode, r.brandName ?? null)}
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
                    <Badge tone={r.active ? "success" : "neutral"}>
                      {r.active ? t("registry.active") : t("registry.inactive")}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {total === 0 ? (
          <p className="mt-3 text-sm text-zinc-600" data-registry-empty>
            {t("registry.page.empty")}
          </p>
        ) : null}
      </>
    </div>
  );
}
