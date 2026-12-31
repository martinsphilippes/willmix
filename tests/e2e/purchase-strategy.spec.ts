import { expect, test, type Locator, type Page } from "./fixtures";
import {
  login,
  openReplenishment,
  openStrategyBlock,
  sendStrategyBlock,
  createdRequestId,
  setAutoQuote,
  sendRequest,
} from "./helpers";
import { firstPurchase } from "./first-purchase";

/*
 * Estratégia de compra (mapa B10?; dono, 15/11/2026; docs/PURCHASE_DEMAND.md):
 * (a) reposição aberta pelo Planner → bloco do fornecedor e da família →
 * cotação; (c) encomenda pela tela do cliente → estratégia → pedido de
 * compra com o vínculo à encomenda e a reserva para o cliente. A "última
 * compra" nasce aqui pelo caminho de sempre (book, solicitação ao
 * fornecedor, amostra, produto e pedido de compra).
 */
const TAG = `PS${Date.now().toString(36).toUpperCase()}`;
const productName = `Garrafa ${TAG}`;

async function choose(
  picker: Locator,
  marker: string,
  text: string,
  value?: string,
) {
  await picker.locator(`[data-${marker}-input]`).fill(text);
  const option = value
    ? picker.locator(`[data-${marker}-option="${value}"]`)
    : picker.locator(`[data-${marker}-option]`).first();
  await expect(option).toBeVisible();
  await option.click();
}

/**
 * O Comprador escolhe a estratégia do produto (uma linha por demanda; dono,
 * 18/11/2026), revisa o resumo e confirma. Devolve a estratégia criada (pedido
 * direto) ou a cotação aberta.
 */
async function chooseFor(page: Page, demandId: string, choice: "quote_last") {
  await page.goto("/app/purchase-strategy");
  const line = page.locator(`[data-strategy-line="${demandId}"]`);
  await expect(line).toBeVisible();
  await line.locator(`[data-strategy-choice="${choice}"]`).check();
  await expect(
    page.locator(`[data-strategy-summary-line="${demandId}"]`),
  ).toBeVisible();
  await page.locator(`[data-strategy-confirm="${demandId}"]`).click();
  await page.waitForURL(/\/app\/purchase-strategy\/sends\/[^/?]+\?done=1/);
  const marker = "data-strategy-send-quote";
  return (await page.locator(`[${marker}]`).first().getAttribute(marker))!;
}

test("estratégia de compra: reposição e encomenda pelo fornecedor da última compra", async ({
  page,
}) => {
  test.slow();
  // Este teste exercita a Estratégia manual (cotar com a última compra): a
  // encomenda não vira cotação sozinha aqui (dono, 22/11/2026).
  await login(page, "admin@wellmix.com");
  await setAutoQuote(page, false);
  const firstOrder = await firstPurchase(page, TAG, productName);
  expect(firstOrder).toContain("/app/orders/");

  // (a) Reposição aberta pelo Planner.
  await login(page, "operador@wellmix.com");
  await openReplenishment(page, TAG, "2830");
  // O Comprador: a reposição entra sozinha na fila, no bloco do fornecedor
  // (o da última compra) e da família (dono, 23/12/2026).
  const product = await openStrategyBlock(page, TAG, "1000");
  await expect(page.locator("h1")).toContainText("Shenzhen");
  await expect(
    page.locator('[data-strategy-recipient-box="fornecedor-a"]'),
  ).toBeChecked();
  // 1.000 caixas não fecham o 2º container: a cotação não abre.
  await page.locator("[data-strategy-block-send]").click();
  const gate = page.locator("[data-occupancy-gate-dialog]");
  await expect(gate).toHaveAttribute("data-occupancy-gate-dialog", "blocked");
  await gate.locator("[data-occupancy-back]").click();
  // Cinco 40HC com 566 caixas de 0,12 m³ (99,9%): 339,6 m³.
  const cell = product.locator("[data-strategy-block-cell]");
  await cell.fill("2830");
  await expect(product).toContainText("135.840");
  await expect(page.locator("[data-strategy-block-table]")).toContainText(
    "339,6",
  );
  // Sem aprovação antes, a cotação vai só para ele; ele vê e responde no
  // portal.
  const quoteId = await sendStrategyBlock(page);
  await expect(
    page.locator(
      '[data-strategy-send-recipient="fornecedor-a"][data-strategy-send-recipient-status="sent"]',
    ),
  ).toBeVisible();
  await login(page, "supplier.a@china.com");
  await page.goto("/app/purchase-quotes");
  await page.locator(`[data-quote-invite="${quoteId}"] a`).first().click();
  await page.waitForURL(new RegExp(`/app/purchase-quotes/${quoteId}`));
  await expect(page.locator("[data-quote-answer-form]")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Loja do João");
  // Um produto por tela (dono, 23/11/2026): a ficha fica na tela do produto.
  await page.locator("[data-quote-product-open]").first().click();
  await page.waitForURL(/[?&]item=/);
  // Ele já vendeu o produto (a primeira compra acima): confere o que temos,
  // com o aviso de revalidação, uma vez só (dono, 20/11/2026).
  await expect(page.locator("[data-quote-disclaimer]")).toBeVisible();
  await expect(page.locator("[data-sheet-confirm]")).toHaveCount(1);

  // (c) Encomenda pela tela do cliente.
  await login(page, "joao@lojista.com");
  await page.goto("/app/requests/new");
  const item = page.locator('[data-request-item="0"]');
  await choose(
    item.locator('[data-product-picker="catalog"]'),
    "product-picker",
    TAG,
  );
  // Produto do catálogo: a quantidade já vem no pedido mínimo (em caixas).
  await expect(item.locator("[data-selection-quantity]")).not.toHaveValue("");
  // Um 40HC com 566 caixas (99,9%), a ocupação mínima para enviar.
  await item
    .locator("[data-rounds-generator] [data-generate-total]")
    .fill("566");
  await sendRequest(page);
  await createdRequestId(page);
  const encomenda = new URL(page.url()).pathname.split("/").pop()!;
  // O cliente não vê fornecedor nem custo na encomenda.
  await expect(page.locator("main")).not.toContainText("Shenzhen");
  await login(page, "operador@wellmix.com");
  // Está na lista de Encomendas (a linha abre a página do pedido;
  // docs/ORDER_LEVEL_LISTS.md) e já na Estratégia de Compra, sem o "Enviar
  // para cotação" (dono, 22/11/2026).
  // Aberta pelo cliente: em Vendas TS (dono, 16/12/2026).
  await page.goto("/app/sales-ts");
  await expect(
    page.locator(`a[href="/app/requests/batch/${encomenda}"]`).first(),
  ).toBeVisible();
  await expect(page.locator('[data-bulk-lead="strategy"]')).toHaveCount(0);
  await page.goto("/app/purchase-strategy");
  // Cards ou tabela (dono, 23/11/2026): a tabela lista a solicitação numa
  // linha e "Abrir" mostra embaixo o mesmo card; a escolha fica lembrada.
  const card = page.locator(`[data-strategy-line="${encomenda}"]`);
  await page.locator('[data-strategy-view-option="table"]').click();
  await page.waitForURL(/[?&]view=table/);
  await expect(page.locator('[data-strategy-table="queue"]')).toBeVisible();
  await expect(card).toBeHidden();
  const rowKey = await card.evaluate((el) =>
    el
      .closest("[data-strategy-row-card]")!
      .getAttribute("data-strategy-row-card"),
  );
  await page.locator(`[data-strategy-row-toggle="${rowKey}"]`).click();
  await expect(card).toBeVisible();
  await page.goto("/app/purchase-strategy");
  await expect(page.locator('[data-strategy-table="queue"]')).toBeVisible();
  await page.locator('[data-strategy-view-option="cards"]').click();
  await page.waitForURL(/[?&]view=cards/);
  // Sem escolha, o lembrete fica abaixo do card; não há barra geral.
  await expect(
    page.locator(`[data-strategy-choose-hint="${encomenda}"]`),
  ).toBeVisible();
  await expect(page.locator("[data-strategy-review]")).toHaveCount(0);
  // A encomenda também vai para a cotação (não há mais pedido direto).
  const quoteC = await chooseFor(page, encomenda, "quote_last");
  expect(quoteC).toBeTruthy();
  // O cliente acompanha a encomenda, sem fornecedor nem custo.
  await login(page, "joao@lojista.com");
  await page.goto(`/app/requests/${encomenda}`);
  await expect(page.locator(`a[href^="/app/orders/"]`)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Shenzhen");
  // A chave volta ao padrão (a encomenda vira cotação sozinha).
  await login(page, "admin@wellmix.com");
  await setAutoQuote(page, true);
});
