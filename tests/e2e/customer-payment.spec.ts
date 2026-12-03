import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/*
 * Forma de pagamento do cliente (dono, 15/11/2026; docs/CUSTOMER_PAYMENT.md).
 * Desde 03/12/2026 (seção 9), uma fonte só: as condições de pagamento do
 * Sankhya em Cadastros → Condições de pagamento, com a parte do portal
 * (parcelas, alçada, juros e "Usada para cliente") aberta por condição. A
 * escolha no pedido está no caminho principal.
 */
test("condições de pagamento: item de Cadastros, as usadas para cliente e a soma de 100%", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  const sidebar = page.locator("[data-sidebar]").filter({ visible: true });
  await sidebar
    .first()
    .locator('[data-nav-group="Cadastros"] button')
    .first()
    .click();
  const link = sidebar
    .first()
    .locator('[data-nav-link="/app/payment-conditions"]');
  await expect(link).toHaveText(/Condições de pagamento/);
  await link.click();
  await page.waitForURL(/\/app\/payment-conditions$/);
  await expect(link).toHaveAttribute("aria-current", "page");
  // Configurações (rodapé do menu) não acende aqui.
  await expect(
    sidebar
      .first()
      .locator('[data-sidebar-footer] [data-nav-link][aria-current="page"]'),
  ).toHaveCount(0);
  // As duas da demonstração, marcadas para o cliente; sem "Nova".
  await expect(page.locator("[data-payment-condition]")).toHaveCount(2);
  await expect(page.locator("main")).toContainText(
    "10% no pedido; 90% no embarque",
  );
  await expect(page.locator("[data-customer-conditions]")).toContainText("2");
  await expect(page.locator("[data-payment-condition-form]")).toHaveCount(0);

  // O endereço antigo leva para cá, e a aba antiga do Sankhya também.
  await page.goto("/app/settings/payment-plans");
  await page.waitForURL(/\/app\/payment-conditions$/);
  await page.goto("/app/settings/sankhya?tab=payment");
  await page.waitForURL(/\/app\/payment-conditions$/);

  // Parcelas que não somam 100%: recusadas com o motivo.
  await page
    .locator("[data-payment-condition] [data-open-link]")
    .first()
    .click();
  await page.waitForURL(/\/app\/payment-conditions\/[^/]+$/);
  const form = page.locator("[data-payment-condition-form]");
  await form.locator('input[name="percent.1"]').fill("50");
  await form.locator('input[name="percent.2"]').fill("");
  await form.locator('input[name="percent.3"]').fill("");
  await form.getByRole("button", { name: /salvar|save/i }).click();
  await expect(page.locator("main")).toContainText(
    "As parcelas precisam somar 100%.",
  );
});
