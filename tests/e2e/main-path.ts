import { expect, type Page } from "./fixtures";
import {
  approveInspectionSheet,
  checkInspectionProductScreen,
  stepItem,
  approveMilestoneRows,
  bookingSheet,
  fillMyRequirements,
  gotoProduct,
  clickPastOccupancyGate,
  fillInquiryOrderContainer,
  importAndClose,
  setOrderRecheck,
  revealRow,
  testFamily,
  keepOrderTabsOpen,
  login,
  openOrder,
  openSettingsTab,
  pdf,
  png,
  showOrderRest,
  selectAndOpenSupplierRequest,
  mp4,
  sendInspectionSheet,
  sendOrderShippingE2E,
  openChildRows,
} from "./helpers";

/*
 * Caminho principal do E2E (do Booking à entrega), o mesmo do
 * happy-path.spec.ts, num módulo para ser usado também pelo
 * parked-steps.spec.ts: as paradas (`stop`) são os pontos em que o pedido
 * está estacionado num passo (Produção, Logística na origem, Amostra,
 * Vendas e, no fim, entregue). Sem ganchos, o caminho segue direto.
 */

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
  // Booking (dono, 21/12/2026): a data do agendamento e os containers.
  if (key === "booking") {
    const date = row.locator("[data-booking-date]");
    if (await date.count())
      await date.fill(new Date().toISOString().slice(0, 10));
    const containers = row.locator("[data-booking-containers]");
    if (await containers.count()) await containers.fill("1");
  }
  await Promise.all([
    page.waitForURL(/(importStep|certStep)=submitted/),
    row.locator(`[data-import-submit="${key}"]`).click(),
  ]);
}

/** Monta a Solicitação de Container com o pedido, envia e responde o booking. */
async function sendFreightBooking(
  page: Page,
  orderNumber: string,
  value: string,
) {
  const number = orderNumber.replace(/\D/g, "");
  // Pelo endereço do passo no menu, a Solicitação de Container (dono, 23/12/2026).
  await page.goto("/app/flow/production/booking-selection");
  await page.waitForURL(/\/app\/production\/booking-requests/);
  // A tabela das combinações (dono, 24/12/2026): a linha do pedido abre o
  // trabalho de uma só.
  const group = page.locator("tr[data-freight-group]", {
    hasText: `#${number}`,
  });
  if (await group.count()) {
    await expect(page.locator("[data-freight-builder]")).toHaveCount(0);
    await group.first().locator("a").first().click();
    await page.waitForURL(/[?&]group=/);
    const builder = page.locator(
      `[data-freight-builder]:has([data-freight-row="${number}"])`,
    );
    await builder
      .locator(`[data-freight-row="${number}"] input[type=checkbox]`)
      .check();
    await expect(builder.locator('[data-freight-plan="ok"]')).toBeVisible();
    await Promise.all([
      page.waitForURL(/[?&]done=saved/),
      builder.locator("[data-freight-save]").click(),
    ]);
    await Promise.all([
      page.waitForURL(/[?&]done=sent/),
      page.locator("[data-freight-send]").click(),
    ]);
  } else {
    // O portal já fechou e enviou sozinho (dono, 22/12/2026): a mais nova.
    await page.goto("/app/production/booking-requests?tab=list");
    await page.locator("[data-freight-booking] a").first().click();
    await page.waitForURL(/booking-requests\/[^/?]+$/);
    await expect(page.locator("[data-freight-orders]")).toContainText(
      `#${number}`,
    );
  }
  await expect(page.locator("[data-freight-sheet]")).toContainText(
    `#${number}`,
  );
  // O agente de carga (o único cadastrado já vem escolhido) responde o
  // booking da solicitação, para todos os pedidos dela.
  const bookingUrl = page.url().split("?")[0];
  await login(page, "agente@cargo.com");
  await page.goto(bookingUrl);
  await expect(page.locator("[data-freight-sheet]")).toContainText(
    `#${number}`,
  );
  await page.locator("input[name=value]").fill(value);
  // Só o draft de BL (dono, 28/12/2026).
  await page.locator("input[type=file][name=bl]").setInputFiles(pdf);
  await page
    .locator("input[name=bookingDate]")
    .fill(new Date().toISOString().slice(0, 10));
  // O navio e as datas (dono, 22/12/2026).
  await page.locator("input[name=carrier]").fill("Armador E2E");
  await page.locator("input[name=vessel]").fill("Navio E2E");
  await page.locator("input[name=voyage]").fill("001E");
  await page.locator("input[name=vesselEtd]").fill("2027-02-01");
  await page.locator("input[name=vesselEta]").fill("2027-03-18");
  await Promise.all([
    page.waitForURL(/[?&]done=answered/),
    page.locator("[data-freight-answer]").click(),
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

/** Pontos do caminho em que o pedido fica parado num passo. */
export type MainPathStop =
  "production" | "loading" | "sample" | "sales" | "delivered";

export interface MainPathContext {
  orderUrl: string;
  orderId: string;
  orderNumber: string;
  /** Pedidos de amostras: a 1 vai ao show room no Brasil; a 5, à agência na China. */
  brazil: SampleOrderRef;
  china: SampleOrderRef;
}

export interface SampleOrderRef {
  url: string;
  id: string;
  number: string;
}

/** O pedido de amostra N do Master control, pela tela do pai. */
async function sampleOrderRef(
  page: Page,
  parentUrl: string,
  index: number,
): Promise<SampleOrderRef> {
  await openOrder(page, parentUrl);
  const href = await page
    .locator("[data-order-sample-child-link]")
    .nth(index - 1)
    .getAttribute("href");
  const url = new URL(href!, page.url());
  await page.goto(url.href);
  await expect(page.locator("[data-order-round-of]")).toContainText(
    `Amostra ${index} do Master control`,
  );
  const text = await page
    .getByText(/Pedido #\d+/)
    .first()
    .textContent();
  return {
    url: `${url.origin}${url.pathname}`,
    id: url.pathname.split("/").pop()!,
    number: text!.match(/#(\d+)/)![1],
  };
}

/** Contrato e sinal do pedido de amostra, como o de qualquer entrega. */
async function signAndPaySample(page: Page, sample: SampleOrderRef) {
  await login(page, "supplier.a@china.com");
  await uploadSignedContract(page, sample.url);
  await login(page, "admin@wellmix.com");
  await openOrder(page, sample.url);
  await Promise.all([
    page.waitForURL(/paid=transfer_copied/),
    page.getByRole("button", { name: /Copiar dados para o banco/ }).click(),
  ]);
  await login(page, "supplier.a@china.com");
  await page.goto("/app/account");
  const row = page
    .locator("tr", {
      has: page.locator("td", { hasText: new RegExp(`^#${sample.number}$`) }),
    })
    .filter({
      has: page.locator("button", {
        hasText: /确认收款|Confirm receipt|Confirmar recebimento/,
      }),
    });
  await revealRow(row);
  await row
    .first()
    .getByRole("button", {
      name: /确认收款|Confirm receipt|Confirmar recebimento/,
    })
    .click();
  await page.waitForLoadState("networkidle");
  await login(page, "admin@wellmix.com");
  await approveMilestoneRows(page, sample.url, [
    /Sinal aprovado pela Diretoria de compras/,
  ]);
}

/**
 * Passo Amostra do pedido de amostra (docs/SAMPLE_FLOW.md, "Passo Amostra em
 * três blocos"): as fotos e o vídeo do Supplier, a aprovação da Wellmix, os
 * dados com a data da retirada e as caixas; tudo aprovado, a retirada fecha.
 */
async function completeSamplePickup(page: Page, sample: SampleOrderRef) {
  const step = `/app/flow/production/sample/${sample.id}`;
  await login(page, "supplier.a@china.com");
  await page.goto(step);
  const items = await page
    .locator("[data-step-product]")
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-step-product")!),
    );
  expect(items.length).toBeGreaterThan(0);
  const action = (key: string) =>
    page.locator(
      `[data-step-action="open"][data-flow-order-requirement="${key}"]`,
    );
  for (const item of items)
    for (const [base, file] of [
      ["sample_photo_scale", png],
      ["sample_photo_package", png],
      ["sample_video", mp4],
    ] as const) {
      await page.goto(`${step}?item=${item}`);
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST"),
        action(`${base}__${item}`)
          .locator("input[type=file]")
          .first()
          .setInputFiles(file),
      ]);
      await page.waitForLoadState("networkidle");
      expect(page.url()).not.toContain("error=");
    }
  await login(page, "admin@wellmix.com");
  for (const item of items) {
    await page.goto(`${step}?item=${item}`);
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST"),
      action(`sample_review__${item}`)
        .locator("form button[type=submit]")
        .first()
        .click(),
    ]);
    await page.waitForLoadState("networkidle");
  }
  await login(page, "supplier.a@china.com");
  await page.goto(step);
  await page.locator("[data-shipping-build-box]").first().click();
  const box = page.locator("form[data-shipping-new-box]");
  const quantities = box.locator("[data-shipping-box-qty]");
  await expect(quantities.first()).toBeVisible();
  for (let i = 0; i < (await quantities.count()); i++)
    await quantities
      .nth(i)
      .fill((await quantities.nth(i).getAttribute("max"))!);
  for (const size of ["lengthCm", "widthCm", "heightCm"])
    await box.locator(`[data-shipping-box-size="${size}"]`).fill("30");
  await box.locator("[data-shipping-box-label]").fill("CX-E2E");
  await box
    .locator('input[type=file]:not([name="video"])')
    .first()
    .setInputFiles(png);
  await box.locator("[data-shipping-box-video]").setInputFiles(mp4);
  await box.locator("[data-shipping-box-close]").click();
  await expect(page.locator("[data-shipping-box]")).toHaveCount(1);
  await page.goto(step);
  await page.locator("[data-shipping-pickup]").fill("2026-10-11");
  await sendOrderShippingE2E(page, step, { keepPage: true });
  await login(page, "admin@wellmix.com");
  await page.goto(`${step}#order-shipping`);
  const yes = page.locator("[data-shipping-yes]");
  for (let i = 0; i < (await yes.count()); i++) await yes.nth(i).check();
  const destination = page.locator("[data-shipping-destination-input]");
  if (await destination.count())
    await destination.selectOption("Porto de Santos, Brazil");
  await page.locator("[data-shipping-review-save]").first().click();
  await page.waitForURL(/shippingDone=approved/);
}

/** Ganchos das paradas: rodam com o pedido no passo e o caminho segue depois. */
export type MainPathHooks = Partial<
  Record<MainPathStop, (ctx: MainPathContext) => Promise<void>>
>;

/**
 * Caminho inteiro, do Booking à entrega (com o container e os documentos do
 * embarque). Depois de cada gancho, volta ao login que o caminho usava ali.
 */
export async function walkMainPath(page: Page, hooks: MainPathHooks = {}) {
  const reached: MainPathStop[] = [];
  let ctx: MainPathContext | null = null;
  const stop = async (name: MainPathStop, relogin: string) => {
    reached.push(name);
    const hook = hooks[name];
    if (!hook || !ctx) return;
    await hook(ctx);
    await login(page, relogin);
  };
  // Caminho inteiro, do Booking à entrega (com o container e os documentos do embarque).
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

  // 1. Booking por planilha: dois fornecedores com o mesmo tipo de item.
  await login(page, "admin@wellmix.com");
  // O caminho anda à mão pelo NCM, MOQ e prazo do pedido: a reconferência
  // ligada (dono, 15/12/2026; o padrão, que fecha sozinho, fica no teste do
  // book, tests/e2e/booking-supplier-request.spec.ts).
  await setOrderRecheck(page, true);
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

  // 4. A Wellmix marca "Necessita amostragem" (o padrão é desmarcado; dono,
  // 27/11/2026) antes de decidir: a aprovação fecha a amostragem (dono,
  // 10/12/2026), então a amostra corre durante a consulta
  // (docs/SUPPLIER_SAMPLING.md): o fornecedor manda a foto da peça, a
  // Wellmix valida, aprova a resposta e cadastra o produto vencedor.
  await login(page, "admin@wellmix.com");
  await page.goto(itemUrl);
  await page.click("[data-sampling-need-toggle=yes]");
  await page.waitForURL(/[?&]samplingNeed=yes/);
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
  await page.goto(itemUrl);
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  // Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
  // cadastro fica na tela própria; a busca no catálogo fica nela.
  // Trava da Pre-order no cadastro (dono, 16/12/2026): o Comprador inicia,
  // cadastra e, depois, cria o pedido.
  await login(page, "operador@wellmix.com");
  await page.goto(`/app/product-registration/${requestId}`);
  await page.click("[data-registration-lock-start]");
  await page.waitForURL(/[?&]lock=started/);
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
  await login(page, "admin@wellmix.com");

  // 5. Criar pedido (dono, 28/12/2026): a confirmada vira pedido na hora; com
  // o container incompleto, segue em "Em andamento", com o botão.
  await page.goto("/app/supplier-requests?tab=closed");
  await expect(
    page.locator(`[data-supplier-request-row="${requestId}"]`),
  ).toHaveCount(0);
  await page.goto("/app/supplier-requests");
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
  // O pedido da consulta nasce pai (dono, 17/12/2026: a amostra é um pedido
  // filho, e o de uma entrega só também vira pai): a Preparação é no pai, e
  // do contrato em diante o caminho segue na 1ª entrega (seção 7).
  let orderUrl = page.url().split("?")[0];
  let orderNumber = (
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
  // No book, a coluna Ligação com a mesma linhagem numa linha (dono,
  // 17/12/2026): Seleção → Consulta → Pedido, sem os produtos.
  const lotHref = await page
    .locator('[data-order-origin] [data-entity-link="book"]')
    .first()
    .getAttribute("href");
  await page.goto(lotHref!);
  const lineage = page.locator(
    `[data-booking-item-links] [data-entity-lineage]:has(a[href="/app/supplier-requests/${requestId}"])`,
  );
  await expect(lineage.first()).toBeVisible();
  await expect(
    lineage.first().locator(`a[href="${new URL(orderUrl).pathname}"]`),
  ).toBeVisible();
  await expect(
    page.locator('[data-booking-item-links] [data-entity-link="product"]'),
  ).toHaveCount(0);
  await openOrder(page, orderUrl);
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

  // Venda ao cliente e Pagamento do cliente só no pedido que vem de uma
  // venda (Venda ou TS; dono, 17/12/2026): este nasceu do book pela
  // Consulta, então nenhum dos dois aparece.
  await openOrder(page, orderUrl);
  await expect(page.locator('[data-order-section="order-sale"]')).toHaveCount(
    0,
  );
  await expect(
    page.locator('[data-order-section="customer-payment"]'),
  ).toHaveCount(0);
  await expect(page.locator("[data-order-aside]")).toHaveCount(0);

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
  // O pedido abre em outra aba (a solicitação em andamento fica).
  const historyOpen = historyRow.locator("[data-purchase-history-open]");
  await expect(historyOpen).toHaveAttribute("href", orderPath);
  await expect(historyOpen).toHaveAttribute("target", "_blank");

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
  // Ficha do produto, ciclo: a linhagem do item do book numa linha, um elo
  // por passo (dono, 17/12/2026): Book → Seleção → Consulta → Pedido.
  await page.goto(`/app/products/${productId}`);
  const cycleLineage = page.locator(
    "[data-cycle-book-item] [data-entity-lineage]",
  );
  const orderedItem = cycleLineage
    .filter({ has: page.locator(`a[href="${orderPath}"]`) })
    .first();
  await expect(orderedItem).toBeAttached();
  await expect(orderedItem.locator('[data-entity-link="book"]')).toHaveCount(1);
  await expect(
    orderedItem.locator('[data-entity-link="supplier-request"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-cycle-book-item] [data-entity-link="product"]'),
  ).toHaveCount(0);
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
  // Ficha: só os dados (a cor). As fotos que faltam avisam e não seguram o
  // pedido (dono, 23/12/2026).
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

  // 6. As raias. A arte espera a Embalagem e o certificado; a arte final
  // espera a arte. Na tela do passo Arte, a arte final ainda não é ação de
  // ninguém: não aparece entre as ações abertas.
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
  // 6. O contrato antes da Embalagem (dono, 17/12/2026): com o pedido
  // feito, a 1ª entrega (em espera) já tem o contrato, que nasce assinado
  // pela Wellmix (dono, 18/12/2026); o fornecedor sobe o dele e só então a
  // Embalagem do Master control começa.
  const parentUrl = orderUrl;
  await login(page, "admin@wellmix.com");
  await openOrder(page, parentUrl);
  await expect(page.locator('[data-milestone="art-material"]')).toHaveAttribute(
    "data-milestone-state",
    "waiting",
  );
  const firstHref = await page
    .locator('[data-order-round-child="1"]')
    .getAttribute("href");
  const firstUrl = new URL(firstHref!, page.url()).href.split("?")[0];
  const firstId = new URL(firstUrl).pathname.split("/").pop()!;
  await page.goto(`/app/flow/order/orders?tab=all&q=%23${orderNumber}`);
  await openChildRows(page);
  const contractCell = page.locator(`[data-flow-contract="${firstId}"]`);
  await expect(contractCell.locator("[data-flow-contract-pdf]")).toBeVisible();
  await expect(contractCell.locator("[data-flow-contract-xlsx]")).toBeVisible();
  // A Wellmix já nasce assinada (dono, 18/12/2026): nada a subir do lado
  // dela; a vez é do fornecedor.
  await expect(
    contractCell.locator('[data-flow-contract-signed="wellmix"]'),
  ).toBeVisible();
  await expect(
    contractCell.locator('[data-flow-contract-upload="wellmix"]'),
  ).toHaveCount(0);
  // O contrato da entrega em espera está nas Pendências do passo Contrato
  // do fornecedor (dono, 18/12/2026: o passo não ficava vazio).
  await login(page, "supplier.a@china.com");
  await page.goto("/app/flow/order/contract");
  const contractRow = page.locator(`[data-contract-row="${firstId}"]`);
  await expect(contractRow).toHaveAttribute("data-contract-side", "supplier");
  await expect(contractRow.locator("[data-contract-pdf]")).toBeVisible();
  await expect(contractRow.locator("[data-contract-open]")).toHaveAttribute(
    "href",
    `/app/orders/${firstId}/purchase-order`,
  );
  await uploadSignedContract(page, firstUrl);
  // O fornecedor abre o Master control pela lista de Pedidos e vê a visão
  // geral de todos os filhos (dono, 18/12/2026): produtos com as peças de
  // cada programação, o preço e o valor, e os pedidos filhos.
  await page.goto(`/app/flow/order/orders?tab=all&q=%23${orderNumber}`);
  await page
    .locator(
      `a[href="/app/orders/${new URL(parentUrl, "http://x").pathname.split("/").pop()}"]`,
    )
    .first()
    .click();
  await page.waitForURL(/\/app\/orders\/[^/?]+$/);
  const overview = page.locator("[data-master-overview]");
  await expect(overview).toBeVisible();
  await expect(
    overview.locator("[data-master-overview-product]").first(),
  ).toBeVisible();
  await expect(overview.locator("[data-master-overview-total]")).not.toHaveText(
    "—",
  );
  await expect(
    overview.locator(`[data-master-overview-order="${firstId}"]`),
  ).toBeVisible();
  if (process.env.E2E_SHOTS)
    await overview.screenshot({ path: `${process.env.E2E_SHOTS}/master.png` });
  await login(page, "admin@wellmix.com");
  await openOrder(page, parentUrl);
  await expect(page.locator('[data-milestone="art-material"]')).toHaveAttribute(
    "data-milestone-state",
    "active",
  );
  // 6a. Fornecedor: faca, foto em alta, MOQ e prazo, na tela do passo
  // Material de arte. Ele vê só os itens dele (dono, 13/11/2026); sem prazo
  // na resposta à solicitação, o campo do prazo vem vazio.
  await login(page, "supplier.a@china.com");
  const artMaterialUrl = `/app/flow/order/art-material/${orderPath.split("/").pop()}?item=${artItemId}`;
  await page.goto(artMaterialUrl);
  // O contrato vem antes (dono, 18/12/2026): a Embalagem não tem os botões
  // do contrato; o do pai não existe.
  const orderIdOf = orderPath.split("/").pop();
  await expect(page.locator("[data-step-contract-doc]")).toHaveCount(0);
  expect(
    (
      await page.request.get(`/api/orders/${orderIdOf}/purchase-order/xlsx`)
    ).status(),
  ).toBe(409);
  await expect(stepItem(page, /Faca \(die cut\)/).first()).toBeVisible();
  await expect(page.locator("[data-step-actions]")).not.toContainText(
    /Arte final|Certificado|Validação da arte/,
  );
  const leadTimeRow = stepItem(page, /Prazo de produção confirmado/);
  // O pedido mínimo e o prazo têm o campo na própria tela (dono, 17/12/2026:
  // o quadro Die Cut saiu do portal); nenhum atalho para outra tela.
  await expect(leadTimeRow.locator("input[name=value]")).toBeVisible();
  await expect(page.locator('main a[href*="/die-cut"]')).toHaveCount(0);
  // A pendência do Die Cut conta em Material de arte no menu (dono,
  // 17/12/2026: caía em Pedidos) e a aba Pendências do passo mostra o pedido.
  await page.goto("/app/flow/order/art-material");
  await expect(
    page
      .locator(
        '[data-nav-link="/app/flow/order/art-material"] [data-nav-badge]',
      )
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.locator(`[data-step-order="${orderPath.split("/").pop()}"]`),
  ).toBeVisible();
  // A pendência dele cai na etapa "Embalagem" e abre o produto na tela do
  // passo, com os quatro itens: die-cut, foto em alta, pedido mínimo e prazo.
  await page.goto("/app/tasks");
  // Certificação e artes não são dele: nenhuma dessas pendências aparece.
  await expect(
    page.locator(
      `[data-task-row] a[href*="${orderPath}#certification"], [data-task-row] a[href*="${orderPath}#artwork"]`,
    ),
  ).toHaveCount(0);
  const stepOrderId = orderPath.split("/").pop()!;
  // Só a etapa Embalagem: com mais de 15 pendências, a linha cai na página 2.
  await page.goto("/app/tasks?type=supplier.dieline");
  const dieCutTask = page.locator(
    `[data-task-group="supplier.dieline"]:has(a[href*="/app/flow/order/art-material/${stepOrderId}"])`,
  );
  await expect(dieCutTask).toHaveCount(1);
  await dieCutTask.getByRole("link").first().click();
  await page.waitForURL(/\/app\/flow\/order\/art-material\//);
  // O endereço antigo do quadro leva ao mesmo produto na tela do passo.
  await page.goto(`${orderPath}/die-cut?item=${artItemId}`);
  await page.waitForURL(
    new RegExp(
      `/app/flow/order/art-material/${stepOrderId}\\?item=${artItemId}$`,
    ),
  );
  // Cada envio vai na hora para o "Já feito" (dono, 17/12/2026).
  const dieRow = () => stepItem(page, /Faca \(die cut\)/).first();
  const hdRow = () => stepItem(page, /Foto em alta resolução/).first();
  // O pedido mínimo saiu da Embalagem (dono, 17/12/2026; PR 1100).
  await expect(stepItem(page, /MOQ confirmado/)).toHaveCount(0);
  for (const [row, file] of [
    [dieRow, pdf],
    [hdRow, png],
  ] as const) {
    await expect(row()).toHaveAttribute("data-step-action", "open");
    await row().locator("input[type=file]").last().setInputFiles(file);
    await expect(row()).toHaveAttribute("data-step-action", "done");
  }
  // O prazo, sem prazo na resposta, vem vazio: ele informa.
  await expect(leadTimeRow.locator("input[name=value]")).toHaveValue("");
  await leadTimeRow.locator("input[name=value]").fill("45");
  await leadTimeRow.locator("button[type=submit]").click();
  await expect(leadTimeRow).toHaveAttribute("data-step-action", "done");
  // Nada mais dele na Embalagem: tudo no "Já feito", a faca com o arquivo e
  // o prazo informado, sem o campo.
  await expect(page.locator('[data-step-action="open"]')).toHaveCount(0);
  await expect(dieRow()).toContainText(/doc\.pdf/);
  await expect(leadTimeRow).toHaveAttribute("data-status", "done");
  await expect(leadTimeRow).toContainText("45");
  // Sem o campo à vista (o da caixa de Editar só abre pelo lápis).
  await expect(
    leadTimeRow.locator("input[name=value]").filter({ visible: true }),
  ).toHaveCount(0);
  // "Já feito" com a foto em miniatura, Editar e Limpar em cada linha, e o
  // histórico do passo na lateral, acima da conversa (dono, 17/12/2026).
  await expect(
    hdRow().locator('[data-step-done-file="image"] [data-gallery-open] img'),
  ).toBeVisible();
  // A faca (PDF) segue com o link do arquivo.
  await expect(
    dieRow().locator('[data-step-done-file="file"] a[href^="/api/files/"]'),
  ).toBeVisible();
  // Com a reconferência ligada (o fornecedor confirma), o prazo se edita e
  // se limpa na própria tela.
  await expect(
    leadTimeRow.locator("button[data-step-done-edit]"),
  ).toBeVisible();
  await expect(leadTimeRow.locator("[data-step-done-clear]")).toHaveCount(1);
  const history = page.locator("[data-flow-order-side] [data-step-history]");
  await expect(
    page.locator("[data-flow-order-side] > :first-child [data-step-history]"),
  ).toBeVisible();
  for (const item of ["die_cut", "hd_photo", "lead_time_confirmed"])
    await expect(
      history.locator(
        `[data-step-history-entry="submit"][data-step-history-item^="${item}"]`,
      ),
    ).toHaveCount(1);
  // 1º acesso do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md): a 1ª vez
  // dele na tela deste produto entra no histórico do passo.
  await expect(
    history
      .locator(
        '[data-step-history-entry="access"][data-step-history-touch="screen:step"]',
      )
      .first(),
  ).toBeVisible();
  // Editar o prazo: o campo vem com o valor; o histórico mostra a mudança.
  await leadTimeRow.locator("button[data-step-done-edit]").click();
  const editBox = page.locator("dialog[open]");
  await expect(editBox.locator("input[name=value]")).toHaveValue("45");
  await editBox.locator("input[name=value]").fill("50");
  await editBox.locator("button[type=submit]").click();
  await expect(leadTimeRow).toContainText("50");
  await expect(
    history.locator(
      '[data-step-history-entry="edit"][data-step-history-item^="lead_time"]',
    ),
  ).toContainText("45");
  // Editar a foto: a nova vira a principal; o histórico conta a alteração.
  await hdRow().locator("button[data-step-done-edit]").click();
  await page
    .locator("dialog[open] input[type=file]")
    .first()
    .setInputFiles(png);
  await expect(
    history.locator(
      '[data-step-history-entry="edit"][data-step-history-item^="hd_photo"]',
    ),
  ).toHaveCount(1);
  // Limpar: a foto em alta volta para as abertas, sem as fotos.
  page.once("dialog", (d) => d.accept());
  await hdRow().locator("[data-step-done-clear] button").click();
  await expect(page.locator("[data-step-done-cleared]")).toBeVisible();
  await expect(hdRow()).toHaveAttribute("data-step-action", "open");
  await expect(
    history.locator(
      '[data-step-history-entry="clear"][data-step-history-item^="hd_photo"]',
    ),
  ).toHaveCount(1);
  // E se envia de novo pela ação aberta, que volta na hora para o "Já feito".
  await hdRow().locator("input[type=file]").first().setInputFiles(png);
  await expect(hdRow()).toHaveAttribute("data-step-action", "done");
  // "+" (pedido de 14/11/2026, que era do quadro Die Cut): mais uma foto no
  // item, como anexo próprio; a miniatura passa a contar as duas.
  await hdRow()
    .locator("[data-step-done-add] input[type=file]")
    .setInputFiles(png);
  await expect(
    history.locator(
      '[data-step-history-entry="photoAdd"][data-step-history-item^="hd_photo"]',
    ),
  ).toHaveCount(1);
  await expect(hdRow().locator("[data-gallery-open]")).toContainText("2");
  await fillMyRequirements(page, orderUrl);
  // O certificado vem antes da arte (dono, 02/01/2027): com a Embalagem
  // pronta e sem ele, o pedido ainda não está no Artwork da agência.
  let orderId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  await login(page, "agencia@design.com");
  await page.goto("/app/flow/order/art");
  await expect(
    page.locator(`[data-agency-pool-order="${orderId}"]`),
  ).toHaveCount(0);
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
  // Conversa de cada produto na linha (dono, 21/12/2026, P7): o ícone da
  // linha abre só a conversa daquele produto, sem a lista dos outros.
  await page
    .locator(
      `[data-step-product="${memorialItem}"] [data-chat-open="item:${memorialItem}"]`,
    )
    .click();
  await expect(page.locator("[data-chat-drawer]")).toBeVisible();
  await expect(
    page.locator(`[data-chat-item-fixed="${memorialItem}"]`),
  ).toBeVisible();
  await expect(page.locator("[data-chat-item]")).toHaveCount(0);
  await page.locator("[data-chat-close]").first().click();
  await expect(page.locator("[data-chat-drawer]")).toHaveCount(0);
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
  // Pendências, Todos no passo e Todos os pedidos (dono, 23/12/2026: a lista
  // saiu do menu do parceiro e virou aba do passo dele).
  await expect(page.locator("[data-flow-tab]")).toHaveCount(3);
  await expect(page.locator('[data-nav-link="/app/orders"]')).toHaveCount(0);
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
  // Um processo só (dono, 05/12/2026; docs/ARTWORK.md): com a Embalagem e o
  // certificado na mão, a agência já tem a arte para enviar, sem a
  // aprovação do material pelo Comprador (que saiu).
  await login(page, "agencia@design.com");
  // Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): o pedido
  // nasce sem agência; a agência o acha no bolsão e inicia o trabalho, e o
  // pedido fica travado para ela, com o prazo contando.
  const poolOrderId = orderPath.split("/").pop();
  await page.goto("/app/flow/order/art");
  await page
    .locator(`[data-agency-pool-order="${poolOrderId}"] [data-agency-start]`)
    .click();
  await expect(
    page.locator(`[data-agency-lock="${poolOrderId}"]`),
  ).toBeVisible();
  await expect(
    page.locator(`[data-agency-pool-order="${poolOrderId}"]`),
  ).toHaveCount(0);
  const artUrl = `/app/flow/order/art/${orderPath.split("/").pop()}?item=${artItemId}`;
  await page.goto(artUrl);
  await expect(
    page.locator(
      '[data-step-actions] [data-step-action="open"] form:has(input[name=requirementId])',
    ),
  ).not.toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(
    /Material de arte aprovado pelo Comprador/,
  );
  // 6b. Agência: envia a arte; com o certificado já na mão, a arte final
  // com o selo fica liberada em seguida.
  await login(page, "agencia@design.com");
  await fillMyRequirements(page, orderUrl, {}, 1);
  await page.goto(artUrl);
  await expect(stepItem(page, /^Layout da Embalagem ·/)).toHaveAttribute(
    "data-status",
    "done",
  );
  await expect(
    page.locator(
      '[data-step-action=open][data-flow-order-requirement^="art_final"]',
    ),
  ).toHaveCount(1);
  // Artwork pronto (dono, 17/12/2026): sem revisão nem validação da Wellmix.
  await expect(
    page.locator('[data-flow-order-requirement^="art_review__"]'),
  ).toHaveCount(0);
  // A Wellmix acompanha o passo Artwork pronto (menu por blocos,
  // docs/FLOW_MENU.md).
  await login(page, "admin@wellmix.com");
  // Aba "Todos no passo": todos os pedidos no passo, de qualquer
  // responsável, com o link para o detalhe (docs/FLOW_MENU.md).
  await page.goto("/app/flow/order/art?tab=all");
  await openChildRows(page);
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
      .locator(`[data-flow-all-order="${allOrderId}"] [data-flow-all-number]`)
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
  // O pedido no passo Artwork pronto: a tabela dos produtos, o produto abre
  // só o dele.
  await page.goto(`/app/flow/order/art/${orderId}`);
  // Como o passo anda (dono, 05/12/2026): a ordem de cada produto, com o
  // material do fornecedor antes da arte; o briefing saiu do passo e é
  // escrito na Seleção (dono, 17/12/2026).
  await expect(page.locator('[data-step-flow-stage="material"]')).toBeVisible();
  await expect(
    page.locator('[data-step-flow-stage="certificate"]'),
  ).toBeVisible();
  await expect(page.locator('[data-step-flow-stage="brief"]')).toHaveCount(0);
  // No pedido, a tabela dos produtos; o produto abre só o dele.
  const artProduct = page
    .locator("[data-step-products] [data-step-product]")
    .first();
  await expect(artProduct).toBeVisible();
  await expect(
    artProduct.locator('[data-step-product-state^="art_review:"]'),
  ).toHaveCount(0);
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
  // Conversa do passo (dono, 04/12/2026, H05; roteiro I5 em
  // docs/INTERACOES.md): a Wellmix conversa com a agência ou o fornecedor
  // sem sair da tela do passo. No passo Arte a conversa é só com a agência
  // (dono, 05/12/2026). O "Pedido à agência" saiu do passo (dono,
  // 21/12/2026, D6c): o briefing fica na Seleção e o recado vai pela
  // conversa.
  // O produto é uma tela só dele: a conversa dele na coluna da direita; o
  // designer fica na coluna da direita do pedido (dono, 05/12/2026).
  await expect(
    page.locator('[data-flow-order-side="product"] [data-chat-preview]'),
  ).toBeVisible();
  await expect(page.locator("[data-step-products]")).toHaveCount(0);
  // Sem a tabela dos produtos no briefing; os dados do produto ficam no
  // quadro do material.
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
  // Quem faz a arte é quem travou o pedido no bolsão (dono, 21/12/2026, D6b):
  // o cartão só mostra com quem está, sem a escolha do designer à mão.
  await expect(orderSide.locator("[data-artwork-designer-box]")).toBeVisible();
  await expect(orderSide.locator("[data-art-brief-product]")).toHaveCount(0);
  await expect(page.locator("[data-art-brief-text]")).toHaveCount(0);
  // 6d. Certificadora (OCP) do pedido: no cartão Certificação, o memorial e
  // o selo; o certificado das raias já foi (dono, 14/11/2026). O despachante não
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
  await login(page, "ocp@certifica.com");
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
  // selo; e aplica o selo na arte, que já vale: quem envia valida pela agência (dono,
  // 31/12/2026; fase 5d,
  // docs/MILESTONES.md: o Contrato espera o marco Certificação inteiro).
  await login(page, "agencia@design.com");
  await fillMyRequirements(page, orderUrl);
  await sendStep(page, orderUrl, "certification", "cert_seal_art", {
    file: true,
  });
  // Artwork pronto (dono, 17/12/2026): o Supplier baixa o artwork (a arte com
  // o selo); o download fecha o item "Artwork baixado pelo Supplier".
  await page.goto(`/app/flow/order/art/${orderId}?item=${artItemId}`);
  // A foto do "Já feito" abre a galeria; a foto grande leva ao arquivo.
  await page
    .locator(
      `[data-flow-order-requirement="art_final__${artItemId}"] [data-gallery-open]`,
    )
    .click();
  const finalHref = await page
    .locator('[data-gallery] a[href^="/api/files/"]')
    .getAttribute("href");
  await login(page, "supplier.a@china.com");
  const artwork = await page.request.get(finalHref!);
  expect(artwork.status()).toBe(200);
  await login(page, "admin@wellmix.com");
  await expect(async () => {
    await page.goto(`/app/flow/order/art/${orderId}?item=${artItemId}`);
    await expect(
      stepItem(page, /^Artwork baixado pelo Supplier/),
    ).toHaveAttribute("data-status", "done", { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  // 6f. Aprovações do mapa no fim dos marcos (docs/MILESTONES.md): o GP
  // aprova o cadastro e a certificação, o Comprador o material de arte.
  await login(page, "admin@wellmix.com");
  await approveMilestoneRows(page, orderUrl, [
    /Cadastro e fiscal aprovados pelo GP/,
    /Certificação aprovada pelo GP/,
  ]);

  // 7. Contrato, já assinado antes da Embalagem (dono, 17/12/2026).
  await login(page, "admin@wellmix.com");
  // 7a. O pai não tem documento (dono, 17/12/2026): a tela lista os dos
  // filhos, a 1ª entrega e o pedido de amostras, que nasceu com o pedido
  // (5 × 3 por variante; o produto não tem variantes: 15).
  const parentApi = parentUrl.replace("/app/orders/", "/api/orders/");
  expect((await page.request.get(`${parentApi}/purchase-order`)).status()).toBe(
    409,
  );
  await page.goto(`${parentUrl}/purchase-order`);
  await expect(page.locator("[data-order-document-children]")).toBeVisible();
  await expect(
    page.locator('[data-order-document-child="1"][data-ready=yes]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-order-document-child="sample-1"][data-ready=yes]'),
  ).toBeVisible();
  await openOrder(page, parentUrl);
  const sampleHref = await page
    .locator("[data-order-sample-child-link]")
    .first()
    .getAttribute("href");
  const sampleApi = new URL(sampleHref!, page.url()).pathname.replace(
    "/app/orders/",
    "/api/orders/",
  );
  for (const file of ["purchase-order", "purchase-order/xlsx"])
    expect((await page.request.get(`${sampleApi}/${file}`)).status()).toBe(200);
  await page.goto(sampleHref!);
  await expect(page.locator("[data-order-round-of]")).toContainText(
    "Amostra 1 do Master control",
  );
  // Do contrato em diante, a 1ª entrega (a Preparação pronta a fez começar).
  await openOrder(page, parentUrl);
  orderUrl = firstUrl;
  orderId = new URL(orderUrl).pathname.split("/").pop()!;
  await openOrder(page, orderUrl);
  orderNumber = (
    await page
      .getByText(/Pedido #\d+/)
      .first()
      .textContent()
  )?.match(/#(\d+)/)?.[1];
  const brazil = await sampleOrderRef(page, parentUrl, 1);
  const china = await sampleOrderRef(page, parentUrl, 5);
  await openOrder(page, orderUrl);
  ctx = { orderUrl, orderId, orderNumber: orderNumber!, brazil, china };
  await page.goto(`${orderUrl}/purchase-order`);
  await expect(
    page.locator("[data-order-signature=wellmix][data-signed=yes]"),
  ).toBeVisible();
  await expect(
    page.locator("[data-order-signature=supplier][data-signed=yes]"),
  ).toBeVisible();
  // Tabela dos produtos no padrão e sem a folha (dono, 18/12/2026;
  // docs/ORDER_SIGNATURE.md, "Tela do contrato no padrão").
  await expect(page.locator("[data-contract-products]")).toBeVisible();
  await expect(page.locator("[data-contract-product]").first()).toBeVisible();
  await expect(page.locator("[data-order-total]")).toBeVisible();
  await expect(page.locator("[data-order-sheet]")).toHaveCount(0);
  await login(page, "supplier.a@china.com");
  const pdfResponse = await page.request.get(
    `${orderUrl.replace("/app/orders/", "/api/orders/")}/purchase-order`,
  );
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()["content-type"]).toBe("application/pdf");
  expect((await pdfResponse.body()).subarray(0, 5).toString()).toBe("%PDF-");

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
  // A tabela pagina (15 linhas): com os pedidos de outros testes, a linha
  // pode estar noutra página; ela pede para aparecer.
  await revealRow(page.locator(`[data-forecast-row="${orderNumber}-1"]`));
  await expect(
    page.locator(`[data-forecast-row="${orderNumber}-1"]`),
  ).toBeVisible();
  // A linha pode estar noutra página da tabela (escondida): acha pelo texto
  // (o papel de botão não enxerga o que está escondido) e pede para aparecer.
  const receiptRow = page
    .locator("tr", {
      has: page.locator("td", { hasText: new RegExp(`^#${orderNumber}$`) }),
    })
    .filter({
      has: page.locator("button", {
        hasText: /确认收款|Confirm receipt|Confirmar recebimento/,
      }),
    });
  await revealRow(receiptRow);
  await receiptRow
    .first()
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
  for (const sample of [brazil, china]) await signAndPaySample(page, sample);
  // Pré-produção automática (dono, 18/12/2026; docs/PRODUCTION.md): com o
  // sinal pago, o início da produção, o ETD e o prazo da inspeção nascem
  // sozinhos. A Wellmix não tem o que fazer: a tela abre em "Todos no
  // passo", com as datas na linha e "Aguardando fornecedor" na ciência.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/flow/production/pre-production");
  const preId = new URL(orderUrl, "http://x").pathname.split("/").pop()!;
  await openChildRows(page);
  const preRow = page.locator(`[data-flow-all-order="${preId}"]`).first();
  await expect(preRow).toBeVisible();
  await expect(preRow.locator('[data-pre-production="start"]')).toContainText(
    /\d{2}\/\d{2}\/\d{4}/,
  );
  await expect(preRow.locator('[data-pre-production="etd"]')).toContainText(
    /\d{2}\/\d{2}\/\d{4}/,
  );
  await expect(
    preRow.locator('[data-pre-production="inspection"]'),
  ).toContainText(/\d{2}\/\d{2}\/\d{4}/);
  await expect(preRow.locator("[data-pre-production-ack]")).toHaveCount(0);
  // O pedido no passo: só consulta, sem o formulário dos dados da produção.
  await page.goto(`/app/flow/production/pre-production/${preId}`);
  await expect(page.locator("[data-pre-production-summary]")).toBeVisible();
  await expect(page.locator("[data-production-plan]")).toHaveCount(0);
  // O Supplier dá ciência na própria linha: a produção começou.
  await login(page, "supplier.a@china.com");
  await page.goto("/app/flow/production/pre-production");
  const ack = page
    .locator(`[data-step-order="${preId}"] [data-pre-production-ack]`)
    .first();
  await expect(ack).toBeVisible();
  await Promise.all([page.waitForURL(/saved=1/), ack.click()]);
  await expect(page.locator(`[data-step-order="${preId}"]`)).toHaveCount(0);
  await login(page, "admin@wellmix.com");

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
  await openChildRows(page);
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

  // 9. Inspeção pelo mapa (dono, 20/12/2026; docs/INSPECTION_SHEET.md,
  // seção 10): por produto, as fotos 1 a 6, o vídeo e os dados, e a Wellmix
  // diz Sim ou Não a cada um.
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
  // O produto no passo (dono, 19/12/2026): o ícone padrão no fim da linha
  // abre a tela do produto; no celular, fotos e dados um embaixo do outro.
  await checkInspectionProductScreen(page, orderUrl);
  // O vídeo do produto substitui o vídeo da produção e a declaração (dono,
  // 20/12/2026): o fornecedor não tem outro item na Inspeção.
  await sendInspectionSheet(page, orderUrl);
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
  // A reprovação pela qualidade fica na tela do produto, com o Sim e o Não.
  const firstRow = (await page
    .locator("[data-inspection-sheet-row]")
    .first()
    .getAttribute("data-inspection-sheet-row"))!;
  await page.goto(`${inspStep}?item=${firstRow}`);
  await expect(
    page.locator("[data-inspection-sheet-reject-product]").first(),
  ).toBeAttached();
  await expect(page.locator("[data-evidence-yes]").first()).toBeVisible();
  await page.goto(inspStep);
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
  // A primeira inspeção abre a Amostra nos pedidos de amostras, e a entrega
  // não entra (dono, 23/12/2026).
  await page.goto("/app/flow/production/sample?tab=all");
  await openChildRows(page);
  for (const sample of [brazil, china])
    await expect(
      page.locator(`[data-flow-all-order="${sample.id}"]`),
    ).not.toHaveCount(0);
  await expect(page.locator(`[data-flow-all-order="${orderId}"]`)).toHaveCount(
    0,
  );
  // Inspecionado, o pedido vai à Produção e ao Booking (dono, 23/12/2026).
  await stop("production", "admin@wellmix.com");
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-inspection-sheet-link]")).toBeVisible();
  await expect(page.locator("[data-sku-item]")).toHaveCount(0);
  await expect(page.locator("[data-sku-in-sheet]")).toBeVisible();
  // Operador da Wellmix: "Etapas do pedido" só com as tarefas dele
  // (docs/PURCHASE_ORDER.md, seção 2e). Desde 16/12/2026 só um Comprador
  // cria o pedido (docs/INQUIRY_ORDER.md, seção 18): o operador do teste é o
  // Comprador que o gerou e o responsável interno, e vê as tarefas dele.
  await login(page, "operador@wellmix.com");
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-stage-mine-hint]")).toBeVisible();
  await expect(page.locator("[data-stage-mine-empty]")).toHaveCount(0);
  // O administrador continua com a linha do tempo inteira.
  await login(page, "admin@wellmix.com");
  await openOrder(page, orderUrl);
  await expect(page.locator("[data-stage-mine-hint]")).toHaveCount(0);
  await expect(page.getByText(/Revisão necessária/)).toHaveCount(0);
  // Com a inspeção concluída, a Produção e o Booking entram juntos em
  // andamento (dono, 23/12/2026), com o link para a tela do passo; o Embarque espera o booking
  // e o carregamento (fase 3 e 5d, docs/MILESTONES.md).
  const bookingRow = page.locator('[data-milestone="booking"]');
  await expect(bookingRow).toHaveAttribute("data-milestone-state", "active");
  await expect(page.locator('[data-milestone="shipment"]')).toHaveAttribute(
    "data-milestone-state",
    "waiting",
  );
  await expect(page.locator('[data-milestone="production"]')).toHaveAttribute(
    "data-milestone-state",
    "active",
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
  // (conferida com o packing list) e BL do agente (conferido com a invoice).
  await expect(page.locator("[data-import-step=invoice_packing]")).toHaveCount(
    0,
  );
  await login(page, "admin@wellmix.com");
  // Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): o
  // booking só sai com o pedido numa solicitação de containers cheios (98%);
  // a entrega do E2E fecha 2 containers 40HC cheios; o agente de carga
  // responde o booking na solicitação.
  await sendFreightBooking(page, orderNumber!, "BK-E2E");
  await login(page, "operador@wellmix.com");
  await validateStep(page, orderUrl, "import-flow", "booking");
  await stop("loading", "operador@wellmix.com");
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
  // O agente só carrega o draft de BL (dono, 28/12/2026): a invoice é aqui.
  await invoice.locator("input[type=file]").setInputFiles(pdf);
  await Promise.all([
    page.waitForURL(/done=invoice/),
    invoice.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator("[data-shipping-doc=invoice] [data-shipping-status]"),
  ).toHaveAttribute("data-shipping-status", "accepted");
  await stop("sample", "supplier.a@china.com");
  // Amostras (docs/SAMPLE_FLOW.md): cada pedido de amostra tem o destino
  // dele. A 5 vai à agência de marketing na China, que recebe, fotografa e
  // devolve, e a 1, ao show room no Brasil.
  for (const sample of [brazil, china])
    await completeSamplePickup(page, sample);
  await login(page, "admin@wellmix.com");
  await page.goto(`${china.url}#samples`);
  await expect(page.locator("[data-sample-split]").first()).toBeVisible();
  await login(page, "agencia@marketing.cn");
  await sendStep(page, china.url, "samples-flow", "samples_china_received", {
    value: "2026-10-12",
  });
  await page.goto(`${china.url}/real-media`);
  const sendForms = page.locator("form[data-real-media-send]");
  while ((await sendForms.count()) > 0) {
    const form = sendForms.first();
    await form.locator("input[type=file]").setInputFiles(png);
    await Promise.all([
      page.waitForURL(/done=uploaded/),
      form.locator("button[type=submit]").click(),
    ]);
  }
  await login(page, "admin@wellmix.com");
  await page.goto(`${china.url}/real-media`);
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
  await page.goto(`${brazil.url}#samples`);
  const showroomForm = page.locator("form[data-showroom-form]");
  await Promise.all([
    page.waitForURL(/showroom=received/),
    showroomForm.locator("button[type=submit]").click(),
  ]);
  await expect(page.locator("[data-showroom-status]")).toHaveAttribute(
    "data-showroom-status",
    "ok",
  );
  await stop("sales", "admin@wellmix.com");
  // Vendas (docs/FLOW_MENU.md): a amostra que chegou ao Brasil vira caso em
  // Vendas → Amostras; o produto com a venda ativada (foto real aprovada),
  // em Vendas → Ofertas. Registrar a quem foi oferecido tira o caso.
  const salesOrderId = brazil.id;
  // Oferecer a amostra só no pedido no passo (dono, 08/12/2026): a lista
  // mostra o que espera e o histórico, sem o formulário.
  await page.goto(`/app/flow/sales/samples/${salesOrderId}`);
  const sampleCase = page.locator(`[data-flow-sales-case="${salesOrderId}"]`);
  await sampleCase.locator("[data-flow-sales-to]").fill("Loja Exemplo E2E");
  await Promise.all([
    page.waitForURL(
      new RegExp(`/app/flow/sales/samples/${salesOrderId}\\?saved=1`),
    ),
    sampleCase.locator("[data-flow-sales-submit]").click(),
  ]);
  await expect(
    page.locator(`[data-flow-sales-case="${salesOrderId}"]`),
  ).toHaveCount(0);
  await page.goto("/app/flow/sales/samples");
  await expect(
    page
      .locator("[data-flow-sales-offer]", { hasText: "Loja Exemplo E2E" })
      .first(),
  ).toBeVisible();
  // Oferta do produto no pedido no passo (dono, 08/12/2026): fica ligada ao
  // pedido e ao produto; o histórico da lista mostra o produto e o pedido.
  await page.goto(`/app/flow/sales/offers/${china.id}`);
  const productCase = page
    .locator("[data-flow-sales-work=offer] [data-flow-sales-case]")
    .first();
  await productCase.locator("[data-flow-sales-to]").fill("Rede Exemplo E2E");
  await Promise.all([
    page.waitForURL(new RegExp(`/app/flow/sales/offers/${china.id}\\?saved=1`)),
    productCase.locator("[data-flow-sales-submit]").click(),
  ]);
  await expect(
    page
      .locator('[data-flow-sales-offer-link="order"]', {
        hasText: "Rede Exemplo E2E",
      })
      .first(),
  ).toBeVisible();
  await page.goto("/app/flow/sales/offers");
  await expect(
    page
      .locator("[data-flow-sales-offer]", { hasText: "Rede Exemplo E2E" })
      .first(),
  ).toBeVisible();
  // V3 e V7 (docs/SALES_ORDERS.md): a decisão do cliente fica na oferta e a
  // tela das ordens de venda abre com a agenda.
  await expect(page.locator("[data-offer-decide]").first()).toBeVisible();
  await page.goto("/app/sales-orders");
  await expect(page.locator("[data-sales-order-new]")).toBeVisible();
  await login(page, "agencia@marketing.cn");
  await sendStep(page, china.url, "samples-flow", "samples_returned", {
    value: "Amostra devolvida à trading",
  });
  await login(page, "supplier.a@china.com");
  await validateStep(page, china.url, "samples-flow", "samples_returned");
  // O carregamento da entrega não espera as amostras (dono, 23/12/2026).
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
  // BL do agente de carga, conferido com a invoice.
  await login(page, "agente@cargo.com");
  await page.goto(`${orderUrl}/shipping-docs`);
  const bl = page.locator("form[data-shipping-form=bl]");
  await bl.locator("input[name=number]").fill("BL-E2E");
  await bl.locator("input[name=containerNumber]").fill("MSCU1234567");
  await expect(bl.locator("[data-shipping-agent-file]")).toBeVisible();
  await Promise.all([
    page.waitForURL(/done=bl/),
    bl.locator("button[type=submit]").click(),
  ]);
  await expect(
    page.locator("[data-shipping-doc=bl] [data-shipping-status]"),
  ).toHaveAttribute("data-shipping-status", "accepted");

  // 10. Embarque, desembaraço e transporte pelos parceiros do pedido.
  await login(page, "agente@cargo.com");
  // Na tela do passo Embarque (as ações saíram da página do pedido), a
  // agente de carga não vê o comparativo (tem as tarifas das outras);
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
  // O analista aprova o embarque que o agente de carga informou (mapa R27; dono,
  // 05/12/2026: o parceiro registra, com o analista aprovando).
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
  await login(page, "comex@assessoria.com");
  await sendStep(page, orderUrl, "import-flow", "cargo_presence", {
    value: "2026-10-20",
  });
  await sendStep(page, orderUrl, "import-flow", "numerario", {
    amount: "1000",
    file: true,
  });
  await login(page, "admin@wellmix.com");
  await validateStep(page, orderUrl, "import-flow", "numerario");
  await sendStep(page, orderUrl, "import-flow", "numerario_paid", {
    file: true,
  });
  await login(page, "comex@assessoria.com");
  await sendStep(page, orderUrl, "import-flow", "channel", {});
  await sendStep(page, orderUrl, "import-flow", "di", {
    value: "DI-E2E",
    file: true,
  });
  await sendStep(page, orderUrl, "import-flow", "ce_mercante", {
    value: "CE-E2E",
  });
  await sendStep(page, orderUrl, "import-flow", "ci", { file: true });
  await login(page, "admin@wellmix.com");
  await sendStep(page, orderUrl, "import-flow", "danfe", {
    value: "NF-E2E",
    file: true,
  });
  await login(page, "despachante@comex.com");
  await fillMyRequirements(page, orderUrl);
  await login(page, "transportadora@rodo.com");
  // A tela de trabalho diz o que e onde entregar (dono, 23/12/2026).
  await page.goto(
    `/app/flow/delivery/delivery/${new URL(orderUrl, "http://x").pathname.split("/").pop()}`,
  );
  await expect(page.locator("[data-step-material-item]")).not.toHaveCount(0);
  for (const fact of ["container", "deliverTo", "deliveryAddress"])
    await expect(
      page.locator(`[data-step-material-fact="${fact}"]`),
    ).toBeVisible();
  await expect(page.locator('[data-step-material-file="invoice"]')).toHaveCount(
    0,
  );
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

  await stop("delivered", "admin@wellmix.com");

  // 12. Isolamento: o fornecedor B não abre o pedido nem o contrato.
  await login(page, "supplier.b@china.com");
  expect((await page.goto(orderUrl))?.status()).toBe(404);
  expect((await page.goto(`${orderUrl}/purchase-order`))?.status()).toBe(404);

  // 13. Painéis por área, auditoria e Dashboard da Wellmix.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/dashboards?area=production");
  await expect(page.locator("[data-dash-area=production]")).toBeVisible();
  await page.goto("/app/audit");
  await expect(page.locator("[data-audit-row]").first()).toBeVisible();
  await page.goto("/app");
  await expect(page.getByText("Dashboard").first()).toBeVisible();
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
  return reached;
}
