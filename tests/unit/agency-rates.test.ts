import { beforeAll, describe, expect, it } from "vitest";
import { compareRates, scoreAgencies } from "@/lib/agency-rates";
import { withTempStore } from "./setup";

/*
 * Preços das agências por Situação e Tipo da embalagem (dono, 30/12/2026;
 * docs/AGENCY_RATES.md): valor e SLA por agência, e o melhor de cada.
 */
withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/agency-rates");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
type User = import("@/lib/db").User;

let admin: User;
let agency: User;
let supplier: User;
let otherId: string;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.role === "admin")!;
  agency = users.find((u) => u.role === "agency")!;
  supplier = users.find((u) => u.role === "supplier")!;
  otherId = (
    await getStore().create("parties", {
      type: "agency",
      name: "Outra Agência",
      active: true,
    } as never)
  ).id;
  await writeSetting("sankhya.productDictionary", {
    loadedAt: new Date().toISOString(),
    fields: [],
    options: { AD_SITUACAOEMB: [{ value: "N", label: "Nova" }] },
  });
  await writeSetting("sankhya.productLookups", {
    version: 3,
    loadedAt: new Date().toISOString(),
    lists: {
      packageType: {
        source: { table: "AD_TIPOEMB", code: "CODIGO", name: "DESCRICAO" },
        options: [
          { code: "1", name: "COLOR BOX" },
          { code: "2", name: "BLISTER" },
        ],
        error: null,
      },
    },
  });
});

const rate = (
  agencyId: string,
  price: number | null,
  currency: string | null,
  slaServices: number | null,
  slaMinutes: number | null,
) => ({
  agencyId,
  packageStatus: "N",
  packageType: "1",
  price,
  currency,
  slaServices,
  slaMinutes,
});

describe("melhor valor e melhor SLA", () => {
  const toBrl = (n: number, c: string) =>
    c === "BRL" ? n : c === "USD" ? n * 5 : null;

  it("compara em reais e por minuto de cada serviço", () => {
    const [row] = compareRates(
      [
        rate("a", 60, "BRL", 4, 60),
        rate("b", 10, "USD", 1, 20),
        rate("c", null, null, 10, 100),
        rate("d", null, null, null, null),
      ],
      toBrl,
    );
    expect(row!.rates.map((r) => r.agencyId)).toEqual(["a", "b", "c"]);
    expect(row!.bestPrice.map((r) => r.agencyId)).toEqual(["b"]);
    expect(row!.bestSla.map((r) => r.agencyId)).toEqual(["c"]);
    expect(scoreAgencies([row!]).get("b")).toEqual({
      filled: 1,
      bestPrice: 1,
      bestSla: 0,
    });
  });

  it("sem cotação da moeda, o valor não disputa; no empate, os dois", () => {
    const [row] = compareRates(
      [rate("a", 1, "CNY", null, null), rate("b", 50, "BRL", null, null)],
      toBrl,
    );
    expect(row!.bestPrice.map((r) => r.agencyId)).toEqual(["b"]);
    const [tie] = compareRates(
      [rate("a", 50, "BRL", null, null), rate("b", 10, "USD", null, null)],
      toBrl,
    );
    expect(tie!.bestPrice).toHaveLength(2);
    expect(tie!.bestSla).toEqual([]);
  });
});

describe("gravar e ver", () => {
  const line = {
    packageType: "1",
    price: 80,
    slaServices: 4,
    slaMinutes: 60,
  };
  const save = (user: User, agencyId: string, over = {}) =>
    svc.saveAgencyRates(user, {
      agencyId,
      packageStatus: "N",
      currency: "BRL",
      lines: [{ ...line, ...over }],
    });

  it("as listas vêm da cópia do Sankhya", async () => {
    expect(await svc.packagingLists()).toMatchObject({
      statuses: [{ code: "N", name: "Nova" }],
      types: [{ code: "1" }, { code: "2" }],
    });
  });

  it("a agência grava e vê só a dela; a Wellmix, todas", async () => {
    expect(await save(agency, agency.partyId!)).toBe(1);
    expect(await save(agency, agency.partyId!)).toBe(0);
    await expect(save(agency, otherId)).rejects.toThrow("forbidden");
    await expect(save(supplier, otherId)).rejects.toThrow();
    // A Wellmix compara, não preenche (dono, 02/01/2027).
    await expect(save(admin, otherId, { price: 70 })).rejects.toThrow(
      "forbidden",
    );
    const other = await getStore().create("users", {
      email: "outra@agencia.local",
      name: "Outra",
      role: "agency",
      partyId: otherId,
      locale: "pt",
      active: true,
      passwordHash: null,
    } as never);
    expect(await save(other, otherId, { price: 70 })).toBe(1);
    expect((await svc.agenciesFor(agency)).map((a) => a.id)).toEqual([
      agency.partyId,
    ]);
    const ids = [agency.partyId!, otherId];
    expect(await svc.listAgencyRates(agency, ids)).toHaveLength(1);
    expect(await svc.listAgencyRates(admin, ids)).toHaveLength(2);
  });

  it("o SLA são os dois números, e o tipo tem de existir; em branco, limpa", async () => {
    await expect(
      save(agency, agency.partyId!, { slaMinutes: null }),
    ).rejects.toThrow();
    await expect(
      save(agency, agency.partyId!, { packageType: "99" }),
    ).rejects.toThrow("invalid_input");
    await save(agency, agency.partyId!, {
      price: null,
      slaServices: null,
      slaMinutes: null,
    });
    expect(await svc.listAgencyRates(agency, [agency.partyId!])).toEqual([]);
  });
});
