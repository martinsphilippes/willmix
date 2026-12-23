import { expect, test, type Page } from "./fixtures";
import {
  bookingSheet,
  importAndClose,
  login,
  selectAndOpenSupplierRequest,
  setManualFx,
} from "./helpers";

/*
 * Balões do menu (dono, 07/12/2026; docs/FLOW_MENU.md, "Balões do menu: o
 * que espera cada login"): todo item do menu que leva a uma tela onde o
 * login tem algo a fazer mostra quantos itens esperam por ele. Aqui, a
 * Consulta dos dois lados: a Wellmix manda a consulta e o Supplier vê o
 * balão em Consultas; ele responde e a Wellmix vê o balão em Consulta.
 */

const TAG = `MB${Date.now().toString(36).toUpperCase()}`;
const SUPPLIER = "supplier.a@china.com";

/** O número do balão do item do menu (0 sem balão). */
async function badgeOf(page: Page, href: string): Promise<number> {
  const badge = page
    .locator(`[data-nav-link="${href}"] [data-nav-badge]`)
    .filter({ visible: true })
    .first();
  if (!(await badge.count())) return 0;
  return Number(await badge.getAttribute("data-nav-badge"));
}

test("balões do menu: Consultas do Supplier e Consulta da Wellmix", async ({
  page,
  browser,
}) => {
  test.setTimeout(300_000);
  await login(page, "admin@wellmix.com");
  await setManualFx(page);
  for (const [supplier, code, name] of [
    ["Shenzhen Supplier A", `${TAG}-A`, `Jar ${TAG} 500ml`],
    ["Guangzhou Supplier B", `${TAG}-B`, `Jar ${TAG} lid`],
  ])
    await importAndClose(page, bookingSheet(supplier, code, name), supplier);

  // Antes da consulta: quanto o Supplier já tinha em Consultas.
  await login(page, SUPPLIER);
  await page.goto("/app/supplier-requests");
  const supplierBefore = await badgeOf(page, "/app/supplier-requests");

  // O Supplier fica com o portal aberto em outra janela (dono, 23/12/2026).
  const open = await browser.newContext();
  const side = await open.newPage();
  await login(side, SUPPLIER);
  await side.goto("/app/supplier-requests");

  // 1. A Wellmix abre a consulta com o Supplier A.
  await login(page, "admin@wellmix.com");
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    TAG,
    `${TAG}-A`,
    `${TAG}-B`,
    "Tampa vermelha",
    { cartons: 10 },
  );
  await page.goto("/app/supplier-requests");
  const wellmixBefore = await badgeOf(page, "/app/supplier-requests");

  // O balão chega à janela aberta só de navegar pelo menu, sem recarregar.
  await side.evaluate(() => {
    (window as unknown as { kept: boolean }).kept = true;
  });
  await side.locator('[data-nav-link="/app/booking"]:visible').first().click();
  await side.waitForURL(/\/app\/booking/);
  await expect
    .poll(() => badgeOf(side, "/app/supplier-requests"), { timeout: 20_000 })
    .toBe(supplierBefore + 1);
  expect(
    await side.evaluate(() => (window as unknown as { kept?: boolean }).kept),
  ).toBe(true);
  await open.close();

  // 2. O Supplier vê o balão em Consultas (a consulta espera a resposta).
  await login(page, SUPPLIER);
  await page.goto("/app/supplier-requests");
  const supplierBadge = page
    .locator('[data-nav-link="/app/supplier-requests"] [data-nav-badge]')
    .filter({ visible: true })
    .first();
  await expect(supplierBadge).toBeVisible();
  expect(await badgeOf(page, "/app/supplier-requests")).toBe(
    supplierBefore + 1,
  );
  // Ele responde: a vez passa à Wellmix e o balão dele diminui.
  await page.goto(requestUrl);
  await page.locator("[data-supplier-table-answer-open]").click();
  await page.fill("[data-supplier-table-answer-price-input]", "1,40");
  await page.fill("[data-supplier-table-answer-moq]", "2000");
  await page.selectOption("[data-supplier-table-answer-incoterm]", "FOB");
  await page.click("[data-supplier-table-answer=yes]");
  await page.waitForURL(/[?&]answered=1/);
  await page.goto("/app/supplier-requests");
  expect(await badgeOf(page, "/app/supplier-requests")).toBe(supplierBefore);

  // 3. A Wellmix vê o balão em Consulta: decidir a resposta do fornecedor.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/supplier-requests");
  await expect(
    page
      .locator('[data-nav-link="/app/supplier-requests"] [data-nav-badge]')
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  expect(await badgeOf(page, "/app/supplier-requests")).toBe(wellmixBefore + 1);
});
