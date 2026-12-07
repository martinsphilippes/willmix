import { expect, test, type Page } from "@playwright/test";
import { login, openPartyTab } from "./helpers";

/*
 * Quadros da ficha do parceiro por tipo (dono, 07/12/2026;
 * docs/PARTNER_FAMILIES.md, "Quadros da ficha do parceiro"): a Trading tem
 * Produtos (com o total, a busca e o "Ver todos no catálogo") e Visitas, sem
 * Certificações; a Factory tem Visitas e Certificações, sem Produtos.
 */

const tag = Date.now().toString(36);

async function newPartner(page: Page, type: string, name: string) {
  await page.goto(`/app/parties/new?type=${type}`);
  await page.fill('input[name="name"]', name);
  await page.getByRole("button", { name: "Salvar" }).first().click();
  await page.waitForURL(/\/app\/parties\/[^/?]+$/);
  return new URL(page.url()).pathname;
}

test("quadros da ficha: Trading com Produtos, Factory com Certificações", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");

  const trading = await newPartner(page, "trading", `Trading quadros ${tag}`);
  const id = trading.split("/").pop()!;
  // Ficha em abas (dono, 06/12/2026): cada quadro na aba dele.
  const tab = (name: string) =>
    page.locator(`[data-tab-bar] [data-tab="${name}"]`);
  await expect(tab("certificacoes")).toHaveCount(0);
  await openPartyTab(page, "produtos");
  const products = page.locator("#party-products");
  await expect(products).toContainText("Produtos do fornecedor (0)");
  await expect(
    products.getByRole("link", { name: "Ver todos no catálogo" }),
  ).toHaveAttribute("href", `/app/products?supplier=${id}`);
  await openPartyTab(page, "visitas");
  await expect(
    page.locator('[data-tab-panel="visitas"]').getByText("Visitas", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("Certificações do fornecedor")).toHaveCount(0);

  await newPartner(page, "factory", `Factory quadros ${tag}`);
  await expect(page.locator("#party-products")).toHaveCount(0);
  await expect(tab("produtos")).toHaveCount(0);
  await openPartyTab(page, "visitas");
  await expect(
    page.locator('[data-tab-panel="visitas"]').getByText("Visitas", {
      exact: true,
    }),
  ).toBeVisible();
  await openPartyTab(page, "certificacoes");
  await expect(page.getByText("Certificações do fornecedor")).toBeVisible();
});
