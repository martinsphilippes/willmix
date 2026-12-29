import { expect, test, type Page } from "./fixtures";
import {
  chooseCustomerLogin,
  fillCustomerContacts,
  fillOrderTerms,
  login,
  png,
  sendRequest,
} from "./helpers";

/*
 * Produto novo por foto na TS (dono, 22/12/2026; docs/WANTED_PRODUCTS.md): as
 * duas formas de adicionar o produto, o rascunho que mantém a foto e o nome,
 * o envio em peças e o book que abre com a Wellmix.
 */
const NAME = `Garrafa desejada ${Date.now().toString(36)}`;

async function chooseCustomer(page: Page, text: string, id: string) {
  const picker = page.locator(
    '[data-request-customer] [data-party-picker="customer"]',
  );
  await picker.locator("[data-party-picker-input]").fill(text);
  await picker.locator(`[data-party-picker-option="${id}"]`).click();
}

test("TS: produto novo por foto entra em peças e abre o book com a Wellmix", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  // A Venda segue só com o catálogo.
  await page.goto("/app/new-request/sale");
  await expect(page.locator('[data-request-item="0"]')).toBeVisible();
  await expect(page.locator("[data-product-mode]")).toHaveCount(0);

  await page.goto("/app/new-request/ts");
  await chooseCustomer(page, "loja", "cliente-joao");
  await fillOrderTerms(page);
  await chooseCustomerLogin(page, "joao@lojista.com");
  await fillCustomerContacts(page);

  const row = page.locator('[data-request-item="0"]');
  await row.locator('[data-product-mode="photo"]').click();
  await expect(row.locator('[data-product-picker="catalog"]')).toHaveCount(0);
  await row
    .locator('input[type="file"][name="p0.wantedPhotoFile"]')
    .setInputFiles(png);
  await expect(row.locator("[data-wanted-photo]")).toBeVisible();
  // Sem IA de verdade no teste: a tela diz, em vez de inventar parecidos.
  await expect(row.locator('[data-wanted-ai="off"]')).toBeVisible();
  await row.locator('input[name="p0.productName"]').fill(NAME);
  const qty = row.locator('input[name="p0.schedule.qty.1"]');
  if (await qty.count()) await qty.fill("1500");
  else await row.locator("[data-selection-quantity]").fill("1500");
  await expect(row.locator('input[name="p0.quantity"]')).toHaveValue("1500");

  // O rascunho volta na mesma forma, com a foto e o nome.
  await page.locator("[data-request-draft-save]").click();
  await page.waitForURL(/[?&]draftSaved=1/);
  await expect(row.locator('[data-product-mode="photo"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(row.locator("[data-wanted-photo]")).toBeVisible();
  await expect(row.locator('input[name="p0.productName"]')).toHaveValue(NAME);
  await expect(row.locator('input[name="p0.quantity"]')).toHaveValue("1500");

  await sendRequest(page);
  await page.waitForURL(/\/app\/requests\/batch\/[^/?]+\?created=1/);
  await expect(page.locator("[data-batch-item]").first()).toContainText(NAME);

  const number = /nº (\d+)/.exec(
    (await page.locator("h1").textContent()) ?? "",
  )![1];

  // Pendência da Wellmix → o book desta TS (outros testes também abrem
  // books), com o que falta para enviar.
  await page.goto("/app/tasks");
  const task = page
    .locator("[data-task-row]", { hasText: `TS nº ${number} ·` })
    .locator('a[href*="#book-gp"]')
    .first();
  // Com as pendências dos outros testes, ela fica noutra página: pela busca
  // (a lista curta não tem a caixa).
  await expect(async () => {
    if (!(await task.isVisible()))
      await page
        .locator("[data-table-search]")
        .first()
        .fill(`TS nº ${number}`, { timeout: 1_000 });
    await expect(task).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await page.goto((await task.getAttribute("href"))!);
  const panel = page.locator("[data-gp-panel]");
  await expect(panel.locator('[data-gp-stage="wellmix"]')).toBeVisible();
  await expect(panel.locator("[data-demand-book]")).toContainText(
    "Loja do João",
  );
  await expect(panel.locator("[data-demand-gaps]")).toHaveAttribute(
    "data-demand-gaps",
    /family/,
  );
  await expect(panel.locator("[data-demand-send]")).toBeDisabled();
  await expect(page.locator("body")).toContainText(NAME);
});

test("cliente: a mesma busca por foto no pedido dele, no lugar da antiga", async ({
  page,
}) => {
  await login(page, "joao@lojista.com");
  await page.goto("/app/requests/new");
  await expect(page.locator("[data-customer-contacts]")).toHaveCount(0);
  await expect(page.locator("[data-order-terms]")).toHaveCount(0);
  // A busca antiga por foto ou link saiu.
  await expect(page.locator("input[name=url]")).toHaveCount(0);
  const row = page.locator('[data-request-item="0"]');
  // "Ainda não está no catálogo" saiu da tela do cliente: o caminho é a foto.
  await expect(row.locator('input[name="p0.sourcingDemand"]')).toHaveCount(0);
  await row.locator('[data-product-mode="photo"]').click();
  await row
    .locator('input[type="file"][name="p0.wantedPhotoFile"]')
    .setInputFiles(png);
  await expect(row.locator("[data-wanted-photo]")).toBeVisible();
  await expect(row.locator('[data-wanted-ai="off"]')).toBeVisible();
  const name = `${NAME} do cliente`;
  await row.locator('input[name="p0.productName"]').fill(name);
  const qty = row.locator('input[name="p0.schedule.qty.1"]');
  if (await qty.count()) await qty.fill("700");
  else await row.locator("[data-selection-quantity]").fill("700");
  await sendRequest(page);
  await page.waitForURL(/\/app\/requests\/[^?]+\?created=1/);
  await expect(page.locator("body")).toContainText(name);
});
