import { describe, expect, it } from "vitest";
import { sortOptionsByLabel, typedOver } from "@/components/option-list";

/*
 * Listas de seleção com busca (dono, 05/12/2026; docs/ARQUITETURA.md,
 * "Listas de seleção com busca"): a lista visível em ordem alfabética.
 */
describe("sortOptionsByLabel", () => {
  const label = (o: { label: string }) => o.label;

  it("ordena sem acento nem caixa e com número natural", () => {
    const out = sortOptionsByLabel(
      [
        { label: "Zeta" },
        { label: "ábaco" },
        { label: "Item 10" },
        { label: "Item 2" },
        { label: "beta" },
      ],
      label,
    );
    expect(out.map(label)).toEqual([
      "ábaco",
      "beta",
      "Item 2",
      "Item 10",
      "Zeta",
    ]);
  });

  it("mantém a opção vazia no alto", () => {
    const out = sortOptionsByLabel(
      [
        { value: "b", label: "Bravo" },
        { value: "", label: "Todos" },
        { value: "a", label: "Alfa" },
      ],
      label,
      { isBlank: (o) => o.value === "" },
    );
    expect(out.map(label)).toEqual(["Todos", "Alfa", "Bravo"]);
  });

  it("ordena dentro de cada grupo, que fica onde estava", () => {
    const out = sortOptionsByLabel(
      [
        { group: "Equipe", label: "Vendas" },
        { group: "Equipe", label: "Cadastro" },
        { group: "Parceiros", label: "Trading" },
        { group: "Parceiros", label: "Agência" },
      ],
      label,
      { groupOf: (o) => o.group },
    );
    expect(out.map(label)).toEqual([
      "Cadastro",
      "Vendas",
      "Agência",
      "Trading",
    ]);
  });

  it("não muda a lista recebida", () => {
    const list = [{ label: "b" }, { label: "a" }];
    sortOptionsByLabel(list, label);
    expect(list.map(label)).toEqual(["b", "a"]);
  });
});

describe("typedOver", () => {
  it("tira a escolha que o campo mostrava e fica só o que entrou", () => {
    expect(typedOver("CHINAvaso", "CHINA")).toBe("vaso");
    expect(typedOver("vasoCHINA", "CHINA")).toBe("vaso");
    expect(typedOver("vaso", "CHINA")).toBe("vaso");
    expect(typedOver("vaso", "")).toBe("vaso");
  });
});
