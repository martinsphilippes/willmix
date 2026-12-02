import { expect, test } from "@playwright/test";
import { login, openSettingsTab } from "./helpers";

/*
 * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md): quem
 * vê em inglês vê o nome do produto (digitado em português) em inglês, com o
 * "Ver original"; a caixa de texto guarda o valor e mostra a tradução no
 * balão. A IA é simulada pela rota /api/translate do navegador.
 */
test("textos digitados aparecem no idioma de quem vê, com o original a um toque", async ({
  page,
  context,
}) => {
  await login(page, "admin@wellmix.com");
  await openSettingsTab(page, "ia");
  const mode = page.locator('select[name="aiMode"]');
  const before = await mode.inputValue();
  await mode.selectOption("MOCK");
  await expect(page.locator('select[name="autoTranslateScreens"]')).toHaveValue(
    "true",
  );
  await mode.evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
  await page.waitForURL(/\/app\/settings\?ok=1/);
  const appUrl = page.url();
  try {
    // Quem vê em português só manda o que é claramente chinês ou inglês: a tela
    // das Configurações, toda em português, não chama /api/translate.
    const ptAsked: string[] = [];
    const onPtRequest = (req: import("@playwright/test").Request) => {
      if (req.url().includes("/api/translate"))
        ptAsked.push(req.postData() ?? "");
    };
    page.on("request", onPtRequest);
    await page.reload();
    await expect(page.locator('select[name="aiMode"]')).toHaveValue("MOCK");
    await page.waitForTimeout(1000);
    page.off("request", onPtRequest);
    expect(ptAsked).toEqual([]);
    // Sair da tela em português antes de interceptar: se ela tiver texto em
    // chinês ou inglês, pede /api/translate com target "pt" 250 ms depois de
    // abrir e, num servidor lento (suíte inteira), o pedido cai na rota abaixo.
    await page.goto("about:blank");
    const asked: string[] = [];
    await page.route("**/api/translate", async (route) => {
      const body = route.request().postDataJSON() as {
        target: string;
        texts: string[];
      };
      expect(body.target).toBe("en");
      asked.push(...body.texts);
      const results: Record<string, string | null> = {};
      for (const t of body.texts)
        results[t] = t.includes("Jarra de vidro") ? "Glass jug 1.5 L" : null;
      await route.fulfill({ json: { results, pending: [] } });
    });
    await context.addCookies([{ name: "wm_locale", value: "en", url: appUrl }]);
    await page.goto("/app/products?q=Jarra");
    await expect(page.getByText("Glass jug 1.5 L").first()).toBeVisible();
    // O nome digitado foi pedido (a interface o servidor reconhece sozinho).
    expect(asked).toContain("Jarra de vidro 1,5 L");
    const bar = page.locator("[data-auto-translate]");
    await expect(bar).toHaveAttribute("data-auto-translate", "translated");
    await page.locator("[data-auto-translate-toggle]").click();
    await expect(bar).toHaveAttribute("data-auto-translate", "original");
    await expect(page.getByText("Jarra de vidro 1,5 L").first()).toBeVisible();
    await page.locator("[data-auto-translate-toggle]").click();
    await expect(page.getByText("Glass jug 1.5 L").first()).toBeVisible();

    // Na ficha do produto, a caixa do nome guarda o valor original.
    await page.goto("/app/products/prod-jarra");
    const name = page.locator('input[name="name"]').first();
    await expect(name).toHaveValue("Jarra de vidro 1,5 L");
    await expect(name).toHaveAttribute("title", "Glass jug 1.5 L");
  } finally {
    // A volta às Configurações (de novo em português) não passa pela rota.
    await page.unroute("**/api/translate");
    await context.clearCookies({ name: "wm_locale" });
    await openSettingsTab(page, "ia");
    await page.locator('select[name="aiMode"]').selectOption(before);
    await page
      .locator('select[name="aiMode"]')
      .evaluate((el) => (el as HTMLSelectElement).form!.requestSubmit());
    await page.waitForURL(/\/app\/settings\?ok=1/);
  }
});
