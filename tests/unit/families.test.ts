import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Família agrega Categorias do grupo (dono, 23/12/2026;
 * docs/PARTNER_FAMILIES.md): o agrupamento de partida, o ajuste em
 * /app/registry/family e as regras lidas pela Família.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const pure = await import("@/lib/families");
const families = await import("@/lib/services/families");
const { lineWithRules } = await import("@/lib/services/family-rules");
type User = import("@/lib/db").User;

let admin: User;
let supplier: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
});

describe("agrupamento de partida (o da Solicitação de Container)", () => {
  it("vidro e cerâmica sozinhos; FUNS e WELLBABY em Brinquedos; o resto em UD Diversos", () => {
    expect(pure.familyOfCategoryDefault("70000000")).toBe("70000000");
    expect(pure.familyOfCategoryDefault("160000000")).toBe("160000000");
    for (const code of [
      "10000000",
      "110000000",
      "80000000",
      "120000000",
      "140000000",
      "150000000",
    ])
      expect(pure.familyOfCategoryDefault(code)).toBe("10000000");
    for (const code of ["40000000", "920000000", "999"])
      expect(pure.familyOfCategoryDefault(code)).toBe("20000000");
  });

  it("categoria nova do Sankhya pede conferência até alguém escolher", () => {
    expect(pure.categoryNeedsReview({ code: "999" })).toBe(true);
    expect(
      pure.categoryNeedsReview({ code: "999", familyCode: "20000000" }),
    ).toBe(false);
    expect(pure.categoryNeedsReview({ code: "40000000" })).toBe(false);
  });

  it("cadastro vazio nasce com as quatro", async () => {
    const store = getStore();
    const before = await store.list("families");
    for (const f of before) await store.remove("families", f.id);
    const [a, b] = await Promise.all([
      families.listFamilies(),
      families.listFamilies(),
    ]);
    expect(a.map((f) => f.name)).toEqual([
      "Brinquedos",
      "Cerâmica",
      "UD Diversos",
      "Wellmix Glass",
    ]);
    expect(b).toHaveLength(4);
    expect(await store.list("families")).toHaveLength(4);
    expect(await families.familyNameOf("10000000", "en")).toBe("Toys");
    expect(await families.familyNameOf(null, "en")).toBeNull();
  });
});

describe("ajuste do mapeamento", () => {
  it("Família nova recebe a categoria; as regras e as escolhas acompanham na hora", async () => {
    const store = getStore();
    const names = { nameEn: null, nameZh: null };
    const pets = await families.createFamily(admin, {
      name: "Infláveis",
      ...names,
    });
    await expect(
      families.createFamily(admin, { name: "INFLAVEIS", ...names }),
    ).rejects.toThrow("family_name_taken");
    await store.update("families", pets.id, {
      requiredCertifications: ["ANVISA"],
    });
    // Sem categoria, não é oferecida numa escolha nova.
    let index = await families.familyIndex();
    const offered = () => pure.pickableFamilies(index).map((f) => f.code);
    expect(offered()).not.toContain(pets.code);
    expect(
      pure.pickableFamilies(index, [pets.code]).map((f) => f.code),
    ).toContain(pets.code);

    expect(
      await families.setCategoryFamilies(
        admin,
        new Map([
          ["110000000", pets.code],
          ["10000000", "10000000"],
        ]),
      ),
    ).toBe(1);
    index = await families.familyIndex();
    expect(index.familyOf("110000000")).toBe(pets.code);
    expect(index.familyOf("10000000")).toBe("10000000");
    expect(index.categoriesOf(pets.code).map((c) => c.code)).toEqual([
      "110000000",
    ]);
    expect(offered()).toContain(pets.code);
    expect(
      (await lineWithRules("linha-inflaveis"))?.requiredCertifications,
    ).toEqual(["ANVISA"]);
    const [audit] = await store.list("audit_log", {
      filter: { action: "family.mapping" },
    });
    expect(audit.before).toEqual({ "110000000": "10000000" });
    expect(audit.after).toEqual({ "110000000": pets.code });
  });

  it('"-": sem Família e fora das escolhas; volta ao escolher de novo', async () => {
    const { searchProducts } = await import("@/lib/services/product-search");
    const origin = await import("@/lib/services/product-origin");
    const store = getStore();
    const [product] = await store.list("products", {
      filter: { lineId: "linha-utilidades", active: true },
    });
    // O país de origem é o do fornecedor do produto.
    const [maker] = await store.list("parties", {
      filter: { type: "supplier", active: true },
    });
    await store.update("parties", maker.id, { country: "China" });
    await store.update("products", product.id, { supplierId: maker.id });
    origin.resetOriginIndex();
    const found = async () =>
      (await searchProducts({ q: product.name, scope: "active" })).some(
        (p) => p.id === product.id,
      );
    const { country } = (await origin.productOrigin(product.id))!;
    const offered = async () =>
      (await origin.originGroups(country)).map((g) => g.id);
    expect(await found()).toBe(true);
    expect(await offered()).toContain("20000000");

    expect(
      await families.setCategoryFamilies(admin, new Map([["20000000", "-"]])),
    ).toBe(1);
    const index = await families.familyIndex();
    expect(index.familyOf("20000000")).toBeNull();
    expect(index.isUnused("20000000")).toBe(true);
    expect(index.categoriesOf("20000000").map((c) => c.code)).not.toContain(
      "20000000",
    );
    expect(await found()).toBe(false);
    expect(await offered()).not.toContain("20000000");
    expect(await offered()).not.toContain("ln:linha-utilidades");
    const { familyCodesForLines } =
      await import("@/lib/services/product-families");
    expect(await familyCodesForLines(["linha-utilidades"])).toEqual([]);

    await families.setCategoryFamilies(
      admin,
      new Map([["20000000", "20000000"]]),
    );
    expect(await found()).toBe(true);
    expect(await offered()).toContain("20000000");
  });

  it("recusa família ou categoria desconhecida sem gravar nada; só a Wellmix", async () => {
    await expect(
      families.setCategoryFamilies(
        admin,
        new Map([
          ["40000000", "70000000"],
          ["10000000", "nenhuma"],
        ]),
      ),
    ).rejects.toThrow("family_not_found");
    await expect(
      families.setCategoryFamilies(admin, new Map([["123", "70000000"]])),
    ).rejects.toThrow("category_not_found");
    expect((await families.familyIndex()).familyOf("40000000")).toBe(
      "20000000",
    );
    await expect(
      families.setCategoryFamilies(supplier, new Map()),
    ).rejects.toThrow("forbidden");
  });
});
