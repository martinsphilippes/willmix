import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config.mts";

/** `npm run test-seed:build`: monta o retrato da carga de teste. */
const config = mergeConfig(
  base,
  defineConfig({ test: { testTimeout: 600_000 } }),
);
config.test!.include = ["tests/seed/**/*.seed.ts"];
export default config;
