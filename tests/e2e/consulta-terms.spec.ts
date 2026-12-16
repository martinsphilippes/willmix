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
 * Programação e preço na Consulta e refazer a Seleção (dono, 08/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Mudar programação e preço na Consulta" e
 * "Refazer a Seleção"): o preço por peça da cor na Seleção, o quadro "Mudar
 * programação e preço" no item da Consulta e o "Rever a escolha" que grava
 * de novo na mesma consulta.
 */

const TAG = `CTE${Date.now().toString(36).toUpperCase()}`;

test("preço por cor, mudança na Consulta e Seleção refeita", async ({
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
  const selectionUrl = page.url();
  await chooseItem(page, code);

  // 1. Preço por peça da cor AZUL (o do Book é 1,25).
  const card = page.locator("[data-selection-variations]");
  await expect(card.locator("[data-packing-price-col]")).toBeVisible();
  await card.locator('[data-packing-price="AZUL"]').fill("abc");
  await expect(card.locator('[data-packing-error="price"]')).toBeVisible();
  await card.locator('[data-packing-price="AZUL"]').fill("1,40");
  await expect(card.locator('[data-packing-error="price"]')).toHaveCount(0);
  await page.locator("[data-generate-total]").fill("4");
  await expect(page.locator("[data-selection-quantity]")).toHaveValue("192");
  await page.screenshot({
    path: "test-results/consulta-terms-selection.png",
    fullPage: true,
  });
  await page.click("[data-selection-submit]");
  await page.waitForURL(/[?&]created=1/);

  // 2. O item AZUL na Consulta: o preço da cor e o quadro para mudar.
  const azul = page.locator("[data-supplier-table-row]").filter({
    has: page.locator('[data-supplier-table-variant="AZUL|1"]'),
  });
  const azulId = await azul.getAttribute("data-supplier-table-row");
  await page.goto(`/app/supplier-requests/${azulId}?view=item`);
  await expect(
    page.locator(
      '[data-negotiation-section=summary] [data-sheet-field="price"]',
    ),
  ).toContainText("1,4");
  const edit = page.locator("[data-request-terms-edit]");
  await edit.locator("summary").click();
  await edit.locator("[data-request-terms-price]").fill("1,35");
  await page.screenshot({
    path: "test-results/consulta-terms-edit.png",
    fullPage: true,
  });
  await edit.locator("[data-request-terms-save]").click();
  await page.waitForURL(/[?&]terms=1/);
  await expect(
    page.locator(
      '[data-negotiation-section=summary] [data-sheet-field="price"]',
    ),
  ).toContainText("1,35");
  await expect(
    page.locator('#historico [data-timeline-entry="terms"]'),
  ).toHaveCount(1);

  // 3. Rever a escolha: volta preenchida, com o aviso da consulta.
  await page.goto(selectionUrl);
  await expect(page.locator("[data-selection-revise]")).toBeVisible();
  await expect(card.locator('[data-packing-price="AZUL"]')).toHaveValue("1,4");
  await card.locator('[data-packing-price="ROSA"]').fill("1,30");
  await page.click("[data-selection-submit]");
  await page.waitForURL(/[?&]revised=/);
  await expect(page.locator("body")).toContainText(
    "Pre-order atualizada pela revisão da Seleção",
  );

  // 4. Variação e arte no item, sem cancelar (dono, 10/12/2026).
  await page.goto(`/app/supplier-requests/${azulId}?view=item`);
  const variant = page.locator("[data-request-variant-edit]");
  await variant.locator("summary").click();
  await variant.locator("[data-request-variant-text]").fill("AZUL CLARO");
  await variant.locator("[data-request-variant-save]").click();
  await page.waitForURL(/[?&]variantSaved=1/);

  // 5. Containers e programações: o modal na Consulta, com a quantidade.
  await page.goto(`/app/supplier-requests/${azulId}`);
  await expect(page.locator("[data-consulta-tab]")).toHaveCount(0);
  await page.locator('[data-consulta-containers-open="1"]').click();
  const modal = page.locator("[data-consulta-containers]");
  await expect(modal).toBeVisible();
  await expect(
    modal.locator(`[data-consulta-containers-row="${azulId}"]`),
  ).toContainText("AZUL CLARO");
  // O modal largo (dono, 10/12/2026): mais que a caixa "lg" de 48rem.
  const box = await page.locator("dialog[open]").boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(800);
  const cell = modal.locator(`[data-consulta-containers-cell^="${azulId}:"]`);
  // % do container por linha (dono, 10/12/2026): um campo por produto, que
  // vale igual para todas as programações dele.
  const share = modal.locator(`[data-consulta-containers-share="${azulId}"]`);
  await expect(share).toHaveCount(1);
  await share.fill("20");
  await expect(cell.first()).not.toHaveValue("0");
  await cell.first().fill("10");
  await page.screenshot({
    path: "test-results/consulta-containers.png",
    fullPage: true,
  });
  await modal.locator("[data-consulta-containers-save]").click();
  await page.waitForURL(/[?&]quantities=1/);
});
