import type { User } from "@/lib/db/schema";
import { isPathReleased } from "@/lib/rollout";
import { trainingLockFor } from "@/lib/training-gate";
import { rolloutOf, trainingGateOf } from "./access-cache";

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

/**
 * Telas liberadas pelo treinamento (docs/TRAINING.md, seção 8): o curso que
 * falta para o link abrir, ou nulo (liberado, administrador ou chave
 * desligada).
 */
export function trainingLockOfLink(user: object, href: string) {
  const gate = trainingGateOf(user);
  return gate ? trainingLockFor(gate, href) : null;
}
