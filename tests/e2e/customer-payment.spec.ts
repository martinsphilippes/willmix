import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Forma de pagamento do cliente (dono, 15/11/2026; docs/CUSTOMER_PAYMENT.md).
 * Desde 03/12/2026 (seção 9), uma fonte só: as condições de pagamento do
 * Sankhya em Cadastros → Condições de pagamento, com a parte do portal
 * (parcelas, alçada, juros e "Venda TS") aberta por condição. A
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

  // O lápis da linha: os campos numa caixa, sem sair da lista (dono,
  // 22/12/2026). O erro fica na caixa; gravado, ela fecha e a linha muda.
  const row = page.locator("[data-payment-condition]").first();
  await row.locator("[data-payment-condition-edit]").click();
  const box = page.locator("dialog[open]");
  await expect(box).toContainText("Venda TS");
  const percent = box.locator('input[name="percent.1"]');
  const original = await percent.inputValue();
  await percent.fill("50");
  await box.locator('input[name="notes"]').fill("Observação rápida");
  await box.getByRole("button", { name: "Salvar" }).click();
  await expect(box).toContainText("As parcelas precisam somar 100%.");
  await expect(percent).toHaveValue("50");
  await percent.fill(original);
  await box.getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(row).toContainText("Observação rápida");
  await expect(page).toHaveURL(/\/app\/payment-conditions$/);

  // Os toggles da célula gravam no clique (dono, 22/12/2026).
  for (const column of ["active", "customerUse"]) {
    const toggle = row.locator(`[data-condition-toggle="${column}"]`);
    for (const state of ["false", "true"]) {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-checked", state);
      await expect(toggle).toBeEnabled();
      await page.reload();
      await expect(toggle).toHaveAttribute("aria-checked", state);
    }
  }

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
