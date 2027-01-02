import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * o primeiro login de um parceiro (o master) cria os outros logins da mesma
 * empresa, com os mesmos acessos dele, menos criar logins.
 */
withTempStore();

const { getStore, PARTY_EXTRA_DEFAULTS } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { masterOf } = await import("@/lib/company-team");
const { createPortalLogin } = await import("@/lib/services/portal-access");
const { companyLogins, createCompanyLogin, isCompanyMaster } =
  await import("@/lib/services/company-team");
const { screensFor } = await import("@/lib/auth/screens");
const { ROLLOUT_ALWAYS } = await import("@/lib/rollout");
type User = import("@/lib/db").User;
type Party = import("@/lib/db").Party;

let admin: User;
let operator: User;
let party: Party;
let master: User;
let second: User;

const code = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "ok";
};

const input = (login: string) => ({
  login,
  name: "Pessoa Nova",
  password: "provisoria123",
  locale: "zh" as const,
});

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  operator = users.find((u) => u.email === "operador@wellmix.com")!;
  party = (await getStore().create("parties", {
    ...PARTY_EXTRA_DEFAULTS,
    type: "supplier",
    name: "Ningbo Team Co",
    country: "China",
    email: null,
    phone: null,
    taxId: null,
    notes: null,
    city: null,
    address: null,
    contactName: null,
    wechat: null,
    storeNumber: null,
    active: true,
  } as never)) as Party;
  master = await createPortalLogin(admin, {
    partyId: party.id,
    email: "master@ningbo-team.cn",
    name: "Master",
    role: "supplier",
    locale: "zh",
    password: "provisoria123",
  });
  // A data de criação decide quem é o master: o segundo nasce depois.
  await new Promise((r) => setTimeout(r, 5));
});

describe("usuário master da equipe externa", () => {
  it("o mais antigo é o master; empate, pelo id", () => {
    expect(
      masterOf([
        { id: "b", createdAt: "2026-02-01" },
        { id: "a", createdAt: "2026-01-01" },
      ])?.id,
    ).toBe("a");
    expect(
      masterOf([
        { id: "b", createdAt: "2026-01-01" },
        { id: "a", createdAt: "2026-01-01" },
      ])?.id,
    ).toBe("a");
    expect(masterOf([])).toBeNull();
  });

  it("o master cria o login da mesma empresa, com o papel e as telas dele", async () => {
    expect(await isCompanyMaster(master)).toBe(true);
    second = await createCompanyLogin(master, input("Lily@Ningbo-Team.cn"));
    expect(second.partyId).toBe(party.id);
    expect(second.role).toBe(master.role);
    expect(second.email).toBe("lily@ningbo-team.cn");
    expect(second.mustChangePassword).toBe(true);
    expect([...screensFor(second)].sort()).toEqual(
      [...screensFor(master)].sort(),
    );
    const { logins } = await companyLogins(master);
    expect(logins.map((l) => [l.email, l.master])).toEqual([
      ["master@ningbo-team.cn", true],
      ["lily@ningbo-team.cn", false],
    ]);
  });

  it("o login criado não cria logins nem abre a lista", async () => {
    expect(await isCompanyMaster(second)).toBe(false);
    expect(await code(() => createCompanyLogin(second, input("x@n.cn")))).toBe(
      "forbidden",
    );
    expect(await code(() => companyLogins(second))).toBe("forbidden");
  });

  it("login repetido e senha curta são recusados com o motivo", async () => {
    expect(
      await code(() =>
        createCompanyLogin(master, input("lily@ningbo-team.cn")),
      ),
    ).toBe("user_email_taken");
    expect(
      await code(() =>
        createCompanyLogin(master, { ...input("z@n.cn"), password: "curta" }),
      ),
    ).toBe("user_password_short");
  });

  it("o master desativa, reativa e troca o login do time dele", async () => {
    const { setPartnerLoginActive, changeLoginEmail } =
      await import("@/lib/services/access-state");
    const off = await setPartnerLoginActive(master, second.id, false);
    expect(off.active).toBe(false);
    const on = await setPartnerLoginActive(master, second.id, true);
    expect(on.active).toBe(true);
    const moved = await changeLoginEmail(master, second.id, "lily2@n.cn");
    expect(moved.email).toBe("lily2@n.cn");
    second = await changeLoginEmail(master, second.id, "lily@ningbo-team.cn");
  });

  it("o master define o que a pessoa vê e faz; nunca além da empresa", async () => {
    const { setCompanyLoginAccess } =
      await import("@/lib/services/company-team");
    const { canOpen } = await import("@/lib/auth/screens");
    const { accessStamp } = await import("@/lib/auth/access-stamp");
    const own = [...screensFor(master)];
    const keep = own.filter((s) => s !== "quotes" && s !== "partnerFinance");
    const limited = await setCompanyLoginAccess(master, second.id, {
      // Uma tela que a empresa não tem não entra.
      screens: [...keep, "settings"],
      viewOnly: true,
    });
    expect([...screensFor(limited)].sort()).toEqual([...keep].sort());
    expect(canOpen(limited, "settings")).toBe(false);
    expect(limited.viewOnly).toBe(true);
    expect(accessStamp(limited)).not.toBe(accessStamp(second));
    const [row] = (await companyLogins(master)).logins.filter(
      (l) => l.id === second.id,
    );
    expect(row.screens.filter((s) => !s.open).map((s) => s.screen)).toEqual([
      "quotes",
      "partnerFinance",
    ]);
    // O Início nunca fecha: é para onde a pessoa volta.
    expect(row.screens.map((s) => s.screen)).not.toContain("home");
    const none = await setCompanyLoginAccess(master, second.id, {
      screens: [],
      viewOnly: false,
    });
    expect([...screensFor(none)]).toEqual(["home"]);
    // Só o master, e nunca sobre ele mesmo nem sobre login de fora.
    const all = { screens: own, viewOnly: false };
    for (const [who, target] of [
      [second, master.id],
      [master, master.id],
      [master, operator.id],
      [admin, second.id],
    ] as const)
      expect(await code(() => setCompanyLoginAccess(who, target, all))).toBe(
        "forbidden",
      );
    second = await setCompanyLoginAccess(master, second.id, all);
    expect(second.screenExceptions).toBeNull();
    expect([...screensFor(second)].sort()).toEqual(own.sort());
    const logs = await getStore().list("audit_log", {
      filter: { action: "user.company_access" },
    });
    expect(logs).toHaveLength(3);
  });

  it("o master dá uma senha provisória nova ao usuário do time; nunca a própria nem a de fora", async () => {
    const { resetCompanyLoginPassword } =
      await import("@/lib/services/company-team");
    const { verifyPassword } = await import("@/lib/auth/password");
    await getStore().update("users", second.id, { mustChangePassword: false });
    const updated = await resetCompanyLoginPassword(
      master,
      second.id,
      "novasenha456",
    );
    expect(updated.mustChangePassword).toBe(true);
    expect(verifyPassword("novasenha456", updated.passwordHash)).toBe(true);
    expect(verifyPassword("provisoria123", updated.passwordHash)).toBe(false);
    expect(
      await code(() => resetCompanyLoginPassword(master, second.id, "curta")),
    ).toBe("user_password_short");
    expect(
      await code(() =>
        resetCompanyLoginPassword(master, master.id, "novasenha456"),
      ),
    ).toBe("forbidden");
    expect(
      await code(() =>
        resetCompanyLoginPassword(second, master.id, "novasenha456"),
      ),
    ).toBe("forbidden");
    expect(
      await code(() =>
        resetCompanyLoginPassword(admin, second.id, "novasenha456"),
      ),
    ).toBe("forbidden");
  });

  it("o master não mexe no próprio login nem no de outra empresa; o usuário comum em nenhum", async () => {
    const { setPartnerLoginActive, changeLoginEmail } =
      await import("@/lib/services/access-state");
    expect(
      await code(() => setPartnerLoginActive(master, master.id, false)),
    ).toBe("forbidden");
    expect(
      await code(() => changeLoginEmail(master, master.id, "m@n.cn")),
    ).toBe("forbidden");
    const all = await getStore().list("users");
    const other = all.find(
      (u) => u.partyId && u.partyId !== party.id && u.role === "supplier",
    )!;
    expect(
      await code(() => setPartnerLoginActive(master, other.id, false)),
    ).toBe("forbidden");
    expect(
      await code(() => setPartnerLoginActive(second, master.id, false)),
    ).toBe("forbidden");
    expect(
      await code(() => changeLoginEmail(second, master.id, "m@n.cn")),
    ).toBe("forbidden");
  });

  it("a equipe Wellmix e o cliente não são master", async () => {
    expect(await isCompanyMaster(admin)).toBe(false);
    expect(await isCompanyMaster(operator)).toBe(false);
    const all = await getStore().list("users");
    const customer = all.find((u) => u.role === "customer" && u.partyId);
    if (customer) expect(await isCompanyMaster(customer)).toBe(false);
  });

  it("com o master desativado, a vez não passa para o segundo", async () => {
    await getStore().update("users", master.id, { active: false });
    const off = (await getStore().get("users", master.id))!;
    expect(await isCompanyMaster(off)).toBe(false);
    expect(await isCompanyMaster(second)).toBe(false);
    await getStore().update("users", master.id, { active: true });
  });

  it("o idioma do login novo segue o país da empresa (dono, 19/12/2026)", async () => {
    // Empresa da China: português não vale (vira chinês); inglês vale.
    const pt = await createCompanyLogin(master, {
      ...input("pt@ningbo-team.cn"),
      locale: "pt",
    });
    expect(pt.locale).toBe("zh");
    const en = await createCompanyLogin(master, {
      ...input("en@ningbo-team.cn"),
      locale: "en",
    });
    expect(en.locale).toBe("en");
  });

  it("a tela fica aberta em qualquer fase do go-live", () => {
    expect(ROLLOUT_ALWAYS).toContain("/app/company-users");
  });
});
