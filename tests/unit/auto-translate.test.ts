import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md): o que
 * vai para a tradução, o molde com os números, o palpite do idioma e o cache
 * no banco (a IA é chamada uma vez por texto e idioma).
 */
withTempStore();

const at = await import("@/lib/auto-translate");
const { setSetting } = await import("@/lib/settings");
const { getStore, USER_EXTRA_DEFAULTS } = await import("@/lib/db");
const { translateScreenTexts, screenTranslationOn, isUiText, resetNameIndex } =
  await import("@/lib/services/text-translation");
type AiAdapter = import("@/lib/integrations/ai").AiAdapter;

/** IA de teste: traduz para "[en] texto" e conta as chamadas. */
function fakeAi(answer?: (texts: string[]) => unknown) {
  const calls: string[][] = [];
  const adapter: AiAdapter = {
    mode: "api",
    model: "test",
    async complete(prompt: string) {
      const raw = prompt.split("<texts>\n")[1].split("\n</texts>")[0];
      const items = JSON.parse(raw) as { i: number; text: string }[];
      const texts = items.map((x) => x.text);
      calls.push(texts);
      const json = (answer?.(texts) ?? {
        items: items.map((x) => ({
          i: x.i,
          t: x.text.startsWith("Hello") ? null : `[en] ${x.text}`,
        })),
      }) as Record<string, unknown>;
      return { text: JSON.stringify(json), json };
    },
  };
  return { adapter, calls };
}

describe("regras puras", () => {
  it("códigos, números e links não vão para a tradução", () => {
    for (const t of [
      "WX25267",
      "40HC",
      "12,50",
      "PO-2026/12",
      "a",
      "https://x.com/a",
      "ok@x.com",
    ])
      expect(at.isTranslatable(t), t).toBe(false);
    for (const t of [
      "Caneca de cerâmica",
      "玻璃杯",
      "Glass cup 300 ml",
      "Tampa",
    ])
      expect(at.isTranslatable(t), t).toBe(true);
  });

  it("o molde troca os números por marcas e eles voltam no lugar", () => {
    const { template, numbers } = at.textTemplate(
      "Caixa  com 24 peças, 1.250 g",
    );
    expect(template).toBe("Caixa com ⟦0⟧ peças, ⟦1⟧ g");
    expect(numbers).toEqual(["24", "1.250"]);
    expect(at.fillTemplate("Box with ⟦0⟧ pieces, ⟦1⟧ g", numbers)).toBe(
      "Box with 24 pieces, 1.250 g",
    );
    // A tradução que perdeu um número não vale.
    expect(at.fillTemplate("Box with pieces", numbers)).toBeNull();
  });

  it("palpite do idioma só quando é claro", () => {
    expect(at.guessLocale("玻璃杯带盖")).toBe("zh");
    expect(at.guessLocale("Caixa com tampa para o pedido")).toBe("pt");
    expect(at.guessLocale("Box with lid for the order")).toBe("en");
    expect(at.guessLocale("Caneca")).toBeNull();
  });

  it("todo texto em outro idioma vai para os outros dois, também para o português", () => {
    // Quem vê em português recebe o inglês, também o curto sem palavras comuns.
    expect(at.wantsTranslation("Glass jug 1.5L", "pt")).toBe(true);
    expect(at.wantsTranslation("Box with lid for the order", "pt")).toBe(true);
    expect(at.wantsTranslation("玻璃杯带盖", "pt")).toBe(true);
    // Em inglês e chinês, o português e o resto vão.
    expect(at.wantsTranslation("Caixa com tampa para o pedido", "en")).toBe(
      true,
    );
    expect(at.wantsTranslation("玻璃杯带盖", "en")).toBe(true);
    expect(at.wantsTranslation("Caixa com tampa para o pedido", "zh")).toBe(
      true,
    );
    expect(at.wantsTranslation("Box with lid for the order", "zh")).toBe(true);
    // O que já está com certeza no idioma de quem vê não vai.
    expect(at.wantsTranslation("Caixa com tampa para o pedido", "pt")).toBe(
      false,
    );
    expect(at.wantsTranslation("Box with lid for the order", "en")).toBe(false);
    expect(at.wantsTranslation("玻璃杯带盖", "zh")).toBe(false);
    // Código e número não vão em nenhum idioma.
    expect(at.wantsTranslation("WX25267", "pt")).toBe(false);
  });
});

describe("texto da interface", () => {
  it("o que vem do dicionário do idioma não vai à IA", async () => {
    const { translator } = await import("@/i18n");
    const t = translator("en");
    expect(isUiText("en", t("nav.products"))).toBe(true);
    expect(isUiText("en", t("autoTranslate.note"))).toBe(true);
    expect(isUiText("pt", translator("pt")("nav.products"))).toBe(true);
    expect(isUiText("en", "Jarra de vidro 1,5 L")).toBe(false);
    // Valor com {preenchimento} também é reconhecido.
    expect(isUiText("en", t("rollout.error", { code: "forbidden" }))).toBe(
      true,
    );
    // O texto em inglês não é da interface em português.
    expect(isUiText("pt", t("autoTranslate.note"))).toBe(false);
  });
});

describe("serviço", () => {
  beforeAll(async () => {
    await setSetting("autoTranslateScreens", true);
  });

  it("traduz pela IA, guarda e da segunda vez não chama de novo", async () => {
    const { adapter, calls } = fakeAi();
    const first = await translateScreenTexts(
      "en",
      ["Caneca de cerâmica 300 ml", "Hello world", "WX25267"],
      { adapter },
    );
    expect(first.results["Caneca de cerâmica 300 ml"]).toBe(
      "[en] Caneca de cerâmica 300 ml",
    );
    // Já no idioma de destino e código: ficam como estão.
    expect(first.results["Hello world"]).toBeNull();
    expect(first.results["WX25267"]).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(["Caneca de cerâmica ⟦0⟧ ml", "Hello world"]);

    // Outro número, mesmo molde: sai do banco, sem a IA.
    const again = await translateScreenTexts(
      "en",
      ["Caneca de cerâmica 450 ml", "Hello world"],
      { adapter },
    );
    expect(again.results["Caneca de cerâmica 450 ml"]).toBe(
      "[en] Caneca de cerâmica 450 ml",
    );
    expect(calls).toHaveLength(1);
    expect(
      (await getStore().list("text_translations", { filter: { target: "en" } }))
        .length,
    ).toBe(2);
  });

  it("nome de pessoa, login e empresa não são traduzidos (dono, 10/12/2026)", async () => {
    await getStore().create("users", {
      ...USER_EXTRA_DEFAULTS,
      email: "well@wellmix.example",
      name: "Well",
      role: "admin",
      partyId: null,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
    });
    await getStore().create("parties", {
      type: "customer",
      name: "Casa Bonita Utilidades",
      legalName: "CASA BONITA UTILIDADES DOMESTICAS LTDA",
      country: "BR",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      active: true,
    } as never);
    resetNameIndex();
    const { adapter, calls } = fakeAi();
    const r = await translateScreenTexts(
      "zh",
      [
        "Well",
        "Well · well@wellmix.example",
        "Aprovado por Well em 3 dias",
        "CASA BONITA UTILIDADES DOMESTICAS LTDA",
        "Pedido da Casa Bonita Utilidades enviado",
        "The product works well",
      ],
      { adapter },
    );
    // Só o nome (ou o login): fica, sem a IA.
    expect(r.results["Well"]).toBeNull();
    expect(r.results["Well · well@wellmix.example"]).toBeNull();
    // Dentro do texto, o nome vai à IA como marca e volta igual.
    expect(r.results["CASA BONITA UTILIDADES DOMESTICAS LTDA"]).toBeNull();
    // "well" minúsculo no inglês não é o login "Well".
    expect(calls).toEqual([
      [
        "Aprovado por ⟪0⟫ em ⟦0⟧ dias",
        "Pedido da ⟪0⟫ enviado",
        "The product works well",
      ],
    ]);
    expect(r.results["Pedido da Casa Bonita Utilidades enviado"]).toBe(
      "[en] Pedido da Casa Bonita Utilidades enviado",
    );
    expect(r.results["Aprovado por Well em 3 dias"]).toBe(
      "[en] Aprovado por Well em 3 dias",
    );
    // Tradução que perde o nome não vale.
    const lost = fakeAi((texts) => ({
      items: texts.map((_, i) => ({ i, t: "Aprovado por Bem em ⟦0⟧ dias" })),
    }));
    const r2 = await translateScreenTexts(
      "en",
      ["Aprovado por Well em 5 dias"],
      {
        adapter: lost.adapter,
      },
    );
    expect(r2.pending).toEqual(["Aprovado por Well em 5 dias"]);
  });

  it("cada idioma é uma tradução própria", async () => {
    const { adapter, calls } = fakeAi();
    await translateScreenTexts("zh", ["Caneca de cerâmica 300 ml"], {
      adapter,
    });
    expect(calls).toHaveLength(1);
  });

  it("resposta que perde o número ou falha fica pendente e não é guardada", async () => {
    const { adapter } = fakeAi((texts) => ({
      items: texts.map((_, i) => ({ i, t: "Bad box" })),
    }));
    const r = await translateScreenTexts("en", ["Tampa com 12 furos"], {
      adapter,
    });
    expect(r.results["Tampa com 12 furos"]).toBeUndefined();
    expect(r.pending).toEqual(["Tampa com 12 furos"]);

    const broken: AiAdapter = {
      mode: "api",
      model: "test",
      complete: async () => {
        throw new Error("rate_limited");
      },
    };
    const r2 = await translateScreenTexts("en", ["Alça de silicone"], {
      adapter: broken,
    });
    expect(r2.pending).toEqual(["Alça de silicone"]);
  });

  it("sem IA de verdade a rota não traduz; a chave desligada apaga a tela", async () => {
    await setSetting("aiMode", "MANUAL");
    expect(await screenTranslationOn()).toBe(false);
    expect(
      (await translateScreenTexts("en", ["Alça de silicone"])).results,
    ).toEqual({});
    await setSetting("aiMode", "MOCK");
    expect(await screenTranslationOn()).toBe(true);
    // Mock: a tela liga, mas nada é traduzido de mentira.
    expect(
      (await translateScreenTexts("en", ["Alça de silicone"])).results,
    ).toEqual({});
    await setSetting("autoTranslateScreens", false);
    expect(await screenTranslationOn()).toBe(false);
  });
});
