import { expect, test, type Page } from "./fixtures";
import { login } from "./helpers";

/*
 * Modo Sugestão (dono, 25/12/2026; docs/SUGESTOES.md): só a equipe Wellmix,
 * pelo botão ou segurando o Espaço; o clique abre a caixa em vez da ação; o
 * administrador numa Visão também sugere; a lista em Configurações.
 */

test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM
      ? { executablePath: process.env.PW_CHROMIUM }
      : {}),
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const toggle = (page: Page) => page.locator("[data-suggestion-toggle]");
const cover = (page: Page) => page.locator("[data-suggestion-cover]");
const dialog = (page: Page) => page.locator("[data-suggestion-dialog]");

/** O botão já responde (o React assumiu a tela). */
const ready = (page: Page) =>
  page.waitForFunction(() => {
    const el = document.querySelector("[data-suggestion-toggle]");
    return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
  });

/** Aponta e clica no meio de um elemento, por cima da cobertura. */
async function pointAt(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.move(...at);
  await expect(page.locator("[data-suggestion-highlight]")).toBeVisible();
  return at;
}

async function send(page: Page, text: string) {
  await expect(dialog(page)).toBeVisible();
  await expect(page.locator("[data-suggestion-photo]")).toBeVisible();
  await page.locator("[data-suggestion-body]").fill(text);
  await page.locator("[data-suggestion-save]").click();
  await expect(page.locator("[data-suggestion-sent]")).toBeVisible();
}

test("Modo Sugestão: botão, Espaço, voz, Visão e a lista em Configurações", async ({
  page,
}) => {
  const run = Date.now();
  const messages = `Mensagens com o nome ao lado ${run}`;
  const title = `Título menor ${run}`;
  const inView = `Tela do fornecedor mais curta ${run}`;
  await login(page, "operador@wellmix.com");
  await page.goto("/app/tasks");
  await ready(page);

  // Pelo botão: o clique num link do menu abre a caixa e não navega.
  await toggle(page).click();
  await expect(cover(page)).toBeVisible();
  await page.mouse.click(
    ...(await pointAt(page, 'a[href="/app/messages"][data-messages-link]')),
  );
  await expect(dialog(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/app/tasks");
  await page.locator("[data-voice-start]").click();
  await page.waitForTimeout(1200);
  await page.locator("[data-voice-stop]").click();
  await expect(dialog(page).locator("audio")).toBeVisible();
  await send(page, messages);
  // Continua no modo, para outra sugestão; Esc sai.
  await expect(cover(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cover(page)).toHaveCount(0);

  // Segurando o Espaço; soltar sai. Numa caixa de texto, não liga.
  await page.locator("main h1").click();
  await page.keyboard.down("Space");
  await expect(cover(page)).toBeVisible();
  await page.mouse.click(...(await pointAt(page, "main h1")));
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.up("Space");
  await expect(page.locator("[data-suggestion-body]")).toHaveValue("");
  await send(page, title);
  await expect(cover(page)).toHaveCount(0);

  // O fornecedor não tem o modo, nem pelo Espaço.
  await login(page, "supplier.a@china.com");
  await page.waitForTimeout(1000);
  await expect(toggle(page)).toHaveCount(0);
  await page.keyboard.down("Space");
  await page.waitForTimeout(600);
  await page.keyboard.up("Space");
  await expect(cover(page)).toHaveCount(0);

  // O administrador numa Visão: a sugestão sai no nome dele.
  await login(page, "admin@wellmix.com");
  await page
    .locator("[data-profile-view-switcher] select")
    .selectOption("role:supplier");
  await expect(page.locator("[data-profile-view-banner]")).toBeVisible();
  await ready(page);
  await toggle(page).click();
  await page.mouse.click(...(await pointAt(page, "main h1")));
  await send(page, inView);
  await page.keyboard.press("Escape");
  await page.locator("[data-profile-view-switcher] select").selectOption("");
  await expect(page.locator("[data-profile-view-banner]")).toHaveCount(0);

  // A lista: três abertas, com as fotos, a voz e quem fez.
  await page.goto("/app/settings/suggestions");
  const row = (text: string) =>
    page.locator("[data-suggestion-row]", { hasText: text });
  await expect(row(inView)).toContainText("visão");
  const voice = row(messages);
  await expect(voice.locator("audio")).toHaveCount(1);
  await expect(voice).toContainText("data-messages-link");
  const audio = await page.request.get(
    (await voice.locator("audio").getAttribute("src"))!,
  );
  expect(audio.headers()["content-type"]).toBe("audio/webm");
  await voice.locator("img").first().click();
  const photo = page.locator("[data-suggestion-page-photo]:visible");
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(600);
  await page.keyboard.press("Escape");

  // O lápis edita o texto, e a caixa fecha ao gravar.
  await voice.locator("[data-suggestion-edit]").click();
  const text = page.locator("[data-suggestion-edit-body]:visible");
  await expect(text).toHaveValue(messages);
  await text.fill(`${messages} (editada)`);
  await page.locator("[data-suggestion-edit-save]:visible").click();
  await expect(voice).toContainText("(editada)");
  await expect(text).toHaveCount(0);

  await voice.locator('[data-suggestion-act="analyzing"]').click();
  await expect(voice.locator("[data-suggestion-triage]")).toHaveAttribute(
    "data-suggestion-triage",
    "analyzing",
  );
  const small = row(title);
  await small.locator('[data-suggestion-act="discarded"]').click();
  await expect(small).toHaveCount(0);
  await page.goto("/app/settings/suggestions?tab=discarded");
  await expect(small).toBeVisible();
  await expect(small.locator("[data-suggestion-resolved]")).toHaveAttribute(
    "data-suggestion-resolved",
    "no",
  );

  // A foto é só do administrador.
  const src = (await small.locator("img").first().getAttribute("src"))!;
  await login(page, "operador@wellmix.com");
  expect((await page.request.get(src)).status()).toBe(404);
});
