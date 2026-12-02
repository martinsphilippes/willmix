import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/*
 * Forma de pagamento do cliente (dono, 15/11/2026; docs/CUSTOMER_PAYMENT.md):
 * as duas formas de partida em Cadastros → Formas de pagamento (antes, botão
 * nas Configurações), a escolha no pedido com o
 * vendedor e as parcelas na seção "Pagamento do cliente".
 */
test("formas de pagamento: as de partida e a soma de 100% (a escolha no pedido está no caminho principal)", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  // Item de Cadastros no menu (dono, 02/12/2026; docs/SETTINGS.md): saiu do
  // cabeçalho das Configurações, no mesmo endereço.
  await page.goto("/app");
  const sidebar = page.locator("[data-sidebar]").filter({ visible: true });
  await sidebar
    .first()
    .locator('[data-nav-group="Cadastros"] button')
    .first()
    .click();
  const link = sidebar
    .first()
    .locator('[data-nav-link="/app/settings/payment-plans"]');
  await expect(link).toHaveText(/Formas de pagamento/);
  await link.click();
  await page.waitForURL(/\/app\/settings\/payment-plans/);
  await expect(link).toHaveAttribute("aria-current", "page");
  // Configurações (rodapé do menu) não acende aqui.
  await expect(
    sidebar
      .first()
      .locator('[data-sidebar-footer] [data-nav-link][aria-current="page"]'),
  ).toHaveCount(0);
  await expect(page.locator("[data-payment-plan]")).toHaveCount(2);
  await expect(page.locator("main")).toContainText(
    "10% no pedido; 90% no embarque",
  );
  await expect(page.locator("main")).toContainText(
    "20% no pedido; 0% no embarque; 80% na Presença de Carga",
  );

  // Forma que não soma 100%: recusada com o motivo.
  const form = page.locator('[data-payment-plan-form="new"]');
  await form.locator('input[name="name"]').fill("Teste 50%");
  await form.locator('input[name="percent.1"]').fill("50");
  await form.getByRole("button", { name: /salvar|save/i }).click();
  await expect(page.locator("main")).toContainText(
    "As parcelas precisam somar 100%.",
  );
});
