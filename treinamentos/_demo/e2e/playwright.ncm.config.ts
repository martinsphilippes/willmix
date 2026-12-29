import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

/*
 * Caminho do treinamento do Despachante (Mesa do NCM): o
 * servidor de treino sobe pelo próprio teste (`subirServidor()` do
 * `_pipeline/lib.mjs`), na porta TREINO_PORTA e com a pasta TREINO_DADOS.
 *
 *   TREINO_PORTA=3502 TREINO_DADOS=.data-ncm npx playwright test \
 *     --config treinamentos/_demo/e2e/playwright.ncm.config.ts --trace off
 */
const port = process.env.TREINO_PORTA ?? "3502";

export default defineConfig({
  testDir: ".",
  testMatch: "caminho-ncm.spec.ts",
  timeout: 20 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: path.join(os.tmpdir(), "pw-ncm"),
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    viewport: { width: 1920, height: 1080 },
    screenshot: "only-on-failure",
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
  },
});
