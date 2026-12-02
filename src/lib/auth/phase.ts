import type { User } from "@/lib/db/schema";
import { isPathReleased } from "@/lib/rollout";
import { rolloutOf } from "./access-cache";

/**
 * Go-live gradual (docs/GO_LIVE.md): o link leva a uma área liberada para o
 * login desta requisição? Sem fase ligada, administrador ou sem link: sim.
 */
export function linkInPhase(
  user: Pick<User, "role">,
  link: string | null | undefined,
): boolean {
  const lens = rolloutOf(user);
  return !lens || !link || isPathReleased(lens.areas, user, link);
}
