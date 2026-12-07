import { describe, expect, it } from "vitest";
import {
  MEMORIAL_COLUMNS,
  answersToKeep,
  cleanCertValues,
  columnNumber,
  memorialCells,
  memorialCsv,
  memorialMissing,
  yesNo,
  type MemorialSource,
} from "@/lib/cert-memorial";
import {
  LANE_KEYS,
  laneRequirements,
  prerequisitesOf,
} from "@/lib/purchase-lanes";
import { requirementStepOfKey } from "@/lib/flow";
import {
  MEMORIAL_QUESTIONS,
  REGISTRATION_FIELDS,
  registrationCompleteness,
} from "@/lib/product-registration";

/*
 * Memorial de certificação por produto (dono, 06/12/2026;
 * docs/CERTIFICATION.md, "Memorial de certificação por produto").
 */

const source = (over: Partial<MemorialSource> = {}): MemorialSource => ({
  code: "WB24483",
  ean: "7908816914319",
  name: "CARRINHO DE BONECAS MAGIC TOUR ROSA",
  brand: null,
  masterBoxQty: 12,
  material: null,
  registration: {
    descrPt: "CARRINHO DE BONECAS MAGIC TOUR ROSA",
    brand: "12",
    "brand:name": "WELLKIDS",
    assortmentQty: "2",
    ageRange: "3",
    remote: "N",
    sound: "N",
    piecesPerPackage: "1",
    packageType: "4",
    "packageType:name": "CAIXA",
    composition: "1,2",
    "composition:name":
      "PP (PLASTICO POLIPROPILENO) | PVC (POLICLORETO DE VINILA)",
  },
  collection: "11300000 - CARRINHOS DE BONECA",
  category: "10000000 - BRINQUEDO",
  fromBook: true,
  hasPhoto: true,
  ...over,
});

const valueOf = (cells: ReturnType<typeof memorialCells>, id: string) =>
  cells.find((c) => c.id === id)?.value ?? null;

describe("colunas da planilha", () => {
  it("seguem as letras da planilha MEMORIAL_CERTIFICAÇÃO", () => {
    const at = Object.fromEntries(
      MEMORIAL_COLUMNS.map((c) => [c.col, c.label]),
    );
    expect(at.E).toBe("Código Wellmix");
    expect(at.U).toBe("Possui EVA (Sim/Não)");
    expect(at.AQ).toBe("Qtde Peças na Embalagem");
    expect(at.AR).toBe("Precisa de Registro? (Sim/Não)");
    expect(at.AX).toBe("Lote");
    expect(new Set(MEMORIAL_COLUMNS.map((c) => c.id)).size).toBe(
      MEMORIAL_COLUMNS.length,
    );
    expect(columnNumber("AX")).toBe(50);
  });

  it("Sim/Não de qualquer jeito", () => {
    expect(yesNo("S")).toBe("Sim");
    expect(yesNo("nao")).toBe("Não");
    expect(yesNo("")).toBeNull();
  });
});

describe("o que o portal já tem e o que falta", () => {
  it("vem do cadastro do produto e do Cadastrar produto", () => {
    const cells = memorialCells(source(), {});
    expect(valueOf(cells, "code")).toBe("WB24483");
    expect(valueOf(cells, "brand")).toBe("WELLKIDS");
    expect(valueOf(cells, "collection")).toBe("11300000 - CARRINHOS DE BONECA");
    expect(valueOf(cells, "line")).toBe("10000000 - BRINQUEDO");
    expect(valueOf(cells, "masterBox")).toBe("12");
    expect(valueOf(cells, "launch")).toBe("Sim");
    expect(valueOf(cells, "ageIndication")).toBe("MAIORES DE 3 ANOS");
    expect(valueOf(cells, "remote")).toBe("Não");
    expect(valueOf(cells, "mainMaterial")).toBe("PP (PLASTICO POLIPROPILENO)");
    expect(valueOf(cells, "secondaryMaterial")).toBe(
      "PVC (POLICLORETO DE VINILA)",
    );
    expect(cells.find((c) => c.id === "brand")?.origin).toBe("registration");
  });

  it("pede à Wellmix as perguntas de segurança que o portal não tem", () => {
    const missing = memorialMissing(memorialCells(source(), {}));
    expect(missing).toEqual([
      "ageRestriction",
      "eva",
      "powder",
      "cord",
      "magnet",
      "battery",
      "laser",
      "staple",
      "plasticBag",
      "metalClasp",
    ]);
  });

  it("os dados da pilha só com pilha", () => {
    const answers = {
      ageRestriction: "MAIORES DE 3 ANOS",
      eva: "Não",
      powder: "Não",
      cord: "Não",
      magnet: "Não",
      battery: "Sim",
      laser: "Não",
      staple: "Sim",
      plasticBag: "Sim",
      metalClasp: "Sim",
    };
    expect(memorialMissing(memorialCells(source(), answers))).toEqual([
      "batteryQty",
      "batteryType",
      "batteryIncluded",
    ]);
    const none = memorialCells(source(), { ...answers, battery: "Não" });
    expect(memorialMissing(none)).toEqual([]);
    expect(none.find((c) => c.id === "batteryQty")?.shown).toBe(false);
  });

  it("produto sem cadastro: pede também o básico", () => {
    const missing = memorialMissing(
      memorialCells(
        source({
          code: null,
          ean: null,
          masterBoxQty: null,
          registration: {},
          fromBook: false,
        }),
        {},
      ),
    );
    for (const id of [
      "code",
      "ean",
      "brand",
      "masterBox",
      "launch",
      "packaging",
      "ageIndication",
      "remote",
      "sound",
      "mainMaterial",
      "piecesInPackage",
    ])
      expect(missing).toContain(id);
  });

  it("guarda só o que difere do que o portal tem", () => {
    const kept = answersToKeep(source(), {
      code: "WB24483",
      eva: "nao",
      masterBox: "12 pcs",
      ageIndication: "MAIORES DE 4 ANOS",
      unknown: "x",
    });
    expect(kept).toEqual({ eva: "Não", ageIndication: "MAIORES DE 4 ANOS" });
    const cells = memorialCells(source(), kept);
    expect(cells.find((c) => c.id === "eva")?.origin).toBe("answer");
    expect(valueOf(cells, "ageIndication")).toBe("MAIORES DE 4 ANOS");
  });

  it("a parte da certificadora", () => {
    expect(
      cleanCertValues({
        needsRegistration: "S",
        registrationNumber: "004089/2024",
        validUntil: "2027-10-31",
        lot: "HD8YWC",
        other: "x",
      }),
    ).toEqual({
      needsRegistration: "Sim",
      registrationNumber: "004089/2024",
      validUntil: "2027-10-31",
      lot: "HD8YWC",
    });
  });
});

describe("planilha para baixar", () => {
  it("as colunas nas mesmas letras, com Data e TrackID", () => {
    const csv = memorialCsv({
      date: "03/10/2026",
      trackId: "119460",
      rows: [{ values: { code: "WB24483", lot: "HD8YWC" } }],
    });
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines).toHaveLength(4);
    const cells = lines.map((l) => l.split(";"));
    expect(cells[0][columnNumber("F") - 1]).toBe("Data:");
    expect(cells[0][columnNumber("J") - 1]).toBe("119460");
    expect(cells[1][columnNumber("AR") - 1]).toBe("CERTIFICAÇÃO");
    expect(cells[2][columnNumber("E") - 1]).toBe("Código Wellmix");
    expect(cells[3][columnNumber("E") - 1]).toBe("WB24483");
    expect(cells[3][columnNumber("AX") - 1]).toBe("HD8YWC");
  });
});

describe("item do memorial no pedido", () => {
  const items = [{ id: "a", name: "Copo" }];

  it("nasce antes do certificado e o certificado espera por ele (dono, 06/12/2026)", () => {
    const all = laneRequirements(items, { art: "agency", ocp: "ocp" });
    const keys = all.map((r) => r.key);
    const memorial = `${LANE_KEYS.memorial}__a`;
    expect(keys.indexOf(memorial)).toBeLessThan(keys.indexOf("certificate__a"));
    expect(all.find((r) => r.key === memorial)?.role).toBe("operator");
    expect(prerequisitesOf("certificate__a")).toEqual([memorial]);
    expect(requirementStepOfKey(memorial)).toBe("order/certification");
  });

  it("produto já certificado pelo período do pedido: sem memorial", () => {
    const all = laneRequirements(
      [{ id: "a", name: "Copo", certificationCovered: true }],
      { art: "agency", ocp: "ocp" },
    );
    expect(all.some((r) => r.key.startsWith(LANE_KEYS.memorial))).toBe(false);
  });
});

describe("perguntas do memorial no Cadastrar produto (dono, 06/12/2026)", () => {
  it("são campos só do portal, sem resposta padrão e fora da completude", () => {
    const fields = REGISTRATION_FIELDS.filter((f) => f.memorial);
    expect(fields.map((f) => f.id)).toEqual(
      MEMORIAL_QUESTIONS.map(([id]) => id),
    );
    for (const f of fields) {
      expect(f.portalOnly).toBe(true);
      expect(f.section).toBe("certs");
      expect(f.initial).toBeUndefined();
    }
    const counted = registrationCompleteness({}).total;
    expect(
      registrationCompleteness({ cmAgeRestriction: "Menores de 3" }).total,
    ).toBe(counted);
  });

  it("o que foi respondido no cadastro chega pronto ao memorial", () => {
    const answered = source({
      registration: {
        ...source().registration,
        cmAgeRestriction: "NÃO RECOMENDÁVEL PARA MENORES DE 3 ANOS",
        cmEva: "N",
        cmPowder: "N",
        cmCord: "N",
        cmMagnet: "S",
        cmLaser: "N",
        cmStaple: "N",
        cmPlasticBag: "S",
        cmMetalClasp: "N",
      },
    });
    const cells = memorialCells(answered, {});
    expect(valueOf(cells, "magnet")).toBe("Sim");
    expect(valueOf(cells, "eva")).toBe("Não");
    expect(cells.find((c) => c.id === "magnet")?.origin).toBe("registration");
    expect(valueOf(cells, "ageRestriction")).toBe(
      "NÃO RECOMENDÁVEL PARA MENORES DE 3 ANOS",
    );
    for (const id of [
      "ageRestriction",
      "eva",
      "powder",
      "cord",
      "magnet",
      "laser",
      "staple",
      "plasticBag",
      "metalClasp",
    ])
      expect(memorialMissing(cells)).not.toContain(id);
    // Sem resposta no cadastro, continua faltando no memorial.
    expect(memorialMissing(memorialCells(source(), {}))).toContain("magnet");
  });
});
