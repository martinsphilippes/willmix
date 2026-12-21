import { NextResponse } from "next/server";
import { dataMode } from "@/lib/env";
import { seedDemo } from "@/lib/seed";

export const dynamic = "force-dynamic";

/**
 * Cria os dados de demonstração (usuários, parceiros, linhas, produtos).
 * Em produção exige `Authorization: Bearer <CRON_SECRET>`. Idempotente.
 *
 * Nunca no banco de produção (limpeza do go-live, 21/12/2026): no Supabase,
 * em uso real desde 21/12/2026, a rota recusa (criaria empresas falsas e o
 * login de demonstração do administrador). Fica para o modo memória (E2E,
 * desenvolvimento).
 */
export async function POST(request: Request) {
  if (dataMode() === "supabase")
    return NextResponse.json({ error: "not_in_production" }, { status: 403 });
  const secret = process.env.CRON_SECRET;
  if (
    process.env.NODE_ENV === "production" &&
    (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
  ) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await seedDemo();
  return NextResponse.json({
    created: result.created,
    users: result.users.length,
    // Banco já populado: só as contas de demonstração que faltavam.
    added: result.added,
  });
}
