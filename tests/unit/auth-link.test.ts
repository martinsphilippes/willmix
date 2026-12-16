import { describe, expect, it } from "vitest";
import { authLinkTarget } from "@/lib/auth-link";

/*
 * Link do Supabase que caiu fora de /login/reset (docs/EQUIPE_ACESSOS.md,
 * seção 14): vai para a tela de definir a senha com o mesmo "#".
 */
describe("authLinkTarget", () => {
  it("convite e definir a senha que caíram no login vão para /login/reset", () => {
    const hash = "#access_token=abc&type=invite&expires_in=3600";
    expect(authLinkTarget("/login", hash)).toBe(`/login/reset${hash}`);
    expect(authLinkTarget("/app", "#access_token=x&type=recovery")).toBe(
      "/login/reset#access_token=x&type=recovery",
    );
  });
  it("link vencido também (a tela diz que venceu)", () => {
    expect(
      authLinkTarget("/", "#error=access_denied&error_code=otp_expired"),
    ).toBe("/login/reset#error=access_denied&error_code=otp_expired");
  });
  it("já na tela, sem token ou outro '#': fica", () => {
    expect(
      authLinkTarget("/login/reset", "#access_token=x&type=recovery"),
    ).toBeNull();
    expect(authLinkTarget("/login", "")).toBeNull();
    expect(authLinkTarget("/app/team", "#seller")).toBeNull();
    expect(authLinkTarget("/app", "#access_token=x")).toBeNull();
  });
});
