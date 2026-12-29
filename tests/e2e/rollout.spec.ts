import { expect, test, type Page } from "./fixtures";
import { login } from "./helpers";

/*
 * Go-live gradual (dono, 02/12/2026; docs/GO_LIVE.md): com a fase ligada em
 * Configurações → Fases do go-live, o fornecedor e a equipe só veem o
 * caminho do book até a criação do pedido; o administrador vê tudo.
 * Desligada, o portal volta inteiro.
 */
const nav = (page: Page, href: string) =>
  page.locator(`[data-sidebar-nav] [data-nav-link="${href}"]`);
/** Grupo do menu (fechado, os links dele não estão na página). */
const group = (page: Page, label: string) =>
  page.locator(`[data-sidebar-nav] [data-nav-group="${label}"]`);

async function setPhase(page: Page, on: boolean) {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/settings/phase");
  const active = page.locator("[data-phase-active]");
  if (on) await active.check();
  else await active.uncheck();
  await page.locator("[data-phase-save]").click();
  await expect(page.locator("[data-phase-saved]")).toBeVisible();
  await expect(page.locator("[data-phase-state]")).toHaveAttribute(
    "data-phase-state",
    on ? "on" : "off",
  );
}

test("go-live gradual: fase 1 esconde o que passa da criação do pedido", async ({
  page,
}) => {
  try {
    // A tela já vem com a fase 1 marcada: Books, Consulta, Cadastro e NCM.
    await login(page, "admin@wellmix.com");
    await page.goto("/app/settings/phase");
    for (const area of ["books", "inquiry", "productRegistration", "ncm"])
      await expect(page.locator(`[data-phase-area="${area}"]`)).toBeChecked();
    await expect(page.locator('[data-phase-area="order"]')).not.toBeChecked();
    await setPhase(page, true);

    // Administrador: tudo, como antes.
    // /app/orders leva a Pedido → Pedidos, aba Todos os pedidos (dono,
    // 17/12/2026).
    await page.goto("/app/orders");
    await expect(page).toHaveURL(/\/app\/flow\/order\/orders\?tab=list/);
    await expect(group(page, "Pedido").first()).toBeAttached();
    await expect(group(page, "Produção").first()).toBeAttached();

    // Fornecedor: Pendências, Books e Consultas; nada do pedido em diante.
    await login(page, "supplier.a@china.com");
    // O menu dele está em chinês: confere pelos grupos. Sobra um só, "Meus
    // books" (Books e Consultas); Pedido, Produção e Entrega somem.
    const groups = page.locator("[data-sidebar-nav] [data-nav-group]");
    await expect(groups).toHaveCount(1);
    await groups.first().locator("button").first().click();
    await expect(nav(page, "/app/booking").first()).toBeVisible();
    await expect(nav(page, "/app/supplier-requests").first()).toBeVisible();
    await expect(
      page.locator('[data-sidebar-nav] [data-nav-link^="/app/flow/"]'),
    ).toHaveCount(0);
    await expect(nav(page, "/app/orders")).toHaveCount(0);
    await page.goto("/app/orders");
    await expect(page).toHaveURL(/\/app\?notyet=1/);
    await expect(page.locator("[data-phase-not-yet]")).toBeVisible();
    await page.goto("/app/supplier-requests");
    await expect(page).toHaveURL(/\/app\/supplier-requests/);
    await expect(page.locator("[data-phase-not-yet]")).toHaveCount(0);

    // Analista (comprador e planner): começa pelas Pendências, vê Books e
    // Consulta, e o endereço do pedido avisa que ainda não foi liberado.
    await login(page, "operador@wellmix.com");
    await page.goto("/app");
    await expect(page).toHaveURL(/\/app\/tasks/);
    await expect(nav(page, "/app")).toHaveCount(0);
    // O grupo do Backlog fica; os do pedido em diante somem.
    await expect(group(page, "Backlog").first()).toBeAttached();
    for (const label of [
      "Pedido",
      "Produção",
      "Entrega",
      "Comercial",
      "Cadastros",
    ])
      await expect(group(page, label)).toHaveCount(0);
    await group(page, "Backlog").first().locator("button").first().click();
    await expect(nav(page, "/app/supplier-requests").first()).toBeVisible();
    await expect(nav(page, "/app/booking/selection").first()).toBeVisible();
    await expect(nav(page, "/app/purchase-strategy")).toHaveCount(0);
    await expect(nav(page, "/app/flow/new-product")).toHaveCount(0);
    await page.goto("/app/orders");
    await expect(page).toHaveURL(/\/app\/tasks\?notyet=1/);
    await expect(page.locator("[data-phase-not-yet]")).toBeVisible();
    await page.goto("/app/booking");
    await expect(page).toHaveURL(/\/app\/booking/);
    await page.goto("/app/booking/selection");
    await expect(page).toHaveURL(/\/app\/booking\/selection/);

    // Cliente: fica nas Pendências, sem a vitrine nem as encomendas.
    await login(page, "joao@lojista.com");
    await expect(page).toHaveURL(/\/app$/);
    await expect(nav(page, "/app/requests")).toHaveCount(0);
  } finally {
    await setPhase(page, false);
  }

  // Desligada: o portal volta inteiro.
  await login(page, "supplier.a@china.com");
  await expect(
    page.locator("[data-sidebar-nav] [data-nav-group]"),
  ).not.toHaveCount(1);
  // Os pedidos do fornecedor ficam em Pedido → Pedidos (dono, 17/12/2026).
  await page.goto("/app/orders");
  await expect(page).toHaveURL(/\/app\/flow\/order\/orders\?tab=list/);
});
