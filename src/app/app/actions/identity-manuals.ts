"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { oneFile, requireUser, run, runState, str } from "./helpers";
import type { FormActionState } from "@/lib/form-action-state";

/*
 * Manuais de identidade visual (dono, 30/12/2026): criar, alterar, excluir e
 * agrupar os layouts. Só quem abre a tela Manuais e layouts (o Marketing).
 */

const PAGE = "/app/registry/layout";
const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export async function saveManualAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  return runState(PAGE, async () => {
    assertScreen(user, "visualIdentity");
    const { saveManual } = await import("@/lib/services/identity-manuals");
    await saveManual(user, {
      id: ID.nullable().parse(str(form, "id") || null),
      name: z.string().max(300).parse(str(form, "name")),
      file: await oneFile(form, "file"),
    });
    return `${PAGE}?manual=saved`;
  });
}

export async function moveLayoutAction(form: FormData) {
  const user = await requireUser();
  await run(PAGE, async () => {
    assertScreen(user, "visualIdentity");
    const { moveLayout } = await import("@/lib/services/identity-manuals");
    await moveLayout(
      user,
      // O código do Sankhya ou o id do layout que ainda não está lá.
      ID.parse(str(form, "layout")),
      ID.nullable().parse(str(form, "manualId") || null),
    );
    return `${PAGE}?manual=moved`;
  });
}

export async function removeManualAction(form: FormData) {
  const user = await requireUser();
  await run(PAGE, async () => {
    assertScreen(user, "visualIdentity");
    const { removeManual } = await import("@/lib/services/identity-manuals");
    await removeManual(user, ID.parse(str(form, "id")));
    return `${PAGE}?manual=removed`;
  });
}
