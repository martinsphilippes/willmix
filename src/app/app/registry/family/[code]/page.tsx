import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { getT } from "@/i18n/server";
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
  PageHeader,
  Select,
  Textarea,
  linkClass,
} from "@/components/ui";
import { FormDoneSignal, SubmitButton } from "@/components/submit-button";
import { TabBar, TabInvalidOpener } from "@/components/tab-panels";
import { saveFamilyAction } from "../../../actions/family-rules";
import { catalogError } from "../../../products/_components/shared";
import { visionError } from "../../../products/_components/ai-section";

/*
 * Página da família (dono, 06/12/2026: "Famílias: cada família numa página
 * própria com abas e um Salvar só"; docs/PARTNER_FAMILIES.md, "Regras pela
 * Família"). O editor que abria em cima da lista (`?edit=`) virou esta
 * página: as regras em abas (Checklist da Preparação, Certificações e
 * agência, IA), um formulário só e o Salvar numa barra fixa no pé, que
 * grava todas as abas (`saveFamilyAction`). A divisão segue em Equipe
 * Interna → Famílias e divisões (só leitura aqui). Mesma tela de acesso da
 * lista ("lines").
 */

const PAGE = "/app/registry/family";
const FORM_ID = "family-form";

export default async function FamilyPage({
  params,
  searchParams,
}: PageProps<"/app/registry/family/[code]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "lines");
  if (!isWellmix(user)) notFound();
  const { code } = await params;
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
  const family = families.find((f) => f.code === code);
  if (!family) redirect(`${PAGE}?error=family_not_found`);
  const groups = lines.filter((l) => l.familyCode === family.code).length;
  const rules = rulesOfFamily(family);
  const toText = (reqs: typeof rules.requirements) =>
    reqs
      .map((r) => `${r.key} | ${r.label} | ${r.type} | ${r.required ? 1 : 0}`)
      .join("\n");
  const error = one("error");
  const errorText = error
    ? error === "family_not_found"
      ? t("familyRules.error.family_not_found")
      : (visionError(t, error) ?? catalogError(t, error) ?? t("common.error"))
    : null;
  const agencyApplied = one("agencyApplied");

  return (
    <div data-family-page={family.code}>
      <p className="mb-2 text-sm">
        <Link href={PAGE} className={linkClass} data-family-back>
          ← {t("familyRules.page.back")}
        </Link>
      </p>
      <PageHeader
        help={{ body: "help.lines.body", steps: "help.catalog.lines.steps" }}
        t={t}
        title={`${family.code} - ${family.name}`}
        subtitle={t("registry.page.family.subtitle")}
      />
      {/* Os dados da família, só leitura. */}
      <dl className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-700">
        <div className="flex gap-1">
          <dt className="text-zinc-500">{t("familyRules.col.groups")}:</dt>
          <dd className="tabular-nums">{groups}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-zinc-500">{t("team.col.division")}:</dt>
          <dd data-family-division>
            {rules.division
              ? t(`division.${rules.division}` as DictionaryKey)
              : "—"}
          </dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="text-zinc-500">{t("familyRules.col.status")}:</dt>
          <dd>
            <Badge tone={family.active ? "success" : "neutral"}>
              {family.active
                ? t("familyRules.active")
                : t("familyRules.inactive")}
            </Badge>
          </dd>
        </div>
      </dl>
      <p className="mb-3 text-xs text-zinc-600">
        {t("familyRules.division.hint")}{" "}
        <Link href="/app/team?tab=lines" className={linkClass}>
          {t("internalTeam.btn.lines")}
        </Link>
      </p>
      {/* Avisos acima das abas: valem para o formulário inteiro. */}
      {one("saved") ? (
        <div className="mb-3" role="status" data-family-saved>
          <Alert tone="success">
            {agencyApplied
              ? t("catalog.lines.agency.applied", { n: agencyApplied })
              : t("catalog.saved")}
          </Alert>
        </div>
      ) : null}
      {errorText ? (
        <div className="mb-3">
          <Alert tone="danger">{errorText}</Alert>
        </div>
      ) : null}
      <TabBar
        ariaLabel={t("familyRules.tabs.label")}
        storageKey="family"
        tabs={[
          { id: "checklist", label: t("familyRules.tab.checklist") },
          { id: "certificacoes", label: t("familyRules.tab.certAgency") },
          { id: "ia", label: t("familyRules.tab.ai") },
        ]}
      />
      {/* Campo inválido numa aba escondida: abre a aba para o aviso aparecer. */}
      <TabInvalidOpener formId={FORM_ID} />
      {/* Refeito quando as regras mudam no servidor: depois de salvar, os
          campos mostram o que ficou gravado (ex.: certificação repetida
          tirada), não o que foi digitado. */}
      <form
        key={JSON.stringify([
          family.requirements,
          family.requiredCertifications,
          family.agencyId,
          family.prompts,
        ])}
        id={FORM_ID}
        action={saveFamilyAction}
        className="mt-4"
        data-family-form={family.code}
      >
        {/* O Salvar fica fora do formulário: avisa o fim do envio. */}
        <FormDoneSignal />
        <input type="hidden" name="familyCode" value={family.code} />

        {/* ---- Checklist da Preparação ---- */}
        <div data-tab-panel="checklist" className="space-y-4">
          <Card title={t("lines.requirements")}>
            <Field
              label={t("lines.requirements")}
              hint={`${t("lines.requirementsHint")} ${t("familyRules.requirements.hintDefault")}`}
            >
              <Textarea
                name="requirements"
                rows={8}
                maxLength={8000}
                className="font-mono text-xs"
                defaultValue={
                  family.requirements?.length ? toText(family.requirements) : ""
                }
                placeholder={toText(rules.requirements)}
              />
            </Field>
          </Card>
        </div>

        {/* ---- Certificações e agência ---- */}
        <div
          data-tab-panel="certificacoes"
          hidden
          className="grid items-start gap-4 lg:grid-cols-2"
        >
          <Card title={t("catalog.lines.certifications")}>
            <Input
              name="certifications"
              maxLength={500}
              placeholder={t("ph.line.certifications")}
              aria-label={t("catalog.lines.certifications")}
              defaultValue={(rules.requiredCertifications ?? []).join(", ")}
            />
            <p className="mt-1 text-xs text-zinc-500">
              {t("catalog.lines.certificationsHint")}
            </p>
          </Card>
          <Card title={t("catalog.lines.agency")}>
            <div data-family-agency={family.code}>
              <Select
                search
                name="agencyId"
                defaultValue={rules.agencyId ?? ""}
                aria-label={t("catalog.lines.agency")}
              >
                <option value="">{t("catalog.lines.agency.none")}</option>
                {agencies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {t("catalog.lines.agencyHint")}
            </p>
          </Card>
        </div>

        {/* ---- IA: prompts, atributos obrigatórios e regras de validação ---- */}
        <div data-tab-panel="ia" hidden className="space-y-4">
          <Card title={t("vision.lines.title")} className="@container">
            <div className="space-y-3">
              <p className="text-xs text-zinc-500">{t("vision.lines.hint")}</p>
              <div className="grid gap-3 @2xl:grid-cols-3">
                <Field label={t("vision.lines.descriptionPrompt")}>
                  <Textarea
                    name="descriptionPrompt"
                    rows={4}
                    maxLength={4000}
                    defaultValue={rules.prompts?.descriptionPrompt ?? ""}
                    className="min-h-0"
                  />
                </Field>
                <Field label={t("vision.lines.marketingPrompt")}>
                  <Textarea
                    name="marketingPrompt"
                    rows={4}
                    maxLength={4000}
                    defaultValue={rules.prompts?.marketingPrompt ?? ""}
                    className="min-h-0"
                  />
                </Field>
                <Field label={t("vision.lines.imagePrompt")}>
                  <Textarea
                    name="imagePrompt"
                    rows={4}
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
                    rows={4}
                    placeholder={t(
                      "vision.lines.requiredAttributesPlaceholder",
                    )}
                    defaultValue={(
                      rules.prompts?.requiredAttributes ?? []
                    ).join("\n")}
                    className="min-h-0 font-mono text-xs"
                  />
                </Field>
                <Field
                  label={t("vision.lines.validationRules")}
                  hint={t("vision.lines.validationRulesHint")}
                >
                  <Textarea
                    name="validationRules"
                    rows={4}
                    defaultValue={(rules.prompts?.validationRules ?? []).join(
                      "\n",
                    )}
                    className="min-h-0 text-xs"
                  />
                </Field>
              </div>
            </div>
          </Card>
        </div>
      </form>
      {/* Salvar sempre à vista, numa barra fixa no pé da tela; um Salvar
          grava todas as abas (como nas Configurações). */}
      <div
        className="sticky bottom-0 z-10 -mx-4 mt-4 flex items-center justify-end gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_-6px_rgba(0,0,0,0.15)] backdrop-blur sm:mx-0 sm:rounded-t-lg sm:border sm:border-b-0"
        data-family-save-bar
      >
        <span className="hidden text-xs text-zinc-500 sm:inline">
          {t("familyRules.saveHint")}
        </span>
        <SubmitButton
          form={FORM_ID}
          className="w-full py-3 sm:w-auto sm:py-2"
          data-family-save
        >
          {t("familyRules.save")}
        </SubmitButton>
      </div>
    </div>
  );
}
