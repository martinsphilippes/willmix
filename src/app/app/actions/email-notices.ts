"use server";

import { assertRole } from "@/lib/auth/permissions";
import { requireUser, run } from "./helpers";

/*
 * E-mail dos avisos (dono, 21/12/2026, D11; docs/SETTINGS.md, "E-mail dos
 * avisos"). A chave, o provedor e os modelos são gravados pelo Salvar das
 * Configurações (`saveSettingsAction`); aqui fica só o "Enviar um e-mail de
 * teste", do administrador, para o e-mail dele. O resultado (com a resposta
 * do provedor na falha) fica gravado e a tela o mostra.
 */

const BACK = "/app/settings#email-test";

/** Sem campos: o destino é sempre o e-mail do próprio administrador. */
export async function testEmailAction() {
  const user = await requireUser();
  await run(BACK, async () => {
    assertRole(user, ["admin"]);
    const { sendTestEmail } = await import("@/lib/services/email-notices");
    await sendTestEmail(user);
    return `/app/settings?emailTest=${Date.now()}#email-test`;
  });
}
