import { expect, test } from "./fixtures";
import { login } from "./helpers";
import { firstPurchase } from "./first-purchase";

/*
 * Pedido → Pedidos, aba "Todos os pedidos" (dono, 17/12/2026; no lugar da
 * lista antiga de /app/orders): a tabela padrão de pedidos, a mesma de
 * "Todos no passo", só com pedidos (sem solicitações), os filhos embaixo do
 * pai e a busca no endereço. O pedido é criado aqui: o teste não depende de
 * outro ter rodado antes.
 */
const TAG = `OL${Date.now().toString(36).toUpperCase()}`;

test("Todos os pedidos: tabela padrão, só pedidos e busca", async ({
  page,
}) => {
  test.slow();
  await firstPurchase(page, TAG, `Garrafa ${TAG}`);
  await login(page, "admin@wellmix.com");
  // Resumos refeitos (o formato do código pode ter mudado desde a última vez).
  await page.goto("/app/settings/summaries");
  await page.locator("[data-summaries-rebuild]").click();
  await page.waitForURL(/\/app\/settings\/summaries\?ran=1/);

  // O endereço antigo leva à aba, com o produto da lista antiga na busca.
  await page.goto("/app/orders?p=zz-produto-que-nao-existe-zz");
  await expect(page).toHaveURL(
    /\/app\/flow\/order\/orders\?tab=list&q=zz-produto-que-nao-existe-zz/,
  );
  await expect(page.locator("[data-all-orders-row]")).toHaveCount(0);

  await page.goto("/app/flow/order/orders?tab=list");
  await expect(page.locator('[data-flow-tab="list"]')).toHaveAttribute(
    "aria-current",
    "page",
  );
  const row = page.locator("[data-all-orders-row]").first();
  await expect(row).toBeVisible();
  // A tabela padrão de pedidos (docs/ORDER_TABLES.md), igual à de "Todos no
  // passo".
  const heads = await page
    .locator('[data-order-table="all-orders"] [data-order-head]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-order-head")));
  expect(heads).toEqual([
    "negotiationDate",
    "saleType",
    "status",
    "step",
    "sla",
    "completion",
    "items",
    "deliveries",
    "cbm",
    "value",
    "supplier",
    // O que vem da encomenda fica no fim (dono, 28/12/2026).
    "paymentTerm",
    "paymentMethod",
    "billing",
    "vip",
    "group",
    "customerCode",
    "customerName",
  ]);
  await expect(
    row.locator('[data-order-col="negotiationDate"]'),
  ).not.toHaveText("—");
  // Só pedidos: nenhuma linha abre uma solicitação.
  await expect(
    page.locator('[data-all-orders-row] a[href^="/app/requests"]'),
  ).toHaveCount(0);
  // O pedido abre na página dele.
  await expect(row.locator("[data-all-orders-view]")).toHaveAttribute(
    "href",
    /^\/app\/orders\/[^/?]+/,
  );

  // Busca pelo número do pedido.
  const number = (
    (await row.locator("[data-all-orders-number]").textContent()) ?? ""
  ).replace("#", "");
  expect(number).toMatch(/^\d+$/);
  await page.goto(`/app/flow/order/orders?tab=list&q=%23${number}`);
  await expect(page.locator("[data-all-orders-row]").first()).toBeVisible();
  await expect(page.locator("[data-all-orders-found]")).toBeVisible();
});
