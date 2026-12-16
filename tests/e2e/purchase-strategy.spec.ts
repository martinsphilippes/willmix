import { expect, test, type Locator, type Page } from "./fixtures";
import {
  bookingSheet,
  clickPastOccupancyGate,
  fillInquiryOrderContainer,
  importAndClose,
  testFamily,
  login,
  openReplenishment,
  selectAndOpenSupplierRequest,
  createdRequestId,
  setAutoQuote,
  sendRequest,
} from "./helpers";

/*
 * Estratégia de compra (mapa B10?; dono, 15/11/2026; docs/PURCHASE_DEMAND.md):
 * (a) reposição aberta pelo Planner → fornecedor da última compra → pedido
 * de compra; (c) encomenda pela tela do cliente → estratégia → pedido de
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

/** A primeira compra do produto: pedido de compra do fornecedor A a USD 1,40. */
async function firstPurchase(page: Page): Promise<string> {
  const codeA = `${TAG}-A`;
  const codeB = `${TAG}-B`;
  await login(page, "admin@wellmix.com");
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", codeA, `Bottle ${TAG} 500ml`),
    "Shenzhen Supplier A",
    { family: testFamily() },
  );
  await importAndClose(
    page,
    bookingSheet("Guangzhou Supplier B", codeB, `Bottle ${TAG} with lid`),
    "Guangzhou Supplier B",
    { family: testFamily() },
  );
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    TAG,
    codeA,
    codeB,
    "Caixa com a marca",
  );
  const requestId = requestUrl.split("/").pop()!;
  const itemUrl = `${requestUrl}?view=item`;
  await login(page, "supplier.a@china.com");
  await page.goto(requestUrl);
  await page.locator("[data-supplier-table-answer-open]").click();
  await page.fill("[data-supplier-table-answer-price-input]", "1,40");
  await page.fill("[data-supplier-table-answer-moq]", "1000");
  await page.selectOption("[data-supplier-table-answer-incoterm]", "FOB");
  await page.click("[data-supplier-table-answer=yes]");
  await page.waitForURL(/[?&]answered=1/);
  await login(page, "admin@wellmix.com");
  await page.goto(itemUrl);
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  // Sem "Necessita amostragem" (o padrão desde 27/11/2026), o produto não
  // espera a amostra: o cadastro já sai.
  // Cadastrar produto (docs/PRODUCT_REGISTRATION.md): tela própria.
  const registrationUrl = `/app/product-registration/${requestId}`;
  // A lista (dono, 27/11/2026): os cards do passo, a linha do produto com a
  // completude e o prazo, e o buscador que acha em qualquer coluna.
  await page.goto("/app/product-registration");
  await expect(page.locator("[data-registration-kpis]")).toBeVisible();
  // Nível da consulta (dono, 06/12/2026): uma linha por consulta; ela abre
  // os produtos dela.
  const inquiryRow = page.locator(
    `[data-registration-inquiry-requests~="${requestId}"]`,
  );
  await expect(inquiryRow).toBeVisible();
  await expect(inquiryRow.locator("[data-inquiry-completion]")).toBeVisible();
  await inquiryRow.locator("[data-registration-inquiry-open]").click();
  await page.waitForURL(/[?&]consulta=/);
  await expect(page.locator("[data-registration-inquiry-head]")).toBeVisible();
  const row = page.locator(`[data-registration-row="${requestId}"]`);
  await expect(row).toBeVisible();
  await expect(row.locator("[data-inquiry-completion]")).toBeVisible();
  await expect(row).toHaveAttribute("data-registration-row", requestId);
  await expect(row.locator("[data-registration-sla]")).toHaveAttribute(
    "data-registration-sla",
    "ok",
  );
  const search = page.locator("[data-table-search]");
  await search.fill(codeA);
  await expect(row).toBeVisible();
  await search.fill(`${TAG}-nada-assim`);
  await expect(row).toBeHidden();
  await search.fill("");
  // Trava da Pre-order no cadastro (dono, 16/12/2026): livre, o Comprador
  // já edita, e o primeiro cadastro trava para ele (sem o "Iniciar"); ele
  // cria o pedido depois.
  await login(page, "operador@wellmix.com");
  await page.goto(registrationUrl);
  await expect(page.locator("[data-registration-lock]")).toHaveAttribute(
    "data-registration-lock",
    "free",
  );
  await page.fill("[data-request-product-name]", productName);
  await page.selectOption("[data-request-product-line]", "linha-utilidades");
  await page.click("[data-request-product-create]");
  await page.waitForURL(/[?&]product=created/);
  await login(page, "admin@wellmix.com");
  // Liberado na vitrine: o cliente encomenda pela tela dele.
  await page.goto(registrationUrl);
  await page.click("[data-request-product-release]");
  await page.waitForURL(/[?&]product=released/);
  await page.goto("/app/supplier-requests?tab=closed");
  // O pedido só nasce pela tela de criação do pedido (dono, 01/12/2026;
  // docs/INQUIRY_ORDER.md, seção 8): o botão da linha leva até ela.
  await page.locator(`[data-request-to-order="${requestId}"]`).click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\/order$/);
  await expect(
    page.locator(
      `[data-inquiry-order-line="${requestId}"] input[type=checkbox]`,
    ),
  ).toBeChecked();
  // Só um Comprador cria o pedido (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
  // seção 18): o administrador não; o Comprador abre a mesma tela.
  const orderPageUrl = page.url();
  await login(page, "operador@wellmix.com");
  await page.goto(orderPageUrl);
  // Ocupação mínima para criar o pedido (docs/INQUIRY_ORDER.md, seção 14).
  await fillInquiryOrderContainer(page, requestId);
  await clickPastOccupancyGate(
    page,
    page.locator("[data-inquiry-order-submit]"),
  );
  await page.waitForURL(/[?&]created=/);
  const createdHref = await page
    .locator("[data-inquiry-order-created]")
    .getByRole("link", { name: "Abrir o pedido" })
    .getAttribute("href");
  // De volta ao administrador para o resto do caminho.
  await login(page, "admin@wellmix.com");
  await page.goto(createdHref!);
  await page.waitForURL(/\/app\/orders\/[^/?]+$/);
  return page.url().split("?")[0];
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
  const firstOrder = await firstPurchase(page);
  expect(firstOrder).toContain("/app/orders/");

  // (a) Reposição aberta pelo Planner.
  await login(page, "operador@wellmix.com");
  const replenishment = await openReplenishment(page, TAG, "2830");
  // O Comprador: a reposição entra sozinha na fila; a última compra aparece
  // (fornecedor A, 1,40) e ele escolhe o pedido direto.
  await page.goto("/app/purchase-strategy");
  const line = page.locator(`[data-strategy-line="${replenishment}"]`);
  await expect(line.locator("[data-strategy-last]")).toContainText("Shenzhen");
  await expect(line.locator("[data-strategy-last]")).toContainText("1,4");
  // Cards ou tabela (dono, 23/11/2026): a tabela lista a solicitação numa
  // linha e "Abrir" mostra embaixo o mesmo card; a escolha fica lembrada e
  // "Cards" volta à tela de sempre.
  await expect(page.locator("[data-strategy-view]")).toHaveAttribute(
    "data-strategy-view",
    "cards",
  );
  await page.locator('[data-strategy-view-option="table"]').click();
  await page.waitForURL(/[?&]view=table/);
  const queueTable = page.locator('[data-strategy-table="queue"]');
  await expect(queueTable).toBeVisible();
  await expect(page.locator('[data-strategy-grid="queue"]')).toHaveCount(0);
  const tableRow = queueTable.locator("[data-strategy-row]", {
    has: page.locator("text=Shenzhen"),
  });
  await expect(tableRow.first()).toBeVisible();
  // Peças, caixas master e CBM da solicitação na linha (dono, 23/11/2026):
  // 2.830 caixas de 48 peças = 135.840 peças e 339,6 m³ (cinco 40HC com
  // 566 caixas de 0,12 m³, a 99,9%: a ocupação mínima para enviar).
  await expect(
    tableRow.first().locator("[data-strategy-row-pieces]"),
  ).toHaveText("135.840");
  await expect(
    tableRow.first().locator("[data-strategy-row-boxes]"),
  ).toHaveText("2.830");
  await expect(tableRow.first().locator("[data-strategy-row-cbm]")).toHaveText(
    "339,6",
  );
  await expect(line).toBeHidden();
  const rowKey = await line.evaluate((el) =>
    el
      .closest("[data-strategy-row-card]")!
      .getAttribute("data-strategy-row-card"),
  );
  await page.locator(`[data-strategy-row-toggle="${rowKey}"]`).click();
  await expect(line).toBeVisible();
  // Lembrada: abrir a tela sem o endereço continua em tabela.
  await page.goto("/app/purchase-strategy");
  await expect(page.locator('[data-strategy-table="queue"]')).toBeVisible();
  await page.locator('[data-strategy-view-option="cards"]').click();
  await page.waitForURL(/[?&]view=cards/);
  await expect(page.locator('[data-strategy-grid="queue"]')).toBeVisible();
  await expect(line).toBeVisible();
  // O pedido direto saiu da Estratégia (dono, 01/12/2026;
  // docs/INQUIRY_ORDER.md, seção 10): toda compra passa pela Consulta.
  await expect(
    line.locator('[data-strategy-choice="last_supplier"]'),
  ).toHaveCount(0);
  // Cotar com o fornecedor da última compra (dono, 18/11/2026): sem
  // aprovação antes, a cotação vai só para ele; ele vê e responde no portal.
  const quoteId = await chooseFor(page, replenishment, "quote_last");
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
