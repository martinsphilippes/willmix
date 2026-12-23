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
import { categoryNeedsReview, UNUSED_CATEGORY } from "@/lib/families";
import { familyIndex } from "@/lib/services/families";
import {
  ensureFamilyRegistry,
  familySuppliers,
} from "@/lib/services/product-families";
import {
  Alert,
  Badge,
  Card,
  OpenLink,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { pinnedColumns } from "@/components/pinned-columns";
import {
  ActionsTd,
  ActionsTh,
  ItemName,
  PencilIcon,
} from "@/components/table-parts";
import { QuickDialog } from "@/components/quick-dialog";
import { SaveBar } from "@/components/save-bar";
import {
  createFamilyAction,
  refreshFamilyRulesAction,
  saveCategoryFamiliesAction,
  saveFamilySuppliersAction,
} from "../../actions/family-rules";
import { FamilyNameFields } from "./_name-fields";
import { familyRegistryError } from "./_errors";
import { FamilySuppliersPicker, supplierOptions } from "./_suppliers";

/*
 * Cadastros → Famílias (dono, 03 e 23/12/2026; docs/PARTNER_FAMILIES.md):
 *
 * - as Famílias do portal, com as regras que valem para todos os produtos
 *   delas (checklist da Preparação, certificações, agência de arte e prompts
 *   de IA; a divisão fica em Equipe Interna → Famílias e divisões);
 * - embaixo, as Categorias do grupo lidas do Sankhya, cada uma com a Família
 *   que a agrega, num Salvar só.
 *
 * Os Suppliers de cada Família (dono, 23/12/2026) se veem e se escolhem na
 * própria célula, ou na aba Suppliers da página dela.
 *
 * Mesma tela de acesso das antigas Linhas ("lines").
 *
 * Uma informação por coluna (dono, 06/12/2026): a antiga coluna IA virou
 * Atributos obrigatórios | Regras de validação | Prompts, o vazio é "—",
 * a Família fica fixa na rolagem e o "Editar regras" virou o ícone de abrir.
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
  const [index, lines, agencies, suppliers] = await Promise.all([
    familyIndex(),
    listColumns(store, "product_lines", ["familyCode"]),
    store.list("parties", { filter: { type: "agency", active: true } }),
    familySuppliers(),
  ]);
  const groupCount = new Map<string, number>();
  for (const l of lines)
    if (l.familyCode)
      groupCount.set(l.familyCode, (groupCount.get(l.familyCode) ?? 0) + 1);
  const { families, categories } = index;
  const options = supplierOptions(t, suppliers.options);
  const suppliersSaved = index.byCode.get(one("suppliers") ?? "");
  const agencyName = new Map(agencies.map((a) => [a.id, a.name]));
  const errorText = familyRegistryError(t, one("error"));
  // A Família fixa na rolagem (dono, 06/12/2026).
  const pin = pinnedColumns(["12rem"]);

  return (
    <div data-registry="family">
      <PageHeader
        title={t("registry.page.family.title")}
        subtitle={t("registry.page.family.subtitle")}
        actions={
          <>
            {isAdmin(user) ? (
              <form action={refreshFamilyRulesAction}>
                <SubmitButton variant="secondary" data-family-refresh>
                  {t("familyRules.refresh")}
                </SubmitButton>
              </form>
            ) : null}
            <QuickDialog
              label={t("familyRules.new")}
              title={t("familyRules.new")}
              closeLabel={t("internalTeam.panel.close")}
              tone="primary"
              data-family-new=""
            >
              <form action={createFamilyAction} className="space-y-3">
                <p className="text-sm text-zinc-600">
                  {t("familyRules.newHint")}
                </p>
                <FamilyNameFields t={t} />
                <SubmitButton data-family-create>
                  {t("familyRules.create")}
                </SubmitButton>
              </form>
            </QuickDialog>
          </>
        }
      />
      {one("created") || one("mapped") ? (
        <div className="mb-3" role="status" data-family-done>
          <Alert tone="success">
            {one("created")
              ? t("familyRules.created")
              : t("familyRules.map.saved", { n: one("mapped") ?? "0" })}
          </Alert>
        </div>
      ) : null}
      {suppliersSaved ? (
        <div className="mb-3" role="status" data-family-suppliers-saved>
          <Alert tone="success">
            {t("familyRules.suppliers.saved", { name: suppliersSaved.name })}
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
      <Table>
        <thead>
          <tr>
            <Th className={pin.cell(0, true)} style={pin.style(0)}>
              {t("familyRules.col.family")}
            </Th>
            <Th>{t("familyRules.col.categories")}</Th>
            <Th className="text-right">{t("familyRules.col.groups")}</Th>
            <Th>{t("familyRules.col.suppliers")}</Th>
            <Th className="text-right">{t("familyRules.col.supplierCount")}</Th>
            <Th>{t("catalog.lines.agency")}</Th>
            <Th>{t("catalog.lines.certifications")}</Th>
            <Th>{t("lines.requirements")}</Th>
            <Th>{t("familyRules.col.attributes")}</Th>
            <Th className="text-right">
              {t("familyRules.col.validationRules")}
            </Th>
            <Th>{t("familyRules.col.prompts")}</Th>
            <Th>{t("team.col.division")}</Th>
            <ActionsTh label={t("tableParts.actions")} />
          </tr>
        </thead>
        <tbody>
          {families.map((f) => {
            const rules = rulesOfFamily(f);
            const mine = index.categoriesOf(f.code);
            const prompts = rules.prompts;
            const linked = suppliers.ofFamily(f.code);
            const href = `${PAGE}/${encodeURIComponent(f.code)}`;
            return (
              <tr
                key={f.id}
                className={`${rowClass} ${pin.row}`}
                data-registry-row={f.code}
                data-family-row={f.code}
              >
                <Td className={pin.cell(0)} style={pin.style(0)}>
                  {/* O nome leva à família, como o ícone de abrir (P16). */}
                  <div style={pin.box(0)} className="whitespace-normal">
                    <ItemName name={f.name} href={href} />
                  </div>
                </Td>
                <Td className="text-sm" data-family-categories={f.code}>
                  {mine.length ? (
                    <span data-no-translate>
                      {mine.map((c) => c.name).join(", ")}
                    </span>
                  ) : (
                    <span className="text-zinc-500">
                      {t("familyRules.noCategories")}
                    </span>
                  )}
                </Td>
                <Td className="text-right tabular-nums">
                  {mine.reduce((n, c) => n + (groupCount.get(c.code) ?? 0), 0)}
                </Td>
                <Td className="text-sm" data-family-suppliers={f.code}>
                  <div className="flex min-w-48 items-start justify-between gap-2 whitespace-normal">
                    {linked.length ? (
                      <ul
                        className="flex max-w-80 flex-wrap gap-x-2 tabular-nums"
                        data-no-translate
                      >
                        {linked.map((s) => (
                          // Só o código (dono, 23/12/2026); o nome, na dica.
                          <li key={s.id} title={s.name}>
                            {s.code ?? s.name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-zinc-500">
                        {t("familyRules.suppliers.none")}
                      </span>
                    )}
                    <QuickDialog
                      label={<PencilIcon />}
                      hint={t("familyRules.suppliers.edit", { name: f.name })}
                      title={t("familyRules.suppliers.edit", { name: f.name })}
                      closeLabel={t("internalTeam.panel.close")}
                      size="lg"
                      lazy
                      className="shrink-0"
                      data-family-suppliers-edit={f.code}
                    >
                      <form
                        action={saveFamilySuppliersAction}
                        className="space-y-3"
                      >
                        <input type="hidden" name="familyCode" value={f.code} />
                        <FamilySuppliersPicker
                          t={t}
                          options={options}
                          selected={linked}
                        />
                        <SubmitButton data-family-suppliers-save>
                          {t("familyRules.suppliers.save")}
                        </SubmitButton>
                      </form>
                    </QuickDialog>
                  </div>
                </Td>
                <Td
                  className="text-right tabular-nums"
                  data-family-supplier-count={f.code}
                >
                  {linked.length}
                </Td>
                <Td className="text-sm">
                  {rules.agencyId
                    ? (agencyName.get(rules.agencyId) ?? "—")
                    : "—"}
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
                    <Badge tone="success">{t("vision.lines.configured")}</Badge>
                  ) : (
                    <Badge>{t("vision.lines.notConfigured")}</Badge>
                  )}
                </Td>
                <Td className="text-sm">
                  {rules.division
                    ? t(`division.${rules.division}` as DictionaryKey)
                    : "—"}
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

      {/* O mapeamento (dono, 23/12/2026): a Família de cada categoria. */}
      <section id="categories" className="mt-6 scroll-mt-4">
        <Card title={t("familyRules.map.title")}>
          <p className="mb-3 text-sm text-zinc-600">
            {t("familyRules.map.hint")}
          </p>
          {categories.length === 0 ? (
            <p className="text-sm text-zinc-600" data-registry-empty>
              {t("familyRules.empty")}
            </p>
          ) : (
            <form
              // Refeito quando o mapeamento muda no servidor.
              key={categories.map((c) => index.familyOf(c.code)).join()}
              action={saveCategoryFamiliesAction}
              data-category-form
            >
              <Table dense>
                <thead>
                  <tr>
                    <Th>{t("familyRules.map.category")}</Th>
                    <Th className="text-right">
                      {t("familyRules.col.groups")}
                    </Th>
                    <Th>{t("familyRules.col.family")}</Th>
                    <Th>{t("familyRules.col.status")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr
                      key={c.id}
                      className={rowClass}
                      data-category-row={c.code}
                    >
                      <Td data-no-translate>
                        <ItemName name={c.name} code={c.code} />
                      </Td>
                      <Td className="text-right tabular-nums">
                        {groupCount.get(c.code) ?? 0}
                      </Td>
                      <Td>
                        <div className="w-56">
                          <Select
                            dense
                            search
                            name={`category.${c.code}`}
                            defaultValue={
                              index.familyOf(c.code) ?? UNUSED_CATEGORY
                            }
                            aria-label={`${t("familyRules.col.family")}: ${c.name}`}
                          >
                            {/* Não usamos (dono, 23/12/2026). */}
                            <option value={UNUSED_CATEGORY}>-</option>
                            {families.map((f) => (
                              <option key={f.code} value={f.code}>
                                {f.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </Td>
                      <Td>
                        {categoryNeedsReview(c) ? (
                          <Badge tone="warning">
                            {t("familyRules.map.review")}
                          </Badge>
                        ) : index.isUnused(c.code) ? (
                          <Badge>{t("familyRules.map.unused")}</Badge>
                        ) : (
                          <Badge tone={c.active ? "success" : "neutral"}>
                            {c.active
                              ? t("familyRules.active")
                              : t("familyRules.inactive")}
                          </Badge>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <SaveBar place="card" hint={t("familyRules.map.saveHint")}>
                <SubmitButton data-category-save>
                  {t("familyRules.map.save")}
                </SubmitButton>
              </SaveBar>
            </form>
          )}
        </Card>
      </section>
    </div>
  );
}
