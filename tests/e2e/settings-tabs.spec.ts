import { expect, test, type Page } from "./fixtures";
import { login, openSettingsTab } from "./helpers";

/*
 * Configurações (dono, 02/12/2026; docs/SETTINGS.md): a tela em abas por
 * assunto, com um formulário só e um Salvar para todas; Condições de
 * pagamento em Cadastros (conferido em customer-payment.spec.ts) e a Integração
 * Sankhya como item próprio do menu, logo abaixo de Configurações.
 */

const sidebar = (page: Page) =>
  page.locator("[data-sidebar]").filter({ visible: true }).first();
const footerLinks = (page: Page) =>
  sidebar(page).locator("[data-sidebar-footer] [data-nav-link]");
const footerCurrent = (page: Page) =>
  sidebar(page).locator(
    '[data-sidebar-footer] [data-nav-link][aria-current="page"]',
  );
const tab = (page: Page, id: string) =>
  page.locator(`[data-tab-bar] [data-tab="${id}"]`);

test("Configurações em abas: um assunto por aba, um Salvar para todas e o campo inválido de outra aba", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/settings");

  // As sete abas, na ordem; as do Sankhya e o botão das Formas de pagamento
  // saíram desta tela.
  await expect(page.locator("[data-tab-bar] [data-tab]")).toHaveText([
    "Book e Pre-order",
    "Trade Sales e vendas",
    "Pedido e produção",
    "Entrega e containers",
    "Preços e fiscal",
    "IA e marketing",
    "Acesso e manutenção",
  ]);
  await expect(page.locator("[data-settings-tabs]")).toHaveCount(0);
  await expect(page.locator("[data-settings-payment-plans]")).toHaveCount(0);
  await expect(page.locator("[data-auto-replenishment]")).toHaveCount(0);

  // Abre na primeira aba; os campos das outras estão na página, escondidos.
  const invite = page.locator("[data-setting-booking-invite-sla]");
  const whatsapp = page.locator('input[name="financeWhatsapp"]');
  const kitPrice = page.locator('input[name="marketingKitDefaultPrice"]');
  await expect(tab(page, "book")).toHaveAttribute("aria-selected", "true");
  await expect(invite).toBeVisible();
  await expect(whatsapp).toBeHidden();
  await expect(page.locator("form[data-settings-form]")).toHaveCount(1);

  // Preços e fiscal: os campos do formulário e a tabela fiscal (que tem os
  // formulários dela) na mesma aba.
  await tab(page, "precos").click();
  await expect(page.locator('input[name="marginPercent"]')).toBeVisible();
  await expect(page.locator("#fiscal")).toBeVisible();
  await expect(invite).toBeHidden();
  // IA e marketing: o teste da IA; Acesso e manutenção: as contas de
  // demonstração e as ferramentas recolhidas.
  await tab(page, "ia").click();
  await expect(page.locator('select[name="aiMode"]')).toBeVisible();
  await expect(page.locator("#fiscal")).toBeHidden();
  await tab(page, "acesso").click();
  await expect(page.locator("[data-setting-partner-account]")).toBeVisible();
  await expect(page.locator("[data-demo-accounts]")).toBeVisible();
  // E-mail dos avisos (dono, 21/12/2026, D11): nasce desligado, a senha é
  // só escrita (o campo vem vazio) e o teste fica fora do formulário.
  await expect(page.locator("[data-settings-email]")).toBeVisible();
  await expect(page.locator("[data-setting-email-enabled]")).toHaveValue(
    "false",
  );
  await expect(page.locator("[data-setting-email-password]")).toHaveValue("");
  await expect(
    page.locator("form[data-settings-form] [data-email-test]"),
  ).toHaveCount(0);
  await expect(page.locator("[data-email-test]")).toBeVisible();
  // As ferramentas em blocos, à vista (sem quadro recolhido), e sem o bloco
  // "Go-live gradual": o botão do alto da tela basta. O histórico em espera,
  // a cópia do Supabase e as limpezas de teste saíram (21/12/2026, D2 e D3
  // do dono, docs/LIMPEZA_GO_LIVE.md): fica o resumo dos pedidos.
  await expect(
    page.locator("[data-settings-tools] [data-settings-tool]"),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-settings-tool="summaries"] a'),
  ).toBeVisible();
  for (const gone of ["go-live", "supabase", "reset"])
    await expect(page.locator(`a[href="/app/settings/${gone}"]`)).toHaveCount(
      0,
    );
  await expect(page.locator('a[href="/app/settings/phase"]')).toHaveCount(1);
  // A barra do Salvar é a última coisa da aba, abaixo dos quadros com
  // formulário próprio (aqui, as contas de demonstração).
  expect(
    await page.evaluate(() => {
      const bar = document.querySelector("[data-settings-save-bar]")!;
      const panels = [...document.querySelectorAll("[data-tab-panel]")];
      return panels.every(
        (panel) =>
          !!(
            panel.compareDocumentPosition(bar) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ),
      );
    }),
  ).toBe(true);

  // Um Salvar grava o que mudou em abas diferentes.
  const before = {
    whatsapp: await whatsapp.inputValue(),
    kitPrice: await kitPrice.inputValue(),
  };
  await tab(page, "pedido").click();
  await whatsapp.fill("5547999990000");
  await tab(page, "ia").click();
  await kitPrice.fill("123.45");
  await page.locator("[data-settings-save-bar] button[type=submit]").click();
  await page.waitForURL(/\/app\/settings\?ok=1/);
  await expect(page.locator("main")).toContainText(
    /Configurações salvas|salv/i,
  );
  // O botão (fora do formulário) volta ao normal depois de salvar, também
  // quando a tela reabre no mesmo endereço (salvar duas vezes seguidas).
  const save = page.locator("[data-settings-save-bar] button[type=submit]");
  await expect(save).toBeEnabled();
  await expect(save).toHaveAttribute("aria-busy", "false");
  await save.click();
  await expect(save).toBeEnabled();
  await expect(save).toHaveAttribute("aria-busy", "false");
  await expect(page).toHaveURL(/\/app\/settings\?ok=1/);
  // As caixas de uma linha começam na mesma altura (rótulo de duas linhas,
  // dica só num campo): Licença, faturamento e entrega.
  await page.locator('[data-tab-bar] [data-tab="entrega"]').click();
  const tops = await Promise.all(
    ["lpcoNcmPrefixes", "invoiceDays", "deliveryConfirmationMode"].map(
      async (name) =>
        Math.round((await page.locator(`[name="${name}"]`).boundingBox())!.y),
    ),
  );
  expect(new Set(tops).size).toBe(1);
  await page.locator('[data-tab-bar] [data-tab="ia"]').click();
  // A aba aberta é lembrada depois de salvar.
  await expect(tab(page, "ia")).toHaveAttribute("aria-selected", "true");
  await expect(kitPrice).toHaveValue("123.45");
  await expect(whatsapp).toHaveValue("5547999990000");

  // Campo obrigatório vazio numa aba escondida: o envio para, a aba dele
  // abre e o campo recebe o foco (o navegador mostra o aviso).
  await openSettingsTab(page, "book");
  const inviteBefore = await invite.inputValue();
  await invite.fill("");
  await tab(page, "entrega").click();
  await expect(invite).toBeHidden();
  await page.locator("[data-settings-save-bar] button[type=submit]").click();
  await expect(tab(page, "book")).toHaveAttribute("aria-selected", "true");
  await expect(invite).toBeFocused();
  await expect(page).not.toHaveURL(/ok=1/);

  // Volta os valores (o servidor do teste é o mesmo para todos).
  await invite.fill(inviteBefore);
  await tab(page, "pedido").click();
  await whatsapp.fill(before.whatsapp);
  await tab(page, "ia").click();
  await kitPrice.fill(before.kitPrice);
  await page.locator("[data-settings-save-bar] button[type=submit]").click();
  await page.waitForURL(/\/app\/settings\?ok=1/);
  await expect(whatsapp).toHaveValue(before.whatsapp);

  // A âncora de algo dentro de um painel abre a aba dele (aviso da tabela
  // fiscal: /app/settings#fiscal).
  await page.goto("/app/settings#fiscal");
  await expect(tab(page, "precos")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#fiscal")).toBeVisible();
});

test("Integração Sankhya: item próprio do menu, abaixo de Configurações e sem a aba Geral", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/settings");

  // No rodapé do menu: Configurações e, logo abaixo, Integração Sankhya.
  const hrefs = await footerLinks(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-nav-link")),
  );
  const at = hrefs.indexOf("/app/settings");
  expect(at).toBeGreaterThanOrEqual(0);
  expect(hrefs[at + 1]).toBe("/app/settings/sankhya");
  // Em Configurações só o item dela acende.
  await expect(footerCurrent(page)).toHaveCount(1);
  await expect(footerCurrent(page)).toHaveAttribute(
    "data-nav-link",
    "/app/settings",
  );

  const item = sidebar(page).locator(
    '[data-sidebar-footer] [data-nav-link="/app/settings/sankhya"]',
  );
  await expect(item).toHaveText(/Integração Sankhya/);
  await item.click();
  await page.waitForURL(/\/app\/settings\/sankhya$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Integração Sankhya",
  );
  // Só as abas do Sankhya; a aba Geral (que voltava às Configurações) saiu.
  await expect(
    page.locator("[data-settings-tabs] [data-settings-tab]"),
  ).toHaveText([
    "Integração",
    "Carga",
    // Condições de pagamento virou item de Cadastros (dono, 03/12/2026).
    "Processos",
  ]);
  // Limpeza de 03/12/2026: o SQL somente leitura ficou na Integração; os
  // testes (consultas de exemplo, pedido de teste) e a aba Explorar saíram.
  await expect(page.locator("#sql")).toBeAttached();
  await expect(page.locator("#queries")).toHaveCount(0);
  await expect(page.locator('[data-settings-tab="general"]')).toHaveCount(0);
  await expect(
    page.locator('[data-settings-tab="integration"][aria-current="page"]'),
  ).toBeVisible();
  // Só o item do Sankhya acende; Configurações, não.
  await expect(footerCurrent(page)).toHaveCount(1);
  await expect(footerCurrent(page)).toHaveAttribute(
    "data-nav-link",
    "/app/settings/sankhya",
  );

  // As outras abas seguem nos endereços de sempre, com o mesmo título.
  await page.locator('[data-settings-tab="process"]').click();
  await page.waitForURL(/\/app\/settings\/sankhya\?tab=process/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Integração Sankhya",
  );
  await expect(
    page.locator('[data-settings-tab="process"][aria-current="page"]'),
  ).toBeVisible();
  await expect(footerCurrent(page)).toHaveAttribute(
    "data-nav-link",
    "/app/settings/sankhya",
  );

  // O atalho para os campos e listas do cadastro de produto: a tela é da
  // mesma área, e o item do Sankhya continua aceso nela.
  await page.locator("[data-sankhya-registration-link]").click();
  await page.waitForURL(/\/app\/product-registration\/sankhya$/);
  await expect(page.locator("[data-registration-sankhya]")).toBeVisible();
  await expect(footerCurrent(page)).toHaveCount(1);
  await expect(footerCurrent(page)).toHaveAttribute(
    "data-nav-link",
    "/app/settings/sankhya",
  );
  await expect(
    sidebar(page).locator(
      '[data-nav-link="/app/product-registration"][aria-current="page"]',
    ),
  ).toHaveCount(0);

  // Quem não é administrador não tem o item.
  await login(page, "operador@wellmix.com");
  await page.goto("/app");
  await expect(
    page.locator('[data-nav-link="/app/settings/sankhya"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-nav-link="/app/payment-conditions"]'),
  ).toHaveCount(0);
});

test("Prazo de cada atividade: um campo por atividade na aba do assunto, vazio volta ao padrão, e nada fica sem prazo", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/settings");
  const save = page.locator("[data-settings-save-bar] button[type=submit]");

  // O grupo está nas quatro abas de atividade, com o padrão à vista.
  for (const id of ["book", "vendas", "pedido", "entrega"]) {
    await tab(page, id).click();
    const group = page.locator(`[data-activity-due="${id}"]`);
    await expect(group).toBeVisible();
    await expect(group.locator("input").first()).toHaveAttribute(
      "placeholder",
      /^\d+$/,
    );
  }
  const count = page.locator('input[name="activityDueDays.stock_count"]');
  await expect(count).toHaveValue("");
  await count.fill("9");
  await save.click();
  await page.waitForURL(/\/app\/settings\?ok=1/);
  await expect(count).toHaveValue("9");
  await openSettingsTab(page, "entrega");
  await count.fill("");
  await save.click();
  await expect(count).toHaveValue("");
  await page.goto("/app/settings");
  await expect(count).toHaveValue("");

  // As Pendências e as listas de nível 1: nenhuma linha "Sem prazo".
  for (const path of [
    "/app/tasks",
    "/app/requests",
    "/app/supplier-requests",
    "/app/booking",
    "/app/flow/order/orders",
    "/app/flow/order/art",
  ]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator('[data-row-sla="none"]'), path).toHaveCount(0);
  }
});
