import { describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Texto no idioma de quem escreveu (dono, 21/12/2026; docs/TRANSLATION.md,
 * "Nunca para o idioma de quem escreveu"): o texto marcado com o idioma de
 * quem o escreveu (ou do Sankhya, como português) não é traduzido para esse
 * idioma; os outros idiomas seguem traduzindo.
 */
withTempStore();

const own = await import("@/lib/services/own-language");
const { setSetting } = await import("@/lib/settings");
const { getStore } = await import("@/lib/db");
const { translateScreenTexts, resetNameIndex } =
  await import("@/lib/services/text-translation");
type AiAdapter = import("@/lib/integrations/ai").AiAdapter;

function fakeAi() {
  const calls: string[][] = [];
  const adapter: AiAdapter = {
    mode: "api",
    model: "test",
    async complete(prompt: string) {
      const raw = prompt.split("<texts>\n")[1].split("\n</texts>")[0];
      const items = JSON.parse(raw) as { i: number; text: string }[];
      calls.push(items.map((x) => x.text));
      const json = {
        items: items.map((x) => ({ i: x.i, t: `[tr] ${x.text}` })),
      } as Record<string, unknown>;
      return { text: JSON.stringify(json), json };
    },
  };
  return { adapter, calls };
}

describe("regras puras", () => {
  it("a chave junta os espaços e muda com o idioma", () => {
    expect(own.ownTextKey("pt", "  Storage   box ")).toBe(
      own.ownTextKey("pt", "Storage box"),
    );
    expect(own.ownTextKey("pt", "Storage box")).not.toBe(
      own.ownTextKey("zh", "Storage box"),
    );
  });

  it("os textos de uma gravação, também nos campos JSON, sem códigos", () => {
    expect(
      own.writtenTexts({
        name: "Storage box",
        sku: "WX25267",
        packing: { variations: [{ label: "Dark blue" }] },
        qty: 12,
      }),
    ).toEqual(["Storage box", "Dark blue"]);
  });

  it("quem escreve em português ou inglês não marca o ideograma copiado", () => {
    expect(own.ownTextsOf("pt", ["Storage box", "玻璃杯"])).toEqual([
      "Storage box",
    ]);
    expect(own.ownTextsOf("zh", ["Storage box", "玻璃杯"])).toEqual([
      "Storage box",
      "玻璃杯",
    ]);
  });
});

describe("tradução da tela", () => {
  it("o texto marcado em português fica como está para quem vê em português e é traduzido para os outros", async () => {
    await setSetting("autoTranslateScreens", true);
    resetNameIndex();
    const store = getStore();
    await store.upsertMany!(
      "text_translations",
      own.ownRows("pt", ["Storage box with lid"]),
    );
    const { adapter, calls } = fakeAi();
    const pt = await translateScreenTexts(
      "pt",
      ["Storage box with lid", "Glass cup with handle"],
      { adapter },
    );
    expect(pt.results["Storage box with lid"]).toBeNull();
    expect(pt.results["Glass cup with handle"]).toBe(
      "[tr] Glass cup with handle",
    );
    expect(calls.flat()).not.toContain("Storage box with lid");

    const zh = await translateScreenTexts("zh", ["Storage box with lid"], {
      adapter,
    });
    expect(zh.results["Storage box with lid"]).toBe(
      "[tr] Storage box with lid",
    );
  });

  it("a marca vale por cima de uma tradução já guardada", async () => {
    await setSetting("autoTranslateScreens", true);
    const { adapter } = fakeAi();
    const first = await translateScreenTexts("pt", ["Red ceramic mug"], {
      adapter,
    });
    expect(first.results["Red ceramic mug"]).toBe("[tr] Red ceramic mug");
    await getStore().upsertMany!(
      "text_translations",
      own.ownRows("pt", ["Red ceramic mug"]),
    );
    const again = await translateScreenTexts("pt", ["Red ceramic mug"], {
      adapter,
    });
    expect(again.results["Red ceramic mug"]).toBeNull();
  });

  it("fora de uma requisição (job, teste), a gravação não marca nada", async () => {
    const store = getStore();
    await own.noteOwnLanguageWrite(store, "products", { name: "Bamboo tray" });
    const rows = await store.list("text_translations", {
      filter: { id: own.ownTextKey("pt", "Bamboo tray") },
    });
    expect(rows).toEqual([]);
  });
});
