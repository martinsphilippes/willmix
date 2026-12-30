import { expect, test } from "./fixtures";
import { login, pdf } from "./helpers";

/*
 * Manuais de identidade visual (dono, 30/12/2026;
 * docs/PRODUCT_REGISTRATION.md). Quem abre a tela: tests/unit/nav.test.ts.
 */
test("Manuais e layouts: cria com o PDF, o erro fica na caixa, exclui", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/registry/layout");
  await expect(page.locator("[data-identity-manual-empty]")).toBeVisible();

  const create = async () => {
    await page.locator('[data-identity-manual-open="new"]').click();
    const form = page.locator('[data-identity-manual-form="new"]');
    await form.locator('input[name="name"]').fill("Manual E2E");
    await form.locator('input[type="file"]').setInputFiles(pdf);
    await form.locator("[data-identity-manual-save]").click();
    return form;
  };
  await create();
  const manual = page.locator("[data-identity-manual]");
  await expect(manual).toHaveCount(1);
  await expect(manual).toContainText("Manual E2E");
  const file = await manual
    .locator("[data-identity-manual-file]")
    .getAttribute("href");
  expect((await page.request.get(file!)).status()).toBe(200);

  // Nome repetido: o motivo aparece na caixa, que segue aberta.
  await page.reload();
  await expect((await create()).getByRole("alert")).toContainText(/já existe/i);
  await page.reload();

  await manual.locator("[data-identity-manual-open]").click();
  await page.locator("[data-identity-manual-remove]").click();
  await expect(page.locator("[data-identity-manual-empty]")).toBeVisible();
});
