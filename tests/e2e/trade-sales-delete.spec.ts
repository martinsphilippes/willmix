import { expect, test, type Page } from "./fixtures";
import {
  chooseCustomerLogin,
  createdRequestId,
  fillCustomerContacts,
  fillOrderTerms,
  login,
  sendRequest,
} from "./helpers";

/*
 * Excluir no Trade Sales (dono, 22/12/2026; docs/ORDER_LEVEL_LISTS.md): o
 * rascunho e a venda que espera o cliente confirmar saem pela lixeira da
 * linha em /app/requests.
 */
async function fill(page: Page) {
  await page.goto("/app/requests/new");
  const picker = page.locator(
    '[data-request-customer] [data-party-picker="customer"]',
  );
  await picker.locator("[data-party-picker-input]").fill("loja");
  await picker.locator('[data-party-picker-option="cliente-joao"]').click();
  await fillOrderTerms(page);
  const line = page.locator('[data-request-item="0"]');
  const catalog = line.locator('[data-product-picker="catalog"]');
  await catalog.locator("[data-product-picker-input]").fill("boneca");
  await catalog.locator('[data-product-picker-option="prod-boneca"]').click();
  await expect(line.locator('[role="status"]').first()).toBeVisible();
  return line;
}

test("Trade Sales: exclui o rascunho e a venda não concluída pela lista", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  page.on("dialog", (d) => d.accept());

  await fill(page);
  await page.locator("[data-request-draft-save]").click();
  await page.waitForURL(/draft=[^&]+&draftSaved=1/);
  const draftId = new URL(page.url()).searchParams.get("draft")!;
  await page.goto("/app/requests");
  const draft = page.locator(`[data-request-list-draft="${draftId}"]`);
  await draft.getByRole("button", { name: "Excluir rascunho" }).click();
  await page.waitForURL(/\/app\/requests\?draftDeleted=1/);
  await expect(page.locator("[data-draft-deleted]")).toBeVisible();
  await expect(draft).toHaveCount(0);

  const line = await fill(page);
  await chooseCustomerLogin(page, "joao@lojista.com");
  await fillCustomerContacts(page);
  await line
    .locator("[data-rounds-generator] [data-generate-total]")
    .fill("565");
  await sendRequest(page);
  const id = await createdRequestId(page);
  await page.goto("/app/requests");
  const sale = page.locator(`[data-request-row="${id}"]`);
  await sale.getByRole("button", { name: /^Excluir/ }).click();
  await page.waitForURL(/\/app\/requests\?deleted=1/);
  await expect(sale).toHaveCount(0);
  await page.goto("/app/requests?view=deleted");
  await expect(sale).toBeVisible();
});
