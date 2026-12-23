import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Guia Wellmix no portal (dono, 15/12/2026; docs/GUIDE.md): o balão no canto
 * para os administradores, os logins do Well e a Maria Luiza; o Guia no
 * Treinamento; o chat do balão com as fontes de cada resposta; e o Guia
 * fechado enquanto a prova final de um curso está aberta (na tela e no
 * servidor). No modo memória, a IA responde com um texto de teste.
 */

test("o administrador pergunta ao Guia pelo chat do balão e confere as fontes", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  const button = page.locator("[data-guide-button]");
  await expect(button).toBeVisible();
  await button.click();
  const panel = page.locator('[data-guide-panel="open"]');
  await expect(panel).toBeVisible();
  // Chat simples (dono, 16/12/2026): sugestões, campo e enviar.
  await expect(panel.locator("[data-guide-suggestion]")).toHaveCount(4);
  // O modelo escolhido no rodapé (dono, 16/12/2026): Haiku.
  await panel
    .locator("[data-guide-model-select]")
    .selectOption("claude-haiku-5-5");
  await panel.locator("[data-guide-input]").fill("Como importo um book?");
  await panel.locator("[data-guide-send]").click();
  await expect(panel.locator("[data-guide-user-message]")).toHaveText(
    "Como importo um book?",
  );
  await expect(panel.locator("[data-guide-answer]")).toContainText(
    "Resposta de teste do Guia",
    { timeout: 60_000 },
  );
  await expect(panel.locator("[data-guide-answer-model]")).toHaveText(
    "Haiku 5.5",
  );
  // As fontes da resposta abrem num toque.
  await panel.locator("[data-guide-sources]").click();
  expect(
    await panel.locator("[data-guide-source-list] li").count(),
  ).toBeGreaterThan(0);
  // Fechar e abrir de novo mantém a conversa; "Nova conversa" limpa.
  await panel.locator("[data-guide-close]").click();
  await expect(page.locator('[data-guide-panel="open"]')).toHaveCount(0);
  await button.click();
  await expect(panel.locator("[data-guide-answer]")).toHaveCount(1);
  await panel.locator("[data-guide-new]").click();
  await expect(panel.locator("[data-guide-answer]")).toHaveCount(0);
  // A escolha do modelo fica lembrada.
  await expect(panel.locator("[data-guide-model-select]")).toHaveValue(
    "claude-haiku-5-5",
  );
});

test("a prova final aberta fecha o Guia na tela e no servidor", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  await expect(page.locator("[data-guide-button]")).toBeVisible();
  // O player do curso avisa a página do portal enquanto a prova está aberta,
  // de segundo em segundo (exam-watch.ts): um aviso só se perdia quando a
  // tela ainda estava carregando.
  await expect(async () => {
    await page.evaluate(() =>
      window.postMessage({ wmGuideExam: true }, window.location.origin),
    );
    await expect(page.locator("[data-guide-bubble]")).toHaveCount(0, {
      timeout: 1000,
    });
  }).toPass({ timeout: 20_000 });
  // ... e o servidor: a IA do Guia não responde a esse login.
  const lock = await page.request.post("/api/guide/exam", {
    data: { open: true },
  });
  expect(lock.ok()).toBeTruthy();
  const refused = await page.request.post("/api/guide/sample", {
    data: {
      messages: [{ role: "user", content: "Qual a resposta da prova?" }],
    },
  });
  expect(refused.status()).toBe(423);
  expect((await refused.json()).error).toBe("exam_lock");
  const chatRefused = await page.request.post("/api/guide/chat", {
    data: { messages: [{ role: "user", text: "Qual a resposta da prova?" }] },
  });
  expect(chatRefused.status()).toBe(423);
  // Saiu da prova: o balão volta e a IA responde de novo.
  await page.evaluate(() =>
    window.postMessage({ wmGuideExam: false }, window.location.origin),
  );
  await expect(page.locator("[data-guide-button]")).toBeVisible();
  await page.request.post("/api/guide/exam", { data: { open: false } });
  const answer = await page.request.post("/api/guide/sample", {
    data: { messages: [{ role: "user", content: "Oi" }] },
  });
  expect(answer.ok()).toBeTruthy();
});

test("o Guia também fica no Treinamento", async ({ page }) => {
  await login(page, "admin@wellmix.com");
  await page.goto("/app/training");
  await expect(page.locator("[data-guide-training]")).toBeVisible();
  await expect(
    page.locator('[data-guide-training] [data-guide-frame="training"]'),
  ).toHaveCount(1);
});

test("quem não está na lista não vê o Guia", async ({ page }) => {
  await login(page, "operador@wellmix.com");
  await page.goto("/app");
  await expect(page.locator("[data-guide-button]")).toHaveCount(0);
  const frame = await page.request.get("/app/guide/frame");
  expect(frame.status()).toBe(404);
  const ai = await page.request.post("/api/guide/sample", {
    data: { messages: [{ role: "user", content: "Oi" }] },
  });
  expect(ai.status()).toBe(403);
  const chat = await page.request.post("/api/guide/chat", {
    data: { messages: [{ role: "user", text: "Oi" }] },
  });
  expect(chat.status()).toBe(403);
  await page.goto("/app/training");
  await expect(page.locator("[data-guide-training]")).toHaveCount(0);
});

test("o balão arrasta, fica na tela e guarda a posição", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 820 });
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  const button = page.locator("[data-guide-button]");
  await expect(button).toBeVisible();
  const b0 = (await button.boundingBox())!;
  // Arrastar o botão não abre o painel.
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.mouse.down();
  await page.mouse.move(b0.x - 300, b0.y - 200, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('[data-guide-panel="open"]')).toHaveCount(0);
  const b1 = (await button.boundingBox())!;
  expect(b0.x - b1.x).toBeGreaterThan(250);
  expect(b0.y - b1.y).toBeGreaterThan(150);
  // Um toque abre; o painel acompanha e arrasta pelo cabeçalho.
  await button.click();
  const panel = page.locator('[data-guide-panel="open"]');
  await expect(panel).toBeVisible();
  const header = panel.locator("[data-guide-drag]");
  const h0 = (await header.boundingBox())!;
  await page.mouse.move(h0.x + 40, h0.y + h0.height / 2);
  await page.mouse.down();
  await page.mouse.move(h0.x - 4000, h0.y - 4000, { steps: 8 });
  await page.mouse.up();
  const p = (await panel.boundingBox())!;
  // Preso à tela: não sai pela esquerda nem pelo alto.
  expect(p.x).toBeGreaterThanOrEqual(0);
  expect(p.y).toBeGreaterThanOrEqual(0);
  // A posição fica guardada ao recarregar.
  const before = (await button.boundingBox())!;
  await page.reload();
  await expect(button).toBeVisible();
  await expect
    .poll(async () => Math.round((await button.boundingBox())!.x))
    .toBe(Math.round(before.x));
  // Dois cliques no cabeçalho voltam ao canto.
  await button.click();
  await panel
    .locator("[data-guide-drag]")
    .dblclick({ position: { x: 60, y: 20 } });
  await expect
    .poll(async () => Math.round((await button.boundingBox())!.x))
    .toBe(Math.round(b0.x));
});
