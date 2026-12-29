import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Senha definida pelo administrador (dono, 21/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 16): em /app/team o administrador escreve a senha nova de um login da
 * equipe interna e ela já vale.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { setTeamMemberPassword } = await import("@/lib/services/team-password");
const { verifyPassword } = await import("@/lib/auth/password");
type User = import("@/lib/db").User;

let admin: User;
let operator: User;
let outsider: User;

const code = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "ok";
};

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  operator = users.find((u) => u.email === "operador@wellmix.com")!;
  outsider = users.find((u) => u.role !== "admin" && u.role !== "operator")!;
});

describe("senha da equipe interna definida pelo administrador", () => {
  it("grava a senha digitada, que já vale, com ou sem a troca no próximo acesso", async () => {
    await getStore().update("users", operator.id, { mustChangePassword: true });
    const kept = await setTeamMemberPassword(
      admin,
      operator.id,
      "senhaNova123",
      false,
    );
    expect(verifyPassword("senhaNova123", kept.passwordHash)).toBe(true);
    expect(kept.mustChangePassword).toBe(false);
    const asked = await setTeamMemberPassword(
      admin,
      operator.id,
      "outraSenha456",
      true,
    );
    expect(verifyPassword("outraSenha456", asked.passwordHash)).toBe(true);
    expect(verifyPassword("senhaNova123", asked.passwordHash)).toBe(false);
    expect(asked.mustChangePassword).toBe(true);
  });

  it("só o administrador, nunca a própria, só da equipe interna e com 8 caracteres", async () => {
    expect(
      await code(() =>
        setTeamMemberPassword(operator, admin.id, "senhaNova123", false),
      ),
    ).toBe("forbidden");
    expect(
      await code(() =>
        setTeamMemberPassword(admin, admin.id, "senhaNova123", false),
      ),
    ).toBe("password_self");
    expect(
      await code(() =>
        setTeamMemberPassword(admin, outsider.id, "senhaNova123", false),
      ),
    ).toBe("not_found");
    expect(
      await code(() =>
        setTeamMemberPassword(admin, operator.id, "curta", false),
      ),
    ).toBe("user_password_short");
  });
});
