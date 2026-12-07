import { expect, test } from "@playwright/test";
import {
  clickPastOccupancyGate,
  gotoProduct,
  login,
  openSettingsTab,
  png,
} from "./helpers";
import { walkMainPath } from "./main-path";

test("booking → seleção → solicitação ao fornecedor → produto → pedido de compra → raias → contrato → pagamento → inspeção → embarque → desembaraço → transporte → entrega", async ({
  page,
}) => {
  // Caminho inteiro, do Booking à entrega (tests/e2e/main-path.ts).
  test.slow();
  await walkMainPath(page);
});

test("vários produtos numa solicitação: cada um vira uma solicitação do mesmo lote", async ({
  page,
}) => {
  await login(page, "joao@lojista.com");
  await page.goto("/app/requests/new");
  // Produto escolhido pela busca (nome ou código); a ficha vem do servidor
  // e preenche a linha antes de a descrição ser trocada.
  const product = page.locator(
    '[data-request-item="0"] [data-product-picker="catalog"]',
  );
  await product.locator("[data-product-picker-input]").fill("jarra");
  await product.locator('[data-product-picker-option="prod-jarra"]').click();
  await expect(
    page.locator('[data-request-item="0"] [role="status"]'),
  ).toBeVisible();
  // Produto do catálogo: Produto (Nome), Descrição e Especificação saíram
  // da tela (dono, 16/11/2026); os textos da ficha vão escondidos.
  await expect(
    page.locator('[data-request-item="0"] [data-request-product-locked]'),
  ).toHaveCount(0);
  await expect(page.locator('textarea[name="p0.description"]')).toHaveCount(0);
  await expect(page.locator('input[name="p0.description"]')).toHaveAttribute(
    "type",
    "hidden",
  );
  // Programação do pedido (dono, 15/11/2026): 3 programações a cada 30
  // dias, as mesmas datas para os dois produtos. A jarra não tem caixa
  // master no cadastro: as peças de cada data se digitam (334 + 333 + 340 =
  // 1.007) e a quantidade acompanha.
  const planCount = page.locator("[data-order-plan-count]");
  await planCount.fill("3");
  await planCount.blur();
  await page.click('[data-order-plan-interval="30"]');
  await expect(
    page.locator('[data-request-item="0"] [data-schedule-item]'),
  ).toHaveCount(3);
  await page.fill('input[name="p0.schedule.qty.1"]', "334");
  await page.fill('input[name="p0.schedule.qty.2"]', "333");
  await page.fill('input[name="p0.schedule.qty.3"]', "340");
  await expect(
    page.locator('[data-request-item="0"] [data-schedule-total]'),
  ).toContainText("1.007");
  await expect(page.locator('input[name="p0.quantity"]')).toHaveValue("1007");
  await page.click("[data-add-request-item]");
  // O produto anterior se recolhe na tabela "Produtos no pedido", abaixo da
  // ficha nova (dono, 16/11/2026), completo e com a quantidade.
  await expect(page.locator('[data-request-item="0"]')).toBeHidden();
  const row0 = page.locator('[data-request-items-row="0"]');
  await expect(row0).toHaveAttribute(
    "data-request-items-row-state",
    "complete",
  );
  await expect(row0).toContainText("1.007");
  // Abre e recolhe de novo pela tabela.
  await page.click('[data-request-items-expand="0"]');
  await expect(page.locator('[data-request-item="0"]')).toBeVisible();
  await page.click('[data-request-item-collapse="0"]');
  await expect(page.locator('[data-request-item="0"]')).toBeHidden();
  await page.check('[data-request-item="1"] input[name="p1.sourcingDemand"]');
  // Fora do catálogo: os textos se digitam, como sempre.
  await page.fill('input[name="p1.productName"]', "Copo de vidro");
  await page.fill('textarea[name="p1.description"]', "Copo de vidro 300 ml");
  await expect(
    page.locator('[data-request-item="1"] [data-schedule-item]'),
  ).toHaveCount(3);
  await page.fill('input[name="p1.schedule.qty.1"]', "100");
  await page.fill('input[name="p1.schedule.qty.2"]', "50");
  await page.fill('input[name="p1.schedule.qty.3"]', "50");
  await expect(page.locator('input[name="p1.quantity"]')).toHaveValue("200");
  // Terceira linha adicionada (as duas de antes se recolhem) e removida:
  // não vira solicitação. A linha nova, vazia, fica marcada incompleta.
  await page.click("[data-add-request-item]");
  await expect(page.locator('[data-request-items-row="1"]')).toHaveAttribute(
    "data-request-items-row-state",
    "complete",
  );
  await expect(
    page.locator('[data-request-item="2"] [data-request-items-incomplete]'),
  ).toBeVisible();
  await page.getByRole("button", { name: /Remover: Produto 3/ }).click();
  await page.getByRole("button", { name: /enviar|send/i }).click();
  // O lote abre numa página só, com os dois produtos dentro.
  await page.waitForURL(/\/app\/requests\/batch\/[^?]+\?created=2$/);
  const batchUrl = page.url().replace(/\?.*$/, "");
  await expect(page.locator("[data-batch-created]")).toBeVisible();
  await expect(page.locator("[data-batch-item]")).toHaveCount(2);
  // O lote nasce com um número (o mesmo para os dois produtos).
  await expect(page.locator("h1")).toContainText(/nº \d+ · 2 produtos/);
  // Na lista, o lote é uma linha só, que leva à página do lote.
  await page.goto("/app/requests");
  const batchPath = new URL(batchUrl).pathname;
  const batchRow = page.locator(`[data-batch-row]:has(a[href="${batchPath}"])`);
  await expect(batchRow).toHaveCount(1);
  await expect(batchRow.locator("[data-request-number]")).toHaveText(/^\d+$/);
  // Lista no nível do pedido (dono, 18/11/2026): a contagem de produtos,
  // sem os nomes; eles ficam na página do pedido.
  await expect(batchRow.locator("[data-request-products]")).toHaveText("2");
  await batchRow.getByRole("link", { name: /Abrir|Open|打开/ }).click();
  await page.waitForURL(batchUrl);
  // Cada solicitação mostra a outra do lote.
  await page
    .locator(
      "[data-batch-item]:has-text('Copo de vidro') a[href^='/app/requests/']",
    )
    .first()
    .click();
  await page.waitForURL(/\/app\/requests\/(?!new)[^/?]+$/);
  await expect(page.locator("[data-batch-siblings]")).toContainText(
    "Jarra de vidro",
  );
  // A Jarra guarda a programação: 3 entregas, total 1.007.
  await page.locator("[data-batch-siblings] a").first().click();
  await page.waitForURL(/\/app\/requests\/(?!new)[^/?]+$/);
  await expect(page.locator("[data-request-schedule-table]")).toContainText(
    "1.007",
  );
});

test("ficha pela foto do quadro: preenche e a Wellmix decide a divergência", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  // IA em modo de exemplo (mock): o quadro de exemplo tem MOQ, caixa e material.
  await openSettingsTab(page, "ia");
  const mode = page.locator('select[name="aiMode"]');
  await mode.selectOption("MOCK");
  await mode.evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  // A ficha mestre da piscina, gravada com o incoterm FOB, leva também o
  // fornecedor, o material, o MOQ e a caixa do cadastro: o quadro de
  // exemplo diverge deles (e só preenche o que está vazio). Sem ficha
  // gravada, a leitura só preencheria. A jarra fica de fora: a leitura
  // gravaria nela o MOQ de exemplo, e outro teste pede a jarra abaixo dele.
  await gotoProduct(page, "prod-piscina");
  // A ficha vem em blocos, um por vez: abre todos.
  const one = page.locator("button[data-sheet-sections-mode=one]");
  if (await one.count()) await one.click();
  await expect(
    page.locator("button[data-sheet-sections-mode=all]"),
  ).toBeVisible();
  await page
    .locator('#product-sheet-form select[name="incoterm"]')
    .selectOption("FOB");
  await Promise.all([
    page.waitForURL(/[?&]sheet=(partial|complete)/),
    page
      .locator("#product-sheet-form")
      .getByRole("button", { name: /Salvar ficha mestre/ })
      .click(),
  ]);
  await gotoProduct(page, "prod-piscina");
  const board = page.locator('[data-sheet-board="product"]');
  // Um toque: escolhida a foto, a leitura começa sozinha.
  await board.locator('input[name="photo"]').setInputFiles(png);
  await page.waitForURL(/[?&]board=\d+-\d+/);
  await expect(page.locator("[data-board-done]")).toBeVisible();
  await expect(page.locator("[data-board-photo]")).toBeVisible();
  const list = page.locator("[data-board-divergences]");
  // O quadro de exemplo diverge da ficha mestre (fornecedor, material, MOQ).
  await expect(list).toBeVisible();
  const before = Number(await list.getAttribute("data-board-divergences"));
  const first = list.locator("[data-board-divergence]").first();
  await first
    .getByRole("button", {
      name: /Vale o da ficha|Sheet is right|以采购单为准/,
    })
    .click();
  await page.waitForURL(/[?&]board=resolved/);
  await expect(page.locator("[data-board-resolved]")).toBeVisible();
  if (before > 1)
    await expect(page.locator("[data-board-divergences]")).toHaveAttribute(
      "data-board-divergences",
      String(before - 1),
    );
  else await expect(page.locator("[data-board-ok]")).toBeVisible();
});

test("vitrine: busca, página do produto, carrinho e pedido de orçamento", async ({
  page,
}) => {
  await login(page, "joao@lojista.com");
  // Carrinho vazio para começar (o banco do E2E pode vir de outra rodada).
  await page.goto("/app/explore/cart");
  const leftovers = page.locator("[data-cart-remove]");
  while ((await leftovers.count()) > 0) {
    const before = await leftovers.count();
    await leftovers.first().click();
    await expect(leftovers).toHaveCount(before - 1);
  }
  await page.goto("/app");
  await page.waitForURL(/\/app\/explore$/);
  await expect(
    page.locator('[data-explore-product="prod-panela"]'),
  ).toBeVisible();
  // Nada do fornecedor nem do preço de compra na vitrine do cliente.
  await expect(page.locator("[data-explore]")).not.toContainText("Shenzhen");
  await expect(page.locator("[data-explore-missing]")).toHaveCount(0);

  // Busca sem acento e sem maiúscula.
  await page.fill("[data-explore-search]", "PANELAS");
  await page.keyboard.press("Enter");
  await page.waitForURL(/[?&]q=PANELAS/);
  await expect(page.locator("[data-explore-product]")).toHaveCount(1);

  // Página do produto: quantidade e personalização, depois o carrinho.
  await page.locator('[data-explore-product="prod-panela"] a').first().click();
  await page.waitForURL(/\/app\/explore\/prod-panela/);
  await expect(page.locator("h1")).toContainText("Jogo de panelas");
  await page.fill("[data-quantity-input]", "300");
  // Abaixo do pedido mínimo (500): avisa enquanto digita (ao sair do campo,
  // voltaria ao mínimo); aqui corrigimos para 600 antes de sair.
  await expect(page.locator("[data-below-moq]")).toBeVisible();
  await page.fill("[data-quantity-input]", "600");
  await expect(page.locator("[data-below-moq]")).toHaveCount(0);
  await page.fill("#explore-notes", "Logo da loja na caixa");
  await page.locator("[data-explore-add-detail]").click();
  await page.waitForURL(/[?&]added=prod-panela/);
  await expect(page.locator("[data-explore-added]")).toBeVisible();
  await expect(page.locator("[data-explore-cart-link]")).toHaveAttribute(
    "data-explore-cart-link",
    "1",
  );

  // Direto do card da vitrine: o botão diz a quantidade (pedido mínimo) e o
  // card mostra "No carrinho" no lugar (a tela volta para ele).
  await page.goto("/app/explore");
  await expect(page.locator('[data-explore-add="prod-boneca"]')).toContainText(
    "2.000 un",
  );
  await page.locator('[data-explore-add="prod-boneca"]').click();
  await page.waitForURL(/[?&]added=prod-boneca/);
  await expect(
    page.locator('[data-explore-in-cart="prod-boneca"]'),
  ).toBeVisible();
  await expect(page.locator("[data-explore-cart-link]")).toHaveAttribute(
    "data-explore-cart-link",
    "2",
  );

  // Carrinho: muda a quantidade e envia para orçamento.
  await page.goto("/app/explore/cart");
  await expect(page.locator("[data-cart-line]")).toHaveCount(2);
  // As observações do envio, já digitadas, ficam ao mudar um item.
  await page.fill("[data-cart-notes]", "Entrega em Curitiba");
  await page.fill('[data-cart-quantity="prod-boneca"]', "2500");
  await page.locator('[data-cart-update="prod-boneca"]').click();
  await expect(page.locator('[data-cart-line="prod-boneca"]')).toHaveAttribute(
    "data-cart-qty",
    "2500",
  );
  // Sair do campo já grava (sem precisar de "Atualizar"). A encomenda enche
  // o container (dono, 07/12/2026): 53 caixas da boneca (6,37 m³) e 735 da
  // panela (61,25 m³) dão 99,4% do 40HC.
  await page.fill('[data-cart-quantity="prod-panela"]', "2940");
  await page.locator("[data-cart-notes]").click();
  await expect(page.locator('[data-cart-line="prod-panela"]')).toHaveAttribute(
    "data-cart-qty",
    "2940",
  );
  await expect(page.locator("[data-cart-notes]")).toHaveValue(
    "Entrega em Curitiba",
  );
  await page.fill("[data-cart-deadline]", "2099-12-20");
  await expect(
    page.locator(
      '[data-cart-composition] [data-container-composition="ready"]',
    ),
  ).toBeVisible();
  await clickPastOccupancyGate(page, page.locator("[data-cart-checkout]"));
  await page.waitForURL(/\/app\/requests\/batch\/.+fromCart=1/);
  await expect(page.locator("[data-batch-created]")).toContainText(
    "Pedido de orçamento enviado",
  );
  await expect(page.locator("main")).toContainText("Jogo de panelas");
  await expect(page.locator("main")).toContainText("Boneca articulada");
  await page.goto("/app/explore/cart");
  await expect(page.getByText("Seu carrinho está vazio.")).toBeVisible();

  // "Solicitar orçamento agora": só aquele produto, sem passar pelo carrinho.
  await page.goto("/app/explore/prod-piscina");
  // 566 caixas de 6 peças (0,12 m³): 99,9% do 40HC.
  await page.fill("[data-quantity-input]", "3396");
  await page.locator("[data-explore-buy-now]").click();
  // A página da solicitação, também com um produto só.
  await page.waitForURL(/\/app\/requests\/batch\/[^/]+\?created=1&fromCart=1/);
  await expect(page.locator("[data-cart-sent]")).toBeVisible();
  await expect(page.locator("[data-batch-item]")).toContainText("Piscina");

  // Wellmix vê a vitrine como o cliente, sem carrinho, e o que falta no preço.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/explore");
  await expect(page.getByText(/vitrine como o cliente vê/)).toBeVisible();
  await expect(page.locator("[data-explore-add]")).toHaveCount(0);
  await expect(
    page.locator('[data-explore-product="prod-jarra"] [data-explore-missing]'),
  ).toBeVisible();
});
