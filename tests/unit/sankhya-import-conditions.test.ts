import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Condições de pagamento pela VW_AD_CONDPAGTO_IMPORT_WELL (técnico e dono,
 * 03/12/2026): as da view ficam ativas; as outras do Sankhya, inativas; as
 * do portal não mudam; view vazia não desliga nada.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { importContext, upsertImportConditions, importConditionName } =
  await import("@/lib/integrations/sankhya-import");
type User = import("@/lib/db").User;

let admin: User;
beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  const store = getStore();
  for (const c of await store.list("payment_conditions"))
    await store.remove("payment_conditions", c.id);
  const base = { notes: null, updatedByUserId: null };
  await store.create("payment_conditions", {
    ...base,
    code: 10,
    name: "Velha 10",
    active: true,
    source: "sankhya",
  });
  await store.create("payment_conditions", {
    ...base,
    code: 20,
    name: "Fora da lista",
    active: true,
    source: "sankhya",
  });
  await store.create("payment_conditions", {
    ...base,
    code: 99,
    name: "Do portal",
    active: true,
    source: "portal",
  });
});

describe("condições pela view de importação", () => {
  it("nome pela coluna de descrição que vier", () => {
    expect(importConditionName({ DESCRICAO: "30/60" }, 1)).toBe("30/60");
    expect(importConditionName({ DESCR_QUALQUER: "TT 30%" }, 1)).toBe("TT 30%");
    expect(importConditionName({}, 7)).toBe("Condição 7");
  });

  it("view vazia não muda nada", async () => {
    await upsertImportConditions(await importContext(admin, true), []);
    const all = await getStore().list("payment_conditions");
    expect(all.every((c) => c.active)).toBe(true);
  });

  it("da view ativas, as outras do Sankhya inativas, a do portal fica", async () => {
    await upsertImportConditions(await importContext(admin, true), [
      { COD_TIPO_NEGOCIACAO: 10, DESCRICAO: "30% antecipado" },
      { COD_TIPO_NEGOCIACAO: 30, DESCRICAO: "LC à vista" },
    ]);
    const byCode = new Map(
      (await getStore().list("payment_conditions")).map((c) => [c.code, c]),
    );
    expect(byCode.get(10)).toMatchObject({
      name: "30% antecipado",
      active: true,
    });
    expect(byCode.get(30)).toMatchObject({ active: true, source: "sankhya" });
    expect(byCode.get(20)?.active).toBe(false);
    expect(byCode.get(99)?.active).toBe(true);
  });

  it("a Ativa mudada no portal vence a carga até o Sankhya concordar (dono, 22/12/2026)", async () => {
    const { togglePaymentCondition } =
      await import("@/lib/services/customer-payment");
    const of = async (code: number) =>
      (await getStore().list("payment_conditions")).find(
        (c) => c.code === code,
      )!;
    const load = async (codes: number[]) =>
      upsertImportConditions(
        await importContext(admin, true),
        codes.map((c) => ({ COD_TIPO_NEGOCIACAO: c, DESCRICAO: `C${c}` })),
      );
    await togglePaymentCondition(admin, (await of(10)).id, "active", false);
    await togglePaymentCondition(admin, (await of(20)).id, "active", true);
    await load([10, 30]);
    expect((await of(10)).active).toBe(false);
    expect((await of(20)).active).toBe(true);
    // O Sankhya passa a dizer o mesmo: a escolha sai e a condição o segue.
    await load([20, 30]);
    expect(await of(10)).toMatchObject({ active: false, activeOverride: null });
    expect(await of(20)).toMatchObject({ active: true, activeOverride: null });
    await load([10, 30]);
    expect((await of(10)).active).toBe(true);
    expect((await of(20)).active).toBe(false);
    // Venda TS sem as parcelas, com a chave desligada: recusada.
    const { setSetting } = await import("@/lib/settings");
    await setSetting("paymentTermsOptional", false);
    await expect(
      togglePaymentCondition(admin, (await of(10)).id, "customerUse", true),
    ).rejects.toThrow("plan_installments");
  });
});
