import { expect, test, type Locator, type Page } from "./fixtures";
import {
  chooseCustomerLogin,
  clickPastOccupancyGate,
  fillCustomerContacts,
  fillOrderTerms,
  login,
  sendRequest,
  createdRequestId,
} from "./helpers";

/*
 * Compra por demanda (mapa B10 e B14; dono, 15/11/2026;
 * docs/PURCHASE_DEMAND.md): a encomenda pelas quatro portas (vitrine,
 * cliente, vendedor, operador) e a reposição aberta à mão pelo Planner,
 * todas na mesma fila.
 */

async function choose(
  picker: Locator,
  marker: string,
  text: string,
  value: string,
) {
  await picker.locator(`[data-${marker}-input]`).fill(text);
  const option = picker.locator(`[data-${marker}-option="${value}"]`);
  await expect(option).toBeVisible();
  await option.click();
}

/** Nova solicitação pela Wellmix em nome do cliente João (produto novo). */
async function orderForJoao(page: Page, name: string) {
  await page.goto("/app/requests/new");
  await choose(
    page.locator('[data-request-customer] [data-party-picker="customer"]'),
    "party-picker",
    "loja",
    "cliente-joao",
  );
  // Condições do pedido, login do cliente (obrigatório: é ele quem
  // confirma) e contatos do cliente (docs/ORDER_TERMS.md).
  await chooseCustomerLogin(page, "joao@lojista.com");
  await fillOrderTerms(page);
  await fillCustomerContacts(page, "loja-joao");
  await page.check('[data-request-item="0"] input[name="p0.sourcingDemand"]');
  await page.fill('input[name="p0.productName"]', name);
  await page.fill('textarea[name="p0.description"]', `Encomenda ${name}`);
  await page
    .locator('[data-request-item="0"] [data-selection-quantity]')
    .fill("500");
  await page.getByRole("button", { name: /enviar|send/i }).click();
  await createdRequestId(page);
}

test("encomenda lançada pelo vendedor e pelo operador em nome do cliente", async ({
  page,
}) => {
  const tag = `ENC${Date.now().toString(36).toUpperCase()}`;
  await login(page, "vendas@wellmix.com");
  // Vendas abre Encomendas (no menu, bloco Produto novo).
  await page.goto("/app/requests");
  // Na Wellmix, o título é o do menu: Trade Sales (dono, 16/12/2026).
  await expect(page.locator("h1")).toContainText("Trade Sales");
  // Sem os chips Todas / Encomendas / Reposições (dono, 18/11/2026).
  await expect(page.locator("[data-demand-kind-filter]")).toHaveCount(0);
  await orderForJoao(page, `Pote ${tag} V`);
  await login(page, "operador@wellmix.com");
  await orderForJoao(page, `Pote ${tag} O`);

  // Na lista de Encomendas, cada uma com a porta de entrada.
  await page.goto(`/app/requests?kind=order&q=${tag}`);
  await expect(page.locator('[data-demand-channel="vendedor"]')).toHaveCount(1);
  await expect(page.locator('[data-demand-channel="operador"]')).toHaveCount(1);
  // O cliente vê as duas em Encomendas (lançadas em nome da empresa dele).
  await login(page, "joao@lojista.com");
  await page.goto("/app/requests");
  await expect(page.locator("h1")).toContainText("Encomendas");
});

test("carrinho da vitrine: um item de pronta entrega e outro sob encomenda", async ({
  page,
}) => {
  // Saldo a caminho de jarras, sem pedido (container com item de estoque).
  await login(page, "admin@wellmix.com");
  await page.goto("/app/containers");
  await page.fill('input[name="code"]', `CTE2E${Date.now().toString(36)}`);
  await page.getByRole("button", { name: /criar container|create/i }).click();
  await page.waitForURL(/\/app\/containers\/[^/?]+/);
  const stockForm = page
    .locator("form")
    .filter({ has: page.locator('input[name="mode"][value="stock"]') });
  await stockForm
    .locator('select[name="productId"]')
    .selectOption("prod-jarra");
  await stockForm.locator('input[name="quantity"]').fill("100000");
  await stockForm.locator('input[name="unitsPerBox"]').fill("100");
  await stockForm.locator('input[name="boxCount"]').fill("1000");
  await stockForm.locator('input[name="cbmPerBox"]').fill("0.05");
  await stockForm.locator('button[type="submit"]').click();
  await page.waitForLoadState("networkidle");
  expect(page.url()).not.toMatch(/[?&]error=/);

  await login(page, "joao@lojista.com");
  await page.goto("/app/explore/cart");
  const leftovers = page.locator("[data-cart-remove]");
  while ((await leftovers.count()) > 0) {
    const before = await leftovers.count();
    await leftovers.first().click();
    await expect(leftovers).toHaveCount(before - 1);
  }
  for (const id of ["prod-jarra", "prod-panela"]) {
    await page.goto("/app/explore");
    await page.locator(`[data-explore-add="${id}"]`).click();
    await page.waitForURL(new RegExp(`[?&]added=${id}`));
  }
  // Antes de confirmar: o que é pronta entrega e o que é encomenda.
  await page.goto("/app/explore/cart");
  await expect(
    page.locator('[data-cart-line="prod-jarra"] [data-cart-fulfilment]'),
  ).toHaveAttribute("data-cart-fulfilment", "ready");
  await expect(
    page.locator('[data-cart-line="prod-panela"] [data-cart-fulfilment]'),
  ).toHaveAttribute("data-cart-fulfilment", "order");
  await expect(page.locator("[data-cart-split]")).toHaveAttribute(
    "data-cart-split",
    "1/1",
  );
  // A encomenda enche o container (dono, 07/12/2026): 816 caixas da panela
  // (4 peças, 0,0833 m³) dão 99,99% do 40HC; a jarra sai do estoque.
  await page.fill('[data-cart-quantity="prod-panela"]', "3264");
  await page.locator('[data-cart-update="prod-panela"]').click();
  await expect(page.locator('[data-cart-line="prod-panela"]')).toHaveAttribute(
    "data-cart-qty",
    "3264",
  );
  await expect(
    page.locator(
      '[data-cart-composition] [data-container-composition="ready"]',
    ),
  ).toBeVisible();
  await clickPastOccupancyGate(page, page.locator("[data-cart-checkout]"));
  // Nasce a encomenda (a panela) e a ordem de venda (a jarra).
  await page.waitForURL(
    /\/app\/requests\/batch\/[^/]+\?created=1&fromCart=1&sale=\d+/,
  );
  await expect(page.locator("[data-cart-sent]")).toContainText(
    /ordem de venda/,
  );
  await expect(page.locator("[data-batch-item]")).toContainText(
    "Jogo de panelas",
  );
  const sale = new URL(page.url()).searchParams.get("sale");

  // Vendas encontra a ordem de venda em rascunho, com a jarra.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/sales-orders");
  const row = page.locator("[data-sales-order-row]", { hasText: `#${sale}` });
  await expect(row).toBeVisible();
  await row.locator("a").first().click();
  await expect(page.locator("main")).toContainText(/Jarra/);
  // E a encomenda da vitrine aparece com a porta "Vitrine", em Vendas TS
  // (aberta pelo próprio cliente; dono, 16/12/2026).
  await page.goto("/app/sales-ts?kind=order&q=panelas");
  await expect(
    page.locator('[data-demand-channel="vitrine"]').first(),
  ).toBeVisible();

  // Ainda não virou pedido: a lixeira da linha exclui e volta para Vendas TS
  // (dono, 22/12/2026); a excluída fica em "Ver canceladas e excluídas".
  const sold = page.locator("[data-request-row]").first();
  const soldId = await sold.getAttribute("data-request-row");
  page.once("dialog", (d) => d.accept());
  await sold.getByRole("button", { name: /^Excluir/ }).click();
  await page.waitForURL(/\/app\/sales-ts\?deleted=1/);
  await expect(page.locator(`[data-request-row="${soldId}"]`)).toHaveCount(0);
  await page.goto("/app/sales-ts?view=deleted");
  await expect(page.locator(`[data-request-row="${soldId}"]`)).toBeVisible();
});

test("reposição aberta pelo + Adicionar entra na fila", async ({ page }) => {
  await login(page, "operador@wellmix.com");
  await page.goto("/app/replenishment");
  await expect(page.locator("[data-replenishment-manual]")).toBeVisible();
  // O bloco "Abrir reposição" saiu (dono, 16/11/2026): o caminho é o botão.
  await expect(page.locator("[data-replenishment-new]")).toHaveCount(0);
  await page.locator("[data-replenishment-add]").click();
  // A tela Venda - Encomenda, aberta como compra para estoque.
  await page.waitForURL(/\/app\/new-request\/sale\?from=replenishment$/);
  await expect(page.locator("[data-request-replenishment]")).toBeVisible();
  await expect(page.locator("[data-stock-option]")).toBeChecked();
  const row = page.locator('[data-request-item="0"]');
  await choose(
    row.locator('[data-product-picker="catalog"]'),
    "product-picker",
    "boneca",
    "prod-boneca",
  );
  await expect(row.locator('[role="status"]').first()).toBeVisible();
  await row
    .locator("[data-rounds-generator] [data-generate-total]")
    // 2.825 caixas: cinco 40HC com 99,8% (a trava da ocupação, 07/12/2026).
    .fill("2825");
  await sendRequest(page);
  await page.waitForURL(/\/app\/replenishment\?opened=/);
  await expect(page.locator("[data-replenishment-opened]")).toBeVisible();
  const opened = new URL(page.url()).searchParams.get("opened");
  // Tabela padrão de pedidos (docs/ORDER_TABLES.md): a linha mostra quantos
  // itens (o produto fica na dica) e o tipo de venda da reposição.
  const openedRow = page.locator(`[data-replenishment-row="${opened}"]`);
  await expect(
    openedRow.locator("[data-replenishment-products] span"),
  ).toHaveAttribute("title", /Boneca/);
  await expect(openedRow.locator('[data-order-col="saleType"]')).toHaveText(
    "Wellmix STK",
  );
  // Do Estoque Wellmix, é só da Reposição: não aparece em Encomendas (dono,
  // 26/11/2026).
  await page.goto("/app/requests");
  await expect(page.locator("[data-request-cards]")).toBeVisible();
  await expect(page.locator(`[data-request-row="${opened}"]`)).toHaveCount(0);
});
