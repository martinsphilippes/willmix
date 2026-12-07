import { expect, test, type Page } from "@playwright/test";
import { login, png } from "./helpers";
import { walkMainPath } from "./main-path";

/*
 * Passos estacionados (conferência de 07/12/2026; docs/FLOW_MENU.md,
 * "Tabelas dos passos" e "Regras de consistência de cada tela"): o caminho
 * principal (tests/e2e/main-path.ts, o mesmo do happy-path) para o pedido em
 * Produção → Produção, Logística, Amostra, Vendas → Amostras e Ofertas e
 * Entrega → Retorno, e em cada parada confere a tela do passo com cada lado
 * pela Visão por perfil (docs/PROFILE_VIEW.md): uma linha por pedido, a ação
 * no pedido no passo com "Quem faz" (e "você registra no lugar dela" quando a
 * Wellmix lança pela outra empresa), o "Já feito", a conversa só com as
 * partes do passo e o passo fechado para quem não é dele (cliente).
 */

/** Visão por perfil do administrador ("" = a dele). */
async function asProfile(page: Page, value: string) {
  await page.goto("/app");
  const select = page
    .locator("[data-app-header] [data-profile-view-switcher] select")
    .first();
  await select.selectOption(value);
  if (value)
    await expect(page.locator("[data-profile-view-banner]")).toHaveAttribute(
      "data-profile-view-banner",
      value,
    );
  else await expect(page.locator("[data-profile-view-banner]")).toHaveCount(0);
}

/** Abre o endereço e devolve o código HTTP. */
async function statusOf(page: Page, url: string) {
  return (await page.goto(url))?.status();
}

/** As conversas do passo na coluna da direita (tipos de parte). */
async function chatParties(page: Page) {
  return page
    .locator("[data-flow-order-side] [data-step-chat]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-step-chat")));
}

test("passos estacionados: Produção, Logística, Amostra, Vendas e Retorno no padrão de cada lado", async ({
  page,
}) => {
  test.slow();
  await walkMainPath(page, {
    // Produção → Produção (mapa R1): ETD definido, antes do booking.
    production: async ({ orderId }) => {
      const step = `/app/flow/production/production/${orderId}`;
      await login(page, "admin@wellmix.com");
      await page.goto("/app/flow/production/production?tab=all");
      await expect(
        page.locator(`[data-flow-all-order="${orderId}"]`).first(),
      ).toBeVisible();
      await page.goto(step);
      await expect(page.locator("[data-production-plan]")).toBeVisible();
      // A Wellmix registra os dados da produção no lugar do fornecedor.
      await expect(page.locator("[data-production-plan]")).toContainText(
        "você registra no lugar dela",
      );
      expect(await chatParties(page)).toEqual(["supplier"]);
      // Fornecedor e cliente: a tela do passo é só da Wellmix
      // (docs/FLOW_MENU.md); o fornecedor registra pelo cartão de produção
      // do pedido.
      await asProfile(page, "role:supplier");
      expect(await statusOf(page, step)).toBe(404);
      // Cliente: o passo não é dele.
      await asProfile(page, "role:customer");
      expect(await statusOf(page, step)).toBe(404);
    },

    // Produção → Logística (R17/R18): container vazio na fábrica, do
    // fornecedor.
    logistics: async ({ orderId }) => {
      const step = `/app/flow/production/logistics/${orderId}`;
      await login(page, "admin@wellmix.com");
      await page.goto(step);
      const action = page.locator(
        '[data-step-action="open"][data-import-step="container_at_factory"]',
      );
      await expect(action).toContainText("Quem faz: Fornecedor");
      await expect(action).toContainText("você registra no lugar dela");
      expect(await chatParties(page)).toEqual(["supplier", "shipping_line"]);
      // Fornecedor: a pendência numa linha por pedido (não em "sem pedido")
      // e a ação dele no pedido no passo.
      await asProfile(page, "role:supplier");
      await page.goto("/app/flow/production/logistics");
      await expect(
        page.locator(`[data-step-order="${orderId}"]`),
      ).toBeVisible();
      await expect(page.locator("[data-flow-case]")).toHaveCount(0);
      await page
        .locator(`[data-step-order="${orderId}"] [data-step-order-open]`)
        .click();
      await page.waitForURL(new RegExp(`${step}$`));
      await expect(action.locator("form")).toBeVisible();
      await expect(action).not.toContainText("você registra no lugar dela");
      await asProfile(page, "role:customer");
      expect(await statusOf(page, step)).toBe(404);
    },

    // Produção → Amostra (R12 a R15): a retirada das amostras, do fornecedor.
    sample: async ({ orderId }) => {
      const step = `/app/flow/production/sample/${orderId}`;
      await login(page, "admin@wellmix.com");
      await page.goto(step);
      const picked = page.locator(
        '[data-step-action="open"][data-import-step="samples_picked"]',
      );
      await expect(picked).toContainText("você registra no lugar dela");
      // As próximas (envios, recebimento, devolução) esperam a retirada.
      await expect(page.locator("[data-step-actions-later]")).toBeVisible();
      expect(await chatParties(page)).toEqual(["supplier", "marketing_agency"]);
      await asProfile(page, "role:supplier");
      await page.goto("/app/flow/production/sample");
      await expect(
        page.locator(`[data-step-order="${orderId}"]`),
      ).toBeVisible();
      await expect(page.locator("[data-flow-case]")).toHaveCount(0);
      await page.goto(step);
      await expect(picked.locator("form")).toBeVisible();
      // Agência de marketing: acompanha, sem o formulário do fornecedor.
      await asProfile(page, "role:marketing_agency");
      await page.goto(step);
      await expect(picked.locator("[data-step-action-waiting]")).toBeVisible();
      await expect(picked.locator("form")).toHaveCount(0);
      await asProfile(page, "role:customer");
      expect(await statusOf(page, step)).toBe(404);
    },

    // Vendas → Amostras e Ofertas: a amostra conferida no show room e o
    // produto com as fotos reais aprovadas, ainda não oferecidos.
    sales: async ({ orderId }) => {
      await login(page, "admin@wellmix.com");
      // Fotos reais aprovadas: no passo Amostra, no "Já feito".
      await page.goto(`/app/flow/production/sample/${orderId}`);
      await expect(page.locator('[data-flow-real-media="done"]')).toBeVisible();
      // Amostras: a linha do pedido abre o pedido no passo com a ação.
      await page.goto("/app/flow/sales/samples");
      await page
        .locator(`[data-step-order="${orderId}"] [data-step-order-open]`)
        .click();
      await page.waitForURL(new RegExp(`/app/flow/sales/samples/${orderId}$`));
      const work = page.locator("[data-flow-sales-work=sample]");
      await expect(
        work.locator(`[data-flow-sales-case="${orderId}"] form`),
      ).toBeVisible();
      await expect(work).toContainText("Quem faz: Comercial / Vendas");
      await expect(
        work.locator('[data-flow-sales-done="showroom"]'),
      ).toBeVisible();
      await expect(
        page.getByText("Nada deste passo para este pedido"),
      ).toHaveCount(0);
      // Só da Wellmix: sem conversa com o fornecedor.
      expect(await chatParties(page)).toEqual([]);
      // Ofertas: produto (sem pedido) com a foto na primeira coluna e a
      // ação em "O que espera".
      await page.goto("/app/flow/sales/offers");
      const row = page.locator("[data-flow-case]").first();
      await expect(row.locator("[data-flow-case-photo]")).toBeVisible();
      await expect(row.locator("td").nth(1)).toContainText("Venda ativada");
      // Vendas (função da equipe) também abre e age.
      await asProfile(page, "fn:sales");
      await page.goto(`/app/flow/sales/samples/${orderId}`);
      await expect(
        page.locator(`[data-flow-sales-case="${orderId}"] form`),
      ).toBeVisible();
      // Os passos de Vendas não são do cliente nem do fornecedor.
      for (const profile of ["role:customer", "role:supplier"]) {
        await asProfile(page, profile);
        expect(await statusOf(page, `/app/flow/sales/samples/${orderId}`)).toBe(
          404,
        );
        expect(await statusOf(page, "/app/flow/sales/offers")).toBe(404);
      }
    },

    // Entrega → Retorno: descarga e contagem feitas na Armazenagem; falta o
    // RIC, a devolução do container e o fechamento.
    delivered: async ({ orderId }) => {
      await login(page, "admin@wellmix.com");
      const storage = `/app/flow/delivery/storage/${orderId}`;
      await page.goto(storage);
      const unloading = page.locator("form", {
        has: page.locator("[data-receiving-unloading]"),
      });
      await unloading.locator("input[name=sealNumber]").fill("MSCU1234567");
      await unloading.locator("select[name=sealIntact]").selectOption("yes");
      await unloading.locator("input[name=sealPhoto]").setInputFiles(png);
      await unloading.locator("input[name=containerPhotos]").setInputFiles(png);
      for (const box of await unloading.locator("input[name=checklist]").all())
        await box.check();
      await Promise.all([
        page.waitForLoadState("networkidle"),
        unloading.locator("[data-receiving-unloading]").click(),
      ]);
      await page.goto(storage);
      const items = page.locator("[data-receiving-item]");
      for (let i = 0; i < (await items.count()); i++) {
        const row = items.nth(i);
        const unit = row.locator("select[name^=unit_]");
        if (await unit.count()) await unit.selectOption("units");
        const expected = (await row.locator("td").nth(2).innerText()).replace(
          /\D/g,
          "",
        );
        await row.locator("input[name^=received_]").fill(expected);
      }
      await Promise.all([
        page.waitForLoadState("networkidle"),
        page.locator("[data-receiving-counts]").click(),
      ]);
      // Retorno: o pedido na lista e a ação do RIC, da transportadora, que a
      // Wellmix registra no lugar dela.
      await page.goto("/app/flow/delivery/return");
      await page
        .locator(`[data-step-order="${orderId}"] [data-step-order-open]`)
        .click();
      await page.waitForURL(
        new RegExp(`/app/flow/delivery/return/${orderId}$`),
      );
      const ric = page.locator('[data-step-action="open"]', {
        has: page.locator("input[name=ricNumber]"),
      });
      await expect(ric).toContainText("você registra no lugar dela");
      expect(await chatParties(page)).toEqual(["shipping_line", "carrier"]);
      await asProfile(page, "role:customer");
      expect(await statusOf(page, `/app/flow/delivery/return/${orderId}`)).toBe(
        404,
      );
    },
  });
});
