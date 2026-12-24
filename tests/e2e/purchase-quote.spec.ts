import { expect, test, type Locator, type Page } from "./fixtures";
import {
  createTeamLogin,
  fillQuoteSheet,
  grantTeamScreen,
  login,
  openReplenishment,
  openStrategyBlock,
  sendStrategyBlock,
  openSettingsTab,
  servePartyFamily,
  setManualFx,
} from "./helpers";

/*
 * Cotação de compra (mapa B13; dono, 15/11/2026; docs/PURCHASE_DEMAND.md):
 * (b) reposição → cotar → dois fornecedores respondem, um não → a
 * contraproposta com o preço campeão → o Comprador confirma → o pedido com os
 * valores fechados; e o isolamento: o fornecedor A não abre a resposta do B nem vê o
 * cliente; o cliente não abre a demanda de outra empresa nem vê fornecedor
 * ou custo. O prazo é curto (0,02 h) para vencer durante o teste; volta a 24.
 */

async function setQuoteHours(page: Page, hours: string) {
  await login(page, "admin@wellmix.com");
  await openSettingsTab(page, "vendas");
  const field = page.locator("[data-setting-purchase-quote-hours]");
  await field.fill(hours);
  await field.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

/**
 * O fornecedor passa a atender a família de utilidades (aba Famílias
 * do cadastro; docs/PARTNER_FAMILIES.md): entra na cotação das
 * linhas dela e aparece vinculado na Estratégia de Compra.
 */
async function serveUtilities(page: Page, supplierId: string) {
  await servePartyFamily(page, supplierId, "20000000");
}

/**
 * Moeda e preço (dono, 20/11/2026; docs/PURCHASE_DEMAND.md, "Moeda e preço
 * na cotação"): a moeda fica ao lado do preço, RMB por padrão; o preço é
 * digitado só com números (caixa registradora: 210 → 2.10) e o campo segue
 * o símbolo e o separador da moeda (Real com vírgula).
 */
async function typePrice(
  form: Locator,
  digits: string,
  currency: "RMB" | "USD",
) {
  const box = form.locator('[data-quote-price-box="prod-jarra"]');
  const select = form.locator('[data-quote-currency="prod-jarra"]');
  const price = form.locator('[data-quote-price="prod-jarra"]');
  const symbol = box.locator("[data-money-symbol]");
  await expect(select).toHaveValue("RMB");
  // A ordem pedida pelo dono: RMB, Dólar, Euro e Real.
  await expect(select.locator("option")).toHaveText([
    /RMB/,
    /USD/,
    /EUR/,
    /BRL/,
  ]);
  await expect(symbol).toHaveText("¥");
  await expect(
    form.locator('[data-quote-price-hint="prod-jarra"]'),
  ).toContainText(/4000\D+40\.00/); // no idioma do fornecedor (zh)
  await price.click();
  await price.pressSequentially(digits);
  const shown = `${digits.slice(0, -2) || "0"}.${digits.slice(-2)}`;
  await expect(price).toHaveValue(shown);
  if (currency === "USD") {
    // Trocar a moeda converte o preço pelo câmbio do dia (dono, 21/11/2026;
    // docs/PURCHASE_DEMAND.md, "Conversão ao trocar a moeda"). "Manter os
    // valores digitados" volta ao número, no formato da moeda nova: Real com
    // vírgula, Dólar com ponto.
    const fx = (await (await form.page().request.get("/api/fx")).json()) as {
      rates: Record<string, number>;
    };
    const typed = Number(shown);
    const round2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
    await select.selectOption("BRL");
    await expect(symbol).toHaveText("R$");
    await expect(price).toHaveValue(
      round2(typed * fx.rates.RMB).replace(".", ","),
    );
    await expect(box.locator("[data-fx-note]")).toBeVisible();
    await box.locator("[data-fx-keep]").click();
    await expect(price).toHaveValue(shown.replace(".", ","));
    await expect(box.locator("[data-fx-note]")).toHaveCount(0);
    await select.selectOption("USD");
    await expect(symbol).toHaveText("US$");
    await expect(price).toHaveValue(round2(typed / fx.rates.USD));
    await box.locator("[data-fx-keep]").click();
    await expect(price).toHaveValue(shown);
  }
}

async function answer(
  page: Page,
  email: string,
  quoteId: string,
  digits: string,
  currency: "RMB" | "USD" = "RMB",
  reload = false,
) {
  await login(page, email);
  await page.goto("/app/purchase-quotes");
  // Tabela padrão (dono, 24/11/2026): as 18 colunas, a completude (dono,
  // 24/12/2026), o 1º acesso e o 1º download (dono, 17/12/2026; docs/
  // STEP_TOUCHES.md) e a de abrir.
  await expect(
    page.locator('[data-order-table="supplier-quotes"] th'),
  ).toHaveCount(22);
  await expect(
    page.locator(
      `[data-quote-invite="${quoteId}"] [data-order-col="customerName"]`,
    ),
  ).toHaveText("Wellmix");
  await page.locator(`[data-quote-invite="${quoteId}"] a`).first().click();
  await page.waitForURL(new RegExp(`/app/purchase-quotes/${quoteId}`));
  // Um produto por tela (dono, 23/11/2026): a cotação abre na lista dos
  // produtos (tabela padrão de itens); o produto abre a tela só dele. O
  // preço dele fica em Incoterm | Moeda | Valor compra, depois da descrição
  // (dono, 09/12/2026; antes, "Seu preço" no fim).
  // Mais o 1º acesso e o 1º download (dono, 17/12/2026).
  await expect(page.locator("[data-order-items-standard] th")).toHaveCount(22);
  const productRow = page.locator('[data-quote-product-row="prod-jarra"]');
  await expect(productRow).toBeVisible();
  await expect(page.locator('[data-quote-item="prod-jarra"]')).toBeHidden();
  await productRow.locator('[data-quote-product-open="prod-jarra"]').click();
  await page.waitForURL(/[?&]item=prod-jarra/);
  const form = page.locator("[data-quote-answer-form]");
  await expect(form.locator('[data-quote-item="prod-jarra"]')).toBeVisible();
  // A conversa deste produto abre por um botão na tela.
  await expect(
    page.locator('[data-quote-product-chat="prod-jarra"]'),
  ).toBeVisible();
  // Primeiro a moeda, depois o preço; os termos comerciais na mesma seção.
  const order = await form
    .locator('[data-quote-price-box="prod-jarra"]')
    .evaluate((box) =>
      [...box.querySelectorAll("select, input:not([type=hidden])")].map(
        (el) => el.tagName,
      ),
    );
  expect(order[0]).toBe("SELECT");
  await expect(
    form.locator('[data-quote-item="prod-jarra"] [data-quote-terms-fields]'),
  ).toBeVisible();
  await typePrice(form, digits, currency);
  // Ficha técnica (dono, 20/11/2026): sem ela e sem o comercial, o envio não
  // sai e a tela diz o que falta.
  if (await form.locator('[data-quote-sheet="prod-jarra"]').count()) {
    await form.locator("[data-quote-submit]").click();
    await expect(form.locator("[data-sheet-missing]")).toBeVisible();
    await expect(page).not.toHaveURL(/[?&]answered=1/);
  }
  await fillQuoteSheet(form, "prod-jarra");
  // 4.000 peças pela caixa dele (24 por caixa): 167 caixas master.
  await expect(
    form.locator('[data-sheet-your-box="prod-jarra"]'),
  ).toContainText("167");
  if (reload) {
    // Rascunho automático (dono, 20/11/2026): o que foi digitado vai para o
    // servidor a cada pausa; a página recarregada (versão nova no ar, iPad)
    // traz tudo de volta.
    await expect(
      form.locator(
        '[data-quote-draft-status="saved"][data-quote-draft-dirty="0"]',
      ),
    ).toBeVisible();
    await page.reload();
    await expect(form.locator("[data-quote-draft-restored]")).toBeVisible();
    await expect(form.locator('[data-quote-price="prod-jarra"]')).toHaveValue(
      `${digits.slice(0, -2) || "0"}.${digits.slice(-2)}`,
    );
    await expect(
      form.locator('[data-sheet-field="prod-jarra.masterBoxQty"]'),
    ).toHaveValue("24");
    await expect(
      form.locator('[data-sheet-field="prod-jarra.factoryItemCode"]'),
    ).toHaveValue("JR-01");
    // O material do catálogo volta escolhido (dono, 21/11/2026).
    await expect(
      form.locator('[data-material-chip="mat-vidro"]'),
    ).toBeVisible();
    // "Sem peso": o campo trava e mostra "Peso bruto não informado"; ao
    // desmarcar, o número digitado volta (não se perde).
    const gross = form.locator(
      '[data-sheet-field="prod-jarra.grossWeightBoxKg"]',
    );
    await form.locator('[data-sheet-gross-unknown="prod-jarra"]').check();
    await expect(gross).toBeDisabled();
    await expect(
      form.locator('[data-sheet-gross-unknown-text="prod-jarra"]'),
    ).toBeVisible();
    await form.locator('[data-sheet-gross-unknown="prod-jarra"]').uncheck();
    await expect(gross).toBeEnabled();
    await expect(gross).toHaveValue("12,5");
    await expect(
      form.locator('[data-quote-currency="prod-jarra"]'),
    ).toHaveValue(currency);
  }
  await form.locator("[data-quote-lead]").fill("35");
  await form.locator("[data-quote-port]").fill("Ningbo");
  // Mais de um porto (dono, 23/11/2026): adiciona, preenche e remove; os
  // portos vão juntos na resposta.
  await form.locator("[data-quote-port-add]").click();
  await form.locator('[data-quote-port-item="1"]').fill("Shanghai");
  await expect(form.locator("[data-quote-port-value]")).toHaveValue(
    "Ningbo / Shanghai",
  );
  await form.locator("[data-quote-port-add]").click();
  await form.locator('[data-quote-port-item="2"]').fill("Xiamen");
  await form.locator('[data-quote-port-remove="2"]').click();
  await expect(form.locator("[data-quote-port-value]")).toHaveValue(
    "Ningbo / Shanghai",
  );
  await form.locator("[data-quote-moq]").fill("500");
  // Ajustes finos (dono, 23/11/2026): o peso bruto por peça aparece abaixo
  // do peso da caixa; as observações ficam abaixo da ficha técnica; a
  // conversa do produto fica no alto, ao lado do prazo.
  if (await form.locator('[data-quote-sheet="prod-jarra"]').count()) {
    await expect(
      form.locator('[data-sheet-gross-per-piece="prod-jarra"]'),
    ).toBeVisible();
    const below = await form.evaluate((root) => {
      const sheet = root.querySelector('[data-quote-sheet="prod-jarra"]')!;
      const note = root.querySelector("[data-quote-note]")!;
      return (
        note.getBoundingClientRect().top >= sheet.getBoundingClientRect().bottom
      );
    });
    expect(below).toBe(true);
  }
  await expect(
    form.locator(
      '[data-quote-item-summary="prod-jarra"] [data-quote-product-chat]',
    ),
  ).toHaveCount(0);
  // A conversa do produto fica aberta na coluna fixa da direita (dono,
  // 23/11/2026), ao lado do formulário.
  const side = page.locator("[data-quote-product-side]");
  await expect(
    side.locator('[data-quote-product-chat="prod-jarra"]'),
  ).toBeVisible();
  const beside = await page.evaluate(() => {
    const aside = document
      .querySelector("[data-quote-product-side]")!
      .getBoundingClientRect();
    const form = document
      .querySelector("[data-quote-answer-form]")!
      .getBoundingClientRect();
    return aside.left >= form.right - 1;
  });
  expect(beside).toBe(true);
  if (process.env.SHOT_Q)
    await page.screenshot({ path: process.env.SHOT_Q, fullPage: true });
  // EXW abre o valor do Incoterm, que passa a ser exigido; no FOB, some.
  await form.locator("[data-quote-incoterm]").selectOption("EXW");
  await expect(form.locator("[data-quote-incoterm-value]")).toBeVisible();
  await form.locator("[data-quote-submit]").click();
  await expect(form.locator("[data-sheet-missing]")).toBeVisible();
  await expect(page).not.toHaveURL(/[?&]answered=1/);
  await form.locator("[data-quote-incoterm]").selectOption("FOB");
  await expect(form.locator("[data-quote-incoterm-value]")).toHaveCount(0);
  await form.locator("[data-quote-submit]").click();
  await page.waitForURL(/[?&]answered=1/);
  // De volta à lista dos produtos, com o preço enviado e "Preenchido".
  await expect(
    page.locator(
      '[data-quote-product-row="prod-jarra"] [data-quote-product-filled="1"]',
    ),
  ).toBeVisible();
}

test("Pre-order de compra: dois respondem, um não; contraproposta com o preço campeão, o Comprador confirma e nasce o pedido", async ({
  page,
}) => {
  test.slow();
  await setQuoteHours(page, "0.02");
  // Câmbio garantido para a conversão da moeda (o do dia, quando há, vale).
  await setManualFx(page);
  // A, B e C marcam a família das utilidades (aba Famílias do cadastro):
  // aparecem vinculados na Estratégia de Compra e entram na cotação.
  for (const id of ["fornecedor-a", "fornecedor-b", "fornecedor-c"])
    await serveUtilities(page, id);

  // Reposição da jarra pelo Planner; o Comprador abre o bloco do fornecedor
  // e da família, marca os outros da família e abre a cotação: ela vai na
  // hora, sem aprovação antes (dono, 18/11/2026).
  await login(page, "operador@wellmix.com");
  const demandId = await openReplenishment(page, "UTL-001", "4000");
  await openStrategyBlock(page, "UTL-001");
  // O fornecedor do bloco vem marcado; os outros da família, à escolha
  // (dono, 23/12/2026).
  await page.locator("[data-strategy-block-others] summary").click();
  for (const id of ["fornecedor-a", "fornecedor-b", "fornecedor-c"])
    await page.locator(`[data-strategy-recipient-box="${id}"]`).check();
  await sendStrategyBlock(page);
  // Resultado por destinatário: os três receberam.
  await expect(
    page.locator('[data-strategy-send-recipient-status="sent"]'),
  ).toHaveCount(3);
  const quoteId = await page
    .locator("[data-strategy-send-quote]")
    .getAttribute("data-strategy-send-quote");
  expect(quoteId).toBeTruthy();
  // Uma aba por estágio (dono, 22/11/2026): em "Enviadas", a linha abre a
  // cotação de fato.
  await page.goto("/app/purchase-strategy?tab=sent");
  await expect(page.locator('[data-strategy-tabs="sent"]')).toBeVisible();
  await expect(page.locator("[data-strategy-queue]")).toHaveCount(0);
  await page
    .locator(`[data-strategy-sent-row="${quoteId}"] [data-strategy-sent-open]`)
    .click();
  await page.waitForURL(new RegExp(`/app/purchase-quotes/${quoteId}`));
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  await expect(page.locator("[data-quote-response]")).toHaveCount(3);

  // Cotação nas Pendências do fornecedor (dono, 21/11/2026): acende a etapa
  // "Responder a solicitação" em amarelo; ao tocar, a lista mostra a
  // cotação, que abre a resposta. (O C pode ter outras: a encomenda vira
  // cotação sozinha e as dos testes anteriores também o convidam.)
  await login(page, "supplier.c@china.com");
  await page.goto("/app/tasks");
  const step = page.locator('[data-supplier-step="request"]');
  await expect(step).toHaveAttribute("data-supplier-step-tone", "warning");
  expect(
    Number(await step.getAttribute("data-supplier-step-count")),
  ).toBeGreaterThanOrEqual(1);
  await step.click();
  await page.waitForURL(/[?&]type=supplier\.request/);
  const quoteRow = page.locator("[data-task-row]", {
    has: page.locator(`a[href="/app/purchase-quotes/${quoteId}"]`),
  });
  await expect(quoteRow).toHaveAttribute("data-task-group", "supplier.request");
  await quoteRow
    .locator(`a[href="/app/purchase-quotes/${quoteId}"]`)
    .first()
    .click();
  await page.waitForURL(new RegExp(`/app/purchase-quotes/${quoteId}`));
  await expect(page.locator("[data-quote-answer-form]")).toBeVisible();

  // A e B respondem; C não. A em RMB (o padrão), B em Dólar.
  await answer(page, "supplier.a@china.com", quoteId!, "210", "RMB", true);
  // O aviso diz até quando dá para corrigir: a hora em Brasília e na China
  // (dono, 21/11/2026, opção 1; A está em chinês).
  await expect(page.locator("[data-quote-answered]")).toContainText(
    /Brasília|巴西利亚/,
  );
  await answer(page, "supplier.b@china.com", quoteId!, "185", "USD");

  // "Necessita amostragem" (dono, 27/11/2026): sem a marca, o fornecedor
  // não vê a amostragem; a Wellmix marca a cotação.
  await page.locator('[data-quote-product-open="prod-jarra"]').click();
  await page.waitForURL(/[?&]item=prod-jarra/);
  await expect(page.locator("[data-sampling-upload]")).toHaveCount(0);
  await login(page, "admin@wellmix.com");
  await page.goto(`/app/supplier-requests/${quoteId}`);
  await page.click("[data-sampling-need-toggle=yes]");
  await page.waitForURL(/[?&]samplingNeed=yes/);
  await login(page, "supplier.b@china.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  // Amostragem dentro da cotação (dono, 22/11/2026;
  // docs/SUPPLIER_SAMPLING.md): o B vê as fotos do produto e envia a amostra
  // sem esperar a escolha; a Wellmix valida no quadro comparativo do produto.
  await page.locator('[data-quote-product-open="prod-jarra"]').click();
  await page.waitForURL(/[?&]item=prod-jarra/);
  const sample = page.locator('[data-quote-sampling-product="prod-jarra"]');
  await expect(
    sample.locator('[data-quote-product-photos="prod-jarra"]'),
  ).toBeVisible();
  await sample
    .locator("[data-sampling-upload] input[type=file]")
    .setInputFiles({
      name: "amostra.png",
      mimeType: "image/png",
      buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    });
  await page.waitForURL(/[?&]sampling=file/);
  await sample.locator("[data-sampling-submit]").click();
  await page.waitForURL(/[?&]sampling=submitted/);
  await expect(sample.locator("[data-sampling=submitted]")).toBeVisible();
  await login(page, "admin@wellmix.com");
  await page.goto(
    `/app/supplier-requests/${quoteId}?view=item&product=prod-jarra`,
  );
  // A amostragem fica num lugar só da tela: o card Imagens, à direita, com
  // a amostra de cada fornecedor e o aprovar ou reprovar.
  const sampleB = page.locator("[data-item-images] [data-sampling=submitted]");
  await expect(sampleB.locator("[data-sampling-file]")).toHaveCount(1);
  await sampleB.locator("[data-sampling-review=approve]").click();
  await page.waitForURL(/[?&]sampling=approved/);
  await expect(
    page.locator("[data-item-images] [data-sampling=approved]"),
  ).toHaveCount(1);
  await expect(page.locator("[data-quotation-sample]")).toHaveCount(0);
  // Imagens sempre à vista na tela do item (fora do chat): a referência da
  // Wellmix e a amostra de cada fornecedor, com o botão de copiar para
  // colar no chat.
  const images = page.locator("[data-item-images]");
  await expect(
    images.locator('[data-item-images-group="reference"]'),
  ).toBeVisible();
  await expect(
    images.locator('[data-item-image="photo"] [data-copy-image]'),
  ).not.toHaveCount(0);
  // O chat fica só com as mensagens; a imagem entra como anexo.
  await page
    .locator("[data-quotation-row]", {
      has: page.locator("[data-quotation-price]", { hasText: /1[.,]85/ }),
    })
    .locator("[data-quotation-chat]")
    .click();
  const sampleChat = page.locator("dialog[open] [data-quote-chat]");
  await expect(sampleChat.locator("[data-item-image]")).toHaveCount(0);
  await sampleChat.locator("[data-quote-chat-file]").setInputFiles({
    name: "detalhe.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  });
  await sampleChat.locator("[data-quote-chat-text]").fill("Veja a tampa.");
  await sampleChat.locator("[data-quote-chat-submit]").click();
  await page.waitForURL(/[?&]chat=response/);
  await expect(
    page.locator("[data-quote-chat-attachment]").first(),
  ).toBeAttached();

  // Isolamento: A abre a dele, sem o preço do B, sem o nome do B nem o cliente.
  await login(page, "supplier.a@china.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  await expect(page.locator("[data-quote-supplier]")).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toContain("1.85");
  expect(text).not.toContain("1,85");
  expect(text).not.toContain("Guangzhou");
  expect(text).not.toContain("Loja do João");
  expect(text).not.toContain("Estoque Wellmix");

  // O prazo vence: o portal compara os preços e devolve a contraproposta com
  // o campeão (dono, 23/12/2026). O A tem o menor preço; o B recebe o dele
  // de volta, em dólar, e recusa.
  await login(page, "operador@wellmix.com");
  const champion = page.locator('[data-quote-champion-row="prod-jarra"]');
  await expect(async () => {
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    await expect(page.locator('[data-quote-waiting="proposal"]')).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 120_000, intervals: [5000] });
  await expect(
    champion.locator("[data-quote-champion-supplier]"),
  ).toHaveAttribute("data-quote-champion-supplier", "fornecedor-a");
  await login(page, "supplier.b@china.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  const proposal = page.locator("[data-quote-proposal-form]");
  await expect(proposal.locator("[data-quote-proposal-price]")).toContainText(
    "FOB USD 0.",
  );
  // Nada diz de quem é o preço.
  expect(await page.locator("main").innerText()).not.toContain("Shenzhen");
  await proposal
    .locator('[data-quote-proposal-option="prod-jarra:reject"]')
    .check();
  await proposal.locator("[data-quote-proposal-submit]").click();
  await page.waitForURL(/[?&]proposal=1/);
  await expect(page.locator("[data-quote-proposal-sent]")).toBeVisible();
  // Recolhidas as ofertas, A vê só a resposta que enviou, sem o formulário.
  await login(page, "supplier.a@china.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  await expect(page.locator('[data-quote-locked="closed"]')).toBeVisible();
  await expect(page.locator("[data-quote-answer-form]")).toHaveCount(0);
  await expect(
    page.locator('[data-quote-sent-item="prod-jarra"] [data-quote-sent-price]'),
  ).toContainText(/RMB 2[.,]1/);
  // Falta a amostra do A e o container está incompleto: o Comprador confere.
  await login(page, "operador@wellmix.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  const confirm = page.locator("[data-quote-confirm-form]");
  await expect(
    confirm.locator('[data-quote-award="fornecedor-a"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-quote-response-state="expired"]'),
  ).toHaveCount(1);
  // A moeda de cada um chegou com o preço digitado.
  await expect(
    page.locator('[data-quote-response="fornecedor-a"]'),
  ).toContainText("RMB 2.1");
  await expect(
    page.locator('[data-quote-response="fornecedor-b"]'),
  ).toContainText("USD 1.85");
  await expect(page.locator("[data-quote-reference]")).toBeVisible();
  // Ficha técnica das respostas (dono, 20/11/2026): a caixa de cada um e as
  // caixas e o m³ pela caixa dele (4.000 ÷ 24 = 167 caixas · 14,028 m³).
  for (const id of ["fornecedor-a", "fornecedor-b"]) {
    const row = page.locator(`[data-quote-sheet-row="${id}:prod-jarra"]`);
    await expect(row.locator("[data-quote-sheet-boxes]")).toHaveText("167");
    await expect(row.locator("[data-quote-sheet-cbm]")).toHaveText(/14[,.]028/);
  }
  // Só leva quem tem a amostra aprovada (ou é conhecido do produto): o A,
  // que não enviou a amostra, não pode ser escolhido; segue com o B só.
  const board = page.locator("[data-quote-choose-form]");
  await page.locator("details", { has: board }).locator("summary").click();
  await expect(
    board.locator('[data-quote-winner-option="fornecedor-b"]'),
  ).toHaveAttribute("data-quote-winner-ready", "1");
  await expect(
    board.locator('[data-quote-winner-option="fornecedor-a"]'),
  ).toBeDisabled();
  await board.locator('[data-quote-winner-option="fornecedor-b"]').check();
  // Sem confirmar o container incompleto, não segue.
  await board.locator("[data-quote-choose]").click();
  await expect(
    page.locator("[data-quote-short-confirm]").first(),
  ).toBeAttached();
  await expect(page).toHaveURL(/[?&]error=/);
  await page.locator("details", { has: board }).locator("summary").click();
  await board.locator('[data-quote-winner-option="fornecedor-b"]').check();
  await board.locator("[data-quote-short-confirm]").check();
  await board.locator("[data-quote-choose]").click();
  await page.waitForURL(/[?&]placing=1/);

  // O portal cria a Pre-order e o pedido sozinho, sem aprovação.
  await expect(async () => {
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    await expect(
      page.locator('[data-quote-result="fornecedor-b"] [data-quote-order]'),
    ).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 60_000, intervals: [2000] });
  await page.locator("[data-quote-supplier-request]").first().click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+/);
  await expect(page.locator("main")).toContainText(/1[,.]85/);
  const bornRequest = page.url();

  // Sem "Ver preço de compra" (dono, 15/11/2026; docs/LINHA_DE_VISAO.md,
  // seção 7): um login de Cadastro com a tela de cotações liberada à mão
  // (sem a permissão) vê o quadro com os fornecedores, a situação e as
  // condições, sem preços, total nem a última compra; a solicitação que
  // nasceu também sem o preço cotado.
  await login(page, "admin@wellmix.com");
  const plannerEmail = `cadastro.${quoteId}@wellmix.com`;
  const plannerId = await createTeamLogin(
    page,
    "Cadastro cotação",
    plannerEmail,
    ["catalog"],
  );
  await grantTeamScreen(page, plannerId, "Cadastro cotação", "quotes");
  await login(page, plannerEmail);
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  await expect(page.locator("[data-quote-response]").first()).toBeVisible();
  await expect(page.locator("[data-quote-reference]")).toHaveCount(0);
  await expect(page.locator("[data-quote-price-restricted]")).toBeVisible();
  const plannerBoard = await page.locator("[data-quote-board]").innerText();
  expect(plannerBoard).not.toMatch(/1[,.]85/);
  await page.goto(bornRequest);
  await expect(page.locator("[data-supplier-table-row]").first()).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/1[,.]85/);

  // O cliente não abre a demanda de outra empresa (a reposição da Wellmix).
  await login(page, "joao@lojista.com");
  const response = await page.goto(`/app/requests/${demandId}`);
  expect(
    response?.status() === 404 ||
      !(await page.locator("main").innerText()).includes("Jarra"),
  ).toBe(true);

  // Fichas técnicas dos fornecedores (o Cadastro; o administrador faz tudo):
  // a lista e a ficha de cada um, nosso cadastro ao lado do informado.
  await login(page, "admin@wellmix.com");
  await page.goto("/app/supplier-sheets?review=all");
  const sheetRow = page.locator("[data-supplier-sheet-row]").first();
  await expect(sheetRow).toBeVisible();
  await sheetRow.locator("[data-open-link]").click();
  await page.waitForURL(/\/app\/supplier-sheets\/[^/?]+$/);
  await expect(
    page.locator('[data-supplier-sheet-field="masterBoxQty"]'),
  ).toContainText("24");

  await setQuoteHours(page, "24");
});

/*
 * Cotação unificada (dono, 22/11/2026; docs/QUOTATION.md): a cotação de
 * compra aparece na Cotação (/app/supplier-requests), o produto abre com o
 * quadro comparativo dos fornecedores, a contraproposta vai a todos de uma
 * vez, e a conversa e a sequência de propostas de cada fornecedor abrem num
 * modal. O fornecedor vê a contraproposta e a conversa só na cotação dele.
 */
test("cotação unificada: quadro comparativo do produto, contraproposta em massa, conversa e histórico por fornecedor", async ({
  page,
}) => {
  test.slow();
  await login(page, "admin@wellmix.com");
  await setManualFx(page);
  // O C fica no prazo sem responder: a rodada do preço campeão não abre e a
  // contraproposta à mão continua valendo (dono, 23/12/2026).
  for (const id of ["fornecedor-a", "fornecedor-b", "fornecedor-c"])
    await serveUtilities(page, id);

  await login(page, "operador@wellmix.com");
  // Menu: a seção Cotação com "Compras" (Book e Reposição) e um
  // item só para a cotação.
  await page.goto("/app/purchase-strategy");
  const sidebar = page.locator("[data-sidebar]");
  const entry = sidebar.locator("[data-nav-subgroup-toggle]");
  await expect(entry).toBeVisible();
  if ((await entry.getAttribute("aria-expanded")) !== "true")
    await entry.click();
  for (const href of ["/app/booking", "/app/replenishment"])
    await expect(sidebar.locator(`[data-nav-link="${href}"]`)).toBeVisible();
  // Encomendas desceu para Vendas como "Trade Sales" (dono, 16/12/2026); o
  // grupo Vendas virou Comercial (dono, 19/12/2026).
  const sales = sidebar.locator('[data-nav-group="Comercial"]');
  await sales.locator("button").first().click();
  await expect(sales.locator('[data-nav-link="/app/requests"]')).toContainText(
    "Trade Sales",
  );
  await expect(
    sidebar.locator('[data-nav-link="/app/supplier-requests"]'),
  ).toBeVisible();
  await expect(
    sidebar.locator('[data-nav-link="/app/purchase-quotes"]'),
  ).toHaveCount(0);
  await expect(
    sidebar.locator('[data-nav-link="/app/supplier-requests/invites"]'),
  ).toHaveCount(0);

  await openReplenishment(page, "UTL-001", "4000");
  await openStrategyBlock(page, "UTL-001");
  await page.locator("[data-strategy-block-others] summary").click();
  for (const id of ["fornecedor-a", "fornecedor-b", "fornecedor-c"])
    await page.locator(`[data-strategy-recipient-box="${id}"]`).check();
  const quoteId = await sendStrategyBlock(page);
  expect(quoteId).toBeTruthy();

  // A e B respondem (em RMB; a ficha técnica só quando a tela pede).
  for (const [email, digits] of [
    ["supplier.a@china.com", "210"],
    ["supplier.b@china.com", "185"],
  ] as const) {
    await login(page, email);
    await page.goto(`/app/purchase-quotes/${quoteId}?item=prod-jarra`);
    const answerForm = page.locator("[data-quote-answer-form]");
    const price = answerForm.locator('[data-quote-price="prod-jarra"]');
    await price.click();
    await price.pressSequentially(digits);
    await fillQuoteSheet(answerForm, "prod-jarra");
    await answerForm.locator("[data-quote-lead]").fill("35");
    await answerForm.locator("[data-quote-port]").fill("Ningbo");
    await answerForm.locator("[data-quote-moq]").fill("500");
    await answerForm.locator("[data-quote-submit]").click();
    await page.waitForURL(/[?&]answered=1/);
  }

  // A cotação de compra está na lista da Cotação (a aba dos convites de book
  // saiu em 21/12/2026, D6a).
  await login(page, "operador@wellmix.com");
  await page.goto("/app/supplier-requests");
  await expect(
    page.locator('[data-supplier-request-tab="invites"]'),
  ).toHaveCount(0);
  const row = page.locator(`[data-quotation-quote-row="${quoteId}"]`);
  await expect(row).toBeVisible();
  // Origem: três (Book, Encomenda ou Reposição); esta veio da Reposição.
  await expect(row.locator("[data-quotation-origin]")).toHaveText("Reposição");
  await row.locator("[data-quotation-quote-open]").click();
  await page.waitForURL(new RegExp(`/app/supplier-requests/${quoteId}$`));
  await expect(page.locator("[data-quote-board]")).toBeVisible();

  // O produto da cotação: o quadro comparativo, uma linha por fornecedor.
  await page.locator('[data-quote-item-open="prod-jarra"]').click();
  await page.waitForURL(/[?&]view=item&product=prod-jarra/);
  await expect(page.locator("[data-quotation-product]")).toBeVisible();
  const rows = page.locator("[data-quotation-row]");
  expect(await rows.count()).toBeGreaterThanOrEqual(2);
  // Só quem respondeu pode receber a contraproposta.
  await expect(page.locator("[data-quotation-select]")).toHaveCount(2);

  // Sem marcar ninguém, "Enviar aos marcados" não envia e o texto fica.
  const form = page.locator("[data-negotiation-propose-form]");
  await form.locator("[data-negotiation-price]").fill("1,5");
  await form.locator("[data-negotiation-text]").fill("Conseguem a 1,50?");
  await form.locator("[data-negotiation-propose-submit]").click();
  await expect(
    form.locator('[data-action-form-error="quote_counter_none"]'),
  ).toBeVisible();
  await expect(form.locator("[data-negotiation-text]")).toHaveValue(
    "Conseguem a 1,50?",
  );
  // "Enviar a todos": os dois recebem.
  await form.locator("[data-quotation-counter-all]").click();
  await page.waitForURL(/[?&]countered=2/);
  await expect(page.locator("[data-quotation-countered]")).toBeVisible();
  await expect(page.locator("[data-quotation-pending]")).toHaveCount(2);

  // Sequência de propostas e contrapropostas do primeiro fornecedor, no modal.
  const first = page.locator("[data-quotation-row]", {
    has: page.locator("[data-quotation-pending]"),
  });
  await first.first().locator("[data-quotation-history]").click();
  const history = page.locator("dialog[open] [data-quotation-history-list]");
  await expect(
    history.locator('[data-quotation-history-entry="answer"]'),
  ).toHaveCount(1);
  await expect(
    history.locator('[data-quotation-history-entry="proposal"]'),
  ).toContainText("Conseguem a 1,50?");
  await page.keyboard.press("Escape");

  // Conversa com o fornecedor A sobre o produto, no modal.
  const rowA = page.locator("[data-quotation-row]", {
    has: page.locator("[data-quotation-price]", { hasText: /2[.,]1/ }),
  });
  await rowA.locator("[data-quotation-chat]").click();
  const chat = page.locator("dialog[open] [data-quote-chat]");
  await chat.locator("[data-quote-chat-text]").fill("A caixa é com 24?");
  await chat.locator("[data-quote-chat-submit]").click();
  await page.waitForURL(/[?&]chat=response/);
  await expect(
    page.locator('[data-quote-chat-message="mine"]', {
      hasText: "A caixa é com 24?",
    }),
  ).toHaveCount(1);

  // O fornecedor A vê a contraproposta e a mensagem na cotação dele, com o
  // formulário aberto para corrigir, e responde na conversa.
  await login(page, "supplier.a@china.com");
  await page.goto(`/app/purchase-quotes/${quoteId}`);
  const mine = page.locator("[data-quote-negotiation]");
  await expect(mine.locator('[data-quote-counter="prod-jarra"]')).toContainText(
    "Conseguem a 1,50?",
  );
  await expect(page.locator("[data-quote-answer-form]")).toBeVisible();
  await expect(mine.locator('[data-quote-chat-message="other"]')).toContainText(
    "A caixa é com 24?",
  );
  // Nada do outro fornecedor.
  expect(await page.locator("main").innerText()).not.toMatch(/1[.,]85/);
  await mine.locator("[data-quote-chat-text]").fill("Sim, 24 por caixa.");
  await mine.locator("[data-quote-chat-submit]").click();
  await page.waitForURL(/[?&]message=1/);
  await expect(mine.locator('[data-quote-chat-message="mine"]')).toContainText(
    "Sim, 24 por caixa.",
  );
  // A contraproposta entrou nas Pendências dele.
  await page.goto("/app/tasks");
  await expect(
    page.locator(`a[href="/app/purchase-quotes/${quoteId}"]`).first(),
  ).toBeVisible();
});
