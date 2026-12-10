import { expect, test } from "./fixtures";
import { editOrderTerms, fillOrderTerms, login } from "./helpers";

/*
 * Lista com busca dentro do rótulo do campo (Field): o clique na opção não
 * pode voltar ao campo e reabrir a lista vazia (País de origem da TS,
 * 06/12/2026: parecia que nada tinha sido escolhido).
 */
test("Lista com busca no Field: o clique escolhe e a lista fecha", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  // A primeira tela com uma lista com busca dentro do rótulo do Field.
  const field = page.locator("label [data-search-select]").first();
  for (const path of [
    "/app/new-request/ts",
    "/app/booking/import",
    "/app/team",
    "/app/commissions",
    "/app/freight/tariff",
    "/app/containers",
  ]) {
    await page.goto(path);
    await page.waitForTimeout(3000);
    if (await field.count()) break;
  }
  await expect(field).toBeVisible();
  const input = field.locator("[data-search-select-input]");
  await input.click();
  const list = page.locator("[data-search-select-list]");
  const option = list
    .locator('[data-search-select-option]:not([aria-disabled="true"])')
    .filter({ hasNot: page.locator('[data-search-select-option=""]') })
    .first();
  const label = (await option.locator("span").first().textContent()) ?? "";
  await option.click();
  await expect(list).toHaveCount(0);
  await expect(input).not.toBeFocused();
  await expect(input).toHaveValue(label);
  // Texto que entra sem tecla (colar, ditado, teclado do celular) com a
  // lista fechada vira a busca, sem grudar no texto da escolha.
  await input.focus();
  await expect(list).toHaveCount(0);
  await page.keyboard.insertText("zq");
  await expect(input).toHaveValue("zq");
  await page.keyboard.press("Escape");
  await expect(input).toHaveValue(label);
});

/*
 * Trocar o País de origem com produto no pedido abre o aviso de troca; ao
 * fechar, o navegador devolve o foco ao campo, que não pode reabrir a lista
 * vazia (06/12/2026: o campo aparecia sem o país escolhido).
 */
test("Lista com busca: o aviso de troca fecha e o campo mostra a escolha", async ({
  page,
}) => {
  // Mais de 5 países, como em produção: o campo vira a lista com busca.
  await page.route("**/api/requests/order-options", async (route) => {
    const body = await (await route.fetch()).json();
    body.countries = [
      ...body.countries,
      ...["VIETNAM", "INDIA", "TAIWAN", "COREIA", "JAPAO", "TAILANDIA"].map(
        (key) => ({ key, name: key, products: 3 }),
      ),
    ];
    await route.fulfill({ json: body });
  });
  await login(page, "admin@wellmix.com");
  await page.goto("/app/new-request/ts");
  const customer = page.locator(
    '[data-request-customer] [data-party-picker="customer"]',
  );
  await customer.locator("[data-party-picker-input]").fill("loja");
  await customer.locator('[data-party-picker-option="cliente-joao"]').click();
  await fillOrderTerms(page);
  const product = page.locator(
    '[data-request-item="0"] [data-product-picker="catalog"]',
  );
  await product.locator("[data-product-picker-input]").fill("boneca");
  await product.locator('[data-product-picker-option="prod-boneca"]').click();
  await editOrderTerms(page);

  const input = page
    .locator("[data-order-terms-origin] [data-search-select-input]")
    .first();
  await input.click();
  await page.locator('[data-search-select-option="VIETNAM"]').click();
  await page.locator("[data-order-terms-switch-confirm]").click();
  await expect(page.locator("[data-search-select-list]")).toHaveCount(0);
  await expect(input).toHaveValue("VIETNAM — 3 produtos");
  await expect(page.locator('select[name="originCountry"]')).toHaveValue(
    "VIETNAM",
  );
});

/*
 * Lista com até 5 opções: é o <select> de verdade. A pessoa escolhe e o
 * navegador dispara "input" e depois "change", em dois passos; o
 * `selectOption` dispara os dois de uma vez e não via a escolha ser desfeita
 * entre um e outro (País de origem da TS em produção, 06/12/2026). Aqui a
 * escolha é pelo teclado, com os eventos do próprio navegador.
 */
test("Lista simples controlada: a escolha feita pela pessoa fica", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/new-request/ts");
  const select = page.locator('select[name="originCountry"]');
  await expect(select.locator('option[value="CHINA"]')).toBeAttached();
  // Poucos países no modo memória: sem a busca.
  await expect(
    page.locator("[data-order-terms-origin] [data-search-select-input]"),
  ).toHaveCount(0);
  await select.focus();
  // ↓ vai para o próximo campo sem trocar o país (setas entre os campos,
  // dono, 08/12/2026); pelo teclado, a escolha é pela letra.
  await page.keyboard.press("ArrowDown");
  await expect(select).not.toBeFocused();
  await expect(select).toHaveValue("");
  await select.focus();
  await page.keyboard.press("c");
  await expect(select).toHaveValue("CHINA");
  // O grupo de produto abre com as famílias do país escolhido.
  await expect(
    page.locator('select[name="productFamily"] option[value="fm:BRINQUEDOS"]'),
  ).toBeAttached();
});
