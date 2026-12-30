import { after, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Tempo de cada rodada: abaixo dos 5 minutos da função, com folga. */
const BUDGET_MS = 200_000;

/** Rodadas seguidas no máximo: uma reserva contra laço sem fim. */
const MAX_HOPS = 12;

/**
 * Carga dos títulos do financeiro com o fornecedor
 * (docs/PARTNER_DASHBOARDS.md). O cron chama de hora em hora: a primeira do
 * dia que der certo vale até o dia seguinte; as outras saem na hora. Em
 * partes, como a base de vendas: se não terminou, chama a si mesma
 * (`?hop=n`) depois da resposta. Protegido por CRON_SECRET quando definido.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const hop = Number(url.searchParams.get("hop") ?? "0") || 0;
  const { runTitlesLoad } = await import("@/lib/services/supplier-titles");
  const result = await runTitlesLoad(BUDGET_MS);
  if (result.state === "running" && hop < MAX_HOPS) {
    url.searchParams.set("hop", String(hop + 1));
    after(async () => {
      await fetch(url, {
        headers: auth ? { authorization: auth } : {},
        signal: AbortSignal.timeout(10_000),
      }).catch(() => undefined);
    });
  }
  return NextResponse.json(result);
}
