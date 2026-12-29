import { expect, test, type Page } from "./fixtures";
import { login } from "./helpers";

/*
 * Carga de teste (dono, 23/12/2026; docs/CARGA_TESTE.md): o administrador
 * liga a carga, a Visão da Agência começa um trabalho [TESTE] (grava, ao
 * contrário do item de verdade), o fornecedor de verdade não vê nada e
 * desligar apaga tudo.
 */
async function openSeed(page: Page) {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/settings/test-seed");
}

async function setSeed(page: Page, on: boolean, external = false) {
  await openSeed(page);
  await page.locator("[data-test-seed-enabled]").setChecked(on);
  await page.locator("[data-test-seed-external]").setChecked(external);
  await page.locator("[data-test-seed-save]").click();
  await expect(page.locator("[data-test-seed-done]")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.locator("[data-test-seed-state]")).toHaveAttribute(
    "data-test-seed-state",
    on ? "on" : "off",
  );
}

test("carga de teste: liga, a Visão age no item de teste, desliga", async ({
  page,
}) => {
  try {
    // A chave dos usuários externos fica desligada: a Visão não depende dela.
    await setSeed(page, true);

    // A Agência começa um trabalho do bolsão.
    await page
      .locator("[data-profile-view-switcher] select")
      .selectOption("role:agency");
    await expect(page.locator("[data-profile-view-banner]")).toContainText(
      "[TESTE]",
    );
    await page.goto("/app/flow/order/art");
    const start = page
      .getByRole("button", { name: "Iniciar trabalho" })
      .first();
    await expect(start).toBeVisible();
    const before = await page
      .getByRole("button", { name: "Iniciar trabalho" })
      .count();
    await start.click();
    await expect
      .poll(async () => {
        await page.goto("/app/flow/order/art");
        return page.getByRole("button", { name: "Iniciar trabalho" }).count();
      })
      .toBeLessThan(before);

    // O parceiro de verdade não vê teste com a chave desligada.
    await login(page, "supplier.a@china.com");
    await page.goto("/app/tasks");
    await expect(page.locator("main")).not.toContainText("[TESTE]");
  } finally {
    await setSeed(page, false);
  }
  await page.goto("/app/tasks");
  await expect(page.locator("main")).not.toContainText("[TESTE]");
});
