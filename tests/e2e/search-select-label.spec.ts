import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/*
 * Lista com busca dentro do rótulo do campo (Field): o clique na opção não
 * pode voltar ao campo e reabrir a lista vazia (País de origem da TS,
 * 06/12/2026: parecia que nada tinha sido escolhido).
 */
test("Lista com busca no Field: o clique escolhe e a lista fecha", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  // A primeira tela com uma lista com busca dentro do rótulo do Field.
  const field = page.locator("label [data-search-select]").first();
  for (const path of [
    "/app/new-request/ts",
    "/app/booking/import",
    "/app/team",
    "/app/commissions",
    "/app/freight/tariff",
    "/app/containers",
  ]) {
    await page.goto(path);
    await page.waitForTimeout(3000);
    if (await field.count()) break;
  }
  await expect(field).toBeVisible();
  const input = field.locator("[data-search-select-input]");
  await input.click();
  const list = page.locator("[data-search-select-list]");
  const option = list
    .locator('[data-search-select-option]:not([aria-disabled="true"])')
    .filter({ hasNot: page.locator('[data-search-select-option=""]') })
    .first();
  const label = (await option.locator("span").first().textContent()) ?? "";
  await option.click();
  await expect(list).toHaveCount(0);
  await expect(input).not.toBeFocused();
  await expect(input).toHaveValue(label);
});
