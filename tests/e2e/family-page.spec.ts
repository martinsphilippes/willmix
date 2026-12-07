import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

/*
 * Famílias (dono, 06/12/2026: "cada família numa página própria com abas e
 * um Salvar só"; docs/PARTNER_FAMILIES.md, "Regras pela Família"): o ícone
 * de abrir da lista leva à página da família, com as abas Checklist da
 * Preparação, Certificações e agência e IA, um formulário só e um Salvar
 * que grava todas as abas; o antigo ?edit= da lista leva para lá.
 */

const tab = (page: Page, id: string) =>
  page.locator(`[data-tab-bar] [data-tab="${id}"]`);

test("Família numa página própria: abas, um Salvar só e o ?edit= antigo", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/registry/family");
  const open = page.locator("[data-family-open]").first();
  const code = await open.getAttribute("data-family-open");
  expect(code).toBeTruthy();
  await open.click();
  await page.waitForURL(new RegExp(`/app/registry/family/${code}$`));
  await expect(page.locator(`[data-family-page="${code}"]`)).toBeVisible();
  await expect(page.locator("[data-tab-bar] [data-tab]")).toHaveText([
    "Checklist da Preparação",
    "Certificações e agência",
    "IA",
  ]);
  await expect(page.locator("form[data-family-form]")).toHaveCount(1);
  await expect(page.locator("[data-family-save]")).toHaveCount(1);

  // Um campo em cada aba; um Salvar grava os dois.
  await tab(page, "certificacoes").click();
  const certs = page.locator('input[name="certifications"]');
  const originalCerts = await certs.inputValue();
  await certs.fill("INMETRO, E2E-FAMILIA");
  await tab(page, "ia").click();
  const rules = page.locator('textarea[name="validationRules"]');
  const originalRules = await rules.inputValue();
  await rules.fill(
    [originalRules, "Regra E2E da família"].filter(Boolean).join("\n"),
  );
  await page.locator("[data-family-save]").click();
  await page.waitForURL(/\?saved=1/);
  await expect(page.locator("[data-family-saved]")).toBeVisible();
  await tab(page, "certificacoes").click();
  await expect(certs).toHaveValue("INMETRO, E2E-FAMILIA");
  await tab(page, "ia").click();
  await expect(rules).toHaveValue(/Regra E2E da família/);

  // Volta como estava (as regras valem para os outros testes).
  await rules.fill(originalRules);
  await tab(page, "certificacoes").click();
  await certs.fill(originalCerts);
  await page.locator("[data-family-save]").click();
  await page.waitForLoadState("networkidle");
  await page.goto(`/app/registry/family/${code}`);
  await tab(page, "certificacoes").click();
  await expect(certs).toHaveValue(originalCerts);

  // O link antigo do editor leva à página da família.
  await page.goto(`/app/registry/family?edit=${code}`);
  await page.waitForURL(new RegExp(`/app/registry/family/${code}$`));
  await expect(page.locator(`[data-family-page="${code}"]`)).toBeVisible();
});
