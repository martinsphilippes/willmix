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
    await picker.locator("[data-party-picker-input]").fill("Cl");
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
  await login(page, "admin@wellmix.com");
  await page.goto("/app/inventory?situ=all");
  const edit = page.locator("[data-inventory-limit-edit]").first();
  test.skip(!(await edit.count()), "sem produto no estoque de demonstração");
  await edit.click();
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
