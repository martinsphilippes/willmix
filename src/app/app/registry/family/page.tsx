import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { getT } from "@/i18n/server";
import { requirementLabel } from "@/i18n";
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
  OpenLink,
  PageHeader,
  Table,
  Td,
  Th,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { pinnedColumns } from "@/components/pinned-columns";
import { ActionsTd, ActionsTh, ItemName } from "@/components/table-parts";
import { refreshFamilyRulesAction } from "../../actions/family-rules";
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
 * abrir.
 *
 * Cada família numa página própria (dono, 06/12/2026): o ícone de abrir
 * leva a `/app/registry/family/<código>` (abas e um Salvar só); o antigo
 * `?edit=<código>` redireciona para lá.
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
  const one = (k: string) => (typeof sp[k] === "string" ? sp[k] : null);
  // O editor em cima da lista virou a página da família (dono, 06/12/2026):
  // o link antigo (?edit=<código>) leva para lá, com os outros parâmetros
  // (aviso de salvo ou de erro) junto.
  const editCode = one("edit");
  if (editCode) {
    const rest = new URLSearchParams();
    for (const [k, v] of Object.entries(sp))
      if (k !== "edit" && typeof v === "string") rest.set(k, v);
    const query = rest.toString();
    redirect(
      `${PAGE}/${encodeURIComponent(editCode)}${query ? `?${query}` : ""}`,
    );
  }
  const t = await getT();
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
          <ActionError t={t}>{errorText}</ActionError>
        </div>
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
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          </thead>
          <tbody>
            {families.map((f) => {
              const rules = rulesOfFamily(f);
              const prompts = rules.prompts;
              const href = `${PAGE}/${encodeURIComponent(f.code)}`;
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
                    {/* O código leva à família, como o ícone de abrir (P16). */}
                    <div style={pin.box(0)}>
                      <ItemName name={f.code} href={href} />
                    </div>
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
                  <ActionsTd>
                    {/* Abre a página da família (dono, 06/12/2026). */}
                    <OpenLink
                      href={href}
                      label={t("familyRules.edit")}
                      data-family-open={f.code}
                    />
                  </ActionsTd>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
