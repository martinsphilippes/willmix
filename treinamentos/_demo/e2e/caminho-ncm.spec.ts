import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { login, setBookFamily } from "../../../tests/e2e/helpers";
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
  subirServidor(): Promise<void>;
  DADOS: string;
};
const LIB_PATH = path.resolve(__dirname, "../../_pipeline/lib.mjs");
let lib: Lib;
test.beforeAll(async () => {
  lib = (await import(pathToFileURL(LIB_PATH).href)) as Lib;
});

/*
 * Caminho do treinamento do Despachante (Mesa do NCM, docs/BOOKING.md, "NCM
 * do item"): a Wellmix importa dois books com itens sem produto parecido no
 * cadastro; eles vão para o despachante, que recebe o aviso e a pendência.
 * Tudo pela tela, como cada papel faria (portal de hoje, modo memória).
 *
 *   ncm-base   dois books em rascunho (Shenzhen Supplier A e Guangzhou
 *              Supplier B), 8 itens sem NCM com o despachante; o produto
 *              "Jarra de vidro 1,5 L" do cadastro com NCM, para as sugestões
 *
 *   cd /home/user/willmix && TREINO_PORTA=3502 TREINO_DADOS=.data-ncm \
 *     npx playwright test --config treinamentos/_demo/e2e/playwright.ncm.config.ts --trace off
 */

const WELLMIX = "operador@wellmix.com";
const ADMIN = "admin@wellmix.com";
const DESPACHANTE = "despachante@comex.com";
const DEMO = path.resolve(__dirname, "..");
const ARQUIVOS = path.join(DEMO, "arquivos");

/** NCM do produto do cadastro que serve de base para as sugestões (como viria do Sankhya). */
const NCM_JARRA = "7013.49.00";

const CABECALHO = [
  "PHOTO", "DATE", "LOCAL", "SUPPLIER NAME", "SKU/FACTORY ITEM CODE", "DESCRIPTION",
  "FOB/EXW", "CONI US $/RMB", "PRICE", "QTY/BOX", "QTY/INNER", "N.W./PC",
  "G.W./PC", "CBM", "SIZE(CM) LENGTH", "SIZE(CM) WIDTH", "SIZE(CM) HEIGHT",
  "CAPACITY(ML)", "PACKAGE", "MATERIAL", "MOQ", "PURCHASE QTY IN PCS", "COLOR ASSORTMENT",
  // Obrigatória para fechar o book desde 10/12/2026 (vidro e plástico: N/A).
  "FUNCTION/BATTERY/110/220",
];

const hoje = () => {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return d.replaceAll("-", ".");
};

const arquivo = (nome: string) => {
  const p = path.join(ARQUIVOS, nome);
  if (!fs.existsSync(p))
    throw new Error(`arquivo de demonstração inexistente: ${p} (gere com _demo/arquivos/gerar_fotos_book.py e gerar_fotos_cad_ncm.py)`);
  return p;
};

/** Uma linha por item: [foto, ...colunas a partir de LOCAL]. */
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
        images: linhas.map(([foto], i) => ({
          sheet: 0, col: 0, row: i + 1, bytes: new Uint8Array(fs.readFileSync(arquivo(foto))), ext: "jpeg" as const,
        })),
      }),
    ),
  };
}

const bookA = () =>
  planilha("book-shenzhen-vidros.xlsx", [
    ["book-sz-jr15-pote.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-JR15", "Glass jar 1.5L with lid", "FOB", "USD",
      "2.10", "12", "6", "0.62", "0.70", "0.069", "12", "12", "25", "1500", "color box", "glass", "1200", "2400", "BLACK LID"],
    ["book-sz-jr10-pote.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-JR10", "Glass jar 1L with lid", "FOB", "USD",
      "1.75", "12", "6", "0.48", "0.55", "0.052", "11", "11", "20", "1000", "color box", "glass", "1200", "2400", "BLACK LID"],
    ["book-sz-jr20-pote-bambu.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-JR20", "Glass jar 2L with bamboo lid", "FOB", "USD",
      "2.60", "8", "4", "0.85", "0.95", "0.075", "14", "14", "28", "2000", "brown box", "glass", "800", "1600", "NATURAL"],
    ["book-sz-cp35-copo.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-CP35", "Glass cup 350ml", "FOB", "USD",
      "1.25", "48", "12", "0.30", "0.35", "0.12", "8", "8", "12", "350", "color box", "glass", "1000", "3000", "CLEAR"],
    ["book-sz-bw50-tigela.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-BW50", "Glass bowl 500ml", "FOB", "USD",
      "0.95", "36", "6", "0.28", "0.33", "0.085", "14", "14", "7", "500", "brown box", "glass", "1500", "3600", "CLEAR"],
  ]);

const bookB = () =>
  planilha("book-guangzhou-canecas.xlsx", [
    ["book-gz-mg35-caneca.jpg", "Guangzhou", "Guangzhou Supplier B", "GZ-MG35", "Ceramic mug 350ml", "FOB", "USD",
      "0.88", "36", "6", "0.32", "0.38", "0.07", "12", "9", "10", "350", "white box", "ceramic", "1800", "3600", "WHITE / BEIGE"],
    ["book-gz-mg45-caneca-tampa.jpg", "Guangzhou", "Guangzhou Supplier B", "GZ-MG45", "Ceramic mug 450ml with lid", "FOB", "USD",
      "1.15", "24", "6", "0.42", "0.50", "0.08", "13", "10", "12", "450", "color box", "ceramic", "1200", "2400", "LIGHT BLUE"],
    ["book-gz-j150-pote-bambu.jpg", "Guangzhou", "Guangzhou Supplier B", "GZ-J150", "Glass jar 1.5L with bamboo lid", "FOB", "USD",
      "2.35", "12", "6", "0.65", "0.74", "0.072", "12", "12", "26", "1500", "color box", "glass", "1000", "2400", "NATURAL"],
  ]);

async function salvar(page: Page, nome: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
  lib.salvarPonto(nome);
  console.log(`  ponto salvo: ${nome}`);
}

/**
 * O produto do cadastro "Jarra de vidro 1,5 L" com o NCM, como viria da carga
 * do Sankhya (o modo memória nasce com os produtos sem NCM). Não aparece nos
 * vídeos: só faz a aproximação ter um produto para sugerir.
 */
function ncmNoCadastro() {
  lib.pararServidor();
  const arq = path.join(lib.DADOS, "db.json");
  const db = JSON.parse(fs.readFileSync(arq, "utf8"));
  const jarra = db.products.find((p: { name: string }) => p.name === "Jarra de vidro 1,5 L");
  if (!jarra) throw new Error("produto de demonstração 'Jarra de vidro 1,5 L' não encontrado");
  jarra.ncm = NCM_JARRA;
  fs.writeFileSync(arq, JSON.stringify(db));
}

async function importar(page: Page, file: ReturnType<typeof planilha>, loja: string, fornecedor: string, tipo: string) {
  await page.goto("/app/booking/import");
  await page.locator("[data-booking-import-form] input[type=file]").setInputFiles(file);
  await page.locator("[data-book-incoterm]").selectOption("FOB");
  await page.locator("[data-book-store-number]").fill(loja);
  await page.locator("[data-book-item-type]").fill(tipo);
  await page.locator("[data-book-supplier-name]").fill(fornecedor);
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  // A família na capa (o filtro "Família" da Mesa do NCM).
  await familiaELinha(page);
  return page.url().split("?")[0];
}

test("caminho do despachante: itens de book sem NCM", async ({ page }) => {
  await lib.zerarDados();
  // Abre a carga inicial e para o servidor para pôr o NCM no produto do cadastro.
  await page.goto("/login?intro=off");
  ncmNoCadastro();
  await lib.subirServidor();

  // O despachante usa o portal em português (gravado na conta dele).
  await login(page, DESPACHANTE);
  const pt = page.locator('header [data-locale-switcher] button[data-locale="pt"]').first();
  if (await pt.isVisible().catch(() => false)) await pt.click();
  await page.waitForLoadState("networkidle").catch(() => {});

  await login(page, WELLMIX);
  await importar(page, bookA(), "A 154678", "Shenzhen Supplier A", "Utilidades de vidro");
  await importar(page, bookB(), "B 208114", "Guangzhou Supplier B", "Canecas");

  // Confere: os 8 itens estão com o despachante.
  await login(page, DESPACHANTE);
  await page.goto("/app/ncm-items");
  await expect(page.locator("[data-ncm-row]")).toHaveCount(8);
  await salvar(page, "ncm-base");
  void ADMIN;
  lib.pararServidor();
});
