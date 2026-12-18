import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  approveInspectionSheet,
  approveMilestoneRows,
  clickPastOccupancyGate,
  fillInquiryOrderContainer,
  findStepItem,
  orderStepHrefs,
  stepPages,
  fillMyRequirements,
  gotoProduct,
  openOrder,
  openSettingsTab,
  sendInspectionSheet,
  setBookFamily,
  setManualFx,
} from "../../../tests/e2e/helpers";
import { pathToFileURL } from "node:url";
import { familiaELinha } from "./capa";

/* Portal de treino (modo memória): servidor, pasta de dados e pontos de
 * salvamento. lib.mjs é ESM com import.meta: carregado em tempo de execução. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let lib: any;
const importar = new Function("u", "return import(u)") as (u: string) => Promise<unknown>;
test.beforeAll(async () => {
  lib = await importar(pathToFileURL(path.resolve(__dirname, "../../_pipeline/lib.mjs")).href);
});

/*
 * Caminho C do treinamento do Fornecedor (refeito nas telas de 02/12/2026 e no
 * fluxo de 16-18/12/2026): o pedido de compra do pote SZ-JR15, da criação ao
 * embarque, e os casos EXW (copo SZ-CP35) e compra programada (tigela SZ-BW50).
 * Tudo pela tela, como cada papel faria; os pontos de salvamento ficam em
 * `_demo/snapshots/`.
 *
 * Fluxo novo do pedido (docs/INQUIRY_ORDER.md 18.x, docs/FLOW_MENU.md): o
 * Comprador (operador) inicia o cadastro da Pre-order, cadastra e cria o
 * pedido; o pedido nasce Master control com a Entrega 1 e as Amostras 1 a 5; o
 * contrato é de cada filho, nasce assinado pela Wellmix e o fornecedor sobe o
 * dele (Pedido → Contrato); a Embalagem (die cut, foto em alta e prazo) e o
 * Artwork pronto correm no Master control; o sinal é da entrega, no passo
 * Financeiro. Do contrato em diante, "o pedido" dos pontos é a Entrega 1
 * (`pedidoPote` no caminho-pedido.enderecos.json).
 *
 * Cada etapa é um teste. Rodando o arquivo inteiro, uma segue da outra no
 * mesmo banco; rodando só uma (`--grep`), ela parte do ponto da anterior.
 */

const DEMO = path.resolve(__dirname, "..");
const ARQUIVOS = path.join(DEMO, "arquivos");
const ENDERECOS = path.join(DEMO, "e2e", "caminho-pedido.enderecos.json");
const CAPTURAS =
  "/tmp/claude-0/-home-user-willmix/9b742462-8df9-5b7e-be97-cc39db36a37c/scratchpad/pontos";

const ADMIN = "admin@wellmix.com";
const OPERADOR = "operador@wellmix.com";
const FORNECEDOR = "supplier.a@china.com";
const AGENCIA_ARTE = "agencia@design.com";
const CERTIFICADORA = "ocp@certifica.com";
const AGENCIA_MKT = "agencia@marketing.cn";
const AGENTE_CARGA = "agente@cargo.com";
const ARMADOR = "armador@maritima.com";

/** A história (os vídeos citam estes valores). */
const H = {
  pote: {
    codigo: "SZ-JR15",
    nome: "Glass jar 1.5L with lid",
    caixas: 200, // 12 peças por caixa master: 2.400 peças na consulta; o pedido enche o 40HC: 975 caixas, 11.700 peças
    pecas: 2400,
    precisa: "Caixa com a marca Wellmix e tampa na cor preta.",
    resposta: { preco: "2,18", moq: "1200", prazo: "35", obs: "Tampa preta e caixa com a marca: USD 2,18 por peça, FOB Shenzhen." },
    linha: "linha-brinquedos", // exige certificação (Inmetro): raias do certificado e da arte final com o selo
  },
  copo: {
    codigo: "SZ-CP35",
    nome: "Glass cup 350ml",
    caixas: 60, // 48 por caixa: 2.880 peças
    precisa: "Copo liso, em caixa colorida com a marca Wellmix.",
    resposta: { preco: "1,18", moq: "1000", prazo: "30", obs: "Preço EXW, retirada na fábrica em Shenzhen: USD 1,18 por peça." },
    linha: "linha-utilidades",
  },
  tigela: {
    codigo: "SZ-BW50",
    nome: "Glass bowl 500ml",
    caixas: 100, // 36 por caixa: 3.600 peças, 2 programações de 1.800
    programacoes: 2,
    intervalo: 30,
    precisa: "Tigela lisa, em caixa parda com a marca Wellmix.",
    resposta: { preco: "0,92", moq: "1500", prazo: "30", obs: "Para as duas programações: USD 0,92 por peça." },
    linha: "linha-utilidades",
  },
  dieCut: { faca: "faca-caixa-pote-1500ml.pdf", fotoAlta: "foto-alta-pote-1500ml.jpg" },
  arte: "arte-caixa-pote-1500ml.pdf",
  arteFinal: "arte-final-com-selo-pote-1500ml.pdf",
  certificado: "certificado-de-conformidade-pote-1500ml.pdf",
  memorial: "memorial-descritivo-pote-1500ml.pdf",
  selo: { arquivo: "selo-de-certificacao-pote-1500ml.png", numero: "SELO-2026-0115" },
  contrato: "contrato-assinado-e-carimbado.pdf",
  // Sinal (parcela 1, 30%): a Wellmix paga e registra com o comprovante; o fornecedor confirma.
  sinal: { comprovante: "comprovante-sinal-pote-1500ml.pdf", cambio: "5.42" },
  quemAssina: "Li Wei",
  amostras: {
    rastreioBrasil: "784-5521 9034", comprovanteBrasil: "amostras-envio-brasil.pdf",
    rastreioChina: "SF 1029 3847 5566", comprovanteChina: "amostras-envio-china.pdf",
    fotosReais: ["foto-alta-pote-1500ml.jpg", "inspecao-sem-embalagem.jpg"],
    devolucao: "Amostra devolvida à trading",
  },
  booking: "BKG-2026-0115",
  container: {
    numero: "WMXU4829135", vazioFoto: "container-vazio.jpg", carregamentoFoto: "container-carregamento.jpg",
    checkDeCarga: "975 caixas, sem avarias.", lacreFoto: "container-lacre.jpg",
  },
  documentos: { packingList: "packing-list-PL-2026-0115.pdf", invoiceNumero: "INV-2026-0115", invoice: "invoice-INV-2026-0115.pdf" },
  inspecao: { reprovacao: "Tampa com rebarba em 3 das 20 peças conferidas." },
  exw: { transportadora: "Shenzhen Port Trucking", previsaoEmDias: 2, custos: { valor: "380", moeda: "USD", comprovante: "recibo-transporte-na-origem.pdf" } },
};

// ------------------------------------------------------------- utilidades --

const arquivo = (nome: string) => {
  const p = path.join(ARQUIVOS, nome);
  if (!fs.existsSync(p)) throw new Error(`arquivo de demonstração inexistente: ${p}`);
  return p;
};

/** Data (AAAA-MM-DD) daqui a `dias`, no dia civil de Brasília. */
const dataEmDias = (dias = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(Date.now() + dias * 86_400_000),
  );

const lerEnderecos = (): Record<string, string> => {
  try {
    return JSON.parse(fs.readFileSync(ENDERECOS, "utf8"));
  } catch {
    return {};
  }
};
const anotar = (dados: Record<string, string>) =>
  fs.writeFileSync(ENDERECOS, JSON.stringify({ ...lerEnderecos(), ...dados }, null, 2));
const endereco = (chave: string) => {
  const v = lerEnderecos()[chave];
  if (!v) throw new Error(`endereço "${chave}" não anotado (rode a etapa que o cria)`);
  return v;
};

/** Entra com a conta de demonstração (abertura animada desligada). */
async function entrar(page: Page, email: string) {
  await page.context().clearCookies({ name: /^(?!wm_locale$).*/ });
  await page.goto("/login?intro=off");
  await page.getByLabel(/e-mail|email|邮箱/i).fill(email);
  await page.getByLabel(/senha|password|密码/i).fill("wellmix123");
  await page.getByRole("button", { name: /entrar|sign in|登录/i }).click();
  await page.waitForURL(/\/app/);
}

/** Abre e confere que abriu (sem 404 nem acesso negado). */
async function abrir(page: Page, url: string) {
  const r = await page.goto(url);
  if (r && r.status() >= 400) throw new Error(`a tela ${url} respondeu ${r.status()}`);
  if (/[?&]denied=/.test(page.url())) throw new Error(`acesso negado a ${url}`);
  await page.waitForLoadState("networkidle").catch(() => {});
}

/** A ação tem de voltar com `ok` no endereço; com ?error=, para com o texto da tela. */
async function concluir(page: Page, ok: RegExp, oque: string, acao: () => Promise<unknown>) {
  await Promise.all([
    page.waitForURL((u) => ok.test(u.href) || u.searchParams.has("error"), { timeout: 45_000 }),
    acao(),
  ]);
  if (!ok.test(page.url())) {
    const texto = (await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 500);
    throw new Error(`${oque}: o portal recusou em ${page.url()}\n  ${texto}`);
  }
  await page.waitForLoadState("networkidle").catch(() => {});
}

/** Salva o ponto (o servidor grava a cada escrita: espera a rede assentar). */
async function salvar(page: Page, nome: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  lib.salvarPonto(nome);
  console.log(`  ponto salvo: ${nome}`);
}

/**
 * Etapas encadeadas: a primeira do arquivo parte do zero; as outras seguem no
 * mesmo banco quando a anterior rodou agora, ou partem do ponto `de`.
 */
let ultimoPonto: string | null = null;
async function partirDe(de: string | null) {
  if (de === null) {
    await lib.subirServidor();
    await lib.zerarDados();
  } else if (ultimoPonto !== de) {
    await lib.restaurarPonto(de);
  } else await lib.subirServidor();
}

// ------------------------------------------------- book e solicitação --

/** Planilha do book do fornecedor A (os três itens), já no modelo de colunas do portal. */
const BOOK_A = path.join(DEMO, "planilhas", "book-shenzhen-supplier-a.xlsx");

/** Wellmix: sobe o book, completa a capa, o NCM e a família e fecha. */
async function importarBookA(page: Page) {
  await abrir(page, "/app/booking/import");
  await page.locator("[data-booking-import-form] input[type=file]").setInputFiles(BOOK_A);
  await page.locator("[data-book-incoterm]").selectOption("FOB");
  await page.locator("[data-book-store-number]").fill("A 154678");
  await page.locator("[data-book-item-type]").fill("Utilidades de vidro");
  // Supplier do book (04/12/2026, docs/SUPPLIER_PRIMACY.md): o book só fecha com ele.
  await page.locator("[data-book-supplier-name]").fill("Shenzhen Supplier A");
  await concluir(page, /\/app\/booking\/lots\/[^/?]+\?created=1/, "importar o book", () =>
    page.click("[data-booking-import-submit]"),
  );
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
}

/**
 * Seleção de itens: busca o código, agrupa, escolhe, digita as caixas (e as
 * programações) e grava: a solicitação ao fornecedor abre na hora.
 */
async function abrirSolicitacao(
  page: Page,
  item: { codigo: string; precisa: string; caixas: number },
  programacao?: { quantas: number; intervalo: number; primeira: string },
) {
  await abrir(page, `/app/booking/selection?q=${encodeURIComponent(item.codigo)}`);
  await expect(page.locator("[data-selection-item]")).toHaveCount(1);
  await page.locator("input[data-basket-all]").check();
  await concluir(page, /tab=selection&ids=/, "agrupar", () => page.click("[data-selection-group]"));
  const linha = page.locator("[data-selection-item]", { hasText: item.codigo });
  await linha.locator("[data-selection-choose-button]").click();
  await expect(linha.locator("input[data-selection-choose]")).toBeChecked();
  await page.fill("[data-selection-needs]", item.precisa);
  const gerador = page.locator("[data-rounds-generator]");
  await gerador.locator("[data-generate-total]").fill(String(item.caixas));
  if (programacao) {
    await gerador.locator("[data-generate-rounds]").fill(String(programacao.quantas));
    await gerador.locator("[data-generate-submit]").click();
    const quadro = page.locator('[data-request-schedule="on"]');
    await expect(quadro).toBeVisible();
    const botao = quadro.locator(`[data-schedule-interval="${programacao.intervalo}"]`);
    if (await botao.count()) await botao.click();
    await quadro.locator('input[type="date"]').first().fill(programacao.primeira);
    await expect(quadro.locator("[data-schedule-item]")).toHaveCount(programacao.quantas);
  }
  await concluir(page, /\/app\/supplier-requests\/[^/?]+\?.*created=1/, "abrir a solicitação", () =>
    page.click("[data-selection-submit]"),
  );
  return new URL(page.url()).pathname;
}

/** Fornecedor: responde pela tela do produto da solicitação (faz, preço, MOQ, prazo, modalidade). */
async function responderSolicitacao(
  page: Page,
  url: string,
  r: { preco: string; moq: string; prazo: string; obs: string },
  incoterm: "FOB" | "EXW",
) {
  await abrir(page, `${url}?view=item`);
  const form = page.locator("[data-supplier-answer-form]");
  await form.locator("[data-supplier-answer-cando]").selectOption("yes");
  await form.locator('input[name="price"]').fill(r.preco);
  await form.locator('select[name="currency"]').selectOption("USD");
  await form.locator('input[name="moq"]').fill(r.moq);
  await form.locator('input[name="leadTimeDays"]').fill(r.prazo);
  await form.locator('select[name="incoterm"]').selectOption(incoterm);
  await form.locator('textarea[name="note"]').fill(r.obs);
  await form.locator("[data-supplier-answer-submit]").click();
  await page.waitForLoadState("networkidle");
  await expect(page.locator('[data-supplier-answer-form] [data-sent-mark="on"]')).toBeVisible({ timeout: 30_000 });
}

/**
 * Wellmix: o administrador aprova a resposta (a amostragem fica desmarcada, o
 * padrão); o Comprador (operador) inicia o cadastro da Pre-order e cadastra o
 * produto (trava da Pre-order, 16/12/2026: o administrador não inicia).
 */
async function aprovarECadastrar(page: Page, url: string, linha: string) {
  const id = url.split("/").pop()!;
  await entrar(page, ADMIN);
  await abrir(page, `${url}?view=item`);
  await concluir(page, /[?&]decided=approved/, "aprovar a resposta", () =>
    page.click("[data-supplier-decide=approved]"),
  );
  await entrar(page, OPERADOR);
  await abrir(page, `/app/product-registration/${id}`);
  const iniciar = page.locator("[data-registration-lock-start]");
  if (await iniciar.count())
    await concluir(page, /[?&]lock=started/, "iniciar o cadastro da Pre-order", () => iniciar.click());
  const nome = page.locator("[data-request-product-name]");
  if (!(await nome.inputValue())) throw new Error("cadastro do produto: o nome não veio sugerido");
  await page.selectOption("[data-request-product-line]", linha);
  await concluir(page, /[?&]product=created/, "cadastrar o produto", () =>
    page.click("[data-request-product-create]"),
  );
  return id;
}

/** Wellmix: cria o pedido pela tela de criação (a partir da solicitação encerrada). */
async function criarPedido(page: Page, requestId: string) {
  // Só o Analista ou o Assistente de compras cria o pedido; o administrador não
  // (dono, 16/12/2026; docs/INQUIRY_ORDER.md, seção 18.3). O operador da
  // demonstração tem a função de compras e é quem cadastrou o produto.
  await entrar(page, OPERADOR);
  await abrir(page, "/app/supplier-requests?tab=closed");
  await concluir(page, /\/app\/supplier-requests\/[^/?]+\/order$/, "ir à criação do pedido", () =>
    page.locator(`[data-request-to-order="${requestId}"]`).click(),
  );
  await expect(page.locator(`[data-inquiry-order-line="${requestId}"] input[type=checkbox]`)).toBeChecked();
  // Trava de ocupação (07/12/2026, docs/INQUIRY_ORDER.md seção 14): o pedido enche o 40HC
  // (~99%), como o comprador faria, e passa pelo "Criar assim mesmo" de 98% a 100%.
  if (await page.locator(`[data-inquiry-order-qty="${requestId}"]`).count()) await fillInquiryOrderContainer(page, requestId);
  else await encherEntregas(page, requestId);
  await concluir(page, /[?&]created=/, "criar o pedido", () =>
    clickPastOccupancyGate(page, page.locator("[data-inquiry-order-submit]")),
  );
  await concluir(page, /\/app\/orders\/[^/?]+$/, "abrir o pedido", () =>
    page.locator("[data-inquiry-order-created]").getByRole("link", { name: "Abrir o pedido" }).click(),
  );
  return new URL(page.url()).pathname;
}


/** Compra programada: cada entrega enche um 40HC (~99%), pela conta da própria tabela. */
async function encherEntregas(page: Page, requestId: string) {
  const linha = page.locator(`[data-inquiry-order-line="${requestId}"]`);
  const numero = (t: string) => Number(t.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", "."));
  const entregas = linha.locator("[data-inquiry-order-round]");
  let pecas = 0;
  for (let i = 0; i < (await entregas.count()); i++) pecas += Number(await entregas.nth(i).inputValue());
  const caixas = numero(await linha.locator("[data-inquiry-order-cartons]").innerText());
  const cbm = numero(await linha.locator("[data-inquiry-order-cbm]").innerText());
  const porCaixa = pecas / caixas;
  const caixasPorEntrega = Math.floor((68 * 0.99) / (cbm / caixas));
  for (let i = 0; i < (await entregas.count()); i++)
    await entregas.nth(i).fill(String(Math.round(caixasPorEntrega * porCaixa)));
  await expect(page.locator('[data-inquiry-order-composition] [data-container-composition="ready"]')).toBeVisible();
}

/** Wellmix, "Parceiros do pedido": designa quem ainda está sem ninguém (o primeiro do cadastro). */
async function designarParceiros(page: Page, pedido: string) {
  await openOrder(page, pedido);
  await page.locator("[data-order-partners-open]").click();
  const tipos = await page
    .locator("[data-order-partner]")
    .evaluateAll((trs) => trs.map((tr) => tr.getAttribute("data-order-partner")!));
  const feito: string[] = [];
  for (const tipo of tipos) {
    const linha = page.locator(`[data-order-partner="${tipo}"]`);
    if (!(await linha.isVisible())) {
      await openOrder(page, pedido);
      await page.locator("[data-order-partners-open]").click();
    }
    const atual = (await linha.locator("td").nth(1).innerText()).trim();
    const select = linha.locator("select");
    if (atual !== "—" || !(await select.count())) {
      feito.push(`${tipo}: ${atual}`);
      continue;
    }
    const opcao = await select.locator("option").evaluateAll((os) =>
      os.map((o) => ({ v: (o as HTMLOptionElement).value, n: o.textContent!.trim() })).filter((o) => o.v),
    );
    if (!opcao.length) continue;
    await select.selectOption(opcao[0].v);
    await linha.locator("button[type=submit]").click();
    await page.waitForLoadState("networkidle");
    feito.push(`${tipo}: ${opcao[0].n}`);
  }
  console.log(`  parceiros do pedido: ${feito.join(" · ")}`);
}

// ------------------------------------------------------ itens do pedido --

type Resposta = { arquivo?: string; valor?: string } | null;

/**
 * Preenche, um por vez, os itens do pedido que o login pode preencher (como
 * `fillMyRequirements`, com os arquivos da história). `responde` devolve o
 * que enviar para cada rótulo (null: deixa). Devolve os rótulos feitos.
 */
async function preencherItens(
  page: Page,
  pedido: string,
  responde: (rotulo: string) => Resposta,
  limite = 15,
) {
  // Desde 05/12/2026 as ações ficam nas telas dos passos (docs/FLOW_MENU.md, "Tabelas dos
  // passos"): procura nos passos dos marcos em andamento, como o `fillMyRequirements`.
  const feitos: string[] = [];
  const pulados = new Set<string>();
  const formsDe = (p: Page) =>
    // Só as ações abertas (o Editar e o Limpar do "Já feito" também são formulários; 17/12/2026).
    p.locator('[data-step-actions] [data-step-action="open"] form:has(input[name=requirementId]):not([data-requirement-clear])');
  for (let g = 0; g < limite; g++) {
    let alvo = -1;
    let rotulo = "";
    busca: for (const passo of await orderStepHrefs(page, pedido, true))
      for (const href of await stepPages(page, passo)) {
        await page.goto(href);
        const forms = formsDe(page);
        for (let i = 0; i < (await forms.count()); i++) {
          const r = ((await forms.nth(i).locator('xpath=ancestor::*[@data-step-action="open"][1]').locator("span.font-medium, td.font-medium").first().textContent({ timeout: 5_000 }).catch(() => "")) ?? "").trim();
          if (pulados.has(r)) continue;
          alvo = i;
          rotulo = r;
          break busca;
        }
      }
    if (alvo < 0) break;
    const resp = responde(rotulo);
    if (!resp) {
      if (process.env.TREINO_DEBUG) console.log(`    (deixa: ${rotulo} em ${page.url()})`);
      pulados.add(rotulo);
      continue;
    }
    const form = formsDe(page).nth(alvo);
    const file = form.locator("input[type=file]");
    if (await file.count()) {
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST"),
        file.first().setInputFiles(arquivo(resp.arquivo ?? H.arte)),
      ]);
      await page.waitForLoadState("networkidle");
    } else {
      const date = form.locator("input[type=date]:visible");
      const num = form.locator("input[type=number]:visible");
      const text = form.locator("textarea[name=value]:visible, input[name=value]:not([type=hidden]):visible");
      if (await date.count()) await date.first().fill(resp.valor ?? dataEmDias(0));
      else if (await num.count()) await num.first().fill(resp.valor ?? "1");
      else if (await text.count()) await text.first().fill(resp.valor ?? "ok");
      await form.locator("button[type=submit]").first().click();
      await page.waitForLoadState("networkidle");
    }
    if (page.url().includes("error="))
      throw new Error(`item "${rotulo}": o portal recusou (${page.url()})`);
    feitos.push(rotulo);
  }
  return feitos;
}

/** Aprova (botão "approve") as ações abertas cujo rótulo bate, nas telas dos passos. */
async function aprovarNosPassos(page: Page, pedido: string, rotulo: RegExp, limite = 10) {
  let n = 0;
  for (let g = 0; g < limite; g++) {
    let achou = false;
    busca: for (const passo of await orderStepHrefs(page, pedido, true))
      for (const href of await stepPages(page, passo)) {
        await page.goto(href);
        const botao = page
          .locator("[data-step-actions] li")
          .filter({ has: page.locator("span.font-medium", { hasText: rotulo }) })
          .locator("button[value=approve]");
        if (await botao.count()) {
          await Promise.all([page.waitForLoadState("networkidle"), botao.first().click()]);
          achou = true;
          n++;
          break busca;
        }
      }
    if (!achou) break;
  }
  return n;
}

/** Passo de um cartão (embarque, container, amostras, certificação): preenche e envia. */
async function enviarPasso(
  page: Page,
  pedido: string,
  ancora: "import-flow" | "container-origin" | "samples-flow" | "certification",
  chave: string,
  dados: { valor?: string; arquivo?: string; valorMonetario?: string; moeda?: string },
) {
  await abrir(page, `${pedido}#${ancora}`);
  await showRest(page);
  const linha = page.locator(`#${ancora}-step-${chave}`);
  if (dados.valor !== undefined) await linha.locator("input[name=value]").fill(dados.valor);
  if (dados.valorMonetario !== undefined) await linha.locator("input[name=amount]").fill(dados.valorMonetario);
  if (dados.moeda) await linha.locator('select[name="currency"]').selectOption(dados.moeda);
  if (dados.arquivo) await linha.locator("input[type=file]").setInputFiles(arquivo(dados.arquivo));
  await concluir(page, /(importStep|certStep)=submitted/, `enviar o passo ${chave}`, () =>
    linha.locator(`[data-import-submit="${chave}"]`).click(),
  );
}

async function validarPasso(
  page: Page,
  pedido: string,
  ancora: "import-flow" | "container-origin" | "samples-flow" | "certification",
  chave: string,
) {
  await abrir(page, `${pedido}#${ancora}`);
  await showRest(page);
  await concluir(page, /(importStep|certStep)=validated/, `validar o passo ${chave}`, () =>
    page.locator(`#${ancora}-step-${chave} [data-import-validate="${chave}"]`).click(),
  );
}

/** "Ver o restante do pedido" aberto (os cartões de baixo ficam nele). */
async function showRest(page: Page) {
  const rest = page.locator("[data-order-rest]");
  if (!(await rest.count())) return;
  if (!(await rest.evaluate((el) => (el as HTMLDetailsElement).open)))
    await page.locator("[data-order-rest-toggle]").click();
}

/** Aprovações do mapa que estiverem liberadas para a Wellmix, nas telas dos passos. */
async function aprovacoesLiberadas(page: Page, pedido: string, so: RegExp[]) {
  const feitas: string[] = [];
  for (const rotulo of so) {
    let linha;
    try {
      linha = await findStepItem(page, pedido, rotulo);
    } catch {
      continue;
    }
    if ((await linha.getAttribute("data-step-action")) !== "open") continue;
    if (!(await linha.locator("form button[type=submit]").count())) continue;
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST"),
      linha.locator("form button[type=submit]").first().click(),
    ]);
    await page.waitForLoadState("networkidle");
    feitas.push(String(rotulo));
  }
  return feitas;
}

// ------------------------------------------------- produção e inspeção --

/** Fornecedor: cartão Produção (tipo, ETD), no pedido. */
async function salvarProducao(page: Page, pedido: string, etdEmDias: number) {
  // O cartão Produção fica na tela do passo (a página do pedido só acompanha, 06/12/2026).
  let plano = page.locator("[data-production-plan]");
  busca: for (const passo of await orderStepHrefs(page, pedido, true))
    for (const href of await stepPages(page, passo)) {
      await page.goto(href);
      plano = page.locator("[data-production-plan]");
      if (await plano.count()) break busca;
    }
  if (!(await plano.count()) || !(await plano.first().isVisible())) {
    // Para o fornecedor, o cartão fica no pedido, aba Operação ("Produção e inspeção" → #production).
    await abrir(page, `${pedido}#production`);
    plano = page.locator("[data-production-plan]");
  }
  await expect(plano).toBeVisible();
  await plano.locator('select[name="mode"]').selectOption("factory");
  const inicio = plano.locator('input[name="productionStartAt"]');
  if (await inicio.isEnabled()) await inicio.fill(dataEmDias(0));
  await plano.locator("[data-production-etd]").fill(dataEmDias(etdEmDias));
  await concluir(page, /production=saved/, "salvar a produção", () => plano.locator("[data-production-save]").click());
}

const FOTO_DA_INSPECAO: Record<string, string> = {
  packed_front: "inspecao-com-embalagem.jpg", packed_back: "inspecao-com-embalagem.jpg", packed_sides: "inspecao-com-embalagem.jpg",
  unpacked: "inspecao-sem-embalagem.jpg", assortment: "inspecao-sem-embalagem.jpg",
  scale_unpacked: "inspecao-na-balanca.jpg", scale_packed: "inspecao-na-balanca.jpg",
  master_scale: "inspecao-na-balanca.jpg", master_marks: "inspecao-com-embalagem.jpg", cutout: "foto-alta-pote-1500ml.jpg",
};

/** Fornecedor: relatório de inspeção por produto (fotos de cada grupo e os dados) e envia. */
async function enviarRelatorioDeInspecao(page: Page, pedido: string, dados: Record<string, string>) {
  const id = pedido.split("/").pop();
  await abrir(page, `/app/flow/production/inspection/${id}`);
  const rows = page.locator("[data-inspection-sheet-row]");
  await expect(rows.first()).toBeVisible();
  const ids = await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-inspection-sheet-row")!));
  for (const item of ids) {
    const row = page.locator(`[data-inspection-sheet-row="${item}"]`);
    const slots = await row.locator("[data-inspection-add]").evaluateAll((els) => els.map((el) => el.getAttribute("data-inspection-add")!));
    for (const slot of slots) {
      if (await row.locator(`[data-inspection-slot="${slot}"] [data-inspection-photo]`).count()) continue;
      await row.locator(`[data-inspection-add="${slot}"] input[type=file]`).setInputFiles(arquivo(FOTO_DA_INSPECAO[slot] ?? "inspecao-sem-embalagem.jpg"));
      await expect(row.locator(`[data-inspection-slot="${slot}"] [data-inspection-photo]`)).toHaveCount(1, { timeout: 30_000 });
    }
    const fields = row.locator("[data-inspection-field] input, [data-inspection-field] select");
    for (let i = 0; i < (await fields.count()); i++) {
      const field = fields.nth(i);
      const name = (await field.getAttribute("name")) ?? "";
      if (name.startsWith("m_")) continue;
      const key = name.split("_")[0];
      if ((await field.evaluate((el) => el.tagName)) === "SELECT") await field.selectOption("USD");
      else await field.fill(key in dados ? dados[key] : "10");
    }
  }
  await concluir(page, /sheetDone=submitted/, "enviar o relatório de inspeção", () =>
    page.locator("[data-inspection-sheet-submit]").click(),
  );
  return ids;
}

/** Dados do relatório do pote (12 por caixa, 0,62 kg líquido por peça). */
const RELATORIO_POTE = {
  ean13: "7891234567895", dun14Master: "17891234567892", dun14Inner: "", innerQty: "",
  masterQty: "12", grossUnitKg: "0,70", netUnitKg: "0,62", grossMasterKg: "9,2", netMasterKg: "7,44",
  cbmPerCarton: "0,069", factoryCode: "SZ-JR15", price: "2,18",
};

/** Fornecedor: vídeo da produção e a declaração de conformidade (itens do passo Inspeção). */
async function videoEDeclaracao(page: Page, pedido: string) {
  return preencherItens(page, pedido, (r) =>
    /v[ií]deo/i.test(r) ? { arquivo: "producao-video.mp4" } : { valor: "Produto conforme o pedido." },
  );
}

// ------------------------------------------------- fases do pedido --

/** Configurações da demonstração e o fornecedor A em português. */
async function configurar(page: Page) {
  await entrar(page, ADMIN);
  await setManualFx(page);
  // Prazo da negociação: 2 dias (a tela não nasce "Atrasada" entre o preparo e a gravação).
  await abrir(page, "/app/settings#book");
  const sla = page.locator('input[name="supplierRequestSlaMinutes"]');
  await sla.fill("2880");
  await sla.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  // Reconferência do prazo no pedido (Configurações → Pedido e produção): o fornecedor
  // confirma o prazo de produção na Embalagem, como nos vídeos (o padrão fecha sozinho
  // com a resposta da consulta). O NCM segue o padrão (fecha com o NCM do book).
  await openSettingsTab(page, "pedido");
  const recheck = page.locator('select[name="orderRecheckMoqLeadTime"]');
  await recheck.selectOption("true");
  await recheck.evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  // O fornecedor A passa a usar o portal em português (grava na conta dele).
  await entrar(page, FORNECEDOR);
  await page.locator('header [data-locale="pt"]').first().click();
  await page.waitForLoadState("networkidle");
  await expect(page.locator('header [data-locale="pt"]').first()).toHaveAttribute("aria-pressed", "true");
  await entrar(page, ADMIN);
  await importarBookA(page);
}

/** O pedido que a Consulta cria: o Master control, as entregas e os pedidos de amostra. */
type PedidoDaConsulta = {
  pai: string;
  numeroPai: string;
  entregas: { n: number; url: string; numero: string }[];
  amostras: { rotulo: string; url: string; numero: string }[];
};

/** Lê, no Master control, as entregas ("Entrega N") e os pedidos de amostra ("Amostra N"). */
async function filhosDoPai(page: Page, pai: string): Promise<PedidoDaConsulta> {
  await abrir(page, pai);
  const numeroPai = (await page.getByText(/Pedido #\d+/).first().textContent())!.match(/#(\d+)/)![1];
  const entregas = await page.locator("[data-order-round-child]").evaluateAll((els) =>
    els.map((el) => ({
      n: Number(el.getAttribute("data-order-round-child")),
      url: el.getAttribute("href")!,
      numero: (el.textContent ?? "").match(/#(\d+)/)?.[1] ?? "",
    })),
  );
  const amostras = await page.locator("[data-order-sample-child-link]").evaluateAll((els) =>
    els.map((el) => ({
      rotulo: (el.closest("li")?.textContent ?? "").split(":")[0].trim(),
      url: el.getAttribute("href")!,
      numero: (el.textContent ?? "").replace("#", "").trim(),
    })),
  );
  if (!entregas.length) throw new Error(`o Master control ${pai} não tem entregas`);
  return { pai, numeroPai, entregas, amostras };
}

/** Anota os endereços e os números do pedido (chave: Pote, Copo, Tigela). */
function anotarPedido(chave: string, p: PedidoDaConsulta) {
  const dados: Record<string, string> = {
    [`pedido${chave}Master`]: p.pai,
    [`numero${chave}Master`]: `#${p.numeroPai}`,
  };
  for (const e of p.entregas) {
    dados[`pedido${chave}Entrega${e.n}`] = e.url;
    dados[`numero${chave}Entrega${e.n}`] = `#${e.numero}`;
  }
  for (const a of p.amostras) {
    const n = a.rotulo.match(/(\d+)\s*$/)?.[1] ?? a.rotulo;
    dados[`pedido${chave}Amostra${n}`] = a.url;
    dados[`numero${chave}Amostra${n}`] = `#${a.numero}`;
  }
  anotar(dados);
  console.log(`  pedido ${chave}: Master control #${p.numeroPai} · ${p.entregas.map((e) => `Entrega ${e.n} #${e.numero}`).join(" · ")} · ${p.amostras.map((a) => `${a.rotulo} #${a.numero}`).join(" · ")}`);
}

/** Da consulta respondida ao pedido criado (Master control e filhos), com os parceiros designados. */
async function consultaAtePedido(
  page: Page,
  consulta: string,
  item: { resposta: { preco: string; moq: string; prazo: string; obs: string }; linha: string },
  incoterm: "FOB" | "EXW",
) {
  await entrar(page, FORNECEDOR);
  await responderSolicitacao(page, consulta, item.resposta, incoterm);
  const id = await aprovarECadastrar(page, consulta, item.linha);
  const pai = await criarPedido(page, id);
  await entrar(page, ADMIN);
  await designarParceiros(page, pai);
  return filhosDoPai(page, pai);
}

/** Contrato da entrega: nasce assinado pela Wellmix e espera o do fornecedor. */
async function contratoEsperaFornecedor(page: Page, entrega: string) {
  await entrar(page, ADMIN);
  await abrir(page, `${entrega}/purchase-order`);
  await expect(page.locator("[data-order-signature=wellmix][data-signed=yes]")).toBeVisible();
  await expect(page.locator("[data-order-signature=supplier][data-signed=yes]")).toHaveCount(0);
}

/**
 * Fornecedor: Pedido → Contrato (as Pendências do passo), abre o contrato da
 * entrega e sobe o arquivo assinado e carimbado (escolher o arquivo já envia).
 */
async function fornecedorAssinaContrato(page: Page, entrega: string) {
  const id = entrega.split("/").pop()!;
  await entrar(page, FORNECEDOR);
  await abrir(page, "/app/flow/order/contract");
  const linha = page.locator(`[data-contract-row="${id}"]`);
  await expect(linha).toHaveAttribute("data-contract-side", "supplier");
  await concluir(page, new RegExp(`/app/orders/${id}/purchase-order`), "abrir o contrato", () =>
    linha.locator("[data-contract-open]").click(),
  );
  await expect(page.locator("[data-order-sign-turn]")).toBeVisible();
  await Promise.all([
    page.waitForURL(/signed=1/),
    page.locator("[data-order-sign-file] input[type=file]").setInputFiles(arquivo(H.contrato)),
  ]);
  await expect(page.locator("[data-order-signature=supplier][data-signed=yes]")).toBeVisible();
}

/**
 * Fornecedor: assina também os contratos dos pedidos de amostra (Amostra 1 a 5),
 * que nascem com o pedido, assinados pela Wellmix (sem eles, ficam nas Pendências
 * dele como "Assinar o pedido"; não seguram a produção da Entrega 1).
 */
async function fornecedorAssinaAmostras(page: Page, chave: string) {
  const amostras = Object.entries(lerEnderecos())
    .filter(([k]) => new RegExp(`^pedido${chave}Amostra\\d+$`).test(k))
    .map(([, v]) => v);
  for (const a of amostras) await fornecedorAssinaContrato(page, a);
  console.log(`  fornecedor assinou ${amostras.length} contrato(s) de amostra`);
}

/** Marco do pedido (data-milestone) no estado esperado, na visão da Wellmix. */
async function marco(page: Page, pedido: string, chave: string, estado: "active" | "waiting" | "done") {
  await entrar(page, ADMIN);
  await abrir(page, pedido);
  await expect(page.locator(`[data-milestone="${chave}"]`)).toHaveAttribute("data-milestone-state", estado);
}

/**
 * Fornecedor: Embalagem (Pedido → Embalagem, no Master control), produto a
 * produto: a faca (die cut), a foto em alta e o prazo de produção, na própria
 * tela do passo (o quadro Die Cut saiu em 17/12/2026).
 */
async function fazerEmbalagem(page: Page, pai: string, prazo: string) {
  const id = pai.split("/").pop()!;
  await entrar(page, FORNECEDOR);
  const passo = `/app/flow/order/art-material/${id}`;
  const produtos = (await stepPages(page, passo)).slice(1);
  if (!produtos.length) throw new Error(`a Embalagem de ${pai} não lista produtos para o fornecedor`);
  const linha = (rotulo: RegExp) =>
    page.locator("[data-flow-order-requirement]", { has: page.locator("span.font-medium, td.font-medium", { hasText: rotulo }) }).first();
  for (const href of produtos) {
    await abrir(page, href);
    for (const [rotulo, nome] of [
      [/Faca \(die cut\)/, H.dieCut.faca],
      [/Foto em alta resolução/, H.dieCut.fotoAlta],
    ] as const) {
      if ((await linha(rotulo).getAttribute("data-step-action")) !== "open") continue;
      await linha(rotulo).locator("input[type=file]").last().setInputFiles(arquivo(nome));
      await expect(linha(rotulo)).toHaveAttribute("data-step-action", "done", { timeout: 30_000 });
    }
    const prazoLinha = linha(/Prazo de produção confirmado/);
    if ((await prazoLinha.count()) && (await prazoLinha.getAttribute("data-step-action")) === "open") {
      const campo = prazoLinha.locator("input[name=value]");
      if (!(await campo.inputValue())) await campo.fill(prazo);
      await prazoLinha.locator("button[type=submit]").first().click();
      await expect(prazoLinha).toHaveAttribute("data-step-action", "done", { timeout: 30_000 });
    }
    await expect(page.locator('[data-step-actions] [data-step-action="open"]')).toHaveCount(0);
  }
  console.log(`  fornecedor, outros itens: ${(await preencherItens(page, pai, () => null)).join(" · ") || "nenhum"}`);
}

/** Fornecedor: baixa o artwork de cada produto (o item "Artwork baixado pelo Supplier" fecha sozinho). */
async function baixarArtwork(page: Page, pai: string) {
  const id = pai.split("/").pop()!;
  await entrar(page, ADMIN);
  const links: string[] = [];
  for (const href of (await stepPages(page, `/app/flow/order/art/${id}`)).slice(1)) {
    await abrir(page, href);
    const item = href.split("item=")[1];
    for (const chave of [`art_final__${item}`, `art__${item}`]) {
      const a = page.locator(`[data-flow-order-requirement="${chave}"] a[href^="/api/files/"]`);
      if (await a.count()) {
        links.push((await a.first().getAttribute("href"))!);
        break;
      }
    }
  }
  if (!links.length) throw new Error(`nenhum artwork para baixar em ${pai}`);
  await entrar(page, FORNECEDOR);
  for (const l of links) expect((await page.request.get(l)).status()).toBe(200);
  await entrar(page, ADMIN);
  await expect(async () => {
    const item = await findStepItem(page, pai, /^Artwork baixado pelo Supplier/);
    await expect(item).toHaveAttribute("data-status", "done", { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  console.log(`  artwork baixado pelo fornecedor: ${links.length}`);
}

/** Comprovante da transferência do sinal (PDF de uma página, gerado na hora). */
function comprovanteDoSinal(numero: string) {
  const texto = [
    "Comprovante de transferencia internacional",
    `Sinal (30%) do pedido ${numero} - Shenzhen Supplier A`,
    "Banco do Brasil - SWIFT BRASBRRJ",
  ];
  const conteudo = `BT /F1 14 Tf 60 760 Td ${texto.map((l, i) => `${i ? "0 -24 Td " : ""}(${l}) Tj`).join(" ")} ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const pos: number[] = [];
  objs.forEach((o, i) => {
    pos.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { name: H.sinal.comprovante, mimeType: "application/pdf", buffer: Buffer.from(pdf, "latin1") };
}

/**
 * Wellmix: no passo Financeiro da entrega (`/app/flow/order/down-payment/<id>`),
 * "Copiar dados para o banco" registra o pedido ao banco da parcela 1 (o sinal)
 * e "Marcar como pago", com o comprovante, registra o pagamento feito.
 */
async function sinalRegistrado(page: Page, entrega: string) {
  const id = entrega.split("/").pop()!;
  await entrar(page, ADMIN);
  const passo = `/app/flow/order/down-payment/${id}`;
  await abrir(page, passo);
  const numero = (await page.getByText(/Pedido #\d+/).first().textContent().catch(() => ""))?.match(/#(\d+)/)?.[1] ?? "";
  await concluir(page, /paid=transfer_copied/, "pedir o sinal ao banco", () =>
    page.getByRole("button", { name: /Copiar dados para o banco/ }).first().click(),
  );
  await expect(page.locator('[data-installment="1"]')).toHaveAttribute("data-status", "requested");
  const pendente = page.locator("[data-pending-payment]").first();
  await pendente.locator('input[name="fxRate"]').fill(H.sinal.cambio);
  await pendente.locator('input[name="proof"]').setInputFiles(comprovanteDoSinal(numero ? `#${numero}` : ""));
  await concluir(page, /paid=marked/, "marcar o sinal como pago", () =>
    pendente.getByRole("button", { name: /Marcar como pago/ }).click(),
  );
  await expect(page.locator("[data-down-payment-row]").first()).toBeVisible();
  await expect(page.locator("[data-down-payment-proof]").first()).toBeVisible();
}

/** Fornecedor: no mesmo passo, "Confirmar recebimento"; a Wellmix aprova o sinal. */
async function sinalConfirmado(page: Page, entrega: string) {
  const id = entrega.split("/").pop()!;
  await entrar(page, FORNECEDOR);
  const passo = `/app/flow/order/down-payment/${id}`;
  await abrir(page, passo);
  const linha = page.locator("[data-down-payment-row]").first();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST"),
    linha.getByRole("button", { name: /Confirmar recebimento/ }).click(),
  ]);
  await page.waitForLoadState("networkidle");
  await abrir(page, passo);
  await expect(page.locator("[data-down-payment-row]").first().getByRole("button", { name: /Confirmar recebimento/ })).toHaveCount(0);
  await entrar(page, ADMIN);
  await openOrder(page, entrega);
  await expect(page.locator('[data-installment="1"]')).toHaveAttribute("data-status", "received");
  await approveMilestoneRows(page, entrega, [/Sinal aprovado pela Diretoria de compras/]);
  // Desde 06/12/2026 a aprovação do Planner só aparece depois dos dados da produção e do
  // ETD do fornecedor (docs/FLOW_MENU.md, rodada 3): ela fica para depois do cartão Produção.
}

/**
 * Raias dos outros papéis: cadastro e fiscal (NCM e ficha), material de
 * arte, arte e validação, certificação (quando a linha exige) e as aprovações
 * do mapa.
 */
async function raiasDosOutros(page: Page, pedido: string, chave: string) {
  await entrar(page, ADMIN);
  // Cadastro e fiscal (NCM validado, ficha completa) não têm tela por pedido: o atalho
  // fica na tela do passo Pedido novo (docs/FLOW_MENU.md, "Página do pedido", 06/12/2026).
  // Desde 15/12/2026 o NCM do book fecha sozinho no pedido (docs/INQUIRY_ORDER.md):
  // o produto se acha pelo atalho do NCM ou pelo "Completar a ficha do produto".
  const atalho = () => page.locator('[data-requirement-gate=ncm_validated], a[href^="/app/products/"]:has-text("Completar a ficha do produto")');
  let gate = atalho();
  for (const passo of await orderStepHrefs(page, pedido)) {
    await page.goto(passo);
    gate = atalho();
    if (await gate.count()) break;
  }
  if (await gate.count()) {
    const href = (await gate.first().getAttribute("href"))!;
    const productId = href.split("/")[3].split(/[?#]/)[0];
    const taxUrl = `/app/products/${productId}/tax`;
    anotar({ [`produto${chave}`]: productId });
    await abrir(page, taxUrl);
    const taxAdd = page.locator("form[data-tax-add]");
    if (await taxAdd.count()) {
      await taxAdd.locator("input[name=ncm]").fill("7013.37.00");
      await Promise.all([page.waitForLoadState("networkidle"), taxAdd.locator("button[type=submit]").click()]);
      await abrir(page, taxUrl);
    }
    const validar = page.locator("form[data-tax-validate] button[type=submit]");
    if (await validar.count())
      await Promise.all([page.waitForLoadState("networkidle"), validar.first().click()]);
    const fotos: Record<string, string> = {
      weight_scale: "inspecao-na-balanca.jpg", dimension_scale: "inspecao-sem-embalagem.jpg",
      dimension_side: "amostra-3d-frente.jpg", angle: "amostra-3d-tampa.jpg", original: "foto-alta-pote-1500ml.jpg",
    };
    for (const [kind, nome] of Object.entries(fotos)) {
      await gotoProduct(page, productId);
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST" && r.status() < 400),
        page.locator(`[data-sheet-photo="${kind}"] input[type=file]`).first().setInputFiles(arquivo(nome)),
      ]);
      await page.waitForLoadState("networkidle");
    }
    await gotoProduct(page, productId);
    await page.locator("#product-form details[data-fold-card]").evaluateAll((els) =>
      els.forEach((el) => ((el as HTMLDetailsElement).open = true)),
    );
    await page.locator("#product-form input[name=color]").fill("Transparente");
    await Promise.all([page.waitForURL(/[?&]saved=1/), page.locator("#product-form button[type=submit]").last().click()]);
  }

  // O resto das raias (certificação, arte e aprovações), cada parte no passo dela; a
  // Wellmix registra no lugar de quem ainda não fez. Repete até não sobrar nada aberto.
  const arquivoPara = (r: string): Resposta => ({
    arquivo: /selo/i.test(r) ? (/arte/i.test(r) ? H.arteFinal : H.selo.arquivo)
      : /certificad/i.test(r) ? H.certificado
      : /memorial/i.test(r) ? H.memorial
      : /arte/i.test(r) ? H.arte : H.certificado,
    valor: /selo/i.test(r) && !/arte/i.test(r) ? H.selo.numero : undefined,
  });
  await memorialECertificacao(page, pedido);
  for (let rodada = 0; rodada < 5; rodada++) {
    let feito = 0;
    // O pedido é do analista de compras que o criou (operador): as tarefas da Wellmix
    // no pedido vão para ele (dono, 16/12/2026); o administrador aprova o resto.
    for (const [quem, login] of [["agência", AGENCIA_ARTE], ["certificadora", CERTIFICADORA], ["compras", OPERADOR], ["Wellmix", ADMIN]] as const) {
      await entrar(page, login);
      if (login === CERTIFICADORA) feito += await memorialESeloDoPedido(page, pedido);
      // Passos do cartão Certificação, agora na tela do passo: laudo do ensaio (OCP) e o selo
      // aplicado na arte (agência); a Wellmix valida.
      feito += await passosDoCartao(page, pedido, ["cert_lab", "cert_seal_art"], {
        cert_lab: { valor: "LAB-2026-0115", arquivo: H.certificado },
        cert_seal_art: { arquivo: H.arteFinal },
      });
      if (login === ADMIN) feito += await validarNosPassos(page, pedido, ["cert_lab", "cert_seal_art"]);
      // A Wellmix não faz no lugar da agência nem da certificadora (a arte, a arte final com o
      // selo e o certificado são delas, na rodada seguinte).
      const deOutro = login === ADMIN || login === OPERADOR ? /artwork|arte|certificad/i : /$^/;
      const itens = await preencherItens(page, pedido, (r) => (/die.?cut|foto em alta|assinad|sinal|inspe|produ/i.test(r) || deOutro.test(r) ? null : arquivoPara(r)), 25);
      const aprov = login === ADMIN ? await aprovarNosPassos(page, pedido, /./, 15) : 0;
      if (itens.length || aprov) console.log(`  ${quem}: ${itens.join(" · ")}${aprov ? ` · ${aprov} aprovação(ões)` : ""}`);
      feito += itens.length + aprov;
    }
    if (!feito) break;
  }
  await entrar(page, ADMIN);
  await openOrder(page, pedido);
  console.log("  marcos: " + (await page.locator("[data-milestone]").allInnerTexts()).slice(0, 6).map((t) => t.replace(/\s+/g, " ")).join(" | "));
}


/**
 * Memorial de certificação por produto (06/12/2026, docs/CERTIFICATION.md): a Wellmix
 * completa o que o portal não tem e envia; a certificadora devolve o registro e o lote.
 */
async function memorialECertificacao(page: Page, pedido: string) {
  await entrar(page, ADMIN);
  const cert = (await orderStepHrefs(page, pedido)).find((h) => h.includes("/certification/"));
  if (!cert) return;
  const produtos = (await stepPages(page, cert)).slice(1);
  const valores: Record<string, string> = {
    m_code: "WX-SZJR15", m_ean: "7891234567895", m_brand: "Wellmix", m_ageIndication: "Uso adulto",
    m_ageRestriction: "Não indicado para menores de 3 anos", m_piecesInPackage: "1",
  };
  for (const href of produtos) {
    await page.goto(href);
    const form = page.locator("[data-cert-memorial-form]");
    if (!(await form.locator("[data-cert-memorial-send]").count())) continue;
    await Promise.all([
      page.waitForURL(/certMemorial=sent|error=cert_memorial_incomplete/),
      form.locator("[data-cert-memorial-send]").click(),
    ]);
    if (page.url().includes("error=")) {
      await page.waitForLoadState("networkidle");
      if (process.env.TREINO_DEBUG) console.log(`    memorial: faltam ${await form.locator("[data-missing]").count()} · selects ${await form.locator("[data-missing] select").count()} · inputs ${await form.locator("[data-missing] input").count()}`);
      const selects = form.locator("[data-missing] select");
      for (let i = 0; i < (await selects.count()); i++) await selects.nth(i).selectOption({ label: "Não" });
      const inputs = form.locator("[data-missing] input");
      for (let i = 0; i < (await inputs.count()); i++) {
        const nome = (await inputs.nth(i).getAttribute("name")) ?? "";
        await inputs.nth(i).fill(valores[nome] ?? "1");
      }
      // A página já está com "error=" na URL: espera o envio de verdade (sent) ou o erro de novo.
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST"),
        form.locator("[data-cert-memorial-send]").click(),
      ]);
      await page.waitForLoadState("networkidle");
      await page.waitForURL(/certMemorial=sent/, { timeout: 10_000 }).catch(() => {});
      if (!page.url().includes("certMemorial=sent"))
        throw new Error(`memorial recusado; faltam: ${(await form.locator("[data-missing]").evaluateAll((els) => els.map((e) => e.getAttribute("data-cert-memorial-field")))).join(", ")}`);
    }
    console.log(`  memorial enviado: ${href.split("item=")[1]}`);
  }
  await entrar(page, CERTIFICADORA);
  for (const href of produtos) {
    await page.goto(href);
    const dados = page.locator("[data-cert-memorial-cert]");
    if (!(await dados.count())) continue;
    const reg = dados.locator("select[name=m_needsRegistration]");
    if (await reg.count()) await reg.selectOption("Sim");
    await dados.locator("input[name=m_registrationNumber]").fill("REG-INMETRO-2026-0115");
    await dados.locator("input[name=m_lot]").fill("LOTE-0115");
    await concluir(page, /certMemorial=certSaved/, "salvar a certificação", () => dados.locator("[data-cert-memorial-cert-save]").click());
  }
}

/** Certificadora: memorial descritivo e selo do pedido (quadros do alto do cartão Certificação). */
async function memorialESeloDoPedido(page: Page, pedido: string) {
  let n = 0;
  for (const [key, nome, valor] of [
    ["cert_memorial", H.memorial, null],
    ["cert_seal", H.selo.arquivo, H.selo.numero],
  ] as const) {
    await openOrder(page, `${pedido}#certification`);
    const box = page.locator(`[data-import-featured="${key}"]`);
    if (!(await box.count()) || !(await box.locator(`[data-import-submit="${key}"]`).count())) continue;
    if (valor) await box.locator("input[name=value]").fill(valor);
    await box.locator("input[type=file]").first().setInputFiles(arquivo(nome));
    await concluir(page, /certStep=submitted/, `enviar ${key}`, () => box.locator(`[data-import-submit="${key}"]`).click());
    n++;
  }
  return n;
}


/** Envia, nas telas dos passos em andamento, os passos de cartão (import flow) dados, se abertos. */
async function passosDoCartao(
  page: Page,
  pedido: string,
  chaves: string[],
  dados: Record<string, { valor?: string; arquivo?: string }>,
) {
  let n = 0;
  for (const passo of await orderStepHrefs(page, pedido, true))
    for (const href of await stepPages(page, passo))
      for (const chave of chaves) {
        await page.goto(href);
        const botao = page.locator(`[data-import-submit="${chave}"]:visible`);
        if (!(await botao.count())) continue;
        const form = botao.first().locator("xpath=ancestor::form[1]");
        const d = dados[chave] ?? {};
        const valor = form.locator("input[name=value]");
        if (await valor.count()) await valor.fill(d.valor ?? "ok");
        const file = form.locator("input[type=file]");
        if (d.arquivo && (await file.count())) await file.first().setInputFiles(arquivo(d.arquivo));
        await concluir(page, /(importStep|certStep)=submitted/, `enviar o passo ${chave}`, () => botao.first().click());
        n++;
      }
  return n;
}

/** A Wellmix valida, nas telas dos passos, os passos de cartão dados. */
async function validarNosPassos(page: Page, pedido: string, chaves: string[]) {
  let n = 0;
  for (const passo of await orderStepHrefs(page, pedido, true))
    for (const href of await stepPages(page, passo))
      for (const chave of chaves) {
        await page.goto(href);
        const botao = page.locator(`[data-import-validate="${chave}"]:visible`);
        if (!(await botao.count())) continue;
        await concluir(page, /(importStep|certStep)=validated/, `validar o passo ${chave}`, () => botao.first().click());
        n++;
      }
  return n;
}

/** Wellmix: aprova a pré-produção (depois dos dados e do ETD do fornecedor). */
async function preProducaoAprovada(page: Page, pedido: string) {
  await entrar(page, ADMIN);
  await approveMilestoneRows(page, pedido, [/Pré-produção \(dados e ETD\) aprovada pelo Planner/]);
}

/** Fornecedor: produção (ETD), relatório de inspeção, vídeo e declaração. */
async function inspecaoEnviada(
  page: Page,
  pedido: string,
  etdEmDias: number,
  dados: Record<string, string>,
  pontoDoRelatorio?: string,
) {
  await entrar(page, FORNECEDOR);
  await salvarProducao(page, pedido, etdEmDias);
  await preProducaoAprovada(page, pedido);
  // Produção informada e pré-produção aprovada: o relatório de inspeção chega ao fornecedor.
  if (pontoDoRelatorio) await salvar(page, pontoDoRelatorio);
  await entrar(page, FORNECEDOR);
  await enviarRelatorioDeInspecao(page, pedido, dados);
  console.log(`  fornecedor: ${(await videoEDeclaracao(page, pedido)).join(" · ")}`);
}

/** Amostras: retirada e envios (fornecedor), agência na China (recebe, fotos reais, devolve), Wellmix aprova as fotos. */
async function amostrasAteDevolucao(page: Page, pedido: string) {
  const a = H.amostras;
  await entrar(page, FORNECEDOR);
  await enviarPasso(page, pedido, "samples-flow", "samples_picked", { valor: dataEmDias(0) });
  await enviarPasso(page, pedido, "samples-flow", "samples_brazil", { valor: a.rastreioBrasil, arquivo: a.comprovanteBrasil });
  await enviarPasso(page, pedido, "samples-flow", "samples_china", { valor: a.rastreioChina, arquivo: a.comprovanteChina });
  await entrar(page, AGENCIA_MKT);
  await enviarPasso(page, pedido, "samples-flow", "samples_china_received", { valor: dataEmDias(0) });
  await abrir(page, `${pedido}/real-media`);
  const envios = page.locator("form[data-real-media-send]");
  for (let n = 0; (await envios.count()) > 0 && n < 5; n++) {
    await envios.first().locator("input[type=file]").setInputFiles(a.fotosReais.map(arquivo));
    await concluir(page, /done=uploaded/, "enviar as fotos reais", () => envios.first().locator("button[type=submit]").click());
  }
  await entrar(page, ADMIN);
  await abrir(page, `${pedido}/real-media`);
  const decide = page.locator("form[data-real-media-decide]");
  while ((await decide.count()) > 0)
    await concluir(page, /done=approved/, "aprovar as fotos reais", () => decide.first().locator("[data-real-media-approve]").click());
  await entrar(page, AGENCIA_MKT);
  await enviarPasso(page, pedido, "samples-flow", "samples_returned", { valor: a.devolucao });
}

/** Fornecedor valida a devolução; o agente de carga manda o booking e a Wellmix valida. */
async function devolucaoEBooking(page: Page, pedido: string) {
  await entrar(page, FORNECEDOR);
  await validarPasso(page, pedido, "samples-flow", "samples_returned");
  await entrar(page, AGENTE_CARGA);
  await enviarPasso(page, pedido, "import-flow", "booking", { valor: H.booking });
  await entrar(page, ADMIN);
  await validarPasso(page, pedido, "import-flow", "booking");
}

/** Fornecedor: check list de carga (todas as caixas), packing list e invoice. */
async function documentosDeCarga(page: Page, pedido: string) {
  await abrir(page, `${pedido}/shipping-docs`);
  const loadForm = page.locator("form[data-shipping-load-form]");
  const loadRows = loadForm.locator("[data-load-line]");
  for (let i = 0; i < (await loadRows.count()); i++) {
    const row = loadRows.nth(i);
    const left = (await row.locator("[data-load-remaining]").innerText()).trim().replace(/\./g, "");
    await row.locator('input[name^="add_"]').fill(/^\d+$/.test(left) ? left : "1");
  }
  await concluir(page, /done=load/, "check list de carga", () => loadForm.locator("button[type=submit]").click());
  const packing = page.locator("form[data-shipping-form=packing_list]");
  for (const [prefix, value] of [["pieces_", "12"], ["netKg_", "0.62"], ["grossKg_", "0.70"]] as const) {
    const inputs = packing.locator(`input[name^="${prefix}"]`);
    for (let i = 0; i < (await inputs.count()); i++)
      if (!(await inputs.nth(i).inputValue())) await inputs.nth(i).fill(value);
  }
  const packFile = packing.locator("input[type=file]");
  if (await packFile.count()) await packFile.setInputFiles(arquivo(H.documentos.packingList));
  await concluir(page, /done=packing_list/, "packing list", () => packing.locator("button[type=submit]").click());
  const invoice = page.locator("form[data-shipping-form=invoice]");
  await invoice.locator("input[name=number]").fill(H.documentos.invoiceNumero);
  await invoice.locator("input[type=file]").setInputFiles(arquivo(H.documentos.invoice));
  await concluir(page, /done=invoice/, "invoice", () => invoice.locator("button[type=submit]").click());
  for (const doc of ["load", "packing_list", "invoice"])
    console.log(`  ${doc}: ${await page.locator(`[data-shipping-doc=${doc}] [data-shipping-status]`).getAttribute("data-shipping-status")}`);
}

/** A entrega n do pedido anotado (chave: Pote, Copo, Tigela). */
const entregaDe = (chave: string, n = 1) => endereco(`pedido${chave}Entrega${n}`);
const masterDe = (chave: string) => endereco(`pedido${chave}Master`);

/**
 * Da consulta ao pedido: o Master control nasce com a Entrega 1 e os pedidos de
 * amostra; o contrato da Entrega 1 nasce assinado pela Wellmix e espera o
 * fornecedor. `pedido<Chave>` (o pedido que vai à produção) = a Entrega 1.
 */
async function pedidoAteContrato(
  page: Page,
  consulta: string,
  item: { resposta: { preco: string; moq: string; prazo: string; obs: string }; linha: string },
  incoterm: "FOB" | "EXW",
  chave: string,
) {
  const p = await consultaAtePedido(page, consulta, item, incoterm);
  anotarPedido(chave, p);
  const entrega1 = p.entregas.find((e) => e.n === 1)!;
  anotar({ [`pedido${chave}`]: entrega1.url, [`numero${chave}`]: `#${entrega1.numero}` });
  await contratoEsperaFornecedor(page, entrega1.url);
  return p;
}

/** Contrato assinado pelo fornecedor: a Embalagem do Master control começa. */
async function contratoAssinado(page: Page, chave: string) {
  await fornecedorAssinaContrato(page, entregaDe(chave));
  await marco(page, masterDe(chave), "art-material", "active");
}

/**
 * Embalagem (fornecedor), as raias dos outros papéis (cadastro, certificação,
 * artwork), o artwork baixado pelo fornecedor e as aprovações do mapa, no
 * Master control.
 */
async function preparacao(page: Page, chave: string, prazo: string) {
  const pai = masterDe(chave);
  await fazerEmbalagem(page, pai, prazo);
  await raiasDosOutros(page, pai, chave);
  await baixarArtwork(page, pai);
  await entrar(page, ADMIN);
  const aprov = await aprovarNosPassos(page, pai, /./, 10);
  if (aprov) console.log(`  Wellmix: ${aprov} aprovação(ões) depois do artwork`);
  await abrir(page, pai);
  console.log("  marcos do Master control: " + (await page.locator("[data-milestone]").evaluateAll((els) =>
    els.map((el) => `${el.getAttribute("data-milestone")}=${el.getAttribute("data-milestone-state")}`))).join(" "));
  await marco(page, pai, "art", "done");
}

/** Do contrato assinado ao sinal confirmado e aprovado (a Pré-produção da entrega começa). */
async function contratoAteSinal(page: Page, chave: string, prazo: string) {
  await contratoAssinado(page, chave);
  await fornecedorAssinaAmostras(page, chave);
  await preparacao(page, chave, prazo);
  await sinalRegistrado(page, entregaDe(chave));
  await sinalConfirmado(page, entregaDe(chave));
}

// ---------------------------------------------------------------- etapas --

test.describe.configure({ mode: "serial" });

test.afterAll(() => lib.pararServidor());

/** Fim de etapa: anota o ponto como o estado vivo e salva. */
async function ponto(page: Page, nome: string) {
  ultimoPonto = nome;
  await salvar(page, nome);
}

test("01 base: book, consulta do pote, resposta, cadastro e pedido (Master control e filhos) → f2-m8-contrato", async ({ page }) => {
  await partirDe(null);
  await configurar(page);
  const consulta = await abrirSolicitacao(page, H.pote);
  anotar({ consultaPote: consulta });
  await pedidoAteContrato(page, consulta, H.pote, "FOB", "Pote");
  await ponto(page, "f2-m8-contrato");
});

test("02 fornecedor assina o contrato da Entrega 1 → f2-m8-embalagem", async ({ page }) => {
  await partirDe("f2-m8-contrato");
  await contratoAssinado(page, "Pote");
  await ponto(page, "f2-m8-embalagem");
});

test("03 Embalagem, raias, Artwork pronto e o sinal pago pela Wellmix → f2-m9-sinal", async ({ page }) => {
  await partirDe("f2-m8-embalagem");
  await fornecedorAssinaAmostras(page, "Pote");
  await preparacao(page, "Pote", H.pote.resposta.prazo);
  await sinalRegistrado(page, entregaDe("Pote"));
  await ponto(page, "f2-m9-sinal");
});

test("04 fornecedor confirma o sinal e a Wellmix aprova → f2-m7-base", async ({ page }) => {
  await partirDe("f2-m9-sinal");
  const pedido = entregaDe("Pote");
  await sinalConfirmado(page, pedido);
  await marco(page, pedido, "pre-production", "active");
  await ponto(page, "f2-m7-base");
});

test("05 inspeção enviada e o SKU reprovado → f2-m7-reprovado", async ({ page }) => {
  await partirDe("f2-m7-base");
  const pedido = endereco("pedidoPote");
  await inspecaoEnviada(page, pedido, Number(H.pote.resposta.prazo), RELATORIO_POTE, "f2-m7-relatorio");
  await salvar(page, "f2-m7-enviado");
  // Ramo: a Wellmix reprova o produto (qualidade) com o motivo.
  await entrar(page, ADMIN);
  await abrir(page, `/app/flow/production/inspection/${pedido.split("/").pop()}`);
  const form = page.locator("form:has([data-inspection-sheet-reject-product])").first();
  await form.locator("xpath=ancestor::details[1]/summary").click();
  await form.locator("textarea[name=note]").fill(H.inspecao.reprovacao);
  await concluir(page, /sheetDone=product_rejected/, "reprovar o produto", () =>
    form.locator("[data-inspection-sheet-reject-product]").click(),
  );
  await ponto(page, "f2-m7-reprovado");
});

test("06 inspeção aprovada → f2-m8-amostras", async ({ page }) => {
  await partirDe("f2-m7-enviado");
  await entrar(page, ADMIN);
  await approveInspectionSheet(page, endereco("pedidoPote"));
  await ponto(page, "f2-m8-amostras");
});

test("07 amostras enviadas, fotos reais e a devolução → f2-m8-devolucao", async ({ page }) => {
  await partirDe("f2-m8-amostras");
  await amostrasAteDevolucao(page, endereco("pedidoPote"));
  await ponto(page, "f2-m8-devolucao");
});

test("08 devolução validada e o booking do agente → f2-m8-container", async ({ page }) => {
  await partirDe("f2-m8-devolucao");
  await devolucaoEBooking(page, endereco("pedidoPote"));
  await ponto(page, "f2-m8-container");
});

test("09 container vazio na fábrica → f2-m9-base", async ({ page }) => {
  await partirDe("f2-m8-container");
  const pedido = endereco("pedidoPote");
  await entrar(page, FORNECEDOR);
  await enviarPasso(page, pedido, "container-origin", "container_at_factory", { valor: dataEmDias(0) });
  await enviarPasso(page, pedido, "container-origin", "container_empty", { arquivo: H.container.vazioFoto });
  await ponto(page, "f2-m9-base");
});

test("10 carregamento validado → f2-m8-lacre", async ({ page }) => {
  await partirDe("f2-m9-base");
  const pedido = endereco("pedidoPote");
  await entrar(page, FORNECEDOR);
  await enviarPasso(page, pedido, "container-origin", "container_loaded", { valor: H.container.checkDeCarga, arquivo: H.container.carregamentoFoto });
  await entrar(page, ADMIN);
  await validarPasso(page, pedido, "container-origin", "container_loaded");
  await ponto(page, "f2-m8-lacre");
});

test("10b carregamento recusado pela Wellmix → f2-m8-recusado", async ({ page }) => {
  await partirDe("f2-m9-base");
  const pedido = endereco("pedidoPote");
  await entrar(page, FORNECEDOR);
  await enviarPasso(page, pedido, "container-origin", "container_loaded", { valor: H.container.checkDeCarga, arquivo: H.container.carregamentoFoto });
  await entrar(page, ADMIN);
  await abrir(page, `${pedido}#container-origin`);
  await showRest(page);
  const linha = page.locator("#container-origin-step-container_loaded");
  await linha.locator('input[name="reason"]').fill("Foto escura: não dá para ver as caixas do fundo.");
  await concluir(page, /[?&]importStep=/, "recusar o carregamento", () =>
    linha.locator('[data-import-reject="container_loaded"]').click(),
  );
  await ponto(page, "f2-m8-recusado");
});

test("11 documentos, carregamento, lacre e porto → f2-fim", async ({ page }) => {
  await partirDe("f2-m9-base");
  const pedido = endereco("pedidoPote");
  await entrar(page, FORNECEDOR);
  await documentosDeCarga(page, pedido);
  await enviarPasso(page, pedido, "container-origin", "container_loaded", { valor: H.container.checkDeCarga, arquivo: H.container.carregamentoFoto });
  await entrar(page, ADMIN);
  await validarPasso(page, pedido, "container-origin", "container_loaded");
  await entrar(page, FORNECEDOR);
  await enviarPasso(page, pedido, "container-origin", "container_sealed", { valor: H.container.numero, arquivo: H.container.lacreFoto });
  await enviarPasso(page, pedido, "container-origin", "container_at_port", { valor: dataEmDias(0) });
  await expect(page.locator("main")).toBeVisible();
  await ponto(page, "f2-fim");
});

// ------------------------------------------------------------ compra EXW --

/** Dados do relatório do copo (48 por caixa, 0,30 kg por peça). */
const RELATORIO_COPO = {
  ean13: "7891234567888", dun14Master: "17891234567885", dun14Inner: "", innerQty: "",
  masterQty: "48", grossUnitKg: "0,35", netUnitKg: "0,30", grossMasterKg: "17,8", netMasterKg: "14,4",
  cbmPerCarton: "0,12", factoryCode: "SZ-CP35", price: "1,18",
};

test("12 EXW: consulta do copo por responder → f2-exw-solicitacao", async ({ page }) => {
  await partirDe(null);
  await configurar(page);
  anotar({ consultaCopo: await abrirSolicitacao(page, H.copo) });
  await ponto(page, "f2-exw-solicitacao");
});

test("13 EXW: pedido até o booking validado → f2-exw-base", async ({ page }) => {
  await partirDe("f2-exw-solicitacao");
  await pedidoAteContrato(page, endereco("consultaCopo"), H.copo, "EXW", "Copo");
  await contratoAteSinal(page, "Copo", H.copo.resposta.prazo);
  const pedido = entregaDe("Copo");
  await inspecaoEnviada(page, pedido, Number(H.copo.resposta.prazo), RELATORIO_COPO);
  await entrar(page, ADMIN);
  await approveInspectionSheet(page, pedido);
  await amostrasAteDevolucao(page, pedido);
  await devolucaoEBooking(page, pedido);
  // O ponto só vale se o pedido é mesmo EXW: o 1º passo da trading tem de estar aberto para o fornecedor.
  await entrar(page, FORNECEDOR);
  await abrir(page, `${pedido}#container-origin`);
  await showRest(page);
  await expect(page.locator('#container-origin-step-origin_carrier [data-import-submit="origin_carrier"]')).toBeVisible();
  await ponto(page, "f2-exw-base");
});

// ------------------------------------------------------ compra programada --

test("14 programada: consulta da tigela com 2 programações → f2-prog-solicitacao", async ({ page }) => {
  await partirDe(null);
  await configurar(page);
  anotar({
    consultaTigela: await abrirSolicitacao(page, H.tigela, {
      quantas: H.tigela.programacoes, intervalo: H.tigela.intervalo, primeira: dataEmDias(0),
    }),
  });
  await ponto(page, "f2-prog-solicitacao");
});

test("15 programada: Master control, Preparação e as entregas nascidas → f2-prog-filhos", async ({ page }) => {
  await partirDe("f2-prog-solicitacao");
  const p = await pedidoAteContrato(page, endereco("consultaTigela"), H.tigela, "FOB", "Tigela");
  anotar({ pedidoPai: p.pai, pedidoFilho: entregaDe("Tigela", 1) });
  if (p.entregas.length < H.tigela.programacoes)
    throw new Error(`o Master control tem ${p.entregas.length} entrega(s), esperava ${H.tigela.programacoes}`);
  // A Embalagem do Master control espera um contrato de entrega assinado pelo fornecedor.
  await contratoAssinado(page, "Tigela");
  await fornecedorAssinaAmostras(page, "Tigela");
  await preparacao(page, "Tigela", H.tigela.resposta.prazo);
  await entrar(page, ADMIN);
  await openOrder(page, p.pai);
  const rounds = page.locator("[data-order-rounds]");
  await expect(rounds).toBeVisible();
  console.log(`  programações do Master control: ${(await rounds.innerText()).replace(/\s+/g, " ").slice(0, 400)}`);
  await ponto(page, "f2-prog-filhos");
});
