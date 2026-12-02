import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { LOCALES } from "@/lib/db/schema";
import {
  AUTO_TRANSLATE_BATCH,
  AUTO_TRANSLATE_MAX_CHARS,
} from "@/lib/auto-translate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  target: z.enum(LOCALES),
  texts: z
    .array(z.string().max(AUTO_TRANSLATE_MAX_CHARS * 2))
    .max(AUTO_TRANSLATE_BATCH),
});

/**
 * Tradução automática da tela (docs/TRANSLATION.md): os textos da tela de
 * quem está logado, no idioma dele. Só leitura do que já foi digitado; a
 * tradução vai para o cache. Sem login: 401.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const { translateScreenTexts } =
    await import("@/lib/services/text-translation");
  const result = await translateScreenTexts(
    parsed.data.target,
    parsed.data.texts,
  );
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
