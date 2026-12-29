import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  chooseItem,
  createTeamLogin,
  login,
  openSettingsTab,
  setBookFamily,
  setManualFx,
} from "../../../tests/e2e/helpers";
import { xlsxBytes } from "../../../tests/unit/xlsx-fixture";
import { pathToFileURL } from "node:url";
import { comListas, familiaELinha } from "./capa";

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
 * Caminho do treinamento do Cadastro (Cadastrar produto,
 * docs/PRODUCT_REGISTRATION.md): o book do Shenzhen Supplier A com o pote,
 * o copo e a tigela, a consulta conjunta nº 1 aberta pela Seleção de itens
 * (o pote com a arte da Wellmix), o fornecedor aceita as três ofertas e a
 * Wellmix aprova: os três produtos ficam "A cadastrar". Tudo pela tela,
 * como cada papel faria (portal de hoje, modo memória).
 *
 *   cad-base   consulta nº 1 com os 3 produtos aprovados, a cadastrar;
 *              login do time de Cadastro (cadastro@wellmix.com)
 *   cad-gp     cad-base + a pergunta do Cadastro e a resposta do GP na
 *              conversa do pote
 *
 *   cd /home/user/willmix && TREINO_PORTA=3501 TREINO_DADOS=.data-cad \
 *     npx playwright test --config treinamentos/_demo/e2e/playwright.cad.config.ts --trace off
 *
 * DESDE=<ponto> (desenvolvimento): restaura o ponto e segue dali em diante.
 */

const WELLMIX = "operador@wellmix.com";
const ADMIN = "admin@wellmix.com";
const FORNECEDOR = "supplier.a@china.com";
export const CADASTRO = { nome: "Renata Compras", email: "compras@wellmix.com" };
const DEMO = path.resolve(__dirname, "..");
const ARQUIVOS = path.join(DEMO, "arquivos");
const ENDERECOS = path.join(DEMO, "caminho-cad.enderecos.json");

/** A história (os vídeos citam estes valores). */
const H = {
  pote: { codigo: "SZ-JR15", ncm: "7013.49.00", precisa: "Caixa com a marca Wellmix e tampa na cor preta.", arte: "arte-wellmix-pote-1500ml.png" },
  copo: { codigo: "SZ-CP35", ncm: "7013.37.00", precisa: "Copo liso, em caixa colorida com a marca Wellmix." },
  tigela: { codigo: "SZ-BW50", ncm: "7013.49.00", precisa: "Tigela lisa, em caixa parda com a marca Wellmix." },
  pergunta: "A tampa do pote é de plástico ou de metal? Preciso para a composição.",
  resposta: "Tampa de plástico PP, na cor preta. O vidro é sodo-cálcico.",
};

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
  planilha("book-shenzhen-supplier-a.xlsx", [
    ["book-sz-jr15-pote.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-JR15", "Glass jar 1.5L with lid", "FOB", "USD",
      "2.10", "12", "6", "0.62", "0.70", "0.069", "12", "12", "25", "1500", "color box", "glass", "1200", "2400", "BLACK LID"],
    ["book-sz-cp35-copo.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-CP35", "Glass cup 350ml", "FOB", "USD",
      "1.25", "48", "12", "0.30", "0.35", "0.12", "8", "8", "12", "350", "color box", "glass", "1000", "3000", "CLEAR"],
    ["book-sz-bw50-tigela.jpg", "Shenzhen", "Shenzhen Supplier A", "SZ-BW50", "Glass bowl 500ml", "FOB", "USD",
      "0.95", "36", "6", "0.28", "0.33", "0.085", "14", "14", "7", "500", "brown box", "glass", "1500", "3600", "CLEAR"],
  ]);

async function listasDoTreino() {
  lib.pararServidor();
  const arq = path.join(lib.DADOS, "db.json");
  const db = JSON.parse(fs.readFileSync(arq, "utf8"));
  const agora = new Date().toISOString();
  comListas(db);
  // O produto do catálogo parecido com o pote ("Jarra de vidro 1,5 L", da carga de
  // demonstração) ganha marca, composição, cor e a caixa master, para o "É semelhante
  // a algum do catálogo?" ter o que trazer.
  const jarra = (db.products ?? []).find((p: { id: string }) => p.id === "prod-jarra");
  if (jarra)
    Object.assign(jarra, {
      brand: "WELLMIX", material: "VIDRO", color: "PRETO", pantone: "BLACK 6 C",
      masterBoxQty: 12, innerBoxQty: 6, boxHeightCm: 30, boxWidthCm: 46, boxLengthCm: 50, updatedAt: agora,
    });
  fs.writeFileSync(arq, JSON.stringify(db));
  await lib.subirServidor();
}

// ---------------------------------------------------------- utilitários --

async function salvar(page: Page, nome: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
  lib.salvarPonto(nome);
  console.log(`  ponto salvo: ${nome}`);
}

async function semErro(page: Page, oque: string) {
  const url = new URL(page.url());
  if (url.searchParams.has("error")) {
    const tela = (await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400);
    throw new Error(`${oque}: o portal recusou (${url.searchParams.get("error")})\n${tela}`);
  }
}

async function concluir(page: Page, ok: RegExp, oque: string, acao: () => Promise<unknown>) {
  await Promise.all([
    page.waitForURL((u) => ok.test(u.href) || u.searchParams.has("error"), { timeout: 60_000 }),
    acao(),
  ]);
  await semErro(page, oque);
}

const CONSULTAS: Record<string, string> = {};
const gravarEnderecos = () =>
  fs.writeFileSync(ENDERECOS, `${JSON.stringify({ em: new Date().toISOString(), consultas: CONSULTAS }, null, 2)}\n`);
const lerEnderecos = () => Object.assign(CONSULTAS, JSON.parse(fs.readFileSync(ENDERECOS, "utf8")).consultas);

async function configurar(page: Page) {
  await login(page, ADMIN);
  await setManualFx(page);
  await openSettingsTab(page, "book");
  const sla = page.locator('input[name="supplierRequestSlaMinutes"]');
  await sla.fill("2880");
  await sla.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  // Quem cadastra (portal de 16/12/2026): só o Analista ou o Assistente de compras inicia
  // o cadastro da Pre-order e fica com ela até o pedido. A Renata é Assistente de compras.
  await createTeamLogin(page, CADASTRO.nome, CADASTRO.email, ["purchasing_assistant"]);
}

/** Importa a planilha, preenche o NCM de cada item, a família e fecha o book. */
async function importarEFechar(page: Page) {
  await page.goto("/app/booking/import");
  await page.locator("[data-booking-import-form] input[type=file]").setInputFiles(bookA());
  await page.locator("[data-book-incoterm]").selectOption("FOB");
  await page.locator("[data-book-store-number]").fill("A 154678");
  await page.locator("[data-book-item-type]").fill("Utilidades de vidro");
  await page.locator("[data-book-supplier-name]").fill("Shenzhen Supplier A");
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  const ncmDe: Record<string, string> = { [H.pote.codigo]: H.pote.ncm, [H.copo.codigo]: H.copo.ncm, [H.tigela.codigo]: H.tigela.ncm };
  // Na ordem da planilha (o código fica num campo da linha): pote, copo e tigela.
  const ncm = page.locator("input[data-booking-item-ncm]");
  const ordem = [H.pote.codigo, H.copo.codigo, H.tigela.codigo];
  await expect(ncm).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await ncm.nth(i).fill(ncmDe[ordem[i]]);
    await ncm.nth(i).press("Enter");
    await expect(page.locator('[data-booking-row-note="saved"]').nth(i)).toBeVisible();
  }
  await familiaELinha(page);
  await concluir(page, /[?&]closed=1/, "fechar o book", () => page.click("[data-booking-lot-close-submit]"));
  return page.url().split("?")[0];
}

async function travarBook(page: Page) {
  await page.goto("/app/booking");
  const linha = page.locator("[data-booking-lot-row]", { hasText: "book-shenzhen-supplier-a" });
  const travar = linha.locator("[data-booking-lock-row]");
  if (await travar.count()) await concluir(page, /locked=1/, "travar o book", () => travar.click());
}

/** Seleção de itens: abre a consulta do item (com a arte da Wellmix, quando houver). */
async function abrirConsulta(page: Page, codigo: string, precisa: string, arte?: string) {
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(codigo)}`);
  const item = page.locator("[data-selection-item]", { hasText: codigo });
  await expect(item).toHaveCount(1);
  await item.locator("[data-selection-invite]").click();
  await page.waitForURL(/tab=selection&ids=/);
  await chooseItem(page, codigo);
  if (arte) {
    const campo = page.locator("input[data-packing-art-input]").first();
    await expect(campo).toBeAttached();
    await campo.setInputFiles(arquivo(arte));
    await expect(page.locator("[data-packing-art] img").first()).toBeVisible();
  }
  await page.fill("[data-selection-needs]", precisa);
  await concluir(page, /\/app\/supplier-requests\/[^/?]+\?.*created=1/, `abrir a consulta do ${codigo}`, () =>
    page.click("[data-selection-submit]"),
  );
  return new URL(page.url()).pathname;
}

/** O id do registro do pote no Cadastrar produto (o mesmo da consulta). */
async function idDoPote(page: Page) {
  return CONSULTAS.pote.split("/").pop()!;
}

async function escrever(page: Page, quem: string, id: string, texto: string) {
  await login(page, quem);
  await page.goto(`/app/product-registration/${id}`);
  await page.fill("[data-registration-chat-body]", texto);
  await page.click("[data-registration-chat-send]");
  await expect(page.getByText(texto).first()).toBeVisible({ timeout: 20_000 });
}

// ----------------------------------------------------------------- caminho --

const ORDEM = ["zero", "cad-base", "cad-gp"];
const DESDE = process.env.DESDE ?? "zero";
const roda = (etapa: string) => ORDEM.indexOf(etapa) > ORDEM.indexOf(DESDE);

test("caminho do cadastro: três produtos aprovados a cadastrar", async ({ page }) => {
  if (DESDE === "zero") {
    await lib.zerarDados();
    await page.goto("/login?intro=off");
    await listasDoTreino();
  }
  else {
    await lib.restaurarPonto(DESDE);
    lerEnderecos();
  }

  if (roda("cad-base")) {
    await configurar(page);
    await login(page, WELLMIX);
    await importarEFechar(page);
    await travarBook(page);
    CONSULTAS.pote = await abrirConsulta(page, H.pote.codigo, H.pote.precisa, H.pote.arte);
    CONSULTAS.copo = await abrirConsulta(page, H.copo.codigo, H.copo.precisa);
    CONSULTAS.tigela = await abrirConsulta(page, H.tigela.codigo, H.tigela.precisa);
    gravarEnderecos();

    // O fornecedor aceita as três ofertas pela tabela da consulta.
    await login(page, FORNECEDOR);
    for (const k of ["pote", "copo", "tigela"]) {
      const id = CONSULTAS[k].split("/").pop()!;
      await page.goto(CONSULTAS[k]);
      await page.locator(`[data-supplier-table-confirm="${id}"]`).click();
      await concluir(page, /[?&]offer=confirmed/, `aprovar a oferta do ${k}`, () =>
        page.locator("dialog[open] [data-supplier-table-confirm-submit]").click(),
      );
    }
    // A Wellmix aprova os três: vão para o Cadastrar produto.
    await login(page, WELLMIX);
    for (const k of ["pote", "copo", "tigela"]) {
      await page.goto(`${CONSULTAS[k]}?view=item`);
      await concluir(page, /[?&]decided=approved/, `aprovar o ${k}`, () => page.click("[data-supplier-decide=approved]"));
    }
    await login(page, CADASTRO.email);
    await page.goto("/app/product-registration");
    await expect(page.locator("[data-registration-kpis]")).toBeVisible();
    await salvar(page, "cad-livre");
    // Iniciar o cadastro desta Pre-order: a trava fica com a Renata (os módulos 3 a 5).
    await page.goto(CONSULTAS.pote.replace("/app/supplier-requests/", "/app/product-registration/"));
    await concluir(page, /[?&]lock=started/, "iniciar o cadastro da Pre-order", () =>
      page.click("[data-registration-lock-start]"),
    );
    await expect(page.locator("[data-registration-lock]")).toHaveAttribute("data-registration-lock", "mine");
    await page.goto("/app/product-registration");
    await salvar(page, "cad-base");
  }

  if (roda("cad-gp")) {
    // O Cadastro pergunta ao GP na conversa do pote; o GP (quem gravou a escolha) responde.
    const pote = await idDoPote(page);
    await escrever(page, CADASTRO.email, pote, H.pergunta);
    await escrever(page, WELLMIX, pote, H.resposta);
    await login(page, CADASTRO.email);
    await salvar(page, "cad-gp");
  }

  lib.pararServidor();
});
