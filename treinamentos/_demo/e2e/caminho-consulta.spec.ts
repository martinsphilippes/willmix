import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  chooseItem,
  login,
  openSettingsTab,
  setManualFx,
} from "../../../tests/e2e/helpers";
import { xlsxBytes } from "../../../tests/unit/xlsx-fixture";
import { pathToFileURL } from "node:url";
import { familiaELinha } from "./capa";

/** O pipeline é ESM (.mjs) e o teste roda como CommonJS: importa na hora. */
type Lib = {
  paisDosLogins(emails: string[], pais: string, idioma: string): Promise<void>;
  salvarPonto(nome: string): void;
  restaurarPonto(nome: string): Promise<void>;
  zerarDados(): Promise<void>;
  pararServidor(): void;
};
const LIB_PATH = path.resolve(__dirname, "../../_pipeline/lib.mjs");
let lib: Lib;
test.beforeAll(async () => {
  lib = (await import(pathToFileURL(LIB_PATH).href)) as Lib;
});

/*
 * Caminho A do treinamento do Fornecedor: book, consulta do book e
 * amostragem, tudo pela tela, como cada papel faria (portal de hoje, modo
 * memória). Salva os pontos de salvamento das cenas:
 *
 *   f2-m1-base       book do GP (Casa Bella Design, 2 itens, prazo de 30 dias) com o aceite
 *                    de Supplier A pendente + consulta nº 1 só com o pote
 *   f2-m2-aceite     Supplier A deu o aceite no book do GP (preços dos dois itens)
 *   f2-m3-base       consulta conjunta nº 1 (Supplier A, mesma família) com o pote (1.1),
 *                    o copo (1.2) e a tigela (1.3) a responder
 *   f2-m3-contra     pote respondido e devolvido com contraproposta; copo aprovado e
 *                    tigela recusada pelo fornecedor, pela tabela
 *   f2-m5-base       pote e copo aprovados com "Necessita amostragem" (vale para a consulta)
 *   f2-m5-reprovada  amostra do pote aprovada e a do copo reprovada (rodada 2)
 *
 *   cd /home/user/willmix && TREINO_PORTA=3201 TREINO_DADOS=.data-a \
 *     npx playwright test --config treinamentos/_demo/e2e/playwright.consulta.config.ts --trace off
 *
 * DESDE=<ponto> (desenvolvimento): restaura o ponto e segue dali em diante.
 */

const WELLMIX = "operador@wellmix.com";
const ADMIN = "admin@wellmix.com";
const FORNECEDOR = "supplier.a@china.com";
const DEMO = path.resolve(__dirname, "..");
const ARQUIVOS = path.join(DEMO, "arquivos");

/** A história (os vídeos citam estes valores). */
const H = {
  pote: {
    codigo: "SZ-JR15",
    precisa: "Caixa com a marca Wellmix e tampa na cor preta.",
    resposta: {
      preco: "2,25",
      moq: "1200",
      prazo: "35",
      entrega: "FOB",
      obs: "Tampa preta e caixa com a marca: USD 2,25 por peça.",
    },
    contra: {
      preco: "2,18",
      moq: "1200",
      prazo: "35",
      entrega: "FOB",
      comentario: "Fechamos em USD 2,18 por peça, com a tampa preta e a caixa com a marca?",
    },
    amostra: ["amostra-3d-frente.jpg", "amostra-3d-tampa.jpg", "amostra-3d-video.mp4"],
    amostraObs: "Amostra feita em impressora 3D, com a tampa preta.",
  },
  copo: {
    codigo: "SZ-CP35",
    precisa: "Copo liso, em caixa colorida com a marca Wellmix.",
    amostra: ["amostra-copo-frente.jpg"],
    motivo: "A borda veio lascada em duas peças. Mande fotos de outra peça.",
  },
  tigela: { codigo: "SZ-BW50", precisa: "Tigela com tampa de bambu." },
  recusado: { codigo: "SZ-VS80" },
  /** O book do GP (docs/GP_BOOK.md): o GP sobe o book sem preço; os Suppliers dão o aceite. */
  gp: {
    nome: "Casa Bella Design",
    login: "gp@casabella.com",
    contato: "Marina Costa",
    arte: "arte-wellmix-pote-1500ml.png",
  },
};

// ------------------------------------------------------------ planilhas --

const CABECALHO = [
  "PHOTO", "DATE", "LOCAL", "SUPPLIER NAME", "SKU/FACTORY ITEM CODE", "DESCRIPTION",
  "FOB/EXW", "CONI US $/RMB", "PRICE", "QTY/BOX", "QTY/INNER", "N.W./PC",
  "G.W./PC", "CBM", "SIZE(CM) LENGTH", "SIZE(CM) WIDTH", "SIZE(CM) HEIGHT",
  "CAPACITY(ML)", "PACKAGE", "MATERIAL", "MOQ", "PURCHASE QTY IN PCS",
  // Obrigatória para fechar o book desde 10/12/2026 (vidro e plástico: N/A).
  "FUNCTION/BATTERY/110/220",
];

/** Data de hoje como as planilhas de book trazem (AAAA.MM.DD). */
const hoje = () => {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return d.replaceAll("-", ".");
};

/** Uma linha por item: [foto (arquivo de _demo/arquivos), ...colunas a partir de DATE]. */
/** Completa as colunas da linha e põe "N/A" na FUNCTION/BATTERY/110/220 (a última). */
function comEnergia(celulas: string[]) {
  const linha = [...celulas];
  while (linha.length < CABECALHO.length - 1) linha.push("");
  return [...linha.slice(0, CABECALHO.length - 1), "N/A"];
}

function planilha(nome: string, linhas: string[][]) {
  return {
    name: nome,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(
      xlsxBytes([{ name: "BOOKING", cells: [CABECALHO, ...linhas.map(([, ...l]) => comEnergia(["", hoje(), ...l]))] }], {
        // A foto de cada item ancorada na célula PHOTO da linha (como o Excel grava a foto colada).
        images: linhas.map(([foto], i) => ({
          sheet: 0, col: 0, row: i + 1, bytes: new Uint8Array(fs.readFileSync(arquivo(foto))), ext: "jpeg" as const,
        })),
      }),
    ),
  };
}

const bookA = () =>
  planilha("book-shenzhen-supplier-a.xlsx", [
    ["book-sz-jr15-pote.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-JR15", "Glass jar 1.5L with lid", "FOB", "USD",
      "2.10", "12", "6", "0.62", "0.70", "0.069", "12", "12", "25", "1500", "color box", "glass", "1200", "2400"],
    ["book-sz-cp35-copo.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-CP35", "Glass cup 350ml", "FOB", "USD",
      "1.25", "48", "12", "0.30", "0.35", "0.12", "8", "8", "12", "350", "color box", "glass", "1000", "3000"],
    ["book-sz-bw50-tigela.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-BW50", "Glass bowl 500ml", "FOB", "USD",
      "0.95", "36", "6", "0.28", "0.33", "0.085", "14", "14", "7", "500", "brown box", "glass", "1500", "3600"],
    // O item que a Wellmix recusa no book (a cena de "Meus books" mostra "Recusado").
    ["book-sz-vs80-vaso.jpg", "Shenzhen", "Shenzhen Supplier A", H.recusado.codigo, "Glass vase 800ml", "FOB", "USD",
      "1.60", "12", "4", "0.85", "0.95", "0.08", "12", "12", "26", "800", "brown box", "glass", "1000", "1200"],
  ]);

/** Book do GP: foto, especificação e quantidade, sem preço, Supplier nem loja. */
const bookGp = () =>
  planilha("book-casa-bella-gp.xlsx", [
    ["book-sz-jr20-pote-bambu.jpg", "", "", "CB-JR20", "Glass jar 2L with bamboo lid", "", "",
      "", "12", "4", "0.85", "0.98", "0.075", "13", "13", "28", "2000", "color box", "glass", "800", "2400"],
    ["book-gz-mg35-caneca.jpg", "", "", "CB-MG35", "Glass mug 350ml with handle", "", "",
      "", "24", "6", "0.30", "0.36", "0.06", "10", "8", "11", "350", "color box", "glass", "1000", "3000"],
  ]);

// ---------------------------------------------------------- utilitários --

/** Espera a rede assentar e salva o ponto (o servidor grava a cada escrita). */
async function salvar(page: Page, nome: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
  lib.salvarPonto(nome);
  console.log(`  ponto salvo: ${nome}`);
}

/** Falha com o texto da tela quando a ação volta com ?error=. */
async function semErro(page: Page, oque: string) {
  const url = new URL(page.url());
  if (url.searchParams.has("error")) {
    const tela = (await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400);
    throw new Error(`${oque}: o portal recusou (${url.searchParams.get("error")})\n${tela}`);
  }
}

/** Faz a ação e espera o endereço do aviso (ou o erro). */
async function concluir(page: Page, ok: RegExp, oque: string, acao: () => Promise<unknown>) {
  await Promise.all([
    page.waitForURL((u) => ok.test(u.href) || u.searchParams.has("error"), { timeout: 60_000 }),
    acao(),
  ]);
  await semErro(page, oque);
}

const arquivo = (nome: string) => {
  const p = path.join(ARQUIVOS, nome);
  if (!fs.existsSync(p))
    throw new Error(`arquivo de demonstração inexistente: ${p} (gere com _demo/arquivos/gerar_arquivos.py e gerar_fotos_book.py)`);
  return p;
};

/** Endereços das consultas, guardados ao longo do caminho (nº → /app/supplier-requests/<id>). */
/** Endereço de cada produto da consulta conjunta nº 1 (pote, copo, tigela). */
const CONSULTAS: Record<string, string> = {};
const ENDERECOS = path.join(DEMO, "caminho-consulta.enderecos.json");

function gravarEnderecos() {
  fs.writeFileSync(ENDERECOS, `${JSON.stringify({ em: new Date().toISOString(), consultas: CONSULTAS }, null, 2)}\n`);
}

function lerEnderecos() {
  const j = JSON.parse(fs.readFileSync(ENDERECOS, "utf8"));
  Object.assign(CONSULTAS, j.consultas);
}

// ----------------------------------------------------------------- passos --

/** Câmbio manual e prazo da negociação de 2 dias (a tela não nasce "Atrasada"). */
async function configurar(page: Page) {
  await login(page, ADMIN);
  await setManualFx(page);
  await openSettingsTab(page, "book");
  const sla = page.locator('input[name="supplierRequestSlaMinutes"]');
  await sla.fill("2880");
  // Prazo do aceite do book do GP: 30 dias (o de fábrica, 1 dia, fecharia o book antes da gravação).
  await page.locator("[data-setting-booking-invite-sla]").fill("30");
  await sla.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

/** O fornecedor A passa a usar o portal em português (gravado na conta dele). */
async function fornecedorEmPortugues(page: Page) {
  // Idioma pelo país (19/12/2026): nos cursos em português, a empresa dele é do Brasil.
  await lib.paisDosLogins([FORNECEDOR], "BR", "pt");
  await login(page, FORNECEDOR);
}

/** Importa a planilha, preenche os dados do book, o NCM e a família e fecha o book. */
async function importarEFechar(page: Page, file: ReturnType<typeof planilha>, loja: string, fornecedor: string) {
  await page.goto("/app/booking/import");
  await page.locator("[data-booking-import-form] input[type=file]").setInputFiles(file);
  await page.locator("[data-book-incoterm]").selectOption("FOB");
  await page.locator("[data-book-store-number]").fill(loja);
  await page.locator("[data-book-item-type]").fill("Utilidades de vidro");
  // O Supplier do book (o "Fornecedor" da capa e da Seleção de itens).
  await page.locator("[data-book-supplier-name]").fill(fornecedor);
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  const lote = page.url().split("?")[0];
  const ncm = page.locator("input[data-booking-item-ncm]");
  for (let i = 0; i < (await ncm.count()); i++) {
    const campo = ncm.nth(i);
    if (await campo.inputValue()) continue;
    await campo.fill("7013.37.00");
    await campo.press("Enter");
    await expect(page.locator('[data-booking-row-note="saved"]').nth(i)).toBeVisible();
  }
  await familiaELinha(page);
  await concluir(page, /[?&]closed=1/, "fechar o book", () => page.click("[data-booking-lot-close-submit]"));
  return lote;
}

/** Trava o book (lista de Books) para quem está logado trabalhar na Seleção. */
async function travarBook(page: Page, arquivoNome: string) {
  await page.goto("/app/booking");
  const linha = page.locator("[data-booking-lot-row]", { hasText: arquivoNome });
  const travar = linha.locator("[data-booking-lock-row]");
  if (!(await travar.count())) return false;
  await concluir(page, /locked=1/, `travar o book ${arquivoNome}`, () => travar.click());
  return true;
}

/** Recusa um item no book (travado para quem recusa): ele não vai para a Seleção. */
async function recusarItem(page: Page, lote: string, codigo: string) {
  await page.goto(lote);
  const linha = page.locator("tr[data-booking-item]", { hasText: codigo });
  await linha.locator("[data-bulk-check]").check();
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-bulk-refuse="1"]').click();
  await expect(page.locator('tr[data-booking-item-worked="refused"]', { hasText: codigo })).toHaveCount(1);
}

/**
 * Seleção de itens: "Abrir consulta" do item (aba Seleção com ele sozinho),
 * "Escolher", o que a Wellmix precisa e "Gravar escolha": no book subido
 * pela Wellmix, a consulta ao fornecedor abre na hora.
 */
async function abrirConsulta(page: Page, codigo: string, precisa: string) {
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(codigo)}`);
  const item = page.locator("[data-selection-item]", { hasText: codigo });
  await expect(item).toHaveCount(1);
  await item.locator("[data-selection-invite]").click();
  await page.waitForURL(/tab=selection&ids=/);
  await chooseItem(page, codigo);
  await page.fill("[data-selection-needs]", precisa);
  await concluir(page, /\/app\/supplier-requests\/[^/?]+\?.*created=1/, `abrir a consulta do ${codigo}`, () =>
    page.click("[data-selection-submit]"),
  );
  return page.url().split("?")[0];
}

/** Número da consulta na tela dela. */
async function numeroDaConsulta(page: Page, url: string) {
  await page.goto(url);
  const titulo = await page.locator("main h1").first().innerText();
  const m = titulo.match(/(\d+)/);
  if (!m) throw new Error(`sem número no título da consulta: ${titulo}`);
  return Number(m[1]);
}

/** Novo parceiro do tipo GP com login (Equipe Acessos e Parceiros → Parceiros → Novo parceiro). */
async function criarGp(page: Page) {
  const gp = H.gp;
  await page.goto("/app/parties/new");
  await page.locator("[data-party-type]").selectOption("gp");
  await page.fill('input[name="name"]', gp.nome);
  await page.fill('input[name="email"]', gp.login);
  await page.fill('input[name="country"]', "Brasil");
  await page.getByRole("button", { name: "Salvar" }).first().click();
  await page.waitForURL((u) => /^\/app\/parties\/[^/]+$/.test(u.pathname) && !u.pathname.endsWith("/new"));
  const partyUrl = new URL(page.url()).pathname;
  await page.locator("[data-party-login-jump]").click();
  const access = page.locator("[data-party-access]");
  await access.locator('input[name="name"]').fill(gp.contato);
  await access.locator('input[name="login"]').fill(gp.login);
  const locale = access.locator('select[name="locale"]');
  if (await locale.count()) await locale.selectOption("pt").catch(() => {});
  await access.locator('input[name="password"]').fill("wellmix123");
  await access.locator("[data-party-access-create]").click();
  await page.waitForURL(/saved=user/);
  return partyUrl;
}

/**
 * O GP sobe o book (sem preço), põe a arte de um item, indica o Supplier A
 * (ele não é Supplier/Trading da família no cadastro de demonstração) e envia:
 * o Supplier A é convidado a dar o aceite (docs/GP_BOOK.md).
 */
async function gpLancaBook(page: Page) {
  await login(page, H.gp.login);
  await page.goto("/app/booking/import");
  await page.locator("[data-partner-booking-launch-form] input[type=file]").setInputFiles(bookGp());
  await page.locator("select[data-gp-family]").selectOption("20000000");
  await page.locator("[data-partner-booking-launch-submit]").click();
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  const lote = page.url().split("?")[0];
  // A arte do pote (a 1ª linha).
  const arte = page.locator("[data-gp-art] form").first();
  await arte.locator('input[type=file][name="art"]').setInputFiles(arquivo(H.gp.arte));
  await concluir(page, /#arte$/, "arte do item do GP", () => arte.locator("button[type=submit]").click());
  await expect(page.locator("[data-gp-art-file]").first()).toBeVisible();
  const ind = page.locator("[data-gp-indication] form");
  await ind.locator('input[name="supplierName"]').fill("Shenzhen Supplier A");
  await ind.locator('input[name="supplierEmail"]').fill(FORNECEDOR);
  await concluir(page, /indication=saved/, "indicação do GP", () => ind.locator("[data-gp-indication-save]").click());
  page.once("dialog", (d) => d.accept());
  await concluir(page, /sent=1/, "enviar o book do GP", () => page.locator('[data-partner-booking-send="top"]').click());
  return lote;
}

// ----------------------------------------------------------------- caminho --

const ORDEM = ["zero", "f2-m1-base", "f2-m2-aceite", "f2-m3-base", "f2-m3-contra", "f2-m5-base", "f2-m5-reprovada"];
const DESDE = process.env.DESDE ?? "zero";
const roda = (etapa: string) => ORDEM.indexOf(etapa) > ORDEM.indexOf(DESDE);

test("caminho A: book, consulta e amostragem do fornecedor", async ({ page }) => {
  if (DESDE === "zero") await lib.zerarDados();
  else {
    await lib.restaurarPonto(DESDE);
    lerEnderecos();
  }

  // 1. f2-m1-base: book do A fechado, consulta nº 1 do pote e o book do GP esperando o aceite do A.
  if (roda("f2-m1-base")) {
    await configurar(page);
    const gp = await criarGp(page);
    CONSULTAS.gpParty = gp;
    await fornecedorEmPortugues(page);
    await login(page, WELLMIX);
    const loteA = await importarEFechar(page, bookA(), "A 154678", "Shenzhen Supplier A");
    await travarBook(page, "book-shenzhen-supplier-a");
    await recusarItem(page, loteA, H.recusado.codigo);
    const pote = await abrirConsulta(page, H.pote.codigo, H.pote.precisa);
    expect(await numeroDaConsulta(page, pote)).toBe(1);
    CONSULTAS.pote = new URL(pote).pathname;
    // O book do GP: o Supplier A recebe o convite para dar o aceite.
    const loteGp = await gpLancaBook(page);
    const idGp = loteGp.split("/").pop()!;
    CONSULTAS.gp = `/app/booking/gp/${idGp}`;
    await login(page, FORNECEDOR);
    await page.goto("/app/booking");
    await expect(page.locator("[data-gp-offers]")).toBeVisible();
    await page.goto(CONSULTAS.gp);
    await expect(page.locator("[data-gp-offer-form]")).toBeVisible();
    await page.goto("/app");
    gravarEnderecos();
    await salvar(page, "f2-m1-base");
  }

  // 1b. f2-m2-aceite: o Supplier A dá o aceite no book do GP (o que o M2 mostra).
  if (roda("f2-m2-aceite")) {
    await login(page, FORNECEDOR);
    await page.goto(CONSULTAS.gp);
    const form = page.locator("[data-gp-offer-form]");
    await form.locator('select[name="incoterm"]').selectOption("FOB");
    await form.locator('select[name="currency"]').selectOption("USD");
    const precos = form.locator("[data-gp-price]");
    const valores = ["2.40", "1.35"];
    for (let i = 0; i < (await precos.count()); i++) await precos.nth(i).fill(valores[i] ?? "1.00");
    await form.locator("[data-gp-declare]").check();
    await concluir(page, /[?&]saved=/, "aceite do book do GP", () => form.locator("[data-gp-accept]").click());
    await expect(page.locator('[data-gp-offer-status="accepted"]')).toBeVisible();
    await salvar(page, "f2-m2-aceite");
  }

  // 2. f2-m3-base: o copo e a tigela do mesmo Supplier e da mesma família entram
  // na consulta conjunta nº 1 (docs/SUPPLIER_REQUESTS.md, "Consulta conjunta").
  if (roda("f2-m3-base")) {
    await login(page, WELLMIX);
    for (const [chave, item] of [["copo", H.copo], ["tigela", H.tigela]] as const) {
      const url = await abrirConsulta(page, item.codigo, item.precisa);
      expect(await numeroDaConsulta(page, url)).toBe(1);
      CONSULTAS[chave] = new URL(url).pathname;
    }
    expect(["copo", "pote", "tigela"].every((k) => CONSULTAS[k])).toBe(true);
    gravarEnderecos();
    await salvar(page, "f2-m3-base");
  }

  // 3. f2-m3-contra: o fornecedor responde a nº 1, aprova a nº 2 e recusa a
  // nº 3; a Wellmix devolve a nº 1 com contraproposta.
  if (roda("f2-m3-contra")) {
    await login(page, FORNECEDOR);
    await page.goto(`${CONSULTAS.pote}?view=item`);
    const form = page.locator("[data-supplier-answer-form]");
    const r = H.pote.resposta;
    await form.locator("[data-supplier-answer-cando]").selectOption("yes");
    await form.locator('select[name="currency"]').selectOption("USD");
    await form.locator("[data-supplier-answer-price]").fill(r.preco);
    await form.locator('input[name="moq"]').fill(r.moq);
    await form.locator('input[name="leadTimeDays"]').fill(r.prazo);
    await form.locator("[data-supplier-answer-incoterm]").selectOption(r.entrega);
    await form.locator('textarea[name="note"]').fill(r.obs);
    await concluir(page, /[?&]answered=1/, "responder a nº 1", () => form.locator("[data-supplier-answer-submit]").click());

    // O copo e a tigela pela tabela da consulta nº 1 (uma linha por produto).
    const idDe = (k: string) => CONSULTAS[k].split("/").pop()!;
    await page.goto(CONSULTAS.copo);
    await page.locator(`[data-supplier-table-confirm="${idDe("copo")}"]`).click();
    await concluir(page, /[?&]offer=confirmed/, "aprovar a oferta da nº 2", () =>
      page.locator("dialog[open] [data-supplier-table-confirm-submit]").click(),
    );
    await page.goto(CONSULTAS.tigela);
    await page.locator(`[data-supplier-table-refuse="${idDe("tigela")}"]`).click();
    await concluir(page, /[?&]offer=refused/, "recusar a oferta da nº 3", () =>
      page.locator("dialog[open] [data-supplier-table-refuse-submit]").click(),
    );

    await login(page, WELLMIX);
    await page.goto(`${CONSULTAS.pote}?view=item`);
    const c = H.pote.contra;
    const propor = page.locator("[data-negotiation-propose-form]");
    await propor.locator("[data-negotiation-price]").fill(c.preco);
    await propor.locator("[data-negotiation-moq]").fill(c.moq);
    await propor.locator("[data-negotiation-lead-time]").fill(c.prazo);
    await propor.locator("[data-negotiation-incoterm]").selectOption(c.entrega);
    await propor.locator("[data-negotiation-text]").fill(c.comentario);
    await concluir(page, /[?&](countered=1|negotiation=proposal)/, "contraproposta da nº 1", () =>
      page.click("[data-negotiation-propose-submit]"),
    );
    await salvar(page, "f2-m3-contra");
  }

  // 4. f2-m5-base: o fornecedor aceita; a Wellmix marca "Necessita amostragem"
  // antes de decidir (dono, 10/12/2026: a aprovação do item fecha a
  // amostragem, que corre só durante a consulta). Os itens ficam respondidos.
  if (roda("f2-m5-base")) {
    await login(page, FORNECEDOR);
    await page.goto(`${CONSULTAS.pote}?view=item`);
    await concluir(page, /[?&]negotiation=accept/, "aceitar a contraproposta da nº 1", () =>
      page.click("[data-negotiation-respond=accept]"),
    );
    await login(page, WELLMIX);
    for (const n of ["pote", "copo"]) {
      await page.goto(`${CONSULTAS[n]}?view=item`);
      // "Necessita amostragem" vale para a consulta inteira: marcado no pote, o copo já vem marcado.
      if (await page.locator("[data-sampling-need-toggle=yes]").first().isVisible())
        await concluir(page, /[?&]samplingNeed=yes/, `marcar a amostragem da nº ${n}`, () =>
          page.locator("[data-sampling-need-toggle=yes]").first().click(),
        );
      await expect(page.locator("[data-sampling=pending]")).toBeVisible();
    }
    await salvar(page, "f2-m5-base");
  }

  // 5. f2-m5-reprovada: o fornecedor carrega as duas amostras; a Wellmix
  // aprova a do pote e reprova a do copo.
  if (roda("f2-m5-reprovada")) {
    await login(page, FORNECEDOR);
    for (const [n, arquivos, obs] of [
      ["pote", H.pote.amostra, H.pote.amostraObs],
      ["copo", H.copo.amostra, null],
    ] as const) {
      const item = `${CONSULTAS[n]}?view=item`;
      for (const nome of arquivos) {
        await page.goto(item);
        const daRodada = page.locator("#amostragem [data-sampling-file]:not(details [data-sampling-file])");
        const antes = await daRodada.count();
        await concluir(page, /[?&]sampling=file/, `amostra ${nome} da nº ${n}`, () =>
          page.locator("[data-sampling-upload] input[type=file]").setInputFiles(arquivo(nome)),
        );
        await expect(daRodada).toHaveCount(antes + 1);
      }
      await page.goto(item);
      if (obs) await page.locator('[data-sampling-submit-form] textarea[name="note"]').fill(obs);
      await concluir(page, /[?&]sampling=submitted/, `enviar a amostra da nº ${n}`, () => page.click("[data-sampling-submit]"));
    }
    await login(page, WELLMIX);
    for (const [n, aprova, motivo] of [
      ["pote", true, null],
      ["copo", false, H.copo.motivo],
    ] as const) {
      await page.goto(`${CONSULTAS[n]}?view=item`);
      const form = page.locator("[data-sampling-review-form]").first();
      if (motivo) await form.locator('textarea[name="note"]').fill(motivo);
      await concluir(page, aprova ? /[?&]sampling=approved/ : /[?&]sampling=rejected/, `validar a amostra da nº ${n}`, () =>
        form.locator(`[data-sampling-review=${aprova ? "approve" : "reject"}]`).click(),
      );
    }
    await salvar(page, "f2-m5-reprovada");
  }

  lib.pararServidor();
});
