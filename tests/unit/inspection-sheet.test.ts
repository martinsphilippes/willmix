import { describe, expect, it } from "vitest";
import {
  COMMERCIAL_KEY,
  INSPECTION_CHECK_FIELDS,
  INSPECTION_MODEL,
  INSPECTION_PHOTO_SLOTS,
  INSPECTION_UPLOAD_SLOTS,
  canEditEvidence,
  autoApprovedEvidence,
  inspectionGroups,
  parseSheetValue,
  productPatchOf,
  reviewOutcome,
  sheetCompletion,
  sheetProgress,
  sheetRow,
  sheetStatusOf,
  withinTolerance,
  type SheetRowInput,
} from "@/lib/inspection-sheet";

/*
 * Inspeção pelo mapa do dono (20/12/2026; docs/INSPECTION_SHEET.md, seção
 * 10): fotos 1 a 7, o vídeo, os nove dados, a regra dos 5% e o Sim ou Não de
 * cada evidência.
 */

const order = { sankhyaTrackId: "12345" };
const item = { quantity: 100, variant: null, colors: null };
const product = {
  sku: "WX2020",
  ean: "7891234567895",
  dun14Master: "17891234567892",
  masterBoxQty: 24,
  innerBoxQty: null,
  cbm: 0.05,
  grossWeightKg: 0.6,
  netWeightKg: 0.5,
  packLengthCm: 12,
  packWidthCm: 9,
  packHeightCm: 7,
  boxLengthCm: 40,
  boxWidthCm: 30,
  boxHeightCm: 25,
};
const allPhotos = Object.fromEntries(
  INSPECTION_UPLOAD_SLOTS.map((s) => [s.key, ["doc"]]),
);
const informed = {
  ean13: "7891234567895",
  dun14Master: "17891234567892",
  masterQty: 24,
  netUnitKg: 0.5,
  grossUnitKg: 0.6,
  cbmPerCarton: 0.05,
};
type Sheet = NonNullable<SheetRowInput["sheet"]>;
const sheet = (over: Partial<Sheet> = {}): Sheet => ({
  photos: allPhotos,
  values: informed,
  status: "draft",
  model: INSPECTION_MODEL,
  review: {},
  alerts: null,
  aiCheck: {},
  ...over,
});
const row = (over: Partial<SheetRowInput> = {}) =>
  sheetRow({ order, item, product, sheet: null, ...over });

describe("inspeção pelo mapa: o que se pede", () => {
  it("fotos 1 a 6 na ordem do mapa, o vídeo e os nove dados", () => {
    expect(INSPECTION_PHOTO_SLOTS.map((s) => [s.n, s.key])).toEqual([
      [1, "scale_unpacked"],
      [2, "package_sides"],
      [3, "assortment"],
      [4, "package_label"],
      [5, "master_dun"],
      [6, "inner_dun"],
      [8, "battery_closure"],
    ]);
    expect(INSPECTION_UPLOAD_SLOTS.at(-1)?.key).toBe("video");
    expect(INSPECTION_CHECK_FIELDS).toEqual([
      "ean13",
      "dun14Master",
      "masterQty",
      "netUnitKg",
      "grossUnitKg",
      "cbmPerCarton",
      "innerQty",
      "dun14Inner",
    ]);
  });

  it("sortimento só com variações; inner só com caixa inner", () => {
    const plain = row();
    expect(plain.missingSlots).toEqual([
      "scale_unpacked",
      "package_sides",
      "package_label",
      "master_dun",
      "video",
    ]);
    const grouped = row({ variants: 3 });
    expect(grouped.missingSlots).toContain("assortment");
    const inner = row({ product: { ...product, innerBoxQty: 6 } });
    expect(inner.missingSlots).toContain("inner_dun");
    expect(inner.missingFields).toEqual(
      expect.arrayContaining(["innerQty", "dun14Inner"]),
    );
  });

  it("o Supplier informa os dados do mapa mesmo quando o portal os tem; as medidas só o que falta", () => {
    const r = row();
    // O código só identifica o produto: não se informa nem se valida.
    expect(r.code).toBe("WX2020");
    expect(r.missingFields).toEqual([
      "ean13",
      "dun14Master",
      "masterQty",
      "netUnitKg",
      "grossUnitKg",
      "cbmPerCarton",
    ]);
    expect(r.cells.packLengthCm).toMatchObject({ value: 12, fillable: false });
    const done = row({ sheet: sheet() });
    expect(done.complete).toBe(true);
    expect(done.alerts).toEqual([]);
  });
});

describe("a regra dos 5%", () => {
  it("números até 5% para cima ou para baixo; códigos iguais", () => {
    expect(withinTolerance("netUnitKg", 0.52, 0.5)).toBe(true);
    expect(withinTolerance("netUnitKg", 0.475, 0.5)).toBe(true);
    expect(withinTolerance("netUnitKg", 0.53, 0.5)).toBe(false);
    expect(withinTolerance("netUnitKg", 0.47, 0.5)).toBe(false);
    expect(withinTolerance("ean13", "789 1234 567895", "7891234567895")).toBe(
      true,
    );
    expect(withinTolerance("ean13", "7891234567896", "7891234567895")).toBe(
      false,
    );
    // Sem o dado no portal, nada a comparar.
    expect(withinTolerance("cbmPerCarton", 9, null)).toBe(true);
  });

  it("o informado fora da tolerância acende o alerta", () => {
    const r = row({
      sheet: sheet({
        values: { ...informed, grossUnitKg: 0.7, ean13: "7891234567896" },
      }),
    });
    expect(r.alerts).toEqual(["ean13", "grossUnitKg"]);
    expect(r.cells.grossUnitKg).toMatchObject({
      system: 0.6,
      informed: 0.7,
      value: 0.7,
      outOfRange: true,
    });
  });

  it("a IA que lê outro valor na foto também alerta (só a foto atual)", () => {
    const r = row({
      sheet: sheet({
        aiCheck: {
          scale_unpacked: { documentId: "doc", read: "0.8", ok: false, at: "" },
          package_label: { documentId: "old", read: "1", ok: false, at: "" },
        },
      }),
    });
    expect(r.aiAlerts).toEqual(["scale_unpacked"]);
  });
});

describe("validação por evidência", () => {
  it("as evidências na ordem do mapa, com a foto comercial quando existe", () => {
    const r = row({
      sheet: sheet({ status: "submitted" }),
      hasCommercial: true,
    });
    expect(r.evidence.slice(0, 6)).toEqual([
      "scale_unpacked",
      "package_sides",
      "package_label",
      "master_dun",
      COMMERCIAL_KEY,
      "video",
    ]);
    expect(r.evidence).not.toContain("f.itemCode");
    // O Não que o código levou antes de sair não segura mais o produto.
    const old = { ok: false, note: "?", byUserId: "u", at: "" };
    expect(
      sheetStatusOf(
        sheet({ status: "submitted", review: { "f.itemCode": old } }),
      ),
    ).toBe("submitted");
    expect(r.evidence).not.toContain("f.dun14Inner");
    // Os códigos válidos o portal já valida sozinho (dono, 28/12/2026).
    expect(r.pendingReview).toEqual(
      r.evidence.filter((k) => k !== "f.ean13" && k !== "f.dun14Master"),
    );
  });

  it("todas Sim aprovam; algum Não põe em restrição; falta decidir segue enviado", () => {
    const keys = ["a", "b"];
    expect(reviewOutcome(keys, { a: { ok: true } })).toBe("submitted");
    expect(reviewOutcome(keys, { a: { ok: true }, b: { ok: true } })).toBe(
      "approved",
    );
    expect(reviewOutcome(keys, { a: { ok: true }, b: { ok: false } })).toBe(
      "rejected",
    );
    // Um Não volta na hora, mesmo com o resto sem decisão (dono, 23/12/2026).
    expect(reviewOutcome(keys, { a: { ok: false } })).toBe("rejected");
    const no = { ok: false, note: "código errado", byUserId: "u", at: "" };
    const stuck = sheet({ status: "submitted", review: { package_label: no } });
    expect(sheetStatusOf(stuck)).toBe("rejected");
    expect(canEditEvidence(row({ sheet: stuck }), "package_label")).toBe(true);
  });

  it("o dado que bate com o do portal recebe Sim sozinho no envio", () => {
    const sent = (values: Record<string, string>, review = {}) => {
      const r = row({ sheet: sheet({ status: "draft", values, review }) });
      return autoApprovedEvidence(r, review);
    };
    const good = sent({ ean13: "7891234567895", grossUnitKg: "0.61" });
    expect(good).toContain("f.ean13");
    expect(good).toContain("f.grossUnitKg");
    // Sem o dado informado, ou fora da regra: a Wellmix decide.
    const bad = sent({ ean13: "7891234567888", grossUnitKg: "0.9" });
    expect(bad).toEqual([]);
    // O que já levou um Não volta para uma pessoa.
    expect(
      sent(
        { ean13: "7891234567895" },
        { "f.ean13": { ok: null, prevNote: "errado", byUserId: null, at: "" } },
      ),
    ).not.toContain("f.ean13");
  });

  it("sem nada no portal, o EAN e o DUN válidos também recebem Sim sozinhos", () => {
    const bare = { ...product, ean: null, dun14Master: null };
    const sent = (values: Record<string, string>, review = {}) =>
      autoApprovedEvidence(
        row({
          product: bare,
          sheet: sheet({ status: "draft", values, review }),
        }),
        review,
      );
    const dun = (body: string) => {
      const sum = [...body].reduce(
        (n, d, i) => n + Number(d) * (i % 2 ? 1 : 3),
        0,
      );
      return body + String((10 - (sum % 10)) % 10);
    };
    const own = dun("1789123456789");
    expect(sent({ ean13: "7891234567895", dun14Master: own })).toEqual([
      "f.ean13",
      "f.dun14Master",
    ]);
    // O DUN de outro EAN, ou o código de outro produto: a Wellmix decide.
    const other = dun("1789999999999");
    expect(sent({ ean13: "7891234567895", dun14Master: other })).toEqual([
      "f.ean13",
    ]);
    const conflict = { ok: null, note: null, byUserId: null, at: null };
    expect(
      sent(
        { ean13: "7891234567895" },
        { "f.ean13": { ...conflict, conflict: "SKU-9" } },
      ),
    ).toEqual([]);
    // O enviado antes desta regra já aparece com o Sim.
    const old = row({
      product: bare,
      sheet: sheet({
        status: "submitted",
        values: { ean13: "7891234567895", dun14Master: own },
      }),
    });
    expect(old.pendingReview).not.toContain("f.ean13");
    expect(old.reviews["f.dun14Master"]?.auto).toBe(true);
  });

  it("a completude do produto anda com o envio e com cada Sim", () => {
    const empty = row({ sheet: sheet({ photos: {}, values: {} }) });
    expect(sheetCompletion(empty).percent).toBe(0);
    const filled = row();
    const full = row({ sheet: sheet() });
    expect(sheetCompletion(filled).percent).toBeLessThan(50);
    expect(sheetCompletion(full)).toMatchObject({ percent: 50 });
    const yes = { ok: true, note: null, byUserId: "u", at: "" };
    const half = row({
      sheet: sheet({ status: "submitted", review: { package_label: yes } }),
    });
    expect(sheetCompletion(half).percent).toBeGreaterThan(50);
    expect(sheetCompletion(half).percent).toBeLessThan(100);
    expect(
      sheetCompletion(row({ sheet: sheet({ status: "approved" }) })).percent,
    ).toBe(100);
  });

  it("o EAN e o DUN de qualquer variação da linha batem com o portal", () => {
    const products = [
      product,
      { ...product, ean: "7891234567888", dun14Master: "17891234567885" },
    ];
    const read = (ean13: string, over: Partial<SheetRowInput> = {}) =>
      row({ products, sheet: sheet({ values: { ean13 } }), ...over }).cells
        .ean13;
    expect(read("7891234567888").outOfRange).toBe(false);
    expect(read("7891234567888").system).toBe("7891234567888");
    expect(read("7891234567895").outOfRange).toBe(false);
    // De nenhuma delas, ou numa linha de uma variação só: diferente.
    expect(read("7891234567871").outOfRange).toBe(true);
    expect(read("7891234567888", { products: [product] }).outOfRange).toBe(
      true,
    );
  });

  it("o relatório já aprovado que voltou a rascunho segue aprovado", () => {
    const yes = { ok: true, note: null, byUserId: "u", at: "" };
    const old = { status: "draft" as const, model: INSPECTION_MODEL };
    const at = "2026-12-23T03:20:34.509Z";
    expect(
      sheetStatusOf({ ...old, review: { video: yes }, reviewedAt: at }),
    ).toBe("approved");
    // Um dado mudado depois, ou nunca conferido: rascunho mesmo.
    expect(
      sheetStatusOf({
        ...old,
        review: { video: yes, assortment: { ...yes, ok: null } },
        reviewedAt: at,
      }),
    ).toBe("draft");
    expect(sheetStatusOf({ ...old, review: {}, reviewedAt: at })).toBe("draft");
    expect(sheetStatusOf({ ...old, review: { video: yes } })).toBe("draft");
  });

  it("na restrição o Supplier mexe só no que foi recusado (e nas medidas)", () => {
    const r = row({
      sheet: sheet({
        status: "rejected",
        review: {
          package_label: { ok: false, note: "ilegível", byUserId: "u", at: "" },
          scale_unpacked: { ok: true, note: null, byUserId: "u", at: "" },
        },
      }),
    });
    expect(r.rejectedEvidence).toEqual(["package_label"]);
    expect(canEditEvidence(r, "package_label")).toBe(true);
    expect(canEditEvidence(r, "scale_unpacked")).toBe(false);
    expect(canEditEvidence(r, "f.packLengthCm")).toBe(true);
    // Reprovado pela qualidade sem nenhum Não: tudo.
    const quality = row({ sheet: sheet({ status: "rejected" }) });
    expect(canEditEvidence(quality, "scale_unpacked")).toBe(true);
  });

  it("a linha antiga (antes do mapa) recomeça, salvo a já validada", () => {
    expect(sheetStatusOf({ status: "submitted", model: null })).toBe("draft");
    expect(sheetStatusOf({ status: "approved", model: null })).toBe("approved");
    expect(sheetStatusOf({ status: "submitted", model: 2 })).toBe("submitted");
  });
});

describe("uma linha por produto", () => {
  it("as variações do mesmo item do book ficam juntas", () => {
    const items = [{ id: "1" }, { id: "2" }, { id: "3" }, { id: "4" }];
    const key: Record<string, string | null> = {
      "1": "bk",
      "2": null,
      "3": "bk",
      "4": "x",
    };
    expect(
      inspectionGroups(items, (i) => key[i.id]).map((g) => g.map((i) => i.id)),
    ).toEqual([["1", "3"], ["2"], ["4"]]);
  });
});

describe("cadastro e valores", () => {
  it("copia o informado que o cadastro não tem; com useInformed, também o diferente; EAN só com uma variação", () => {
    const r = row({
      product: { ...product, ean: null, cbm: null },
      sheet: sheet({
        values: { ...informed, cbmPerCarton: 0.06, grossUnitKg: 0.62 },
      }),
    });
    const base = { ...product, ean: null, cbm: null };
    expect(productPatchOf(r, base, false)).toEqual({
      ean: "7891234567895",
      cbm: 0.06,
    });
    expect(productPatchOf(r, base, true)).toMatchObject({
      grossWeightKg: 0.62,
    });
    expect(productPatchOf(r, base, false, false)).toEqual({ cbm: 0.06 });
  });

  it("valida o formato de cada valor", () => {
    expect(parseSheetValue("ean13", "789-1234-567895")).toBe("7891234567895");
    expect(() => parseSheetValue("ean13", "123")).toThrow();
    expect(parseSheetValue("dun14Master", "1 7891234 567892")).toBe(
      "17891234567892",
    );
    expect(parseSheetValue("netUnitKg", "0,5")).toBe(0.5);
    expect(() => parseSheetValue("masterQty", "2,5")).toThrow();
    expect(parseSheetValue("masterQty", " ")).toBeNull();
  });

  it("andamento do pedido", () => {
    expect(sheetProgress(["submitted", "approved"])).toMatchObject({
      sent: true,
      approvedAll: false,
    });
  });
});

describe("pesos pela balança das fotos (seção 10.9)", () => {
  it("foto 1 vai para o peso líquido; caixa ÷ peças vai para o bruto; só no campo vazio", async () => {
    const { aiWeightFill } = await import("@/lib/inspection-sheet");
    expect(
      aiWeightFill({
        slot: "scale_unpacked",
        weightKg: 0.52,
        qty: null,
        values: {},
      }),
    ).toEqual({ field: "netUnitKg", value: 0.52 });
    expect(
      aiWeightFill({ slot: "master_dun", weightKg: 15, qty: 24, values: {} }),
    ).toEqual({ field: "grossUnitKg", value: 0.625 });
    expect(
      aiWeightFill({ slot: "inner_dun", weightKg: 3.3, qty: 6, values: {} }),
    ).toEqual({ field: "grossUnitKg", value: 0.55 });
    // O que o Supplier digitou fica; sem as peças, não divide.
    expect(
      aiWeightFill({
        slot: "master_dun",
        weightKg: 15,
        qty: 24,
        values: { grossUnitKg: 0.6 },
      }),
    ).toBeNull();
    expect(
      aiWeightFill({ slot: "master_dun", weightKg: 15, qty: null, values: {} }),
    ).toBeNull();
    expect(
      aiWeightFill({ slot: "package_label", weightKg: 1, qty: 1, values: {} }),
    ).toBeNull();
  });
});
