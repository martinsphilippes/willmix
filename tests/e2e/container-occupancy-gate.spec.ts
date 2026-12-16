import { expect, test, type Page } from "./fixtures";
import {
  chooseCustomerLogin,
  createdRequestId,
  fillCustomerContacts,
  fillOrderTerms,
  login,
} from "./helpers";

/*
 * Ocupação mínima dos containers (dono, 07/12/2026): nas telas TS e Venda
 * (encomenda e reposição), a solicitação só é criada com cada container da
 * Composição de containers em pelo menos 98%. Abaixo disso, o modal diz quais
 * containers faltam e não envia; de 98% a 100%, diz onde ainda cabem itens e
 * deixa "Enviar assim mesmo". O rascunho grava como está.
 *
 * Boneca: 48 peças por caixa, caixa de 52 × 34 × 68 cm (0,120224 m³); o
 * container padrão é o 40HC (68 m³): 100 caixas = 17,6%; 565 caixas = 99,8%.
 */

async function chooseCustomer(page: Page) {
  const picker = page.locator(
    '[data-request-customer] [data-party-picker="customer"]',
  );
  await picker.locator("[data-party-picker-input]").fill("loja");
  await picker.locator('[data-party-picker-option="cliente-joao"]').click();
}

async function dollCartons(page: Page, cartons: string) {
  const row = page.locator('[data-request-item="0"]');
  const product = row.locator('[data-product-picker="catalog"]');
  if (!(await row.locator('[role="status"]').count())) {
    await product.locator("[data-product-picker-input]").fill("boneca");
    await product.locator('[data-product-picker-option="prod-boneca"]').click();
    await expect(row.locator('[role="status"]').first()).toBeVisible();
  }
  await row
    .locator("[data-rounds-generator] [data-generate-total]")
    .fill(cartons);
}

test("TS: abaixo de 98% não envia; de 98% a 100% avisa e envia assim mesmo", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/new-request/ts");
  await chooseCustomer(page);
  await chooseCustomerLogin(page, "joao@lojista.com");
  await fillOrderTerms(page, { format: "wd", caller: "customer" });
  await dollCartons(page, "100");
  await fillCustomerContacts(page, "loja-joao");
  await expect(page.locator('[data-composition-cell="1-1"]')).toContainText(
    "18%",
  );

  // 17,6%: o modal diz o container e o que cabe; não há "Enviar assim mesmo".
  const send = page.getByRole("button", { name: /^(Enviar|Send)$/ });
  await send.click();
  const dialog = page.locator("[data-occupancy-gate-dialog]");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-occupancy-gate-dialog", "blocked");
  await expect(dialog).toContainText("Ocupação dos containers insuficiente");
  const line = dialog.locator('[data-occupancy-container="1-1"]');
  await expect(line).toContainText("Programação 1 · Container 1: 18%");
  await expect(line).toContainText("Cabem mais: 465 cx de");
  await expect(dialog.locator("[data-occupancy-send-anyway]")).toHaveCount(0);
  await dialog.locator("[data-occupancy-back]").click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/app\/new-request\/ts$/);

  // 560 caixas: ~98,9%, arredonda para 99% (dono, 16/12/2026). Avisa onde
  // cabe mais e envia assim mesmo.
  await dollCartons(page, "560");
  await expect(page.locator('[data-composition-cell="1-1"]')).toContainText(
    "99%",
  );
  await send.click();
  await expect(dialog).toHaveAttribute("data-occupancy-gate-dialog", "partial");
  await expect(dialog).toContainText("Containers abaixo de 100%");
  await expect(
    dialog.locator('[data-occupancy-container="1-1"]'),
  ).toContainText("99%");
  await dialog.locator("[data-occupancy-send-anyway]").click();
  await createdRequestId(page, { open: false });
});
