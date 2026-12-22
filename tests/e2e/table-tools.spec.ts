import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Padrão das tabelas (src/components/table-tools.tsx): ordenar pelo
 * cabeçalho e paginar em 15/25/50; a busca é uma só por tela (P3).
 * Desde 17/11/2026 a lista de parceiros (Equipe Externa) filtra no servidor,
 * com filtro em cada coluna; a tabela padrão é conferida na Auditoria, com os
 * registros que o próprio teste cria (um por cadastro novo).
 */
test("tabela padrão: ordena, busca e pagina", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, "admin@wellmix.com");
  const tag = `tt${Date.now().toString(36)}`;
  for (let i = 1; i <= 7; i++) {
    await page.goto("/app/parties/new?type=carrier");
    await page.fill('input[name="name"]', `Tabela ${tag}-${i}`);
    await page.getByRole("button", { name: "Salvar" }).first().click();
    await page.waitForURL(/\/app\/parties\/[^/?#]+(#access)?$/);
  }
  await page.goto(`/app/audit?q=${tag}`);

  const tools = page.locator("[data-table-tools]").first();
  const rows = tools.locator("tbody tr:visible");
  const whatCell = () => rows.first().locator("td").nth(3).innerText();
  const total = await tools.locator("tbody tr").count();
  const firstPage = Math.min(total, 15);
  expect(total).toBeGreaterThanOrEqual(7);
  await expect(rows).toHaveCount(firstPage);

  // Ordem pela coluna "O que" (o nome de cada cadastro).
  const what = tools.locator("th[data-table-sort]").nth(3);
  await what.click();
  await expect(what).toHaveAttribute("aria-sort", "ascending");
  const asc = await whatCell();
  await what.click();
  await expect(what).toHaveAttribute("aria-sort", "descending");
  expect(await whatCell()).not.toBe(asc);

  // Uma busca só por tela (dono, 21/12/2026, P3): a Auditoria tem a busca
  // dela, e a tabela não mostra a sua. A busca ao digitar da tabela é
  // conferida nas telas sem busca própria (books, produtos, Equipe).
  await expect(tools.locator("[data-table-search]")).toHaveCount(0);

  // Paginação: 15, 25 ou 50 linhas.
  const size = tools.locator("[data-table-page-size]");
  await expect(size.locator("option")).toHaveText(["15", "25", "50"]);
  await expect(tools.locator("[data-table-range]")).toContainText(
    `1–${firstPage} de ${total}`,
  );

  // A busca da tela acha em qualquer coluna, sem acento nem caixa.
  await page.goto(`/app/audit?q=${tag.toUpperCase()}-3`);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(`Tabela ${tag}-3`);
});
