import { expect, test, type Locator, type Page } from "@playwright/test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { xlsxBytes } from "../unit/xlsx-fixture";

/*
 * Passos comuns dos testes de ponta a ponta: login das contas de
 * demonstração, booking por planilha (docs/BOOKING.md, seção 0), Seleção de
 * itens, ficha do produto e o preenchimento dos itens do pedido.
 */

export const PASSWORD = "wellmix123";

export const png = {
  name: "foto.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  ),
};

export const pdf = {
  name: "doc.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n%fake\n"),
};

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel(/e-mail|email|邮箱/i).fill(email);
  await page.getByLabel(/senha|password|密码/i).fill(password);
  await page.getByRole("button", { name: /entrar|sign in|登录/i }).click();
  await page.waitForURL(/\/app/);
}

/**
 * Pedido em abas (dono, 06/12/2026; docs/FLOW_MENU.md, "Página do pedido"):
 * Resumo, Produtos, Marcos, Documentos, Operação, Financeiro… Para os testes
 * que conferem muitas partes do pedido de uma vez, todas as abas à vista
 * (a barra mostra uma por vez; aqui só se tira o `hidden`).
 */
export async function showOrderRest(page: Page) {
  await expect(page.locator("[data-tab-bar]")).toHaveCount(1);
  // A barra escolhe a aba depois de montar (num quadro seguinte) e esconde
  // os outros painéis: espera ela assentar e então mostra todos.
  await page.waitForLoadState("networkidle");
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50))),
  );
  await page
    .locator("[data-tab-panel]")
    .evaluateAll((els) =>
      els.forEach((el) => ((el as HTMLElement).hidden = false)),
    );
}

/**
 * Todas as abas do pedido à vista em toda página (também depois de uma ação
 * que recarrega o pedido), para os testes que passam por muitas partes do
 * pedido. `localStorage["e2e:tabs"] = "1"` volta ao normal (uma aba por vez).
 */
export async function keepOrderTabsOpen(page: Page) {
  await page.addInitScript(() => {
    const open = () => {
      try {
        if (localStorage.getItem("e2e:tabs") === "1") return;
      } catch {
        return;
      }
      document
        .querySelectorAll<HTMLElement>("[data-tab-panel]")
        .forEach((el) => {
          if (el.hidden) el.hidden = false;
        });
    };
    new MutationObserver(open).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["hidden"],
    });
  });
}

/** Abre o pedido com todas as abas à vista. */
export async function openOrder(page: Page, url: string) {
  await page.goto(url);
  await showOrderRest(page);
}

/**
 * As telas dos passos do pedido, pelos ícones da tabela dos Marcos (que
 * agora é só acompanhamento: a ação é feita no passo). `active`: só dos
 * marcos em andamento.
 */
export async function orderStepHrefs(
  page: Page,
  orderUrl: string,
  active = false,
): Promise<string[]> {
  await page.goto(orderUrl);
  const rows = page.locator(
    active
      ? '[data-milestone][data-milestone-state="active"] [data-milestone-step-href]'
      : "[data-milestone] [data-milestone-step-href]",
  );
  const hrefs = await rows.evaluateAll((els) =>
    els.map((el) => el.getAttribute("href") ?? ""),
  );
  return [...new Set(hrefs.filter(Boolean))];
}

/**
 * A tela do passo e, nos passos com produtos (pedido, depois produto), a
 * tela de cada produto (`?item=`): os itens do produto só aparecem nela.
 */
export async function stepPages(page: Page, href: string): Promise<string[]> {
  await page.goto(href);
  const items = await page
    .locator("[data-step-products] [data-step-product]")
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-step-product") ?? ""),
    );
  const base = href.split("#")[0].split("?")[0];
  return [href, ...items.filter(Boolean).map((id) => `${base}?item=${id}`)];
}

/** Uma ação do pedido numa tela de passo (aberta ou já feita), pelo rótulo. */
export const stepItem = (page: Page, label: RegExp) =>
  page.locator("[data-flow-order-requirement]", {
    has: page.locator("span.font-medium, td.font-medium", { hasText: label }),
  });

/**
 * Procura a ação pelo rótulo nas telas dos passos do pedido e deixa a
 * página na tela em que ela está. Devolve o elemento (o bloco da ação
 * aberta ou a linha do "Já feito", com `data-status`).
 */
export async function findStepItem(
  page: Page,
  orderUrl: string,
  label: RegExp,
): Promise<Locator> {
  for (const step of await orderStepHrefs(page, orderUrl))
    for (const href of await stepPages(page, step)) {
      await page.goto(href);
      const item = stepItem(page, label);
      if (await item.count()) return item.first();
    }
  throw new Error(`Ação ${label} não está em nenhum passo de ${orderUrl}`);
}

/**
 * Quadro da lateral direita do pedido (dono, 27/11/2026; abertos desde 28/11): "Venda
 * ao cliente" ou "Pagamento do cliente".
 */
export async function openOrderFold(
  page: Page,
  id: "order-sale" | "customer-payment",
) {
  const fold = page.locator(`[data-order-aside-fold="${id}"]`);
  if (!(await fold.evaluate((el) => (el as HTMLDetailsElement).open)))
    await fold.locator(`[data-order-aside-toggle="${id}"]`).click();
  await expect(fold).toHaveAttribute("open", "");
}

/**
 * Login novo da equipe (Equipe → Criar login), com as funções dadas e a
 * senha de demonstração, sem trocar no primeiro acesso. Precisa estar logado
 * como administrador. Devolve o id da pessoa.
 */
export async function createTeamLogin(
  page: Page,
  name: string,
  email: string,
  functions: string[],
): Promise<string> {
  await page.goto("/app/team?tab=team&new=1");
  const form = page.locator("[data-team-new-login]");
  await form.locator('input[name="name"]').fill(name);
  await form.locator('input[name="login"]').fill(email);
  await form.locator('input[name="password"]').fill(PASSWORD);
  for (const fn of functions)
    await form.locator(`input[name="functions"][value="${fn}"]`).check();
  await form.locator('input[name="mustChange"]').uncheck();
  await form.getByRole("button", { name: "Criar login" }).click();
  await page.waitForURL(/\/app\/team\/[^/?]+\?created=/);
  return new URL(page.url()).pathname.split("/").pop()!;
}

/**
 * Libera uma tela a mais para a pessoa (Equipe → Editar acessos →
 * Personalizado), sem mexer nas funções nem nas ações dela. Precisa estar
 * logado como administrador.
 */
export async function grantTeamScreen(
  page: Page,
  id: string,
  name: string,
  screen: string,
) {
  // A lista busca no servidor (Equipe Interna, 50 por página): pela pessoa.
  await page.goto(`/app/team?q=${encodeURIComponent(name)}`);
  await page.locator(`[data-team-edit="${id}"]`).click();
  const drawer = page.locator(`[data-team-drawer="${id}"]`);
  await expect(drawer).toBeVisible();
  await drawer.locator('[data-team-screens-mode="custom"]').check();
  const panel = drawer.locator("[data-team-screens-panel]");
  const closed = panel.locator('[data-perm-section][aria-expanded="false"]');
  while ((await closed.count()) > 0) await closed.first().click();
  await drawer.locator(`[data-team-screen="${screen}"]`).check();
  await drawer.locator("[data-team-save]").click();
  await expect(page.locator("[data-team-saved-toast]")).toContainText(name);
}

/**
 * Salva as permissões da função aberta em Funções e acessos. Com alguém
 * ganhando ou perdendo acesso, a prévia de impacto aparece antes de gravar
 * (docs/EQUIPE_ACESSOS.md, R1): confirma e grava. Devolve se houve prévia.
 */
export async function saveFunction(fn: Locator): Promise<boolean> {
  await fn.locator("[data-fn-save]").click();
  const confirm = fn.locator("[data-fn-impact-confirm]");
  const saved = fn.locator("[data-fn-saved]");
  await expect(confirm.or(saved)).toBeVisible();
  const previewed = await confirm.isVisible();
  if (previewed) await confirm.click();
  await expect(saved).toBeVisible();
  return previewed;
}

/**
 * Abas das Configurações (dono, 02/12/2026; docs/SETTINGS.md): os campos
 * ficam em abas por assunto, todos na página e num formulário só. O teste
 * chega pela âncora da aba, que a abre, antes de mexer num campo dela.
 */
export type SettingsTab =
  "book" | "vendas" | "pedido" | "entrega" | "precos" | "ia" | "acesso";

export async function openSettingsTab(page: Page, tab: SettingsTab) {
  await page.goto(`/app/settings#${tab}`);
  await expect(
    page.locator(`[data-tab-bar] [data-tab="${tab}"]`),
  ).toHaveAttribute("aria-selected", "true");
}

/**
 * Ficha do parceiro e do cliente em abas (dono, 06/12/2026;
 * docs/EQUIPE_ACESSOS.md, "Ficha em abas"): cadastro, acesso, modalidade,
 * sourcing e banco, prazos e pagamento, grupo de produto, visitas, produtos
 * e certificações. Abre a aba na página aberta antes de mexer nela.
 */
export type PartyTab =
  | "cadastro"
  | "acesso"
  | "modalidade"
  | "sourcing"
  | "pagamento"
  | "familias"
  | "visitas"
  | "produtos"
  | "certificacoes";

export async function openPartyTab(page: Page, tab: PartyTab) {
  // Acesso fica na aba Cadastro, ao lado dele (dono, 07/12/2026).
  const id = tab === "acesso" ? "cadastro" : tab;
  const button = page.locator(`[data-tab-bar] [data-tab="${id}"]`);
  // O clique antes da hidratação não troca a aba: tenta de novo.
  await expect(async () => {
    await button.click();
    await expect(button).toHaveAttribute("aria-selected", "true", {
      timeout: 1_000,
    });
  }).toPass();
}

/**
 * Abre a caixa de um botão (`QuickDialog`) e devolve a caixa aberta. O clique
 * antes da hidratação não abre nada: tenta de novo até ela aparecer.
 */
export async function openQuickDialog(page: Page, button: Locator) {
  const dialog = page.locator("dialog[open]");
  await expect(async () => {
    if (!(await dialog.isVisible())) await button.click({ timeout: 2_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  return dialog;
}

/** O Salvar único da ficha (barra fixa no pé): volta com ?saved=record. */
export async function savePartyRecord(page: Page) {
  await page.locator("[data-party-save-bar] button").click();
  await page.waitForURL(/[?&]saved=record/);
}

/**
 * O parceiro passa a atender a família (docs/PARTNER_FAMILIES.md):
 * na aba Famílias da ficha de Parceiros, gravado pelo Salvar da
 * ficha. (A ficha do Fornecedor em /app/suppliers saiu em 21/12/2026, D7a.)
 */
export async function servePartyFamily(
  page: Page,
  partyId: string,
  code: string,
) {
  await page.goto(`/app/parties/${partyId}`);
  await openPartyTab(page, "familias");
  const box = page.locator(`[data-party-family="${code}"]`);
  if (await box.isChecked()) return;
  await box.check();
  await savePartyRecord(page);
}

/**
 * Câmbio manual em Configurações (Wellmix). As conversões de moeda das
 * telas precisam de câmbio, e o do dia vem de sites
 * públicos que nem todo ambiente de teste alcança (rede restrita). Com a
 * cotação do dia ela continua valendo; sem ela, vale este.
 */
export async function setManualFx(page: Page) {
  await openSettingsTab(page, "precos");
  const usd = page.locator('input[name="fxManualRates.USD"]');
  await usd.fill("5.5");
  await page.locator('input[name="fxManualRates.RMB"]').fill("0.78");
  await page.locator('input[name="fxManualRates.EUR"]').fill("6");
  await usd.evaluate((el) => (el as HTMLInputElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

/**
 * "Reconferência no pedido" nas Configurações (dono, 15/12/2026;
 * docs/PURCHASE_ORDER.md, seção de mesmo nome): desligada (o padrão), o NCM
 * do book e o MOQ e o prazo da consulta fecham sozinhos no pedido; ligada, o
 * NCM espera a validação fiscal e o fornecedor confirma o MOQ e o prazo.
 * O caminho principal anda à mão e a liga; quem confere o padrão a desliga.
 * Precisa do login de administrador.
 */
export async function setOrderRecheck(page: Page, on: boolean) {
  await openSettingsTab(page, "pedido");
  for (const name of ["orderRecheckNcm", "orderRecheckMoqLeadTime"])
    await page
      .locator(`select[name="${name}"]`)
      .selectOption(on ? "true" : "false");
  await page
    .locator('select[name="orderRecheckNcm"]')
    .evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

/**
 * "Encomenda vira cotação sozinha" nas Configurações (dono, 22/11/2026;
 * docs/PURCHASE_DEMAND.md, "Encomenda vira cotação na hora"). Os testes do
 * fluxo manual da Estratégia desligam a chave e os da cotação na hora a
 * ligam, cada um no começo (o servidor é o mesmo para todos). Precisa do
 * login de administrador.
 */
export async function setAutoQuote(page: Page, on: boolean) {
  await openSettingsTab(page, "vendas");
  const select = page.locator("[data-setting-auto-quote]");
  await select.selectOption(on ? "true" : "false");
  await select.evaluate((el) =>
    (el as HTMLSelectElement).form!.requestSubmit(),
  );
  await page.waitForURL(/\/app\/settings\?ok=1/);
}

const BOOKING_HEADER = [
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
export function bookingSheet(
  supplier: string,
  code: string,
  description: string,
  /** Cores do item (coluna COLOR ASSORTMENT), ex.: "BEGE / CARVALHO / MARROM". */
  colors?: string,
  /**
   * CBM da caixa master (padrão: 0,12); moeda da linha (padrão: USD; vazia,
   * vale a Moeda padrão do formulário) e o título dessa coluna.
   */
  {
    cbm = "0.12",
    coin = "USD",
    coinHeader = "CONI US $/RMB",
  }: { cbm?: string; coin?: string; coinHeader?: string } = {},
) {
  const header = BOOKING_HEADER.map((h) =>
    h === "CONI US $/RMB" ? coinHeader : h,
  );
  const row = [
    "USB",
    "2026.10.13",
    "Yiwu",
    supplier,
    code,
    description,
    "FOB",
    coin,
    "1.25",
    "48",
    "12",
    "0.3",
    "0.35",
    cbm,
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
    buffer: Buffer.from(
      xlsxBytes([
        {
          name: "BOOKING",
          cells: colors
            ? [
                [...header, "COLOR ASSORTMENT"],
                [...row, colors],
              ]
            : [header, row],
        },
      ]),
    ),
  };
}

/**
 * Sobe a planilha e fecha o booking (fornecedor e data vêm dela). Com
 * `checkSupplierPicker`, confere também a busca do fornecedor (filtra,
 * troca e volta, gravando a cada escolha).
 */
/**
 * Mostra uma linha de tabela paginada (docs/ARQUITETURA.md, tabelas): com os
 * dados dos outros testes da rodada, a linha pode estar noutra página ou
 * escondida por uma busca; a tabela vai à página dela (`TABLE_REVEAL_EVENT`).
 */
export async function revealRow(row: Locator) {
  await row.first().waitFor({ state: "attached" });
  await row.first().dispatchEvent("wellmix:table-reveal", { bubbles: true });
}

/*
 * Família só do teste (E2E_FAMILIES, playwright.config.ts; códigos 901000000,
 * 902000000…): a consulta é do Supplier e da família do book (dono,
 * 07/12/2026; docs/SUPPLIER_REQUESTS.md, "Consulta conjunta"), e o item de um
 * teste entraria na consulta aberta de outro, com o mesmo Supplier de
 * demonstração. Mesma família durante o teste inteiro, outra no próximo.
 */
/*
 * A conta de quais famílias já saíram fica num arquivo ao lado dos dados do
 * servidor do E2E (`.data-e2e`, apagado a cada rodada), e não na memória do
 * processo dos testes: o Playwright reinicia esse processo depois de
 * qualquer falha, a conta voltava para a primeira família e os testes
 * seguintes caíam na consulta aberta de um teste anterior (18/12/2026: uma
 * falha no caminho principal derrubava outros três testes adiante). Sem a
 * pasta (servidor de fora, E2E_REUSE), vale a memória, como antes.
 */
// E2E_DATA_DIR: a pasta do servidor desta rodada, quando a suíte roda em
// partes ao mesmo tempo (um servidor e uma pasta por parte).
// `resolve`, e não `join`: a pasta pode vir com o endereço completo, e o
// `join` a procurava dentro do projeto, não achava e voltava à memória.
const FAMILY_FILE = resolve(
  process.cwd(),
  process.env.E2E_DATA_DIR ?? ".data-e2e",
  "e2e-families.json",
);
const FAMILY_COUNT = 99;
const testFamilies = new Map<string, string>();
function loadFamilies() {
  try {
    const saved = JSON.parse(readFileSync(FAMILY_FILE, "utf8")) as Record<
      string,
      string
    >;
    for (const [id, code] of Object.entries(saved))
      if (!testFamilies.has(id)) testFamilies.set(id, code);
  } catch {
    // Primeira família da rodada (ou sem a pasta): nada gravado ainda.
  }
}
export function testFamily(): string {
  const id = test.info().testId;
  loadFamilies();
  let code = testFamilies.get(id);
  if (!code) {
    const n = (testFamilies.size % FAMILY_COUNT) + 1;
    code = `9${String(n).padStart(2, "0")}000000`;
    testFamilies.set(id, code);
    if (existsSync(dirname(FAMILY_FILE)))
      writeFileSync(
        FAMILY_FILE,
        JSON.stringify(Object.fromEntries(testFamilies)),
      );
  }
  return code;
}

export async function importAndClose(
  page: Page,
  file: ReturnType<typeof bookingSheet>,
  supplierName: string,
  {
    checkSupplierPicker = false,
    family,
  }: {
    checkSupplierPicker?: boolean;
    /** Família da capa; `testFamily()` isola a consulta conjunta do teste. */
    family?: string;
    /** Sem efeito desde 04/12/2026: o nome é sempre digitado. */
    typeSupplier?: boolean;
  } = {},
) {
  await page.goto("/app/booking/import");
  await page
    .locator("[data-booking-import-form] input[type=file]")
    .setInputFiles(file);
  await fillBookMeta(page);
  // O Supplier do book digitado (o "Fornecedor" da Seleção de itens; dono,
  // 25/11/2026). Sempre: o campo Supplier do book só lista Supplier/Trading
  // (dono, 04/12/2026), e o fornecedor de demonstração (cadastro antigo de
  // Fornecedor, com login) vira o Supplier pelo nome digitado na importação.
  await page.locator("[data-book-supplier-name]").fill(supplierName);
  await page.click("[data-booking-import-submit]");
  await page.waitForURL(/\/app\/booking\/lots\/[^/?]+\?created=1/);
  // A etapa chama-se Book (dono, 13/11/2026; antes "Booking"): o título, a
  // caixa de dados, o botão de fechar e o menu ("Books", no bloco Produto
  // novo desde 14/11/2026, docs/FLOW_MENU.md).
  await expect(
    page.getByRole("heading", { name: /^Book nº \d+/ }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Fechar o book" }),
  ).toBeVisible();
  await expect(
    // O item pode vir com o balão do que espera o login ("Book 1 esperando
    // ação"; dono, 07/12/2026, "Balões do menu").
    page.getByRole("link", { name: /^Books?(?: \d|$)/ }).first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /booking/i })).toHaveCount(0);
  // Na caixa "Dados do book" (dono, 13/11/2026): quem fabrica é a
  // Fábrica (antes "Fornecedor") e para quem vão as solicitações é o
  // Fornecedor (antes "Responsável pelo booking").
  const data = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Dados do book" }) })
    .first();
  await expect(
    data.getByText("Fábrica", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    data.getByText("Fornecedor", { exact: true }).first(),
  ).toBeVisible();
  await expect(data).not.toContainText(/Responsável pelo book/);
  // Primeira linha da caixa (dono, 13/11/2026): o Fornecedor (dono do book) à
  // esquerda e a Fábrica à direita, lado a lado.
  const labels = data.locator("dt");
  await expect(labels.nth(0)).toHaveText("Fornecedor");
  await expect(labels.nth(1)).toHaveText("Fábrica");
  const ownerLabel = (await labels.nth(0).boundingBox())!;
  const factoryLabel = (await labels.nth(1).boundingBox())!;
  expect(ownerLabel.x).toBeLessThan(factoryLabel.x);
  expect(Math.abs(ownerLabel.y - factoryLabel.y)).toBeLessThan(2);
  // Fornecedor do cadastro (tem login): nenhum aviso de "sem acesso".
  await expect(page.locator("[data-supplier-no-login]")).toHaveCount(0);
  const combo = page.locator(
    "[data-booking-lot-supplier] input[role=combobox]",
  );
  await expect(combo).toHaveValue(new RegExp(supplierName));
  if (checkSupplierPicker) {
    // Fornecedor com busca: digitar filtra a lista até sobrar o que se quer.
    await combo.click();
    await combo.fill(
      supplierName.toLowerCase().split(" ").slice(0, 2).join(" "),
    );
    const options = page.locator("[data-booking-lot-supplier] [role=option]");
    await expect(options.first()).toContainText(supplierName);
    await combo.fill("zzz-nada-casa");
    await expect(options).toHaveCount(0);
    await combo.press("Escape");
    await expect(combo).toHaveValue(new RegExp(supplierName));
    // A busca só lista as Factory (dono, 04/12/2026); a fábrica de
    // demonstração (cadastro antigo de Fornecedor) aparece por ser a atual
    // (sem "trocar e voltar": fora da lista, não voltaria).
  }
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
  await setBookFamily(page, family);
  await page.click("[data-booking-lot-close-submit]");
  await page.waitForURL(/[?&]closed=1/);
  await expect(page.locator("[data-booking-item-analysis]")).toHaveCount(1);
}

/**
 * Família do produto na capa do book (dono, 26/11/2026): o book só fecha
 * com ela. Escolhe a de utilidades da demonstração e grava.
 */
export async function setBookFamily(page: Page, code = "20000000") {
  await page.locator("select[data-book-family]").selectOption(code);
  // Linha de produto (dono, 17/12/2026): sem a lista do Sankhya no modo
  // memória, o código e o nome digitados.
  const lineCode = page.locator("[data-book-line-code]");
  if ((await lineCode.count()) && !(await lineCode.inputValue())) {
    await lineCode.fill("1");
    await page.locator("[data-book-line-name]").fill("LINHA TESTE");
  }
  await page.locator("[data-book-family-save]").click();
  await page.waitForURL(/[?&]family=1/);
  await expect(page.locator("select[data-book-family]")).toHaveValue(code);
  await ensureBookSupplier(page);
}

/**
 * Supplier do book (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md): o book só
 * fecha com ele. Book sem Supplier: escolhe na busca do campo (só
 * Supplier/Trading) o de mesmo nome da fábrica da planilha. O fornecedor de
 * demonstração é um cadastro antigo de Fornecedor e não aparece na busca:
 * os testes o põem como Supplier pelo nome digitado na importação
 * (`importAndClose`, `fillBookMeta(page, type, supplier)`).
 */
export async function ensureBookSupplier(page: Page) {
  if (!(await page.locator('[data-book-supplier-gap="no_supplier"]').count()))
    return;
  // O campo mostra "Nome · código · cidade"; a busca vai pelo nome.
  const factory = (
    await page
      .locator("[data-booking-lot-supplier] input[role=combobox]")
      .inputValue()
  )
    .split(" · ")[0]
    .trim();
  const combo = page.locator("[data-booking-lot-partner] input[role=combobox]");
  await combo.click();
  await combo.fill(factory);
  await page
    .locator("[data-booking-lot-partner] [role=option]")
    .filter({ hasText: factory })
    .first()
    .click();
  await expect(
    page.locator('[data-booking-lot-partner] [data-booking-row-note="saved"]'),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.locator('[data-book-supplier-gap="no_supplier"]'),
  ).toHaveCount(0);
}

/**
 * "Escolher" na linha do item (Seleção de itens): o botão marca o vencedor e
 * recolhe os demais. Com a linha recolhida, abre "Rever opções" antes.
 */
export async function chooseItem(page: Page, hasText: string) {
  const row = page.locator("[data-selection-item]", { hasText });
  if (!(await row.isVisible()))
    await page
      .locator(
        "[data-selection-winner-bar] label:has(input[data-selection-review])",
      )
      .click();
  await row.locator("[data-selection-choose-button]").click();
  await expect(row.locator("input[data-selection-choose]")).toBeChecked();
}

/**
 * Seleção de itens (docs/SUPPLIER_REQUESTS.md): a busca pela marca traz os
 * dois itens; agrupa, escolhe `chosen` (código) com `alternative` de
 * alternativa e grava: no book da Wellmix, a cotação ao fornecedor do
 * escolhido abre na hora. Devolve o endereço da solicitação (sem a busca).
 *
 * Com `cartons` (caixas master de 48 peças, a da planilha de teste), a
 * quantidade é digitada em "Total de caixas": confere que "Quantidade
 * (peças)" acompanha (é ela que a escolha grava).
 */
export async function selectAndOpenSupplierRequest(
  page: Page,
  tag: string,
  chosen: string,
  alternative: string,
  needs: string,
  { cartons = null as number | null } = {},
) {
  await page.goto(`/app/booking/selection?q=${encodeURIComponent(tag)}`);
  await expect(page.locator("[data-selection-item]")).toHaveCount(2);
  // A aba Itens só agrupa; a solicitação abre no grupo (aba Seleção).
  await page.locator("input[data-basket-all]").check();
  await page.click("[data-selection-group]");
  await page.waitForURL(/tab=selection&ids=/);
  await expect(page.locator("[data-selection-item]")).toHaveCount(2);
  await chooseItem(page, chosen);
  // Sem a coluna "Alternativa" (dono, 13/11/2026): só se escolhe o ganhador
  // e "Foto" vem logo depois de "Escolher". O outro item do grupo continua
  // indo como alternativa da solicitação (quem chama confere mais adiante).
  await expect(
    page.locator("[data-selection-item]", { hasText: alternative }),
  ).toHaveCount(1);
  await expect(page.locator("input[data-selection-alternative]")).toHaveCount(
    0,
  );
  await expect(page.locator('input[name="alternatives"]')).toHaveCount(0);
  const heads = page.locator("table[data-selection-items] thead th");
  await expect(heads.nth(1)).toContainText("Escolher");
  await expect(heads.nth(2)).toContainText("Foto");
  await expect(
    page.locator("table[data-selection-items] thead"),
  ).not.toContainText("Alternativa");
  // Cada linha tem as mesmas colunas do cabeçalho (nenhuma célula sobrando).
  const columns = await heads.count();
  await expect(
    page.locator("[data-selection-item]").first().locator("td"),
  ).toHaveCount(columns);
  await page.fill("[data-selection-needs]", needs);
  // Sem programação de compra, "Quantidade (peças)" é a quantidade da
  // escolha (dono, 13/11/2026): digitar as caixas calcula as peças.
  const pieces = cartons === null ? null : String(cartons * 48);
  if (cartons !== null) {
    await page.locator("[data-generate-total]").fill(String(cartons));
    await expect(page.locator("[data-selection-quantity]")).toHaveValue(
      pieces!,
    );
  }
  // "Gravar escolha" no book subido pela Wellmix abre a cotação na hora
  // (dono, 26/11/2026; docs/SUPPLIER_REQUESTS.md, "Embalagens e
  // variações"): item sem variação e sem embalagem nova é uma combinação só,
  // uma cotação, direto com o Supplier do book (sem os Blocos Sugeridos).
  await page.click("[data-selection-submit]");
  // Recém-aberta, a solicitação abre na tela do produto (view=item).
  await page.waitForURL(/\/app\/supplier-requests\/[^/?]+\?.*created=1/);
  return page.url().split("?")[0];
}

/**
 * Tela do produto: abre todas as seções e mostra todas as abas (a tela
 * lembra as seções abertas e a aba, e volta igual depois de cada salvamento).
 */
export async function gotoProduct(page: Page, id: string) {
  await page.goto(`/app/products/${id}`);
  const folds = page.locator("details[data-fold-section]");
  await expect(folds.first()).toBeAttached();
  await page.waitForLoadState("networkidle");
  await folds.evaluateAll((els) =>
    els.forEach((el) => ((el as HTMLDetailsElement).open = true)),
  );
  // Abas da ficha (dono, 29/11/2026): o teste enxerga todos os temas de uma
  // vez, como na página comprida de antes.
  await page
    .locator("[data-tab-panel]")
    .evaluateAll((els) =>
      els.forEach((el) => ((el as HTMLElement).hidden = false)),
    );
}

/**
 * Preenche, um por vez, os itens pendentes que o usuário logado pode
 * preencher nas telas dos passos do pedido (as dos marcos em andamento;
 * aprovação: aprova). `values` dá o número por trecho do rótulo (ex.:
 * peso). Para quando não sobra nenhum ou no `limit`.
 */
export async function fillMyRequirements(
  page: Page,
  orderUrl: string,
  values: Record<string, string> = {},
  limit = 12,
) {
  // O formulário "Excluir" de um anexo enviado não é um requisito a
  // preencher, nem o Editar e o Limpar do "Já feito" (dono, 17/12/2026): só
  // os formulários das ações abertas.
  const formsOf = (p: Page) =>
    p.locator(
      '[data-step-actions] [data-step-action="open"] form:has(input[name=requirementId]):not([data-requirement-clear])',
    );
  for (let guard = 0; guard < limit; guard++) {
    let found = false;
    search: for (const step of await orderStepHrefs(page, orderUrl, true))
      for (const href of await stepPages(page, step)) {
        await page.goto(href);
        if (await formsOf(page).count()) {
          found = true;
          break search;
        }
      }
    if (!found) return;
    const form = formsOf(page).first();
    const file = form.locator("input[type=file]");
    const number = form.locator("input[type=number]");
    const amount = form.locator("[data-money=amount]");
    const date = form.locator("input[type=date]");
    const text = form.locator("textarea[name=value]");
    // valor específico por rótulo (ex.: peso)
    const row = form.locator("xpath=ancestor::li[1]");
    const label =
      (await row.locator("span.font-medium").first().textContent()) ?? "";
    if (await file.count()) {
      // Foto e arquivo enviam sozinhos ao escolher (sem botão Enviar).
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST"),
        file.setInputFiles(
          (await file.getAttribute("accept"))?.includes("image") ? png : pdf,
        ),
      ]);
      await page.waitForLoadState("networkidle");
      if (page.url().includes("error=")) {
        const alert = await page.locator("main").innerText();
        throw new Error(
          `Falha ao enviar "${label}": ${page.url()}\n${alert.slice(0, 400)}`,
        );
      }
      continue;
    } else if (await amount.count()) {
      // Custos: moeda + valor (o símbolo vem da moeda escolhida).
      await form.locator("select[name=currency]").selectOption("BRL");
      await amount.fill("1.234,56");
    } else if (await number.count()) {
      const key = Object.keys(values).find((k) =>
        label.toLowerCase().includes(k.toLowerCase()),
      );
      await number.fill(key ? values[key] : "10");
    } else if (await date.count()) {
      await date.fill("2026-10-15");
    } else if (await text.count()) {
      await text.fill("ok");
    }
    await form.locator("button[type=submit]").first().click();
    await page.waitForLoadState("networkidle");
    if (page.url().includes("error=")) {
      const alert = await page.locator("main").innerText();
      throw new Error(
        `Falha ao enviar "${label}": ${page.url()}\n${alert.slice(0, 400)}`,
      );
    }
  }
}

/**
 * Aprovações do mapa no fim dos marcos (docs/MILESTONES.md): o login (com a
 * ação, ou o administrador) aprova cada item pelo rótulo, na tela do passo.
 */
export async function approveMilestoneRows(
  page: Page,
  orderUrl: string,
  labels: RegExp[],
) {
  for (const label of labels) {
    const row = await findStepItem(page, orderUrl, label);
    await expect(row).toHaveAttribute("data-step-action", "open");
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST"),
      row.locator("form button[type=submit]").first().click(),
    ]);
    await page.waitForLoadState("networkidle");
    expect(page.url()).not.toContain("error=");
  }
}

/**
 * País de origem e Família da Nova solicitação (Wellmix vendendo ao
 * cliente; docs/ORDER_TERMS.md): a busca de produto só abre depois deles.
 */
export async function chooseOrderOrigin(
  page: Page,
  country = "CHINA",
  family = "10000000",
) {
  const terms = page.locator("[data-order-terms]");
  const countrySelect = terms.locator("[data-order-terms-country]");
  await expect(
    countrySelect.locator(`option[value="${country}"]`),
  ).toBeAttached();
  await countrySelect.selectOption(country);
  const groupSelect = terms.locator("[data-order-terms-group]");
  await expect(groupSelect.locator(`option[value="${family}"]`)).toBeAttached();
  await groupSelect.selectOption(family);
}

/**
 * Condições do pedido (docs/ORDER_TERMS.md): TS (o único liberado), formato
 * de venda (e o nível, no Wellmix), transportador, re-despacho Sim/Não,
 * país e família. O aviso "sem devoluções" é do cliente, na confirmação.
 */
export async function fillOrderTerms(
  page: Page,
  options: {
    format?: "wd" | "wellmix";
    tier?: string;
    redispatch?: "yes" | "no";
    /** Quem chama o transportador (16/11/2026); padrão: a Wellmix. */
    caller?: "customer" | "wellmix";
    country?: string;
    family?: string;
    /**
     * Tipo de operação já marcado: TS (Encomendas e a tela TS - Trading
     * Sales) ou Venda (a tela Venda - Encomenda; docs/REQUEST_SCREENS.md).
     */
    operation?: "ts" | "sale";
    /** Forma de pagamento pelo nome; padrão: a primeira ativa. */
    paymentPlan?: string;
  } = {},
) {
  const terms = page.locator("[data-order-terms]");
  await expect(
    terms.locator(
      `[data-order-terms-operation-option="${options.operation ?? "ts"}"]`,
    ),
  ).toBeChecked();
  await terms
    .locator(`[data-order-terms-format-option="${options.format ?? "wd"}"]`)
    .check();
  if ((options.format ?? "wd") === "wellmix")
    await terms
      .locator("[data-order-terms-tier]")
      .selectOption(options.tier ?? "pleno");
  await terms
    .locator(
      `[data-order-terms-redispatch-option="${options.redispatch ?? "no"}"]`,
    )
    .check();
  const caller = options.caller ?? "wellmix";
  await terms
    .locator(`[data-order-terms-carrier-caller-option="${caller}"]`)
    .check();
  // A Wellmix chama: escolhe a transportadora (e a do re-despacho, com Sim);
  // o cliente chama: ele informa as dele na confirmação.
  if (caller === "wellmix") {
    await terms
      .locator("[data-order-terms-carrier]")
      .selectOption("portal:transportador");
    if (options.redispatch === "yes")
      await terms
        .locator("[data-order-terms-redispatch-carrier]")
        .selectOption("portal:transportador");
  }
  // Forma de pagamento (obrigatória; dono, 16/11/2026): a 1ª da lista, salvo
  // outra pedida pelo nome.
  const plan = terms.locator("[data-order-terms-payment-plan]");
  const planValue = options.paymentPlan
    ? await plan
        .locator("option", { hasText: options.paymentPlan })
        .first()
        .getAttribute("value")
    : await plan
        .locator("option:not([disabled])")
        .first()
        .getAttribute("value");
  await plan.selectOption(planValue!);
  await chooseOrderOrigin(page, options.country, options.family);
}

/**
 * Condições do pedido completas se recolhem num resumo (dono, 19/11/2026):
 * "Editar" abre o bloco de novo para mexer nos campos. Dois quadros (dono,
 * 21/11/2026): Condições do pedido e Entrega, cada um com o seu "Editar";
 * abre os dois.
 */
export async function editOrderTerms(page: Page) {
  // Um quadro por vez, esperando ele abrir antes do próximo: clicar de novo
  // antes de a tela reagir fechava o quadro que acabou de abrir.
  const toggles = page.locator("[data-order-terms-toggle]");
  const total = await toggles.count();
  for (let i = 0; i < total; i++) {
    const toggle = toggles.nth(i);
    if ((await toggle.getAttribute("data-order-terms-toggle")) === "edit")
      await toggle.click();
    await expect(toggle).toHaveAttribute("data-order-terms-toggle", "collapse");
  }
  for (const body of await page.locator("[data-order-terms-body]").all())
    await expect(body).toBeVisible();
}

/** O login do cliente com acesso (obrigatório na venda pela Wellmix). */
export async function chooseCustomerLogin(page: Page, email: string) {
  // Venda da Wellmix ao cliente (dono, 18/11/2026): o login não se escolhe
  // mais; a solicitação vai para todos os logins do cliente.
  const all = page.locator("[data-request-people] [data-request-access-all]");
  if (await all.count()) {
    await expect(all).toHaveValue(/\(\d+\)/);
    return;
  }
  const access = page.locator(
    '[data-request-people] select[name="requestedForUserId"]',
  );
  await expect(access).toBeEnabled();
  const value = await access
    .locator("option", { hasText: email })
    .getAttribute("value");
  await access.selectOption(value!);
}

/** O cliente confirma o pedido (aviso "sem devoluções" e, com re-despacho, o CNPJ). */
export async function confirmAsCustomer(
  page: Page,
  requestId: string,
  redispatch?: { cnpj: string; name: string },
  /** Quem chama = Cliente: a transportadora do pedido. */
  carrier?: { cnpj: string; name: string },
) {
  await page.goto(`/app/requests/${requestId}`);
  const card = page.locator("[data-customer-confirm]");
  await expect(card).toBeVisible();
  for (const [block, data, field] of [
    ["carrier", carrier, "mainCarrierName"],
    ["redispatch", redispatch, "carrierName"],
  ] as const) {
    if (!data) continue;
    const box = card.locator(`[data-customer-confirm-${block}]`);
    await box.locator("[data-customer-confirm-cnpj]").fill(data.cnpj);
    await box.locator("[data-customer-confirm-lookup]").click();
    // Modo memória: sem a consulta do CNPJ, o nome se digita.
    await box.locator(`input[name="${field}"]`).fill(data.name);
  }
  await card.locator("[data-customer-confirm-accept]").check();
  await card
    .getByRole("button", { name: /confirmar pedido|confirm order/i })
    .click();
  await page.waitForURL(/[?&]confirmed=1/);
}

/** Os contatos do cliente (bloco "Cliente"), quando o portal os pede. */
export async function fillCustomerContacts(page: Page, prefix = "cliente") {
  const block = page.locator("[data-customer-contacts]");
  await expect(block).toHaveAttribute(
    "data-customer-contacts",
    /^(blind|known|edit)$/,
  );
  // Já atualizados pelo portal: "Editar" abre os campos.
  if ((await block.getAttribute("data-customer-contacts")) === "known")
    await block.locator("[data-customer-contacts-edit]").click();
  for (const [i, role] of [
    "partner",
    "buyer",
    "finance",
    "logistics",
  ].entries()) {
    await block
      .locator(`input[name="contact.${role}.phone"]`)
      .fill(`(47) 99999-000${i + 1}`);
    await block
      .locator(`input[name="contact.${role}.email"]`)
      .fill(`${role}@${prefix}.com`);
  }
}

/**
 * Reposição pelo "+ Adicionar" (dono, 16/11/2026; docs/REQUEST_SCREENS.md,
 * seção 7): o botão da fila abre a tela Venda como compra para estoque. Abre
 * a reposição de um produto do catálogo (a busca e o total de caixas) e
 * devolve o id da solicitação, que a fila de Reposição mostra.
 */
export async function openReplenishment(
  page: Page,
  search: string,
  total: string,
): Promise<string> {
  await page.goto("/app/replenishment");
  await page.locator("[data-replenishment-add]").click();
  await page.waitForURL(/\/app\/new-request\/sale\?from=replenishment$/);
  const row = page.locator('[data-request-item="0"]');
  const picker = row.locator('[data-product-picker="catalog"]');
  await picker.locator("[data-product-picker-input]").fill(search);
  const option = picker.locator("[data-product-picker-option]").first();
  await expect(option).toBeVisible();
  await option.click();
  await expect(row.locator('[role="status"]').first()).toBeVisible();
  await row
    .locator("[data-rounds-generator] [data-generate-total]")
    .fill(total);
  // Produto sem peças por caixa master: as caixas não viram peças, e a
  // quantidade (peças) é digitada.
  const pieces = row.locator("[data-selection-quantity]");
  if (!(await pieces.inputValue())) await pieces.fill(total);
  await sendRequest(page);
  await page.waitForURL(/\/app\/replenishment\?opened=/);
  return new URL(page.url()).searchParams.get("opened")!;
}

/**
 * O bloco da Estratégia de compra (fornecedor e família; dono, 23/12/2026)
 * com a reposição do produto: abre a tela dele e deixa na cotação só o
 * produto, numa programação só, com `cartons` caixas ou um container cheio (as reposições de outros
 * testes no mesmo bloco ficam com zero ou desmarcadas).
 */
export async function openStrategyBlock(
  page: Page,
  product: string,
  cartons?: string,
) {
  await page.goto("/app/purchase-strategy");
  const links = page.locator("[data-strategy-block-link] a[data-item-name]");
  await expect(links.first()).toBeVisible();
  const hrefs = await links.evaluateAll((list) =>
    list.map((a) => a.getAttribute("href")!),
  );
  const row = page.locator("[data-strategy-block-row]", { hasText: product });
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.locator("[data-strategy-block]")).toBeVisible();
    if (await row.count()) break;
  }
  await expect(row).toHaveCount(1);
  // A última programação em que o produto tem quantidade.
  const cells = row.locator("[data-strategy-block-cell]");
  let column = -1;
  for (let i = 0; i < (await cells.count()); i++)
    if ((await cells.nth(i).inputValue()) !== "0")
      column = Number(
        (await cells.nth(i).getAttribute("data-strategy-block-cell"))!.split(
          ":",
        )[1],
      );
  expect(column).toBeGreaterThanOrEqual(0);
  const heads = page.locator("[data-strategy-block-column]");
  for (let i = 0; i < (await heads.count()); i++)
    if (i !== column)
      await heads.nth(i).locator('input[type="checkbox"]').uncheck();
  const own = await row.locator("[data-strategy-block-cell]").inputValue();
  const others = page.locator(`[data-strategy-block-cell$=":${column}"]`);
  for (let i = 0; i < (await others.count()); i++)
    await others.nth(i).fill("0");
  // Sem o número de caixas: 99% de um container (com caixa e CBM), ou o que
  // já está (sem eles, o produto fica fora da conta).
  const share = row.locator("[data-strategy-block-share]");
  if (cartons) await row.locator("[data-strategy-block-cell]").fill(cartons);
  else if (await share.count()) await share.fill("99");
  else await row.locator("[data-strategy-block-cell]").fill(own);
  return row;
}

/** Abre a cotação do bloco e devolve o id dela. */
export async function sendStrategyBlock(page: Page): Promise<string> {
  await clickPastOccupancyGate(
    page,
    page.locator("[data-strategy-block-send]"),
  );
  await page.waitForURL(/\/app\/purchase-strategy\/sends\/[^/?]+\?done=1/);
  return (await page
    .locator("[data-strategy-send-quote]")
    .getAttribute("data-strategy-send-quote"))!;
}

/**
 * "Enviar" da Nova solicitação (TS e Venda) com a trava da ocupação dos
 * containers (dono, 07/12/2026): com todos os containers de 98% a 100%, o
 * aviso abre e o teste segue pelo "Enviar assim mesmo". Abaixo de 98% o
 * modal não tem esse botão, e o teste para aqui.
 */
export async function sendRequest(page: Page) {
  await page.getByRole("button", { name: /^(Enviar|Send)$/ }).click();
  const dialog = page.locator("[data-occupancy-gate-dialog]");
  if (!(await dialog.isVisible())) return;
  // Abaixo de 98%: falha já, com o que o modal diz (quantidade do teste).
  if ((await dialog.getAttribute("data-occupancy-gate-dialog")) === "blocked")
    throw new Error(`Ocupação abaixo de 98%: ${await dialog.innerText()}`);
  await dialog.locator("[data-occupancy-send-anyway]").click();
}

/**
 * Pedido da consulta (docs/INQUIRY_ORDER.md, seção 14): põe na linha a
 * quantidade de caixas inteiras que enche ~99% do 40HC de referência (68 m³),
 * pela conta da própria tabela (CBM ÷ caixas, peças ÷ caixas), e espera a
 * composição. O "Criar pedido" passa depois com `clickPastOccupancyGate`.
 */
export async function fillInquiryOrderContainer(page: Page, lineId: string) {
  const line = page.locator(`[data-inquiry-order-line="${lineId}"]`);
  const qty = line.locator("[data-inquiry-order-qty]");
  const number = (text: string) =>
    Number(
      text
        .replace(/[^\d,.-]/g, "")
        .replace(/\./g, "")
        .replace(",", "."),
    );
  const pieces = Number(await qty.inputValue());
  const cartons = number(
    await line.locator("[data-inquiry-order-cartons]").innerText(),
  );
  const cbm = number(
    await line.locator("[data-inquiry-order-cbm]").innerText(),
  );
  const perCarton = pieces / cartons;
  const target = Math.floor((68 * 0.99) / (cbm / cartons));
  await qty.fill(String(Math.round(target * perCarton)));
  await expect(
    page.locator(
      '[data-inquiry-order-composition] [data-container-composition="ready"]',
    ),
  ).toBeVisible();
}

/**
 * Clica num botão com a trava de ocupação (o "Criar pedido" da consulta) e,
 * de 98% a 100%, passa pelo modal com o "Criar assim mesmo"; abaixo de 98%,
 * falha com o que o modal diz.
 */
export async function clickPastOccupancyGate(page: Page, button: Locator) {
  await button.click();
  const dialog = page.locator("[data-occupancy-gate-dialog]");
  const shown = await dialog
    .waitFor({ state: "visible", timeout: 3_000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;
  if ((await dialog.getAttribute("data-occupancy-gate-dialog")) === "blocked")
    throw new Error(`Ocupação abaixo de 98%: ${await dialog.innerText()}`);
  await dialog.locator("[data-occupancy-send-anyway]").click();
}

/**
 * Depois de "Enviar" uma solicitação de um produto só: a tela cai na página
 * da solicitação (nível do pedido; docs/ORDER_LEVEL_LISTS.md). Devolve o id
 * do produto e, com `open`, abre a tela dele (o que os testes conferem).
 */
export async function createdRequestId(
  page: Page,
  { open = true }: { open?: boolean } = {},
): Promise<string> {
  await page.waitForURL(/\/app\/requests\/batch\/[^/?]+\?created=1/);
  const id = (await page
    .locator("[data-batch-item]")
    .first()
    .getAttribute("data-batch-item"))!;
  if (open) await page.goto(`/app/requests/${id}`);
  return id;
}

/**
 * Ficha técnica de um produto na resposta da cotação (dono, 20/11/2026;
 * docs/PURCHASE_DEMAND.md, "Ficha técnica na cotação"): na primeira vez do
 * par produto × fornecedor, preenche tudo (24 por caixa, 60 × 40 × 35 cm,
 * 0,45 kg por peça, 12,5 kg a caixa, vidro do catálogo, JR-01); quem já
 * vendeu marca "Confirmo os dados deste produto". Sem a ficha (já
 * confirmada), nada. O inner não é dele (exigência do cliente, travada).
 */
export async function fillQuoteSheet(form: Locator, productId: string) {
  if (!(await form.locator(`[data-quote-sheet="${productId}"]`).count()))
    return;
  const field = (key: string) =>
    form.locator(`[data-sheet-field="${productId}.${key}"]`);
  // O inner não é dele (exigência do cliente, travada); "Sem peso" desmarcado.
  const noCode = form.locator(`[data-sheet-no-code="${productId}"]`);
  if (await noCode.isChecked()) await noCode.uncheck();
  const noWeight = form.locator(`[data-sheet-gross-unknown="${productId}"]`);
  if (await noWeight.isChecked()) await noWeight.uncheck();
  for (const [key, value] of [
    ["masterBoxQty", "24"],
    ["boxLengthCm", "60"],
    ["boxWidthCm", "40"],
    ["boxHeightCm", "35"],
    ["cbm", ""],
    ["netWeightKg", "0,45"],
    ["grossWeightBoxKg", "12,5"],
    ["factoryItemCode", "JR-01"],
  ] as const)
    await field(key).fill(value);
  // Material só pelo catálogo (dono, 21/11/2026): busca e escolhe "Vidro".
  const chip = form.locator(
    `[data-material-picker="${productId}.material"] [data-material-chip="mat-vidro"]`,
  );
  if (!(await chip.count())) {
    await field("material").fill("vidro");
    await form
      .locator(
        `[data-material-options="${productId}.material"] [data-material-option="mat-vidro"]`,
      )
      .click();
  }
  await expect(chip).toBeVisible();
  const confirm = form.locator(`[data-sheet-confirm="${productId}"]`);
  if (await confirm.count()) await confirm.check();
}

/**
 * Importar book: nº da loja e nome do supplier (abertos) e o Tipo de item,
 * obrigatório (dono, 23 e 24/11/2026; docs/BOOKING.md, "Dinâmica dos books").
 */
export async function fillBookMeta(
  page: Page,
  itemType = "Teste E2E",
  supplierName?: string,
) {
  // FOB ou EXW (dono, 24/11/2026): FOB, como as planilhas dos testes.
  await page.locator("[data-book-incoterm]").selectOption("FOB");
  await page.locator("[data-book-store-number]").fill("A 154678");
  // A Fábrica fica em branco: vale a da planilha (digitada diferente, as
  // linhas divergem e o book não fecha; coberto em book-work.spec.ts).
  await page.locator("[data-book-item-type]").fill(itemType);
  if (supplierName)
    await page.locator("[data-book-supplier-name]").fill(supplierName);
}

/** O pedido na tela do passo Inspeção (onde fica o relatório por produto). */
const inspectionStepOf = (orderUrl: string) =>
  `/app/flow/production/inspection/${new URL(orderUrl, "http://x").pathname
    .split("/")
    .pop()}`;

/** Um vídeo curto de mentira (o portal só confere o tipo). */
export const mp4 = {
  name: "produto.mp4",
  mimeType: "video/mp4",
  buffer: Buffer.from([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50]),
};

/**
 * Os dados de um produto na tela dele: os do mapa iguais ao portal (sem o
 * alerta dos 5%), o resto padrão, com o bruto acima do líquido.
 */
async function fillProductData(page: Page) {
  const inputs = page.locator(
    "[data-inspection-data] input[data-tolerance], [data-inspection-measures] input",
  );
  const list = await inputs.evaluateAll((els) =>
    els.map((el) => ({
      name: (el as HTMLInputElement).name,
      system: (el as HTMLInputElement).dataset.system ?? "",
    })),
  );
  const defaults: Record<string, string> = {
    ean13: "7891234567895",
    dun14Master: "17891234567892",
    dun14Inner: "27891234567899",
    masterQty: "12",
    innerQty: "6",
    grossUnitKg: "1.2",
    netUnitKg: "1",
    // Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): a
    // caixa medida na inspeção faz a entrega do caminho principal (2.227
    // caixas) fechar 2 containers 40HC cheios (98% ou mais cada).
    cbmPerCarton: "0.061",
  };
  const values = new Map<string, string>();
  for (const { name, system } of list) {
    const key = name.split("_")[0];
    values.set(name, system || defaults[key] || "10");
  }
  const named = (key: string) => list.find((f) => f.name.startsWith(`${key}_`));
  const gross = named("grossUnitKg");
  const net = named("netUnitKg");
  if (gross && net) {
    const g = Number(values.get(gross.name));
    const n = Number(values.get(net.name));
    if (!(g > n)) {
      if (!gross.system) values.set(gross.name, String(n + 1));
      else values.set(net.name, String(g / 2));
    }
  }
  for (const [name, value] of values)
    await page.locator(`input[name="${name}"]`).fill(value);
}

/**
 * Inspeção pelo mapa (docs/INSPECTION_SHEET.md, seção 10): o fornecedor
 * logado abre cada produto, envia as fotos 1 a 6 que valem e o vídeo,
 * informa os dados e envia para a Wellmix validar.
 */
export async function sendInspectionSheet(page: Page, orderUrl: string) {
  const step = inspectionStepOf(orderUrl);
  await page.goto(step);
  const rows = page.locator("[data-inspection-sheet-row]");
  await expect(rows.first()).toBeVisible();
  const ids = await rows.evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-inspection-sheet-row")!),
  );
  for (const id of ids) {
    await page.goto(`${step}?item=${id}`);
    const product = page.locator(`[data-inspection-product="${id}"]`);
    await expect(product).toBeVisible();
    const slots = await product
      .locator("[data-inspection-add]")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-inspection-add")!),
      );
    for (const slot of slots) {
      const sent = product.locator(
        `[data-inspection-slot="${slot}"] [data-inspection-photo]`,
      );
      if (await sent.count()) continue;
      await product
        .locator(`[data-inspection-add="${slot}"] input[type=file]`)
        .setInputFiles(slot === "video" ? mp4 : png);
      await expect(sent).toHaveCount(1, { timeout: 30_000 });
    }
    await fillProductData(page);
    await product.locator("[data-inspection-product-submit]").click();
    // Conferência cega (dono, 20/12/2026): o fornecedor não vê o portal; o
    // que não bate vai com "Enviar assim mesmo" (o alerta à Wellmix).
    const outOfRange = page.locator(
      '[data-action-form-error="inspection_sheet_out_of_range"]',
    );
    await Promise.race([
      page.waitForURL(/sheetDone=submitted/),
      outOfRange.waitFor({ state: "visible" }),
    ]);
    if (!/sheetDone=submitted/.test(page.url())) {
      await page.locator("[data-inspection-anyway]").first().click();
      await page.waitForURL(/sheetDone=submitted/);
    }
  }
  await page.goto(step);
  for (const id of ids)
    await expect(
      page.locator(`[data-inspection-sheet-row="${id}"]`),
    ).toHaveAttribute("data-inspection-sheet-status", "submitted");
  await sendOrderShippingE2E(page, step);
}

/**
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11): o fornecedor logado informa o local, o porto de origem e as
 * caixas de cada produto (já sugeridas) e envia para a Wellmix.
 */
/**
 * Inspeção parcial (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): menos caixas
 * do que falta acendem o aviso da parcial, mostram quanto as caixas cobrem e
 * pedem a nova data de inspeção; com as caixas de volta, a parcial some. A
 * divisão do pedido em si é conferida no teste de unidade (purchase-order).
 */
async function checkPartialInspection(page: Page, step: string) {
  const card = page.locator("[data-order-shipping-form]");
  const first = card.locator("[data-shipping-cartons]").first();
  if (!(await first.count())) return;
  const full = Number((await first.inputValue()) || "0");
  if (!(full >= 2)) return;
  const key = (await first.getAttribute("data-shipping-cartons"))!;
  // O saldo em caixas acompanha o que se digita (dono, 23/12/2026).
  const balance = card.locator(`[data-shipping-balance="${key}"]`);
  const balancePieces = card.locator(`[data-shipping-balance-pieces="${key}"]`);
  await expect(balance).toHaveText("0");
  await expect(balancePieces).toHaveText("0");
  await expect(
    card.locator(`[data-shipping-order-cartons="${key}"]`),
  ).toHaveText(/\d/);
  // Antes da quantidade da inspeção: as peças do pedido e o que resta.
  for (const col of ["order-pieces", "cartons-left", "pieces-left"])
    await expect(card.locator(`[data-shipping-${col}="${key}"]`)).toHaveText(
      /[1-9]/,
    );
  await first.fill(String(full - 1));
  await expect(balance).toHaveText("1");
  await expect(balancePieces).toHaveText(/[1-9]/);
  await card.locator("[data-shipping-save]").click();
  await page.waitForURL(/shippingDone=/);
  await expect(page.locator("[data-shipping-partial-alert]")).toBeVisible();
  await expect(page.locator(`[data-shipping-pieces="${key}"]`)).toBeVisible();
  // Volta às caixas de todo o pedido: a parcial some.
  await page
    .locator("[data-order-shipping-form] [data-shipping-cartons]")
    .first()
    .fill(String(full));
  await page.locator("[data-order-shipping-form] [data-shipping-save]").click();
  await page.waitForURL(/shippingDone=/);
  await page.goto(`${step}#order-shipping`);
  await expect(page.locator(`[data-shipping-pieces="${key}"]`)).toHaveCount(0);
  await expect(page.locator("[data-shipping-partial-alert]")).toHaveCount(0);
}

export async function sendOrderShippingE2E(
  page: Page,
  step: string,
  options: { keepPage?: boolean } = {},
) {
  // `keepPage`: a tela já está aberta, com um campo preenchido.
  if (!options.keepPage) await page.goto(`${step}#order-shipping`);
  const card = page.locator("[data-order-shipping-form]");
  await expect(card).toBeVisible();
  await checkPartialInspection(page, step);
  const address = card.locator("[data-shipping-address]").first();
  if (!(await address.inputValue())) await address.fill("Fábrica E2E, Ningbo");
  const origin = card.locator("[data-shipping-origin]").first();
  if ((await origin.evaluate((el) => el.tagName)) === "SELECT") {
    const options = await origin
      .locator("option")
      .evaluateAll((els) =>
        els.map((el) => (el as HTMLOptionElement).value).filter(Boolean),
      );
    if (!(await origin.inputValue())) await origin.selectOption(options[0]);
  } else if (!(await origin.inputValue())) await origin.fill("NINGBO");
  // O contato para o agente de carga (dono, 22/12/2026).
  for (const [key, value] of [
    ["name", "Li Wei"],
    ["email", "li.wei@example.com"],
    ["phone", "+86 574 0000"],
  ]) {
    const field = card.locator(`[data-shipping-contact="${key}"]`);
    if ((await field.count()) && !(await field.inputValue()))
      await field.fill(value);
  }
  const cartons = card.locator("[data-shipping-cartons]");
  for (let i = 0; i < (await cartons.count()); i++)
    if (!(await cartons.nth(i).inputValue())) await cartons.nth(i).fill("1");
  // Na amostra, o envio fica no bloco das caixas.
  await page.locator("[data-shipping-submit]").first().click();
  await page.waitForURL(/shippingDone=submitted/);
}

/**
 * O produto no passo Inspeção: o ícone padrão no fim da linha abre a tela
 * só daquele produto; no celular, as evidências ficam uma embaixo da outra,
 * a foto grava na hora sem sair do produto, "Salvar" volta para ele e o
 * valor fora dos 5% acende o alerta na hora. O fornecedor está logado.
 */
export async function checkInspectionProductScreen(
  page: Page,
  orderUrl: string,
) {
  const step = inspectionStepOf(orderUrl);
  const desktop = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.goto(step);
  const rows = page.locator("[data-inspection-sheet-row]");
  await expect(rows.first()).toBeVisible();
  const opens = page.locator("[data-inspection-sheet-open]");
  await expect(opens).toHaveCount(await rows.count());
  await expect(page.locator("[data-inspection-sheet-name]")).toHaveCount(
    await rows.count(),
  );
  const itemId = (await rows
    .first()
    .getAttribute("data-inspection-sheet-row"))!;
  await opens.first().click();
  await page.waitForURL(new RegExp(`[?&]item=${itemId}`));
  const product = page.locator(`[data-inspection-product="${itemId}"]`);
  await expect(product).toBeVisible();
  await expect(rows).toHaveCount(0);
  await expect(product.locator("[data-flow-order-all]")).toHaveAttribute(
    "href",
    new RegExp(`${step}(#|$)`),
  );
  // A foto do book fica no cabeçalho do produto (sem o quadro à parte).
  await expect(product.locator("[data-inspection-book-photo]")).toBeVisible();
  await expect(product.locator("[data-inspection-system]")).toHaveCount(0);

  // Celular em pé: uma evidência embaixo da outra, na largura toda.
  await page.setViewportSize({ width: 390, height: 844 });
  const boxes = await product
    .locator("[data-inspection-product-photos] > [data-inspection-evidence]")
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: Math.round(r.left), top: r.top, width: r.width };
      }),
    );
  expect(boxes.length).toBeGreaterThanOrEqual(5);
  expect(new Set(boxes.map((b) => b.left)).size).toBe(1);
  for (let i = 1; i < boxes.length; i++)
    expect(boxes[i].top).toBeGreaterThan(boxes[i - 1].top);
  expect(boxes[0].width).toBeGreaterThan(280);
  const fields = await product
    .locator("[data-inspection-data] > [data-inspection-evidence]")
    .evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().left)),
    );
  expect(fields.length).toBeGreaterThan(5);
  expect(new Set(fields).size).toBe(1);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);

  // A foto 1 grava na hora e a tela continua no produto.
  await product
    .locator('[data-inspection-add="scale_unpacked"] input[type=file]')
    .setInputFiles(png);
  await expect(
    product.locator(
      '[data-inspection-slot="scale_unpacked"] [data-inspection-photo]',
    ),
  ).toHaveCount(1, { timeout: 30_000 });
  expect(page.url()).toContain(`item=${itemId}`);

  // A regra dos 5% na hora: o código diferente do portal fica vermelho.
  const ean = page.locator(`input[name="ean13_${itemId}"]`);
  const system = (await ean.getAttribute("data-system")) ?? "";
  if (system) {
    await ean.fill("0000000000000");
    await expect(
      page.locator(`[data-tolerance-alert="ean13_${itemId}"]`),
    ).toBeVisible();
    await expect(page.locator("[data-inspection-anyway]")).toBeVisible();
  }
  // Salvar grava e volta para o mesmo produto.
  await ean.fill(system || "7891234567895");
  await page.locator("[data-inspection-product-save]").click();
  await page.waitForURL(/sheetDone=saved/);
  expect(page.url()).toContain(`item=${itemId}`);
  await expect(page.locator(`input[name="ean13_${itemId}"]`)).toHaveValue(
    system || "7891234567895",
  );
  // Incompleto não vai: o aviso aparece e o digitado continua no campo.
  const qty = page.locator(`input[name="masterQty_${itemId}"]`);
  const qtySystem = (await qty.getAttribute("data-system")) || "12";
  await qty.fill(qtySystem);
  await page.locator("[data-inspection-product-submit]").click();
  await expect(
    page.locator(
      '[data-action-form-error="inspection_sheet_product_incomplete"]',
    ),
  ).toBeVisible();
  await expect(qty).toHaveValue(qtySystem);

  // No celular, a lista dos produtos no lugar da tabela; o toque abre.
  await page.goto(step);
  await expect(page.locator("[data-inspection-phone-list]")).toBeVisible();
  await expect(rows.first()).toBeHidden();
  await page.locator(`[data-inspection-phone-row="${itemId}"]`).click();
  await page.waitForURL(new RegExp(`[?&]item=${itemId}`));
  await expect(product).toBeVisible();
  await page.setViewportSize(desktop);
}

/**
 * A Wellmix (logada) valida cada produto enviado: Sim em cada foto, no
 * vídeo e em cada dado, e "Gravar a validação".
 */
export async function approveInspectionSheet(page: Page, orderUrl: string) {
  const step = inspectionStepOf(orderUrl);
  await page.goto(step);
  const ids = await page
    .locator(
      '[data-inspection-sheet-row][data-inspection-sheet-status="submitted"]',
    )
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-inspection-sheet-row")!),
    );
  for (const id of ids) {
    await page.goto(`${step}?item=${id}`);
    const yes = page.locator("[data-evidence-yes]");
    await expect(yes.first()).toBeVisible();
    for (let i = 0; i < (await yes.count()); i++) await yes.nth(i).check();
    await page.locator("[data-inspection-review-save]").click();
    await page.waitForURL(/sheetDone=approved/);
  }
  // Os dados do pedido para o booking: Sim nas caixas de cada produto; o
  // porto de destino é da Wellmix (dono, 23/12/2026).
  await page.goto(`${step}#order-shipping`);
  const yes = page.locator("[data-shipping-yes]");
  if (await yes.count()) {
    // O motivo só aparece com o Não; o local do Supplier não se valida.
    const note = page.locator("[data-shipping-note]");
    await expect(note).toHaveCount(0);
    await page.locator("[data-shipping-no]").first().check();
    await expect(note).toHaveCount(1);
    await expect(
      page.locator("#ship-address [data-shipping-review]"),
    ).toHaveCount(0);
    for (let i = 0; i < (await yes.count()); i++) await yes.nth(i).check();
    await expect(note).toHaveCount(0);
    const destination = page.locator("[data-shipping-destination-input]");
    if (await destination.count())
      await destination.selectOption("Porto de Santos, Brazil");
    await page.locator("[data-shipping-review-save]").click();
    await page.waitForURL(/shippingDone=approved/);
  }
  await page.goto(step);
  await expect(page.locator("[data-inspection-sheet-concluded]")).toBeVisible();
}

/**
 * Abre as entregas (pedidos filhos) de todo pedido pai na lista de Pedidos
 * ou de um passo (dono, 17/12/2026: os filhos abrem pelo botão do pai).
 */
export async function openChildRows(page: Page) {
  await page
    .locator("details[data-children-toggle]")
    .evaluateAll((els) =>
      els.forEach((el) => ((el as HTMLDetailsElement).open = true)),
    );
}

/**
 * Produto novo por foto numa linha do pedido (docs/WANTED_PRODUCTS.md): o
 * caminho do cliente para o que não está no catálogo.
 */
export async function wantedByPhoto(page: Page, index: number, name: string) {
  const row = page.locator(`[data-request-item="${index}"]`);
  await row.locator('[data-product-mode="photo"]').click();
  await row
    .locator(`input[type="file"][name="p${index}.wantedPhotoFile"]`)
    .setInputFiles(png);
  await row.locator("[data-wanted-ai]").waitFor();
  await row.locator(`input[name="p${index}.productName"]`).fill(name);
}

/**
 * Porto de embarque da Pre-order de compra: com fornecedor da China, a lista
 * de busca com os portos das Configurações (dono, 29/12/2026).
 */
export async function pickQuotePort(form: Locator, name: string) {
  const list = form.locator("[data-quote-ports-list]");
  await list.locator('[data-sheet-field="port"]').fill(name);
  await list
    .locator(`[data-material-option="${name.toUpperCase()}, China"]`)
    .click();
}
