import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Erro que leva ao campo e mantém o digitado (dono, 21/12/2026; docs/
 * ARQUITETURA.md, padrão P5): o envio recusado recarrega a tela, e nada do
 * que a pessoa digitou se perde, em qualquer formulário. O aviso diz qual
 * campo, marca de vermelho e leva até ele, também dentro de uma caixa.
 */
test("envio recusado: os campos voltam, também a busca, e o aviso leva ao campo", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/containers");
  const form = page.locator("form:has(input[name=code])");
  const code = form.locator("input[name=code]");
  await code.fill("TESTE-P5");
  await form.locator("select[name=type]").selectOption({ index: 1 });
  const type = await form.locator("select[name=type]").inputValue();
  await form.locator("textarea[name=notes], input[name=notes]").fill("Obs P5");
  // O cliente vem da busca: volta o escolhido, com o nome.
  const picker = form.locator("[data-party-picker]").first();
  if (await picker.count()) {
    // Cliente dos dados de fábrica: não depende de outro teste.
    await picker.locator("[data-party-picker-input]").fill("loja");
    await picker.locator("[data-party-picker-option]").first().click();
  }
  const customer = await form.locator("input[name=customerId]").inputValue();

  for (const round of [1, 2]) {
    // Sem o limite do navegador, quem recusa é o servidor.
    await code.evaluate((el: HTMLInputElement) => (el.maxLength = 500));
    await code.fill(`TESTE-P5-${round}-${"x".repeat(80)}`);
    await form.locator("button[type=submit]").click();
    await page.waitForURL(/error=invalid_input&fields=code&at=/);
    await expect(page.locator('[data-field-errors="code"]')).toBeVisible();
    await expect(code).toHaveAttribute("aria-invalid", "true");
    await expect(code).toBeFocused();
    // Também na segunda recusa seguida.
    await expect(code).toHaveValue(`TESTE-P5-${round}-${"x".repeat(80)}`);
    await expect(form.locator("select[name=type]")).toHaveValue(type);
    await expect(
      form.locator("textarea[name=notes], input[name=notes]"),
    ).toHaveValue("Obs P5");
    await expect(form.locator("input[name=customerId]")).toHaveValue(customer);
  }
  // Corrigir tira a marca.
  await code.fill("TESTE-P5-OK");
  await expect(code).not.toHaveAttribute("aria-invalid", "true");
  // Abrir a tela de novo, sem erro, vem em branco.
  await page.goto("/app/containers");
  await expect(code).toHaveValue("");
});

test("envio recusado numa caixa: ela abre de novo no campo, com o digitado", async ({
  page,
}) => {
  const tag = Date.now().toString(36);
  await login(page, "admin@wellmix.com");
  // Um produto no estoque: cadastrado e posto num container.
  await page.goto("/app/products/new");
  const product = page.locator("[data-new-product-form]");
  await product.locator('input[name="name"]').fill(`Caneca P5 ${tag}`);
  await product.locator('select[name="lineId"]').selectOption({ index: 1 });
  await page.locator("[data-new-product-submit]").click();
  await page.waitForURL(/\/app\/products\/[^/?]+\?created=1/);
  const productId = new URL(page.url()).pathname.split("/").pop()!;
  await page.goto("/app/containers");
  const container = page.locator("form:has(input[name=code])");
  await container.locator("input[name=code]").fill(`P5-${tag}`);
  await container.locator("select[name=type]").selectOption({ index: 1 });
  await container.locator("button[type=submit]").click();
  await page.waitForURL(/\/app\/containers\/[^/?]+/);
  const stock = page.locator("form").filter({
    has: page.locator('input[name="mode"][value="stock"]'),
  });
  await stock.locator('select[name="productId"]').selectOption(productId);
  await stock.locator('input[name="quantity"]').fill("100");
  for (const name of ["unitsPerBox", "boxCount", "cbmPerBox"]) {
    const field = stock.locator(`input[name="${name}"]`);
    if (await field.count()) await field.fill("1");
  }
  await stock.locator("button[type=submit]").click();
  await expect(page.locator("main")).toContainText(`Caneca P5 ${tag}`);

  await page.goto("/app/inventory?situ=all");
  await page.locator(`[data-inventory-limit-edit="${productId}"]`).click();
  const form = page.locator("dialog[open] form[data-inventory-min-stock]");
  const field = form.locator("input[name=minStock]");
  await form.evaluate((el: HTMLFormElement) => (el.noValidate = true));
  await field.fill("-5");
  await form.locator("button[type=submit]").click();
  await page.waitForURL(/error=invalid_input/);
  await expect(field).toBeVisible();
  await expect(field).toHaveValue("-5");
  await expect(field).toHaveAttribute("aria-invalid", "true");
});

test("aparelho lento: o campo recusado segue vermelho depois de o digitado voltar", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/containers");
  const form = page.locator("form:has(input[name=code])");
  const code = form.locator("input[name=code]");
  await form.locator("select[name=type]").selectOption({ index: 1 });
  await code.evaluate((el: HTMLInputElement) => (el.maxLength = 500));
  await code.fill("x".repeat(80));
  // As esperas curtas atrasam: o digitado volta depois de o campo ser marcado.
  await page.evaluate(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms = 0) =>
      real(run, ms > 0 && ms < 100 ? ms + 300 : ms)) as typeof setTimeout;
  });
  await form.locator("button[type=submit]").click();
  await page.waitForURL(/error=invalid_input&fields=code&at=/);
  await expect(code).toHaveValue("x".repeat(80));
  await expect(code).toHaveAttribute("aria-invalid", "true");
  // A correção da pessoa continua tirando a marca.
  await code.fill("TESTE-P5-LENTO");
  await expect(code).not.toHaveAttribute("aria-invalid", "true");
});

test("envio recusado: o campo em que a pessoa já mexeu de novo fica como ela deixou", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/containers");
  const form = page.locator("form:has(input[name=code])");
  const code = form.locator("input[name=code]");
  const notes = form.locator("textarea[name=notes], input[name=notes]");
  await form.locator("select[name=type]").selectOption({ index: 1 });
  await notes.fill("Obs P5");
  await code.evaluate((el: HTMLInputElement) => (el.maxLength = 500));
  await code.fill("x".repeat(80));
  await form.locator("button[type=submit]").click();
  await page.waitForURL(/error=invalid_input&fields=code&at=/);
  // Na hora em que a tela volta, antes de os campos serem devolvidos.
  await code.fill("JA-CORRIGI");
  await expect(notes).toHaveValue("Obs P5");
  await expect(form).toHaveAttribute("data-form-kept", "");
  await expect(code).toHaveValue("JA-CORRIGI");
});

test("envio recusado: o que a pessoa corrige antes de a tela terminar de voltar também fica", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/containers");
  const form = page.locator("form:has(input[name=code])");
  const code = form.locator("input[name=code]");
  const notes = form.locator("textarea[name=notes], input[name=notes]");
  await form.locator("select[name=type]").selectOption({ index: 1 });
  await notes.fill("Obs P5");
  await code.evaluate((el: HTMLInputElement) => (el.maxLength = 500));
  await code.fill("x".repeat(80));
  // Aparelho ou rede lenta: a resposta do envio demora, e a pessoa já corrige.
  await page.route("**/app/containers**", async (route) => {
    if (route.request().method() === "POST")
      await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await form.locator("button[type=submit]").click();
  await code.fill("JA-CORRIGI");
  await page.waitForURL(/error=invalid_input&fields=code&at=/);
  await expect(form).toHaveAttribute("data-form-kept", "");
  await expect(code).toHaveValue("JA-CORRIGI");
  await expect(notes).toHaveValue("Obs P5");
});

/*
 * Obrigatório vazio em amarelo (dono, 24/12/2026; docs/ARQUITETURA.md): desde
 * que a tela abre, também na busca e nas opções; preenchido, volta ao branco.
 */
test("campo obrigatório vazio abre em amarelo e volta ao branco ao preencher", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/requests/new");
  // A cor do portal (amber-50), como o navegador a escreve.
  const yellow = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.backgroundColor = "var(--field-missing-bg)";
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  expect(yellow).not.toBe("rgba(0, 0, 0, 0)");
  const customer = page.locator("[data-party-picker-input]").first();
  await expect(customer).toHaveCSS("background-color", yellow);
  const format = page.locator('label:has(input[name="saleFormat"])').first();
  await expect(format).toHaveCSS("background-color", yellow);
  await format.click();
  await expect(format).not.toHaveCSS("background-color", yellow);
  const plan = page.locator("select[name=paymentPlanId]");
  await expect(plan).toHaveCSS("background-color", yellow);
  await plan.selectOption({ index: 1 });
  await expect(plan).not.toHaveCSS("background-color", yellow);
});
