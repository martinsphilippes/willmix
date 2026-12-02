import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Credencial e modelo da IA nas Configurações (dono, 02/12/2026;
 * docs/TRANSLATION.md, "Credencial e modelo da IA"): a chave colada fica
 * cifrada, nunca volta como campo das configurações, vale antes do AI
 * Gateway da Vercel e a tradução usa o modelo dela (Haiku).
 */
const { getSettings } = await import("@/lib/settings");
const { getAiAdapter, aiStatus } = await import("@/lib/integrations/ai");
const { saveAiCredential } = await import("@/lib/services/ai-credential");
const { getStore } = await import("@/lib/db");

beforeAll(async () => {
  await withTempStore();
});

describe("credencial da IA", () => {
  it("grava cifrada, fora dos campos, e o adaptador usa na chamada", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    const plain = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz-1234";
    await saveAiCredential(plain, "user-admin");
    const [row] = await getStore().list("settings", {
      filter: { key: "ai.credentials" },
    });
    expect(JSON.stringify(row.value)).not.toContain(plain);
    expect(row.value).toMatchObject({ provider: "anthropic", last4: "1234" });

    const settings = await getSettings();
    // Nunca como campo (não vai para a tela).
    expect(JSON.stringify(settings)).not.toContain("v1:");
    expect(Object.keys(settings)).not.toContain("ai.credentials");

    const status = aiStatus(settings);
    expect(status).toMatchObject({
      mode: "api",
      provider: "anthropic",
      source: "screen",
      stored: { provider: "anthropic", last4: "1234" },
      translationModel: "claude-haiku-5-5",
    });

    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ content: [{ type: "text", text: '{"ok":true}' }] }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const adapter = getAiAdapter(settings, "translation");
      expect(adapter.model).toBe("claude-haiku-5-5");
      await adapter.complete("x");
      const [, init] = fetchMock.mock.calls[0] as unknown as [
        string,
        RequestInit,
      ];
      expect((init.headers as Record<string, string>)["x-api-key"]).toBe(
        plain,
      );
      expect(JSON.parse(String(init.body)).model).toBe("claude-haiku-5-5");
    } finally {
      vi.unstubAllGlobals();
    }
    // O modelo geral segue o das Configurações.
    expect(getAiAdapter(settings).model).toBe(settings.aiModel);
  });

  it("chave do gateway vai pelo gateway; tirar volta ao modo sem chave", async () => {
    await saveAiCredential("vck_abcdefghijklmnopqrstuvwxyz9876", "user-admin");
    let settings = await getSettings();
    expect(aiStatus(settings)).toMatchObject({
      provider: "gateway",
      model: "anthropic/claude-sonnet-5.5",
      translationModel: "anthropic/claude-haiku-5.5",
    });
    await saveAiCredential(null, "user-admin");
    settings = await getSettings();
    expect(aiStatus(settings)).toMatchObject({ mode: "manual", stored: null });
  });
});
