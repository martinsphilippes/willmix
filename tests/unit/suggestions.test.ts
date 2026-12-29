import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/* Modo Sugestão (docs/SUGESTOES.md): quem grava, o que vale e as abas. */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-wm-method": "POST" }),
  cookies: async () => ({
    get: (name: string) =>
      jar.has(name) ? { name, value: jar.get(name) } : undefined,
  }),
}));

withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const service = await import("@/lib/services/suggestions");
const { ProfileViewReadonlyError } = await import("@/lib/db/test-scope");

const userOf = async (email: string) =>
  (await getStore().list("users", { filter: { email } }))[0];
const input = {
  body: "Botão maior",
  path: "/app/tasks",
  pageTitle: "Pendências",
  selector: "main > h1",
  elementTag: "<h1>",
  elementText: "Pendências",
  viewport: "1440x900",
  viewProfile: null,
  elementPhoto: null,
  pagePhoto: null,
  audio: null,
};

beforeAll(async () => {
  await seedDemo();
});
beforeEach(() => jar.clear());

describe("Modo Sugestão", () => {
  it("a Visão deixa criar a sugestão, e nada além dela", async () => {
    const admin = await userOf("admin@wellmix.com");
    jar.set("wm_view", "role:supplier");
    const row = await service.createSuggestion(admin, {
      ...input,
      viewProfile: "role:supplier",
    });
    expect(row).toMatchObject({
      userId: admin.id,
      viewProfile: "role:supplier",
    });
    await expect(
      service.triageSuggestion(admin, row.id, "discarded"),
    ).rejects.toThrow(ProfileViewReadonlyError);
  });

  it("quem é de fora não sugere, e só o administrador marca", async () => {
    const supplier = await userOf("supplier.a@china.com");
    await expect(service.createSuggestion(supplier, input)).rejects.toThrow();
    const operator = await userOf("operador@wellmix.com");
    const row = await service.createSuggestion(operator, input);
    await expect(
      service.triageSuggestion(operator, row.id, "analyzing"),
    ).rejects.toThrow();
  });

  it("pede texto ou voz, e recusa o que não é foto nem voz", async () => {
    const admin = await userOf("admin@wellmix.com");
    await expect(
      service.createSuggestion(admin, { ...input, body: "" }),
    ).rejects.toThrow("suggestion_empty");
    await expect(
      service.createSuggestion(admin, {
        ...input,
        pagePhoto: new File(["<html>"], "x.jpg", { type: "image/jpeg" }),
      }),
    ).rejects.toThrow("suggestion_photo_invalid");
    await expect(
      service.createSuggestion(admin, {
        ...input,
        audio: new File(["x"], "x", { type: "text/html" }),
      }),
    ).rejects.toThrow("suggestion_audio_invalid");
    const voice = await service.createSuggestion(admin, {
      ...input,
      body: "",
      audio: new File(["x"], "voz", { type: "audio/webm;codecs=opus" }),
    });
    expect(voice).toMatchObject({ body: null, audioMime: "audio/webm" });
    expect(voice.audioKey).toBeTruthy();
  });

  it("só o administrador edita o texto, e o anterior fica na Auditoria", async () => {
    const admin = await userOf("admin@wellmix.com");
    const operator = await userOf("operador@wellmix.com");
    const row = await service.createSuggestion(operator, input);
    await expect(
      service.editSuggestion(operator, row.id, "Outro"),
    ).rejects.toThrow();
    await expect(service.editSuggestion(admin, row.id, "")).rejects.toThrow(
      "suggestion_empty",
    );
    await service.editSuggestion(admin, row.id, "Botão maior e azul");
    expect(await getStore().get("suggestions", row.id)).toMatchObject({
      body: "Botão maior e azul",
      userId: operator.id,
      userName: operator.name,
    });
    const log = await getStore().list("audit_log", {
      filter: { entityId: row.id },
    });
    expect(log).toHaveLength(1);
    expect(log[0].before).toEqual({ body: "Botão maior" });
  });

  it("a aba segue a marca do administrador, e o resultado vence", async () => {
    const admin = await userOf("admin@wellmix.com");
    const row = await service.createSuggestion(admin, input);
    expect(service.suggestionTab(row)).toBe("open");
    await service.triageSuggestion(admin, row.id, "discarded");
    const read = async () => (await getStore().get("suggestions", row.id))!;
    expect(service.suggestionTab(await read())).toBe("discarded");
    await service.triageSuggestion(admin, row.id, null);
    expect(service.suggestionTab(await read())).toBe("open");
    expect(
      service.suggestionTab({
        ...row,
        resolved: false,
        resolution: "dismissed",
      }),
    ).toBe("done");
  });
});
