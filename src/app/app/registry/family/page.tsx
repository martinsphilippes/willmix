import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { getStore, type ProductFamilyRow } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { getT } from "@/i18n/server";
import { requirementLabel, type Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { rulesOfFamily } from "@/lib/family-rules";
import {
  ensureFamilyRegistry,
  listProductFamilies,
} from "@/lib/services/product-families";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  OpenLink,
  PageHeader,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { pinnedColumns } from "@/components/pinned-columns";
import {
  refreshFamilyRulesAction,
  saveFamilyPromptsAction,
  saveFamilyRequirementsAction,
  setFamilyAgencyAction,
  setFamilyCertificationsAction,
} from "../../actions/family-rules";
import { catalogError } from "../../products/_components/shared";
import { visionError } from "../../products/_components/ai-section";

/*
 * Cadastros → Famílias (Categoria) (dono, 03/12/2026, "Regras pela Família";
 * docs/PARTNER_FAMILIES.md): as regras que antes eram de cada linha
 * (/app/lines, ~1 mil grupos) ficam na família, o 1º nível da árvore de
 * grupos do Sankhya, e valem para todos os produtos dos grupos dela:
 * checklist da Preparação, certificações obrigatórias, agência de arte e
 * prompts de IA. A divisão fica em Equipe Interna → Famílias e divisões.
 * Mesma tela de acesso das antigas Linhas ("lines").
 *
 * Uma informação por coluna (dono, 06/12/2026): a antiga coluna IA virou
 * Atributos obrigatórios | Regras de validação | Prompts, o vazio é "—",
 * Cód. e Família ficam fixos na rolagem e o "Editar regras" virou o ícone de
 * abrir (o editor segue em cima da tabela, pelo ?edit=).
 */

const PAGE = "/app/registry/family";

export default async function FamilyRulesPage({
  searchParams,
}: PageProps<"/app/registry/family">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "lines");
  if (!isWellmix(user)) notFound();
  const sp = await searchParams;
  const t = await getT();
  const one = (k: string) => (typeof sp[k] === "string" ? sp[k] : null);
  await ensureFamilyRegistry();
  const store = getStore();
  const [families, lines, agencies] = await Promise.all([
    listProductFamilies({ includeInactive: true }),
    listColumns(store, "product_lines", ["familyCode"]),
    store.list("parties", { filter: { type: "agency", active: true } }),
  ]);
  const groupCount = new Map<string, number>();
  for (const l of lines)
    if (l.familyCode)
      groupCount.set(l.familyCode, (groupCount.get(l.familyCode) ?? 0) + 1);
  const agencyName = new Map(agencies.map((a) => [a.id, a.name]));
  const editCode = one("edit");
  const editing = editCode
    ? (families.find((f) => f.code === editCode) ?? null)
    : null;
  const error = one("error");
  const errorText = error
    ? error === "family_not_found"
      ? t("familyRules.error.family_not_found")
      : (visionError(t, error) ?? catalogError(t, error) ?? t("common.error"))
    : null;
  const agencyApplied = one("agencyApplied");
  // Cód. e Família fixos na rolagem (dono, 06/12/2026).
  const pin = pinnedColumns(["4rem", "12rem"]);

  return (
    <div data-registry="family">
      <PageHeader
        help={{ body: "help.lines.body", steps: "help.catalog.lines.steps" }}
        t={t}
        title={t("registry.page.family.title")}
        subtitle={t("registry.page.family.subtitle")}
        actions={
          isAdmin(user) ? (
            <form action={refreshFamilyRulesAction}>
              <SubmitButton variant="secondary" data-family-refresh>
                {t("familyRules.refresh")}
              </SubmitButton>
            </form>
          ) : undefined
        }
      />
      {one("saved") ? (
        <div className="mb-3" role="status">
          <Alert tone="success">
            {agencyApplied
              ? t("catalog.lines.agency.applied", { n: agencyApplied })
              : t("catalog.saved")}
          </Alert>
        </div>
      ) : null}
      {one("synced") ? (
        <div className="mb-3" role="status">
          <Alert tone="success">
            {t("familyRules.synced", { n: one("synced") ?? "0" })}
          </Alert>
        </div>
      ) : null}
      {errorText ? (
        <div className="mb-3">
          <Alert tone="danger">{errorText}</Alert>
        </div>
      ) : null}
      {editing ? (
        <FamilyEditor
          t={t}
          family={editing}
          agencies={agencies.map((a) => ({ id: a.id, name: a.name }))}
        />
      ) : null}
      {families.length === 0 ? (
        <Card>
          <p className="text-sm text-zinc-600" data-registry-empty>
            {t("familyRules.empty")}
          </p>
        </Card>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className={pin.cell(0, true)} style={pin.style(0)}>
                {t("familyRules.col.code")}
              </Th>
              <Th className={pin.cell(1, true)} style={pin.style(1)}>
                {t("familyRules.col.family")}
              </Th>
              <Th className="text-right">{t("familyRules.col.groups")}</Th>
              <Th>{t("lines.requirements")}</Th>
              <Th>{t("catalog.lines.certifications")}</Th>
              <Th>{t("catalog.lines.agency")}</Th>
              <Th>{t("familyRules.col.attributes")}</Th>
              <Th className="text-right">
                {t("familyRules.col.validationRules")}
              </Th>
              <Th>{t("familyRules.col.prompts")}</Th>
              <Th>{t("team.col.division")}</Th>
              <Th>{t("familyRules.col.status")}</Th>
              <Th className="w-10">
                <span className="sr-only">{t("lines.actions")}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {families.map((f) => {
              const rules = rulesOfFamily(f);
              const open = editing?.id === f.id;
              const prompts = rules.prompts;
              return (
                <tr
                  key={f.id}
                  className={`${rowClass} ${pin.row}`}
                  data-registry-row={f.code}
                  data-family-row={f.code}
                >
                  <Td
                    className={`tabular-nums ${pin.cell(0)}`}
                    style={pin.style(0)}
                  >
                    <div style={pin.box(0)}>{f.code}</div>
                  </Td>
                  <Td
                    className={`font-semibold text-zinc-900 ${pin.cell(1)}`}
                    style={pin.style(1)}
                  >
                    <div style={pin.box(1)} className="whitespace-normal">
                      {f.name}
                    </div>
                  </Td>
                  <Td className="text-right tabular-nums">
                    {groupCount.get(f.code) ?? 0}
                  </Td>
                  <Td>
                    <ul className="flex flex-wrap gap-1 text-xs">
                      {rules.requirements.map((r) => (
                        <li
                          key={r.key}
                          className="rounded-full bg-zinc-50 px-2 py-0.5 font-medium text-zinc-700 ring-1 ring-inset ring-zinc-200"
                        >
                          {requirementLabel(t, r)}
                          {!r.required ? "*" : ""}
                        </li>
                      ))}
                      {!f.requirements?.length ? (
                        <li className="text-zinc-500">
                          ({t("familyRules.default")})
                        </li>
                      ) : null}
                    </ul>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1 text-xs">
                      {rules.requiredCertifications?.length ? (
                        rules.requiredCertifications.map((c) => (
                          <Badge key={c} tone="brand">
                            {c}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </div>
                  </Td>
                  <Td className="text-sm">
                    {rules.agencyId
                      ? (agencyName.get(rules.agencyId) ?? "—")
                      : "—"}
                  </Td>
                  <Td>
                    {prompts?.requiredAttributes?.length ? (
                      <div className="flex flex-wrap items-center gap-1 text-xs">
                        {prompts.requiredAttributes.map((a) => (
                          <Badge key={a} tone="info">
                            {a}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {prompts?.validationRules?.length ? (
                      <span
                        data-family-rules-count={prompts.validationRules.length}
                      >
                        {prompts.validationRules.length}
                      </span>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </Td>
                  <Td>
                    {prompts?.descriptionPrompt ||
                    prompts?.marketingPrompt ||
                    prompts?.imagePrompt ? (
                      <Badge tone="success">
                        {t("vision.lines.configured")}
                      </Badge>
                    ) : (
                      <Badge>{t("vision.lines.notConfigured")}</Badge>
                    )}
                  </Td>
                  <Td className="text-sm">
                    {rules.division
                      ? t(`division.${rules.division}` as DictionaryKey)
                      : "—"}
                  </Td>
                  <Td>
                    <Badge tone={f.active ? "success" : "neutral"}>
                      {f.active
                        ? t("familyRules.active")
                        : t("familyRules.inactive")}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {/* Abre (ou fecha) o editor das regras em cima da
                        tabela, pelo mesmo ?edit= de antes. */}
                    <OpenLink
                      href={
                        open
                          ? PAGE
                          : `${PAGE}?edit=${encodeURIComponent(f.code)}`
                      }
                      label={
                        open ? t("familyRules.close") : t("familyRules.edit")
                      }
                      aria-current={open ? "true" : undefined}
                      className={
                        open ? "bg-brand-50 text-brand-700" : undefined
                      }
                      data-family-open={f.code}
                    />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}

/** As regras da família aberta: checklist, certificações, agência e IA. */
function FamilyEditor({
  t,
  family,
  agencies,
}: {
  t: Translate;
  family: ProductFamilyRow;
  agencies: Array<{ id: string; name: string }>;
}) {
  const rules = rulesOfFamily(family);
  const toText = (reqs: typeof rules.requirements) =>
    reqs
      .map((r) => `${r.key} | ${r.label} | ${r.type} | ${r.required ? 1 : 0}`)
      .join("\n");
  const hidden = <input type="hidden" name="familyCode" value={family.code} />;
  return (
    <section
      className="mb-4 rounded-2xl border border-brand-200 bg-brand-50/40 p-4"
      data-family-editor={family.code}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-zinc-900">
          {t("familyRules.editing", {
            name: `${family.code} - ${family.name}`,
          })}
        </h2>
        <Link href={PAGE} className={linkClass}>
          {t("familyRules.close")}
        </Link>
      </div>
      <p className="mb-3 text-xs text-zinc-600">
        {t("familyRules.division.hint")}{" "}
        <Link href="/app/team?tab=lines" className={linkClass}>
          {t("internalTeam.btn.lines")}
        </Link>
      </p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title={t("lines.requirements")}>
          <form action={saveFamilyRequirementsAction} className="space-y-3">
            {hidden}
            <Field
              label={t("lines.requirements")}
              hint={`${t("lines.requirementsHint")} ${t("familyRules.requirements.hintDefault")}`}
            >
              <Textarea
                name="requirements"
                rows={5}
                maxLength={8000}
                className="font-mono text-xs"
                defaultValue={
                  family.requirements?.length ? toText(family.requirements) : ""
                }
                placeholder={toText(rules.requirements)}
              />
            </Field>
            <SubmitButton variant="secondary" pendingText="…">
              {t("familyRules.requirements.save")}
            </SubmitButton>
          </form>
        </Card>
        <div className="grid gap-4">
          <Card title={t("catalog.lines.certifications")}>
            <form action={setFamilyCertificationsAction}>
              {hidden}
              <div className="flex gap-2">
                <Input
                  name="certifications"
                  maxLength={500}
                  placeholder={t("ph.line.certifications")}
                  aria-label={t("catalog.lines.certifications")}
                  defaultValue={(rules.requiredCertifications ?? []).join(", ")}
                  className="flex-1"
                />
                <SubmitButton
                  variant="secondary"
                  className="shrink-0"
                  pendingText="…"
                >
                  {t("common.save")}
                </SubmitButton>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {t("catalog.lines.certificationsHint")}
              </p>
            </form>
          </Card>
          <Card title={t("catalog.lines.agency")}>
            <form
              action={setFamilyAgencyAction}
              data-family-agency={family.code}
            >
              {hidden}
              <div className="flex gap-2">
                <Select
                  search
                  name="agencyId"
                  defaultValue={rules.agencyId ?? ""}
                  aria-label={t("catalog.lines.agency")}
                  className="min-w-0 flex-1"
                >
                  <option value="">{t("catalog.lines.agency.none")}</option>
                  {agencies.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
                <SubmitButton
                  variant="secondary"
                  className="shrink-0"
                  pendingText="…"
                >
                  {t("common.save")}
                </SubmitButton>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {t("catalog.lines.agencyHint")}
              </p>
            </form>
          </Card>
        </div>
        <Card
          title={t("vision.lines.title")}
          className="@container lg:col-span-2"
        >
          <form action={saveFamilyPromptsAction} className="space-y-3">
            {hidden}
            <p className="text-xs text-zinc-500">{t("vision.lines.hint")}</p>
            <div className="grid gap-3 @2xl:grid-cols-3">
              <Field label={t("vision.lines.descriptionPrompt")}>
                <Textarea
                  name="descriptionPrompt"
                  rows={3}
                  maxLength={4000}
                  defaultValue={rules.prompts?.descriptionPrompt ?? ""}
                  className="min-h-0"
                />
              </Field>
              <Field label={t("vision.lines.marketingPrompt")}>
                <Textarea
                  name="marketingPrompt"
                  rows={3}
                  maxLength={4000}
                  defaultValue={rules.prompts?.marketingPrompt ?? ""}
                  className="min-h-0"
                />
              </Field>
              <Field label={t("vision.lines.imagePrompt")}>
                <Textarea
                  name="imagePrompt"
                  rows={3}
                  maxLength={4000}
                  defaultValue={rules.prompts?.imagePrompt ?? ""}
                  className="min-h-0"
                />
              </Field>
            </div>
            <div className="grid gap-3 @md:grid-cols-2">
              <Field
                label={t("vision.lines.requiredAttributes")}
                hint={t("vision.lines.requiredAttributesHint")}
              >
                <Textarea
                  name="requiredAttributes"
                  rows={3}
                  placeholder={t("vision.lines.requiredAttributesPlaceholder")}
                  defaultValue={(rules.prompts?.requiredAttributes ?? []).join(
                    "\n",
                  )}
                  className="min-h-0 font-mono text-xs"
                />
              </Field>
              <Field
                label={t("vision.lines.validationRules")}
                hint={t("vision.lines.validationRulesHint")}
              >
                <Textarea
                  name="validationRules"
                  rows={3}
                  defaultValue={(rules.prompts?.validationRules ?? []).join(
                    "\n",
                  )}
                  className="min-h-0 text-xs"
                />
              </Field>
            </div>
            <SubmitButton
              variant="secondary"
              className="w-full sm:w-auto"
              pendingText="…"
            >
              {t("vision.lines.save")}
            </SubmitButton>
          </form>
        </Card>
      </div>
    </section>
  );
}
