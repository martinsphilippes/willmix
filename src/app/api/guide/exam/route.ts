import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { canUseGuide } from "@/lib/guide";
import { guideExamLocked, setGuideExamLock } from "@/lib/services/guide";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/*
 * Prova final aberta (docs/GUIDE.md): o player do curso avisa a cada 30 s
 * que a prova final está na tela (e quando sai dela), e enquanto isso a IA
 * do Guia Wellmix não responde a esse login, nem em outra aba. Só grava para
 * quem usa o Guia; para os outros não há o que travar.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = z
    .object({ open: z.boolean() })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  if (!canUseGuide(user))
    return NextResponse.json(
      { ok: true, recorded: false },
      { headers: NO_STORE },
    );
  await setGuideExamLock(user.id, parsed.data.open).catch((error: unknown) =>
    console.error("guide exam lock failed", error),
  );
  return NextResponse.json({ ok: true, recorded: true }, { headers: NO_STORE });
}

/** A trava está ligada agora? (o balão confere ao abrir) */
export async function GET() {
  const user = await getSessionUser();
  if (!user || !canUseGuide(user))
    return NextResponse.json({ locked: false }, { headers: NO_STORE });
  return NextResponse.json(
    { locked: await guideExamLocked(user.id) },
    { headers: NO_STORE },
  );
}
