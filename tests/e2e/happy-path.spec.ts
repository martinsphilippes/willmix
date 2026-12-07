import { expect, test, type Page, type Route } from "@playwright/test";
import {
  approveInspectionSheet,
  stepItem,
  approveMilestoneRows,
  bookingSheet,
  fillMyRequirements,
  gotoProduct,
  clickPastOccupancyGate,
  fillInquiryOrderContainer,
  importAndClose,
  testFamily,
  keepOrderTabsOpen,
  login,
  openOrder,
  openOrderFold,
  openSettingsTab,
  pdf,
  png,
  showOrderRest,
  selectAndOpenSupplierRequest,
  sendInspectionSheet,
} from "./helpers";

/** Marca única por execução: a busca acha só os itens deste teste. */
const TAG = `HP${Date.now().toString(36).toUpperCase()}`;

/**
 * Abas do pedido (dono, 06/12/2026; docs/FLOW_MENU.md, "Página do pedido"),
 * no login do despachante, no desktop, no iPad e no celular: Documentos numa
 * aba; a Certificação e o Embarque e desembaraço na aba Operação, o
 * Embarque por último. A linha da tabela e o link Documentos da
 * Certificação abrem a aba certa.
 */
async function expectOrderBlocks(page: Page, orderUrl: string) {
  const initial = page.viewportSize();
  // Aqui as abas funcionam como na tela: uma por vez.
  await page.evaluate(() => localStorage.setItem("e2e:tabs", "1"));
  for (const size of [
    { width: 1440, height: 900 },
    { width: 820, height: 1180 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto(orderUrl);
    await expect(
      page.locator('[data-tab="order-tab-documents"]'),
    ).toBeVisible();
    await expect(
      page.locator('[data-tab="order-tab-operation"]'),
    ).toBeVisible();
    // Uma aba por vez (a última aberta fica lembrada).
    await expect(page.locator("[data-tab-panel]:visible")).toHaveCount(1);
    const layout = await page.evaluate(() => {
      const ops = document.querySelector(
        '[data-tab-panel="order-tab-operation"]',
      );
      const docs = document.querySelector(
        '[data-tab-panel="order-tab-documents"] [data-order-section="order-documents"]',
      );
      const cert = document.getElementById("certification");
      const flow = document.querySelector("[data-order-import-flow]");
      if (!ops || !docs || !cert || !flow) return null;
      const follows = (a: Element, b: Element) =>
        !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return {
        certInOperation: ops.contains(cert),
        flowLastInOperation:
          ops.contains(flow) &&
          [...ops.querySelectorAll("section")].filter(
            (el) => !flow.contains(el) && follows(flow, el),
          ).length === 0,
        flowAfterCert: follows(cert, flow),
      };
    });
    expect(layout, `${size.width}×${size.height}`).toEqual({
      certInOperation: true,
      flowLastInOperation: true,
      flowAfterCert: true,
    });
    await page.locator('[data-tab="order-tab-milestones"]').click();
    // Linha "Embarque e desembaraço" da tabela: leva ao quadro no fim.
    await page
      .locator('[data-order-part="import"] [data-order-part-open="import"]')
      .click();
    await expect(page).toHaveURL(/#import-flow$/);
    await expect(page.locator("#import-flow")).toBeInViewport();
    // Link "Documentos" da Certificação: leva à tabela embaixo das etapas.
    await page
      .locator('[data-certifier-dossier] a[href="#order-documents"]')
      .click();
    await expect(page).toHaveURL(/#order-documents$/);
    await expect(
      page.locator('[data-order-section="order-documents"] h2'),
    ).toBeInViewport();
  }
  if (initial) await page.setViewportSize(initial);
  await page.evaluate(() => localStorage.removeItem("e2e:tabs"));
}

/**
 * Documentos do pedido (no lugar novo): abrir o arquivo registra
 * "Visualizado" e não confirma; confirmar a leitura é o botão.
 */
async function expectDocumentAck(page: Page, orderUrl: string) {
  await openOrder(page, orderUrl);
  const docs = page.locator('[data-order-section="order-documents"]');
  const href = await docs
    .locator("[data-order-document]", { has: page.locator("form button") })
    .first()
    .locator("a[href^='/api/files/']")
    .getAttribute("href");
  expect(href).toBeTruthy();
  expect((await page.request.get(href!)).status()).toBe(200);
  await openOrder(page, orderUrl);
  const row = docs.locator("[data-order-document]", {
    has: page.locator(`a[href="${href}"]`),
  });
  await expect(row).toContainText(/Visualizado \d{2}\/\d{2}\/\d{4}/);
  const confirm = row.getByRole("button", { name: "Confirmar leitura" });
  await expect(confirm).toBeVisible();
  await Promise.all([page.waitForLoadState("load"), confirm.click()]);
  await expect(row).toContainText("Leitura confirmada");
  await expect(
    row.getByRole("button", { name: "Confirmar leitura" }),
  ).toHaveCount(0);
}

/**
 * Contrato do pedido de compra (docs/PURCHASE_ORDER.md, seção 3): baixa o
 * PDF, assina, carimba e sobe o arquivo (sem o aceite no portal). Escolher o
 * arquivo já registra a assinatura.
 */
async function uploadSignedContract(page: Page, orderUrl: string) {
  await page.goto(`${orderUrl}/purchase-order`);
  await expect(page.locator("[data-order-sign-turn]")).toBeVisible();
  // Só o arquivo: o formulário do aceite no portal não aparece.
  await expect(page.locator("[data-order-sign-form]")).toHaveCount(0);
  await page
    .locator("[data-order-sign-file] input[type=file]")
    .setInputFiles(pdf);
  await page.waitForURL(/signed=1/);
}

/** Passo do cartão de embarque ou do container na origem: preenche e envia. */
async function sendStep(
  page: Page,
  orderUrl: string,
  anchor: "import-flow" | "container-origin" | "samples-flow" | "certification",
  key: string,
  input: { value?: string; file?: boolean; amount?: string },
) {
  await page.goto(`${orderUrl}#${anchor}`);
  await page.waitForLoadState("networkidle");
  const row = page.locator(`#${anchor}-step-${key}`);
  if (input.value !== undefined)
    await row.locator("input[name=value]").fill(input.value);
  if (input.amount !== undefined)
    await row.locator("input[name=amount]").fill(input.amount);
  if (input.file) await row.locator("input[type=file]").setInputFiles(pdf);
  await Promise.all([
    page.waitForURL(/(importStep|certStep)=submitted/),
    row.locator(`[data-import-submit="${key}"]`).click(),
  ]);
}

async function validateStep(
  page: Page,
  orderUrl: string,
  anchor: "import-flow" | "container-origin" | "samples-flow" | "certification",
  key: string,
) {
  await page.goto(`${orderUrl}#${anchor}`);
  await page.waitForLoadState("networkidle");
  await Promise.all([
    page.waitForURL(/(importStep|certStep)=validated/),
    page
      .locator(`#${anchor}-step-${key} [data-import-validate="${key}"]`)
      .click(),
  ]);
}

/** Pesos que faltarem no cadastro: o fornecedor completa no documento. */
async function fillMissingWeights(
  page: Page,
  form: ReturnType<Page["locator"]>,
) {
  for (const [prefix, value] of [
    ["pieces_", "1"],
    ["netKg_", "1"],
    ["grossKg_", "1.2"],
  ] as const) {
    const inputs = form.locator(`input[name^="${prefix}"]`);
    for (let i = 0; i < (await inputs.count()); i++)
      if (!(await inputs.nth(i).inputValue())) await inputs.nth(i).fill(value);
  }
}

test("booking → seleção → solicitação ao fornecedor → produto → pedido de compra → raias → contrato → pagamento → inspeção → embarque → desembaraço → transporte → entrega", async ({
  page,
}) => {
  // Caminho inteiro, do Booking à entrega (com o container e os documentos do embarque).
  test.slow();
  await keepOrderTabsOpen(page);
  const codeA = `${TAG}-A`;
  const codeB = `${TAG}-B`;
  const productName = `Copo de vidro ${TAG}`;

  // 0. Cliente: o início é a vitrine (Explorar); Solicitações ("Orçamentos")
  // fica em "Meus pedidos", com o atalho para nova solicitação.
  await login(page, "joao@lojista.com");
  await page.goto("/app");
  await page.waitForURL(/\/app\/explore$/);
  await expect(page.locator("[data-explore]")).toBeVisible();
  await page.goto("/app/requests");
  await expect(page.getByText("Precisa importar um produto?")).toBeVisible();
  // "Como funciona" saiu de todas as telas (pedido do dono).
  await expect(page.locator("[data-page-help]")).toHaveCount(0);

  // 1. Booking por planilha: dois fornecedores com o mesmo tipo de item.
  await login(page, "admin@wellmix.com");
  // Resumos dos pedidos ligados (docs/RESUMOS.md): daqui em diante a Control
  // Tower lê o resumo, recalculado a cada gravação dos pedidos do fluxo.
  await page.goto("/app/settings/summaries");
  await page.locator("[data-summaries-rebuild]").click();
  await page.waitForURL(/\/app\/settings\/summaries\?ran=1/);
  await expect(page.locator("[data-summaries-status]")).toBeVisible();
  // Sourcing em espera (pedido do dono): a tela guarda tudo, mostra a
  // situação e o interruptor do administrador (liga e volta para espera).
  await page.goto("/app/sourcing");
  await expect(page.locator("[data-sourcing-state=off]")).toBeVisible();
  await expect(page.locator("[data-sourcing-standby]")).toBeVisible();
  await page.locator("[data-sourcing-switch=on]").click();
  await page.waitForURL(/\/app\/sourcing\?saved=on/);
  await expect(page.locator("[data-sourcing-state=on]")).toBeVisible();
  await page.locator("[data-sourcing-switch=off]").click();
  await page.waitForURL(/\/app\/sourcing\?saved=off/);
  await expect(page.locator("[data-sourcing-state=off]")).toBeVisible();
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", codeA, `Glass cup ${TAG} 350ml`),
    "Shenzhen Supplier A",
    { family: testFamily() },
  );
  await importAndClose(
    page,
    bookingSheet("Guangzhou Supplier B", codeB, `Glass cup ${TAG} with handle`),
    "Guangzhou Supplier B",
    { family: testFamily() },
  );

  // 2. Seleção de itens: o A é o escolhido, o B a alternativa; abre a
  // solicitação ao fornecedor A.
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    TAG,
    codeA,
    codeB,
    "Caixa com a marca",
  );
  const requestId = requestUrl.split("/").pop()!;
  const itemUrl = `${requestUrl}?view=item`;

  // Overview da Cotação (antes "Produto novo") pelos books e solicitações
  // (docs/FLOW_MENU.md): a solicitação aberta está em Cotação e abre na
  // linha do tempo dela;
  // os books fechados estão na Seleção de itens.
  await page.goto("/app/flow/new-product");
  await expect(page.locator("[data-flow-kpis]")).toBeVisible();
  await expect(page.locator("[data-flow-general-block]")).toHaveCount(4);
  await expect(
    page.locator('[data-flow-entity-kind="book"]').first(),
  ).toBeVisible();
  await page.locator('[data-flow-timeline-step="negotiations"]').click();
  await page.waitForURL(/step=negotiations/);
  const npRow = page.locator(
    `[data-flow-entity="${requestId}"][data-flow-entity-kind="request"]`,
  );
  await expect(npRow.locator("[data-flow-entity-block]")).toHaveAttribute(
    "data-flow-entity-block",
    "25",
  );
  await npRow.locator("[data-flow-entity-open]").click();
  await page.waitForURL(new RegExp(`/app/supplier-requests/${requestId}`));
  await expect(
    page.locator('[data-entity-timeline-step="negotiations"]'),
  ).toHaveAttribute("data-entity-timeline-state", "current");
  await expect(
    page.locator('[data-entity-timeline-block="order"]'),
  ).toBeVisible();

  // 3. O fornecedor A responde "sim" na caixa rápida da tabela; o B não abre.
  await login(page, "supplier.a@china.com");
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-row]")).toHaveCount(1);
  // Fornecedor de verdade: embaixo do nome continua o papel, no idioma do
  // login (este lê em chinês). Os tipos que entram como ele, Trading e os
  // demais, mostram o nome do tipo.
  await expect(page.locator("[data-user-role]")).toHaveText(
    /^(Fornecedor|Supplier|供应商)$/,
  );
  await page.locator("[data-supplier-table-answer-open]").click();
  await page.fill("[data-supplier-table-answer-price-input]", "1,40");
  await page.fill("[data-supplier-table-answer-moq]", "2000");
  await page.selectOption("[data-supplier-table-answer-incoterm]", "FOB");
  await page.click("[data-supplier-table-answer=yes]");
  await page.waitForURL(/[?&]answered=1/);
  await login(page, "supplier.b@china.com");
  expect((await page.goto(requestUrl))?.status()).toBe(404);

  // 4. A Wellmix aprova a resposta e cadastra o produto vencedor.
  await login(page, "admin@wellmix.com");
  await page.goto(itemUrl);
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  // "Necessita amostragem" (dono, 27/11/2026): o padrão é desmarcado; aqui
  // a Wellmix marca, e a amostragem abre.
  await page.click("[data-sampling-need-toggle=yes]");
  await page.waitForURL(/[?&]samplingNeed=yes/);
  // Amostragem (docs/SUPPLIER_SAMPLING.md): o produto sai depois da amostra
  // aprovada; o fornecedor manda a foto da peça e a Wellmix aprova.
  await login(page, "supplier.a@china.com");
  await page.goto(itemUrl);
  await page.setInputFiles("[data-sampling-upload] input[type=file]", {
    name: "amostra.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  });
  await page.waitForURL(/[?&]sampling=file/);
  await page.click("[data-sampling-submit]");
  await page.waitForURL(/[?&]sampling=submitted/);
  await login(page, "admin@wellmix.com");
  await page.goto(itemUrl);
  await page.click("[data-sampling-review=approve]");
  await page.waitForURL(/[?&]sampling=approved/);
  // Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
  // cadastro fica na tela própria; a busca no catálogo fica nela.
  await page.goto(`/app/product-registration/${requestId}`);
  await page.fill("[data-request-product-search=pq]", "garrafa");
  await page.press("[data-request-product-search=pq]", "Enter");
  await page.waitForURL(/[?&]pq=garrafa/);
  expect(page.url()).toContain(`/app/product-registration/${requestId}`);
  await page.fill("[data-request-product-name]", productName);
  // Brinquedos exige Inmetro (mapa do processo, P6): o pedido terá o
  // certificado e a arte final com o selo.
  await page.selectOption("[data-request-product-line]", "linha-brinquedos");
  await page.click("[data-request-product-create]");
  await page.waitForURL(/[?&]product=created/);

  // 5. Gerar pedido (dono, 18/11/2026): a solicitação encerrada fica na aba
  // "Encerradas", com o botão quando todos os produtos estão cadastrados.
  await page.goto("/app/supplier-requests");
  await expect(
    page.locator(`[data-supplier-request-row="${requestId}"]`),
  ).toHaveCount(0);
  await page.locator('[data-supplier-request-tab="closed"]').click();
  await page.waitForURL(/[?&]tab=closed/);
  // O pedido só nasce pela tela de criação do pedido (dono, 01/12/2026;
  // docs/INQUIRY_ORDER.md, seção 8): o botão da linha leva até ela.
  await page.locator(`[data-request-to-order="${requestId}"]`).click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\/order$/);
  await expect(
    page.locator(
      `[data-inquiry-order-line="${requestId}"] input[type=checkbox]`,
    ),
  ).toBeChecked();
  // Ocupação mínima para criar o pedido (docs/INQUIRY_ORDER.md, seção 14).
  await fillInquiryOrderContainer(page, requestId);
  await clickPastOccupancyGate(
    page,
    page.locator("[data-inquiry-order-submit]"),
  );
  await page.waitForURL(/[?&]created=/);
  await page
    .locator("[data-inquiry-order-created]")
    .getByRole("link", { name: "Abrir o pedido" })
    .click();
  await page.waitForURL(/\/app\/orders\/[^/?]+$/);
  const orderUrl = page.url().split("?")[0];
  const orderNumber = (
    await page
      .getByText(/Pedido #\d+/)
      .first()
      .textContent()
  )?.match(/#(\d+)/)?.[1];
  expect(orderNumber).toBeTruthy();
  // Sem a lista dos produtos abaixo do título (dono, 27/11/2026): o
  // subtítulo do pedido só tem os selos; o produto fica na tabela de itens.
  const orderSubtitle = page
    .locator("h1", { hasText: `Pedido #${orderNumber}` })
    .locator("xpath=following-sibling::div[1]");
  await expect(orderSubtitle).toBeVisible();
  await expect(orderSubtitle).not.toContainText(productName);
  await expect(
    // Fase 5e: o selo do pedido mostra o marco atual (não a etapa).
    page.getByText("1. Pedido novo").first(),
  ).toBeVisible();
  // Wellmix (fase 3, docs/MILESTONES.md): a linha do tempo dos 16 marcos no
  // lugar da tabela "Etapas do pedido" (que não aparece mais para ela).
  await expect(page.locator("[data-milestone]")).toHaveCount(16);
  await expect(
    page.locator('[data-milestone="new-order"] [data-milestone-name]'),
  ).toHaveText("Pedido novo");
  await expect(page.locator("[data-stage-row]")).toHaveCount(0);
  // Origem do pedido (fase 4b, docs/MILESTONES.md): o book e a solicitação.
  await expect(
    page.locator(
      `[data-order-origin] a[href="/app/supplier-requests/${requestId}"]`,
    ),
  ).toBeVisible();
  await expect(
    page.locator('[data-order-origin] [data-entity-link="book"]').first(),
  ).toBeVisible();
  // Certificação no login responsável (docs/CERTIFICATION.md, seção 13): o
  // memorial e o selo são da certificadora (OCP) do pedido (dono,
  // 14/11/2026); o analista do pedido (quem gerou) não recebe nenhum dos dois.
  const orderPath = new URL(orderUrl).pathname;
  const certFeaturedTask = `[data-task-row] a[href="${orderPath}#certification-featured"]`;
  await page.goto("/app/tasks");
  // (A lista pagina no navegador: as linhas das outras páginas também contam.)
  await expect(page.locator(certFeaturedTask)).toHaveCount(0);
  await openOrder(page, orderUrl);
  // Transportador: o pedido só designa sozinho quando há exatamente um ativo
  // no cadastro. Outros testes cadastram mais transportadores (que nascem
  // ativos), então a Wellmix designa aqui, em Parceiros do pedido.
  // Parceiros do pedido: botão no alto que abre a janela (fase 3).
  const carrierRow = page.locator('[data-order-partner="carrier"]');
  await expect(carrierRow).toBeHidden();
  await page.locator("[data-order-partners-open]").click();
  await carrierRow.locator("select").selectOption({ label: "Trans Rodo" });
  await carrierRow.locator("button[type=submit]").click();
  await page.waitForLoadState("networkidle");
  await openOrder(page, orderUrl);
  await expect(carrierRow.locator("td").nth(1)).toHaveText("Trans Rodo");
  // A solicitação fica presa ao pedido: o botão sai e a linha diz que já
  // virou pedido.
  await page.goto("/app/supplier-requests?tab=closed");
  await expect(
    page.locator(`[data-request-to-order="${requestId}"]`),
  ).toHaveCount(0);
  await expect(
    page.locator(
      `[data-supplier-request-row="${requestId}"] [data-request-order-state="ordered"]`,
    ),
  ).toBeVisible();

  // Venda ao cliente por pedido e por produto (dono, 14/11/2026;
  // docs/ORDER_SALE.md): o administrador grava o preço de cada produto no
  // detalhe do pedido; o total do pedido é a soma.
  await openOrder(page, orderUrl);
  // Na lateral direita, aberta por padrão (dono, 28/11/2026) e recolhível.
  const saleCard = page.locator('[data-order-section="order-sale"]');
  await expect(saleCard).toHaveAttribute("open", "");
  await saleCard.locator('[data-order-aside-toggle="order-sale"]').click();
  await expect(saleCard.locator('[data-order-sale-form="edit"]')).toBeHidden();
  await openOrderFold(page, "order-sale");
  // Um produto só: sem a rolagem dos 3 à vista.
  await expect(saleCard.locator("[data-order-sale-scroll]")).toHaveCount(0);
  await expect(saleCard.locator('[data-order-sale-form="edit"]')).toBeVisible();
  // Caixas, cubagem e containers no topo do card (dono, 24/11/2026). Sem o
  // Sankhya ligado (modo memória), o preço continua digitado.
  const cargo = saleCard.locator("[data-sale-cargo]");
  await expect(cargo.locator("[data-sale-cargo-boxes]")).toContainText(
    "Caixas",
  );
  await expect(cargo.locator("[data-sale-cargo-cbm]")).toContainText("Cubagem");
  await expect(cargo.locator("[data-sale-cargo-containers]")).toContainText(
    "Containers",
  );
  const saleInputs = saleCard.locator(
    "[data-order-sale-line] input[data-money]",
  );
  for (let i = 0; i < (await saleInputs.count()); i++)
    await saleInputs.nth(i).fill("12,50");
  await expect(saleCard.locator("[data-order-sale-state]")).toHaveAttribute(
    "data-order-sale-state",
    "complete",
  );
  await saleCard.locator("[data-order-sale-save]").click();
  await page.waitForURL(/[?&]sale=saved/);
  // Na volta da gravação o quadro já vem aberto.
  await expect(
    page.locator('[data-order-section="order-sale"] [data-order-sale-total]'),
  ).toBeVisible();

  // Histórico de compras do cliente na Nova solicitação (dono, 14/11/2026;
  // docs/PURCHASE_HISTORY.md): o pedido de compra entra no histórico do
  // cliente dele (a Wellmix SC), o mais recente primeiro, com o produto e a
  // quantidade no detalhe e o preço de venda gravado acima.
  await page.goto("/app/requests/new");
  const purchaseHistory = page.locator("[data-purchase-history]");
  await expect(purchaseHistory).toHaveAttribute(
    "data-purchase-history-state",
    "select",
  );
  const historyCustomer = page.locator(
    '[data-request-customer] [data-party-picker="customer"]',
  );
  await historyCustomer.locator("[data-party-picker-input]").fill("wellmix sc");
  await historyCustomer
    .locator('[data-party-picker-option="wellmix-sc"]')
    .click();
  const historyRow = purchaseHistory.locator(
    `[data-purchase-history-order="${orderNumber}"]`,
  );
  await expect(historyRow).toBeVisible();
  await expect(
    purchaseHistory.locator("[data-purchase-history-order]").first(),
  ).toHaveAttribute("data-purchase-history-order", orderNumber!);
  await historyRow.getByRole("button").first().click();
  const historyItem = historyRow
    .locator("[data-purchase-history-item]")
    .first();
  await expect(historyItem).toBeVisible();
  await expect(
    historyItem.locator('[data-purchase-history-field="quantity"]'),
  ).toContainText(/\d/);
  await expect(
    historyItem.locator('[data-purchase-history-field="unitSale"]'),
  ).toContainText("12,50");
  // O pedido abre em outra aba (a solicitação em andamento fica).
  const historyOpen = historyRow.locator("[data-purchase-history-open]");
  await expect(historyOpen).toHaveAttribute("href", orderPath);
  await expect(historyOpen).toHaveAttribute("target", "_blank");

  // Forma de pagamento do cliente (dono, 15/11/2026;
  // docs/CUSTOMER_PAYMENT.md): no pedido, a forma, o vendedor e o NUNOTA da
  // venda no Sankhya; as parcelas aparecem com o evento de cada uma.
  await openOrder(page, orderPath);
  const customerPayment = page.locator(
    '[data-order-section="customer-payment"]',
  );
  await expect(customerPayment).toBeVisible();
  // Abaixo da venda, na lateral direita, aberto por padrão (dono,
  // 28/11/2026).
  await expect(
    page.locator("[data-order-aside] [data-order-aside-fold]"),
  ).toHaveCount(2);
  await expect(customerPayment).toHaveAttribute("open", "");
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
    customerPayment.locator("[data-customer-payment-seller]"),
  ).toHaveText("Otávio Operador");
  const installments = customerPayment.locator("[data-customer-installment]");
  await expect(installments).toHaveCount(2);
  await expect(installments.nth(0)).toContainText("No pedido");
  await expect(installments.nth(0)).toHaveAttribute("data-state", "to_issue");
  await expect(installments.nth(1)).toContainText("No embarque");
  await expect(
    customerPayment.locator("[data-customer-payment-sync]"),
  ).toContainText("1519042");
  // Parcela em aberto trava o pedido (dono, 15/11/2026): "10% no pedido"
  // vence na hora e o pedido pausa; só o administrador destrava, e a parcela
  // liberada não trava de novo.
  const paused = page.locator('[data-order-paused="payment_open"]');
  await expect(paused).toBeVisible();
  await paused.locator('input[name="note"]').fill("Liberado no teste");
  await paused.getByRole("button").click();
  await expect(page.locator("[data-order-paused]")).toHaveCount(0);
  await expect(
    page.locator(
      '[data-order-section="customer-payment"] [data-customer-installment-released]',
    ),
  ).toHaveCount(1);

  // 5b. Cadastro e fiscal (mapa, P9/P14): o contrato espera o NCM validado e
  // a ficha mestre completa. O sistema confere; o atalho leva à tela dona.
  // A mesa do cadastro mostra o NCM e a ficha a fazer (docs/DESKS.md).
  await page.goto("/app/tasks");
  await page.locator("[data-desk-link]").click();
  await page.goto("/app/tasks/desk?desk=cadastro");
  await expect(
    page.locator("[data-desk-queue=ncm] [data-desk-row]").first(),
  ).toBeVisible();
  // Na tela do passo Pedido novo (os marcos da página do pedido só
  // acompanham; docs/FLOW_MENU.md, "Página do pedido"), o NCM e a ficha
  // trazem o atalho para onde se resolvem.
  const newOrderStep = `/app/flow/order/orders/${orderPath.split("/").pop()}`;
  await page.goto(newOrderStep);
  const ncmGate = page.locator("[data-requirement-gate=ncm_validated]");
  await expect(ncmGate).toBeVisible();
  const taxUrl = (await ncmGate.getAttribute("href"))!;
  const productId = taxUrl.split("/")[3];
  await page.goto(taxUrl);
  const taxAdd = page.locator("form[data-tax-add]");
  await taxAdd.locator("input[name=ncm]").fill("7013.37.00");
  await Promise.all([
    page.waitForLoadState("networkidle"),
    taxAdd.locator("button[type=submit]").click(),
  ]);
  await page.goto(taxUrl);
  await Promise.all([
    page.waitForLoadState("networkidle"),
    page.locator("form[data-tax-validate] button[type=submit]").first().click(),
  ]);
  // Ficha: as cinco fotos obrigatórias e a cor.
  for (const kind of [
    "weight_scale",
    "dimension_scale",
    "dimension_side",
    "angle",
    "original",
  ]) {
    await gotoProduct(page, productId);
    await Promise.all([
      page.waitForResponse(
        (r) => r.request().method() === "POST" && r.status() < 400,
      ),
      page
        .locator(`[data-sheet-photo="${kind}"] input[type=file]`)
        .first()
        .setInputFiles(png),
    ]);
    await page.waitForLoadState("networkidle");
  }
  await gotoProduct(page, productId);
  // O cadastro fica em quadros recolhidos: abre todos.
  await page
    .locator("#product-form details[data-fold-card]")
    .evaluateAll((els) =>
      els.forEach((el) => ((el as HTMLDetailsElement).open = true)),
    );
  await page.locator("#product-form input[name=color]").fill("Transparente");
  await Promise.all([
    page.waitForURL(/[?&]saved=1/),
    page.locator("#product-form button[type=submit]").last().click(),
  ]);
  // NCM e ficha conferidos: no "Já feito" do passo.
  await page.goto(newOrderStep);
  await expect(stepItem(page, /^NCM validado/)).toHaveAttribute(
    "data-status",
    "done",
  );
  await expect(stepItem(page, /^Ficha mestre completa/)).toHaveAttribute(
    "data-status",
    "done",
  );

  // 6. As raias, em paralelo. A arte espera a faca e a foto em alta; a arte
  // final espera a validação e o certificado; a validação espera a arte.
  // Na tela do passo Arte, a arte final ainda não é ação de ninguém (espera
  // a arte validada e o certificado): não aparece entre as ações abertas.
  const stepItemId = async (stepUrl: string) => {
    await page.goto(stepUrl);
    return (await page
      .locator("[data-step-products] [data-step-product]")
      .first()
      .getAttribute("data-step-product"))!;
  };
  const artItemId = await stepItemId(
    `/app/flow/order/art/${orderPath.split("/").pop()}`,
  );
  await page.goto(
    `/app/flow/order/art/${orderPath.split("/").pop()}?item=${artItemId}`,
  );
  // As três ações da Arte esperam o die cut: nenhuma aberta, "Mais 3".
  await expect(page.locator("[data-step-actions-later]")).toHaveAttribute(
    "data-step-actions-later",
    "3",
  );
  await expect(
    page.locator(
      '[data-step-action=open][data-flow-order-requirement^="art_final"]',
    ),
  ).toHaveCount(0);
  // 6a. Fornecedor: faca, foto em alta, MOQ e prazo, na tela do passo
  // Material de arte. Ele vê só os itens dele (dono, 13/11/2026); sem prazo
  // na resposta à solicitação, o campo do prazo vem vazio.
  await login(page, "supplier.a@china.com");
  const artMaterialUrl = `/app/flow/order/art-material/${orderPath.split("/").pop()}?item=${artItemId}`;
  await page.goto(artMaterialUrl);
  await expect(stepItem(page, /Faca \(die cut\)/).first()).toBeVisible();
  await expect(page.locator("[data-step-actions]")).not.toContainText(
    /Arte final|Certificado|Validação da arte/,
  );
  const leadTimeRow = stepItem(page, /Prazo de produção confirmado/);
  // O prazo e o MOQ se confirmam no quadro do die cut (o atalho do item).
  await expect(leadTimeRow.locator('a[href$="/die-cut"]')).toBeVisible();
  // A pendência dele cai na etapa "Die Cut" e abre o quadro do pedido, com
  // os quatro itens do produto: die-cut, foto em alta, pedido mínimo e prazo.
  await page.goto("/app/tasks");
  // Certificação e artes não são dele: nenhuma dessas pendências aparece.
  await expect(
    page.locator(
      `[data-task-row] a[href*="${orderPath}#certification"], [data-task-row] a[href*="${orderPath}#artwork"]`,
    ),
  ).toHaveCount(0);
  const dieCutTask = page.locator(
    `[data-task-group="supplier.dieline"]:has(a[href*="${new URL(orderUrl, "http://x").pathname}/die-cut"])`,
  );
  await expect(dieCutTask).toHaveCount(1);
  await expect(dieCutTask).toContainText(/Die Cut/);
  await dieCutTask.getByRole("link").first().click();
  await page.waitForURL(/\/die-cut/);
  const board = page.locator("[data-die-cut-product]");
  await expect(board).toHaveAttribute("data-complete", "no");
  for (const [item, file] of [
    ["dieline", pdf],
    ["hd", png],
  ] as const) {
    await board
      .locator(`[data-die-cut-item="${item}"] input[type=file]`)
      .last()
      .setInputFiles(file);
    await page.waitForURL(new RegExp(`saved=${item}`));
    await expect(
      board.locator(`[data-die-cut-item="${item}"]`),
    ).toHaveAttribute("data-done", "yes");
  }
  // "+" (dono, 14/11/2026): mais uma foto em cada seção, como anexo próprio;
  // as duas continuam ao recarregar, a faca (PDF) inclusive. Excluir uma
  // tira só ela.
  for (const item of ["dieline", "hd"] as const) {
    const section = board.locator(`[data-die-cut-item="${item}"]`);
    const add = section.locator(`[data-die-cut-add="${item}"]`);
    // Nome acessível do "+" (o fornecedor de teste usa o portal em chinês).
    await expect(add.locator("input[type=file]")).toHaveAttribute(
      "aria-label",
      /^(Adicionar foto|Add photo|添加照片)$/,
    );
    await add.locator("input[type=file]").setInputFiles(png);
    await page.waitForURL(/saved=photo/);
    await expect(section.locator("[data-die-cut-file]")).toHaveCount(2);
    await expect(section).toHaveAttribute("data-done", "yes");
  }
  await page.reload();
  await expect(
    board.locator('[data-die-cut-item="dieline"] [data-die-cut-file]'),
  ).toHaveCount(2);
  await expect(
    board.locator('[data-die-cut-item="dieline"] [data-die-cut-file]').first(),
  ).toContainText(".pdf");
  await expect(
    board.locator('[data-die-cut-item="hd"] [data-die-cut-file] img'),
  ).toHaveCount(2);
  // Exclui só a segunda foto em alta.
  const hdFiles = board.locator('[data-die-cut-item="hd"] [data-die-cut-file]');
  page.once("dialog", (d) => d.accept());
  await hdFiles.nth(1).locator("button").click();
  await expect(hdFiles).toHaveCount(1);
  await expect(board.locator('[data-die-cut-item="hd"]')).toHaveAttribute(
    "data-done",
    "yes",
  );
  // O pedido mínimo e o prazo vêm com o negociado; ele corrige o prazo.
  const termsItem = board.locator('[data-die-cut-item="terms"]');
  const terms = termsItem.locator("[data-die-cut-terms]");
  await expect(terms.locator("input[name=moq]")).toHaveValue("2000");
  await terms.locator("input[name=leadTimeDays]").fill("45");
  await terms.getByRole("button").click();
  await page.waitForURL(/saved=terms/);
  await expect(board).toHaveAttribute("data-complete", "yes");
  // Confirmado (dono, 13/11/2026): no lugar do formulário, o resumo com o
  // selo, os valores e quem confirmou, sem o botão de confirmar e sem o
  // "confira os números". Recarregar mostra o mesmo (vem do registro
  // salvo). O fornecedor do teste lê em chinês.
  const termsValues = termsItem.locator("[data-die-cut-terms-values]");
  const editTerms = termsItem.locator("[data-die-cut-terms-edit]");
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(terms).toHaveCount(0);
    await expect(termsItem).toContainText("已确认");
    await expect(termsValues).toHaveText("2,000 件 · 45 天");
    await expect(termsItem.locator("[data-die-cut-terms-by]")).toContainText(
      "Li Wei",
    );
    await expect(termsItem).not.toContainText("请核对数字");
    await expect(editTerms).toBeVisible();
  }
  // "Editar" abre o formulário com os valores salvos (foco no primeiro
  // campo); "Cancelar" volta ao resumo.
  await editTerms.click();
  await expect(terms.locator("input[name=moq]")).toBeFocused();
  await expect(terms.locator("input[name=moq]")).toHaveValue("2000");
  await expect(terms.locator("input[name=leadTimeDays]")).toHaveValue("45");
  await terms.locator("[data-die-cut-terms-cancel]").click();
  await expect(terms).toHaveCount(0);
  await expect(editTerms).toBeFocused();
  // Recusa: o que foi digitado fica e o erro aparece junto ao formulário,
  // sem trocar de tela.
  await editTerms.click();
  await terms.locator("input[name=moq]").fill("0");
  const beforeRefusal = page.url();
  await terms.locator("button[type=submit]").click();
  await expect(
    terms.locator('[data-die-cut-terms-error="invalid_moq"]'),
  ).toContainText("起订量无效");
  await expect(terms.locator("input[name=moq]")).toHaveValue("0");
  await expect(terms.locator("input[name=moq]")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(terms.locator("input[name=leadTimeDays]")).toHaveValue("45");
  expect(page.url()).toBe(beforeRefusal);
  // Enquanto envia, o botão fica desativado (sem clique repetido); salvo,
  // volta o resumo. Mesmos valores: nada muda para a Wellmix.
  const slowSave = async (route: Route) => {
    if (route.request().method() === "POST")
      await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  };
  await page.route(/\/die-cut/, slowSave);
  await terms.locator("input[name=moq]").fill("2000");
  await terms.locator("button[type=submit]").click();
  await expect(terms.locator("button[type=submit]")).toBeDisabled();
  await expect(terms).toHaveCount(0);
  await page.unroute(/\/die-cut/, slowSave);
  await expect(termsValues).toHaveText("2,000 件 · 45 天");
  // Nada mais dele no Material de arte: a tela do passo mostra os itens no
  // "Já feito", a faca com o arquivo e o prazo confirmado, sem o campo.
  await page.goto(artMaterialUrl);
  await expect(stepItem(page, /Faca \(die cut\)/).first()).toContainText(
    /doc\.pdf/,
  );
  await expect(leadTimeRow).toHaveAttribute("data-status", "done");
  await expect(leadTimeRow).toContainText("45");
  await expect(leadTimeRow.locator("input[name=value]")).toHaveCount(0);
  await fillMyRequirements(page, orderUrl);
  // Um processo só (dono, 05/12/2026; docs/ARTWORK.md): com o die cut de
  // cada produto na mão, a agência já tem a arte para enviar, sem a
  // aprovação do material pelo Comprador (que saiu).
  await login(page, "agencia@design.com");
  const artUrl = `/app/flow/order/art/${orderPath.split("/").pop()}?item=${artItemId}`;
  await page.goto(artUrl);
  await expect(
    page.locator("[data-step-actions] form:has(input[name=requirementId])"),
  ).not.toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(
    /Material de arte aprovado pelo Comprador/,
  );
  // 6b. Agência: com o material de arte, envia a arte. A arte final com
  // o selo ainda não sobe (falta a arte validada e o certificado): a linha
  // diz o que ela aguarda.
  await login(page, "agencia@design.com");
  await fillMyRequirements(page, orderUrl, {}, 1);
  await page.goto(artUrl);
  await expect(stepItem(page, /^Arte ·/)).toHaveAttribute(
    "data-status",
    "done",
  );
  await expect(
    page.locator(
      '[data-step-action=open][data-flow-order-requirement^="art_final"]',
    ),
  ).toHaveCount(0);
  // 6c. A Wellmix devolve a arte com o motivo; a agência reenvia.
  await login(page, "admin@wellmix.com");
  await page.goto(artUrl);
  const review = stepItem(page, /Validação da arte pela Wellmix/);
  // Quem valida abre a arte enviada no próprio bloco da validação.
  await expect(review.locator('a[href^="/api/files/"]')).toHaveCount(1);
  // Reprovar abre o motivo, obrigatório com 10+ caracteres (dono,
  // 05/12/2026), e a tela diz o que aconteceu.
  await review.locator("[data-requirement-reject-open]").click();
  await review
    .locator("[data-requirement-reject-note]")
    .fill("Logo maior, centralizado");
  await review.locator("[data-requirement-reject]").click();
  await expect(
    page.locator('[data-requirement-decided="rejected"]'),
  ).toBeVisible();
  await login(page, "agencia@design.com");
  await page.goto(artUrl);
  await expect(stepItem(page, /^Arte ·/)).toHaveAttribute(
    "data-status",
    /rejected|pending/,
  );
  await expect(page.locator("main")).toContainText("Logo maior");
  await fillMyRequirements(page, orderUrl, {}, 1);
  // A Wellmix valida a arte reenviada na tela do passo Pedido → Arte (menu
  // por blocos, docs/FLOW_MENU.md): o menu conta a validação, a tela traz a
  // arte enviada e o aprovar; a ação volta para a tela do passo.
  await login(page, "admin@wellmix.com");
  // Aba "Todos no passo": todos os pedidos no passo, de qualquer
  // responsável, com o link para o detalhe (docs/FLOW_MENU.md).
  await page.goto("/app/flow/order/art?tab=all");
  const allOrderId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  await expect(
    page.locator('[data-flow-tab="all"][aria-current="page"]'),
  ).toBeVisible();
  await expect(
    page
      .locator(`[data-flow-all-order="${allOrderId}"] [data-flow-all-view]`)
      .first(),
  ).toHaveAttribute("href", `/app/flow/order/art/${allOrderId}`);
  // Busca da aba (dono, 17/11/2026): em todos os pedidos do passo, não só
  // na página; a tabela não tem a busca que só olhava a página.
  await expect(page.locator("[data-flow-all-search]")).toBeVisible();
  await expect(page.locator("[data-table-search]")).toHaveCount(0);
  const allOrderNumber = (
    await page
      .locator(`[data-flow-all-order="${allOrderId}"] td`)
      .first()
      .innerText()
  ).trim();
  expect(allOrderNumber).toMatch(/^#\d+$/);
  const allSearch = page.locator('[data-flow-all-search] input[name="q"]');
  await allSearch.fill(allOrderNumber);
  await allSearch.press("Enter");
  await page.waitForURL(/[?&]q=/);
  await expect(
    page.locator(`[data-flow-all-order="${allOrderId}"]`),
  ).toBeVisible();
  await expect(page.locator("[data-flow-all-found]")).toBeVisible();
  // O pedido na tela do passo: tudo do passo para ele (feito e aberto).
  await page
    .locator(`[data-flow-all-order="${allOrderId}"] [data-flow-all-view]`)
    .first()
    .click();
  await page.waitForURL(new RegExp(`/app/flow/order/art/${allOrderId}$`));
  await expect(page.locator(`[data-flow-order="${allOrderId}"]`)).toBeVisible();
  await expect(
    page.locator('[data-flow-order-requirement^="art"]').first(),
  ).toBeVisible();
  // No passo Pedidos (onde o pedido é criado): só a criação, com os itens.
  await page.goto(`/app/flow/order/orders/${allOrderId}`);
  await expect(page.locator("[data-flow-order-item]").first()).toBeVisible();
  await expect(page.locator("[data-production-card]")).toHaveCount(0);
  // Overview do bloco pelos pedidos (docs/FLOW_MENU.md, 14/11/2026): KPIs,
  // a linha do tempo geral, o passo com o número de pedidos e a tabela com a
  // completude; o pedido abre na linha do tempo dele, com o bloco em foco.
  await page.goto("/app/flow/order");
  await expect(page.locator("[data-flow-kpis]")).toBeVisible();
  await expect(page.locator("[data-flow-general-block]")).toHaveCount(4);
  await expect(
    page.locator('[data-flow-timeline-step="art"]'),
  ).not.toHaveAttribute("data-flow-entities", "0");
  await page.locator('[data-flow-timeline-step="art"]').click();
  await page.waitForURL(/step=art/);
  const entity = page.locator(`[data-flow-entity="${allOrderId}"]`);
  await expect(entity.locator("[data-flow-entity-block]")).toBeVisible();
  await expect(entity.locator("[data-flow-entity-overall]")).toBeVisible();
  await entity.locator("[data-flow-entity-open]").click();
  await page.waitForURL(/from=order/);
  await expect(page.locator('[data-order-progress="order"]')).toBeVisible();
  await expect(
    page.locator('[data-order-progress-block="order"]'),
  ).toHaveAttribute("aria-current", "step");
  // As etapas do bloco ficam recolhidas até o clique no bloco (dono,
  // 27/11/2026); outro clique recolhe.
  await expect(page.locator("[data-order-progress-detail]")).toHaveCount(0);
  await page.locator('[data-order-progress-block="order"]').click();
  await expect(
    // Fase 5g: as linhas do bloco são os marcos (o Contrato no bloco Pedido).
    page.locator('[data-order-progress-milestone="contract"]'),
  ).toBeVisible();
  await page.locator('[data-order-progress-block="order"]').click();
  await expect(page.locator("[data-order-progress-detail]")).toHaveCount(0);
  // Pedido → Arte (dono, 14/11/2026), o padrão da Certificação: só a lista,
  // uma linha por produto, sem os cartões dos pedidos embaixo. O "Resolver"
  // abre o produto no pedido no passo, onde a Wellmix valida a arte
  // reenviada; a ação volta ao mesmo produto, e a lista, a aba e o menu
  // contam uma a menos.
  await page.goto("/app/flow/order/art");
  await expect(
    page.locator('[data-flow-tab="pending"][aria-current="page"]'),
  ).toBeVisible();
  const artBadge = page
    .locator('[data-nav-link="/app/flow/order/art"] [data-nav-badge]')
    .filter({ visible: true })
    .first();
  await expect(artBadge).toBeVisible();
  await expect(
    page.locator(
      "[data-flow-requirements], [data-flow-artwork], [data-flow-work]",
    ),
  ).toHaveCount(0);
  const orderId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  // Pedido, depois produto (dono, 05/12/2026; docs/FLOW_MENU.md): a lista
  // tem uma linha por pedido, na tabela padrão; a aba e o menu contam as
  // pendências (uma por produto).
  const tabCount = async () =>
    Number(
      /\((\d+)\)/.exec(
        (await page.locator('[data-flow-tab="pending"]').textContent()) ?? "",
      )?.[1] ?? NaN,
    );
  const rowsBefore = await tabCount();
  expect(Number(await artBadge.getAttribute("data-nav-badge"))).toBe(
    rowsBefore,
  );
  await expect(page.locator("[data-flow-case]")).toHaveCount(0);
  const artRow = page.locator(`[data-step-order="${orderId}"]`);
  await expect(artRow).toHaveCount(1);
  await expect(artRow.locator("[data-order-col=customerName]")).toHaveCount(1);
  // Próxima ação: a arte enviada espera a Wellmix aprovar.
  await expect(
    artRow.locator('[data-step-order-next-item="todo:art_review"]'),
  ).toHaveCount(1);
  await Promise.all([
    page.waitForURL(new RegExp(`/app/flow/order/art/${orderId}$`)),
    artRow.locator("[data-step-order-open]").click(),
  ]);
  // Como o passo anda (dono, 05/12/2026): a ordem de cada produto, com o
  // material do fornecedor e o briefing antes da arte.
  await expect(page.locator('[data-step-flow-stage="material"]')).toBeVisible();
  await expect(page.locator('[data-step-flow-stage="brief"]')).toBeVisible();
  // No pedido, a tabela dos produtos; o produto abre só o dele.
  const artProduct = page
    .locator("[data-step-products] [data-step-product]")
    .first();
  await expect(artProduct).toBeVisible();
  await expect(
    artProduct.locator('[data-step-product-state^="art_review:"]'),
  ).toHaveAttribute("data-step-product-state", "art_review:todo");
  await expect(artProduct.locator("[data-step-product-now]")).toHaveAttribute(
    "data-step-product-now",
    "todo",
  );
  const artItem = (await artProduct.getAttribute("data-step-product"))!;
  await Promise.all([
    page.waitForURL(
      new RegExp(`/app/flow/order/art/${orderId}\\?item=${artItem}$`),
    ),
    artProduct.locator("[data-step-product-open]").click(),
  ]);
  await expect(
    page.locator(`[data-step-product-focus="${artItem}"]`),
  ).toBeVisible();
  await expect(page.locator("[data-flow-order-focus]")).toBeVisible();
  const artReview = page.locator(
    `[data-flow-order-requirement="art_review__${artItem}"]`,
  );
  await expect(artReview).toHaveAttribute("data-status", "pending");
  // Quem valida abre a arte enviada na própria linha.
  await expect(artReview.locator('a[href^="/api/files/"]')).toHaveCount(1);
  // Reprovar abre o motivo, obrigatório com 10+ caracteres (dono,
  // 05/12/2026); aqui a arte é aprovada.
  await artReview.locator("[data-requirement-reject-open]").click();
  await expect(
    artReview.locator("[data-requirement-reject-note]"),
  ).toHaveAttribute("minlength", "10");
  await artReview.locator("button[value=approve]").click();
  await expect(artReview).toHaveAttribute("data-status", "done");
  expect(page.url()).toContain(`item=${artItem}`);
  // O que aconteceu fica à vista, e o histórico de não conformidades vem
  // abaixo da ação, só agora que a arte foi aprovada.
  await expect(
    page.locator('[data-requirement-decided="approved"]'),
  ).toBeVisible();
  await expect(page.locator("[data-artwork-item-hint]")).toBeVisible();
  // Briefing da arte e conversa do passo (dono, 04/12/2026, H05; roteiro
  // I5 em docs/INTERACOES.md): a Wellmix escreve o pedido à agência na tela
  // do passo, conversa com a agência ou o fornecedor sem sair dela, e a
  // agência lê o briefing com os dados do produto. No passo Arte a conversa
  // é só com a agência (dono, 05/12/2026).
  const briefText = `Logo no topo ${TAG}`;
  // O produto é uma tela só dele: a conversa dele na coluna da direita e o
  // briefing daquele produto; o pedido à agência e o designer ficam na
  // coluna da direita do pedido (dono, 05/12/2026).
  await expect(
    page.locator('[data-flow-order-side="product"] [data-chat-preview]'),
  ).toBeVisible();
  await expect(page.locator("[data-step-products]")).toHaveCount(0);
  // O briefing também na coluna da direita, sem a tabela dos produtos; os
  // dados do produto ficam no quadro do material.
  await expect(
    page.locator('[data-flow-order-side="product"] [data-art-brief]'),
  ).toBeVisible();
  await expect(page.locator("[data-art-brief-product]")).toHaveCount(0);
  await expect(page.locator("[data-step-product-facts]")).toBeVisible();
  // A conversa do produto é com a agência e presa a este produto: sem a
  // troca para outro produto do pedido.
  await page
    .locator('[data-flow-order-side="product"] [data-chat-preview] button')
    .click();
  await expect(page.locator("[data-chat-thread]")).toBeVisible();
  await expect(page.locator("[data-chat-item]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.goto(`/app/flow/order/art/${orderId}`);
  const orderSide = page.locator('[data-flow-order-side="order"]');
  await expect(orderSide.locator("[data-artwork-designer]")).toBeVisible();
  await expect(orderSide.locator("[data-art-brief-product]")).toHaveCount(0);
  await page.locator("[data-art-brief] [data-art-brief-text]").fill(briefText);
  await Promise.all([
    page.waitForURL(/[?&]artBrief=saved/),
    page.locator("[data-art-brief] form button[type=submit]").first().click(),
  ]);
  await expect(page.locator("[data-art-brief-text]")).toHaveValue(briefText);
  await login(page, "agencia@design.com");
  await page.goto(`/app/flow/order/art/${orderId}`);
  await expect(page.locator("[data-art-brief-text]")).toContainText(briefText);
  await login(page, "admin@wellmix.com");
  await page.goto(`/app/flow/order/art/${orderId}?item=${artItem}`);
  await page.goto("/app/flow/order/art");
  await expect(page.locator('[data-flow-tab="pending"]')).toContainText(
    `(${rowsBefore - 1})`,
  );
  if (rowsBefore > 1)
    await expect(artBadge).toHaveAttribute(
      "data-nav-badge",
      String(rowsBefore - 1),
    );
  else await expect(artBadge).toHaveCount(0);
  await page.goto(`/app/flow/order/art/${orderId}?item=${artItemId}`);
  await expect(
    stepItem(page, /Validação da arte pela Wellmix/),
  ).toHaveAttribute("data-status", "done");
  // 6d. Certificadora (OCP) do pedido: o certificado das raias e, no cartão
  // Certificação, o memorial e o selo (dono, 14/11/2026). O despachante não
  // envia nenhum deles.
  await login(page, "despachante@comex.com");
  await openOrder(page, orderUrl);
  // Página do pedido só acompanha: nenhum formulário de item nela.
  await showOrderRest(page);
  await expect(page.locator("form:has(input[name=requirementId])")).toHaveCount(
    0,
  );
  // Detalhe do pedido no login do despachante (dono, 14/11/2026): a ordem
  // dos blocos, os atalhos e a confirmação de leitura dos documentos.
  await expectOrderBlocks(page, orderUrl);
  await expectDocumentAck(page, orderUrl);
  // Memorial de certificação (dono, 06/12/2026): a Wellmix (o responsável
  // pelo pedido; aqui o administrador) completa o que o portal não tem do
  // produto e envia à certificadora; o certificado espera o memorial.
  // Enviar incompleto recusa e marca o que falta.
  await login(page, "admin@wellmix.com");
  await page.goto(`/app/flow/order/certification/${orderId}`);
  const memorialItem = (await page
    .locator("[data-step-products] [data-step-product]")
    .first()
    .getAttribute("data-step-product"))!;
  await page.goto(
    `/app/flow/order/certification/${orderId}?item=${memorialItem}`,
  );
  const memorialForm = page.locator(
    `[data-cert-memorial-form="${memorialItem}"]`,
  );
  await expect(memorialForm).toBeVisible();
  await Promise.all([
    page.waitForURL(/[?&]error=cert_memorial_incomplete/),
    memorialForm.locator("[data-cert-memorial-send]").click(),
  ]);
  await expect(
    page.locator('[data-cert-memorial-error="cert_memorial_incomplete"]'),
  ).toBeVisible();
  const missingSelects = memorialForm.locator("[data-missing] select");
  for (let i = 0; i < (await missingSelects.count()); i++)
    await missingSelects.nth(i).selectOption({ index: 2 });
  const missingInputs = memorialForm.locator("[data-missing] input");
  for (let i = 0; i < (await missingInputs.count()); i++)
    await missingInputs.nth(i).fill("1");
  await Promise.all([
    page.waitForURL(/[?&]certMemorial=sent/),
    memorialForm.locator("[data-cert-memorial-send]").click(),
  ]);
  await expect(page.locator('[data-cert-memorial-done="sent"]')).toBeVisible();
  await expect(memorialForm.locator("[data-missing]")).toHaveCount(0);
  const memorialCsv = await page.request.get(
    `/api/orders/${orderId}/cert-memorial`,
  );
  expect(memorialCsv.status()).toBe(200);
  expect(await memorialCsv.text()).toContain("Código Wellmix");
  await login(page, "ocp@certifica.com");
  // O documento do pedido tem o preço de compra: a certificadora não abre
  // (tela e PDF; dono, 15/11/2026, docs/LINHA_DE_VISAO.md, seção 7).
  const ocpDocument = await page.goto(`${orderUrl}/purchase-order`);
  expect(ocpDocument?.status()).toBe(404);
  const ocpPdf = await page.request.get(
    `/api/orders/${orderId}/purchase-order`,
  );
  expect(ocpPdf.status()).toBe(404);
  // Pedido → Certificação (dono, 14/11/2026): a tela do passo é só a lista,
  // uma linha por produto, com as abas, os filtros e os contadores, sem os
  // cartões dos pedidos embaixo. O "Resolver" da linha abre o produto no
  // detalhe do pedido no passo, com a foto e o arquivo para enviar, e o
  // envio volta ao mesmo produto.
  await page.goto("/app/flow/order/certification");
  await expect(page.locator("[data-flow-tab]")).toHaveCount(2);
  await expect(page.locator("[data-flow-filter]")).toHaveCount(4);
  await expect(page.locator("[data-flow-requirements]")).toHaveCount(0);
  await expect(page.locator("[data-flow-work]")).toHaveCount(0);
  const certRow = page.locator(`[data-step-order="${orderId}"]`);
  await expect(certRow).toHaveCount(1);
  await expect(
    certRow.locator('[data-step-order-lane="certificate"]'),
  ).toHaveCount(1);
  await Promise.all([
    page.waitForURL(new RegExp(`/app/flow/order/certification/${orderId}$`)),
    certRow.locator("[data-step-order-open]").click(),
  ]);
  const certProduct = page
    .locator("[data-step-products] [data-step-product]")
    .first();
  const certItem = (await certProduct.getAttribute("data-step-product"))!;
  await Promise.all([
    page.waitForURL(
      new RegExp(
        `/app/flow/order/certification/${orderId}\\?item=${certItem}$`,
      ),
    ),
    certProduct.locator("[data-step-product-open]").click(),
  ]);
  await expect(page.locator("[data-flow-order-focus]")).toBeVisible();
  // Agenda da certificação (dono, 04/12/2026, H05; roteiro I6 em
  // docs/INTERACOES.md): a certificadora marca o ensaio no passo; o
  // compromisso entra na mesa dela e no calendário dos pedidos da Wellmix.
  const labDay = new Date(Date.now() + 5 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const agendaForm = page.locator("[data-cert-agenda-form]");
  await agendaForm.locator("select[name=kind]").selectOption("lab_test");
  await agendaForm.locator("input[name=date]").fill(labDay);
  await agendaForm.locator("input[name=time]").fill("09:30");
  await agendaForm.locator("input[name=place]").fill(`Lab ${TAG}`);
  await Promise.all([
    page.waitForURL(/[?&]certAgenda=saved/),
    agendaForm.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator('[data-cert-agenda-row="scheduled"]'),
  ).toContainText(`Lab ${TAG}`);
  await page.goto("/app/tasks/desk?desk=ocp");
  await expect(page.locator('[data-desk-queue="agenda"]')).toContainText(
    `Lab ${TAG}`,
  );
  await login(page, "admin@wellmix.com");
  await page.goto(`/app/orders/calendar?k=cert&m=${labDay.slice(0, 7)}`);
  await expect(page.locator('[data-calendar-event="cert"]')).not.toHaveCount(0);
  await login(page, "ocp@certifica.com");
  await page.goto(`/app/flow/order/certification/${orderId}?item=${certItem}`);
  // A certificadora vê o memorial só para consulta e devolve a certificação.
  await expect(
    page.locator(
      `[data-cert-memorial-form="${certItem}"] [data-cert-memorial-send]`,
    ),
  ).toHaveCount(0);
  const certData = page.locator(`[data-cert-memorial-cert="${certItem}"]`);
  await certData
    .locator("select[name=m_needsRegistration]")
    .selectOption("Sim");
  await certData.locator("input[name=m_registrationNumber]").fill(`REG-${TAG}`);
  await certData.locator("input[name=m_lot]").fill("HD8YWC");
  await Promise.all([
    page.waitForURL(/[?&]certMemorial=certSaved/),
    certData.locator("[data-cert-memorial-cert-save]").click(),
  ]);
  await expect(
    certData.locator("input[name=m_registrationNumber]"),
  ).toHaveValue(`REG-${TAG}`);
  await expect(page.locator("[data-flow-order-requirement]")).toHaveCount(1);
  const certReq = page.locator(
    `[data-flow-order-requirement="certificate__${certItem}"]`,
  );
  await expect(certReq).toHaveAttribute("data-flow-order-item", certItem);
  const certForms = certReq.locator("[data-requirement-upload] form");
  await expect(certForms).toHaveCount(2);
  await Promise.all([
    page.waitForURL(/[?&]saved=1/),
    certForms.last().locator("input[type=file]").setInputFiles(pdf),
  ]);
  expect(page.url()).toContain(`item=${certItem}`);
  await expect(certReq).not.toHaveAttribute("data-status", "pending");
  await fillMyRequirements(page, orderUrl);
  // Memorial e selo: as pendências são dela e levam ao quadro do alto do
  // cartão Certificação, onde ela preenche e envia os dois.
  await page.goto("/app/tasks");
  await expect(page.locator(certFeaturedTask)).not.toHaveCount(0);
  for (const key of ["cert_memorial", "cert_seal"] as const) {
    await page.goto(`${orderUrl}#certification`);
    await page.waitForLoadState("networkidle");
    const box = page.locator(`[data-import-featured="${key}"]`);
    if (key === "cert_seal")
      await box.locator("input[name=value]").fill("SELO-E2E-1");
    await box.locator("input[type=file]").setInputFiles(pdf);
    await Promise.all([
      page.waitForURL(/certStep=submitted/),
      box.locator(`[data-import-submit="${key}"]`).click(),
    ]);
  }
  await page.goto("/app/tasks");
  await expect(page.locator(certFeaturedTask)).toHaveCount(0);
  // Depois do envio, cada quadro recolhe (também ao recarregar): sem "Enviar
  // de novo", com o botão "Substituir arquivo". Cancelar e falhar mantêm o
  // arquivo atual; trocar atualiza o link, diz "Arquivo substituído" e
  // mantém o número do selo.
  await page.goto(`${orderUrl}#certification`);
  await page.reload();
  const sealBox = page.locator('[data-import-featured="cert_seal"]');
  for (const key of ["cert_memorial", "cert_seal"] as const) {
    const box = page.locator(`[data-import-featured="${key}"]`);
    await expect(box).toHaveAttribute("data-import-featured-state", "sent");
    await expect(box.locator("[data-import-submit]")).toHaveCount(0);
    await expect(box).not.toContainText("Enviar de novo");
    await expect(box.locator(`[data-replace-start="${key}"]`)).toBeVisible();
  }
  await expect(sealBox.locator("[data-import-featured-value]")).toContainText(
    "SELO-E2E-1",
  );
  const sealLink = sealBox.locator("[data-import-featured-file]");
  const firstSeal = await sealLink.getAttribute("href");
  const pickSeal = async (file: typeof pdf) => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      sealBox.locator('[data-replace-start="cert_seal"]').click(),
    ]);
    await chooser.setFiles(file);
    await expect(sealBox.locator("[data-replace-name]")).toHaveText(file.name);
  };
  await pickSeal({ ...pdf, name: "selo-v2.pdf" });
  await sealBox.locator("[data-replace-cancel]").click();
  await expect(sealBox.locator("[data-replace-start]")).toBeVisible();
  await expect(sealLink).toHaveAttribute("href", firstSeal!);
  // Falha no envio (arquivo vazio, recusado pelo servidor).
  await pickSeal({ ...pdf, name: "vazio.pdf", buffer: Buffer.alloc(0) });
  await Promise.all([
    page.waitForURL(/replaceFailed=cert_seal/),
    sealBox.locator("[data-replace-confirm]").click(),
  ]);
  await expect(sealBox.locator("[data-import-replace-failed]")).toBeVisible();
  await expect(sealLink).toHaveAttribute("href", firstSeal!);
  await pickSeal({ ...pdf, name: "selo-v2.pdf" });
  await Promise.all([
    page.waitForURL(/certReplaced=cert_seal/),
    sealBox.locator("[data-replace-confirm]").click(),
  ]);
  await expect(sealBox.locator("[data-import-replaced]")).toHaveText(
    "Arquivo substituído",
  );
  await expect(sealLink).not.toHaveAttribute("href", firstSeal!);
  await expect(sealBox.locator("[data-import-featured-value]")).toContainText(
    "SELO-E2E-1",
  );
  // O despachante vê o cartão, mas não envia nem substitui.
  await login(page, "despachante@comex.com");
  await page.goto(`${orderUrl}#certification`);
  await expect(sealBox).toBeVisible();
  await expect(
    page.locator(
      "#certification-featured [data-replace-start], #certification-featured [data-import-submit]",
    ),
  ).toHaveCount(0);
  // O Comprador acompanha o mesmo pedido: a situação, quem faz e os arquivos
  // enviados, sem campo, seletor de arquivo nem botão de envio (o servidor
  // também recusa: tests/unit/cert-seal.test.ts).
  await login(page, "operador@wellmix.com");
  await page.goto(`${orderUrl}#certification`);
  for (const key of ["cert_memorial", "cert_seal"] as const) {
    const box = page.locator(`[data-import-featured="${key}"]`);
    await expect(box).toBeVisible();
    await expect(box.locator("form, input, [data-import-submit]")).toHaveCount(
      0,
    );
    const file = box.locator("[data-import-featured-file]");
    await expect(file).toBeVisible();
    const opened = await page.request.get((await file.getAttribute("href"))!);
    expect(opened.status()).toBe(200);
    const row = page.locator(`#certification-step-${key}`);
    // "Quem faz" numa coluna só (dono, 05/12/2026).
    await expect(row.locator("[data-import-actor]")).toHaveText(
      "OCP (certificação)",
    );
    await expect(
      row.locator("form, input, [data-import-submit], a[href$='-featured']"),
    ).toHaveCount(0);
  }
  await expect(page.locator("#certification-step-cert_seal")).toContainText(
    "SELO-E2E-1",
  );
  // 6e. Agência: com a arte validada e o certificado, a arte final com o
  // selo; e aplica o selo na arte, que a Wellmix confere (fase 5d,
  // docs/MILESTONES.md: o Contrato espera o marco Certificação inteiro).
  await login(page, "agencia@design.com");
  await fillMyRequirements(page, orderUrl);
  await sendStep(page, orderUrl, "certification", "cert_seal_art", {
    file: true,
  });
  await login(page, "admin@wellmix.com");
  await validateStep(page, orderUrl, "certification", "cert_seal_art");
  // 6f. Aprovações do mapa no fim dos marcos (docs/MILESTONES.md): o GP
  // aprova o cadastro e a certificação, o Comprador o material de arte.
  await login(page, "admin@wellmix.com");
  await approveMilestoneRows(page, orderUrl, [
    /Cadastro e fiscal aprovados pelo GP/,
    /Certificação aprovada pelo GP/,
  ]);

  // 7. Contrato: o documento traz a arte final; a Wellmix sobe o arquivo
  // assinado e carimbado, depois o fornecedor.
  await login(page, "admin@wellmix.com");
  // 7a. Pedido de amostras (P17): antes de assinar, a Wellmix gera o pedido
  // de amostras (5 × 3 por variante; o produto não tem variantes: 15).
  await page.goto(`${orderUrl}/purchase-order`);
  await expect(page.locator("[data-sign-wait-samples]")).toBeVisible();
  await page.goto(`${orderUrl}/samples`);
  await expect(page.locator("[data-sample-total]")).toHaveText("15");
  await Promise.all([
    page.waitForURL(/[?&]decided=ordered/),
    page.locator("form[data-sample-order-create] button[type=submit]").click(),
  ]);
  await expect(page.locator("[data-sample-order-status=sent]")).toBeVisible();
  await page.goto(`${orderUrl}/purchase-order`);
  await expect(page.locator("[data-contract-final-arts] li")).toHaveCount(1);
  await uploadSignedContract(page, orderUrl);
  await expect(
    page.locator("[data-order-signature=wellmix][data-signed=yes]"),
  ).toBeVisible();
  await expect(
    page.locator("[data-order-signature=supplier][data-signed=no]"),
  ).toBeVisible();
  await login(page, "supplier.a@china.com");
  const pdfResponse = await page.request.get(
    `${orderUrl.replace("/app/orders/", "/api/orders/")}/purchase-order`,
  );
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()["content-type"]).toBe("application/pdf");
  expect((await pdfResponse.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await uploadSignedContract(page, orderUrl);
  await expect(
    page.locator("[data-order-signature=supplier][data-signed=yes]"),
  ).toBeVisible();
  await expect(
    page.locator("[data-order-document-status=signed]"),
  ).toBeVisible();
  // O fornecedor aceita o pedido de amostras à parte.
  await page.goto(`${orderUrl}/samples`);
  const accept = page.locator("form[data-sample-order-accept]");
  await accept.locator("input[name=name]").fill("Li Wei");
  await accept.locator("input[name=agree]").check();
  await Promise.all([
    page.waitForURL(/[?&]accepted=1/),
    accept.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator("[data-sample-order-status=accepted]"),
  ).toBeVisible();

  // Assinado pelos dois: a produção espera o sinal (mapa, P12?/P12).
  await login(page, "admin@wellmix.com");
  await openOrder(page, orderUrl);
  await expect(page.locator('[data-milestone="down-payment"]')).toHaveAttribute(
    "data-milestone-state",
    "active",
  );

  // 8. Pagamento ao fornecedor: a condição do cadastro do fornecedor,
  // parcela 1 (o sinal) vence no pedido. Financeiro é só do admin.
  await login(page, "operador@wellmix.com");
  await page.goto("/app/payables");
  await page.waitForURL(/\/app\?denied=payables/);
  await login(page, "admin@wellmix.com");
  await page.goto("/app/payables");
  await expect(
    page.locator(`[data-payable-row="${orderNumber}-1"]`),
  ).toBeVisible();
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-terms-text]")).toContainText(
    /30% na data do pedido \+ 70% 90 dias após a entrega/,
  );
  await Promise.all([
    page.waitForURL(/paid=transfer_copied/),
    page.getByRole("button", { name: /Copiar dados para o banco/ }).click(),
  ]);
  await expect(page.locator('[data-installment="1"]')).toHaveAttribute(
    "data-status",
    "requested",
  );
  // Produção: o cartão aparece para a Wellmix no pedido.
  await expect(page.locator("[data-production-card]")).toBeVisible();
  // O fornecedor confirma o recebimento na conta corrente.
  await login(page, "supplier.a@china.com");
  await page.goto("/app/account");
  await expect(
    page.locator(`[data-forecast-row="${orderNumber}-1"]`),
  ).toBeVisible();
  await page
    .locator("tr", {
      has: page.locator("td", { hasText: new RegExp(`^#${orderNumber}$`) }),
    })
    .getByRole("button", {
      name: /确认收款|Confirm receipt|Confirmar recebimento/,
    })
    .click();
  await page.waitForLoadState("networkidle");
  await openOrder(page, orderUrl);
  await expect(page.locator('[data-installment="1"]')).toHaveAttribute(
    "data-status",
    "received",
  );

  // Sinal recebido: a Diretoria de compras aprova (docs/MILESTONES.md).
  await login(page, "admin@wellmix.com");
  await approveMilestoneRows(page, orderUrl, [
    /Sinal aprovado pela Diretoria de compras/,
  ]);
  // Sinal pago e a produção sem ETD: o pedido aparece em Produção →
  // Pré-produção, com os dados da produção e o ETD (docs/FLOW_MENU.md).
  // Para a Wellmix a tela do passo é só a lista (dono, 14/11/2026: "no acesso
  // dos ADMs e gestores"); o "Resolver" abre o pedido no passo.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/flow/production/pre-production");
  const preId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  await expect(page.locator("[data-flow-production]")).toHaveCount(0);
  await Promise.all([
    page.waitForURL(
      new RegExp(`/app/flow/production/pre-production/${preId}$`),
    ),
    page
      .locator(`[data-step-order="${preId}"] [data-step-order-open]`)
      .first()
      .click(),
  ]);
  await expect(page.locator("[data-production-plan]")).toBeVisible();
  await expect(page.locator("[data-production-etd]")).toBeVisible();
  // Os dados da produção e o ETD (a Wellmix pode registrar no lugar do
  // fornecedor): só com eles a aprovação do Planner aparece (Mapa, R1).
  const plan = page.locator("[data-production-plan] form");
  await plan.locator("select[name=mode]").selectOption("factory");
  await plan.locator("[data-production-etd]").fill("2026-10-01");
  await Promise.all([
    page.waitForLoadState("networkidle"),
    plan.locator("[data-production-save]").click(),
  ]);
  expect(page.url()).not.toContain("error=");
  // O Planner aprova a pré-produção (docs/MILESTONES.md). Fase 5d: a
  // Inspeção espera o marco Pré-produção, com a aprovação.
  await approveMilestoneRows(page, orderUrl, [
    /Pré-produção \(dados e ETD\) aprovada pelo Planner/,
  ]);

  // De volta ao fornecedor: a inspeção é dele.
  await login(page, "supplier.a@china.com");
  // Menu do parceiro pelos passos dele (docs/FLOW_MENU.md): Produção →
  // Inspeção com o contador; a aba Todos traz o pedido dele; o pedido no
  // passo mostra só o que é dele (sem o cliente).
  await page.goto("/app/flow/production/inspection");
  await expect(
    page
      .locator(
        '[data-nav-link="/app/flow/production/inspection"] [data-nav-badge]',
      )
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  // Uma linha por pedido em todo passo (dono, 05/12/2026).
  await expect(page.locator("[data-step-order]").first()).toBeVisible();
  // O parceiro também só com a lista (dono, 05/12/2026: todos os lados
  // iguais); o trabalho fica no pedido no passo.
  await expect(
    page.locator("[data-flow-requirements], [data-flow-production]"),
  ).toHaveCount(0);
  await page.goto("/app/flow/production/inspection?tab=all");
  await page
    .locator(`[data-flow-all-order="${preId}"] [data-flow-all-view]`)
    .first()
    .click();
  await page.waitForURL(
    new RegExp(`/app/flow/production/inspection/${preId}$`),
  );
  // O passo do fornecedor: o relatório por produto (a tabela) e o andamento.
  await expect(page.locator("[data-inspection-walk]")).toBeVisible();
  await expect(
    page.locator("[data-inspection-sheet-row]").first(),
  ).toBeVisible();
  await expect(page.locator(`[data-flow-order="${preId}"]`)).not.toContainText(
    /Cliente|Customer|客户/,
  );
  // Passo que não é dele: não abre.
  expect(
    (await page.goto(`/app/flow/delivery/storage/${preId}`))?.status(),
  ).toBe(404);

  // 9. Inspeção (dono, 30/11/2026; docs/INSPECTION_SHEET.md, seção 6): o
  // relatório por produto é o passo. A tela do passo traz, em ordem, o
  // relatório (fotos de cada grupo e os dados que o portal não tem), o vídeo
  // da produção e a declaração de conformidade; os itens antigos por pedido
  // (fotos, peso, medidas) não existem mais.
  const inspId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  const inspStep = `/app/flow/production/inspection/${inspId}`;
  await page.goto(inspStep);
  await expect(page.locator("[data-inspection-walk]")).toBeVisible();
  await expect(
    page.locator('[data-flow-order-requirement="photo_unpacked"]'),
  ).toHaveCount(0);
  await expect(page.locator("[data-flow-inspection-report]")).toHaveCount(0);
  if (process.env.SHOT_DIR)
    await page.screenshot({
      path: `${process.env.SHOT_DIR}/step-supplier-before.png`,
      fullPage: true,
    });
  await sendInspectionSheet(page, orderUrl);
  // O vídeo e a declaração (os dois itens do fornecedor que sobram).
  await fillMyRequirements(page, orderUrl, {}, 6);
  await page.goto(inspStep);
  if (process.env.SHOT_DIR)
    await page.screenshot({
      path: `${process.env.SHOT_DIR}/step-supplier-sent.png`,
      fullPage: true,
    });
  // A Wellmix abre o pedido no passo pelo "Resolver" de Produção → Inspeção
  // e valida cada produto na tabela: validar a linha aprova o SKU (uma
  // decisão só), e o pedido segue ao Embarque. A ação volta para o passo.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/flow/production/inspection");
  await expect(page.locator("[data-flow-production]")).toHaveCount(0);
  await Promise.all([
    page.waitForURL(new RegExp(`/app/flow/production/inspection/${inspId}$`)),
    page
      .locator(`[data-step-order="${inspId}"] [data-step-order-open]`)
      .first()
      .click(),
  ]);
  await expect(page.locator("[data-inspection-walk]")).toBeVisible();
  // O marco atual vem dos marcos: o pedido está na Inspeção.
  await expect(page.locator("[data-flow-order-stage]")).toContainText(
    "Inspeção",
  );
  await expect(page.locator("[data-production-plan]")).toHaveCount(0);
  // Sem a tabela de SKUs à parte: as decisões ficam na tabela do relatório.
  await expect(page.locator("[data-sku-item]")).toHaveCount(0);
  await expect(
    page.locator("[data-inspection-sheet-reject-product]").first(),
  ).toBeAttached();
  if (process.env.SHOT_DIR)
    await page.screenshot({
      path: `${process.env.SHOT_DIR}/step-wellmix-review.png`,
      fullPage: true,
    });
  await approveInspectionSheet(page, orderUrl);
  expect(page.url()).toContain(inspStep);
  if (process.env.SHOT_DIR)
    await page.screenshot({
      path: `${process.env.SHOT_DIR}/step-wellmix-done.png`,
      fullPage: true,
    });
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-inspection-sheet-link]")).toBeVisible();
  await expect(page.locator("[data-sku-item]")).toHaveCount(0);
  await expect(page.locator("[data-sku-in-sheet]")).toBeVisible();
  // Operador da Wellmix: "Etapas do pedido" só com as tarefas dele
  // (docs/PURCHASE_ORDER.md, seção 2e). O pedido de compra é de quem o gerou
  // (o administrador, responsável interno) e os itens do Embarque são do
  // armador designado: nenhuma tarefa dele aqui, nem o card do Embarque.
  await login(page, "operador@wellmix.com");
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-stage-mine-hint]")).toBeVisible();
  await expect(page.locator("[data-stage-mine-empty]")).toBeVisible();
  await expect(page.locator("[data-stage-row]")).toHaveCount(0);
  await expect(page.locator("[data-stage-card]")).toHaveCount(0);
  // O administrador continua com a linha do tempo inteira.
  await login(page, "admin@wellmix.com");
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-stage-mine-hint]")).toHaveCount(0);
  await expect(page.getByText(/Revisão necessária/)).toHaveCount(0);
  // Fase 5d: com a produção concluída, o marco Booking e logística entra em
  // andamento, com o link para a tela do passo; o Embarque espera o booking
  // e o carregamento (fase 3 e 5d, docs/MILESTONES.md).
  const bookingRow = page.locator('[data-milestone="booking"]');
  await expect(bookingRow).toHaveAttribute("data-milestone-state", "active");
  await expect(page.locator('[data-milestone="shipment"]')).toHaveAttribute(
    "data-milestone-state",
    "waiting",
  );
  const bookingStep = await bookingRow
    .locator("[data-milestone-step-href]")
    .getAttribute("href");
  expect(bookingStep).toMatch(/^\/app\/flow\//);
  // Booking (Wellmix): na tela do passo, o botão de importar a planilha da
  // companhia marítima (tarifário de frete), que leva ao tarifário e volta
  // à tela do passo.
  await page.goto(`/app/flow/production/booking/${orderId}`);
  const tariffBox = page.locator("[data-tariff-box]");
  await expect(tariffBox).toBeVisible();
  await expect(tariffBox.locator("[data-tariff-import-link]")).toHaveAttribute(
    "href",
    /\/app\/freight\/tariff\?from=%2Fapp%2Fflow%2Fproduction%2Fbooking%2F/,
  );
  // Embarque e desembaraço (Fase D): os passos aparecem para a Wellmix.
  await openOrder(page, orderUrl);
  await showOrderRest(page);
  await expect(page.locator("[data-import-step=booking]")).toBeVisible();

  // Container na origem e documentos do embarque (docs/SHIPPING_DOCS.md):
  // booking, container vazio, check list de carga, packing list, invoice
  // (conferida com o packing list) e BL da marítima (conferido com a invoice).
  await expect(page.locator("[data-import-step=invoice_packing]")).toHaveCount(
    0,
  );
  await login(page, "admin@wellmix.com");
  await sendStep(page, orderUrl, "import-flow", "booking", { value: "BK-E2E" });
  await login(page, "operador@wellmix.com");
  await validateStep(page, orderUrl, "import-flow", "booking");
  await login(page, "supplier.a@china.com");
  await sendStep(page, orderUrl, "container-origin", "container_at_factory", {
    value: "2026-10-10",
  });
  await sendStep(page, orderUrl, "container-origin", "container_empty", {
    file: true,
  });
  await page.goto(`${orderUrl}/shipping-docs`);
  const loadForm = page.locator("form[data-shipping-load-form]");
  const loadRows = loadForm.locator("[data-load-line]");
  for (let i = 0; i < (await loadRows.count()); i++) {
    const row = loadRows.nth(i);
    const left = (
      await row.locator("[data-load-remaining]").innerText()
    ).trim();
    await row
      .locator('input[name^="add_"]')
      .fill(/^\d+$/.test(left) ? left : "1");
  }
  await Promise.all([
    page.waitForURL(/done=load/),
    loadForm.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator("[data-shipping-doc=load] [data-shipping-status]"),
  ).toHaveAttribute("data-shipping-status", "accepted");
  const packing = page.locator("form[data-shipping-form=packing_list]");
  await fillMissingWeights(page, packing);
  await Promise.all([
    page.waitForURL(/done=packing_list/),
    packing.locator("button[type=submit]").click(),
  ]);
  // Invoice da trading (login do fornecedor do pedido): bate com o packing list.
  const invoice = page.locator("form[data-shipping-form=invoice]");
  await invoice.locator("input[name=number]").fill("INV-E2E");
  await invoice.locator("input[type=file]").setInputFiles(pdf);
  await Promise.all([
    page.waitForURL(/done=invoice/),
    invoice.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator("[data-shipping-doc=invoice] [data-shipping-status]"),
  ).toHaveAttribute("data-shipping-status", "accepted");
  // Amostras (docs/SAMPLE_FLOW.md): o pedido tem pedido de amostras, então
  // o carregamento espera a amostra da China voltar à trading, depois das
  // fotos reais aprovadas. Sem agência na China designada, a Wellmix faz a
  // parte dela.
  await sendStep(page, orderUrl, "samples-flow", "samples_picked", {
    value: "2026-10-11",
  });
  await sendStep(page, orderUrl, "samples-flow", "samples_brazil", {
    value: "AWB-BR-E2E",
    file: true,
  });
  await sendStep(page, orderUrl, "samples-flow", "samples_china", {
    value: "SF-CN-E2E",
    file: true,
  });
  await login(page, "admin@wellmix.com");
  await page.goto(`${orderUrl}#samples`);
  await expect(page.locator("[data-sample-split]").first()).toBeVisible();
  await sendStep(page, orderUrl, "samples-flow", "samples_china_received", {
    value: "2026-10-12",
  });
  await page.goto(`${orderUrl}/real-media`);
  const sendForms = page.locator("form[data-real-media-send]");
  while ((await sendForms.count()) > 0) {
    const form = sendForms.first();
    await form.locator("input[type=file]").setInputFiles(png);
    await Promise.all([
      page.waitForURL(/done=uploaded/),
      form.locator("button[type=submit]").click(),
    ]);
  }
  const decideForms = page.locator("form[data-real-media-decide]");
  while ((await decideForms.count()) > 0) {
    await Promise.all([
      page.waitForURL(/done=approved/),
      decideForms.first().locator("[data-real-media-approve]").click(),
    ]);
  }
  await expect(
    page.locator("[data-real-media-status]").first(),
  ).toHaveAttribute("data-real-media-status", "approved");
  // Show room do Brasil: a Wellmix confere as peças que chegaram (as
  // esperadas já vêm preenchidas) e vendas fica sabendo.
  await page.goto(`${orderUrl}#samples`);
  const showroomForm = page.locator("form[data-showroom-form]");
  await Promise.all([
    page.waitForURL(/showroom=received/),
    showroomForm.locator("button[type=submit]").click(),
  ]);
  await expect(page.locator("[data-showroom-status]")).toHaveAttribute(
    "data-showroom-status",
    "ok",
  );
  // Vendas (docs/FLOW_MENU.md): a amostra que chegou ao Brasil vira caso em
  // Vendas → Amostras; o produto com a venda ativada (foto real aprovada),
  // em Vendas → Ofertas. Registrar a quem foi oferecido tira o caso.
  const salesOrderId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  await page.goto("/app/flow/sales/samples");
  const sampleCase = page.locator(`[data-flow-sales-case="${salesOrderId}"]`);
  await sampleCase.locator("[data-flow-sales-to]").fill("Loja Exemplo E2E");
  await Promise.all([
    page.waitForURL(/\/app\/flow\/sales\/samples\?saved=1/),
    sampleCase.locator("[data-flow-sales-submit]").click(),
  ]);
  await expect(
    page.locator(`[data-flow-sales-case="${salesOrderId}"]`),
  ).toHaveCount(0);
  await expect(
    page.locator("[data-flow-sales-offer]", { hasText: "Loja Exemplo E2E" }),
  ).toBeVisible();
  await page.goto("/app/flow/sales/offers");
  const productCase = page.locator("[data-flow-sales-case]").first();
  await productCase.locator("[data-flow-sales-to]").fill("Rede Exemplo E2E");
  await Promise.all([
    page.waitForURL(/\/app\/flow\/sales\/offers\?saved=1/),
    productCase.locator("[data-flow-sales-submit]").click(),
  ]);
  await expect(
    page.locator("[data-flow-sales-offer]", { hasText: "Rede Exemplo E2E" }),
  ).toBeVisible();
  // V3 e V7 (docs/SALES_ORDERS.md): a decisão do cliente fica na oferta e a
  // tela das ordens de venda abre com a agenda.
  await expect(page.locator("[data-offer-decide]").first()).toBeVisible();
  await page.goto("/app/sales-orders");
  await expect(page.locator("[data-sales-order-new]")).toBeVisible();
  await sendStep(page, orderUrl, "samples-flow", "samples_returned", {
    value: "Amostra devolvida à trading",
  });
  await login(page, "supplier.a@china.com");
  await validateStep(page, orderUrl, "samples-flow", "samples_returned");
  // O carregamento é conferido pela Wellmix; depois lacre e porto.
  await sendStep(page, orderUrl, "container-origin", "container_loaded", {
    value: "Carga completa",
    file: true,
  });
  await login(page, "admin@wellmix.com");
  await validateStep(page, orderUrl, "container-origin", "container_loaded");
  await login(page, "supplier.a@china.com");
  await sendStep(page, orderUrl, "container-origin", "container_sealed", {
    value: "MSCU1234567",
    file: true,
  });
  await sendStep(page, orderUrl, "container-origin", "container_at_port", {
    value: "2026-10-14",
  });
  // BL da companhia marítima, conferido com a invoice.
  await login(page, "armador@maritima.com");
  await page.goto(`${orderUrl}/shipping-docs`);
  const bl = page.locator("form[data-shipping-form=bl]");
  await bl.locator("input[name=number]").fill("BL-E2E");
  await bl.locator("input[name=containerNumber]").fill("MSCU1234567");
  await bl.locator("input[type=file]").setInputFiles(pdf);
  await Promise.all([
    page.waitForURL(/done=bl/),
    bl.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator("[data-shipping-doc=bl] [data-shipping-status]"),
  ).toHaveAttribute("data-shipping-status", "accepted");

  // 10. Embarque, desembaraço e transporte pelos parceiros do pedido.
  await login(page, "armador@maritima.com");
  // Na tela do passo Embarque (as ações saíram da página do pedido), a
  // companhia marítima não vê o comparativo (tem as tarifas das outras);
  // vê só o botão de enviar a tabela de frete dela.
  const shipmentUrl = `/app/flow/production/shipment/${orderId}`;
  await page.goto(shipmentUrl);
  await expect(page.locator("[data-tariff-box]")).toHaveCount(0);
  const uploadBox = page.locator("[data-tariff-upload-box]");
  await expect(uploadBox).toBeVisible();
  await expect(uploadBox.locator("[data-tariff-import-link]")).toHaveAttribute(
    "href",
    /\/app\/freight\/tariff\?from=%2Fapp%2Fflow%2Fproduction%2Fshipment%2F/,
  );
  // A previsão de chegada espera a data de embarque (ainda não é ação) e
  // nunca fica antes dela.
  await expect(
    page.locator("[data-step-actions] input[type=date]"),
  ).toHaveCount(1);
  const shipDate = page.locator("[data-step-actions] input[type=date]").first();
  await shipDate.fill("2026-10-15");
  await shipDate
    .locator("xpath=ancestor::form[1]")
    .locator("button[type=submit]")
    .click();
  await page.waitForLoadState("networkidle");
  await page.goto(shipmentUrl);
  const eta = page.locator('input[type=date][min="2026-10-15"][data-ready]');
  await eta.fill("2026-10-14");
  await expect(page.locator("[data-date-error]")).toBeVisible();
  await eta.fill("2026-10-15");
  await expect(page.locator("[data-date-error]")).toHaveCount(0);
  await fillMyRequirements(page, orderUrl);
  // O analista aprova o embarque que a marítima informou (mapa R27; dono,
  // 05/12/2026: "a marítima registra, com o analista aprovando").
  await login(page, "admin@wellmix.com");
  await page.goto(shipmentUrl);
  const shippedApproval = page.locator(
    '[data-step-action=open][data-flow-order-requirement^="shipped_approval"]',
  );
  await Promise.all([
    page.waitForLoadState("networkidle"),
    shippedApproval.locator("form button[type=submit]").first().click(),
  ]);
  await page.goto(shipmentUrl);
  await expect(
    page.locator(
      '[data-flow-order-requirement^="shipped_approval"][data-status="done"]',
    ),
  ).toHaveCount(1);
  // Fase 5d (docs/MILESTONES.md): o Desembaraço espera o marco Embarque
  // inteiro (o rastreio do Comex interno também) e a Nota fiscal e
  // transporte, o Desembaraço inteiro: presença de carga, numerário
  // (validado e pago), canal, DI, CE Mercante e CI; a entrega, a NF.
  await login(page, "admin@wellmix.com");
  await sendStep(page, orderUrl, "container-origin", "container_tracking", {
    value: "Em trânsito",
  });
  await sendStep(page, orderUrl, "import-flow", "cargo_presence", {
    value: "2026-10-20",
  });
  await sendStep(page, orderUrl, "import-flow", "numerario", {
    amount: "1000",
    file: true,
  });
  await validateStep(page, orderUrl, "import-flow", "numerario");
  await sendStep(page, orderUrl, "import-flow", "numerario_paid", {
    file: true,
  });
  await sendStep(page, orderUrl, "import-flow", "channel", {});
  await sendStep(page, orderUrl, "import-flow", "di", {
    value: "DI-E2E",
    file: true,
  });
  await sendStep(page, orderUrl, "import-flow", "ce_mercante", {
    value: "CE-E2E",
  });
  await sendStep(page, orderUrl, "import-flow", "ci", { file: true });
  await sendStep(page, orderUrl, "import-flow", "danfe", {
    value: "NF-E2E",
    file: true,
  });
  await login(page, "despachante@comex.com");
  await fillMyRequirements(page, orderUrl);
  await login(page, "transportadora@rodo.com");
  await fillMyRequirements(page, orderUrl);

  // 11. Entrega: o cliente do pedido é a própria Wellmix (CODEMP do
  // Sankhya), sem login; a Wellmix confirma o recebimento e o pedido encerra.
  await login(page, "admin@wellmix.com");
  // Pedido entregue no CD: o recebimento aparece em Entrega → Armazenagem
  // (descarga e contagem), sem as partes do Retorno (docs/FLOW_MENU.md).
  // Só a lista para a Wellmix; o "Resolver" abre o pedido no passo.
  await page.goto("/app/flow/delivery/storage");
  const deliveredId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  await expect(page.locator("[data-flow-receiving]")).toHaveCount(0);
  await Promise.all([
    page.waitForURL(new RegExp(`/app/flow/delivery/storage/${deliveredId}$`)),
    page
      .locator(`[data-step-order="${deliveredId}"] [data-step-order-open]`)
      .first()
      .click(),
  ]);
  await expect(page.locator("[data-receiving-unloading-row]")).toBeVisible();
  await expect(page.locator("[data-receiving-ric]")).toHaveCount(0);
  await openOrder(page, orderUrl);
  await showOrderRest(page);
  // Fatura ativa (R24): com o BL conferido, o faturamento já tem vencimento.
  await expect(page.locator("[data-invoice-due]")).toBeVisible();
  // A confirmação do recebimento, na tela do passo Entrega.
  await page.goto(`/app/flow/delivery/delivery/${deliveredId}`);
  await Promise.all([
    page.waitForLoadState("networkidle"),
    page
      .locator(
        '[data-step-action=open][data-flow-order-requirement^="receipt_confirmed"] form button[type=submit]',
      )
      .first()
      .click(),
  ]);
  await openOrder(page, orderUrl);
  await expect(page.getByText(/Pedido encerrado/).first()).toBeVisible();
  await showOrderRest(page);
  // Recebimento (Fase E) e artes (Fase F) no pedido encerrado.
  await expect(page.locator("[data-receiving-card]")).toBeVisible();
  await expect(page.locator("[data-artwork-card]")).toBeVisible();
  const zip = await page.request.get(
    (await page.locator("[data-artwork-zip]").getAttribute("href"))!,
  );
  expect([200, 404]).toContain(zip.status());

  // 12. Isolamento: o fornecedor B não abre o pedido nem o contrato.
  await login(page, "supplier.b@china.com");
  expect((await page.goto(orderUrl))?.status()).toBe(404);
  expect((await page.goto(`${orderUrl}/purchase-order`))?.status()).toBe(404);

  // 13. Painéis por área, auditoria e Control Tower da Wellmix.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/dashboards?area=production");
  await expect(page.locator("[data-dash-area=production]")).toBeVisible();
  await page.goto("/app/audit");
  await expect(page.locator("[data-audit-row]").first()).toBeVisible();
  await page.goto("/app");
  await expect(page.getByText("Control Tower").first()).toBeVisible();
  // O pedido do fluxo (criado depois da reconstrução e encerrado no passo 11)
  // está no resumo, já encerrado: o recálculo por evento acompanhou o fluxo.
  await page.goto("/app?filter=closed");
  await expect(
    page.locator(
      `[data-tower-list=closed] a[href="${new URL(orderUrl).pathname}"]`,
    ),
  ).toBeVisible();

  // 14. Contas de demonstração: em Configurações todas existem; o seletor
  // "Demo" do topo troca de conta sem deslogar antes (entra como OCP) e volta.
  // (aba Acesso e manutenção.)
  await openSettingsTab(page, "acesso");
  await expect(page.locator("[data-demo-accounts]")).toBeVisible();
  // Banco de antes de um papel novo: o botão cria o que falta.
  const createDemo = page.locator("[data-demo-create]");
  if (await createDemo.isVisible()) {
    await createDemo.click();
    await page.waitForURL(/[?&]demo=\d+/);
  }
  await expect(page.locator("[data-demo-exists='0']")).toHaveCount(0);
  const demoSelect = page
    .getByRole("combobox", {
      name: /Conta de demonstração|Demo account|演示账号/,
    })
    .first();
  await demoSelect.selectOption("ocp@certifica.com");
  await page.waitForURL(/\/app$/);
  await expect(
    page.getByRole("button", { name: /Olga OCP/ }).first(),
  ).toBeVisible();
  await expect(page.locator("[data-demo-switch-error]")).toHaveCount(0);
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
