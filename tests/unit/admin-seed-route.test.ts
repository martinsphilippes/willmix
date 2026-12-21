import { afterEach, describe, expect, it } from "vitest";

/*
 * Dados de demonstração nunca no banco de produção (limpeza do go-live,
 * 21/12/2026): no Supabase a rota recusa antes de olhar a chave.
 */
describe("POST /api/admin/seed", () => {
  const before = process.env.DATA_MODE;
  afterEach(() => {
    if (before === undefined) delete process.env.DATA_MODE;
    else process.env.DATA_MODE = before;
  });

  it("recusa no Supabase, mesmo com a chave dos jobs", async () => {
    process.env.DATA_MODE = "supabase";
    const { POST } = await import("@/app/api/admin/seed/route");
    const res = await POST(
      new Request("http://x/api/admin/seed", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
      }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "not_in_production" });
  });
});
