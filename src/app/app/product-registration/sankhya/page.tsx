import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin } from "@/lib/auth/permissions";
import { SANKHYA_PATH } from "@/lib/nav";
import { getT } from "@/i18n/server";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import {
  readFieldOverrides,
  readProductDictionary,
} from "@/lib/services/product-registration";
import {
  LIST_KINDS,
  readLookupSources,
  registrationLookups,
  sourceText,
} from "@/lib/services/sankhya-lookups";
import {
  REGISTRATION_FIELDS,
  resolveColumns,
} from "@/lib/product-registration";
import {
  Alert,
  Card,
  Input,
  LinkButton,
  PageHeader,
  Table,
  Td,
  Th,
  formatDate,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  loadRegistrationDictionaryAction,
  refreshRegistrationListsAction,
  saveRegistrationFieldMapAction,
  saveRegistrationListSourcesAction,
} from "../../actions/product-registration";

/*
 * Cadastrar produto → Campos e listas do Sankhya (dono, 29/11/2026;
 * docs/PRODUCT_REGISTRATION.md): o de-para dos campos com as colunas da
 * TGFPRO e as tabelas das listas saíram da tela de cada cadastro para esta,
 * só do administrador.
 */
export default async function ProductRegistrationSankhyaPage({
  searchParams,
}: PageProps<"/app/product-registration/sankhya">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/product-registration/sankhya");
  requireScreen(user, "productRegistration");
  if (!isAdmin(user)) notFound();
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : "";
  };
  const t = await getT();
  const [dictionary, overrides, lookups, lookupSources] = await Promise.all([
    readProductDictionary(),
    readFieldOverrides(),
    registrationLookups(),
    readLookupSources(),
  ]);
  const columns = resolveColumns(dictionary, overrides);
  const { sankhyaProductGroups } =
    await import("@/lib/services/sankhya-product-families");
  const groupCount = await sankhyaProductGroups()
    .then((tree) => tree.size)
    .catch(() => 0);
  const error = one("error");
  const errorKey = [
    `productRegistration.error.${error}`,
    `common.${error}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  const errorText = !error
    ? null
    : errorKey
      ? t(errorKey)
      : fallbackError(t, error);
  const notices: string[] = [];
  if (one("dictionary"))
    notices.push(
      t("productRegistration.notice.dictionary", { n: one("dictionary") }),
    );
  if (one("map") === "saved") notices.push(t("productRegistration.notice.map"));
  if (one("lists")) notices.push(t("productRegistration.notice.lists"));

  return (
    <div data-registration-sankhya id="campos-sankhya">
      <PageHeader
        t={t}
        title={t("productRegistration.sankhya.title")}
        actions={
          // Tela da área Integração Sankhya (dono, 02/12/2026;
          // docs/SETTINGS.md): o item do menu acende aqui também.
          <LinkButton href={SANKHYA_PATH} variant="secondary">
            {t("nav.sankhya")}
          </LinkButton>
        }
      />
      {notices.length ? (
        <div className="mb-3 space-y-2">
          {notices.map((n) => (
            <Alert key={n} tone="success">
              {n}
            </Alert>
          ))}
        </div>
      ) : null}
      {errorText ? (
        <div className="mb-3">
          <ActionError t={t}>{errorText}</ActionError>
        </div>
      ) : null}
      <Card dense title={t("productRegistration.map.title")}>
        <p className="mb-2 text-xs text-zinc-600">
          {t("productRegistration.map.intro")}
        </p>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-700" data-registration-dictionary>
            {dictionary
              ? t("productRegistration.map.loaded", {
                  date: formatDate(dictionary.loadedAt, t),
                  n: dictionary.fields.length,
                })
              : t("productRegistration.map.notLoaded")}
          </span>
          <form action={loadRegistrationDictionaryAction}>
            <SubmitButton
              variant="secondary"
              pendingText={t("productRegistration.pending")}
            >
              {t("productRegistration.map.load")}
            </SubmitButton>
          </form>
        </div>
        <form action={saveRegistrationFieldMapAction}>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("productRegistration.map.col.field")}</Th>
                <Th>{t("productRegistration.map.col.column")}</Th>
                <Th>{t("productRegistration.map.col.source")}</Th>
                <Th>{t("productRegistration.map.col.options")}</Th>
              </tr>
            </thead>
            <tbody>
              {REGISTRATION_FIELDS.map((field) => {
                const res = columns[field.id];
                return (
                  <tr key={field.id} data-registration-map={field.id}>
                    <Td>
                      {t(
                        `productRegistration.field.${field.id}` as DictionaryKey,
                      )}
                    </Td>
                    <Td>
                      <Input
                        name={`map.${field.id}`}
                        defaultValue={overrides[field.id] ?? ""}
                        placeholder={res?.column ?? field.column ?? ""}
                        maxLength={40}
                        className="w-44 font-mono"
                        aria-label={t(
                          `productRegistration.field.${field.id}` as DictionaryKey,
                        )}
                      />
                    </Td>
                    <Td className="text-xs">
                      {t(
                        `productRegistration.map.source.${res?.source ?? "none"}` as DictionaryKey,
                      )}
                      {res?.absent
                        ? ` (${t("productRegistration.map.absent")})`
                        : ""}
                    </Td>
                    <Td className="text-xs">
                      {res?.options.length
                        ? t("productRegistration.map.options", {
                            n: res.options.length,
                          })
                        : "—"}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <div className="mt-2">
            <SubmitButton pendingText={t("productRegistration.pending")}>
              {t("productRegistration.map.save")}
            </SubmitButton>
          </div>
        </form>
      </Card>
      <Card dense className="mt-4" title={t("productRegistration.lists.title")}>
        <div data-registration-lists>
          <p className="mb-2 text-xs text-zinc-600">
            {t("productRegistration.lists.intro")}
          </p>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-zinc-700">
              {lookups.loadedAt
                ? t("productRegistration.lists.loaded", {
                    date: formatDate(lookups.loadedAt, t),
                  })
                : t("productRegistration.lists.notLoaded")}
            </span>
            <form action={refreshRegistrationListsAction}>
              <SubmitButton
                variant="secondary"
                pendingText={t("productRegistration.pending")}
              >
                {t("productRegistration.lists.refresh")}
              </SubmitButton>
            </form>
          </div>
          <form action={saveRegistrationListSourcesAction}>
            <Table tools={false}>
              <thead>
                <tr>
                  <Th>{t("productRegistration.lists.col.list")}</Th>
                  <Th>{t("productRegistration.lists.col.source")}</Th>
                  <Th>{t("productRegistration.lists.col.options")}</Th>
                  <Th>{t("productRegistration.lists.col.error")}</Th>
                </tr>
              </thead>
              <tbody>
                <tr data-registration-list="group">
                  <Td>{t("productRegistration.lists.groups")}</Td>
                  <Td className="font-mono text-xs">
                    TGFGRU.CODGRUPOPROD.DESCRGRUPOPROD
                  </Td>
                  <Td className="tabular-nums">{groupCount}</Td>
                  <Td className="text-xs">—</Td>
                </tr>
                {LIST_KINDS.map((kind) => {
                  const list = lookups.lists[kind];
                  return (
                    <tr key={kind} data-registration-list={kind}>
                      <Td>
                        {t(
                          `productRegistration.lists.kind.${kind}` as DictionaryKey,
                        )}
                      </Td>
                      <Td>
                        <Input
                          name={`source.${kind}`}
                          defaultValue={lookupSources[kind] ?? ""}
                          placeholder={sourceText(list?.source)}
                          maxLength={130}
                          className="w-72 font-mono"
                          aria-label={t(
                            `productRegistration.lists.kind.${kind}` as DictionaryKey,
                          )}
                        />
                      </Td>
                      <Td className="tabular-nums">
                        {list?.options.length ?? 0}
                      </Td>
                      <Td className="max-w-64 text-xs text-amber-800">
                        {list?.error ?? "—"}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <div className="mt-2">
              <SubmitButton pendingText={t("productRegistration.pending")}>
                {t("productRegistration.lists.save")}
              </SubmitButton>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
