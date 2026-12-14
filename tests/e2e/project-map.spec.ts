import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Mapa na Gestão do projeto (dono, 14/12/2026; docs/PROJECT_MANAGEMENT.md,
 * "Mapa no portal"): o item Mapa abaixo de Projeto (Kanban), o Mapa da
 * plataforma no quadro e a aba "Passos no menu".
 */
test("Gestão do projeto: Mapa e os passos do Mapa no menu", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/project-management/projeto");
  const nav = page.locator("nav").filter({ hasText: "Projeto (Kanban)" });
  await nav.getByRole("link", { name: "Mapa", exact: true }).first().click();
  await page.waitForURL(/\/app\/project-management\/mapa$/);

  // O Mapa da plataforma no quadro, sem o "Editar mapa".
  const frame = page.frameLocator("[data-project-frame]");
  await expect(frame.locator("#tab-mapa")).toBeVisible();
  await expect(frame.locator("#tab-projeto")).toBeHidden();
  await expect(frame.locator("#mEdit")).toBeHidden();

  // Aba "Passos no menu": um passo do Mapa com o item do menu.
  await page.locator('[data-pm-map-tab="menu"]').click();
  await page.waitForURL(/\/mapa\/menu$/);
  await expect(page.locator("[data-project-frame]")).toBeHidden();
  const row = page.locator('[data-pm-map-step="B4"]');
  await expect(row).toContainText("Backlog › Seleção de itens");
  await expect(
    row.locator('[data-pm-map-item="/app/booking/selection"]'),
  ).toBeVisible();

  // De volta ao Mapa, sem recarregar a plataforma.
  await page.locator('[data-pm-map-tab="map"]').click();
  await page.waitForURL(/\/app\/project-management\/mapa$/);
  await expect(frame.locator("#tab-mapa")).toBeVisible();
});
