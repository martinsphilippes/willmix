import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Abas dentro do portal instalado (dono, 10/12/2026; docs/PWA.md, seção 7):
 * no aplicativo instalado, Ctrl/⌘ + clique num link do portal abre a tela
 * numa aba da barra vermelha, entre "Portal" e "Visão". O navegador do teste
 * não está instalado: `wm.tabs.force` liga as abas como no aplicativo.
 */
test("Ctrl/⌘ + clique abre a tela numa aba do portal", async ({ page }) => {
  await login(page, "admin@wellmix.com");
  await page.evaluate(() => localStorage.setItem("wm.tabs.force", "1"));
  await page.goto("/app");
  const header = page.locator("[data-app-header]");
  await expect(header.locator("[data-portal-tabs]")).toHaveCount(0);

  // Ctrl/⌘ + clique: a aba nasce em segundo plano e a tela não muda.
  const link = page.locator('aside a[href^="/app/"]').first();
  const href = (await link.getAttribute("href")) ?? "";
  await link.click({ modifiers: ["ControlOrMeta"] });
  const bar = header.locator("[data-portal-tabs]");
  await expect(bar).toBeVisible();
  await expect(page).toHaveURL(/\/app$/);
  const tab = bar.locator('[role="tab"]').nth(1);
  await expect(tab).toHaveAttribute("aria-selected", "false");

  // O "×" fica na ponta direita da aba (dono, 10/12/2026).
  const chipBox = (await tab.locator("..").boundingBox())!;
  const closeBox = (await bar
    .locator("[data-portal-tab-close]")
    .boundingBox())!;
  expect(
    chipBox.x + chipBox.width - (closeBox.x + closeBox.width),
  ).toBeLessThan(8);

  // A aba mostra a tela, sem o cabeçalho dentro dela. O clique em qualquer
  // ponto da aba abre (aqui, no espaço vazio logo antes do "×").
  await tab
    .locator("..")
    .click({ position: { x: chipBox.width - closeBox.width - 12, y: 6 } });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  const frameEl = page.locator("iframe[data-portal-tab-frame]");
  await expect(frameEl).toBeVisible();
  await expect(frameEl).toHaveAttribute("src", href);
  const frame = page.frameLocator("iframe[data-portal-tab-frame]");
  await expect(frame.locator("main")).toBeVisible();
  await expect(frame.locator("html")).toHaveAttribute("data-wm-tab", "");
  await expect(frame.locator("[data-app-header]")).toBeHidden();

  // Recarregar a janela mantém a aba.
  await page.reload();
  await expect(header.locator("[data-portal-tabs] [role=tab]")).toHaveCount(2);

  // Principal volta à tela de origem; fechar a aba some com a barra.
  await bar.locator('[data-portal-tab="main"]').click();
  await expect(page.locator("[data-portal-tab-frames]")).toBeHidden();
  await bar.locator("[data-portal-tab-close]").click();
  await expect(header.locator("[data-portal-tabs]")).toHaveCount(0);
});

test("no navegador comum o Ctrl/⌘ + clique não abre aba do portal", async ({
  page,
}) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  const link = page.locator('aside a[href^="/app/"]').first();
  const popup = page.context().waitForEvent("page");
  await link.click({ modifiers: ["ControlOrMeta"] });
  await (await popup).close();
  await expect(page.locator("[data-portal-tabs]")).toHaveCount(0);
});

test("em tela cheia as abas seguem valendo", async ({ page }) => {
  // Janela do aplicativo em tela cheia: o modo da janela é "fullscreen", não
  // "standalone" (o Chromium do teste não emula esse modo; a janela responde
  // como ele).
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      const result = real(query);
      if (!query.includes("display-mode")) return result;
      return {
        matches: query.includes("fullscreen"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      } as MediaQueryList;
    };
  });
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  await page
    .locator('aside a[href^="/app/"]')
    .first()
    .click({ modifiers: ["ControlOrMeta"] });
  await expect(
    page.locator("[data-app-header] [data-portal-tabs] [role=tab]"),
  ).toHaveCount(2);
  await expect(page).toHaveURL(/\/app$/);
});
