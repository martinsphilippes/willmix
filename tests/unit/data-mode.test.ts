import { execSync } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dataMode } from "@/lib/env";

/*
 * O banco do portal (docs/AMBIENTE.md, "Modos de dados"). Até 24/12/2026,
 * sem a variável DATA_MODE o portal voltava sozinho para o Appwrite, parado
 * desde 11/11/2026. Agora a produção fica no Supabase mesmo sem ela, e nada
 * mais leva ao banco antigo.
 */
describe("modo de dados", () => {
  afterEach(() => vi.unstubAllEnvs());

  const mode = (env: Record<string, string>) => {
    vi.stubEnv("DATA_MODE", "");
    vi.stubEnv("VERCEL_ENV", "");
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    return dataMode();
  };

  it("DATA_MODE manda: supabase ou memory", () => {
    expect(mode({ DATA_MODE: "supabase" })).toBe("supabase");
    expect(mode({ DATA_MODE: "memory", VERCEL_ENV: "production" })).toBe(
      "memory",
    );
  });

  it("produção sem DATA_MODE fica no Supabase, também com as chaves do Appwrite na Vercel", () => {
    const antigas = {
      NEXT_PUBLIC_APPWRITE_ENDPOINT: "https://exemplo.invalid/v1",
      NEXT_PUBLIC_APPWRITE_PROJECT_ID: "p",
      APPWRITE_API_KEY: "chave-de-teste-com-mais-de-vinte",
    };
    expect(mode({ VERCEL_ENV: "production" })).toBe("supabase");
    expect(mode({ VERCEL_ENV: "production", ...antigas })).toBe("supabase");
    expect(
      mode({ VERCEL_ENV: "production", DATA_MODE: "appwrite", ...antigas }),
    ).toBe("supabase");
  });

  it("fora da produção, sem DATA_MODE, é o modo memória (nunca o banco real)", () => {
    expect(mode({})).toBe("memory");
    expect(mode({ VERCEL_ENV: "preview" })).toBe("memory");
    expect(mode({ DATA_MODE: "appwrite" })).toBe("memory");
  });

  it("nenhum código do portal usa o Appwrite", () => {
    const uses = execSync(
      `grep -rlE "node-appwrite|from \"appwrite\"|import\\(\"appwrite\"\\)|appwrite-store|appwrite/server" src scripts package.json || true`,
    )
      .toString()
      .trim();
    expect(uses).toBe("");
  });
});
