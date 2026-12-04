import { defineConfig } from "@playwright/test";

/*
 * Caminho C do treinamento do Fornecedor: o pedido de compra, da criação ao
 * embarque (f2-m6-* a f2-fim), e os casos EXW (f2-exw-*) e compra programada
 * (f2-prog-*). Sem webServer: o teste sobe o portal de treino (lib.mjs, modo
 * memória) na porta TREINO_PORTA (3203) com a pasta TREINO_DADOS (.data-c).
 *
 *   cd /home/user/willmix && TREINO_PORTA=3203 TREINO_DADOS=.data-c \
 *     npx playwright test --config treinamentos/_demo/e2e/playwright.pedido.config.ts --trace off
 *
 * Uma etapa só (parte do ponto anterior, já salvo): `--grep "<nome da etapa>"`.
 */
const port = process.env.TREINO_PORTA ?? "3203";

export default defineConfig({
  testDir: ".",
  testMatch: /caminho-pedido\.spec\.ts$/,
  timeout: 20 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir:
    "/tmp/claude-0/-home-user-willmix/9b742462-8df9-5b7e-be97-cc39db36a37c/scratchpad/pw-pedido",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    viewport: { width: 1600, height: 1000 },
    screenshot: "only-on-failure",
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
    launchOptions: { args: ["--lang=pt-BR"] },
  },
});
