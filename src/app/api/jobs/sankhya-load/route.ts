import { NextResponse } from "next/server";
import {
  cronTokenOk,
  runServerLoadTick,
} from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Carga do Sankhya no servidor (docs/SANKHYA.md): uma rodada de ~30 s da fila
 * ligada em Configurações → Sankhya. Chamada a cada 30 segundos pelo agendador do
 * Supabase (pg_cron, com a chave guardada no banco) ou com CRON_SECRET.
 * Depois, anda com a rodada diária do Sankhya, se houver uma em andamento
 * (cadastros terminados → a cópia dos pedidos → o ensaio → a carga no
 * portal; `tickSankhyaDaily`). Com a fila rodando, o passo só confere o
 * tempo da rodada.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tick = await runServerLoadTick();
  // Outra chamada está com a rodada da fila: ela cuida do passo do dia.
  if (!tick.ran && tick.reason !== "idle") return NextResponse.json(tick);
  const { tickSankhyaDaily } = await import("@/lib/services/sankhya-daily");
  const daily = await tickSankhyaDaily();
  return NextResponse.json({ ...tick, daily: daily.phase });
}
