import { expect, test, type Page } from "./fixtures";
import { xlsxBytes } from "../unit/xlsx-fixture";
import {
  chooseItem,
  fillBookMeta,
  openSettingsTab,
  setBookFamily,
} from "./helpers";

/*
 * Seleção de itens, abas Itens e Seleção (docs/SUPPLIER_REQUESTS.md): só os
 * itens não trabalhados dos books fechados (o rascunho fica de fora, sem o
 * filtro de status; dono, 26/11/2026), os filtros do nº do book, do
 * fornecedor e do período (calendário de intervalo) mudam a lista, a cesta
 * marca todos os da tela e "Agrupar" leva para a comparação; a seleção em
 * andamento é guardada sozinha e trava outra até concluir ou cancelar; a
 * aba Blocos Sugeridos sugere o bloco dos itens parecidos de vários
 * fornecedores.
 */

const PASSWORD = "wellmix123";
const TAG = `SEL${Date.now().toString(36).toUpperCase()}`;

const HEADER = [
  "FUNCTION/BATTERY/110/220",
  "DATE",
  "LOCAL",
  "SUPPLIER NAME",
  "SKU/FACTORY ITEM CODE",
  "DESCRIPTION",
  "FOB/EXW",
  "CONI US $/RMB",
  "PRICE",
  "QTY/BOX",
  "QTY/INNER",
  "N.W./PC",
  "G.W./PC",
  "CBM",
  "SIZE(CM) LENGTH",
  "SIZE(CM) WIDTH",
  "SIZE(CM) HEIGHT",
  "CAPACITY(ML)",
  "PACKAGE",
  "MATERIAL",
  "MOQ",
  "PURCHASE QTY IN PCS",
];

/** Planilha de booking de um fornecedor do cadastro de demonstração, com um item. */
function sheet(supplier: string, code: string, description: string) {
  const row = [
    "USB",
    "2026.10.13",
    "Yiwu",
    supplier,
    code,
    description,
    "FOB",
    "USD",
    "1.25",
    "48",
    "12",
    "0.3",
    "0.35",
    "0.12",
    "10",
    "8",
    "20",
    "350",
    "color box",
    "glass",
    "1000",
    "3000",
  ];
  return {
    name: `booking-${code}.xlsx`,
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(xlsxBytes([{ name: "BOOKING", cells: [HEADER, row] }])),
  };
}

async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel(/e-mail|email|邮箱/i).fill(email);
  await page.getByLabel(/senha|password|密码/i).fill(PASSWORD);
  await page.getByRole("button", { name: /entrar|sign in|登录/i }).click();
  await page.waitForURL(/\/app/);
}

/** Sobe a planilha e fecha o booking (fornecedor e data vêm dela). */
async function importAndClose(
  page: Page,
  file: ReturnType<typeof sheet>,
  supplierName: string,
) {
  await page.goto("/app/booking/import");
  await page
    .locator("[data-booking-import-form] input[type=file]")
    .setInputFiles(file);
  await fillBookMeta(page);
  // O Supplier do book (o "Fornecedor" da Seleção de itens; dono, 25/11/2026).
  await page.locator("[data-book-supplier-name]").fill(supplierName);
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  // Fornecedor do cadastro (tem login): nenhum aviso de "sem acesso".
  await expect(page.locator("[data-supplier-no-login]")).toHaveCount(0);
  // Fornecedor com busca: digitar filtra a lista até sobrar o que se quer.
  const combo = page.locator(
    "[data-booking-lot-supplier] input[role=combobox]",
  );
  await expect(combo).toHaveValue(new RegExp(supplierName));
  // Cabeçalho: dono e fábrica do registro, sem o nome do arquivo.
  const heading = page.locator("[data-booking-lot-heading]");
  await expect(heading).toContainText(
    `Informações lançadas da Fábrica ${supplierName}`,
  );
  await expect(heading).not.toContainText(".xlsx");
  await combo.click();
  await combo.fill(supplierName.toLowerCase().split(" ").slice(0, 2).join(" "));
  const options = page.locator("[data-booking-lot-supplier] [role=option]");
  await expect(options.first()).toContainText(supplierName);
  await combo.fill("zzz-nada-casa");
  await expect(options).toHaveCount(0);
  await combo.press("Escape");
  await expect(combo).toHaveValue(new RegExp(supplierName));
  // A busca só lista as Factory (dono, 04/12/2026); a fábrica de
  // demonstração (cadastro antigo de Fornecedor) aparece por ser a atual
  // (sem "trocar e voltar": fora da lista, não voltaria).
  // NCM obrigatório (docs/BOOKING.md, "NCM do item"): sem produto parecido
  // no cadastro, o item fica com o despachante; a Wellmix preenche aqui.
  const ncmInputs = page.locator("input[data-booking-item-ncm]");
  for (let i = 0; i < (await ncmInputs.count()); i++) {
    const input = ncmInputs.nth(i);
    if (await input.inputValue()) continue;
    await input.fill("7013.37.00");
    await input.press("Enter");
    await expect(
      page.locator('[data-booking-row-note="saved"]').nth(i),
    ).toBeVisible();
  }
  await setBookFamily(page);
  await page.click("[data-booking-lot-close-submit]");
  await page.waitForURL(/[?&]closed=1/);
  await expect(page.locator("[data-booking-item-analysis]")).toHaveCount(1);
}

async function importDraft(
  page: Page,
  file: ReturnType<typeof sheet>,
  supplierName: string,
) {
  await page.goto("/app/booking/import");
  await page
    .locator("[data-booking-import-form] input[type=file]")
    .setInputFiles(file);
  await fillBookMeta(page);
  await page.locator("[data-book-supplier-name]").fill(supplierName);
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  // Sem NCM: "Estimar o NCM de novo" refaz a aproximação e avisa o resultado.
  // Com bookings de execuções anteriores (DATA_DIR reaproveitado), o item já
  // nasce com o NCM do parecido e o botão não aparece: aí todos têm NCM.
  const reclassify = page.locator("[data-booking-lot-ncm-reclassify]");
  if (await reclassify.count()) {
    await reclassify.locator("button[type=submit]").click();
    await page.waitForURL(/ncmMatched=\d+&ncmLeft=\d+/);
  } else {
    const ncm = page.locator("input[data-booking-item-ncm]");
    for (let i = 0; i < (await ncm.count()); i++)
      await expect(ncm.nth(i)).not.toHaveValue("");
  }
}

/**
 * Câmbio manual em Configurações. O preço em US$ da seleção precisa de
 * câmbio, e o do dia vem de sites públicos que nem todo ambiente de teste
 * alcança (rede restrita). Com a cotação do dia ela continua valendo; sem
 * ela, vale este.
 */
async function setManualFx(page: Page) {
  await openSettingsTab(page, "precos");
  const usd = page.locator('input[name="fxManualRates.USD"]');
  await usd.fill("5.5");
  await page.locator('input[name="fxManualRates.RMB"]').fill("0.78");
  await page.locator('input[name="fxManualRates.EUR"]').fill("6");
  await usd.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

test("seleção: rascunho, filtros, período, cesta, agrupar e blocos", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await setManualFx(page);
  await importAndClose(
    page,
    sheet("Shenzhen Supplier A", `${TAG}-A`, `Glass cup ${TAG} 350ml`),
    "Shenzhen Supplier A",
  );
  await importAndClose(
    page,
    sheet("Guangzhou Supplier B", `${TAG}-B`, `Glass cup ${TAG} with handle`),
    "Guangzhou Supplier B",
  );
  await importDraft(
    page,
    sheet("Guangzhou Supplier B", `${TAG}-C`, `Glass cup ${TAG} draft`),
    "Guangzhou Supplier B",
  );

  // 1. Itens: só os itens não trabalhados dos books fechados; o rascunho
  // fica de fora e não há mais o filtro de status (dono, 26/11/2026).
  const base = `/app/booking/selection?q=${TAG}`;
  await page.goto(base);
  const rows = page.locator("[data-selection-item]");
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: `${TAG}-C` })).toHaveCount(0);
  await expect(page.locator("[data-selection-filter-status]")).toHaveCount(0);
  const rowA = rows.filter({ hasText: `${TAG}-A` });
  // Medidas em três colunas (dono, 18/11/2026), cada uma do seu campo da
  // planilha: SIZE(CM) LENGTH 10, WIDTH 8 e HEIGHT 20.
  await expect(page.locator("thead th[data-selection-dim]")).toHaveText([
    "Comprimento (cm)",
    "Largura (cm)",
    "Altura (cm)",
  ]);
  await expect(rowA.locator("td[data-selection-dim]")).toHaveText([
    "10",
    "8",
    "20",
  ]);
  // Os fechados mostram a previsão de preço do Sankhya (custo por peça), com
  // a explicação; sem o Sankhya nos testes, o retrato diz que nada foi
  // previsto (nunca um preço inventado).
  await expect(page.locator("[data-selection-cost-hint]")).toBeVisible();
  for (const code of [`${TAG}-A`, `${TAG}-B`]) {
    await expect(
      rows.filter({ hasText: code }).locator("[data-selection-cost]"),
    ).toBeVisible();
    await expect(
      rows.filter({ hasText: code }).locator("[data-booking-item-analysis]"),
    ).toBeVisible();
  }
  // A aba Itens só agrupa: sem escolher nem abrir solicitação.
  await expect(page.locator("[data-selection-choose]")).toHaveCount(0);
  await expect(page.locator("[data-selection-submit]")).toHaveCount(0);

  // 2. Nº do book (dono, 26/11/2026): só os itens daquele book.
  await page.locator("[data-auto-submit-ready]").waitFor({ state: "attached" });
  const bookSelect = page.locator("[data-selection-filter-book]");
  await expect(bookSelect.locator("option")).not.toHaveCount(1);
  const lotNumberA = (await rowA
    .locator('a[href^="/app/booking/lots/"]')
    .first()
    .innerText())!.replace(/\D/g, "");
  await bookSelect.selectOption(lotNumberA);
  await page.waitForURL(new RegExp(`[?&]book=${lotNumberA}`));
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`${TAG}-A`);
  await page.goto(base);

  // 3. Fornecedor: só o do B (o rascunho fica de fora). O envio automático
  // dos filtros só liga com a página pronta: mexer antes não filtrava (era a
  // causa de este passo falhar de vez em quando).
  await page.locator("[data-auto-submit-ready]").waitFor({ state: "attached" });
  const supplierSelect = page.locator("[data-selection-filter-supplier]");
  const optionB = supplierSelect.locator("option", {
    hasText: "Guangzhou Supplier B",
  });
  await supplierSelect.selectOption(
    (await optionB.first().getAttribute("value"))!,
  );
  await expect(rows).toHaveCount(1);
  await expect(rows.filter({ hasText: `${TAG}-A` })).toHaveCount(0);

  // 4. Período: a data das planilhas é 13/10/2026.
  await page.goto(`${base}&from=2026-10-01&to=2026-10-31`);
  await expect(rows).toHaveCount(2);
  await page.goto(`${base}&from=2026-11-01&to=2026-11-30`);
  await expect(rows).toHaveCount(0);
  // Calendário: dois cliques marcam o intervalo e "Aplicar" filtra.
  await page.goto(`${base}&from=2026-10-01&to=2026-10-31`);
  await page.click("[data-date-range-toggle]");
  await page.click('[data-range-day="2026-10-10"]');
  await page.click('[data-range-day="2026-10-20"]');
  await page.click("[data-date-range-apply]");
  await page.waitForURL(/from=2026-10-10&to=2026-10-20/);
  await expect(rows).toHaveCount(2);

  // 4b. Recusar na Seleção (dono, 08/12/2026): o marcado sai da aba Itens,
  // aparece na aba Recusados e volta por "Voltar para a seleção".
  await page.goto(base);
  await rowA.locator("input[data-basket-item]").check();
  page.once("dialog", (d) => void d.accept());
  await page.click("[data-selection-refuse]");
  await expect(rows).toHaveCount(1);
  await expect(page.locator("[data-selection-basket]")).toHaveCount(0);
  await page.locator('[data-selection-tab="refused"]').click();
  await page.waitForURL(/tab=refused/);
  const refused = page.locator("[data-selection-refused-item]");
  await expect(refused).toHaveCount(1);
  await expect(refused.first()).toContainText(`${TAG}-A`);
  page.once("dialog", (d) => void d.accept());
  await refused.first().locator("[data-booking-restore]").click();
  await expect(refused).toHaveCount(0);
  await page.goto(base);
  await expect(rows).toHaveCount(2);

  // 5. Cesta: todos os da tela, agrupar e comparar.
  await page.goto(base);
  await page.locator("input[data-basket-all]").check();
  await expect(page.locator("[data-selection-basket]")).toHaveAttribute(
    "data-selection-basket",
    "2",
  );
  await page.click("[data-selection-group]");
  await page.waitForURL(/tab=selection&ids=/);
  const groupUrl = page.url();
  await expect(page.locator("[data-selection-group-view]")).toHaveAttribute(
    "data-selection-group-view",
    "2",
  );
  // A aba Seleção é a do trabalho da seleção: sem o quadro dos filtros
  // (dono, 26/11/2026).
  await expect(page.locator("[data-selection-search]")).toHaveCount(0);
  await expect(page.locator("[data-selection-submit]")).toBeVisible();
  await expect(page.locator("[data-selection-item]")).toHaveCount(2);
  // "Prompts de IA para o fornecedor" fora da tela por ora (dono,
  // 26/11/2026): abaixo de "Gravar a escolha do grupo", nada de prompts.
  await expect(page.locator("[data-ai-prompt]")).toHaveCount(0);
  await expect(page.locator("[data-ai-prompts]")).toHaveCount(0);
  const tops = (selector: string, edge: "top" | "bottom") =>
    page
      .locator(selector)
      .evaluateAll(
        (els, e) =>
          els.map((el) => Math.round(el.getBoundingClientRect()[e as "top"])),
        edge,
      );
  // Os seis campos do gerador numa linha só. "Quantidade (peças)" fica logo
  // à direita de "Total de caixas", com a mesma largura e altura e os
  // rótulos alinhados (dono, 13/11/2026; antes ficava no alto do cartão).
  const fieldCells =
    "[data-generate-fields] > label, [data-generate-fields] > div";
  const generatorFields = await tops(fieldCells, "bottom");
  expect(generatorFields).toHaveLength(6);
  expect(new Set(generatorFields).size).toBe(1);
  await expect(
    page
      .locator("[data-generate-fields] > *")
      .nth(0)
      .locator("[data-generate-total]"),
  ).toHaveCount(1);
  await expect(
    page
      .locator("[data-generate-fields] > *")
      .nth(1)
      .locator("[data-selection-quantity]"),
  ).toHaveCount(1);
  const boxesBox = (await page.locator("[data-generate-total]").boundingBox())!;
  const piecesBox = (await page
    .locator("[data-selection-quantity]")
    .boundingBox())!;
  expect(Math.abs(piecesBox.y - boxesBox.y)).toBeLessThan(1);
  expect(Math.abs(piecesBox.width - boxesBox.width)).toBeLessThan(1);
  expect(Math.abs(piecesBox.height - boxesBox.height)).toBeLessThan(1);
  const between = piecesBox.x - (boxesBox.x + boxesBox.width);
  expect(between).toBeGreaterThan(0);
  expect(between).toBeLessThan(16);
  expect(
    new Set(await tops("[data-generate-fields] > label > span", "top")).size,
  ).toBe(1);
  // Um campo de quantidade só no cartão (o do alto saiu), com a dica dele
  // logo abaixo da linha dos campos.
  await expect(page.locator("[data-selection-quantity]")).toHaveCount(1);
  await expect(page.locator("[data-selection-quantity-hint]")).toHaveText(
    "Em branco: a quantidade da planilha do item escolhido.",
  );
  // Em tela larga o botão fica na mesma linha dos campos; nesta, logo abaixo.
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 1440, height: 900 });
  const wideRow = await tops(`${fieldCells}, [data-generate-submit]`, "bottom");
  expect(wideRow).toHaveLength(7);
  expect(new Set(wideRow).size).toBe(1);
  await page.setViewportSize(viewport);
  // Programação de compra pela quantidade (docs/PURCHASE_SCHEDULE.md): 48
  // peças e 0,12 m³ por caixa → 566 caixas (27.168 peças) por 40HC. O total
  // em CAIXAS master (dono, 13/11/2026) e o número de rodadas mandam: 1.250
  // caixas = 60.000 peças em 3 rodadas iguais (417 + 417 + 416 caixas); os
  // containers saem da conta.
  const gen = page.locator("[data-rounds-generator]");
  const calc = gen.locator("[data-generate-calc]");
  // Sem item marcado em "Escolher", nada é calculado nem gerado (dono,
  // 13/11/2026; antes a conta usava o primeiro item do grupo com caixa master
  // e CBM): o gerador pede para marcar um item, os resultados ficam em branco
  // e "Gerar programação" e "+ Programação de compra" ficam desligados, mesmo
  // com o total de caixas e as programações preenchidos. Enter também não gera.
  const selectItem = gen.locator("[data-generate-select-item]");
  await expect(selectItem).toHaveText(
    "Selecione um item na tabela para gerar a programação de compra",
  );
  await expect(calc).toHaveCount(0);
  await expect(gen.locator("[data-generate-per-round]")).toHaveText("—");
  await expect(gen.locator("[data-generate-total-containers]")).toHaveText("—");
  await expect(page.locator("[data-schedule-on]")).toBeDisabled();
  await gen.locator("[data-generate-total]").fill("1360");
  await gen.locator("[data-generate-rounds]").fill("5");
  await expect(gen.locator("[data-generate-submit]")).toBeDisabled();
  await gen.locator("[data-generate-total]").press("Enter");
  await gen.locator("[data-generate-rounds]").press("Enter");
  await expect(page.locator("[data-schedule-item]")).toHaveCount(0);
  await expect(page.locator('[data-request-schedule="off"]')).toBeVisible();
  await expect(calc).toHaveCount(0);
  await expect(gen.locator("[data-generate-per-round]")).toHaveText("—");
  await expect(page).not.toHaveURL(/[?&]saved=1/);
  // Volta os campos ao que eram (em branco: a quantidade da planilha) para as
  // contas abaixo: as peças digitadas e apagadas mandam no total de caixas.
  await gen.locator("[data-selection-quantity]").fill("1");
  await gen.locator("[data-selection-quantity]").fill("");
  await gen.locator("[data-generate-rounds]").fill("2");
  // Com o item marcado, o fluxo volta ao normal, com a caixa dele.
  await chooseItem(page, `${TAG}-A`);
  await expect(selectItem).toHaveCount(0);
  await expect(gen.locator("[data-generate-item]")).toHaveAttribute(
    "data-generate-item",
    "ok",
  );
  await expect(page.locator("[data-schedule-on]")).toBeEnabled();
  await expect(gen.locator("[data-generate-submit]")).toBeEnabled();
  // O campo do total se chama "Total de caixas" e recebe caixas master: sem
  // nada digitado, mostra as peças da planilha (3.000) em caixas inteiras.
  await expect(
    gen.getByLabel("Total de caixas", { exact: true }),
  ).toBeVisible();
  await expect(gen.locator("[data-generate-total]")).toHaveValue("63");
  // "Total de caixas" e "Quantidade (peças)" são o mesmo número em duas
  // unidades, pelas 48 peças por caixa master do item escolhido. Só as
  // caixas se digitam (dono, 14/11/2026): as peças ficam travadas (caixas ×
  // peças por caixa). Sem programação, as peças são a quantidade da escolha
  // (em branco = a da planilha).
  const boxesField = gen.locator("[data-generate-total]");
  const piecesField = gen.locator("[data-selection-quantity]");
  await expect(
    gen.getByLabel("Quantidade (peças)", { exact: true }),
  ).toBeVisible();
  await expect(piecesField).toHaveValue("");
  await expect(piecesField).not.toBeEditable();
  await expect(piecesField).toHaveAttribute("name", "quantity");
  await boxesField.fill("10");
  await expect(piecesField).toHaveValue("480");
  // Apagar as caixas deixa as peças em branco (vale a quantidade da
  // planilha) e não devolve o número antigo enquanto se digita.
  await boxesField.fill("");
  await expect(piecesField).toHaveValue("");
  await expect(boxesField).toHaveValue("");
  await boxesField.fill("1250");
  await expect(piecesField).toHaveValue("60000");
  // O campo do número de rodadas se chama "Programações" (dono, 13/11/2026).
  await expect(gen.getByLabel("Programações", { exact: true })).toBeVisible();
  await gen.locator("[data-generate-rounds]").fill("3");
  // "Containers por rodada" é só informativo (não é campo): quantos
  // containers cada rodada precisa, já na prévia. O cálculo fica escrito.
  const perRound = gen.locator("[data-generate-per-round]");
  await expect(perRound).toHaveText("1");
  // Ao lado, os containers no total (a soma das rodadas), também informativo.
  const totalContainers = gen.locator("[data-generate-total-containers]");
  await expect(totalContainers).toHaveText("3");
  await expect(gen.locator("input[data-generate-per-round]")).toHaveCount(0);
  // A prévia já diz as caixas em peças: 1.250 × 48 = 60.000.
  await expect(calc.locator("[data-generate-result]")).toContainText("1.250");
  await expect(calc.locator("[data-generate-result]")).toContainText("60.000");
  await gen.locator("[data-generate-submit]").click();
  await expect(page.locator("[data-schedule-item]")).toHaveCount(3);
  const qty = (n: number) => page.locator(`input[name="schedule.qty.${n}"]`);
  const card = (n: number) => page.locator(`[data-schedule-item="${n}"]`);
  await expect(qty(1)).toHaveValue("20016");
  await expect(qty(2)).toHaveValue("20016");
  await expect(qty(3)).toHaveValue("19968");
  await expect(page.locator("[data-selection-quantity]")).toHaveValue("60000");
  // Trocar o item marcado desfaz a programação ainda não gravada do item
  // anterior: as rodadas saem e a quantidade (peças) volta a ir sozinha no
  // formulário. "Programações" e as peças ficam para gerar de novo.
  await chooseItem(page, `${TAG}-B`);
  await expect(page.locator("[data-schedule-item]")).toHaveCount(0);
  await expect(page.locator('[data-request-schedule="off"]')).toBeVisible();
  await expect(gen.locator("[data-generate-rounds]")).toHaveValue("3");
  await expect(page.locator("[data-selection-quantity]")).toHaveValue("60000");
  await expect(page.locator("[data-selection-quantity]")).toHaveAttribute(
    "name",
    "quantity",
  );
  // Voltar ao A não traz de volta o que não foi gravado: gera de novo.
  await chooseItem(page, `${TAG}-A`);
  await expect(page.locator("[data-schedule-item]")).toHaveCount(0);
  await gen.locator("[data-generate-submit]").click();
  await expect(page.locator("[data-schedule-item]")).toHaveCount(3);
  await expect(qty(1)).toHaveValue("20016");
  await expect(qty(3)).toHaveValue("19968");
  // "Resultado da programação" (dono, 15/11/2026): no total, as caixas e a
  // ocupação equivalente (1.250 ÷ 566 caixas por 40HC = 2,21 → 221%); os
  // containers no total ficam no campo de cima.
  await expect(calc.locator("[data-generate-result]")).toContainText("1.250");
  await expect(calc.locator("[data-generate-result]")).toContainText(
    "221% de 1 × 40HC",
  );
  await expect(gen.locator("[data-generate-total-containers]")).toHaveText("3");
  // Cada rodada diz quantos containers ocupa e traz os DOIS ajustes: sem
  // container cheio abaixo, o de diminuir aparece desligado.
  await expect(card(1).locator("[data-round-fill]")).toHaveAttribute(
    "data-round-fill",
    "partial",
  );
  await expect(card(1).locator("[data-round-status]")).toContainText("73%");
  await expect(card(1).locator("[data-round-up]")).toBeVisible();
  await expect(card(1).locator("[data-round-down-off]")).toBeDisabled();
  // Aumentar: fecha o container da rodada 1 (566 caixas = 27.168 peças). A
  // quantidade de peças muda em consequência: a da rodada, a soma e o total
  // do gerador, em caixas (mesmo com outro número digitado nele antes).
  await expect(page.locator("[data-selection-quantity-hint]")).toHaveText(
    "Com a programação de compra, a quantidade é a soma das programações.",
  );
  // Com a programação aberta, o campo das peças não vai no formulário (a
  // quantidade gravada é a soma das rodadas) e os dois continuam ligados.
  await expect(piecesField).not.toHaveAttribute("name", "quantity");
  await expect(piecesField).not.toBeEditable();
  await gen.locator("[data-generate-total]").fill("1000");
  await expect(piecesField).toHaveValue("48000");
  await card(1).locator("[data-round-up]").click();
  await expect(qty(1)).toHaveValue("27168");
  await expect(card(1).locator("[data-round-fill]")).toHaveAttribute(
    "data-round-fill",
    "full",
  );
  await expect(page.locator("[data-selection-quantity]")).toHaveValue("67152");
  // 67.152 peças ÷ 48 = 1.399 caixas.
  await expect(gen.locator("[data-generate-total]")).toHaveValue("1399");
  await expect(perRound).toHaveText("1");
  // Diminuir: 30.000 peças passam de um container (o segundo com 10%): a
  // rodada precisa de 2 e o informativo mostra "1 a 2". Tirar o excedente
  // deixa a rodada 2 com um container cheio.
  // Os cartões das programações recebem CAIXAS (dono, 14/11/2026): as
  // peças ficam travadas (caixas × 48). 625 caixas = 30.000 peças.
  const boxes = (n: number) => page.locator(`[data-schedule-cartons="${n}"]`);
  await expect(qty(2)).toHaveAttribute("readonly", "");
  await boxes(2).fill("625");
  await expect(qty(2)).toHaveValue("30000");
  await expect(card(2).locator("[data-round-status]")).toContainText("10%");
  await expect(perRound).toHaveText("1 a 2");
  await expect(totalContainers).toHaveText("4");
  await card(2).locator("[data-round-down]").click();
  await expect(qty(2)).toHaveValue("27168");
  // 74.304 peças ÷ 48 = 1.548 caixas.
  await expect(gen.locator("[data-generate-total]")).toHaveValue("1548");
  await expect(perRound).toHaveText("1");
  await expect(totalContainers).toHaveText("3");
  // Margem de 5%: 26.000 peças = 542 caixas = 95% do container: cheio.
  // 542 caixas = 26.016 peças = 95% do container.
  await boxes(3).fill("542");
  await expect(card(3).locator("[data-round-fill]")).toHaveAttribute(
    "data-round-fill",
    "full",
  );
  await expect(card(3).locator("[data-round-status]")).toContainText("95%");
  // "+ Rodada" redivide o total em caixas master inteiras.
  await page.locator("[data-schedule-add]").click();
  await expect(page.locator("[data-schedule-item]")).toHaveCount(4);
  await expect(qty(1)).toHaveValue("20112");
  await expect(qty(4)).toHaveValue("20064");
  await expect(gen.locator("[data-generate-rounds]")).toHaveValue("4");

  // 5b. Seleção em andamento (dono, 26/11/2026): o que se mexeu ficou
  // guardado sozinho. De volta aos Itens, o aviso; outra seleção espera esta
  // ser concluída ou cancelada; a aba Seleção volta nela, como estava.
  await expect(page.locator("[data-selection-draft-saved]")).toBeVisible();
  // O rascunho vai a cada instante (1,5 s): espera a última mudança ir.
  await page.waitForTimeout(3000);
  await page.goto(base);
  await expect(page.locator("[data-selection-draft-banner]")).toBeVisible();
  const idA = (await rowA.getAttribute("data-selection-item"))!;
  await page.goto(`/app/booking/selection?tab=selection&ids=${idA}`);
  await expect(page.locator("[data-selection-draft-blocked]")).toBeVisible();
  await expect(page.locator("[data-selection-item]")).toHaveCount(0);
  await page.locator("[data-selection-draft-continue]").click();
  await page.waitForURL(/tab=selection&ids=/);
  await expect(page.locator("[data-selection-draft-restored]")).toBeVisible();
  // Volta como estava: o A escolhido e as 4 programações.
  await expect(
    rows
      .filter({ hasText: `${TAG}-A` })
      .locator("input[data-selection-choose]"),
  ).toBeChecked();
  await expect(page.locator("[data-schedule-item]")).toHaveCount(4);
  // Cancelar: o rascunho some e a seleção fica livre.
  await page.locator("[data-selection-draft-cancel-this]").click();
  await page.waitForURL(/[?&]cancelled=1/);
  await expect(page.locator("[data-selection-draft-banner]")).toHaveCount(0);
  void groupUrl;

  // 6. Abas da tela, nesta ordem (dono, 26/11/2026): Itens → Blocos
  // Sugeridos → Seleção → Com Solicitação Aberta; cada uma mostra só o que
  // é dela.
  await page.goto(`${base}&tab=selection`);
  await expect(page.locator("[data-selection-tab]")).toHaveText([
    "Itens",
    "Blocos Sugeridos",
    "Seleção",
    "Com Solicitação Aberta",
    "Recusados",
  ]);
  // Seleção sem grupo aberto: o caminho para os blocos, sem os blocos aqui.
  await expect(page.locator("[data-selection-group-none]")).toBeVisible();
  await expect(page.locator("[data-selection-block]")).toHaveCount(0);
  await page
    .locator("[data-selection-group-none]")
    .getByRole("link", { name: "Blocos Sugeridos" })
    .click();
  await page.waitForURL(/tab=blocks/);
  // A busca continua valendo nos blocos.
  await expect(
    page.locator("[data-selection-search] input[name=q]"),
  ).toHaveValue(TAG);
  await expect(
    page.locator('[data-selection-tab="blocks"][aria-current="page"]'),
  ).toHaveCount(1);
  // Blocos Sugeridos: o bloco junta os dois copos de dois fornecedores (o
  // do book em rascunho fica de fora).
  const block = page.locator("[data-selection-block]").first();
  await expect(block).toHaveAttribute("data-selection-block", "2");
  await expect(block).toContainText("2");
  await block.locator("[data-selection-block-open]").click();
  await page.waitForURL(/ids=/);
  await expect(page.locator("[data-selection-item]")).toHaveCount(2);

  // 7. "Quantidade (peças)" nos dois modos, com o mesmo valor e travada (só
  // as caixas se digitam, dono, 14/11/2026). Com a programação aberta, Enter
  // em "Total de caixas" gera de novo com o total digitado; fechada, as
  // peças continuam na tela e são elas que a escolha grava (10 caixas de 48
  // = 480 peças). Nada é gravado aqui: a escolha gravada com as caixas
  // digitadas e a volta dela aos dois campos estão em
  // booking-supplier-request.spec.ts.
  await chooseItem(page, `${TAG}-A`);
  const savedBoxes = page.locator("[data-generate-total]");
  const savedPieces = page.locator("[data-selection-quantity]");
  /** Enter no campo: o gerador ficou com ele (true) ou deixou o formulário gravar. */
  const enterTaken = () =>
    savedPieces.evaluate((el) => {
      const event = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
  /** O que o formulário mandaria como quantidade (nulo: não vai no formulário). */
  const formQuantity = () =>
    savedPieces.evaluate((el) =>
      new FormData((el as HTMLInputElement).form!).get("quantity"),
    );
  await savedBoxes.fill("100");
  await page.locator("[data-generate-submit]").click();
  await expect(page.locator("[data-schedule-item]")).toHaveCount(2);
  await expect(savedPieces).toHaveValue("4800");
  expect(await formQuantity()).toBeNull();
  await savedBoxes.fill("200");
  await savedBoxes.press("Enter");
  await expect(page.locator('input[name="schedule.qty.1"]')).toHaveValue(
    "4800",
  );
  await expect(page.locator('input[name="schedule.qty.2"]')).toHaveValue(
    "4800",
  );
  await expect(savedPieces).toHaveValue("9600");
  await expect(savedBoxes).toHaveValue("200");
  await expect(page).not.toHaveURL(/[?&]saved=1/);
  await page
    .getByRole("button", { name: "Sem programação (pedido único)" })
    .click();
  await expect(page.locator('[data-request-schedule="off"]')).toBeVisible();
  await expect(savedPieces).toHaveValue("9600");
  await expect(savedBoxes).toHaveValue("200");
  await expect(savedPieces).not.toBeEditable();
  await expect(savedPieces).toHaveAttribute("name", "quantity");
  await savedBoxes.fill("10");
  await expect(savedPieces).toHaveValue("480");
  expect(await formQuantity()).toBe("480");
  expect(await enterTaken()).toBe(false);
  // Em branco, o formulário manda a quantidade vazia: vale a da planilha.
  await savedBoxes.fill("");
  expect(await formQuantity()).toBe("");
  // Nada gravado aqui: cancela a seleção em andamento (não fica rascunho).
  await expect(page.locator("[data-selection-draft-saved]")).toBeVisible();
  await page.locator("[data-selection-draft-cancel-this]").click();
  await page.waitForURL(/[?&]cancelled=1/);
});
