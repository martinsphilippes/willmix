import { after, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { isStepScreenPath } from "@/lib/step-touch";
import { recordStepAccess } from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/*
 * 1º acesso do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md): o navegador
 * avisa que abriu uma tela de atividade de um passo (`StepTouchBeacon`, no
 * layout do portal) e o servidor grava a 1ª vez do login, depois de
 * responder (a tela não espera). O servidor confere o endereço e quem vê.
 */
const Body = z.object({
  path: z.string().min(1).max(300),
  search: z.string().max(600).default(""),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isStepScreenPath(parsed.data.path))
    return new NextResponse(null, { status: 204 });
  const { path, search } = parsed.data;
  after(async () => {
    await recordStepAccess(user, path, search).catch((error: unknown) =>
      console.error("step-touch access", path, error),
    );
  });
  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
