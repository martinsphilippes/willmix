import { comListas, preencherLinha } from "./capa";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { openSettingsTab, setManualFx } from "../../../tests/e2e/helpers";
import { xlsxBytes, zip } from "../../../tests/unit/xlsx-fixture";
import { pathToFileURL } from "node:url";

/** O pipeline é ESM (.mjs) e o teste roda como CommonJS: importa na hora. */
type Lib = {
  paisDosLogins(emails: string[], pais: string, idioma: string): Promise<void>;
  salvarPonto(nome: string): void;
  restaurarPonto(nome: string): Promise<void>;
  zerarDados(): Promise<void>;
  subirServidor(): Promise<void>;
  pararServidor(): void;
  DADOS: string;
};
const LIB_PATH = path.resolve(__dirname, "../../_pipeline/lib.mjs");
let lib: Lib;
test.beforeAll(async () => {
  lib = (await import(pathToFileURL(LIB_PATH).href)) as Lib;
});

/*
 * Caminho de dados do treinamento da equipe Wellmix (fase 1 do go-live: do
 * book à criação do pedido), tudo pela tela, como cada papel faria (portal de
 * hoje, modo memória). Salva os pontos das cenas (prefixo eq-):
 *
 *   eq-base        fase 1 do go-live ligada; câmbio manual; planilhas do dia em _demo/arquivos
 *   ... (os outros pontos estão na lista ORDEM, abaixo)
 *
 *   cd /home/user/willmix && TREINO_PORTA=3401 TREINO_DADOS=.data-equipe \
 *     npx playwright test --config treinamentos/_demo/e2e/playwright.equipe.config.ts --trace off
 *
 * DESDE=<ponto>: restaura o ponto e segue dali em diante. ATE=<ponto>: para depois dele.
 */

export const WELLMIX = "operador@wellmix.com";
const ADMIN = "admin@wellmix.com";
const FORNECEDOR_A = "supplier.a@china.com";
const DEMO = path.resolve(__dirname, "..");
const ARQUIVOS = path.join(DEMO, "arquivos");

// ------------------------------------------------------------ planilhas --

const CABECALHO = [
  "PHOTO", "DATE", "LOCAL", "SUPPLIER NAME", "SUPPLIER STORE NO", "SKU/FACTORY ITEM CODE", "DESCRIPTION",
  "FOB/EXW", "CONI US $/RMB", "PRICE", "QTY/BOX", "QTY/INNER", "N.W./PC",
  "G.W./PC", "CBM", "SIZE(CM) LENGTH", "SIZE(CM) WIDTH", "SIZE(CM) HEIGHT",
  "CAPACITY(ML)", "PACKAGE", "MATERIAL", "FUNCTION/BATTERY/110/220", "MOQ", "PURCHASE QTY IN PCS",
];

/** Data de hoje como as planilhas de book trazem (AAAA.MM.DD). */
const hoje = () => {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return d.replaceAll("-", ".");
};

const arquivo = (nome: string) => {
  const p = path.join(ARQUIVOS, nome);
  if (!fs.existsSync(p)) throw new Error(`arquivo de demonstração inexistente: ${p}`);
  return p;
};

/**
 * Uma linha por item: [foto ou "", ...colunas a partir de LOCAL]. A coluna
 * FUNCTION/BATTERY/110/220 (obrigatória desde 10/12/2026) entra antes do MOQ:
 * "N/A" (vidro e plástico, sem energia) ou em branco no book do Módulo 4, que
 * mostra o N/A do preenchimento em massa.
 */
function planilha(linhas: string[][], energia = "N/A") {
  const celulas = (l: string[]) => ["", hoje(), ...l.slice(0, -2), energia, ...l.slice(-2)];
  return Buffer.from(
    xlsxBytes([{ name: "BOOKING", cells: [CABECALHO, ...linhas.map(([, ...l]) => celulas(l))] }], {
      images: linhas.flatMap(([foto], i) =>
        foto ? [{ sheet: 0, col: 0, row: i + 1, bytes: new Uint8Array(fs.readFileSync(arquivo(foto))), ext: "jpeg" as const }] : [],
      ),
    }),
  );
}

/*
 * Book da Wellmix do Supplier A (Módulos 3 a 5): seis itens de vidro da
 * fábrica Foshan Glass Factory, loja A 154678. De propósito: o MOQ em branco
 * (preenchimento em massa), o peso bruto em branco em dois itens (fórmula
 * =*1,07), um item sem foto (o "+" da galeria) e uma linha de outra loja (a
 * divergência Fábrica × Fabricante, "Remover a linha").
 */
export const BOOK_A = "book-foshan-a154678.xlsx";
const F = "Foshan Glass Factory";
const L = "A 154678";
const linhasA = [
  ["book-sz-jr15-pote.jpg", "Foshan", F, L, "FG-JR15", "Glass jar 1.5L with lid", "FOB", "USD", "2.10", "12", "6", "0.62", "0.70", "0.069", "12", "12", "25", "1500", "color box", "glass", "", "2400"],
  ["book-gz-j150-pote-bambu.jpg", "Foshan", F, L, "FG-JR15B", "Glass jar 1.5L with bamboo lid", "FOB", "USD", "2.30", "12", "6", "0.65", "", "0.072", "12", "12", "26", "1500", "color box", "glass", "", "2400"],
  ["book-sz-cp35-copo.jpg", "Foshan", F, L, "FG-CP35", "Glass cup 350ml", "FOB", "USD", "1.25", "48", "12", "0.30", "0.35", "0.12", "8", "8", "12", "350", "color box", "glass", "", "3000"],
  ["book-gz-c300-copo-com-alca.jpg", "Foshan", F, L, "FG-CP30H", "Glass cup 300ml with handle", "FOB", "USD", "1.38", "48", "12", "0.31", "", "0.125", "9", "8", "11", "300", "color box", "glass", "", "2880"],
  ["", "Foshan", F, L, "FG-BW50", "Glass bowl 500ml", "FOB", "USD", "0.95", "36", "6", "0.28", "0.33", "0.085", "14", "14", "7", "500", "brown box", "glass", "", "3600"],
  ["book-sz-vs80-vaso.jpg", "Foshan", F, "B 208114", "FG-VS80", "Glass vase 800ml", "FOB", "USD", "1.60", "12", "4", "0.85", "0.95", "0.08", "12", "12", "26", "800", "brown box", "glass", "", "1200"],
];

/** Book do Supplier B, com o pote parecido (a Seleção compara os dois). */
export const BOOK_B = "book-guangzhou-b208114.xlsx";
const linhasB = [
  ["book-gz-j150-pote-bambu.jpg", "Guangzhou", "Guangzhou Supplier B", "B 208114", "GZ-J150", "Glass jar 1.5L with bamboo lid", "FOB", "USD", "2.35", "12", "6", "0.65", "0.74", "0.072", "12", "12", "26", "1500", "color box", "glass", "1000", "2400"],
  ["book-sz-jr15-pote.jpg", "Guangzhou", "Guangzhou Supplier B", "B 208114", "GZ-JR15", "Glass jar 1.5L with lid", "FOB", "USD", "2.18", "12", "6", "0.63", "0.71", "0.070", "12", "12", "25", "1500", "color box", "glass", "1000", "2400"],
  ["book-gz-c300-copo-com-alca.jpg", "Guangzhou", "Guangzhou Supplier B", "B 208114", "GZ-C300", "Glass cup 300ml with handle", "FOB", "USD", "1.40", "48", "12", "0.32", "0.37", "0.13", "9", "8", "11", "300", "color box", "glass", "1000", "2880"],
];

/** Planilhas e o .zip da carga de vários books (Módulo 6), com os nomes no molde CIDADE_DIAMES_LOJA_TIPO. */
function diames() {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return d.slice(8, 10) + d.slice(5, 7);
}
export const ZIP_CARGA = "carga-books-yiwu.zip";
function gerarArquivos() {
  fs.writeFileSync(path.join(ARQUIVOS, BOOK_A), planilha(linhasA, ""));
  fs.writeFileSync(path.join(ARQUIVOS, BOOK_B), planilha(linhasB));
  const dm = diames();
  const yiwu = (loja: string, cod: string, desc: string, preco: string, foto: string) =>
    [foto, "Yiwu", `Yiwu ${loja} Trading`, loja, cod, desc, "FOB", "RMB", preco, "24", "6", "0.40", "0.45", "0.06", "10", "10", "20", "", "color box", "plastic", "500", "2400"];
  const arquivos: Array<[string, Uint8Array]> = [
    [`YIWU_${dm}_C3-7683_POTES_part1.xlsx`, planilha([yiwu("C3-7683", "YW-PT10", "Plastic food box 1L", "6.50", "book-sz-jr15-pote.jpg"), yiwu("C3-7683", "YW-PT20", "Plastic food box 2L", "8.90", "book-gz-j150-pote-bambu.jpg")])],
    [`YIWU_${dm}_C3-7683_POTES_part2.xlsx`, planilha([yiwu("C3-7683", "YW-PT30", "Plastic food box 3L", "11.20", "book-sz-bw50-tigela.jpg")])],
    [`YIWU_${dm}_D1-2210_COPOS.xlsx`, planilha([yiwu("D1-2210", "YW-CP40", "Plastic cup 400ml", "2.10", "book-sz-cp35-copo.jpg"), yiwu("D1-2210", "YW-CP50", "Plastic cup 500ml with lid", "2.80", "book-gz-c300-copo-com-alca.jpg")])],
    ["LEIA-ME.txt", new TextEncoder().encode("Fotos e planilhas do fornecedor.")],
  ];
  fs.writeFileSync(path.join(ARQUIVOS, ZIP_CARGA), Buffer.from(zip(arquivos)));
}

// ---------------------------------------------------------- utilitários --

async function entrar(page: Page, email: string) {
  await page.context().clearCookies({ name: /^(?!wm_locale$).*/ });
  await page.goto("/login?intro=off");
  await page.getByLabel(/e-mail|email|邮箱/i).fill(email);
  await page.getByLabel(/senha|password|密码/i).fill("wellmix123");
  await page.getByRole("button", { name: /entrar|sign in|登录/i }).click();
  await page.waitForURL(/\/app/);
}

/** Espera a rede assentar e salva o ponto (o servidor grava a cada escrita). */
async function salvar(page: Page, nome: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1200);
  lib.salvarPonto(nome);
  console.log(`  ponto salvo: ${nome}`);
}

/** A ação tem de voltar com `ok` no endereço; com ?error=, para com o texto da tela. */
async function concluir(page: Page, ok: RegExp, oque: string, acao: () => Promise<unknown>) {
  await Promise.all([
    page.waitForURL((u) => ok.test(u.href) || u.searchParams.has("error"), { timeout: 60_000 }),
    acao(),
  ]);
  if (!ok.test(page.url())) {
    const texto = (await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 500);
    throw new Error(`${oque}: o portal recusou em ${page.url()}\n  ${texto}`);
  }
  await page.waitForLoadState("networkidle").catch(() => {});
}

// --------------------------------------------------------------- etapas --

/** Configurações da demonstração: câmbio manual, prazo da consulta e a fase 1 do go-live. */
async function configurar(page: Page) {
  await entrar(page, ADMIN);
  await setManualFx(page);
  await openSettingsTab(page, "book");
  const sla = page.locator('input[name="supplierRequestSlaMinutes"]');
  await sla.fill("2880");
  await sla.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  // Fase 1 do go-live (docs/GO_LIVE.md) e o Overview do Backlog.
  await page.goto("/app/settings/phase");
  await page.locator("[data-phase-active]").check();
  for (const area of ["books", "inquiry", "productRegistration", "ncm", "backlogOverview"])
    await page.locator(`[data-phase-area="${area}"]`).check();
  await page.locator("[data-phase-save]").click();
  await expect(page.locator('[data-phase-state="on"]')).toBeVisible();
  // O fornecedor A usa o portal em português (as respostas dele aparecem nos vídeos): pela regra
  // do idioma pelo país (19/12/2026), a empresa dele é do Brasil nos cursos em português.
  await lib.paisDosLogins([FORNECEDOR_A], "BR", "pt");
  await entrar(page, FORNECEDOR_A);
}

/** Importa uma planilha pelo "Importar book" (FOB), com loja, tipo e Supplier. Devolve o endereço do book. */
async function importar(page: Page, nome: string, loja: string, tipo: string, supplier: string) {
  await page.goto("/app/booking/import");
  await page.locator("[data-booking-import-form] input[type=file]").setInputFiles(arquivo(nome));
  await page.locator("[data-book-incoterm]").selectOption("FOB");
  await page.locator("[data-book-store-number]").fill(loja);
  await page.locator("[data-book-item-type]").fill(tipo);
  await page.locator("[data-book-supplier-name]").fill(supplier);
  await concluir(page, /\/app\/booking\/lots\/[^/?]+\?created=1/, `importar ${nome}`, () =>
    page.click("[data-booking-import-submit]"),
  );
  return new URL(page.url()).pathname;
}

/** NCM dos itens sem NCM (célula da tabela, grava ao sair). */
async function preencherNcm(page: Page, ncm = "7013.37.00") {
  const campos = page.locator("input[data-booking-item-ncm]");
  for (let i = 0; i < (await campos.count()); i++) {
    const campo = campos.nth(i);
    if (await campo.inputValue()) continue;
    await campo.fill(ncm);
    await campo.press("Enter");
    await expect(page.locator('[data-booking-row-note="saved"]').nth(i)).toBeVisible();
  }
}

/** Família na capa e "Fechar e analisar". */
async function fecharBook(page: Page, familia = "20000000") {
  await page.locator("select[data-book-family]").selectOption(familia);
  await preencherLinha(page);
  await page.locator("[data-book-family-save]").click();
  await page.waitForURL(/[?&]family=1/);
  await concluir(page, /[?&]closed=1/, "fechar o book", () => page.click("[data-booking-lot-close-submit]"));
}

const ENDERECOS = path.join(DEMO, "caminho-equipe.enderecos.json");
const lerEnderecos = (): Record<string, string> => (fs.existsSync(ENDERECOS) ? JSON.parse(fs.readFileSync(ENDERECOS, "utf8")) : {});
const anotar = (dados: Record<string, string>) =>
  fs.writeFileSync(ENDERECOS, JSON.stringify({ ...lerEnderecos(), ...dados }, null, 2));

/** Linha do item na tabela do book, pelo código da fábrica. */
const linhaItem = (page: Page, codigo: string) => page.locator(`tr:has(input[value="${codigo}"])`).first();

/** Preenchimento em massa: valor acima da coluna, com as linhas marcadas (ou todas) e "Carregar". */
async function emMassa(page: Page, campo: string, valor: string, codigos: string[] = []) {
  for (const c of codigos) await linhaItem(page, c).locator("[data-bulk-check]").check();
  await page.locator(`[data-bulk-field="${campo}"]`).fill(valor);
  await page.locator("[data-bulk-load]").click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  for (const c of codigos) await linhaItem(page, c).locator("[data-bulk-check]").uncheck().catch(() => {});
}

/** Book A trabalhado como o Módulo 4 ensina (sem a família e sem fechar). */
async function trabalharBookA(page: Page, url: string) {
  await page.goto(url);
  // Fábrica × Fabricante: a linha do vaso é de outra loja.
  await linhaItem(page, "FG-VS80").locator("[data-book-manufacturer-remove]").click();
  await page.waitForLoadState("networkidle");
  await expect(linhaItem(page, "FG-VS80")).toHaveCount(0);
  // A fábrica da planilha vira o cadastro (Factory).
  await concluir(page, /\/app\/booking\/lots\//, "cadastrar a fábrica", () =>
    page.getByRole("button", { name: "Cadastrar e usar neste book" }).click(),
  );
  await page.goto(url);
  await emMassa(page, "moq", "1000");
  await emMassa(page, "grossWeightPcKg", "=*1,07", ["FG-JR15B", "FG-CP30H"]);
  await emMassa(page, "ncm", "7013.37.00");
  // Função / bateria / 110 / 220: vidro não tem energia, o N/A acima da coluna e "Carregar".
  await page.locator('[data-bulk-quick="N/A"]').click();
  await page.locator("[data-bulk-load]").click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  await page.reload();
  // Foto do item sem foto (o "+" da célula Foto).
  await linhaItem(page, "FG-BW50").locator('input[type=file][name="photo"]').first().setInputFiles(arquivo("book-sz-bw50-tigela.jpg"));
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

/** Trava o book (lista de Books) para quem está logado. */
async function travar(page: Page, planilhaNome: string) {
  await page.goto("/app/booking");
  const linha = page.locator("[data-booking-lot-row]", { hasText: planilhaNome });
  await concluir(page, /locked=1/, `travar ${planilhaNome}`, () => linha.locator("[data-booking-lock-row]").click());
}

/** Data ISO daqui a N dias (fuso de São Paulo). */
const emDias = (n: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + n * 86400000));

/** O que a Wellmix precisa em cada produto (o fornecedor lê). */
export const PRECISA: Record<string, string> = {
  "FG-JR15": "Tampa preta e caixa colorida com a marca Wellmix.",
  "FG-CP35": "Copo liso, em caixa colorida com a marca Wellmix.",
  "FG-CP30H": "Alça transparente, em caixa colorida com a marca Wellmix.",
};

/**
 * Seleção de itens: agrupa os itens da busca (ou só o código), escolhe o
 * código, o que a Wellmix precisa, as caixas e as programações, e "Salvar":
 * no book da Wellmix, a consulta ao Supplier abre (ou o item entra na
 * consulta conjunta aberta do Supplier e da família).
 */
async function escolher(page: Page, busca: string, codigo: string, caixas: number, primeira?: number) {
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(busca)}`);
  await page.locator("input[data-basket-all]").check();
  await concluir(page, /tab=selection&ids=/, "agrupar", () => page.click("[data-selection-group]"));
  const linha = page.locator("[data-selection-item]").filter({ has: page.getByText(codigo, { exact: true }) });
  await linha.locator("[data-selection-choose-button]").click();
  await expect(linha.locator("input[data-selection-choose]")).toBeChecked();
  await page.fill("[data-selection-needs]", PRECISA[codigo]);
  const gerador = page.locator("[data-rounds-generator]");
  await gerador.locator("[data-generate-total]").fill(String(caixas));
  const rodadas = gerador.locator("[data-generate-rounds]");
  if ((await rodadas.getAttribute("readonly")) === null) await rodadas.fill("2");
  await gerador.locator("[data-generate-submit]").click();
  if (primeira !== undefined) {
    const quadro = page.locator('[data-request-schedule="on"]');
    await expect(quadro).toBeVisible();
    const botao = quadro.locator('[data-schedule-interval="30"]');
    if (await botao.count()) await botao.click();
    await quadro.locator('input[type="date"]').first().fill(emDias(primeira));
  }
  await concluir(page, /\/app\/supplier-requests\/[^/?]+\?.*created=1/, `gravar a escolha do ${codigo}`, () =>
    page.click("[data-selection-submit]"),
  );
  return new URL(page.url()).pathname;
}

/** Endereço do item da consulta pelo código da fábrica (tabela "Produtos desta solicitação"). */
async function itemDaConsulta(page: Page, consulta: string, codigo: string) {
  await page.goto(consulta);
  const id = await page.locator("[data-supplier-table-row]", { hasText: codigo }).first().getAttribute("data-supplier-table-row");
  if (!id) throw new Error(`item ${codigo} fora da consulta`);
  return `/app/supplier-requests/${id}`;
}

/** Fornecedor: responde pela tela do produto (faz, preço, MOQ, prazo, Incoterm, código). */
async function responder(page: Page, item: string, r: { preco: string; moq: string; prazo: string; obs: string; codigo: string }) {
  await page.goto(`${item}?view=item`);
  const form = page.locator("[data-supplier-answer-form]");
  await form.locator("[data-supplier-answer-cando]").selectOption("yes");
  await form.locator('select[name="currency"]').selectOption("USD");
  await form.locator("[data-supplier-answer-price]").fill(r.preco);
  await form.locator('input[name="moq"]').fill(r.moq);
  await form.locator('input[name="leadTimeDays"]').fill(r.prazo);
  await form.locator("[data-supplier-answer-incoterm]").selectOption("FOB");
  await form.locator("[data-supplier-answer-trading-code]").fill(r.codigo).catch(() => {});
  await form.locator('textarea[name="note"]').fill(r.obs);
  await concluir(page, /[?&]answered=1/, `responder ${item}`, () => form.locator("[data-supplier-answer-submit]").click());
}

const ORDEM = ["zero", "eq-base", "eq-m3-base", "eq-m4-base", "eq-m5-base", "eq-m7-base", "eq-m8-base", "eq-m9-base", "eq-m10-base"];
const DESDE = process.env.DESDE ?? "zero";
const ATE = process.env.ATE ?? ORDEM[ORDEM.length - 1];
const roda = (etapa: string) => ORDEM.indexOf(etapa) > ORDEM.indexOf(DESDE) && ORDEM.indexOf(etapa) <= ORDEM.indexOf(ATE);

test("caminho da equipe: do book ao pedido da consulta", async ({ page }) => {
  gerarArquivos();
  page.on("dialog", (d) => d.accept().catch(() => {}));
  if (DESDE === "zero") {
    await lib.zerarDados();
    // As listas do Sankhya do treino: a Linha de produto do book em lista com busca.
    lib.pararServidor();
    const arq = path.join(lib.DADOS, "db.json");
    const db = JSON.parse(fs.readFileSync(arq, "utf8"));
    comListas(db);
    fs.writeFileSync(arq, JSON.stringify(db));
    await lib.subirServidor();
  }
  else await lib.restaurarPonto(DESDE);

  if (roda("eq-base")) {
    await configurar(page);
    await salvar(page, "eq-base");
  }

  // eq-m3-base: o book do Supplier B já importado e fechado (a lista de Books não começa vazia).
  if (roda("eq-m3-base")) {
    await entrar(page, WELLMIX);
    const b = await importar(page, BOOK_B, "B 208114", "Utilidades de vidro", "Guangzhou Supplier B");
    await preencherNcm(page);
    await fecharBook(page);
    anotar({ bookB: b });
    await salvar(page, "eq-m3-base");
  }

  // eq-m4-base: o book do Supplier A importado (rascunho), como o Módulo 3 deixa.
  if (roda("eq-m4-base")) {
    await entrar(page, WELLMIX);
    const a = await importar(page, BOOK_A, "A 154678", "Utilidades de vidro", "Shenzhen Supplier A");
    anotar({ bookA: a });
    await salvar(page, "eq-m4-base");
  }

  // eq-m5-base: o book A trabalhado (sem a família e sem fechar).
  if (roda("eq-m5-base")) {
    await entrar(page, WELLMIX);
    await trabalharBookA(page, lerEnderecos().bookA);
    await salvar(page, "eq-m5-base");
  }

  // eq-m7-base: o book A fechado e os dois books travados para o analista.
  if (roda("eq-m7-base")) {
    await entrar(page, WELLMIX);
    await page.goto(lerEnderecos().bookA);
    await fecharBook(page);
    // Os dois books pela trava do tipo de item (vale também para os books do tipo que chegarem depois).
    await page.goto("/app/booking");
    await page.locator("[data-booking-lock-type-form] select").selectOption("Utilidades de vidro");
    await concluir(page, /locked=/, "travar o tipo", () => page.locator("[data-booking-lock-type]").click());
    await expect(page.locator("[data-booking-lot-row]")).toHaveCount(2);
    await salvar(page, "eq-m7-base");
  }

  // eq-m8-base: a escolha do pote (Módulo 7) abriu a consulta nº 1, com duas programações.
  if (roda("eq-m8-base")) {
    await entrar(page, WELLMIX);
    const consulta = await escolher(page, "jar", "FG-JR15", 200, 60);
    anotar({ consulta, pote: consulta });
    await salvar(page, "eq-m8-base");
  }

  // eq-m9-base: o copo e o copo com alça entram na consulta conjunta nº 1;
  // o Supplier A responde o pote (mais caro), aprova o copo e responde o copo com alça.
  if (roda("eq-m9-base")) {
    await entrar(page, WELLMIX);
    const { consulta } = lerEnderecos();
    const copo = await escolher(page, "FG-CP35", "FG-CP35", 100, 60);
    const alca = await escolher(page, "300ml", "FG-CP30H", 100, 60);
    expect(new URL(copo, "http://x").pathname.split("/").pop()).not.toBe("");
    anotar({ copo: await itemDaConsulta(page, consulta, "FG-CP35"), alca: await itemDaConsulta(page, consulta, "FG-CP30H") });
    void alca;
    const e = lerEnderecos();
    await entrar(page, FORNECEDOR_A);
    await responder(page, e.pote, { preco: "2,25", moq: "1000", prazo: "40", codigo: "FG-JR15", obs: "Tampa preta e caixa com a marca: USD 2,25 por peça." });
    await page.goto(e.consulta);
    const idCopo = e.copo.split("/").pop();
    await page.locator(`[data-supplier-table-confirm="${idCopo}"]`).click();
    await concluir(page, /[?&]offer=confirmed/, "aprovar a oferta do copo", () =>
      page.locator("dialog[open] [data-supplier-table-confirm-submit]").click(),
    );
    await responder(page, e.alca, { preco: "1,38", moq: "1000", prazo: "35", codigo: "FG-CP30H", obs: "Alça transparente sem custo a mais." });
    // Uma mensagem do fornecedor no pote (a conversa da consulta).
    await page.goto(`${e.pote}?view=item`);
    await page.locator("[data-negotiation-message-text]").fill("Bom dia! A caixa colorida pode ser a mesma do modelo anterior?");
    await concluir(page, /negotiation=message/, "mensagem do fornecedor", () => page.click("[data-negotiation-message-submit]"));
    await salvar(page, "eq-m9-base");
  }

  // eq-m10-base: a Wellmix aprova os três itens e cadastra os produtos (Cadastrar produto).
  if (roda("eq-m10-base")) {
    await entrar(page, WELLMIX);
    const e = lerEnderecos();
    for (const item of [e.pote, e.copo, e.alca]) {
      await page.goto(`${item}?view=item`);
      await concluir(page, /[?&]decided=approved/, `aprovar ${item}`, () => page.click("[data-supplier-decide=approved]"));
    }
    for (const item of [e.pote, e.copo, e.alca]) {
      const id = item.split("/").pop();
      await page.goto(`/app/product-registration/${id}`);
      const nome = page.locator("[data-request-product-name]");
      if (!(await nome.inputValue())) throw new Error("cadastro do produto: o nome não veio sugerido");
      const linha = page.locator("[data-request-product-line]");
      if (await linha.count()) await linha.selectOption("linha-utilidades").catch(() => {});
      await concluir(page, /[?&]product=created/, `cadastrar ${item}`, () => page.click("[data-request-product-create]"));
    }
    await salvar(page, "eq-m10-base");
  }
});
