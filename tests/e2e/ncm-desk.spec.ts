import { expect, test } from "@playwright/test";
import { bookingSheet, fillBookMeta, login } from "./helpers";

/*
 * Mesa do NCM do despachante (dono, 04/12/2026; docs/BOOKING.md, "Mesa do
 * NCM"): os itens de book numa tabela paginada, com a busca que filtra ao
 * digitar em todas as colunas, os filtros e o NCM a aplicar preso no alto.
 */
const TAG = `N${Date.now().toString(36).toUpperCase()}`;
const CODE = `${TAG}-Q1`;

test("o despachante busca, marca e aplica o NCM pelo alto da tabela", async ({
  page,
}) => {
  // A Wellmix importa um book com um item sem produto parecido: ele vai
  // para o despachante.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/booking/import");
  await page
    .locator("[data-booking-import-form] input[type=file]")
    .setInputFiles(
      bookingSheet("Shenzhen Supplier A", CODE, `Zorbex quantum widget ${TAG}`),
    );
  await fillBookMeta(page, undefined, "Shenzhen Supplier A");
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);

  await login(page, "despachante@comex.com");
  await page.goto("/app/ncm-items");
  await expect(page.locator("[data-ncm-how]")).toBeVisible();
  const bar = page.locator("[data-ncm-apply-bar]");
  await expect(bar).toBeVisible();
  // A busca filtra ao digitar, em todas as colunas (aqui, o código).
  await page.locator("[data-ncm-search]").fill(CODE.toLowerCase());
  const rows = page.locator("[data-ncm-row]");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`Zorbex quantum widget ${TAG}`);
  // Sem fornecedor na tabela do despachante.
  await expect(page.locator("[data-ncm-table]")).not.toContainText(
    "Shenzhen Supplier A",
  );
  // Sem marcar, o aplicar avisa.
  await page.locator("[data-ncm-input]").fill("7013.37.00");
  await page.locator("[data-ncm-apply]").click();
  await expect(page.locator('[data-ncm-message="error"]')).toBeVisible();
  // Marca pela linha e aplica pelo alto.
  await rows.first().locator("td").nth(3).click();
  await expect(page.locator("[data-ncm-picked]")).toHaveAttribute(
    "data-ncm-picked",
    "1",
  );
  await page.locator("[data-ncm-apply]").click();
  await expect(page.locator('[data-ncm-message="ok"]')).toBeVisible();
  // Sai de "Sem NCM" e aparece em "Com NCM", com o NCM e quem deu.
  await expect(rows).toHaveCount(0);
  await page.locator('[data-ncm-filter="status"]').selectOption("done");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("7013.37.00");
  await expect(rows.first()).toContainText("Despachante");
});
