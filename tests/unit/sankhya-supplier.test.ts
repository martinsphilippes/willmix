import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import {
  findSankhyaPartner,
  findSankhyaSupplier,
  isSankhyaSupplierType,
  partyTypeFromSankhya,
  sankhyaSuppliersByCode,
  supplierTypeFromView,
} from "@/lib/sankhya-supplier";

/*
 * Fornecedor do Sankhya pelo código, de qualquer tipo que vale como
 * fornecedor (Fornecedor, Trading, Supplier, Factory). A NINGBO HOME-IN foi
 * trocada para Trading no portal e a carga seguinte criou outro Fornecedor
 * com o mesmo código (mesclados pelo dono em 26/11/2026).
 */
withTempStore();

const { getStore, PARTY_EXTRA_DEFAULTS } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { importContext, upsertParty } =
  await import("@/lib/integrations/sankhya-import");
type User = import("@/lib/db").User;

let admin: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

describe("regras puras", () => {
  const parties = [
    { id: "t", type: "trading" as const, sankhyaCode: "62387" },
    { id: "c", type: "customer" as const, sankhyaCode: "62387" },
    { id: "s", type: "supplier" as const, sankhyaCode: "54134" },
    { id: "t2", type: "trading" as const, sankhyaCode: "54134" },
    { id: "f", type: "factory" as const, sankhyaCode: "0099" },
  ];

  it("os tipos que valem como fornecedor", () => {
    for (const t of ["supplier", "trading", "supplier_partner", "factory"])
      expect(isSankhyaSupplierType(t)).toBe(true);
    for (const t of ["customer", "gp", "carrier", null])
      expect(isSankhyaSupplierType(t)).toBe(false);
  });

  it("acha o Trading do código e nunca o cliente", () => {
    expect(findSankhyaSupplier(parties, "62387")?.id).toBe("t");
    expect(findSankhyaSupplier(parties, "1")).toBeUndefined();
  });

  it("com dois cadastros no código, o Fornecedor vence", () => {
    expect(findSankhyaSupplier(parties, "54134")?.id).toBe("s");
    const map = sankhyaSuppliersByCode(parties, (c) => String(Number(c)));
    expect(map.get("54134")?.id).toBe("s");
    expect(map.get("62387")?.id).toBe("t");
    expect(map.get("99")?.id).toBe("f");
  });
});

describe("carga do Sankhya", () => {
  it("atualiza o Supplier do código em vez de criar outro Fornecedor", async () => {
    const store = getStore();
    const kept = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "supplier_partner",
      name: "NINGBO TESTE",
      country: "CHINA",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      sankhyaCode: "62387",
      active: true,
    });
    const party = await upsertParty(
      await importContext(admin, true),
      "partners",
      "62387",
      {
        type: "supplier",
        name: "NINGBO TESTE CO., LTD",
        taxId: null,
        sankhyaRefs: { CODPARC: 62387 },
        active: true,
      },
    );
    expect(party.id).toBe(kept.id);
    expect(party.type).toBe("supplier_partner");
    expect(party.name).toBe("NINGBO TESTE CO., LTD");
    const same = (await store.list("parties")).filter(
      (p) => p.sankhyaCode === "62387",
    );
    expect(same).toHaveLength(1);
  });
});

describe("Despachante reclassificado no portal (dono, 04/12/2026)", () => {
  it("a regra pura acha o parceiro do código, nunca o cliente", () => {
    const parties = [
      { id: "c", type: "customer" as const, sankhyaCode: "80" },
      { id: "b", type: "broker" as const, sankhyaCode: "80" },
    ];
    expect(findSankhyaPartner(parties, "80")?.id).toBe("b");
    expect(findSankhyaPartner([parties[0]], "80")).toBeUndefined();
  });

  it("a carga atualiza o Despachante do código, sem criar outro Fornecedor", async () => {
    const store = getStore();
    const kept = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "broker",
      name: "DESPACHANTE TESTE",
      country: "BRASIL",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      sankhyaCode: "77080",
      active: true,
    });
    const party = await upsertParty(
      await importContext(admin, true),
      "partners",
      "77080",
      {
        type: "supplier",
        name: "DESPACHANTE TESTE LTDA",
        taxId: null,
        active: true,
        sankhyaType: null,
      },
    );
    expect(party.id).toBe(kept.id);
    expect(party.type).toBe("broker");
    expect(
      (await store.list("parties")).filter((p) => p.sankhyaCode === "77080"),
    ).toHaveLength(1);
  });
});

describe("tipo pelo Sankhya (dono, 03/12/2026)", () => {
  it("lê o TIPO_FORNECEDOR sem caixa nem acento", () => {
    expect(partyTypeFromSankhya("Trading")).toBe("trading");
    expect(partyTypeFromSankhya(" SUPPLIER ")).toBe("trading");
    expect(partyTypeFromSankhya("Supplier/Trading")).toBe("trading");
    expect(partyTypeFromSankhya("Factory")).toBe("factory");
    expect(partyTypeFromSankhya("FÁBRICA")).toBe("factory");
    expect(partyTypeFromSankhya("fabricante")).toBe("factory");
    expect(partyTypeFromSankhya("Fornecedor")).toBe("supplier");
  });

  it("vazio ou desconhecido não muda o tipo", () => {
    for (const v of [null, undefined, "", "  ", "Outro", 3])
      expect(partyTypeFromSankhya(v)).toBeNull();
  });

  it("usa o código quando o nome vem vazio", () => {
    expect(
      supplierTypeFromView({
        TIPO_FORNECEDOR: null,
        COD_TIPO_FORNECEDOR: null,
      }),
    ).toBeNull();
    expect(
      supplierTypeFromView({
        TIPO_FORNECEDOR: "",
        COD_TIPO_FORNECEDOR: "Factory",
      }),
    ).toBe("factory");
    expect(
      supplierTypeFromView({
        TIPO_FORNECEDOR: "Trading",
        COD_TIPO_FORNECEDOR: "F",
      }),
    ).toBe("trading");
  });

  it("a carga troca o tipo do cadastro do código e cria no tipo do Sankhya", async () => {
    const store = getStore();
    const kept = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "supplier",
      name: "TIPO TESTE",
      country: "CHINA",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      sankhyaCode: "77001",
      active: true,
    });
    const ctx = await importContext(admin, true);
    const base = {
      type: "supplier" as const,
      taxId: null,
      active: true,
    };
    const updated = await upsertParty(ctx, "partners", "77001", {
      ...base,
      name: "TIPO TESTE",
      sankhyaType: "factory",
    });
    expect(updated.id).toBe(kept.id);
    expect(updated.type).toBe("factory");
    expect(ctx.out.at(-1)?.reason).toContain("factory");
    // Sem o tipo do Sankhya, o tipo do portal fica.
    const same = await upsertParty(ctx, "partners", "77001", {
      ...base,
      name: "TIPO TESTE",
      sankhyaType: null,
    });
    expect(same.type).toBe("factory");
    const created = await upsertParty(ctx, "partners", "77002", {
      ...base,
      name: "TIPO NOVO",
      sankhyaType: "trading",
    });
    expect(created.type).toBe("trading");
    expect(
      (await store.list("parties")).filter((p) => p.sankhyaCode === "77001"),
    ).toHaveLength(1);
  });
});
