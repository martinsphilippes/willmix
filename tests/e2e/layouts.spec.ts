import { expect, test } from "./fixtures";
import { login, pdf } from "./helpers";

/*
 * Layouts de embalagem (dono, 02/01/2027; docs/PRODUCT_REGISTRATION.md): uma
 * tabela só; o arquivo do layout é o Manual de identidade visual. Quem abre a
 * tela: tests/unit/nav.test.ts. O toggle e o Sankhya:
 * tests/unit/sankhya-registry.test.ts.
 */
test("Layouts: nasce no portal, o lápis troca o nome e o manual, com histórico", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/registry/layout");

  // Sem o Sankhya, o layout nasce no portal e a linha avisa.
  await page.locator('[data-registry-open="layout"]').click();
  await page.locator("[data-registry-name]").fill("Layout E2E");
  await page.locator("[data-registry-save]").click();
  await expect(page.locator('[data-registry-done="pending"]')).toBeVisible();
  const row = page.locator("[data-registry-row]");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("LAYOUT E2E");
  await expect(row).toContainText("Sem arquivo");
  await expect(row.locator("[data-layout-unsynced]")).toContainText(
    "Não sincronizado com o Sankhya",
  );
  await expect(row.locator("[data-layout-sync]")).toBeVisible();

  await row.locator("[data-layout-edit]").click();
  const form = page.locator("[data-layout-form]");
  await form.locator('input[name="name"]').fill("Layout trocado");
  await form.locator('input[type="file"]').setInputFiles(pdf);
  await form.locator("[data-layout-save]").click();
  await expect(page.locator("[data-layout-done]")).toBeVisible();
  await expect(row).toContainText("LAYOUT TROCADO");
  const file = await row.locator("[data-layout-manual]").getAttribute("href");
  expect((await page.request.get(file!)).status()).toBe(200);

  await row.locator("[data-layout-edit]").click();
  await expect(page.locator("[data-layout-history]")).toContainText(
    "LAYOUT E2E → LAYOUT TROCADO",
  );
});
