import { defineConfig } from "@playwright/test";

/*
 * Caminho B do treinamento do Fornecedor: cotação de compra (f2-m4-*) e o
 * book lançado pelo parceiro Supplier/Trading e Factory (f2-m12-*).
 * Sem webServer: o teste sobe o portal de treino (lib.mjs, modo memória) na
 * porta TREINO_PORTA (3202) com a pasta TREINO_DADOS (.data-b).
 *
 *   cd /home/user/willmix && TREINO_PORTA=3202 TREINO_DADOS=.data-b \
 *     npx playwright test --config treinamentos/_demo/e2e/playwright.cotacao.config.ts --trace off
 */
const port = process.env.TREINO_PORTA ?? "3202";

export default defineConfig({
  testDir: ".",
  testMatch: /caminho-cotacao\.spec\.ts$/,
  timeout: 20 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "/tmp/claude-0/-home-user-willmix/9b742462-8df9-5b7e-be97-cc39db36a37c/scratchpad/pw-cotacao",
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
