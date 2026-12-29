import { beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn();
vi.mock("@/lib/auth/session", () => {
  class AuthError extends Error {}
  return {
    AuthError,
    signIn: (...a: unknown[]) => signIn(...a),
    signOut: vi.fn(),
  };
});

const { POST } = await import("@/app/api/auth/session/route");
const { AuthError } = await import("@/lib/auth/session");

function login() {
  return POST(
    new Request("http://localhost/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@wellmix.com", password: "secret1" }),
    }),
  );
}

/* Rota de login: senha errada (401) e banco fora (503). */
describe("rota de login", () => {
  beforeEach(() => {
    signIn.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("banco fora responde 503 com code unavailable", async () => {
    signIn.mockRejectedValue(new TypeError("fetch failed"));
    const res = await login();
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "unavailable" });
  });

  it("senha errada continua 401, sem revelar o estado do banco", async () => {
    signIn.mockRejectedValue(new AuthError("invalid"));
    const res = await login();
    expect(res.status).toBe(401);
    expect(await res.json()).not.toHaveProperty("code");
  });
});
