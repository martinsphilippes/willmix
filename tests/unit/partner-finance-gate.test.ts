import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Chave "Financeiro com a Wellmix para os parceiros" (dono, 30/12/2026;
 * docs/PARTNER_DASHBOARDS.md): nasce desligada, vale para todo perfil de
 * parceiro, acima de Acessos externos, e não mexe em mais nada.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { DEFAULT_SETTINGS, setSetting } = await import("@/lib/settings");
const { externalAccessFor, PARTNER_ACCESS_KEY } =
  await import("@/lib/services/partner-access");
const { attachAccess } = await import("@/lib/auth/access-cache");
const { canOpen, ROLE_SCREENS } = await import("@/lib/auth/screens");
type User = import("@/lib/db").User;

let partners: User[];

/** O login como a sessão o resolve a cada requisição. */
async function fresh(user: User) {
  const u = { ...user };
  const access = await externalAccessFor(u);
  if (access)
    attachAccess(u, {
      screens: [],
      actions: [],
      external: access.screens,
      menuHidden: access.menuHidden,
    });
  return u;
}

beforeAll(async () => {
  const { users } = await seedDemo();
  partners = users.filter(
    (u) =>
      u.role in ROLE_SCREENS &&
      ROLE_SCREENS[u.role as keyof typeof ROLE_SCREENS].includes(
        "partnerFinance",
      ),
  );
});
beforeEach(async () => {
  await setSetting("partnerFinanceOpen", false);
});

describe("Financeiro com a Wellmix para os parceiros", () => {
  it("nasce desligada", () => {
    expect(DEFAULT_SETTINGS.partnerFinanceOpen).toBe(false);
  });

  it("desligada: nenhum parceiro abre, e as outras telas seguem", async () => {
    expect(partners.length).toBeGreaterThan(3);
    for (const p of partners) {
      const u = await fresh(p);
      expect(canOpen(u, "partnerFinance"), p.email).toBe(false);
      expect(canOpen(u, "partnerActivity"), p.email).toBe(true);
      for (const s of ROLE_SCREENS[p.role as keyof typeof ROLE_SCREENS])
        if (s !== "partnerFinance")
          expect(canOpen(u, s), `${p.email} ${s}`).toBe(true);
    }
  });

  it("ligada: volta para todos", async () => {
    await setSetting("partnerFinanceOpen", true);
    for (const p of partners)
      expect(canOpen(await fresh(p), "partnerFinance"), p.email).toBe(true);
  });

  it("vale acima do perfil gravado em Acessos externos", async () => {
    const supplier = partners.find((u) => u.role === "supplier")!;
    await getStore().create("settings", {
      key: PARTNER_ACCESS_KEY,
      value: {
        "role:supplier": {
          screens: ["home", "tasks", "partnerFinance"],
          menuHidden: [],
          sources: { partnerFinance: "manual" },
          extrasDecided: true,
          known: ["partnerActivity", "partnerFinance"],
        },
      },
    } as never);
    expect(canOpen(await fresh(supplier), "partnerFinance")).toBe(false);
    await setSetting("partnerFinanceOpen", true);
    expect(canOpen(await fresh(supplier), "partnerFinance")).toBe(true);
  });
});
