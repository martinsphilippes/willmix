import { after, NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Tempo de cada rodada: abaixo dos 5 minutos da função, com folga para o fim. */
const BUDGET_MS = 240_000;

/** Rodadas seguidas no máximo (cerca de 1 hora): uma reserva contra laço sem fim. */
const MAX_HOPS = 15;

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

/**
 * Previsão de preço do Sankhya nos books fechados (dono, 24/11/2026: sem
 * botão, "trazer em todos esses já fechados o cálculo do Sankhya"; docs/
 * BOOKING.md, "Previsão de preço do item"). Cron da Vercel de hora em hora
 * (vercel.json) ou manual; protegido por CRON_SECRET quando definido.
 *
 * Pede a previsão dos itens que ainda não têm a do Sankhya (ou que ficaram
 * sem ela porque o Sankhya não estava disponível ou deu erro, uma vez por
 * dia), um de cada vez, até ~4
 * minutos. Se sobrar, chama a si mesma (`?hop=n&since=…`) depois da resposta
 * para a próxima rodada; `since` evita pedir de novo, no mesmo dia, o item que
 * já voltou nesta rodada.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  // Também o token do agendador do banco (pg_cron), como os outros jobs:
  // assim a rodada pode ser chamada na hora, sem esperar o cron.
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  if (secret && bearer !== secret && !(await cronTokenOk(bearer)))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const hop = Number(url.searchParams.get("hop") ?? "0") || 0;
  const sinceParam = url.searchParams.get("since") ?? "";
  const since = ISO.test(sinceParam) ? sinceParam : new Date().toISOString();
  // Regra nova dos marcos (dono, 17/12/2026): os pedidos de compra abertos
  // são refeitos uma vez, na 1ª rodada de hora em hora depois da publicação.
  if (hop === 0)
    after(async () => {
      const { resyncMilestonesOnRuleChange } =
        await import("@/lib/services/order-milestones");
      await resyncMilestonesOnRuleChange();
    });
  const { fillBookingForecasts } =
    await import("@/lib/services/booking-price-forecast");
  const result = await fillBookingForecasts({ budgetMs: BUDGET_MS, since });
  if (result.left > 0 && result.done > 0 && hop < MAX_HOPS) {
    url.searchParams.set("hop", String(hop + 1));
    url.searchParams.set("since", since);
    after(async () => {
      // Só dispara a próxima rodada: ela segue sozinha, numa função nova.
      await fetch(url, {
        headers: auth ? { authorization: auth } : {},
        signal: AbortSignal.timeout(10_000),
      }).catch(() => undefined);
    });
  }
  return NextResponse.json({ ...result, hop, since });
}
