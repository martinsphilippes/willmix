import { expect, test } from "./fixtures";
import { login, openSettingsTab } from "./helpers";

/*
 * Reuniões com o Well (docs/MEETINGS.md): a transcrição colada vira pedidos
 * organizados pela IA (simulada), a revisão inclui um no quadro, recusa
 * outro com o motivo e o fechamento gera o resumo para o WhatsApp.
 */
test("reunião colada: organizar, decidir item a item e fechar com o resumo", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await openSettingsTab(page, "ia");
  const mode = page.locator('select[name="aiMode"]');
  const before = await mode.inputValue();
  await mode.selectOption("MOCK");
  await mode.evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  try {
    await page.goto("/app/project-management/reunioes");
    // O quadro da plataforma não carrega nesta aba.
    await expect(page.locator("iframe")).toHaveCount(0);
    await page.locator('[data-fold-card="meeting-paste"] summary').click();
    await page
      .locator("textarea[data-meeting-transcript]")
      .fill(
        "Well: quero filtrar o book pela loja.\n\nWell: e exportar a seleção em Excel até sexta.",
      );
    await page.locator("[data-meeting-paste]").click();
    await page.waitForURL(/\/app\/project-management\/reunioes\/[^/]+$/);

    const room = page.locator("[data-meeting-room]");
    await expect(room).toHaveAttribute("data-meeting-status", "review");
    const cards = page.locator("[data-meeting-item]");
    await expect(cards.first()).toBeVisible();

    // Um pedido que a IA não pegou, acrescentado à mão.
    await page.locator("[data-meeting-add]").click();
    const form = page.locator("[data-meeting-item-form]");
    await form.locator('input[name="title"]').fill("Relatório de vendas por loja");
    await form.locator("[data-meeting-item-save]").click();
    await expect(cards.filter({ hasText: "Relatório de vendas por loja" })).toHaveCount(1);

    // Incluir o primeiro no quadro.
    await cards.first().locator("[data-meeting-include]").click();
    await expect(page.locator("[data-meeting-filter=included]")).toContainText("(1)");

    // Recusar o acrescentado com o motivo.
    await cards
      .filter({ hasText: "Relatório de vendas por loja" })
      .locator("[data-meeting-reject]")
      .click();
    await page.locator('input[name="reason"]').first().fill("Fora do escopo agora");
    await page.locator("[data-meeting-reject-confirm]").first().click();
    await expect(page.locator("[data-meeting-filter=rejected]")).toContainText("(1)");

    // Fechar: o resto fica para depois e sai o resumo.
    page.once("dialog", (d) => d.accept());
    await page.locator("[data-meeting-close]").click();
    await expect(room).toHaveAttribute("data-meeting-status", "done");
    const summary = page.locator("[data-meeting-summary]");
    await expect(summary).toContainText("Fora do escopo agora");
    await expect(summary).toContainText(/PW-\d{3}/);

    // A reunião aparece na lista.
    await page.goto("/app/project-management/reunioes");
    await expect(page.locator("[data-meeting-row]").first()).toBeVisible();
  } finally {
    await openSettingsTab(page, "ia");
    await page.locator('select[name="aiMode"]').selectOption(before);
    await page
      .locator('select[name="aiMode"]')
      .evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
    await page.waitForURL(/\/app\/settings\?ok=1/);
  }
});
