import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Convite de primeiro acesso da equipe (dono, 15/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 14): só o administrador, só para a equipe
 * interna com e-mail e login ativo; fora do Supabase, não sai.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const invite = await import("@/lib/services/team-invite");
type User = import("@/lib/db").User;

let admin: User;
let operator: User;
const userOf = async (email: string) =>
  (await getStore().list("users", { filter: { email } }))[0]!;

beforeAll(async () => {
  await seedDemo();
  admin = await userOf("admin@wellmix.com");
  operator = await userOf("operador@wellmix.com");
});

describe("inviteBlock", () => {
  it("e-mail e login ativo: pode", () => {
    expect(invite.inviteBlock({ email: "a@b.com", active: true })).toBeNull();
  });
  it("nome de usuário: sem e-mail", () => {
    expect(
      invite.inviteBlock({ email: "joao@login.wellmix.invalid", active: true }),
    ).toBe("invite_no_email");
  });
  it("login suspenso", () => {
    expect(
      invite.inviteBlock({
        email: "a@b.com",
        active: true,
        loginSuspended: true,
      }),
    ).toBe("invite_suspended");
  });
});

describe("sendTeamInvite", () => {
  it("quem não é administrador não envia", async () => {
    await expect(
      invite.sendTeamInvite(operator, admin.id, "https://x"),
    ).rejects.toThrow();
  });
  it("só a equipe interna", async () => {
    const partner = (await getStore().list("users")).find(
      (u) => u.role !== "admin" && u.role !== "operator",
    )!;
    await expect(
      invite.sendTeamInvite(admin, partner.id, "https://x"),
    ).rejects.toThrow("not_found");
  });
  it("fora do Supabase (modo memória): indisponível", async () => {
    await expect(
      invite.sendTeamInvite(admin, operator.id, "https://x"),
    ).rejects.toThrow("invite_unavailable");
  });
  it("o link para copiar segue as mesmas regras", async () => {
    await expect(
      invite.teamInviteLink(operator, admin.id, "https://x"),
    ).rejects.toThrow();
    await expect(
      invite.teamInviteLink(admin, operator.id, "https://x"),
    ).rejects.toThrow("invite_unavailable");
  });
});
