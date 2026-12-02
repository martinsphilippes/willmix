import { NextResponse } from "next/server";
import { runRemindersJob } from "@/lib/services/reminders-job";

export const dynamic = "force-dynamic";
// São mais de dez tarefas em fila (lembretes, Sankhya, pedidos filhos,
// boletos…): com o tempo padrão, as últimas podiam não rodar (02/12/2026).
export const maxDuration = 300;

/**
 * Job de cobrança: procura marcos atrasados ou perto do prazo e avisa o responsável.
 * Chamado pelo cron da Vercel (vercel.json) ou manualmente. Protegido por CRON_SECRET quando definido.
 *
 * Os passos ficam em `src/lib/services/reminders-job.ts`, cada um isolado: o
 * que falha volta em `failed` (com `ok: false`) e os outros rodam (dono,
 * 02/12/2026). A resposta é 200 também com passo falhado: o job rodou, e o
 * erro de cada passo fica no JSON e no log.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runRemindersJob());
}
