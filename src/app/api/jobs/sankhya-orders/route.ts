import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Começa a rodada diária do Sankhya só com os pedidos, sem recarregar os
 * cadastros (docs/SANKHYA_INTEGRACAO.md, seção 9.6): copia as views de
 * compra, refaz o ensaio e carrega os pedidos, uma fase depois da outra. O
 * cron da Vercel chama a rodada inteira (`/api/jobs/sankhya-daily`, cadastros
 * e depois pedidos; 02/12/2026); esta rota fica para chamar à mão. Aqui só
 * começa; quem anda com ela é o agendador de 30 segundos
 * (`/api/jobs/sankhya-load`). Protegida por CRON_SECRET quando definido.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { startSankhyaDaily } = await import("@/lib/services/sankhya-daily");
  return NextResponse.json(
    await startSankhyaDaily(Date.now(), { registry: false }),
  );
}
