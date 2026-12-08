import { expect, test } from "./fixtures";
import {
  bookingSheet,
  chooseItem,
  importAndClose,
  testFamily,
  login,
  setManualFx,
} from "./helpers";

/*
 * PW-235 (dono, 08/12/2026), na Seleção de itens: a calculadora na linha da
 * cor completa o container com aquela cor, e a Composição por cor mostra o
 * m³ e a ocupação do container de cada cor em cada data.
 */

const TAG = `CFL${Date.now().toString(36).toUpperCase()}`;

test("Calculadora da cor enche o container e a composição mostra m³ e ocupação", async ({
  page,
}) => {
  const code = `${TAG}-A`;
  await login(page, "admin@wellmix.com");
  await setManualFx(page);
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", code, `Copo ${TAG}`, "AZUL / ROSA"),
    "Shenzhen Supplier A",
    { family: testFamily() },
  );

  await page.goto(`/app/booking/selection?q=${encodeURIComponent(TAG)}`);
  await page.locator(`[data-selection-invite]`).first().click();
  await page.waitForURL(/tab=selection&ids=/);
  await chooseItem(page, code);

  // 10 caixas: 5 de cada cor, longe de um container cheio.
  await page.locator("[data-generate-total]").fill("10");
  const card = page.locator("[data-selection-variations]");
  const azul = card.locator('[data-packing-cell="AZUL|1"]');
  const rosa = card.locator('[data-packing-cell="ROSA|1"]');
  await expect(azul.locator("[data-selection-color-cartons]")).toHaveValue("5");
  await expect(rosa.locator("[data-selection-color-cartons]")).toHaveValue("5");

  // A composição mostra o m³ e a ocupação de cada cor (caixa de 0,12 m³).
  const preview = page.locator('[data-color-preview="ok"]');
  await expect(
    preview.locator('[data-color-line="AZUL"] [data-color-cbm]').first(),
  ).toHaveText("0,6");
  await expect(
    preview.locator('[data-color-line="AZUL"] [data-color-occupancy]').first(),
  ).toHaveText(/%$/);

  // A calculadora do AZUL: o resto do container vai para ele; o ROSA não muda.
  await azul.locator("[data-selection-color-fill]").click();
  await expect(rosa.locator("[data-selection-color-cartons]")).toHaveValue("5");
  await expect(azul.locator("[data-selection-color-cartons]")).not.toHaveValue(
    "5",
  );
  await expect(
    preview.locator(
      "tbody[data-color-round] tr.font-semibold [data-color-occupancy]",
    ),
  ).toHaveText("100%");
  await page.screenshot({
    path: "test-results/selection-color-fill.png",
    fullPage: true,
  });

  // Salva (o botão "Salvar", antes "Gravar escolha"): não deixa a seleção
  // em andamento travando os outros testes do mesmo login.
  await expect(page.locator("[data-selection-submit]")).toHaveText("Salvar");
  await page.click("[data-selection-submit]");
  await page.waitForURL(/[?&]created=1/);
});
