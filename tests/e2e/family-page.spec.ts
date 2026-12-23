import { expect, test, type Page } from "./fixtures";
import { login, openPartyTab, openQuickDialog } from "./helpers";

/*
 * Famílias (dono, 06/12/2026: "cada família numa página própria com abas e
 * um Salvar só"; docs/PARTNER_FAMILIES.md, "Regras pela Família"): o ícone
 * de abrir da lista leva à página da família, com as abas Checklist da
 * Preparação, Suppliers, Certificações e agência e IA, um formulário só e um Salvar
 * que grava todas as abas; o antigo ?edit= da lista leva para lá.
 */

/** Abre a aba; o clique antes da hidratação não troca: tenta de novo. */
async function openTab(page: Page, id: string) {
  const button = page.locator(`[data-tab-bar] [data-tab="${id}"]`);
  await expect(async () => {
    await button.click({ timeout: 2_000 });
    await expect(button).toHaveAttribute("aria-selected", "true", {
      timeout: 1_000,
    });
  }).toPass({ timeout: 20_000 });
}

test("Família numa página própria: abas, um Salvar só e o ?edit= antigo", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/registry/family");
  const open = page.locator("[data-family-open]").first();
  const code = await open.getAttribute("data-family-open");
  expect(code).toBeTruthy();
  // Com as 99 famílias dos testes, a busca e a paginação entram depois da
  // carga e empurram a lista: o clique antes disso cai fora do ícone.
  await expect(page.locator("[data-family-row]:visible")).toHaveCount(15);
  await open.click();
  await page.waitForURL(new RegExp(`/app/registry/family/${code}$`));
  await expect(page.locator(`[data-family-page="${code}"]`)).toBeVisible();
  await expect(page.locator("[data-tab-bar] [data-tab]")).toHaveText([
    "Checklist da Preparação",
    "Suppliers",
    "Certificações e agência",
    "IA",
  ]);
  await expect(page.locator("form[data-family-form]")).toHaveCount(1);
  await expect(page.locator("[data-family-save]")).toHaveCount(1);

  // Um campo em cada aba; um Salvar grava os dois.
  await openTab(page, "certificacoes");
  const certs = page.locator('input[name="certifications"]');
  const originalCerts = await certs.inputValue();
  await certs.fill("INMETRO, E2E-FAMILIA");
  await openTab(page, "ia");
  const rules = page.locator('textarea[name="validationRules"]');
  const originalRules = await rules.inputValue();
  await rules.fill(
    [originalRules, "Regra E2E da família"].filter(Boolean).join("\n"),
  );
  await page.locator("[data-family-save]").click();
  await page.waitForURL(/\?saved=1/);
  await expect(page.locator("[data-family-saved]")).toBeVisible();
  await openTab(page, "certificacoes");
  await expect(certs).toHaveValue("INMETRO, E2E-FAMILIA");
  await openTab(page, "ia");
  await expect(rules).toHaveValue(/Regra E2E da família/);

  // Volta como estava (as regras valem para os outros testes).
  await rules.fill(originalRules);
  await openTab(page, "certificacoes");
  await certs.fill(originalCerts);
  await page.locator("[data-family-save]").click();
  await page.waitForLoadState("networkidle");
  await page.goto(`/app/registry/family/${code}`);
  await openTab(page, "certificacoes");
  await expect(certs).toHaveValue(originalCerts);

  // O nome da família fica no mesmo formulário.
  await expect(page.locator('input[name="familyName"]')).not.toHaveValue("");

  // O link antigo do editor leva à página da família.
  await page.goto(`/app/registry/family?edit=${code}`);
  await page.waitForURL(new RegExp(`/app/registry/family/${code}$`));
  await expect(page.locator(`[data-family-page="${code}"]`)).toBeVisible();
});

test("Mapeamento: Família nova recebe uma Categoria do grupo e o parceiro passa a vê-la", async ({
  page,
}) => {
  const name = `Família E2E ${Date.now().toString(36)}`;
  await login(page, "admin@wellmix.com");
  await page.goto("/app/registry/family");
  const dialog = await openQuickDialog(page, page.locator("[data-family-new]"));
  await dialog.locator('input[name="familyName"]').fill(name);
  await dialog.locator("[data-family-create]").click();
  await page.waitForURL(/\?created=1/);
  await expect(page.locator("[data-family-done]")).toBeVisible();
  const row = page.locator("[data-family-row]", { hasText: name });
  await expect(row).toContainText("não aparece nas escolhas de família");
  const code = (await row.getAttribute("data-family-row"))!;

  // Sem categoria, não é oferecida ao parceiro.
  await page.goto("/app/parties/fornecedor-a");
  await openPartyTab(page, "familias");
  const option = page.locator(`[data-party-family-option="${code}"]`);
  await expect(page.locator("[data-party-families]")).toBeVisible();
  await expect(option).toHaveCount(0);

  // DECORACAO sai de UD Diversos para a nova.
  await page.goto("/app/registry/family");
  const select = page.locator('select[name="category.40000000"]');
  await expect(select).toHaveValue("20000000");
  await select.selectOption(code);
  await page.locator("[data-category-save]").click();
  await page.waitForURL(/\?mapped=1/);
  await expect(select).toHaveValue(code);
  await expect(page.locator(`[data-family-categories="${code}"]`)).toHaveText(
    "DECORACAO",
  );
  await expect(
    page.locator('[data-family-categories="20000000"]'),
  ).not.toContainText("DECORACAO");
  await page.goto("/app/parties/fornecedor-a");
  await openPartyTab(page, "familias");
  await expect(option).toContainText("DECORACAO");

  // "-": não usamos; sai da Família e a situação muda.
  await page.goto("/app/registry/family");
  await select.selectOption("-");
  await page.locator("[data-category-save]").click();
  await page.waitForURL(/\?mapped=1/);
  await expect(select).toHaveValue("-");
  await expect(page.locator('[data-category-row="40000000"]')).toContainText(
    "Não usamos",
  );

  // Volta como estava (os outros testes usam o mapeamento de partida).
  await page.goto("/app/registry/family");
  await select.selectOption("20000000");
  await page.locator("[data-category-save]").click();
  await page.waitForURL(/\?mapped=1/);
});

test("Suppliers da Família: na célula da lista, na página dela e na ficha do parceiro", async ({
  page,
}) => {
  const name = `Supplier Família E2E ${Date.now().toString(36)}`;
  await login(page, "admin@wellmix.com");
  await page.goto("/app/parties/new?type=trading");
  await page.fill('input[name="name"]', name);
  await page.getByRole("button", { name: "Salvar" }).first().click();
  await page.waitForURL(/\/app\/parties\/[^/?]+$/);
  const party = new URL(page.url()).pathname;
  const id = party.split("/").pop()!;
  const code = "160000000";

  // Na célula da lista.
  await page.goto("/app/registry/family");
  const cell = page.locator(`[data-family-suppliers="${code}"]`);
  await expect(cell).not.toContainText(name);
  // A ordem das colunas pedida pelo dono (23/12/2026).
  const heads = await page
    .locator("table", { has: page.locator("[data-family-row]") })
    .locator("thead th")
    .allInnerTexts();
  expect(heads.slice(0, 5).map((h) => h.trim().toLowerCase())).toEqual([
    "família",
    "categorias do grupo",
    "grupos",
    "suppliers",
    "# suppliers",
  ]);
  const count = page.locator(`[data-family-supplier-count="${code}"]`);
  const before = Number(await count.innerText());
  const dialog = await openQuickDialog(
    page,
    cell.locator("[data-family-suppliers-edit]"),
  );
  await dialog.locator("[data-family-suppliers-search]").fill(name);
  await dialog.locator(`[data-family-supplier="${id}"]`).check();
  await dialog.locator("[data-family-suppliers-save]").click();
  await page.waitForURL(/\?suppliers=160000000/);
  await expect(page.locator("[data-family-suppliers-saved]")).toBeVisible();
  // Sem código do Sankhya (cadastro do teste), aparece o nome.
  await expect(cell).toContainText(name);
  await expect(count).toHaveText(String(before + 1));

  // O mesmo vínculo na ficha do parceiro.
  await page.goto(party);
  await openPartyTab(page, "familias");
  await expect(page.locator(`[data-party-family="${code}"]`)).toBeChecked();

  // Na página da família: sai pelo "×" e pelo Salvar único.
  await page.goto(`/app/registry/family/${code}`);
  await openTab(page, "suppliers");
  await page.locator(`[data-family-supplier-chip="${id}"] button`).click();
  await page.locator("[data-family-save]").click();
  await page.waitForURL(/\?saved=1/);
  await page.goto("/app/registry/family");
  await expect(cell).not.toContainText(name);
});
