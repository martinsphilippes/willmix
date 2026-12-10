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
 * PW-235 (dono, 08/12/2026), na Seleção de itens: a Composição por cor mostra
 * o m³ e a ocupação do container de cada cor em cada data. A calculadora é do
 * bloco Variações (dono, 10/12/2026): as variações marcadas na coluna Calc.
 * ocupam, cada uma, o % digitado de um container; as outras não mudam.
 */

const TAG = `CFL${Date.now().toString(36).toUpperCase()}`;

test("Calculadora do bloco Variações ocupa o % do container com as variações marcadas", async ({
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

  // Sem variação marcada, o "Calcular" fica desligado.
  const run = card.locator("[data-selection-calc-run]");
  await expect(run).toBeDisabled();

  // Marcar e desmarcar todas de uma vez: as cores na compra e o cálculo.
  const allInclude = card.locator('[data-selection-all="include"]');
  await expect(allInclude).toHaveAttribute("data-state", "all");
  await allInclude.uncheck();
  await expect(card.locator("[data-selection-variations-count]")).toHaveText(
    "0 de 2 cores na compra",
  );
  await allInclude.check();
  await expect(card.locator("[data-selection-variations-count]")).toHaveText(
    "2 de 2 cores na compra",
  );
  await expect(azul.locator("[data-selection-color-cartons]")).toHaveValue("5");
  const allCalc = card.locator('[data-selection-all="calc"]');
  await allCalc.check();
  await expect(card.locator('[data-selection-calc-pick="AZUL"]')).toBeChecked();
  await expect(card.locator('[data-selection-calc-pick="ROSA"]')).toBeChecked();
  await expect(run).toBeEnabled();
  await allCalc.uncheck();
  await expect(
    card.locator('[data-selection-calc-pick="ROSA"]'),
  ).not.toBeChecked();
  await expect(run).toBeDisabled();

  // Só o AZUL a 100%: ele ocupa um container inteiro; o ROSA não muda.
  await card.locator('[data-selection-calc-pick="AZUL"]').check();
  await card.locator("[data-selection-calc-percent]").fill("100");
  await run.click();
  await expect(rosa.locator("[data-selection-color-cartons]")).toHaveValue("5");
  await expect(azul.locator("[data-selection-color-cartons]")).not.toHaveValue(
    "5",
  );
  await expect(
    preview.locator('[data-color-line="AZUL"] [data-color-occupancy]').first(),
  ).toHaveText("100%");
  // Containers ocupados em número, antes da Ocupação: um container inteiro.
  await expect(
    preview.locator('[data-color-line="AZUL"] [data-color-containers]').first(),
  ).toHaveText("1");
  // As caixas de um container inteiro (o que o AZUL tem agora).
  const full = Number(
    await azul.locator("[data-selection-color-cartons]").inputValue(),
  );

  // AZUL e ROSA a 50%: as duas com as mesmas caixas, meio container cada.
  await card.locator('[data-selection-calc-pick="ROSA"]').check();
  await card.locator("[data-selection-calc-percent]").fill("50");
  await run.click();
  // Espera a tela refazer a conta: as duas com metade do container.
  const half = String(Math.floor(full / 2));
  await expect(azul.locator("[data-selection-color-cartons]")).toHaveValue(
    half,
  );
  await expect(rosa.locator("[data-selection-color-cartons]")).toHaveValue(
    half,
  );
  await expect(
    preview.locator('[data-color-line="ROSA"] [data-color-occupancy]').first(),
  ).toHaveText(/^(49|50)([,.]\d+)?%$/);
  await expect(
    preview.locator('[data-color-line="ROSA"] [data-color-containers]').first(),
  ).toHaveText(/^0,(49|5)\d*$/);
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
