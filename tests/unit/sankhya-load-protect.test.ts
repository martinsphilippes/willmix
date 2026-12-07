import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";
import {
  keepSynced,
  pendingPartySync,
  pendingProductSync,
} from "@/lib/sankhya-pending";

/*
 * Cadastro com envio pendente ao Sankhya fica protegido da carga (dono,
 * 02/12/2026; docs/SANKHYA.md, "Quem manda em cada campo"): a carga, que
 * agora roda toda noite, não desfaz a edição feita no portal que ainda não
 * chegou ao Sankhya. Quando o envio passa, a carga volta a atualizar.
 */
withTempStore();

// A carga dos produtos consulta a última compra e as caixas no Sankhya.
vi.mock("@/lib/integrations/sankhya-client", async (original) => ({
  ...(await original<typeof import("@/lib/integrations/sankhya-client")>()),
  executeQuery: async () => ({ rows: [], columns: [] }),
}));

const { getStore, PARTY_EXTRA_DEFAULTS } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { importContext, upsertParty, upsertProducts, PROTECTED_REASON } =
  await import("@/lib/integrations/sankhya-import");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
type User = import("@/lib/db").User;

const SINCE = "2026-11-27T09:00:00.000Z";
const past = () => new Date(Date.now() - 60_000).toISOString();
const ahead = () => new Date(Date.now() + 10_000).toISOString();
const execution = (ordersEnabled: boolean) =>
  writeSetting("sankhya.erp", { ordersEnabled, syncSince: SINCE });

let admin: User;
let lineId: string;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  lineId = (await getStore().list("product_lines"))[0].id;
});

const newParty = (
  type: "supplier" | "customer" | "trading",
  code: string | null,
  name: string,
) =>
  getStore().create("parties", {
    ...PARTY_EXTRA_DEFAULTS,
    type,
    name,
    country: "CHINA",
    email: "portal@fornecedor.com",
    phone: null,
    taxId: null,
    notes: null,
    sankhyaCode: code,
    // Veio de uma carga (o carimbo fica 10 s à frente da gravação).
    sankhyaSyncedAt: code ? ahead() : null,
    active: true,
  });

/** A pessoa edita no portal depois da carga (carga de um minuto atrás). */
const editInPortal = (id: string, patch: { name?: string; phone?: string }) =>
  getStore().update("parties", id, { ...patch, sankhyaSyncedAt: past() });

const load = async (
  type: "supplier" | "customer",
  code: string,
  name: string,
  taxId: string | null = null,
) => {
  const ctx = await importContext(admin, true);
  const party = await upsertParty(
    ctx,
    type === "supplier" ? "partners" : "customers",
    code,
    { type, name, taxId, email: "sankhya@erp.com", active: true },
  );
  return { party, line: ctx.out[ctx.out.length - 1] };
};

describe("regras puras do envio pendente", () => {
  const row = {
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-30T12:00:00.000Z",
    sankhyaCode: "10",
    sankhyaSyncedAt: "2026-11-30T10:00:00.000Z",
    type: "supplier" as const,
    active: true,
  };

  it("alterado depois do último envio = pendente; sem execução, nunca", () => {
    expect(pendingPartySync(row, SINCE)).toBe("update");
    expect(pendingProductSync(row, SINCE)).toBe("update");
    expect(pendingPartySync(row, null)).toBeNull();
    const synced = { ...row, sankhyaSyncedAt: "2026-11-30T12:00:10.000Z" };
    expect(pendingPartySync(synced, SINCE)).toBeNull();
  });

  it("só o que o portal envia: empresa do grupo e produto aguardando aprovação ficam de fora", () => {
    // Supplier/Trading e Factory vão ao Sankhya desde 03/12/2026 (AD_TIPOFORN).
    expect(pendingPartySync({ ...row, type: "trading" }, SINCE)).toBe("update");
    expect(pendingPartySync({ ...row, type: "agency" }, SINCE)).toBeNull();
    expect(
      pendingPartySync({ ...row, sankhyaCode: "EMP-3" }, SINCE),
    ).toBeNull();
    expect(
      pendingProductSync(
        { ...row, active: false, approvalStatus: "pending" },
        SINCE,
      ),
    ).toBeNull();
  });

  it("gravação que veio do Sankhya (foto, caixa) não muda o que estava pendente", () => {
    // Estava em dia: ganha o carimbo e continua em dia.
    const synced = { ...row, sankhyaSyncedAt: "2026-11-30T12:00:10.000Z" };
    expect(keepSynced(synced, SINCE).sankhyaSyncedAt).toBeTruthy();
    // Tinha edição do portal por enviar: continua por enviar.
    expect(keepSynced(row, SINCE)).toEqual({});
    // Sem código ou sem execução: nada a carimbar.
    expect(keepSynced({ ...row, sankhyaCode: null }, SINCE)).toEqual({});
    expect(keepSynced(row, null)).toEqual({});
  });
});

describe("carga do Sankhya com a execução ligada", () => {
  it("fornecedor em dia: a carga atualiza, como sempre", async () => {
    await execution(true);
    const kept = await newParty("supplier", "9001", "ANTIGO");
    const { party, line } = await load("supplier", "9001", "NOME DO SANKHYA");
    expect(party.id).toBe(kept.id);
    expect(party.name).toBe("NOME DO SANKHYA");
    expect(line.outcome).toBe("updated");
  });

  it("fornecedor editado no portal e ainda não enviado: a carga não desfaz a edição", async () => {
    await execution(true);
    const store = getStore();
    const kept = await newParty("supplier", "9002", "ANTIGO");
    // A pessoa corrige o nome no portal; o envio ao Sankhya falha.
    const edited = await editInPortal(kept.id, {
      name: "NOME CORRIGIDO NO PORTAL",
    });
    const { party, line } = await load("supplier", "9002", "NOME DO SANKHYA");
    expect(line).toMatchObject({
      outcome: "protected",
      id: kept.id,
      reason: PROTECTED_REASON,
    });
    expect(party.name).toBe("NOME CORRIGIDO NO PORTAL");
    const after = (await store.get("parties", kept.id))!;
    expect(after.name).toBe("NOME CORRIGIDO NO PORTAL");
    expect(after.email).toBe("portal@fornecedor.com");
    // Continua pendente: a carga não o marca como enviado.
    expect(after.sankhyaSyncedAt).toBe(edited.sankhyaSyncedAt);
    expect(pendingPartySync(after, SINCE)).toBe("update");

    // O envio passa (a sincronização carimba): a carga volta a atualizar.
    await store.update("parties", kept.id, { sankhyaSyncedAt: ahead() });
    const again = await load("supplier", "9002", "NOME CORRIGIDO NO PORTAL");
    expect(again.line.outcome).toBe("updated");
    expect(again.party.email).toBe("sankhya@erp.com");
  });

  it("cliente editado no portal também fica protegido", async () => {
    await execution(true);
    const kept = await newParty("customer", "9003", "CLIENTE");
    await editInPortal(kept.id, { phone: "47 99999-0000" });
    const { party, line } = await load("customer", "9003", "CLIENTE SANKHYA");
    expect(line.outcome).toBe("protected");
    expect(party).toMatchObject({ name: "CLIENTE", phone: "47 99999-0000" });
  });

  it("Trading editado no portal fica protegido até o envio (vai ao Sankhya desde 03/12/2026)", async () => {
    await execution(true);
    const kept = await newParty("trading", "9004", "TRADING");
    await editInPortal(kept.id, { name: "TRADING EDITADO" });
    const { party, line } = await load("supplier", "9004", "TRADING SANKHYA");
    expect(party.id).toBe(kept.id);
    expect(line.outcome).toBe("protected");
    expect(party).toMatchObject({ name: "TRADING EDITADO", type: "trading" });
  });

  it("parceiro nascido no portal e ainda não enviado: a carga só liga o código", async () => {
    await execution(true);
    const store = getStore();
    const born = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "supplier",
      name: "FABRICA NOVA DO PORTAL",
      country: "CHINA",
      email: "novo@portal.com",
      phone: null,
      taxId: "12345678000199",
      notes: null,
      active: true,
    });
    const { party, line } = await load(
      "supplier",
      "9005",
      "FABRICA NOVA LTDA",
      "12345678000199",
    );
    expect(party.id).toBe(born.id);
    expect(line.outcome).toBe("linked");
    // Os dados do portal ficam e vão ao Sankhya como alteração.
    expect(party).toMatchObject({
      sankhyaCode: "9005",
      name: "FABRICA NOVA DO PORTAL",
      email: "novo@portal.com",
    });
    expect(pendingPartySync(party, SINCE)).toBe("update");
  });

  it("produto editado no portal e ainda não enviado: nome, NCM e pesos ficam", async () => {
    await execution(true);
    const store = getStore();
    const [base] = await store.list("products");
    const product = await store.update("products", base.id, {
      sankhyaCode: "70001",
      sankhyaSyncedAt: past(),
      name: "JARRA 1 L (CORRIGIDA NO PORTAL)",
      ncm: "70133700",
      grossWeightKg: 0.52,
      lineId,
    });
    const row = {
      CODPROD: 70001,
      DESCRPROD: "JARRA ANTIGA DO SANKHYA",
      REFFORN: "WX70001",
      NCM: "39241000",
      PESOBRUTO: 0.3,
      ATIVO: "N",
    };
    const ctx = await importContext(admin, true);
    await upsertProducts(ctx, [row], new Map());
    expect(ctx.out[0]).toMatchObject({
      outcome: "protected",
      id: product.id,
      reason: PROTECTED_REASON,
    });
    const kept = (await store.get("products", product.id))!;
    expect(kept).toMatchObject({
      name: "JARRA 1 L (CORRIGIDA NO PORTAL)",
      ncm: "70133700",
      grossWeightKg: 0.52,
      active: product.active,
    });

    // Enviado ao Sankhya: a carga volta a mandar.
    await store.update("products", product.id, { sankhyaSyncedAt: ahead() });
    const next = await importContext(admin, true);
    await upsertProducts(next, [row], new Map());
    expect(next.out[0].outcome).toBe("updated");
    expect((await store.get("products", product.id))!.name).toBe(
      "JARRA ANTIGA DO SANKHYA",
    );
  });
});

describe("carga do Sankhya com a execução desligada", () => {
  it("nada vai ser enviado, então o Sankhya segue mandando", async () => {
    await execution(false);
    const kept = await newParty("supplier", "9010", "ANTIGO");
    await editInPortal(kept.id, { name: "EDITADO NO PORTAL" });
    const { party, line } = await load("supplier", "9010", "NOME DO SANKHYA");
    expect(line.outcome).toBe("updated");
    expect(party.name).toBe("NOME DO SANKHYA");
  });
});
