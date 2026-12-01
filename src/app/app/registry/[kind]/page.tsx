import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { matchesWords, searchWords } from "@/lib/db/store";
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
  Card,
  PageHeader,
  Table,
  Td,
  Th,
  cx,
  inputClass,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ActionError } from "@/components/action-error";
import { RegistryCreateButton } from "@/components/registry-create";
import { refreshRegistryAction } from "../../actions/sankhya-registry";

/*
 * Cadastros → Grupos de produto, Cód. da Linha e Layouts de embalagem
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"): o que o Sankhya tem em cada cadastro e o
 * "Novo", que inclui lá (o código nasce no Sankhya). Quem abre Produtos vê;
 * cria o administrador e quem tem a tela Cadastrar produto.
 */

const MAX_ROWS = 300;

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
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const words = searchWords(q);
  const match = (...parts: Array<string | null>) =>
    !words.length || matchesWords(parts.filter(Boolean).join(" "), words);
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

  const groupRows = (groups?.groups ?? []).filter((g) =>
    match(g[1], g[2], g[4], g[6], g[8]),
  );
  const lineRows = (lines?.options ?? []).filter((o) => match(o.code, o.name));
  const layoutRows = (layouts?.rows ?? []).filter((r) =>
    match(r.code, r.name, r.brandName, r.link),
  );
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
  const pair = (code: string, name: string) =>
    code ? `${code} - ${name || code}` : "—";

  return (
    <div data-registry={kind}>
      <PageHeader
        t={t}
        title={t(`registry.page.${kind}.title` as DictionaryKey)}
        subtitle={t(`registry.page.${kind}.subtitle` as DictionaryKey)}
      />
      <nav className="mb-3 flex flex-wrap gap-2 text-sm" data-registry-tabs>
        {REGISTRY_KINDS.map((k) => (
          <Link
            key={k}
            href={`/app/registry/${k}`}
            aria-current={k === kind ? "page" : undefined}
            className={cx(
              "rounded-full border px-3 py-1",
              k === kind
                ? "border-brand-600 bg-brand-50 font-medium text-brand-800"
                : "border-zinc-200 text-zinc-700 hover:bg-zinc-50",
            )}
          >
            {t(`registry.page.${k}.title` as DictionaryKey)}
          </Link>
        ))}
      </nav>
      <ActionError t={t} code={errorCode} text={null} fields={null} />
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

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {canCreate && writable ? (
            <RegistryCreateButton
              kind={kind}
              labels={labels}
              data={{ parents: groups?.parents ?? [], brands }}
            />
          ) : null}
          <form method="get" className="flex items-center gap-2" role="search">
            <input
              name="q"
              defaultValue={q}
              placeholder={t("registry.page.search")}
              aria-label={t("registry.page.search")}
              className={cx(inputClass, "h-9 w-64")}
              data-registry-search
            />
            <SubmitButton variant="secondary">
              {t("registry.page.search")}
            </SubmitButton>
          </form>
          {canCreate ? (
            <form action={refreshRegistryAction}>
              <input type="hidden" name="kind" value={kind} />
              <SubmitButton variant="secondary" data-registry-refresh>
                {t("registry.page.refresh")}
              </SubmitButton>
            </form>
          ) : null}
          <span className="text-xs text-zinc-500" data-registry-count>
            {total > MAX_ROWS
              ? t("registry.page.countMore", { n: total, shown: MAX_ROWS })
              : t("registry.page.count", { n: total })}
          </span>
        </div>
        {kind === "line" ? (
          <p className="mb-3 text-xs text-zinc-600">
            {t("registry.page.line.note")}{" "}
            <Link href="/app/lines" className={linkClass}>
              {t("nav.lines")}
            </Link>
          </p>
        ) : null}
        {kind === "group" ? (
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("registry.col.code")}</Th>
                <Th>{t("registry.col.group")}</Th>
                <Th>{t("registry.subgroup")}</Th>
                <Th>{t("registry.collection")}</Th>
                <Th>{t("registry.category")}</Th>
              </tr>
            </thead>
            <tbody>
              {groupRows.slice(0, MAX_ROWS).map((g) => (
                <tr key={g[0]} className={rowClass} data-registry-row={g[1]}>
                  <Td className="tabular-nums">{g[1]}</Td>
                  <Td className="font-medium">{g[2]}</Td>
                  <Td>{pair(g[3], g[4])}</Td>
                  <Td>{pair(g[5], g[6])}</Td>
                  <Td>{pair(g[7], g[8])}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : kind === "line" ? (
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("registry.col.code")}</Th>
                <Th>{t("registry.col.line")}</Th>
              </tr>
            </thead>
            <tbody>
              {lineRows.slice(0, MAX_ROWS).map((o) => (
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
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("registry.col.code")}</Th>
                <Th>{t("registry.col.layout")}</Th>
                <Th>{t("registry.brand")}</Th>
                <Th>{t("registry.link")}</Th>
                <Th>{t("registry.col.status")}</Th>
              </tr>
            </thead>
            <tbody>
              {layoutRows.slice(0, MAX_ROWS).map((r) => (
                <tr
                  key={r.code}
                  className={rowClass}
                  data-registry-row={r.code}
                >
                  <Td className="tabular-nums">{r.code}</Td>
                  <Td className="font-medium">{r.name}</Td>
                  <Td>{pair(r.brandCode, r.brandName ?? "")}</Td>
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
      </Card>
    </div>
  );
}
