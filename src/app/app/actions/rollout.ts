"use server";

import { z } from "zod";
import { assertRole } from "@/lib/auth/permissions";
import { ROLLOUT_AREA_KEYS } from "@/lib/rollout";
import { requireUser, run } from "./helpers";

const BACK = "/app/settings/phase";

const schema = z.object({
  active: z.boolean(),
  areas: z.array(z.enum(ROLLOUT_AREA_KEYS as [string, ...string[]])).max(40),
});

/**
 * Go-live gradual (docs/GO_LIVE.md): liga ou desliga a fase e grava as áreas
 * liberadas. Só o administrador; o serviço confere de novo e audita.
 */
export async function saveRolloutAction(form: FormData) {
  const user = await requireUser();
  assertRole(user, ["admin"]);
  await run(BACK, async () => {
    const input = schema.parse({
      active: form.get("active") === "on",
      areas: form.getAll("areas").filter((v) => typeof v === "string"),
    });
    const { saveRollout } = await import("@/lib/services/rollout");
    await saveRollout(user, input);
    return `${BACK}?saved=1`;
  });
}
