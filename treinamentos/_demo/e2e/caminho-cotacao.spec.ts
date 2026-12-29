import fs from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  fillBookMeta,
  fillQuoteSheet,
  login,
  openPartyTab,
  openReplenishment,
  openSettingsTab,
  openStrategyBlock,
  pickQuotePort,
  savePartyRecord,
  sendStrategyBlock,
  setManualFx,
} from "../../../tests/e2e/helpers";
import { xlsxBytes } from "../../../tests/unit/xlsx-fixture";
import path from "node:path";
import { pathToFileURL } from "node:url";

/* lib.mjs do pipeline é ESM com import.meta: carregado em tempo de execução
   (o Playwright transpila este arquivo para CommonJS). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let lib: any;
const importar = new Function("u", "return import(u)") as (u: string) => Promise<unknown>;
test.beforeAll(async () => {
  lib = await importar(
    pathToFileURL(path.resolve(__dirname, "../../_pipeline/lib.mjs")).href,
  );
});

/*
 * Caminho B do treinamento do Fornecedor (portal de 29/12/2026), feito pela
 * tela como cada papel faria. Pontos de salvamento:
 *
 *  f2-m4-base       reposição da jarra (UTL-001) pelo Comprador; na Estratégia de
 *                   compra, o bloco do fornecedor e da família abre a Pre-order de
 *                   compra para o A e o B (os dois da família, em português); o B já
 *                   ofertou USD 1,95 FOB e o A (que nunca vendeu o produto: ficha
 *                   técnica completa) está por responder. Prazo de 240 h.
 *  f2-m4-contra     o A ofertou USD 2,18 FOB: com as duas ofertas, o portal comparou
 *                   e devolveu ao A a "Contraproposta da Wellmix" com o preço campeão
 *                   (FOB USD 1,95); pendência "Contraproposta da Pre-order nº 1".
 *  f2-m4-vencedora  o A aceitou; os dois aceitaram tudo, o Comprador escolheu o A
 *                   (container abaixo de 98% confirmado) e nasceu o pedido (#1).
 *  f2-m12-base      cadastro Supplier/Trading "Ningbo Home Trading" com login
 *                   trading@ningbo.com (português): Meus books → Book vazio.
 *  f2-m12-enviado   o Trading lançou um book (3 itens de vidro, USD),
 *                   preencheu o MOQ em massa e enviou para a Wellmix conferir.
 *  f2-m12-factory   cadastro Factory "Foshan Glass Factory" com login
 *                   factory@foshan.com entrando (mesmas telas).
 *
 * Rodar:  cd /home/user/willmix && TREINO_PORTA=3202 TREINO_DADOS=.data-b \
 *   npx playwright test --config treinamentos/_demo/e2e/playwright.cotacao.config.ts --trace off
 * Para depurar a partir de um ponto: DE=<ponto> (restaura e segue dali).
 */

const DE = process.env.DE ?? "";
const ORDEM = [
  "",
  "f2-m4-base",
  "f2-m4-contra",
  "f2-m4-vencedora",
  "f2-m12-base",
  "f2-m12-enviado",
  "f2-m12-factory",
];
const depoisDe = (ponto: string) => ORDEM.indexOf(DE) >= ORDEM.indexOf(ponto);

const FORNECEDOR_A = "supplier.a@china.com";
const FORNECEDOR_B = "supplier.b@china.com";
const TRADING = "Ningbo Home Trading";
const TRADING_LOGIN = "trading@ningbo.com";
const FACTORY = "Foshan Glass Factory";
const FACTORY_LOGIN = "factory@foshan.com";

/** Rede assentada antes de copiar a pasta de dados (o servidor grava a cada escrita). */
async function salvar(page: Page, nome: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
  lib.salvarPonto(nome);
  console.log(`ponto salvo: ${nome}`);
}

/** Troca o idioma da conta logada pelo seletor do cabeçalho (fica gravado na conta). */
async function idioma(page: Page, locale: "pt" | "en" | "zh", email: string) {
  // Idioma pelo país (19/12/2026): o seletor só mostra os idiomas do país da empresa. Nos cursos em
  // português, a empresa do login passa a ser do Brasil (as variantes em chinês voltam para a China).
  const botao = page.locator(`header [data-locale-switcher] [data-locale="${locale}"]`).first();
  if (await botao.isVisible().catch(() => false)) {
    if ((await botao.getAttribute("aria-pressed")) !== "true") {
      await botao.click();
      await expect(botao).toHaveAttribute("aria-pressed", "true");
    }
    return;
  }
  await lib.paisDosLogins([email], locale === "pt" ? "BR" : "CN", locale);
  await page.goto(page.url());
}

/** "Grupo de produto (família)" no cadastro do parceiro: marca a de utilidades.
 *  Na ficha do parceiro (em abas desde 06/12/2026) fica na aba Grupo de produto e
 *  grava pelo Salvar único; na tela própria do Fornecedor, pelo botão dela. */
async function marcarFamilia(page: Page, url: string, code = "20000000") {
  await page.goto(url);
  const ficha = new URL(page.url()).pathname.startsWith("/app/parties/"); // a ficha do Fornecedor em /app/suppliers saiu (D7a)
  if (ficha) await openPartyTab(page, "familias");
  const box = page.locator(`[data-party-family="${code}"]`);
  if (!(await box.isChecked())) {
    await box.check();
    if (ficha) await savePartyRecord(page);
    else {
      await page.locator("[data-party-families-save]").click();
      await page.waitForURL(/[?&]families=saved/);
    }
  }
}

/** Preço "caixa registradora": só dígitos (218 → 2.18). */
async function digitarPreco(form: Locator, productId: string, digits: string) {
  const price = form.locator(`[data-quote-price="${productId}"]`);
  await price.click();
  await price.fill("");
  await price.pressSequentially(digits);
}

/** O fornecedor responde à Pre-order de compra: um produto (a jarra), ficha técnica completa. */
async function responder(
  page: Page,
  email: string,
  quoteId: string,
  r: { moeda: string; preco: string; codigo: string; porto: string },
) {
  const id = "prod-jarra";
  await login(page, email);
  await page.goto(`/app/purchase-quotes/${quoteId}?item=${id}`);
  const form = page.locator("[data-quote-answer-form]");
  await expect(form.locator(`[data-quote-item="${id}"]`)).toBeVisible();
  await form.locator(`[data-quote-currency="${id}"]`).selectOption(r.moeda);
  const keep = form.locator("[data-fx-keep]");
  if (await keep.count()) await keep.first().click();
  await digitarPreco(form, id, r.preco);
  await fillQuoteSheet(form, id);
  await form.locator(`[data-sheet-field="${id}.factoryItemCode"]`).fill(r.codigo);
  await form.locator("[data-quote-lead]").fill("35");
  // A lista dos portos é a do país do fornecedor (empresa da China); nos cursos em português a
  // empresa é do Brasil e o campo é de texto.
  if (await form.locator("[data-quote-ports-list]").count()) await pickQuotePort(form, r.porto);
  else await form.locator("[data-quote-port]").fill(r.porto);
  await form.locator("[data-quote-moq]").fill("1200");
  await form.locator("[data-quote-incoterm]").selectOption("FOB");
  await form.locator("[data-quote-submit]").click();
  await page.waitForURL(/[?&]answered=1/);
}

test("caminho B: cotação de compra (f2-m4) e book do parceiro Trading/Factory (f2-m12)", async ({
  page,
}) => {
  test.setTimeout(20 * 60_000);
  await lib.subirServidor();
  if (DE) await lib.restaurarPonto(DE);
  else await lib.zerarDados();

  let quoteId = "";
  const quoteFile = `${lib.DEMO}/snapshots/f2-m4-base/.quote-id`;

  // ------------------------------------------------------------ f2-m4-base
  if (!depoisDe("f2-m4-base")) {
    // Fornecedores A e B em português (nos cursos em português, empresas do Brasil).
    await lib.paisDosLogins([FORNECEDOR_A, FORNECEDOR_B], "BR", "pt");

    await login(page, "admin@wellmix.com");
    // Câmbio garantido para as conversões (sem internet no treino).
    await setManualFx(page);
    // Prazo das ofertas e da contraproposta: 240 h (o de fábrica, 24 h, venceria antes da gravação).
    await openSettingsTab(page, "vendas");
    const horas = page.locator("[data-setting-purchase-quote-hours]");
    await horas.fill("240");
    await horas.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
    await page.waitForURL(/\/app\/settings\?ok=1/);
    // A e B atendem a família das utilidades domésticas.
    await marcarFamilia(page, "/app/parties/fornecedor-a");
    await marcarFamilia(page, "/app/parties/fornecedor-b");

    // Reposição pelo Comprador: a jarra de vidro 1,5 L (UTL-001), que o A
    // nunca vendeu. Na Estratégia, o bloco do fornecedor e da família abre a
    // Pre-order de compra para o A e o B (docs/PURCHASE_DEMAND.md, "Reposição em blocos").
    await login(page, "operador@wellmix.com");
    await openReplenishment(page, "UTL-001", "2400");
    await openStrategyBlock(page, "UTL-001");
    const outros = page.locator("[data-strategy-block-others] summary");
    if (await outros.count()) await outros.click();
    const boxes = page.locator("input[data-strategy-recipient-box]");
    for (let i = 0; i < (await boxes.count()); i++) {
      const box = boxes.nth(i);
      const id = await box.getAttribute("data-strategy-recipient-box");
      if (id === "fornecedor-a" || id === "fornecedor-b") {
        if (!(await box.isChecked())) await box.check();
      } else if (await box.isChecked()) await box.uncheck();
    }
    await page.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/b-estrategia.png`, fullPage: true });
    quoteId = await sendStrategyBlock(page);
    await expect(page.locator('[data-strategy-send-recipient-status="sent"]')).toHaveCount(2);
    expect(quoteId).toBeTruthy();

    // O B responde primeiro, mais barato (USD 1,95 FOB): é o preço campeão.
    await responder(page, FORNECEDOR_B, quoteId, { moeda: "USD", preco: "195", codigo: "GZ-JR15", porto: "Nansha" });

    // O fornecedor A vê a Pre-order nas Pendências (por responder).
    await login(page, FORNECEDOR_A);
    await page.goto("/app/tasks");
    await expect(page.locator(`a[href="/app/purchase-quotes/${quoteId}"]`).first()).toBeVisible();
    await salvar(page, "f2-m4-base");
    fs.writeFileSync(quoteFile, quoteId);
  } else {
    quoteId = fs.readFileSync(quoteFile, "utf8");
  }
  console.log("cotação", quoteId);
  const shots = process.env.SHOTS ?? "/tmp";

  // ---------------------------------------------------------- f2-m4-contra
  if (!depoisDe("f2-m4-contra")) {
    // O A responde (USD 2,18 FOB): com as duas ofertas, o portal compara e
    // devolve ao A a contraproposta com o preço campeão (o do B).
    await responder(page, FORNECEDOR_A, quoteId, { moeda: "USD", preco: "218", codigo: "SZ-JR15", porto: "Shenzhen" });
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    await expect(async () => {
      await page.goto(`/app/purchase-quotes/${quoteId}`);
      await expect(page.locator("[data-quote-proposal-form]")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 60_000, intervals: [3000] });
    await page.screenshot({ path: `${shots}/b-contra-auto.png`, fullPage: true });
    await page.goto("/app/tasks");
    await expect(page.locator(`a[href="/app/purchase-quotes/${quoteId}"]`).first()).toBeVisible();
    await salvar(page, "f2-m4-contra");
  }

  // ------------------------------------------------------- f2-m4-vencedora
  if (!depoisDe("f2-m4-vencedora")) {
    // O A aceita o preço campeão; o B já tinha o campeão (mantido). Os dois
    // aceitaram tudo: o Comprador escolhe o A, e a Pre-order vira pedido.
    await login(page, FORNECEDOR_A);
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    const proposta = page.locator("[data-quote-proposal-form]");
    await proposta.locator('[data-quote-proposal-option="prod-jarra:accept"]').check();
    await proposta.locator("[data-quote-proposal-submit]").click();
    await page.waitForURL(/[?&]proposal=1/);

    await login(page, "operador@wellmix.com");
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    await page.screenshot({ path: `${shots}/b-escolher.png`, fullPage: true });
    const board = page.locator("[data-quote-choose-form]");
    const det = page.locator("details", { has: board }).locator("summary");
    if ((await det.count()) && !(await board.isVisible())) await det.click();
    await board.locator('[data-quote-winner-option="fornecedor-a"]').check();
    const curto = board.locator("[data-quote-short-confirm]");
    if (await curto.count()) await curto.check();
    await board.locator("[data-quote-choose]").click();
    await page.waitForURL(/[?&](placing|chosen)=1|[?&]error=/);
    if (new URL(page.url()).searchParams.has("error")) {
      // O container abaixo de 98% pede a confirmação: marca e escolhe de novo.
      if ((await det.count()) && !(await board.isVisible())) await det.click();
      await board.locator('[data-quote-winner-option="fornecedor-a"]').check();
      await board.locator("[data-quote-short-confirm]").check();
      await board.locator("[data-quote-choose]").click();
      await page.waitForURL(/[?&]placing=1/);
    }
    // O portal cria a Pre-order e o pedido sozinho.
    await expect(async () => {
      await page.goto(`/app/purchase-quotes/${quoteId}`);
      await expect(page.locator('[data-quote-result="fornecedor-a"] [data-quote-order]')).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 120_000, intervals: [3000] });
    await page.screenshot({ path: `${shots}/b-pedido.png`, fullPage: true });

    await login(page, FORNECEDOR_A);
    await page.goto("/app/tasks");
    await salvar(page, "f2-m4-vencedora");
  }

  // ----------------------------------------------------------- f2-m12-base
  if (!depoisDe("f2-m12-base")) {
    await login(page, "admin@wellmix.com");
    await criarParceiroComLogin(page, {
      tipo: "trading",
      nome: TRADING,
      email: TRADING_LOGIN,
      pais: "China",
      contato: "Chen Hui",
    });
    // O Trading entra (português) e vê Meus books → Book vazio.
    await login(page, TRADING_LOGIN);
    await idioma(page, "pt", TRADING_LOGIN);
    await page.goto("/app/booking");
    await page.screenshot({ path: `${shots}/b-trading-books.png`, fullPage: true });
    await salvar(page, "f2-m12-base");
  }

  // -------------------------------------------------------- f2-m12-enviado
  if (!depoisDe("f2-m12-enviado")) {
    await login(page, TRADING_LOGIN);
    await page.goto("/app/booking");
    await page.locator('main a[href="/app/booking/import"]').first().click();
    await page.waitForURL(/\/app\/booking\/import$/);
    await page
      .locator("[data-partner-booking-launch-form] input[type=file]")
      .setInputFiles(planilhaTrading());
    await fillBookMeta(page, "Utilidades de vidro");
    await page.screenshot({ path: `${shots}/b-trading-lancar.png`, fullPage: true });
    await page.locator("[data-partner-booking-launch-submit]").click();
    await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
    await page.screenshot({ path: `${shots}/b-trading-conferir.png`, fullPage: true });
    // Preenchimento em massa: marca todas as linhas e grava o MOQ nelas.
    await page.locator("[data-bulk-select-all]").first().check();
    await page.locator('[data-bulk-field="moq"]').first().fill("1200");
    await page.locator("[data-bulk-load]").first().click();
    await expect(page.locator('[data-bulk-status="ok"]').first()).toBeVisible();
    await page.screenshot({ path: `${shots}/b-trading-massa.png`, fullPage: true });
    page.on("dialog", (d) => d.accept());
    await page.locator('[data-partner-booking-send="top"]').click();
    await page.waitForURL(/sent=1/);
    await page.screenshot({ path: `${shots}/b-trading-enviado.png`, fullPage: true });
    await page.goto("/app/booking");
    await expect(page.locator("main")).toContainText("Em conferência na Wellmix");
    await salvar(page, "f2-m12-enviado");
  }

  // -------------------------------------------------------- f2-m12-factory
  if (!depoisDe("f2-m12-factory")) {
    await login(page, "admin@wellmix.com");
    await criarParceiroComLogin(page, {
      tipo: "factory",
      nome: FACTORY,
      email: FACTORY_LOGIN,
      pais: "China",
      contato: "Liang Mei",
    });
    await login(page, FACTORY_LOGIN);
    await idioma(page, "pt", FACTORY_LOGIN);
    await page.goto("/app/tasks");
    await salvar(page, "f2-m12-factory");
  }
  lib.pararServidor();
});

/** Planilha de book do Trading: hoje, 3 itens de vidro em USD, sem o MOQ. */
function planilhaTrading() {
  const d = new Date();
  const hoje = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  const header = [
    "DATE", "LOCAL", "SUPPLIER NAME", "SKU/FACTORY ITEM CODE", "DESCRIPTION", "FOB/EXW",
    "CONI US $/RMB", "PRICE", "QTY/BOX", "QTY/INNER", "N.W./PC", "G.W./PC", "CBM",
    "SIZE(CM) LENGTH", "SIZE(CM) WIDTH", "SIZE(CM) HEIGHT", "CAPACITY(ML)", "PACKAGE",
    "MATERIAL", "MOQ", "PURCHASE QTY IN PCS",
  ];
  const item = (codigo: string, desc: string, preco: string, caixa: string, ml: string, cbm: string) => [
    hoje, "Ningbo", FACTORY, codigo, desc, "FOB", "USD", preco, caixa, "6", "0.32", "0.38", cbm,
    "12", "12", "16", ml, "color box", "glass", "", "2400",
  ];
  return {
    name: "book-ningbo-home-trading.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(
      xlsxBytes([
        {
          name: "BOOKING",
          cells: [
            header,
            item("NB-JR10", "Glass jar 1.0L with bamboo lid", "1.95", "24", "1000", "0.068"),
            item("NB-CP32", "Glass cup 320ml double wall", "1.40", "48", "320", "0.052"),
            item("NB-CT60", "Glass food container 600ml", "1.75", "36", "600", "0.061"),
          ],
        },
      ]),
    ),
  };
}

/** Novo parceiro (Equipe Acessos e Parceiros → Parceiros → Novo parceiro), família e login. */
async function criarParceiroComLogin(
  page: Page,
  p: { tipo: string; nome: string; email: string; pais: string; contato: string },
) {
  await page.goto("/app/parties/new");
  await page.locator("[data-party-type]").selectOption(p.tipo);
  await page.fill('input[name="name"]', p.nome);
  await page.fill('input[name="email"]', p.email);
  await page.fill('input[name="country"]', p.pais);
  await page.getByRole("button", { name: "Salvar" }).first().click();
  await page.waitForURL((u) => /^\/app\/parties\/[^/]+$/.test(u.pathname) && !u.pathname.endsWith("/new"));
  const partyUrl = new URL(page.url()).pathname;
  // Grupo de produto (família): utilidades domésticas (copos e potes de vidro).
  await marcarFamilia(page, partyUrl);
  // "Gerar login de acesso": o quadro de acesso no topo da tela.
  await page.goto(partyUrl);
  await page.locator("[data-party-login-jump]").click();
  const access = page.locator("[data-party-access]");
  await access.locator('input[name="name"]').fill(p.contato);
  await access.locator('input[name="login"]').fill(p.email);
  await access.locator('select[name="locale"]').selectOption("pt");
  await access.locator('input[name="password"]').fill("wellmix123");
  await page.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/b-login-${p.tipo}.png`, fullPage: true });
  await access.locator("[data-party-access-create]").click();
  await page.waitForURL(/saved=user/);
}
