import { expect, test, type Page } from "@playwright/test";
import {
  bookingSheet,
  chooseItem,
  importAndClose,
  testFamily,
  login,
} from "./helpers";

/*
 * Consulta conjunta por Supplier e família (dono, 07/12/2026;
 * docs/SUPPLIER_REQUESTS.md, seção de mesmo nome): a consulta (e depois o
 * pedido) é do Supplier e da família do book. O segundo item do mesmo
 * Supplier e família, escolhido noutro book, mostra na Seleção os produtos
 * da consulta aberta e a Composição de containers, e ao gravar entra nela
 * (mesmo número).
 */
const TAG = `JC${Date.now().toString(36).toUpperCase()}`;

/** Agrupa os dois itens da busca e marca o escolhido (aba Seleção). */
async function openGroup(page: Page, tag: string, chosen: string) {
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(tag)}`);
  await expect(page.locator("[data-selection-item]")).toHaveCount(2);
  await page.locator("input[data-basket-all]").check();
  await page.click("[data-selection-group]");
  await page.waitForURL(/tab=selection&ids=/);
  await chooseItem(page, chosen);
  await page.fill("[data-selection-needs]", "Caixa com a marca");
}

async function save(page: Page) {
  await page.click("[data-selection-submit]");
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\?.*created=1/);
  const title = (await page.locator("h1").first().textContent()) ?? "";
  return title.match(/nº (\d+)/)?.[1] ?? "";
}

test("Seleção: o item do mesmo Supplier e família entra na consulta aberta, com a composição", async ({
  page,
}) => {
  test.slow();
  await login(page, "admin@wellmix.com");
  // Dois books por rodada (a 3ª só para o item do Supplier B) (o escolhido do Supplier A e um parecido do B),
  // todos com a mesma família da capa.
  for (const [round, supplier] of [
    ["1", "Shenzhen Supplier A"],
    ["1", "Guangzhou Supplier B"],
    ["2", "Shenzhen Supplier A"],
    ["2", "Guangzhou Supplier B"],
    ["3", "Shenzhen Supplier A"],
    ["3", "Guangzhou Supplier B"],
  ] as const)
    await importAndClose(
      page,
      bookingSheet(
        supplier,
        `${TAG}${round}-${supplier.split(" ")[0]}`,
        `Bottle ${TAG}${round} ${supplier.split(" ")[0]}`,
      ),
      supplier,
      { family: testFamily() },
    );

  // 1ª escolha: abre (ou integra) a consulta do Supplier A.
  await openGroup(page, `${TAG}1`, `${TAG}1-Shenzhen`);
  const first = await save(page);
  expect(first).not.toBe("");

  // 2ª escolha, noutro book: a consulta aberta aparece com o 1º item.
  await openGroup(page, `${TAG}2`, `${TAG}2-Shenzhen`);
  const panel = page.locator("[data-joint-consulta]");
  await expect(panel).toHaveAttribute("data-joint-consulta", first);
  await expect(panel).toContainText(`Consulta conjunta nº ${first}`);
  await expect(panel).toContainText(`Bottle ${TAG}1 Shenzhen`);
  // A composição soma o item em escolha com os da consulta.
  const gen = page.locator("[data-rounds-generator]");
  await gen.locator("[data-generate-total]").fill("100");
  const rounds = gen.locator("[data-generate-rounds]");
  if ((await rounds.getAttribute("readonly")) === null) await rounds.fill("1");
  await gen.locator("[data-generate-submit]").click();
  const composition = panel.locator("[data-container-composition]");
  await expect(composition).toHaveAttribute(
    "data-container-composition",
    "ready",
  );
  await composition.locator('[data-composition-toggle="1"]').click();
  await expect(panel.locator('[data-composition-goto="chosen"]')).toHaveText(
    `Bottle ${TAG}2 Shenzhen`,
  );
  await expect(
    panel.locator("[data-composition-product]", {
      hasText: `Bottle ${TAG}1 Shenzhen`,
    }),
  ).toHaveCount(1);

  // Gravada: entra na mesma consulta (mesmo número).
  expect(await save(page)).toBe(first);

  // O item do Supplier B (outro Supplier) não vê essa consulta.
  await openGroup(page, `${TAG}3`, `${TAG}3-Guangzhou`);
  await expect(page.locator("[data-joint-consulta]")).not.toHaveAttribute(
    "data-joint-consulta",
    first,
  );
  // Sem gravar: o rascunho da seleção sai, e as próximas seleções ficam livres.
  await page.click("[data-selection-draft-cancel-this]");
  await expect(page.locator("[data-selection-draft-cancel-this]")).toHaveCount(
    0,
  );
});
