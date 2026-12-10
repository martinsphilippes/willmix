import fs from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  fillBookMeta,
  fillQuoteSheet,
  login,
  openPartyTab,
  savePartyRecord,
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
 * Caminho B do treinamento do Fornecedor (portal de 02/12/2026), feito pela
 * tela como cada papel faria. Pontos de salvamento:
 *
 *  f2-m4-base       a Wellmix convidou o fornecedor A (Shenzhen Supplier A,
 *                   em português) a cotar dois produtos do catálogo que ele
 *                   nunca vendeu (ficha técnica completa); pendência aberta.
 *  f2-m4-contra     A respondeu (preço, moeda, mínimo, prazo, porto, ficha
 *                   com material da lista) e a Wellmix devolveu com
 *                   contraproposta: a pendência volta para ele.
 *  f2-m4-vencedora  A aceitou e reenviou; a Wellmix escolheu a resposta dele
 *                   e aprovou: nasce a solicitação ao fornecedor.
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
async function idioma(page: Page, locale: "pt" | "en" | "zh") {
  const botao = page.locator(`header [data-locale-switcher] [data-locale="${locale}"]`).first();
  if ((await botao.getAttribute("aria-pressed")) !== "true") {
    await botao.click();
    await expect(botao).toHaveAttribute("aria-pressed", "true");
  }
}

/** "Grupo de produto (família)" no cadastro do parceiro: marca a de utilidades.
 *  Na ficha do parceiro (em abas desde 06/12/2026) fica na aba Grupo de produto e
 *  grava pelo Salvar único; na tela própria do Fornecedor, pelo botão dela. */
async function marcarFamilia(page: Page, url: string, code = "20000000") {
  await page.goto(url);
  const ficha = new URL(page.url()).pathname.startsWith("/app/parties/");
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
    // Fornecedor A em português (a conta demo nasce em chinês).
    await login(page, FORNECEDOR_A);
    await idioma(page, "pt");

    await login(page, "admin@wellmix.com");
    // Câmbio garantido para as conversões (sem internet no treino).
    await setManualFx(page);
    // O fornecedor A atende a família das utilidades domésticas.
    await marcarFamilia(page, "/app/suppliers/fornecedor-a?tab=info");

    // Reposição pelo Comprador: a jarra de vidro 1,5 L (UTL-001), que o A
    // nunca vendeu. Um produto só: com dois, o fornecedor não consegue enviar
    // (o prazo e o mínimo do outro produto se perdem; ver o relatório).
    await login(page, "operador@wellmix.com");
    await page.goto("/app/replenishment");
    await page.locator("[data-replenishment-add]").click();
    await page.waitForURL(/\/app\/new-request\/sale\?from=replenishment$/);
    const produtos: Array<[string, string]> = [["UTL-001", "2400"]];
    for (const [i, [busca, total]] of produtos.entries()) {
      if (i > 0) await page.locator("[data-add-request-item]").click();
      const row = page.locator(`[data-request-item="${i}"]`);
      const picker = row.locator('[data-product-picker="catalog"]');
      await picker.locator("[data-product-picker-input]").fill(busca);
      const option = picker.locator("[data-product-picker-option]").first();
      await expect(option).toBeVisible();
      await option.click();
      await expect(row.locator('[role="status"]').first()).toBeVisible();
      await row.locator("[data-rounds-generator] [data-generate-total]").fill(total);
      const pieces = row.locator("[data-selection-quantity]");
      if (!(await pieces.inputValue())) await pieces.fill(total);
    }
    await page.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/b-reposicao.png`, fullPage: true });
    await page.getByRole("button", { name: /^(Enviar|Send)$/ }).click();
    await page.waitForURL(/\/app\/replenishment\?opened=/);
    const demandId = new URL(page.url()).searchParams.get("opened")!;

    // Estratégia: cotar com outros fornecedores, só o A convidado.
    await page.goto("/app/purchase-strategy");
    const line = page.locator(`[data-strategy-line="${demandId}"]`);
    await line.locator('[data-strategy-choice="quote"]').check();
    const boxes = line.locator("input[data-strategy-recipient-box]");
    for (let i = 0; i < (await boxes.count()); i++) {
      const box = boxes.nth(i);
      const id = await box.getAttribute("data-strategy-recipient-box");
      if (id === "fornecedor-a") {
        if (!(await box.isChecked())) await box.check();
      } else if (await box.isChecked()) await box.uncheck();
    }
    await expect(line.locator('[data-strategy-recipient-box="fornecedor-a"]')).toBeChecked();
    await page.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/b-estrategia.png`, fullPage: true });
    await page.locator(`[data-strategy-confirm="${demandId}"]`).click();
    await page.waitForURL(/\/app\/purchase-strategy\/sends\/[^/?]+\?done=1/);
    await expect(page.locator('[data-strategy-send-recipient-status="sent"]')).toHaveCount(1);
    quoteId = (await page
      .locator("[data-strategy-send-quote]")
      .first()
      .getAttribute("data-strategy-send-quote"))!;
    expect(quoteId).toBeTruthy();

    // O fornecedor A vê a cotação nas Pendências (por responder).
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
    // O fornecedor A responde pela Pendência: um produto por tela.
    await login(page, FORNECEDOR_A);
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    const ids = await page
      .locator("[data-quote-product-row]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-quote-product-row")!));
    expect(ids).toEqual(["prod-jarra"]);
    const respostas: Record<string, { preco: string; codigo: string }> = {
      "prod-jarra": { preco: "218", codigo: "SZ-JR15" },
    };
    for (const [n, id] of ids.entries()) {
      const r = respostas[id];
      if (n > 0) {
        await page.locator("a[data-quote-back-to-products]").click();
        await page.waitForURL(new RegExp(`/app/purchase-quotes/${quoteId}$`));
      }
      await page.locator(`[data-quote-product-open="${id}"]`).click();
      await page.waitForURL(new RegExp(`[?&]item=${id}`));
      const form = page.locator("[data-quote-answer-form]");
      await expect(form.locator(`[data-quote-item="${id}"]`)).toBeVisible();
      if (n === 0) await form.locator(`[data-quote-currency="${id}"]`).selectOption("USD");
      await digitarPreco(form, id, r.preco);
      await expect(form.locator(`[data-quote-price="${id}"]`)).toHaveValue(
        `${r.preco.slice(0, -2)}.${r.preco.slice(-2)}`,
      );
      // Ficha técnica completa (nunca vendeu): material escolhido da lista.
      await fillQuoteSheet(form, id);
      await form.locator(`[data-sheet-field="${id}.factoryItemCode"]`).fill(r.codigo);
      await form.locator("[data-quote-lead]").fill("35");
      if (n === 0) await form.locator("[data-quote-port]").fill("Shenzhen");
      await form.locator("[data-quote-moq]").fill("1200");
      await form.locator("[data-quote-incoterm]").selectOption("FOB");
      await page.screenshot({ path: `${shots}/b-resposta-${id}.png`, fullPage: true });
    }
    await page.locator("[data-quote-answer-form] [data-quote-submit]").click();
    await page.waitForURL(/[?&]answered=1/);
    await page.screenshot({ path: `${shots}/b-respondida.png`, fullPage: true });

    // A Wellmix (Comprador) devolve com contraproposta no produto do pote.
    await login(page, "operador@wellmix.com");
    await page.goto(`/app/supplier-requests/${quoteId}?view=item&product=prod-jarra`);
    await expect(page.locator("[data-quotation-product]")).toBeVisible();
    const neg = page.locator("[data-negotiation-propose-form]");
    await neg.locator("[data-negotiation-price]").fill("2,05");
    await neg
      .locator("[data-negotiation-text]")
      .fill("Para 2.400 peças, conseguem US$ 2,05 por peça, mantendo o mínimo de 1.200?");
    await page.screenshot({ path: `${shots}/b-contra-wellmix.png`, fullPage: true });
    // Um fornecedor só no quadro: marca a linha dele e "Enviar aos marcados".
    await page.locator("[data-quotation-row]", { hasText: "Shenzhen Supplier A" })
      .locator("[data-quotation-select]").check();
    await neg.locator("[data-negotiation-propose-submit]").click();
    await page.waitForURL(/[?&]countered=1/);

    // A pendência volta para o fornecedor A.
    await login(page, FORNECEDOR_A);
    await page.goto("/app/tasks");
    await expect(page.locator(`a[href="/app/purchase-quotes/${quoteId}"]`).first()).toBeVisible();
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    await expect(
      page.locator('[data-quote-negotiation] [data-quote-counter="prod-jarra"]'),
    ).toContainText("US$ 2,05");
    await page.goto("/app/tasks");
    await salvar(page, "f2-m4-contra");
  }

  // ------------------------------------------------------- f2-m4-vencedora
  if (!depoisDe("f2-m4-vencedora")) {
    // O fornecedor A aceita: corrige o preço do pote para 2,05 e reenvia.
    await login(page, FORNECEDOR_A);
    await page.goto(`/app/purchase-quotes/${quoteId}?item=prod-jarra`);
    const form = page.locator("[data-quote-answer-form]");
    await expect(form).toBeVisible();
    await digitarPreco(form, "prod-jarra", "205");
    await expect(form.locator('[data-quote-price="prod-jarra"]')).toHaveValue("2.05");
    // O resto vem da resposta enviada (ficha, prazo, mínimo e porto).
    await expect(form.locator('[data-sheet-field="prod-jarra.factoryItemCode"]')).toHaveValue("SZ-JR15");
    await expect(form.locator("[data-quote-lead]")).toHaveValue("35");
    await form.locator("[data-quote-note]").fill("De acordo: US$ 2,05 por peça, mínimo de 1.200.").catch(() => {});
    await form.locator("[data-quote-submit]").click();
    await page.waitForURL(/[?&]answered=1/);

    // O Comprador escolhe a resposta do A como vencedora.
    await login(page, "operador@wellmix.com");
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    const board = page.locator("[data-quote-choose-form]");
    await expect(board).toBeVisible();
    await page.screenshot({ path: `${shots}/b-quadro.png`, fullPage: true });
    await board.locator('[data-quote-winner-option="fornecedor-a"]').check();
    await board.locator("[data-quote-choose]").click();
    await page.waitForURL(/[?&]chosen=1/);

    // A Diretoria de compras aprova: nasce a solicitação ao fornecedor.
    await login(page, "diretoria@wellmix.com");
    await page.goto(`/app/purchase-quotes/${quoteId}`);
    await page.locator("[data-quote-approve]").click();
    await page.waitForURL(/[?&]decided=approve/);
    await page.screenshot({ path: `${shots}/b-aprovada.png`, fullPage: true });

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
    await idioma(page, "pt");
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
    await idioma(page, "pt");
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
