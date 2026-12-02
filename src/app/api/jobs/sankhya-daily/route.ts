import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Começa a rodada diária do Sankhya (docs/SANKHYA.md, "Rodada diária";
 * 02/12/2026): recarrega os cadastros (fornecedores, clientes, produtos,
 * produto × fornecedor, vendedores, condições, locais, saldos e caixas) e,
 * em seguida, os pedidos de compra (cópia das views, ensaio e carga). Aqui
 * só começa; quem anda com ela é o agendador de 30 segundos
 * (`/api/jobs/sankhya-load`). Cron da Vercel (vercel.json) ou manual;
 * protegida por CRON_SECRET quando definido.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { startSankhyaDaily } = await import("@/lib/services/sankhya-daily");
  return NextResponse.json(await startSankhyaDaily());
}
