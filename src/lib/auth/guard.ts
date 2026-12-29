import { redirect } from "next/navigation";
import type { User } from "@/lib/db/schema";
import { isPathReleased } from "@/lib/rollout";
import { trainingLockFor } from "@/lib/training-gate";
import { isRequestLinkOff } from "./menu-links";
import { rolloutOf, trainingGateOf } from "./access-cache";
import { canOpen, type Screen } from "./screens";

/**
 * Guarda das páginas: quem não abre a tela volta ao início com o aviso
 * "você não tem acesso a X" (não é erro técnico). As Server Actions usam
 * assertScreen (recusa). Fica fora de screens.ts para o menu e os testes não
 * dependerem do next/navigation.
 */
export function requireScreen(
  user: Pick<User, "role"> & Partial<Pick<User, "functions">>,
  screen: Screen,
): void {
  if (!canOpen(user, screen)) redirect(`/app?denied=${screen}`);
  // Link do menu desmarcado na função (docs/EQUIPE_ACESSOS.md, seção 17): a
  // tela é do login, mas este endereço dela não.
  if (isRequestLinkOff(user)) redirect(`/app?denied=${screen}`);
  // Go-live gradual (docs/GO_LIVE.md): a tela existe para o login, mas a
  // área dela ainda não foi liberada nesta fase. O início explica.
  const lens = rolloutOf(user);
  if (lens?.path && !isPathReleased(lens.areas, user, lens.path))
    redirect("/app?notyet=1");
  // Telas liberadas pelo treinamento (docs/TRAINING.md, seção 8): a tela
  // ainda pede um curso; o Treinamento abre nele, com o aviso.
  const gate = trainingGateOf(user);
  const lock = gate?.path ? trainingLockFor(gate, gate.path) : null;
  if (lock) redirect(`/app/training?locked=${lock}`);
}
