"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { assertRole } from "@/lib/auth/permissions";
import { viewLensOf } from "@/lib/auth/profile-view";
import { getCurrentUser, getSessionUser } from "@/lib/auth/session";
import { SUGGESTION_TRIAGES } from "@/lib/db/schema";
import { errorCode, oneFile, requireUser, runInPlace, str } from "./helpers";

const input = z.object({
  body: z.string().max(5000),
  // Só telas do portal: a lista transforma o endereço num link.
  path: z
    .string()
    .max(2000)
    .regex(/^\/app(?:[/?#]|$)/),
  pageTitle: z.string().max(255),
  selector: z.string().min(1).max(2000),
  elementTag: z.string().max(1000),
  elementText: z.string().max(1000),
  viewport: z.string().regex(/^(\d{1,5}x\d{1,5})?$/),
});

/**
 * Modo Sugestão (docs/SUGESTOES.md): grava a sugestão no login de verdade,
 * também com a Visão ligada. Não recarrega a tela: quem sugere continua onde
 * estava.
 */
export async function createSuggestionAction(
  form: FormData,
): Promise<{ error: string | null }> {
  const author = await getSessionUser();
  if (!author) redirect("/login");
  try {
    assertRole(author, ["admin", "operator"]);
    const data = input.parse(
      Object.fromEntries(
        Object.keys(input.shape).map((key) => [key, str(form, key)]),
      ),
    );
    const [elementPhoto, pagePhoto, audio, viewer] = await Promise.all([
      oneFile(form, "elementPhoto"),
      oneFile(form, "pagePhoto"),
      oneFile(form, "audio"),
      getCurrentUser(),
    ]);
    const { createSuggestion } = await import("@/lib/services/suggestions");
    await createSuggestion(author, {
      ...data,
      elementPhoto,
      pagePhoto,
      audio,
      viewProfile: (viewer && viewLensOf(viewer)?.key) || null,
    });
    return { error: null };
  } catch (error) {
    return { error: errorCode("suggestions", error) };
  }
}

/** Configurações → Sugestões: em análise, descartar ou desfazer. */
export async function triageSuggestionAction(form: FormData) {
  const user = await requireUser();
  assertRole(user, ["admin"]);
  await runInPlace("/app/settings/suggestions", async () => {
    const id = z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,64}$/)
      .parse(str(form, "id"));
    const triage = z
      .enum(SUGGESTION_TRIAGES)
      .nullable()
      .parse(str(form, "triage") || null);
    const { triageSuggestion } = await import("@/lib/services/suggestions");
    await triageSuggestion(user, id, triage);
  });
}
