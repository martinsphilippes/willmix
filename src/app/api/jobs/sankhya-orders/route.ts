import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Começa a carga diária dos pedidos do Sankhya (dono, 30/11/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.6): copia as views de compra, refaz o
 * ensaio e carrega os pedidos, uma fase depois da outra. Aqui só começa; quem
 * anda com ela é o agendador de 30 segundos (`/api/jobs/sankhya-load`). Cron
 * da Vercel (vercel.json) ou manual; protegido por CRON_SECRET quando
 * definido.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { startOrdersDaily } =
    await import("@/lib/services/sankhya-orders-daily");
  return NextResponse.json(await startOrdersDaily());
}
