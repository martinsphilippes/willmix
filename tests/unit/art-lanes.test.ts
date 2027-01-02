import { describe, expect, it } from "vitest";
import {
  RETIRED_ART_KEYS,
  artLaneRequirements,
  blockedBy,
  isRetiredInspectionItem,
  prerequisitesOf,
} from "@/lib/purchase-lanes";

/*
 * Arte, um processo só (dono, 05/12/2026; docs/ARTWORK.md): em todo pedido a
 * arte é por produto; a agência só começa com o die cut e a foto em alta
 * do produto (17/12/2026); a
 * aprovação é a da Wellmix. A arte do pedido inteiro, a aprovação do
 * fornecedor e a do material de arte pelo Comprador saem quando pendentes.
 */
describe("arte por produto", () => {
  it("quatro itens por produto: die cut e foto do fornecedor, arte de quem faz, validação da Wellmix", () => {
    const reqs = artLaneRequirements(
      [
        { id: "a", name: "Copo" },
        { id: "b", name: "Jarra" },
      ],
      "agency",
    );
    expect(reqs.map((r) => [r.key, r.role])).toEqual([
      ["die_cut__a", "supplier"],
      ["hd_photo__a", "supplier"],
      ["art__a", "agency"],
      ["die_cut__b", "supplier"],
      ["hd_photo__b", "supplier"],
      ["art__b", "agency"],
    ]);
    expect(
      artLaneRequirements([{ id: "a", name: "Copo" }], "operator")[2].role,
    ).toBe("operator");
  });

  it("a arte espera a Embalagem 100%: die cut, foto em alta e prazo de todos os produtos (dono, 17/12/2026)", () => {
    expect(prerequisitesOf("art__a")).toEqual([
      "die_cut__a",
      "hd_photo__a",
      "lead_time_confirmed__a",
      "certificate__a",
    ]);
    const done = (key: string) => ({ key, status: "done" as const });
    const open = (key: string) => ({ key, status: "pending" as const });
    const full = [
      done("die_cut__a"),
      done("hd_photo__a"),
      done("lead_time_confirmed__a"),
      done("die_cut__b"),
      done("hd_photo__b"),
      done("lead_time_confirmed__b"),
      open("art__a"),
      open("art__b"),
    ];
    expect(blockedBy("art__a", full)).toEqual([]);
    // Um item de outro produto aberto segura a arte de todos.
    const otherOpen = full.map((r) =>
      r.key === "lead_time_confirmed__b" ? open(r.key) : r,
    );
    expect(blockedBy("art__a", otherOpen)).toEqual(["lead_time_confirmed__b"]);
    expect(blockedBy("art__b", otherOpen)).toEqual(["lead_time_confirmed__b"]);
    // Os do próprio produto vêm primeiro (o "Espera:" da tela).
    const both = otherOpen.map((r) =>
      r.key === "hd_photo__a" ? open(r.key) : r,
    );
    expect(blockedBy("art__a", both)).toEqual([
      "hd_photo__a",
      "lead_time_confirmed__b",
    ]);
  });

  it("a arte espera o certificado de cada produto do pedido que precisa dele (dono, 02/01/2027)", () => {
    const done = (key: string) => ({ key, status: "done" as const });
    const open = (key: string) => ({ key, status: "pending" as const });
    const packaging = ["a", "b"].flatMap((i) => [
      done(`die_cut__${i}`),
      done(`hd_photo__${i}`),
      done(`lead_time_confirmed__${i}`),
      open(`art__${i}`),
    ]);
    // Só o produto b precisa de certificado: segura a arte do pedido inteiro.
    const waiting = [...packaging, open("certificate__b")];
    expect(blockedBy("art__a", waiting)).toEqual(["certificate__b"]);
    expect(blockedBy("art__b", waiting)).toEqual(["certificate__b"]);
    // Com ele na mão, libera; o selo (feito depois) não segura.
    const ready = [...packaging, done("certificate__b"), open("art_final__b")];
    expect(blockedBy("art__a", ready)).toEqual([]);
    expect(blockedBy("art__b", ready)).toEqual([]);
    // A Embalagem aparece antes do certificado no "Espera:".
    expect(
      blockedBy("art__b", [
        ...waiting.filter((r) => r.key !== "hd_photo__b"),
        open("hd_photo__b"),
      ]),
    ).toEqual(["hd_photo__b", "certificate__b"]);
  });

  it("a arte antiga pendente e não obrigatória sai das telas; a concluída fica como histórico", () => {
    for (const key of RETIRED_ART_KEYS) {
      expect(
        isRetiredInspectionItem({ key, required: false, status: "pending" }),
      ).toBe(true);
      expect(
        isRetiredInspectionItem({ key, required: false, status: "done" }),
      ).toBe(false);
      expect(
        isRetiredInspectionItem({ key, required: true, status: "pending" }),
      ).toBe(false);
    }
  });
});
