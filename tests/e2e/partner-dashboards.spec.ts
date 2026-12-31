import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Dashboards do parceiro (docs/PARTNER_DASHBOARDS.md): os dois dentro do
 * Dashboard, o fornecedor só com a empresa dele, a Wellmix com o parceiro
 * escolhido, e a tabela de preços dos serviços. Aqui não há Sankhya: o
 * Financeiro mostra os avisos, nunca número inventado (as contas estão em
 * tests/unit/partner-finance.test.ts e supplier-titles.test.ts).
 */
const ACTIVITY = "/app/partner-dashboards/activity";
const FINANCE = "/app/partner-dashboards/finance";
const PRICES = "/app/partner-dashboards/prices";

test("fornecedor abre os dois dashboards pelo menu e só vê a empresa dele", async ({
  page,
}) => {
  await login(page, "supplier.a@china.com");
  await page.goto(ACTIVITY);
  await expect(page.locator("h1")).toHaveText("团队任务");
  // Sem escolher empresa: a tela é sempre a do login.
  await expect(page.locator("[data-dash-partner]")).toHaveCount(0);
  // O Financeiro nasce fechado aos parceiros (dono, 30/12/2026): fora do
  // menu, do endereço e da planilha, até a chave das Configurações.
  const link = page.locator(`aside a[href="${FINANCE}"]`);
  await expect(link).toHaveCount(0);
  await page.goto(FINANCE);
  await expect(page).not.toHaveURL(new RegExp(`${FINANCE}$`));
  expect((await page.request.get(`${FINANCE}/export`)).status()).toBe(404);

  const setOpen = async (value: "true" | "false") => {
    await login(page, "admin@wellmix.com");
    await page.goto("/app/settings");
    await page.locator('[data-tab="acesso"]').click();
    await page.locator("[data-setting-partner-finance]").selectOption(value);
    await page.locator("[data-settings-save-bar] button").click();
    await page.waitForURL(/[?&]ok=1/);
    await login(page, "supplier.a@china.com");
    await page.goto(ACTIVITY);
  };
  await setOpen("true");
  await link.click();
  await expect(page.locator("h1")).toHaveText("与 Wellmix 的财务");
  await expect(page.locator("[data-dash-prices]")).toHaveCount(0);
  await expect(page.locator("[data-dash-suppliers]")).toHaveCount(0);
  // A tabela de preços é da Wellmix.
  await page.goto(PRICES);
  await expect(page).toHaveURL(new RegExp(`${FINANCE}$`));
  // Desligar de novo fecha na página seguinte.
  await setOpen("false");
  await expect(link).toHaveCount(0);
});

test("cliente não abre os dashboards", async ({ page }) => {
  await login(page, "joao@lojista.com");
  for (const path of [ACTIVITY, FINANCE, PRICES]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(new RegExp(`${path}$`));
  }
  expect((await page.request.get(`${FINANCE}/export`)).status()).toBe(404);
});

test("Wellmix monta a tabela de preços e abre o dashboard de um parceiro", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto(FINANCE);
  await page.locator("[data-dash-prices]").click();
  await expect(page).toHaveURL(new RegExp(PRICES));

  const add = async (price: string) => {
    await page.locator("[data-service-price-new]").click();
    const form = page.locator('[data-service-price-form="new"]');
    await form.locator('[name="price"]').fill(price);
    await form.locator("[data-service-price-save]").click();
    return form;
  };
  await add("350,50");
  const row = page.locator("[data-service-price]");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("350,50");
  // A mesma combinação de novo: o erro fica no formulário, com o digitado.
  const form = await add("99");
  await expect(form).toContainText("Já existe um preço igual");
  await expect(form.locator('[name="price"]')).toHaveValue("99");

  await page.goto(`${PRICES}?role=agency`);
  await page.locator("[data-service-price-edit]").click();
  const edit = page.locator(
    '[data-service-price-form]:not([data-service-price-form="new"])',
  );
  await edit.locator('[name="price"]').fill("400");
  await edit.locator("[data-service-price-save]").click();
  await expect(row).toContainText("400,00");

  await page.goto(FINANCE);
  await page.locator("[data-dash-partner] input:visible").fill("Agência");
  await page.getByRole("option", { name: /^Agência Criativa/ }).click();
  await expect(page).toHaveURL(/party=/);
  await expect(page.locator("[data-dash-services]")).toBeVisible();

  await page.goto(`${PRICES}?role=agency`);
  page.once("dialog", (d) => d.accept());
  await row.locator("form button").click();
  await expect(row).toHaveCount(0);
});

test("Preços das agências: em Cadastros; sem a lista do Sankhya, avisa", async ({
  page,
}) => {
  const path = "/app/registry/agency-rates";
  for (const who of ["admin@wellmix.com", "agencia@design.com"]) {
    await login(page, who);
    await page.goto(path);
    await expect(page.locator("[data-agency-rates-waiting]")).toBeVisible();
  }
  // Só a Wellmix compara as agências; o fornecedor não abre.
  await expect(page.locator("[data-agency-rates-compare]")).toHaveCount(0);
  await login(page, "supplier.a@china.com");
  await page.goto(path);
  await expect(page).not.toHaveURL(new RegExp(`${path}$`));
});
