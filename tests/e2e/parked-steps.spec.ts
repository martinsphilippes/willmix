import { expect, test, type Page } from "./fixtures";
import { login, png, openChildRows } from "./helpers";
import { walkMainPath } from "./main-path";

/*
 * Passos estacionados (conferência de 07/12/2026; docs/FLOW_MENU.md,
 * "Tabelas dos passos" e "Regras de consistência de cada tela"): o caminho
 * principal (tests/e2e/main-path.ts, o mesmo do happy-path) para o pedido em
 * Produção → Produção, Logística, Amostra, Vendas → Amostras e Ofertas e
 * Entrega → Retorno, e em cada parada confere a tela do passo com cada lado
 * pela Visão por perfil (docs/PROFILE_VIEW.md): uma linha por pedido, a ação
 * no pedido no passo com "Quem faz" (o que é do parceiro, a Wellmix só
 * acompanha; docs/ACCESS.md), o "Já feito", a conversa só com as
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
  // Produtos sem oferta do pedido em Vendas → Ofertas antes da oferta do
  // caminho principal (gravada no pedido no passo; dono, 08/12/2026).
  let offersBefore = 0;
  await walkMainPath(page, {
    // Produção → Produção (mapa R1): depois da inspeção, junto com o booking.
    production: async ({ orderId }) => {
      const step = `/app/flow/production/production/${orderId}`;
      await login(page, "admin@wellmix.com");
      await page.goto("/app/flow/production/production?tab=all");
      await openChildRows(page);
      const row = page.locator(`[data-flow-all-order="${orderId}"]`).first();
      await expect(row).toBeVisible();
      // Decisão 6 (dono, 08/12/2026): o próximo acompanhamento na linha,
      // como informação; não é pendência antes do dia (a aba Pendências e o
      // menu não contam este pedido).
      await expect(row.locator("[data-flow-all-open]")).toContainText(
        /Próximo acompanhamento em \d{2}\/\d{2}/,
      );
      await page.goto("/app/flow/production/production?tab=pending");
      await expect(page.locator(`[data-step-order="${orderId}"]`)).toHaveCount(
        0,
      );
      await page.goto(step);
      // Os dados da produção são só do fornecedor (dono, 02/01/2027): a
      // Wellmix acompanha.
      await expect(page.locator("[data-production-plan] form")).toHaveCount(0);
      expect(await chatParties(page)).toEqual(["supplier"]);
      // Decisão 1 (dono, 08/12/2026; mapa R1 forn:R): o fornecedor abre
      // Produção → Produção, só com os pedidos dele, e registra pelo mesmo
      // formulário do cartão de produção, sem o "no lugar dela".
      await asProfile(page, "role:supplier");
      expect(await statusOf(page, step)).toBe(200);
      await expect(page.locator("[data-production-plan] form")).toBeVisible();
      await expect(page.locator("[data-production-plan]")).not.toContainText(
        "você registra no lugar dela",
      );
      // Cliente: o passo não é dele.
      await asProfile(page, "role:customer");
      expect(await statusOf(page, step)).toBe(404);
      expect(
        await statusOf(page, `/app/flow/production/pre-production/${orderId}`),
      ).toBe(404);
      // O fornecedor do pedido, com o login dele: o passo no menu, o pedido
      // em "Todos no passo" com o próximo acompanhamento e a mudança do ETD
      // com o motivo (fica no histórico do ETD).
      await login(page, "supplier.a@china.com");
      await page.goto("/app/flow/production/production?tab=all");
      await openChildRows(page);
      await expect(
        page.locator('[data-nav-link="/app/flow/production/production"]'),
      ).not.toHaveCount(0);
      const mine = page.locator(`[data-flow-all-order="${orderId}"]`).first();
      await expect(mine).toBeVisible();
      // Pedido → Pedidos (dono, 17/12/2026): o fornecedor vê os pedidos dele
      // em andamento, mesmo sem nada aberto dele no passo, e /app/orders
      // leva para lá.
      await page.goto("/app/orders");
      await expect(page).toHaveURL(/\/app\/flow\/order\/orders\?tab=list$/);
      await expect(page.locator("[data-all-orders-row]").first()).toBeVisible();
      await page.goto("/app/flow/order/orders");
      await openChildRows(page);
      await expect(
        page.locator(`[data-flow-all-order="${orderId}"]`).first(),
      ).toBeVisible();
      await page.goto("/app/flow/production/production?tab=all");
      await openChildRows(page);
      // O login do fornecedor abre o portal em chinês ("下次跟进：DD/MM").
      await expect(mine.locator("[data-flow-all-open]")).toContainText(
        /(Próximo acompanhamento em |下次跟进：)\d{2}\/\d{2}/,
      );
      await page.goto(step);
      // Mudar o ETD é um pedido à Diretoria de compras (dono, 23/12/2026).
      const plan = page.locator("[data-etd-request]");
      const etd = page.locator("[data-production-etd]");
      const next = new Date(
        Date.parse(`${await etd.inputValue()}T12:00:00Z`) + 2 * 86_400_000,
      )
        .toISOString()
        .slice(0, 10);
      await expect(etd).toBeDisabled();
      await plan.locator("input[name=etd]").fill(next);
      await plan.locator("input[name=etdReason]").fill("Atraso no material");
      await Promise.all([
        page.waitForURL(/saved=1/),
        plan.locator("button[type=submit]").click(),
      ]);
      expect(page.url()).not.toContain("error=");
      expect(page.url()).toContain(step);
      await expect(page.locator("[data-production-data]")).toBeVisible();
      await expect(page.locator("[data-etd-pending]")).toBeVisible();
      await login(page, "admin@wellmix.com");
      await page.goto(step);
      await page.locator("[data-etd-decide] button[value=approve]").click();
      await page.waitForURL(/saved=1/);
      await expect(page.locator("[data-etd-pending]")).toHaveCount(0);
      await expect(page.getByText("Atraso no material").first()).toBeAttached();
      // Fornecedor B: o pedido não é dele.
      await login(page, "supplier.b@china.com");
      expect(await statusOf(page, step)).toBe(404);
      await page.goto("/app/flow/production/production?tab=all");
      await openChildRows(page);
      await expect(
        page.locator(`[data-flow-all-order="${orderId}"]`),
      ).toHaveCount(0);
    },

    // Produção → Carregamento: container vazio no local de carga, do
    // fornecedor (a Logística da Produção saiu; dono, 28/12/2026).
    loading: async ({ orderId }) => {
      const step = `/app/flow/production/loading/${orderId}`;
      await login(page, "admin@wellmix.com");
      // O endereço antigo leva ao Carregamento.
      await page.goto(`/app/flow/production/logistics/${orderId}`);
      await page.waitForURL(new RegExp(`${step}$`));
      const action = page.locator(
        '[data-step-action="open"][data-import-step="container_at_factory"]',
      );
      await expect(action).toContainText("Quem faz: Fornecedor");
      // O passo é do fornecedor: a Wellmix só acompanha (dono, 02/01/2027).
      await expect(action).toContainText("Aguardando Fornecedor");
      await expect(action.locator("form")).toHaveCount(0);
      expect(await chatParties(page)).toEqual(["supplier", "logistics"]);
      // Fornecedor: a pendência numa linha por pedido (não em "sem pedido")
      // e a ação dele no pedido no passo.
      await asProfile(page, "role:supplier");
      await page.goto("/app/flow/production/loading");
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

    // Produção → Amostra: o pedido de amostra, do fornecedor; a entrega nunca
    // está aqui (dono, 23/12/2026).
    sample: async ({ orderId, brazil }) => {
      const step = `/app/flow/production/sample/${brazil.id}`;
      await login(page, "admin@wellmix.com");
      await page.goto(step);
      await expect(page.locator("[data-step-product]").first()).toBeVisible();
      expect(await chatParties(page)).toEqual(["supplier", "marketing_agency"]);
      await asProfile(page, "role:supplier");
      await page.goto("/app/flow/production/sample");
      await openChildRows(page);
      await expect(
        page.locator(`[data-step-order="${brazil.id}"]`),
      ).not.toHaveCount(0);
      await expect(page.locator(`[data-step-order="${orderId}"]`)).toHaveCount(
        0,
      );
      await expect(page.locator("[data-flow-case]")).toHaveCount(0);
      await page.goto(step);
      await expect(page.locator("[data-shipping-pickup]")).toBeVisible();
      // Agência de marketing: acompanha, sem o formulário do fornecedor.
      await asProfile(page, "role:marketing_agency");
      await page.goto(step);
      await expect(page.locator("[data-shipping-pickup]")).toHaveCount(0);
      await asProfile(page, "role:customer");
      expect(await statusOf(page, step)).toBe(404);
    },

    // Vendas → Amostras e Ofertas: a amostra conferida no show room e o
    // produto com as fotos reais aprovadas, ainda não oferecidos.
    sales: async ({ brazil, china }) => {
      await login(page, "admin@wellmix.com");
      // Fotos reais aprovadas: no passo Amostra, no "Já feito".
      await page.goto(`/app/flow/production/sample/${china.id}`);
      await expect(page.locator('[data-flow-real-media="done"]')).toBeVisible();
      // Amostras: a linha do pedido abre o pedido no passo com a ação.
      await page.goto("/app/flow/sales/samples");
      await page
        .locator(`[data-step-order="${brazil.id}"] [data-step-order-open]`)
        .click();
      await page.waitForURL(
        new RegExp(`/app/flow/sales/samples/${brazil.id}$`),
      );
      const work = page.locator("[data-flow-sales-work=sample]");
      await expect(
        work.locator(`[data-flow-sales-case="${brazil.id}"] form`),
      ).toBeVisible();
      await expect(work).toContainText("Quem faz: Comercial");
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
      await page.goto(`/app/flow/sales/samples/${brazil.id}`);
      await expect(
        page.locator(`[data-flow-sales-case="${brazil.id}"] form`),
      ).toBeVisible();
      // Os passos de Vendas não são do cliente nem do fornecedor.
      for (const profile of ["role:customer", "role:supplier"]) {
        await asProfile(page, profile);
        expect(
          await statusOf(page, `/app/flow/sales/samples/${brazil.id}`),
        ).toBe(404);
        expect(await statusOf(page, "/app/flow/sales/offers")).toBe(404);
        expect(await statusOf(page, `/app/flow/sales/sale/${brazil.id}`)).toBe(
          404,
        );
      }
      await asProfile(page, "");
      // Decisão 5 (dono, 08/12/2026): sem o "oferecer a amostra" embaixo da
      // lista; a linha leva ao pedido no passo.
      await page.goto("/app/flow/sales/samples");
      await expect(
        page.locator(`[data-step-order="${brazil.id}"] [data-step-order-open]`),
      ).toHaveAttribute("href", `/app/flow/sales/samples/${brazil.id}`);
      await expect(page.locator("[data-flow-sales-case]")).toHaveCount(0);
      await expect(page.locator("[data-flow-sales-submit]")).toHaveCount(0);
      // Decisão 4b: "Todos no passo" de Amostras e Ofertas conta o pedido
      // enquanto há produto em aberto, com quantos. Segunda rodada (dono,
      // 08/12/2026): singular e plural de verdade, sem "produto(s)".
      const wording = {
        samples: /^1 amostra a oferecer$|^\d+ amostras a oferecer$/,
        offers: /^1 produto sem oferta$|^\d+ produtos sem oferta$/,
      };
      for (const key of ["samples", "offers"] as const) {
        await page.goto(`/app/flow/sales/${key}?tab=all`);
        await openChildRows(page);
        const row = page.locator(
          `[data-flow-all-order="${key === "samples" ? brazil.id : china.id}"]`,
        );
        await expect(row).toBeVisible();
        await expect(row.locator("[data-flow-all-open-products]")).toHaveText(
          /^[1-9]\d*$/,
        );
        const open = row.locator("[data-flow-all-open]");
        await expect(open).toHaveText(wording[key]);
        await expect(open).not.toContainText("(s)");
        if (key === "offers")
          offersBefore = Number(
            (await open.innerText()).match(/^\d+/)?.[0] ?? 0,
          );
      }
      // A aba Pendências de Amostras: a contagem de verdade (antes, "1
      // pedido(s) · 0 produto(s)": a amostra não traz itens por produto).
      await page.goto("/app/flow/sales/samples");
      const summary = page.locator("[data-step-orders-count]");
      await expect(summary).toHaveText(
        /^\d+ pedidos? · (1 amostra|\d+ amostras) a oferecer$/,
      );
      await expect(summary).not.toContainText("(s)");
      // Ofertas pela lista (dono, 09/12/2026, ponto 5): cada produto sem
      // oferta tem o campo "Pedido", com "Qualquer pedido" e os pedidos que
      // têm o produto; este pedido está entre eles.
      await page.goto("/app/flow/sales/offers");
      const listOrder = page.locator(
        "[data-flow-sales=product] [data-flow-sales-case] [data-flow-sales-order]",
      );
      await expect(listOrder).not.toHaveCount(0);
      await expect(
        page.locator(
          `[data-flow-sales=product] [data-flow-sales-order] option[value="${china.id}"]`,
        ),
      ).not.toHaveCount(0);
      // Ofertas: o pedido no passo tem o registro de cada produto.
      await page.goto(`/app/flow/sales/offers/${china.id}`);
      await expect(
        page.locator(
          "[data-flow-sales-work=offer] [data-flow-sales-case] form",
        ),
      ).not.toHaveCount(0);
    },

    // Entrega → Retorno: descarga e contagem feitas na Armazenagem; falta o
    // RIC, a devolução do container e o fechamento.
    delivered: async ({ orderId, brazil, china }) => {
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
      // Retorno: o pedido na lista e a ação do RIC, que o recebimento da
      // Wellmix registra.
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
      await expect(ric).not.toContainText("o pedido não tem esse parceiro");
      expect(await chatParties(page)).toEqual(["logistics", "carrier"]);
      // Decisão 4a (dono, 08/12/2026): o pedido encerrado segue em "Todos no
      // passo" do Retorno enquanto o recebimento (RIC, devolução) está aberto,
      // com o selo "Encerrado" (segunda rodada) na linha e no pedido no passo.
      await page.goto("/app/flow/delivery/return?tab=all");
      await openChildRows(page);
      const closedRow = page.locator(`[data-flow-all-order="${orderId}"]`);
      await expect(closedRow).toBeVisible();
      await expect(closedRow.locator("[data-flow-all-closed]")).toHaveText(
        "Encerrado",
      );
      await page.goto(`/app/flow/delivery/return/${orderId}`);
      await expect(page.locator("[data-flow-order-closed]")).toHaveText(
        "Encerrado",
      );
      // Ofertas pelo pedido (segunda rodada): a oferta do caminho principal,
      // gravada no pedido no passo, fica ligada ao pedido; o pedido mostra a
      // quem o produto foi oferecido e o "faltam N" conta um produto a menos.
      await page.goto(`/app/flow/sales/offers/${china.id}`);
      await expect(
        page.locator('[data-flow-sales-offer-link="order"]', {
          hasText: "Rede Exemplo E2E",
        }),
      ).toBeVisible();
      await page.goto("/app/flow/sales/offers?tab=all");
      await openChildRows(page);
      const offersRow = page.locator(`[data-flow-all-order="${china.id}"]`);
      if (offersBefore <= 1) await expect(offersRow).toHaveCount(0);
      else
        await expect(offersRow.locator("[data-flow-all-open]")).toHaveText(
          offersBefore - 1 === 1
            ? "1 produto sem oferta"
            : `${offersBefore - 1} produtos sem oferta`,
        );
      await asProfile(page, "role:customer");
      expect(await statusOf(page, `/app/flow/delivery/return/${orderId}`)).toBe(
        404,
      );
      await asProfile(page, "");

      // Decisão 2 (dono, 08/12/2026; mapa V7/V8): a ordem de venda aberta
      // com a mercadoria do pedido fica em Vendas → Venda até a entrega ser
      // agendada com o cliente. A amostra oferecida (caminho principal) fecha
      // com o cliente: nasce a ordem de venda em rascunho.
      await page.goto("/app/flow/sales/samples");
      const offer = page
        .locator("[data-flow-sales-offer]", { hasText: `#${brazil.number}` })
        .filter({ has: page.locator("[data-offer-decide]") })
        .first();
      await offer.locator("[data-party-picker-input]").fill("loja");
      await offer
        .locator('[data-party-picker-option="cliente-joao"]')
        .first()
        .click();
      await offer.locator("input[name=quantity]").fill("2");
      await Promise.all([
        page.waitForURL(/\/app\/sales-orders\/[^/?]+\?created=1/),
        offer.locator("[data-offer-closed]").click(),
      ]);
      // Decisão A (segunda rodada): o preço que já está na ordem de venda
      // só se confere no agendamento, sem campo.
      await page.locator("input[name=unitPrice_0]").fill("12,50");
      await Promise.all([
        page.waitForURL(/saved=1/),
        page.locator("[data-sales-order-save]").click(),
      ]);
      // Pendências e "Todos no passo": a linha do pedido, com os produtos.
      const sale = `/app/flow/sales/sale/${brazil.id}`;
      await page.goto("/app/flow/sales/sale");
      await expect(
        page.locator(`[data-step-order="${brazil.id}"] [data-step-order-open]`),
      ).toHaveAttribute("href", sale);
      await expect(page.locator("[data-step-orders-count]")).toHaveText(
        /^\d+ pedidos? · (1 ordem|\d+ ordens) de venda a agendar$/,
      );
      await page.goto("/app/flow/sales/sale?tab=all");
      await openChildRows(page);
      const saleRow = page.locator(`[data-flow-all-order="${brazil.id}"]`);
      await expect(saleRow.locator("[data-flow-all-open-products]")).toHaveText(
        /^[1-9]\d*$/,
      );
      // Uma ordem de venda deste pedido: "1 ordem de venda a agendar".
      await expect(saleRow.locator("[data-flow-all-open]")).toHaveText(
        "1 ordem de venda a agendar",
      );
      // No pedido no passo: agendar a entrega (preço, dia e janela) confirma
      // a ordem, que vai para a agenda e sai do passo.
      await page.goto(sale);
      expect(await chatParties(page)).toEqual([]);
      const block = page.locator("[data-flow-sales-sale]").first();
      await expect(block).toContainText("Quem faz: Comercial");
      await expect(
        block.locator("[data-flow-sales-sale-price-fixed]").first(),
      ).toContainText("12,50");
      for (const price of await block
        .locator("[data-flow-sales-sale-price]")
        .all())
        await price.fill("10,00");
      await block.locator("[data-flow-sales-sale-date]").fill("2027-01-15");
      await block.locator("input[name=deliveryWindow]").fill("Manhã");
      await Promise.all([
        page.waitForURL(/scheduled=1/),
        block.locator("[data-flow-sales-sale-submit]").click(),
      ]);
      await expect(
        page.locator("[data-flow-sales-sale-scheduled]"),
      ).toBeVisible();
      await expect(
        page.locator('[data-flow-sales-done="sale"]').first(),
      ).toBeVisible();
      await expect(page.locator("[data-flow-sales-sale]")).toHaveCount(0);
      await page.goto("/app/flow/sales/sale");
      await expect(
        page.locator(`[data-step-order="${brazil.id}"]`),
      ).toHaveCount(0);
      for (const profile of ["role:customer", "role:supplier"]) {
        await asProfile(page, profile);
        expect(await statusOf(page, sale)).toBe(404);
      }
    },
  });
});
