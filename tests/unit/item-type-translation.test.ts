import { describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Tipo de item traduzido (docs/BOOKING.md, "Importar vários books"): o tipo
 * do nome do arquivo vai para o book em português e em maiúsculas, guardado
 * para dar sempre a mesma tradução.
 */
withTempStore();

const { translateItemType } =
  await import("@/lib/services/item-type-translation");
type AiAdapter = import("@/lib/integrations/ai").AiAdapter;

function fakeAi(map: Record<string, string>) {
  const calls: string[] = [];
  const adapter: AiAdapter = {
    mode: "api",
    model: "test",
    async complete(prompt: string) {
      const text = JSON.parse(
        prompt.split("<text>\n")[1].split("\n</text>")[0],
      );
      calls.push(text);
      return { text: "", json: { t: map[text] } } as never;
    },
  };
  return { adapter, calls };
}

describe("tipo de item traduzido", () => {
  it("traduz para o português em maiúsculas e guarda", async () => {
    const { adapter, calls } = fakeAi({ "Glass Cup": "copo de vidro" });
    expect(await translateItemType("Glass  Cup ", { adapter })).toBe(
      "COPO DE VIDRO",
    );
    // A segunda vez (mesmo tipo, outra caixa de letra) vem do cache.
    expect(await translateItemType("GLASS CUP", { adapter })).toBe(
      "COPO DE VIDRO",
    );
    expect(calls).toEqual(["Glass Cup"]);
  });

  it("sem a IA ou sem resposta, fica o texto do arquivo em maiúsculas", async () => {
    expect(await translateItemType("plush toy")).toBe("PLUSH TOY");
    const { adapter } = fakeAi({});
    expect(await translateItemType("baby car", { adapter })).toBe("BABY CAR");
    expect(await translateItemType("  ")).toBeNull();
  });
});
