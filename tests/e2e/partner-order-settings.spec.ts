import { expect, test, type Page } from "@playwright/test";
import { login, openPartyTab, savePartyRecord } from "./helpers";

/*
 * Condição de pagamento, início da produção e fatura no cadastro de quem pode
 * ser o fornecedor do pedido (docs/PARTNER_FAMILIES.md, decisão 1): Trading,
 * Supplier e Factory vencem a cotação de compra, viram o fornecedor do pedido
 * e, sem a condição de pagamento, o pedido ficava parado esperando o sinal ou
 * a conta corrente. O administrador grava os três quadros na ficha dele.
 */

const tag = Date.now().toString(36);

/** Cadastra um parceiro do tipo e devolve o endereço da ficha dele. */
async function newPartner(page: Page, type: string, name: string) {
  await page.goto(`/app/parties/new?type=${type}`);
  // O link antigo do Supplier abre no Supplier/Trading (um tipo só, 26/11/2026).
  await expect(page.locator("[data-party-type]")).toHaveValue(
    type === "supplier_partner" ? "trading" : type,
  );
  await page.fill('input[name="name"]', name);
  await page.getByRole("button", { name: "Salvar" }).first().click();
  await page.waitForURL(/\/app\/parties\/[^/?]+$/);
  return new URL(page.url()).pathname;
}

for (const [type, label] of [
  ["trading", "Supplier/Trading"],
  // Link antigo do Supplier: vira Supplier/Trading.
  ["supplier_partner", "Supplier antigo"],
  ["factory", "Factory"],
] as const) {
  test(`${label}: grava a condição de pagamento, o início da produção e a fatura`, async ({
    page,
  }) => {
    await login(page, "admin@wellmix.com");
    const path = await newPartner(page, type, `${label} Pedido ${tag}`);

    // Ficha em abas com um Salvar só (dono, 06/12/2026): os três quadros
    // ficam na aba Prazos e pagamento e o Salvar da barra grava todos.
    await openPartyTab(page, "pagamento");
    const start = page.locator("[data-production-start-form]");
    await start.locator('input[name="productionStartDays"]').fill("7");
    const invoice = page.locator("[data-invoice-days-form]");
    await invoice.locator('input[name="invoiceDays"]').fill("25");
    // Condição de pagamento: vazia antes, gravada depois.
    const terms = page.locator("[data-payment-terms]");
    await expect(terms).toBeVisible();
    await terms.locator('[data-terms-preset="0"]').click();
    await savePartyRecord(page);
    await expect(page.locator("[data-party-saved]")).toBeVisible();
    await openPartyTab(page, "pagamento");
    await expect(
      page
        .locator("[data-production-start-form]")
        .locator('input[name="productionStartDays"]'),
    ).toHaveValue("7");
    await expect(
      page
        .locator("[data-invoice-days-form]")
        .locator('input[name="invoiceDays"]'),
    ).toHaveValue("25");
    await expect(page.locator("[data-terms-sum]")).toHaveAttribute(
      "data-terms-sum",
      "100",
    );

    // Recarregada, a ficha mantém os três.
    await page.goto(path);
    await openPartyTab(page, "pagamento");
    await expect(
      page
        .locator("[data-production-start-form]")
        .locator('input[name="productionStartDays"]'),
    ).toHaveValue("7");
    await expect(
      page
        .locator("[data-invoice-days-form]")
        .locator('input[name="invoiceDays"]'),
    ).toHaveValue("25");
    await expect(page.locator('[data-term-row="1"]')).toBeVisible();
  });
}
