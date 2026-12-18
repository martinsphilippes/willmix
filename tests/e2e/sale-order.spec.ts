import { expect, test, type Page } from "./fixtures";
import {
  clickPastOccupancyGate,
  createdRequestId,
  fillInquiryOrderContainer,
  fillQuoteSheet,
  login,
  openOrder,
  openOrderFold,
  sendRequest,
  setAutoQuote,
} from "./helpers";

/*
 * Pedido que vem de uma venda (dono, 17/12/2026; docs/FLOW_MENU.md,
 * "Pedidos: pai e filhos, e a página do pedido"): a encomenda do cliente
 * passa pela cotação e pela Consulta e vira pedido; só esse pedido tem
 * "Venda ao cliente" e "Pagamento do cliente" (o do book pela Consulta não
 * tem, conferido no caminho principal). Aqui, a venda e o pagamento são
 * gravados como antes no caminho principal.
 */

/** O fornecedor B passa a atender a família das utilidades. */
async function serveUtilities(page: Page, supplierId: string) {
  await page.goto(`/app/suppliers/${supplierId}?tab=info`);
  const box = page.locator('[data-party-family="20000000"]');
  if (await box.isChecked()) return;
  await box.check();
  await page.locator("[data-party-families-save]").click();
  await page.waitForURL(/[?&]families=saved/);
}

test("pedido de venda: encomenda do cliente → cotação → Consulta → pedido com Venda e Pagamento do cliente", async ({
  page,
}) => {
  test.slow();
  await login(page, "admin@wellmix.com");
  // A Estratégia manual: a cotação vai só para o fornecedor B.
  await setAutoQuote(page, false);
  await serveUtilities(page, "fornecedor-b");

  // A encomenda pela tela do cliente (a jarra do catálogo).
  await login(page, "joao@lojista.com");
  await page.goto("/app/requests/new");
  const row = page.locator('[data-request-item="0"]');
  const picker = row.locator('[data-product-picker="catalog"]');
  await picker.locator("[data-product-picker-input]").fill("UTL-001");
  const option = picker.locator("[data-product-picker-option]").first();
  await expect(option).toBeVisible();
  await option.click();
  await row
    .locator("[data-rounds-generator] [data-generate-total]")
    .fill("4000");
  const pieces = row.locator("[data-selection-quantity]");
  if (!(await pieces.inputValue())) await pieces.fill("4000");
  await sendRequest(page);
  await createdRequestId(page);
  const encomenda = new URL(page.url()).pathname.split("/").pop()!;

  // O Comprador cota só com o B.
  await login(page, "operador@wellmix.com");
  await page.goto("/app/purchase-strategy");
  const line = page.locator(`[data-strategy-line="${encomenda}"]`);
  await expect(line).toBeVisible();
  await line.locator('[data-strategy-choice="quote"]').check();
  const boxes = line.locator("[data-strategy-recipient-box]");
  for (let i = 0; i < (await boxes.count()); i++) {
    const box = boxes.nth(i);
    const id = await box.getAttribute("data-strategy-recipient-box");
    if (id === "fornecedor-b") await box.check();
    else await box.uncheck();
  }
  await page.locator(`[data-strategy-confirm="${encomenda}"]`).click();
  await page.waitForURL(/\/app\/purchase-strategy\/sends\/[^/?]+\?done=1/);
  const quoteId = (await page
    .locator("[data-strategy-send-quote]")
    .first()
    .getAttribute("data-strategy-send-quote"))!;
  expect(quoteId).toBeTruthy();

  // O B responde.
  await login(page, "supplier.b@china.com");
  await page.goto(`/app/purchase-quotes/${quoteId}?item=prod-jarra`);
  const form = page.locator("[data-quote-answer-form]");
  const price = form.locator('[data-quote-price="prod-jarra"]');
  await price.click();
  await price.pressSequentially("185");
  await fillQuoteSheet(form, "prod-jarra");
  await form.locator("[data-quote-lead]").fill("35");
  await form.locator("[data-quote-port]").fill("Ningbo");
  await form.locator("[data-quote-moq]").fill("500");
  await form.locator("[data-quote-submit]").click();
  await page.waitForURL(/[?&]answered=1/);

  // Todos responderam: o Comprador escolhe o B e a Diretoria aprova.
  await login(page, "operador@wellmix.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  const board = page.locator("[data-quote-choose-form]");
  await board.locator('[data-quote-winner-option="fornecedor-b"]').check();
  await board.locator("[data-quote-choose]").click();
  await page.waitForURL(/[?&]chosen=1/);
  await login(page, "diretoria@wellmix.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  await page.locator("[data-quote-approve]").click();
  await page.waitForURL(/[?&]decided=approve/);
  await page.locator("[data-quote-supplier-request]").first().click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+/);
  const requestUrl = page.url().split("?")[0];
  const requestId = requestUrl.split("/").pop()!;

  // A Wellmix aprova o item da Consulta e o Comprador cria o pedido.
  await login(page, "admin@wellmix.com");
  await page.goto(`${requestUrl}?view=item`);
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  await page.goto("/app/supplier-requests?tab=closed");
  await page.locator(`[data-request-to-order="${requestId}"]`).click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\/order$/);
  const orderPageUrl = page.url();
  await login(page, "operador@wellmix.com");
  await page.goto(orderPageUrl);
  await fillInquiryOrderContainer(page, requestId);
  await clickPastOccupancyGate(
    page,
    page.locator("[data-inquiry-order-submit]"),
  );
  await page.waitForURL(/[?&]created=/);
  const orderUrl = (await page
    .locator("[data-inquiry-order-created]")
    .getByRole("link", { name: "Abrir o pedido" })
    .getAttribute("href"))!;

  // Venda ao cliente por pedido e por produto (dono, 14/11/2026;
  // docs/ORDER_SALE.md): o administrador grava o preço de cada produto; o
  // total do pedido é a soma.
  await login(page, "admin@wellmix.com");
  await openOrder(page, orderUrl);
  const saleCard = page.locator('[data-order-section="order-sale"]');
  await expect(saleCard).toHaveAttribute("open", "");
  await openOrderFold(page, "order-sale");
  await expect(saleCard.locator('[data-order-sale-form="edit"]')).toBeVisible();
  const saleInputs = saleCard.locator(
    "[data-order-sale-line] input[data-money]",
  );
  for (let i = 0; i < (await saleInputs.count()); i++)
    await saleInputs.nth(i).fill("12,50");
  await saleCard.locator("[data-order-sale-save]").click();
  await page.waitForURL(/[?&]sale=saved/);
  await expect(
    page.locator('[data-order-section="order-sale"] [data-order-sale-total]'),
  ).toBeVisible();

  // Forma de pagamento do cliente (dono, 15/11/2026;
  // docs/CUSTOMER_PAYMENT.md), abaixo da venda, na lateral direita.
  await openOrder(page, orderUrl);
  const customerPayment = page.locator(
    '[data-order-section="customer-payment"]',
  );
  await expect(customerPayment).toBeVisible();
  await expect(
    page.locator("[data-order-aside] [data-order-aside-fold]"),
  ).toHaveCount(2);
  await openOrderFold(page, "customer-payment");
  const choosePlan = customerPayment.locator("[data-customer-payment-choose]");
  await choosePlan
    .locator('select[name="planId"]')
    .selectOption({ label: "9001 · 10% no pedido; 90% no embarque" });
  await choosePlan
    .locator('select[name="sellerUserId"]')
    .selectOption({ label: "Otávio Operador" });
  await choosePlan.locator('input[name="saleNunota"]').fill("1519042");
  await choosePlan.getByRole("button", { name: /salvar|save/i }).click();
  await page.waitForURL(/payment=saved/);
  await expect(
    customerPayment.locator("[data-customer-payment-status]"),
  ).toHaveText("Aprovada");
  await expect(
    customerPayment.locator("[data-customer-installment]"),
  ).toHaveCount(2);

  // Visão do fornecedor em Pedido → Pedidos (dono, 17/12/2026): o pai numa
  // linha e as entregas dele, que abrem pelo botão do pai; o ícone de abrir.
  const orderId = orderUrl.split("/").pop()!;
  await login(page, "supplier.b@china.com");
  await page.goto("/app/flow/order/orders?tab=list");
  const group = page.locator(`[data-all-orders-group="${orderId}"]`);
  await expect(
    group.locator(`[data-all-orders-row="${orderId}"]`),
  ).toBeVisible();
  const children = group.locator("[data-all-orders-child]");
  expect(await children.count()).toBeGreaterThan(0);
  await expect(children.first()).toBeHidden();
  await expect(
    group.locator(`[data-all-orders-row="${orderId}"] [data-open-link]`),
  ).toBeVisible();
  if (process.env.SHOT_SUPPLIER)
    await page.screenshot({
      path: `${process.env.SHOT_SUPPLIER}-list-closed.png`,
      fullPage: true,
    });
  await group.locator(`[data-children-toggle="${orderId}"] summary`).click();
  await expect(children.first()).toBeVisible();
  if (process.env.SHOT_SUPPLIER)
    await page.screenshot({
      path: `${process.env.SHOT_SUPPLIER}-list-open.png`,
      fullPage: true,
    });
  await page.goto("/app/flow/order/orders?tab=all");
  if (process.env.SHOT_SUPPLIER)
    await page.screenshot({
      path: `${process.env.SHOT_SUPPLIER}-step.png`,
      fullPage: true,
    });
  // A Origem do pedido em uma linha, também para ele, sem os produtos.
  await page.goto(orderUrl);
  // A pausa pela parcela do cliente: ele vê só o aviso genérico, sem o
  // motivo do pagamento do cliente (dono, 17/12/2026).
  const paused = page.locator('[data-order-paused="payment_open"]');
  await expect(paused).toBeVisible();
  await expect(paused).not.toContainText(/customer|cliente|客户/i);
  const origin = page.locator("[data-order-origin]");
  await expect(origin).toBeVisible();
  await expect(origin.locator('[data-entity-link="product"]')).toHaveCount(0);
  await expect(
    origin.locator('[data-entity-link="child-order"]').first(),
  ).toBeVisible();
  if (process.env.SHOT_SUPPLIER)
    await page.screenshot({ path: `${process.env.SHOT_SUPPLIER}-order.png` });

  await login(page, "admin@wellmix.com");
  await setAutoQuote(page, true);
});
