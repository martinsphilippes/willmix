import { expect, test } from "./fixtures";
import { login } from "./helpers";

/*
 * Guia Wellmix no portal (dono, 15/12/2026; docs/GUIDE.md): o balão no canto
 * para os administradores, os logins do Well e a Maria Luiza; o Guia no
 * Treinamento; o botão "Verificar as fontes" em cada resposta; e o Guia
 * fechado enquanto a prova final de um curso está aberta (na tela e no
 * servidor). No modo memória, a IA responde com um texto de teste.
 */

test("o administrador pergunta ao Guia pelo balão e confere as fontes", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  const button = page.locator("[data-guide-button]");
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('[data-guide-panel="open"]')).toBeVisible();
  const guide = page.frameLocator('[data-guide-frame="bubble"]');
  // A base carrega (documentação, cursos e Plataforma).
  await expect(guide.locator("#estado-base")).toContainText("Base de", {
    timeout: 60_000,
  });
  await guide.locator("#pergunta").fill("Como importo um book?");
  await guide.locator("#bt-enviar").click();
  await expect(guide.getByText("Resposta de teste do Guia")).toBeVisible({
    timeout: 30_000,
  });
  const sources = guide.locator(".bt-fontes");
  await expect(sources).toContainText("Verificar as fontes");
  await sources.click();
  await expect(guide.locator("#painel-titulo")).toHaveText(
    "Fontes desta resposta",
  );
  expect(await guide.locator(".fontes-painel li").count()).toBeGreaterThan(0);
  // Fechar e abrir de novo mantém a conversa.
  await page.locator("[data-guide-close]").click();
  await expect(page.locator('[data-guide-panel="open"]')).toHaveCount(0);
});

test("a prova final aberta fecha o Guia na tela e no servidor", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await login(page, "admin@wellmix.com");
  await page.goto("/app");
  await expect(page.locator("[data-guide-button]")).toBeVisible();
  // O player do curso avisa a página do portal enquanto a prova está aberta.
  await page.evaluate(() =>
    window.postMessage({ wmGuideExam: true }, window.location.origin),
  );
  await expect(page.locator("[data-guide-bubble]")).toHaveCount(0);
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
  await page.goto("/app/training");
  await expect(page.locator("[data-guide-training]")).toHaveCount(0);
});
