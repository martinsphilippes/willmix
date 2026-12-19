import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { login, PASSWORD } from "./helpers";

/*
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * o primeiro login do parceiro (o master) cria um usuário da mesma empresa;
 * o usuário criado entra com o mesmo menu, sem o item de criar usuários.
 */
const openAccountMenu = (page: Page) =>
  page.locator("aside [data-user-menu]").first().click();

test("o master do parceiro cria um usuário da mesma empresa", async ({
  page,
}) => {
  const tag = Date.now().toString(36);
  const userLogin = `equipe-${tag}@china.com`;
  await login(page, "supplier.a@china.com");

  // O item fica no menu da conta, ao lado de "Trocar senha".
  await openAccountMenu(page);
  await expect(page.locator("[data-company-users-link]")).toBeVisible();
  const menu = await page
    .locator("nav a[href^='/app/']")
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")))]);

  await page.goto("/app/company-users");
  await expect(page.locator("[data-company-user]")).toHaveCount(1);
  const form = page.locator("[data-company-user-form]");
  await form.locator('input[name="name"]').fill(`Equipe ${tag}`);
  await form.locator('input[name="login"]').fill(userLogin);
  // Já vem uma senha sugerida; o teste usa a padrão para entrar depois.
  await expect(form.locator('input[name="password"]')).not.toHaveValue("");
  await form.locator('input[name="password"]').fill(PASSWORD);
  await form.locator("[data-company-user-submit]").click();
  await expect(page.locator("[data-company-user-created]")).toHaveText(
    userLogin,
  );
  await expect(page.locator("[data-company-user-password]")).toHaveText(
    PASSWORD,
  );
  await page.reload();
  await expect(page.locator("[data-company-user]")).toHaveCount(2);

  // O usuário criado: mesma empresa e mesmo menu, sem criar usuários.
  await login(page, userLogin);
  // O usuário nasce no idioma do master (chinês): o botão pelo quadro.
  await page.locator("[data-password-skip] button").click();
  await expect(page.locator('[data-password-change="first"]')).toHaveCount(0);
  await openAccountMenu(page);
  await expect(page.locator("[data-password-link]")).toBeVisible();
  await expect(page.locator("[data-company-users-link]")).toHaveCount(0);
  const ownMenu = await page
    .locator("nav a[href^='/app/']")
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
  expect(ownMenu.sort()).toEqual(menu.sort());
  const response = await page.goto("/app/company-users");
  expect(response?.status()).toBe(404);
});
