import { expect, test } from "./fixtures";
import {
  bookingSheet,
  createTeamLogin,
  grantTeamScreen,
  clickPastOccupancyGate,
  fillInquiryOrderContainer,
  importAndClose,
  testFamily,
  login,
  selectAndOpenSupplierRequest,
  setManualFx,
  setOrderRecheck,
  stepItem,
  openChildRows,
  pdf,
} from "./helpers";

/*
 * Do booking ao produto (docs/BOOKING.md, seção 0, e docs/SUPPLIER_REQUESTS.md):
 * a Wellmix sobe as planilhas de dois fornecedores e fecha os bookings (o
 * a previsão de preço do Sankhya é pedida para os itens); na Seleção de itens compara os parecidos e
 * abre a solicitação ao fornecedor do escolhido, com o outro de
 * alternativa; o fornecedor responde no portal sem ver a alternativa, o
 * outro fornecedor não abre a solicitação; a Wellmix devolve com
 * contraproposta e o fornecedor aceita; a Wellmix aprova, cria o produto
 * (fora da vitrine até liberar), grava o CODPROD do Sankhya e gera o pedido
 * de compra (com as três raias na Preparação).
 */

/** Marca única por execução: a busca acha só os itens deste teste. */
const TAG = `E2E${Date.now().toString(36).toUpperCase()}`;

test("booking → seleção de itens → solicitação ao fornecedor → produto", async ({
  page,
}) => {
  const codeA = `${TAG}-A`;
  const codeB = `${TAG}-B`;

  // 1. Dois bookings de fornecedores diferentes, com o mesmo tipo de item.
  await login(page, "admin@wellmix.com");
  // Câmbio manual: a simulação da proposta (adiante) precisa de câmbio.
  await setManualFx(page);
  // O padrão do pedido: o que a consulta combinou fecha sozinho (passo 7).
  await setOrderRecheck(page, false);
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", codeA, `Glass cup ${TAG} 350ml`),
    "Shenzhen Supplier A",
    { checkSupplierPicker: true, typeSupplier: true, family: testFamily() },
  );
  await importAndClose(
    page,
    bookingSheet("Guangzhou Supplier B", codeB, `Glass cup ${TAG} with handle`),
    "Guangzhou Supplier B",
    { checkSupplierPicker: true, typeSupplier: true, family: testFamily() },
  );
  await page.goto("/app/booking");
  await page.fill("[data-booking-lots-search]", codeA.slice(0, 6));
  await expect(page.locator("[data-booking-lot-row]").first()).toBeVisible();

  // 2. Seleção: a busca por parte da descrição traz os dois lado a lado;
  // escolhe o A, com o B de alternativa, e abre a solicitação. A quantidade
  // é digitada em caixas: 60 caixas de 48 = 2.880 peças (a planilha traz
  // 3.000, que o campo das caixas mostra como 63; em branco valeria ela).
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    TAG,
    codeA,
    codeB,
    "Cor âmbar e caixa com a marca",
    { cartons: 60 },
  );
  const itemUrl = `${requestUrl}?view=item`;
  await expect(page.locator("[data-supplier-request-alternative]")).toHaveCount(
    1,
  );
  await expect(page.locator("[data-supplier-request-needs]")).toContainText(
    "Cor âmbar",
  );

  // 2b. Aba "Com Solicitação Aberta": o grupo é uma linha recolhida,
  // com o link da solicitação e o resumo do escolhido; a seta mostra o item
  // comparado que não foi escolhido e um novo clique recolhe.
  const requestPath = new URL(requestUrl).pathname;
  const requestedRow = () =>
    page
      .locator(
        '[data-selection-section="requested"] [data-selection-group-row]',
      )
      .filter({ has: page.locator(`a[href="${requestPath}"]`) });
  const checkRequestedRow = async () => {
    const row = requestedRow();
    await expect(row).toHaveCount(1);
    // `data-ready`: a seta já responde ao toque (tela hidratada).
    const toggle = row.locator("[data-expand-toggle][data-ready]");
    const others = row.locator("[data-expand-detail]");
    await expect(row.locator("[data-selection-winner]")).toContainText(
      `Glass cup ${TAG} 350ml`,
    );
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(others).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(others.locator("[data-selection-other]")).toHaveCount(1);
    await expect(others).toContainText(`Glass cup ${TAG} with handle`);
    await expect(others).toContainText("Guangzhou Supplier B");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(others).toBeHidden();
    return { row, toggle, others };
  };
  // A lista fica só na aba Com Solicitação Aberta (dono, 14/11/2026): nem os
  // blocos nem os filtros (que não valem para ela) aparecem ali. Os itens com
  // a cotação aberta já foram trabalhados e saem dos Blocos Sugeridos (dono,
  // 26/11/2026): a aba fica sem o bloco.
  await page.goto(
    `/app/booking/selection?q=${encodeURIComponent(TAG)}&tab=blocks`,
  );
  await expect(page.locator("[data-selection-block]")).toHaveCount(0);
  await expect(
    page.locator('[data-selection-section="requested"]'),
  ).toHaveCount(0);
  await page.locator('[data-selection-tab="requested"]').click();
  await page.waitForURL(/tab=requested/);
  await expect(page.locator("[data-selection-blocks]")).toHaveCount(0);
  await expect(page.locator("[data-selection-search]")).toHaveCount(0);
  const listed = await checkRequestedRow();
  // Gestão das consultas (dono, 10/12/2026): a mesma lista, uma linha por
  // escolha, com os números da consulta somados (1ª programação, CBM e
  // containers) e o filtro pela consulta.
  const stats = listed.row.locator("[data-selection-group-stats]");
  await expect(stats.locator("[data-selection-group-stat]")).toHaveCount(5);
  await expect(page.locator("[data-requested-consulta-filter]")).toHaveCount(1);
  // O link fica fora do botão da seta: tocar nele não abre a linha (aqui com
  // a navegação impedida, para a linha continuar na tela)…
  const requestLink = listed.row.locator("[data-selection-request-link]");
  await requestLink.evaluate((el) => {
    el.addEventListener("click", (e) => e.preventDefault(), { once: true });
    (el as HTMLElement).click();
  });
  await expect(listed.toggle).toHaveAttribute("aria-expanded", "false");
  await expect(listed.others).toBeHidden();
  // …e, tocado de verdade, abre a solicitação.
  await requestLink.click();
  await page.waitForURL((url) => url.pathname === requestPath);
  // Com a busca tirando a alternativa da tela (só o escolhido combina), a
  // linha aberta ainda mostra o grupo inteiro: a lista não depende do filtro.
  const onlyChosen = encodeURIComponent(`${TAG} 350ml`);
  // Em Itens, o escolhido já foi trabalhado e sai da lista (dono,
  // 26/11/2026).
  await page.goto(`/app/booking/selection?q=${onlyChosen}`);
  await expect(page.locator("[data-selection-item]")).toHaveCount(0);
  await page.goto(`/app/booking/selection?q=${onlyChosen}&tab=requested`);
  const filtered = await checkRequestedRow();
  // "Rever a escolha" continua abrindo o grupo para comparar.
  await filtered.row.locator("[data-selection-block-open]").click();
  await page.waitForURL(/[?&]ids=/);
  await expect(page.locator("[data-selection-item]")).toHaveCount(2);
  // A resposta é do fornecedor: a Wellmix (admin) não responde por ele e,
  // antes da resposta, só cancela ou manda mensagem.
  await page.goto(itemUrl);
  await expect(page.locator("[data-supplier-answer-form]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-decide-waiting]")).toBeVisible();
  await expect(page.locator("[data-supplier-decide=cancelled]")).toBeVisible();
  await expect(page.locator("[data-supplier-decide=declined]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-decide=approved]")).toHaveCount(0);
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-answer-open]")).toHaveCount(
    0,
  );
  await expect(page.locator("[data-supplier-table-message]")).toBeVisible();
  // Ficha técnica na tabela: a mesma do Book, e os totais do que foi pedido.
  const specs = page.locator("[data-supplier-table-row]");
  await expect(specs.locator("[data-supplier-table-master]")).toHaveText("48");
  await expect(specs.locator("[data-supplier-table-inner]")).toHaveText("12");
  await expect(specs.locator("[data-supplier-table-cbm]")).toHaveText(
    /0[.,]12/,
  );
  await expect(specs.locator("[data-supplier-table-package]")).toHaveText(
    "color box",
  );
  await expect(specs.locator("[data-supplier-table-capacity]")).toHaveText(
    "350 ml",
  );
  await expect(specs.locator("[data-supplier-table-measures]")).toHaveText(
    "10 × 8 × 20",
  );
  await expect(specs.locator("[data-supplier-table-total-cartons]")).toHaveText(
    /\d/,
  );
  await expect(specs.locator("[data-supplier-table-total-cbm]")).toHaveText(
    /\d/,
  );
  // Sem o quadro dos dados complementares (dono, 26/11/2026): sem
  // programação, nem os "Detalhes"; o link do Book é só da Wellmix.
  await expect(specs.locator("[data-supplier-table-details]")).toHaveCount(0);
  await expect(specs.locator("[data-supplier-table-book]")).toBeVisible();

  // 3. O fornecedor A vê primeiro a tabela dos produtos da solicitação e
  // responde "sim" na caixa rápida da linha, sem a alternativa; o B não abre.
  await login(page, "supplier.a@china.com");
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-row]")).toHaveCount(1);
  await expect(page.locator("[data-supplier-request-alternative]")).toHaveCount(
    0,
  );
  // "Situação" (a geral do produto; o SLA e a amostragem têm colunas
  // próprias desde 06/12/2026) fecha a tabela, antes de "Ações", e o conjunto fica fixo à
  // direita na rolagem (dono, 13/11/2026). Aqui com os três botões do
  // fornecedor; adiante, com os dois da Wellmix.
  const pinnedColumns = async () => {
    const read = (end: boolean) =>
      page.evaluate((toEnd) => {
        const table = document.querySelector<HTMLTableElement>(
          "[data-supplier-table] table",
        )!;
        const frame = table.parentElement!;
        frame.scrollLeft = toEnd ? frame.scrollWidth : 0;
        const left = frame.getBoundingClientRect().left + frame.clientLeft;
        const span = (cell: Element) => {
          const box = cell.getBoundingClientRect();
          return [Math.round(box.left - left), Math.round(box.right - left)];
        };
        const row = table.tBodies[0].rows[0];
        const lastTwo = (cells: HTMLCollectionOf<HTMLTableCellElement>) =>
          Array.from(cells)
            .slice(-2)
            .map((cell) => cell.getAttribute("data-supplier-table-pin"));
        return {
          width: frame.clientWidth,
          scrolled: Math.round(frame.scrollLeft),
          head: lastTwo(table.tHead!.rows[0].cells),
          body: lastTwo(row.cells),
          pins: ["status", "actions"].map((name) =>
            span(row.querySelector(`td[data-supplier-table-pin=${name}]`)!),
          ),
          // Foto, nº e produto fixos à esquerda (dono, 26/11/2026); a
          // quarta coluna é a primeira que anda.
          first: [0, 1, 2].map((i) => span(row.cells[i])),
          fourth: span(row.cells[3]),
        };
      }, end);
    const start = await read(false);
    const end = await read(true);
    expect(start.head).toEqual(["status", "actions"]);
    expect(start.body).toEqual(["status", "actions"]);
    // A tabela rola (o resto anda) e as duas ficam onde estavam, coladas
    // uma na outra e na borda direita.
    expect(end.scrolled).toBeGreaterThan(0);
    expect(end.first).toEqual(start.first);
    expect(end.fourth[0]).toBeLessThan(start.fourth[0]);
    expect(end.pins).toEqual(start.pins);
    const [status, actions] = start.pins;
    expect(Math.abs(actions[1] - start.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(status[1] - actions[0])).toBeLessThanOrEqual(1);
    expect(status[0]).toBeGreaterThan(0);
    // A largura do conjunto fixo.
    return start.width - status[0];
  };
  const supplierPinned = await pinnedColumns();
  await expect(page.locator("[data-supplier-table-master]")).toHaveText("48");
  await expect(page.locator("[data-supplier-table-book]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-table-detail=ncm]")).toHaveCount(0);
  // Três respostas por produto: aprovar a oferta do book (com o valor no
  // nome do botão), renegociar (formulário já preenchido com ela) ou recusar.
  // Só ícones, em duas linhas (dono, 14/11/2026): em cima mensagem e abrir o
  // produto; embaixo aprovar, renegociar e recusar, nessa ordem, cada um com
  // nome para leitor de tela e dica.
  const actions = page.locator("[data-supplier-table-actions]");
  await expect(actions.locator(":scope > div")).toHaveCount(2);
  await expect(
    actions
      .locator(":scope > div")
      .first()
      .locator(":scope > button, :scope > a"),
  ).toHaveCount(2);
  const answers = actions
    .locator("[data-supplier-table-offer]")
    .locator(
      "[data-supplier-table-confirm], [data-supplier-table-answer-open], [data-supplier-table-refuse]",
    );
  expect(
    await answers.evaluateAll((list) =>
      list.map((b) =>
        ["confirm", "answer-open", "refuse"].find((a) =>
          b.hasAttribute(`data-supplier-table-${a}`),
        ),
      ),
    ),
  ).toEqual(["confirm", "answer-open", "refuse"]);
  await expect(answers).toHaveText(["", "", ""]);
  await expect(
    page.locator("[data-supplier-table-confirm]"),
  ).toHaveAccessibleName(/USD 1[.,]25/);
  for (const answer of await answers.all()) {
    await expect(answer).toHaveAccessibleName(/\S/);
    await expect(answer).toHaveAttribute("title", /\S/);
  }
  // A coluna ficou estreita (antes, os três botões com texto pediam 188 px)
  // e a área de toque vai além do desenho: 3 px fora do ícone ainda é ele.
  const actionsBox = await page
    .locator("td[data-supplier-table-pin=actions]")
    .boundingBox();
  expect(actionsBox!.width).toBeLessThanOrEqual(121);
  expect(
    await page.locator("[data-supplier-table-refuse]").evaluate((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.right + 3, r.top + r.height / 2);
      return !!hit && (hit === b || b.contains(hit));
    }),
  ).toBe(true);
  await page.locator("[data-supplier-table-answer-open]").click();
  await expect(
    page.locator("[data-supplier-table-answer-price-input]"),
  ).toHaveValue(/1[.,]25/);
  await page.fill("[data-supplier-table-answer-price-input]", "1,40");
  await page.fill("[data-supplier-table-answer-moq]", "2000");
  await page.selectOption("[data-supplier-table-answer-incoterm]", "EXW");
  await page.click("[data-supplier-table-answer=yes]");
  await page.waitForURL(/[?&]answered=1/);
  const row = page.locator("[data-supplier-table-row]");
  await expect(row.locator("[data-supplier-table-answer-price]")).toContainText(
    /1[.,]4\b/,
  );
  await expect(row.locator("[data-supplier-table-incoterm]")).toHaveText("EXW");
  // Condições iniciais = as do booking; finais = a última proposta enviada.
  await expect(
    row.locator("[data-supplier-table-initial-price]"),
  ).toContainText(/1[.,]25\b/);
  await expect(row.locator("[data-supplier-table-final-state]")).toBeVisible();

  await login(page, "supplier.b@china.com");
  const other = await page.goto(requestUrl);
  expect(other?.status()).toBe(404);

  // 3a. Sem "Ver preço de compra" (dono, 15/11/2026; docs/LINHA_DE_VISAO.md,
  // seção 7): um login de Cadastro com a tela de solicitações liberada à mão
  // (sem a permissão) abre a solicitação sem o preço do booking, da resposta
  // e das condições; a contraproposta dele tem MOQ, prazo e FOB/EXW, sem
  // preço e sem o Superplan.
  await login(page, "admin@wellmix.com");
  const plannerEmail = `cadastro.${TAG.toLowerCase()}@wellmix.com`;
  const plannerName = `Cadastro ${TAG}`;
  const plannerId = await createTeamLogin(page, plannerName, plannerEmail, [
    "catalog",
  ]);
  await grantTeamScreen(page, plannerId, plannerName, "quotes");
  // O Cadastro não trabalha books (dono, 01/12/2026): para travar um book,
  // este login ganha os links Book e Seleção de itens à parte.
  await grantTeamScreen(page, plannerId, plannerName, "booking/books");
  await grantTeamScreen(page, plannerId, plannerName, "booking/selection");
  // Um book fechado ainda por trabalhar, para ele travar e ver na Seleção.
  const codeC = `${TAG}-C`;
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", codeC, `Glass cup ${TAG} small`),
    "Shenzhen Supplier A",
    { family: testFamily() },
  );
  await login(page, plannerEmail);
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-row]")).toHaveCount(1);
  await expect(page.locator("[data-supplier-table-answer-price]")).toHaveCount(
    0,
  );
  await expect(page.locator("[data-supplier-table-initial-price]")).toHaveCount(
    0,
  );
  await expect(page.locator("[data-supplier-table-incoterm]")).toHaveCount(1);
  await page.goto(itemUrl);
  // Para a Wellmix, a resposta do fornecedor está no quadro comparativo
  // (dono, 22/11/2026; docs/QUOTATION.md), sem a coluna do preço.
  const plannerAnswer = page.locator("[data-quotation-row]");
  await expect(plannerAnswer).toHaveCount(1);
  await expect(plannerAnswer.locator("[data-quotation-price]")).toHaveCount(0);
  await expect(plannerAnswer).not.toContainText("1,40");
  const plannerAnswerStep = page.locator(
    '#historico [data-timeline-entry="answer"]',
  );
  await expect(plannerAnswerStep).not.toHaveCount(0);
  await expect(plannerAnswerStep.first()).not.toContainText("1,40");
  const plannerPropose = page.locator("[data-negotiation-propose-form]");
  await expect(plannerPropose).toBeVisible();
  await expect(plannerPropose.locator("[data-negotiation-price]")).toHaveCount(
    0,
  );
  await expect(
    plannerPropose.locator("[data-negotiation-lead-time]"),
  ).toBeVisible();
  await expect(page.locator("[data-proposal-sim]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-request-chosen-cost]")).toHaveCount(
    0,
  );
  // A previsão de preço segue "Ver preço de compra" (dono, 15/11/2026): na
  // Seleção, sem o custo por peça e a coluna da previsão; no Book, sem a coluna da
  // análise; na lista dos bookings, sem os sinais.
  // Na Seleção o analista só trabalha books travados para ele (dono,
  // 25/11/2026): sem trava, a lista vem vazia; trava um book fechado e os
  // itens dele aparecem.
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(TAG)}`);
  await expect(page.locator("[data-selection-no-lock]")).toBeVisible();
  await expect(page.getByText("Nenhum book travado para você.")).toBeVisible();
  await expect(page.locator("[data-selection-item]")).toHaveCount(0);
  await page.goto("/app/booking?folder=all");
  await page
    .locator("[data-booking-lot-row]", { hasText: `booking-${codeC}` })
    .locator("[data-booking-lock-row]")
    .click();
  await page.waitForURL(/locked=1/);
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(TAG)}`);
  await expect(page.locator("[data-selection-item]").first()).toBeVisible();
  await expect(page.locator("[data-selection-cost]")).toHaveCount(0);
  await expect(
    page.locator("table[data-selection-items] thead"),
  ).not.toContainText("Superplan");
  await page.goto("/app/booking?folder=all");
  await expect(page.locator("[data-booking-lot-row]").first()).toBeVisible();
  await expect(page.locator('[data-booking-lots-sort="viable"]')).toHaveCount(
    0,
  );
  await page
    .locator("[data-booking-lot-row] a[href^='/app/booking/lots/']")
    .first()
    .click();
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+/);
  await expect(page.locator("[data-booking-item-analysis]")).toHaveCount(0);

  // 3b. Negociação (docs/SUPPLIER_REQUESTS.md, "Negociação"): a Wellmix
  // devolve com contraproposta; até o fornecedor responder, não aprova.
  // A Wellmix também vê a tabela primeiro; a contraproposta fica no produto.
  await login(page, "admin@wellmix.com");
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-row]")).toHaveCount(1);
  await expect(page.locator("[data-supplier-request-sla]")).toBeVisible();
  // As duas colunas fixas, agora com os dois botões da Wellmix (o conjunto
  // fica mais estreito que o do fornecedor).
  expect(await pinnedColumns()).toBeLessThan(supplierPinned);
  // "Situação": a situação geral do produto; o SLA na coluna Prazo (uma
  // informação por coluna, dono, 06/12/2026). A
  // situação das condições finais é outra coluna, continua no lugar dela e
  // não fica fixa.
  const statusCell = page.locator("td[data-supplier-table-pin=status]");
  await expect(page.locator("th[data-supplier-table-pin=status]")).toHaveText(
    "Situação",
  );
  await expect(statusCell).toHaveAttribute(
    "data-supplier-table-status",
    "answered",
  );
  await expect(
    statusCell.locator("[data-supplier-table-status-badge]"),
  ).toHaveText("Respondida");
  // SLA: o selo e, à direita na mesma linha, o "+"; a data e a hora do prazo
  // começam recolhidas. "+" mostra embaixo do selo e vira "−"; "−" recolhe.
  const sla = page.locator(
    "td[data-supplier-table-deadline] [data-supplier-request-sla]",
  );
  await expect(sla).toHaveAttribute("data-supplier-request-sla", "ok");
  await expect(sla).toContainText("No prazo");
  const slaToggle = sla.locator("[data-supplier-table-sla-toggle]");
  const slaDue = sla.locator("[data-supplier-table-sla-due]");
  await expect(slaToggle).toHaveText("+");
  await expect(slaToggle).toHaveAttribute("aria-expanded", "false");
  await expect(slaDue).toBeHidden();
  const slaBadge = (await sla
    .locator("[data-supplier-table-sla-badge]")
    .boundingBox())!;
  const toggleBox = (await slaToggle.boundingBox())!;
  expect(toggleBox.x).toBeGreaterThan(slaBadge.x + slaBadge.width - 1);
  expect(
    Math.abs(
      toggleBox.y + toggleBox.height / 2 - (slaBadge.y + slaBadge.height / 2),
    ),
  ).toBeLessThan(4);
  const cellWidth = (await statusCell.boundingBox())!.width;
  await slaToggle.click();
  await expect(slaToggle).toHaveText("−");
  await expect(slaToggle).toHaveAttribute("aria-expanded", "true");
  await expect(slaDue).toBeVisible();
  await expect(slaDue).toHaveText(/^\d{2}\/\d{2}\/\d{4},? \d{2}:\d{2}$/);
  // Medidos juntos, depois do clique (a tela pode ter rolado até o botão).
  const dueBox = (await slaDue.boundingBox())!;
  const badgeNow = (await sla
    .locator("[data-supplier-table-sla-badge]")
    .boundingBox())!;
  expect(dueBox.y).toBeGreaterThan(badgeNow.y + badgeNow.height - 1);
  // A coluna mantém a largura com o prazo aberto.
  expect(
    Math.abs((await statusCell.boundingBox())!.width - cellWidth),
  ).toBeLessThan(1);
  await slaToggle.click();
  await expect(slaToggle).toHaveText("+");
  await expect(slaDue).toBeHidden();
  const finalState = page.locator("td[data-supplier-table-final-state]");
  await expect(finalState).toHaveCount(1);
  await expect(finalState).not.toHaveAttribute("data-supplier-table-pin");
  await expect(finalState).toHaveCSS("position", "static");
  await page.goto(itemUrl);
  const propose = page.locator("[data-negotiation-propose-form]");
  // Os mesmos campos da resposta (com FOB/EXW) e a previsão de preço do
  // Sankhya (a mesma API da Nova solicitação). Sem o Sankhya configurado
  // nos testes, a tela diz que nada é previsto (nunca um preço inventado).
  await propose.locator("[data-negotiation-price]").fill("1,30");
  await expect(propose.locator("[data-proposal-sim]")).toBeVisible();
  await expect(
    propose.locator("[data-proposal-sim-manual], [data-proposal-sim-result]"),
  ).toBeVisible();
  // O prazo combinado (35 dias) vai preencher o campo do prazo no pedido.
  await propose.locator("[data-negotiation-lead-time]").fill("35");
  await propose.locator("[data-negotiation-incoterm]").selectOption("FOB");
  await propose.locator("[data-negotiation-text]").fill("Fechamos a 1,30?");
  // "Devolver com contraproposta" fica à direita e vai para os marcados
  // no quadro comparativo (esta cotação já vem marcada).
  await expect(page.locator("[data-quotation-select]")).toBeChecked();
  await page.click("[data-negotiation-propose-submit]");
  await page.waitForURL(/[?&]countered=1/);
  await expect(page.locator("[data-quotation-pending]")).toHaveCount(1);
  // O ícone do histórico abre a sequência de propostas num modal.
  await page.locator("[data-quotation-history]").click();
  await expect(
    page.locator('dialog[open] [data-timeline-entry="proposal"]'),
  ).toContainText("Fechamos a 1,30?");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-supplier-decide=approved]")).toHaveCount(0);
  await expect(page.locator("[data-supplier-decide-blocked]")).toBeVisible();

  // O fornecedor manda uma mensagem e aceita: o preço proposto vira a resposta.
  // A mensagem sai pela caixa rápida da tabela; "Abrir produto" leva à tela
  // completa, onde ele aceita a contraproposta.
  await login(page, "supplier.a@china.com");
  await page.goto(requestUrl);
  await expect(page.locator("[data-supplier-table-pending]")).toBeVisible();
  // A oferta vigente passou a ser a contraproposta: é ela que se aprova.
  await expect(
    page.locator("[data-supplier-table-confirm]"),
  ).toHaveAccessibleName(/USD 1[.,]3/);
  await page.locator("[data-supplier-table-message]").click();
  await page.fill("[data-supplier-table-message-text]", "Ok, segue a caixa.");
  await page.click("[data-supplier-table-message-submit]");
  await page.waitForURL(/[?&]negotiation=message/);
  await page.locator("[data-supplier-table-open]").click();
  await page.waitForURL(/[?&]view=item/);
  // Linha do tempo: abertura, resposta, contraproposta e a mensagem.
  await expect(page.locator('[data-timeline-entry="proposal"]')).toContainText(
    "Fechamos a 1,30?",
  );
  await expect(page.locator("[data-timeline-entry]")).toHaveCount(4);
  // Conversa na coluna da direita, abaixo do histórico, já aberta (dono,
  // 26/11/2026): a mensagem da tabela está lá, com quem mandou e para quem
  // foi; "Enviando para" é o responsável (quem abriu a solicitação). Duplo
  // clique manda uma mensagem só.
  const chat = page.locator("[data-negotiation-aside] [data-request-chat]");
  await expect(chat.locator("[data-request-chat-message]")).toHaveCount(1);
  await expect(chat.locator("[data-request-chat-to]")).toContainText(
    "admin@wellmix.com",
  );
  await expect(chat.locator("[data-request-chat-sending-as]")).toContainText(
    "supplier.a@china.com",
  );
  await expect(chat.locator("[data-request-chat-sending-to]")).toContainText(
    "admin@wellmix.com",
  );
  await chat.locator("[data-negotiation-message-text]").fill("Foto amanhã.");
  await chat.locator("[data-negotiation-message-submit]").dblclick();
  await page.waitForURL(/[?&]negotiation=message/);
  await expect(chat.locator("[data-request-chat-message]")).toHaveCount(2);
  await page.reload();
  await expect(chat.locator("[data-request-chat-message]")).toHaveCount(2);
  // Recolhe a conversa (abre e fecha no próprio card).
  await page.click("[data-request-chat-toggle]");
  await page.click("[data-negotiation-respond=accept]");
  await page.waitForURL(/[?&]negotiation=accept/);
  await expect(page.locator('[data-timeline-entry="accept"]')).toBeVisible();
  await expect(page.locator("[data-supplier-answer]")).toContainText(
    /1[.,]3\b/,
  );
  // "✓ Enviado" ao lado de "Enviar resposta" (dono, 14/11/2026): há resposta
  // gravada; continua ao recarregar; some ao mudar um campo e volta ao
  // gravar de novo.
  const sent = page.locator("[data-supplier-answer-form] [data-sent-mark]");
  await expect(sent).toHaveAttribute("data-sent-mark", "on");
  // O fornecedor de teste usa o portal em chinês.
  await expect(sent).toHaveText(/^(Enviado|Sent|已发送)$/);
  await page.reload();
  await expect(sent).toHaveAttribute("data-sent-mark", "on");
  const answerNote = page.locator(
    '[data-supplier-answer-form] textarea[name="note"]',
  );
  const noteBefore = await answerNote.inputValue();
  await answerNote.fill("Caixa confirmada.");
  await expect(sent).toHaveAttribute("data-sent-mark", "off");
  await expect(sent).toBeHidden();
  // Voltar ao que estava gravado mostra de novo.
  await answerNote.fill(noteBefore);
  await expect(sent).toHaveAttribute("data-sent-mark", "on");
  await answerNote.fill("Caixa confirmada.");
  await expect(sent).toBeHidden();
  // Erro no envio (dono, 21/11/2026): a página não recarrega, o aviso
  // aparece embaixo do formulário e o que foi digitado continua nos campos.
  const answerPrice = page.locator("[data-supplier-answer-price]");
  const priceBefore = await answerPrice.inputValue();
  await answerPrice.fill("abc");
  await page.click("[data-supplier-answer-submit]");
  await expect(
    page.locator("[data-supplier-answer-form] [data-action-form-error]"),
  ).toBeVisible();
  await expect(answerNote).toHaveValue("Caixa confirmada.");
  await expect(answerPrice).toHaveValue("abc");
  await answerPrice.fill(priceBefore);
  await page.click("[data-supplier-answer-submit]");
  await expect(answerNote).toHaveValue("Caixa confirmada.");
  await expect(sent).toHaveAttribute("data-sent-mark", "on");
  // Ficha negociada: o preço combinado, com o do booking riscado ao lado;
  // a previsão de preço refeita é só da Wellmix.
  await expect(page.locator('[data-negotiated-value="price"]')).toContainText(
    /1[.,]3\b/,
  );
  await expect(page.locator('[data-negotiated-before="price"]')).toContainText(
    /1[.,]25\b/,
  );
  await expect(page.locator("[data-negotiated-forecast]")).toHaveCount(0);

  // 4. A Wellmix aprova e cria o produto (fora da vitrine até liberar).
  await login(page, "admin@wellmix.com");
  await page.goto(itemUrl);
  await expect(page.locator("[data-negotiated-forecast]")).toBeVisible();
  await expect(page.locator("[data-alternative-open]")).toHaveCount(1);
  // Nova referência: abre a solicitação para a alternativa (fornecedor B);
  // as duas ficam ligadas.
  await page.locator("[data-alternative-open]").click();
  await page.waitForURL(/[?&]created=1/);
  const altUrl = page.url().split("?")[0];
  expect(altUrl).not.toBe(requestUrl);
  await page.goto(itemUrl);
  await expect(page.locator("[data-linked-request]")).toHaveCount(1);
  // Opção A do dono (21/11/2026): a observação da decisão continua indo
  // para o Histórico do fornecedor, e o campo diz isso.
  await expect(page.locator("[data-supplier-decide-note-hint]")).toBeVisible();
  await page.click("[data-supplier-decide=approved]");
  await page.waitForURL(/[?&]decided=approved/);
  // Aprovada esta, a ligada pede resposta: continuar negociando ou recusar.
  await expect(page.locator("[data-linked-approved-ask]")).toBeVisible();
  await page
    .locator("[data-linked-asked] [data-linked-resolve=decline]")
    .click();
  await page.waitForURL(/[?&]linked=decline/);
  await expect(page.locator("[data-linked-asked]")).toHaveCount(0);
  await page.goto(`${altUrl}?view=item`);
  await expect(page.locator("[data-linked-ask]")).toHaveCount(0);
  await page.goto(itemUrl);
  // Aprovada, a amostragem fecha (dono, 10/12/2026): aprovar mostra que o GP
  // ficou satisfeito sem a amostra. Mesmo com "Necessita amostragem" marcada
  // depois, nada abre e nada espera a amostra (nem o cadastro nem o pedido).
  await expect(page.locator("[data-sampling=pending]")).toHaveCount(0);
  const needToggle = page.locator("[data-sampling-need-toggle=yes]");
  if (await needToggle.count()) {
    await needToggle.click();
    await page.waitForURL(/[?&]samplingNeed=yes/);
  }
  await expect(page.locator("[data-sampling=pending]")).toHaveCount(0);
  await expect(page.locator("[data-sampling-upload]")).toHaveCount(0);
  await expect(page.locator("[data-request-product-waits-sample]")).toHaveCount(
    0,
  );
  await expect(page.locator("[data-request-product-create]")).toHaveCount(0);
  // Na tabela, a situação mostra a aprovação; decidida, sem SLA e sem vez.
  await page.goto(requestUrl);
  const turnRow = page.locator(
    `[data-supplier-table-row="${requestUrl.split("/").pop()}"]`,
  );
  const turnCell = turnRow.locator("[data-supplier-table-turn]");
  await expect(statusCell).toHaveAttribute(
    "data-supplier-table-status",
    "approved",
  );
  await expect(statusCell).toContainText("Aprovada");
  await expect(page.locator("[data-supplier-request-sla]")).toHaveCount(0);
  await expect(turnCell).toHaveAttribute("data-supplier-table-turn", "none");
  // Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
  // cadastro saiu da cotação; ela leva à tela nova pelo atalho.
  await page.goto(itemUrl);
  await page.click("[data-request-product-registration]");
  await page.waitForURL(/\/app\/product-registration\/[^/?#]+/);
  const registrationUrl = new URL(page.url()).pathname;
  // Próxima ação como botão (dono, 15/12/2026): na lista das consultas e na
  // dos produtos, "Completar o cadastro" leva ao cadastro do produto.
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/app/product-registration");
  const nextLink = page.locator("[data-registration-next-link]").first();
  await expect(nextLink).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("next-action-inquiries.png"),
  });
  await page.locator("[data-registration-inquiry-open]").first().click();
  await expect(
    page
      .locator("[data-registration-row] [data-registration-next-link]")
      .first(),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("next-action-products.png"),
  });
  await page
    .locator("[data-registration-row] [data-registration-next-link]")
    .first()
    .click();
  await page.waitForURL(/\/app\/product-registration\/[^/?#]+/);
  await page.goto(registrationUrl);
  // Vídeo do item (dono, 11/12/2026; docs/PRODUCT_REGISTRATION.md, "Vídeo do
  // item"): subido no book, aparece ao lado da arte e precisa ser assistido
  // inteiro, só com play e pausa, antes de cadastrar.
  const bookHref = await page
    .locator('a[href^="/app/booking/lots/"]')
    .first()
    .getAttribute("href");
  await page.goto(bookHref!);
  await page
    .locator("[data-booking-item-video-input]")
    .first()
    .setInputFiles("tests/fixtures/item-video.webm");
  await expect(
    page.locator("[data-booking-item-video-open]").first(),
  ).toBeVisible();
  await page.goto(registrationUrl);
  // Trava da Pre-order no cadastro (dono, 16/12/2026;
  // docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro"): sem
  // trava, o formulário é só leitura; o administrador não inicia (não é
  // Analista nem Assistente de compras). O Comprador do teste inicia e fica
  // com a Pre-order: ele cadastra e, depois, cria o pedido.
  await expect(page.locator("[data-registration-lock]")).toHaveAttribute(
    "data-registration-lock",
    "free",
  );
  await expect(page.locator("[data-registration-lock-start]")).toHaveCount(0);
  await login(page, "operador@wellmix.com");
  await page.goto(registrationUrl);
  await page.click("[data-registration-lock-start]");
  await page.waitForURL(/[?&]lock=started/);
  await expect(page.locator("[data-registration-lock]")).toHaveAttribute(
    "data-registration-lock",
    "mine",
  );
  // Rascunho automático (dono, 15/12/2026): o digitado grava sozinho e volta
  // depois de atualizar a página.
  const b2c = page.locator('[name="f.descrSale"]');
  await b2c.fill("Texto salvo sozinho E2E");
  await expect(
    page.locator("[data-registration-autosave=saved]"),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('[name="f.descrSale"]')).toHaveValue(
    "Texto salvo sozinho E2E",
  );
  await expect(
    page.locator("[data-registration-video-state=pending]"),
  ).toBeVisible();
  await page.click("[data-registration-video-open]");
  const player = page.locator("[data-registration-video-modal]");
  await expect(player.locator("video")).not.toHaveAttribute("controls");
  await player.locator("[data-registration-video-play]").click();
  await expect(player.locator("[data-registration-video-pause]")).toBeVisible();
  await expect(
    player.locator("[data-registration-video-message=ended]"),
  ).toBeVisible({ timeout: 15_000 });
  await player.locator("[data-dialog-close]").click();
  await expect(
    page.locator("[data-registration-video-state=watched]"),
  ).toBeVisible();
  await page.fill("[data-request-product-name]", `Copo de vidro ${TAG}`);
  await page.selectOption("[data-request-product-line]", { index: 1 });
  await page.click("[data-request-product-create]");
  await page.waitForURL(/[?&]product=created/);
  const productHref = await page
    .locator("[data-request-product-open]")
    .getAttribute("href");
  expect(productHref).toMatch(/^\/app\/products\/[^/]+$/);
  const showcaseHref = productHref!.replace("/app/products/", "/app/explore/");

  await login(page, "joao@lojista.com");
  expect((await page.goto(showcaseHref))?.status()).toBe(404);

  // 4b. O Layout da embalagem na ficha (dono, 02/01/2027): o produto fora do
  // Sankhya guarda a troca no cadastro do portal; dá para trocar, não para
  // esvaziar.
  await login(page, "admin@wellmix.com");
  await page.goto(productHref!);
  const layout = page.locator("#product-form [data-product-layout]");
  // Sem o Sankhya a lista de layouts vem vazia: o escolhido entra direto no
  // que o formulário envia.
  const layoutField = (key: string) =>
    layout.locator(`[name="f.packageLayout${key}"]`);
  const pickLayout = (code: string, name: string) =>
    page.locator("#product-form").evaluate(
      (form, [c, n]) =>
        form.addEventListener("formdata", (e) => {
          const data = (e as FormDataEvent).formData;
          data.set("f.packageLayout", c);
          data.set("f.packageLayout:name", n);
        }),
      [code, name],
    );
  const saveSheet = () =>
    page
      .locator("#product-form")
      .evaluate((form) => (form as HTMLFormElement).requestSubmit());
  await expect(layout).toBeVisible();
  await pickLayout("3", "PITICO");
  if (process.env.E2E_SHOTS)
    await page.screenshot({
      path: `${process.env.E2E_SHOTS}/layout.png`,
      fullPage: true,
    });
  await saveSheet();
  await page.waitForURL(/[?&]saved=1/);
  await page.goto(productHref!);
  await expect(layoutField("")).toHaveValue("3");
  await expect(layoutField(":name")).toHaveValue("PITICO");
  await pickLayout("", "");
  await saveSheet();
  await page.waitForURL(/[?&]error=product_features_layout_required/);

  // 5. Libera na vitrine (o CODPROD vem do envio ao Sankhya; o quadro
  // "Produto" saiu desta tela, dono, 29/11/2026).
  await login(page, "admin@wellmix.com");
  await page.goto(registrationUrl);
  await page.click("[data-request-product-release]");
  await page.waitForURL(/[?&]product=released/);

  await login(page, "joao@lojista.com");
  expect((await page.goto(showcaseHref))?.status()).toBe(200);

  // 6. Pedido de compra (docs/PURCHASE_ORDER.md): o produto aprovado vira o
  // pedido do fornecedor, que já abre as três raias na Preparação.
  await login(page, "admin@wellmix.com");
  // Confirmada, com o container incompleto: o portal não força o pedido, e
  // ela segue em "Em andamento", com "Criar pedido" (dono, 28/12/2026).
  await page.goto("/app/supplier-requests");
  // Lista: produtos distintos e a finalização (aprovada) com o SLA.
  await expect(page.locator("[data-supplier-request-count]")).toBeVisible();
  await expect(
    page.locator(
      `[data-supplier-request-finished="${requestUrl.split("/").pop()}"]`,
    ),
  ).not.toHaveText("—");
  const requestId = requestUrl.split("/").pop()!;
  // A linha oferece o "Criar pedido".
  await expect(
    page.locator(`[data-request-to-order="${requestId}"]`),
  ).toBeVisible();
  // Com quem está e a pendência "Criar o pedido da consulta" (dono,
  // 16/12/2026; docs/INQUIRY_ORDER.md, "Criar pedido nas Pendências").
  await expect(
    page.locator(`[data-request-order-who="${requestId}"]`),
  ).toBeVisible();
  await page.goto("/app/tasks");
  await expect(
    page.locator(
      `[data-task-row] a[href="/app/supplier-requests/${requestId}/order"]`,
    ),
  ).not.toHaveCount(0);
  // Pedido da consulta (dono, 29/11/2026; docs/INQUIRY_ORDER.md): a Consulta
  // conta os itens cadastrados e, com tudo decidido, leva à conferência.
  await page.goto(requestUrl);
  const orderSummary = page.locator("[data-inquiry-order-summary]");
  await expect(
    orderSummary.locator('[data-inquiry-order-count="registered"]'),
  ).toHaveText("1 cadastrados");
  await expect(
    orderSummary.locator("[data-inquiry-order-pending]"),
  ).toHaveCount(0);
  await orderSummary.locator("[data-inquiry-order-open]").click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\/order$/);
  await expect(page.locator("h1").first()).toContainText(
    "Confirmar o pedido da Pre-order",
  );
  // Importador com a filial e os códigos na linha de baixo (18.8).
  await expect(page.locator("[data-inquiry-order-importer-branch]")).toHaveText(
    "Filial: 3 - WELLMIX - SC · Empresa de negociação: 503",
  );
  // Origem de Compra: o Book destacado entre as variantes (18.9).
  await expect(
    page.locator("[data-inquiry-order-purchase-origin] [data-active]"),
  ).toHaveText(["Book"]);
  const orderLine = page.locator(`[data-inquiry-order-line="${requestId}"]`);
  await expect(orderLine.locator("input[type=checkbox]")).toBeChecked();
  await expect(orderLine).toContainText(`Copo de vidro ${TAG}`);
  // Último ajuste da quantidade: caixas e totais acompanham na hora.
  const qtyInput = orderLine.locator("[data-inquiry-order-qty]");
  const agreedQty = await qtyInput.inputValue();
  const cartonsCell = orderLine.locator("[data-inquiry-order-cartons]");
  const cartonsBefore = await cartonsCell.textContent();
  await qtyInput.fill(String(Number(agreedQty) * 3));
  await expect(cartonsCell).not.toHaveText(cartonsBefore ?? "");
  await qtyInput.fill(agreedQty);
  await expect(cartonsCell).toHaveText(cartonsBefore ?? "");
  // Dados do pedido fixos (dono, 16/12/2026; docs/INQUIRY_ORDER.md, seções
  // 17 e 18): nada se digita. Copo de vidro não está na regra do despachante:
  // vai o padrão (80). O administrador não é Comprador e não cria o pedido.
  await expect(
    page.locator('[data-inquiry-order-fixed-field="broker"] dd'),
  ).toHaveAttribute("data-inquiry-order-fixed-code", "80");
  await expect(page.locator("[data-inquiry-order-form] input")).toHaveCount(0);
  // Quem cadastrou (o Comprador do teste) é o analista do pedido; o
  // administrador também cria (dono, 16/12/2026; seção 18.6).
  await expect(page.locator("[data-inquiry-order-buyer-blocked]")).toHaveCount(
    0,
  );
  // O rascunho guarda os itens e as quantidades; a lista das encerradas
  // abre o rascunho.
  await page.click("[data-inquiry-order-save-draft]");
  await page.waitForURL(/[?&]draft=saved/);
  await expect(page.locator("[data-inquiry-order-draft]")).toBeVisible();
  await page.goto("/app/supplier-requests");
  const draftButton = page.locator(`[data-request-to-order="${requestId}"]`);
  await expect(draftButton).toHaveAttribute("data-request-order-draft", "1");
  await expect(draftButton).toHaveText("Abrir rascunho do pedido");
  await draftButton.click();
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\/order$/);
  const orderPageUrl = page.url();
  // O Comprador cria o pedido (seção 18).
  await login(page, "operador@wellmix.com");
  await page.goto(orderPageUrl);
  await expect(page.locator("[data-inquiry-order-buyer-blocked]")).toHaveCount(
    0,
  );
  // O embarque da entrega, para achar o pedido no calendário adiante.
  const etd =
    (await page
      .locator('[data-inquiry-order-delivery="1"]')
      .getAttribute("data-inquiry-order-etd")) ?? "";
  // Ocupação mínima para criar o pedido (dono, 07/12/2026;
  // docs/INQUIRY_ORDER.md, seção 14): a quantidade que enche o container, e o
  // "Criar assim mesmo" passa o aviso de 98% a 100%.
  await fillInquiryOrderContainer(page, requestId);
  // Sem credencial do Sankhya no teste: o pedido nasce só no portal e a
  // página diz isso, com o "Abrir o pedido".
  await clickPastOccupancyGate(
    page,
    page.locator("[data-inquiry-order-submit]"),
  );
  await page.waitForURL(/[?&]created=/);
  const createdNotice = page.locator("[data-inquiry-order-created]");
  await expect(createdNotice).toHaveAttribute("data-inquiry-order-send", "off");
  // O pedido de origem book nasce Master control, com a 1ª entrega e os
  // cinco pedidos de amostra (dono, 17/12/2026; docs/SAMPLE_ORDER.md).
  await expect(page.locator("[data-inquiry-order-record]")).toHaveCount(7);
  await expect(page.locator("[data-inquiry-order-line]")).toHaveCount(0);
  const createdHref = await createdNotice
    .getByRole("link", { name: "Abrir o pedido" })
    .getAttribute("href");
  // De volta ao administrador para o resto do caminho.
  await login(page, "admin@wellmix.com");
  await page.goto(createdHref!);
  await page.waitForURL(/\/app\/orders\/[^/?]+$/);
  await expect(
    // Fase 5e: o selo do pedido mostra o marco atual (não a etapa).
    page.getByText("1. Pedido novo").first(),
  ).toBeVisible();
  const orderUrl = page.url().split("?")[0];
  // A Wellmix vê a tabela dos marcos (só acompanhamento; docs/FLOW_MENU.md,
  // "Página do pedido"): a Certificação andando e a Embalagem esperando o
  // contrato de uma entrega (o contrato antes da Embalagem, dono, 17/12/2026).
  const milestones = page.locator("[data-order-milestones]");
  await expect(
    milestones.locator('[data-milestone="art-material"]'),
  ).toHaveAttribute("data-milestone-state", "waiting");
  await expect(
    milestones.locator('[data-milestone="certification"]'),
  ).toHaveAttribute("data-milestone-state", "active");
  // Pedido novo com o que falta no Cadastro (dono, 24/11/2026, opção 1): o
  // pedido aparece em Pedido > Pedidos, "Todos no passo", com o item de
  // Cadastros → Produtos, e o "Ver" abre o pedido.
  const orderId = orderUrl.split("/").pop()!;
  const orderNumber = (await page.locator("h1").first().textContent())?.match(
    /#(\d+)/,
  )?.[1];
  await page.goto(`/app/flow/order/orders?tab=all&q=%23${orderNumber}`);
  await openChildRows(page);
  const stepRow = page.locator(`[data-flow-all-order="${orderId}"]`).first();
  await expect(stepRow.locator("[data-flow-all-view]")).toHaveAttribute(
    "href",
    `/app/orders/${orderId}`,
  );
  // Visão gerencial (dono, 17/12/2026): sem o marco atual; a completude
  // dele, com quem está e o prazo (dono, 24/12/2026), os marcos concluídos e há quantos dias o pedido existe.
  await expect(page.locator('[data-order-head="step"]')).toHaveCount(0);
  await expect(stepRow.locator("[data-row-completion]")).toBeVisible();
  await expect(stepRow.locator("[data-flow-all-milestones]")).not.toHaveText(
    "—",
  );
  await expect(stepRow.locator("[data-flow-all-age]")).toBeVisible();
  const rowBox = await stepRow.boundingBox();
  expect(rowBox?.height ?? 999).toBeLessThan(72);

  // Programação de compra em calendário (dono, 04/12/2026): o seletor de
  // Pedidos abre o calendário; o pedido aparece no dia do embarque, e o
  // filtro "Embarque" mostra só essa data.
  // Para a Wellmix, Pedidos do menu é o passo Pedidos ("Todos no passo"):
  // o seletor está lá, e a "Lista" do calendário volta para ele.
  await page.goto("/app/flow/order/orders");
  await page.click('[data-orders-view-option="calendar"]');
  await page.waitForURL(/\/app\/orders\/calendar/);
  await expect(
    page.locator('[data-orders-view-option="list"]'),
  ).toHaveAttribute("href", "/app/flow/order/orders");
  await page.goto("/app/orders");
  await page.click('[data-orders-view-option="calendar"]');
  await page.waitForURL(/\/app\/orders\/calendar/);
  // O pedido é pai (dono, 17/12/2026): no calendário, a entrega aparece
  // com o pedido dela, a 1ª entrega.
  await page.goto(orderUrl);
  const deliveryId = (await page
    .locator('[data-order-round-child="1"]')
    .getAttribute("href"))!
    .split("?")[0]
    .split("/")
    .pop()!;
  const calendarAt = `/app/orders/calendar?m=${etd.slice(0, 7)}&k=etd`;
  await page.goto(calendarAt);
  // Dia cheio (dono, 04/12/2026): no máximo 5 na célula; o "+N mais" abre o
  // modal do dia com todos. O pedido está na célula ou no modal (o banco do
  // E2E pode ter outros pedidos no mesmo dia).
  const etdDay = page.locator(`[data-calendar-day="${etd}"]`);
  const inCell = etdDay.locator(
    `a[data-calendar-event][href="/app/orders/${deliveryId}"]`,
  );
  expect(
    await etdDay.locator("[data-calendar-event]").count(),
  ).toBeLessThanOrEqual(5);
  const more = etdDay.locator("[data-calendar-more]");
  if (await more.count()) {
    await more.click();
    const dayList = page.locator(
      `dialog[open] [data-calendar-day-list="${etd}"]`,
    );
    await expect(
      dayList.locator(`a[href="/app/orders/${deliveryId}"]`),
    ).toHaveAttribute("data-calendar-day-item", "etd");
    expect(await dayList.locator("li").count()).toBeGreaterThan(
      await etdDay.locator("[data-calendar-event]").count(),
    );
    await page.keyboard.press("Escape");
  } else {
    await expect(inCell).toHaveAttribute("data-calendar-event", "etd");
  }
  await expect(
    page.locator(
      '[data-calendar-list] [data-calendar-row]:not([data-calendar-row="etd"])',
    ),
  ).toHaveCount(0);

  // O contrato antes da Embalagem (dono, 17/12/2026): o da 1ª entrega nasce
  // assinado pela Wellmix (dono, 18/12/2026) e o fornecedor sobe o dele.
  await page.goto(`/app/flow/order/orders?tab=all&q=%23${orderNumber}`);
  await openChildRows(page);
  const contractCell = page.locator(`[data-flow-contract="${deliveryId}"]`);
  // A Wellmix já nasce assinada (dono, 18/12/2026).
  await expect(
    contractCell.locator('[data-flow-contract-signed="wellmix"]'),
  ).toBeVisible();
  await login(page, "supplier.a@china.com");
  await page.goto(`/app/orders/${deliveryId}/purchase-order`);
  await page
    .locator("[data-order-sign-file] input[type=file]")
    .setInputFiles(pdf);
  await page.waitForURL(/signed=1/);
  await login(page, "admin@wellmix.com");

  // 7. Visão do fornecedor (dono, 13/11/2026): na Preparação, só a faca, a
  // foto em alta e o prazo de cada produto, com a ajuda falando delas; o
  // prazo já vem com o combinado na negociação, para ele conferir e enviar.
  await login(page, "supplier.a@china.com");
  // O fornecedor também vê o calendário, com os pedidos dele.
  await page.goto(calendarAt);
  // Na célula ou no modal do dia (os dois ficam dentro do dia).
  await expect(
    page
      .locator(
        `[data-calendar-day="${etd}"] a[href="/app/orders/${deliveryId}"]`,
      )
      .first(),
  ).toBeAttached();
  // As ações dele estão na tela do passo Embalagem, no produto: a faca, a
  // foto em alta e o prazo (com o campo ali mesmo e o prazo da resposta já
  // preenchido).
  const stepUrl = `/app/flow/order/art-material/${orderId}`;
  await page.goto(stepUrl);
  const itemId = await page
    .locator("[data-step-products] [data-step-product]")
    .first()
    .getAttribute("data-step-product");
  await page.goto(`${stepUrl}?item=${itemId}`);
  for (const label of [
    /^Faca \(die cut\)/,
    /^Foto em alta resolução/,
    /^Prazo de produção confirmado \(dias\)/,
  ])
    await expect(stepItem(page, label)).toHaveCount(1);
  await expect(page.locator("[data-step-actions]")).not.toContainText(
    /Arte final|Certificado|Validação da arte/,
  );
  // Sem a reconferência no pedido (o padrão; dono, 15/12/2026), o prazo de
  // 35 dias combinado na consulta já fecha o item, sem o fornecedor confirmar.
  await expect(stepItem(page, /^Prazo de produção/)).toHaveAttribute(
    "data-status",
    "done",
  );
  // Fechado pelo portal com o combinado, o prazo só se edita, na própria
  // tela (o quadro Die Cut saiu): limpo, voltaria fechado (dono, 17/12/2026).
  await expect(
    stepItem(page, /^Prazo de produção/).locator("button[data-step-done-edit]"),
  ).toBeVisible();
  await expect(
    stepItem(page, /^Prazo de produção/).locator("[data-step-done-clear]"),
  ).toHaveCount(0);
});

/*
 * Aprovar e recusar pela tabela pedem confirmação (dono, 14/11/2026;
 * docs/SUPPLIER_REQUESTS.md, "Ações só com ícones"): o ícone abre a caixa
 * com o produto e as condições da oferta; Cancelar, Esc e tocar fora não
 * enviam nada; só o botão da caixa grava, com o mesmo envio de antes.
 */
test("tabela da solicitação: aprovar e recusar pedem confirmação", async ({
  page,
}) => {
  const tag = `OFR${Date.now().toString(36).toUpperCase()}`;
  await login(page, "admin@wellmix.com");
  await setManualFx(page);
  await importAndClose(
    page,
    bookingSheet("Shenzhen Supplier A", `${tag}-A`, `Glass cup ${tag} 350ml`),
    "Shenzhen Supplier A",
    { family: testFamily() },
  );
  await importAndClose(
    page,
    bookingSheet(
      "Guangzhou Supplier B",
      `${tag}-B`,
      `Glass cup ${tag} with handle`,
    ),
    "Guangzhou Supplier B",
    { family: testFamily() },
  );
  const requestUrl = await selectAndOpenSupplierRequest(
    page,
    tag,
    `${tag}-A`,
    `${tag}-B`,
    "Caixa com a marca",
  );

  await login(page, "supplier.a@china.com");
  await page.goto(requestUrl);
  const row = page.locator("[data-supplier-table-row]");
  await expect(row).toHaveCount(1);
  const offer = row.locator("[data-supplier-table-offer]");
  const canDo = row.locator("[data-supplier-table-can-do]");
  await expect(offer).toHaveAttribute("data-supplier-table-offer", "book");
  await expect(canDo).toHaveAttribute("data-supplier-table-can-do", "waiting");
  let posts = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/app/supplier-requests/"))
      posts++;
  });

  // A caixa de aprovar mostra o produto e as condições do book.
  const box = page.locator("dialog[open]");
  await row.locator("[data-supplier-table-confirm]").click();
  await expect(box).toContainText(`Glass cup ${tag} 350ml`);
  await expect(
    box.locator('[data-supplier-table-offer-summary-value="price"]'),
  ).toHaveText(/USD 1[.,]25/);
  await expect(
    box.locator("[data-supplier-table-confirm-submit]"),
  ).toBeVisible();
  // Cancelar, Esc e tocar fora fecham sem enviar nada.
  await box.locator("[data-supplier-table-confirm-cancel]").click();
  await expect(box).toHaveCount(0);
  await row.locator("[data-supplier-table-refuse]").click();
  await expect(
    box.locator("[data-supplier-table-refuse-submit]"),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await row.locator("[data-supplier-table-confirm]").click();
  await expect(box).toHaveCount(1);
  await page.mouse.click(5, 5);
  await expect(box).toHaveCount(0);
  expect(posts).toBe(0);
  await expect(canDo).toHaveAttribute("data-supplier-table-can-do", "waiting");

  // Recusar pela caixa: grava "não faz" e a oferta volta a ser a do book.
  await row.locator("[data-supplier-table-refuse]").click();
  await box.locator("[data-supplier-table-refuse-submit]").click();
  await page.waitForURL(/[?&]offer=refused/);
  await expect(canDo).toHaveAttribute("data-supplier-table-can-do", "no");
  await expect(offer).toHaveAttribute("data-supplier-table-offer", "book");

  // Aprovar pela caixa: grava "faz" com as condições do book; a oferta passa
  // a ser a dele, sem o que aprovar.
  await row.locator("[data-supplier-table-confirm]").click();
  await box.locator("[data-supplier-table-confirm-submit]").click();
  await page.waitForURL(/[?&]offer=confirmed/);
  await expect(canDo).toHaveAttribute("data-supplier-table-can-do", "yes");
  await expect(offer).toHaveAttribute("data-supplier-table-offer", "own");
  await expect(row.locator("[data-supplier-table-confirm]")).toHaveCount(0);
  await expect(row.locator("[data-supplier-table-answer-price]")).toContainText(
    /1[.,]25\b/,
  );
  expect(posts).toBe(2);
});
