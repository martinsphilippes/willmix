"use server";

import { z } from "zod";
import { assertRole } from "@/lib/auth/permissions";
import { requireUser, run } from "./helpers";

const BACK = "/app/settings/test-seed";

const schema = z.object({ enabled: z.boolean(), showExternal: z.boolean() });

/**
 * Carga de teste (docs/CARGA_TESTE.md): liga, desliga e escolhe se os
 * usuários externos os veem. Só o administrador; o serviço confere de novo.
 */
export async function saveTestSeedAction(form: FormData) {
  const user = await requireUser();
  assertRole(user, ["admin"]);
  await run(BACK, async () => {
    const input = schema.parse({
      enabled: form.get("enabled") === "on",
      showExternal: form.get("showExternal") === "on",
    });
    const { saveTestSeed } = await import("@/lib/services/test-seed");
    const state = await saveTestSeed(user, input);
    if (state && !state.ok) throw new Error("test_seed_failed");
    return `${BACK}?saved=1`;
  });
}

/** "Restaurar agora": apaga os testes e recoloca. */
export async function restoreTestSeedAction() {
  const user = await requireUser();
  assertRole(user, ["admin"]);
  await run(BACK, async () => {
    const { restoreTestSeed } = await import("@/lib/services/test-seed");
    const state = await restoreTestSeed(user);
    if (!state.ok) throw new Error("test_seed_failed");
    return `${BACK}?restored=1`;
  });
}
