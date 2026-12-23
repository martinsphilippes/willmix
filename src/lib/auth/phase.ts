import type { User } from "@/lib/db/schema";
import { isPathReleased } from "@/lib/rollout";
import { trainingLockFor } from "@/lib/training-gate";
import { isLinkOff } from "./menu-links";
import { rolloutOf, trainingGateOf } from "./access-cache";
import { canOpen, screenPath } from "./screens";

/**
 * Go-live gradual (docs/GO_LIVE.md): o link leva a uma área liberada para o
 * login desta requisição? Sem fase ligada, administrador ou sem link: sim.
 */
export function linkInPhase(
  user: Pick<User, "role">,
  link: string | null | undefined,
): boolean {
  // Link do menu desmarcado nas funções do login: o atalho para ele some.
  if (link && isLinkOff(user, link)) return false;
  const lens = rolloutOf(user);
  return !lens || !link || isPathReleased(lens.areas, user, link);
}

/*
 * Links entre telas na fase (dono, 21/12/2026, D13a de
 * docs/LIMPEZA_GO_LIVE.md): dentro das telas liberadas, o link para uma área
 * ainda fechada some (fica o texto), como o menu já faz. O administrador vê
 * tudo (não tem a lente). A lente é do login desta requisição no servidor:
 * a tela do cliente recebe o link já resolvido (ou nulo), nunca a decide.
 */

/** O link, se a área dele está liberada para o login; nulo se fechada. */
export function phaseHref(
  user: Pick<User, "role">,
  link: string | null | undefined,
): string | null {
  return link && linkInPhase(user, link) ? link : null;
}

type ScreenUser = Parameters<typeof canOpen>[0];
type Screen = Parameters<typeof canOpen>[1];

/**
 * O login abre a tela e a área dela está liberada nesta fase? É o
 * `canOpen` dos links: o menu, o endereço direto e as Server Actions seguem
 * com o `canOpen`/`requireScreen` de sempre. `path` quando a tela tem
 * endereços em áreas diferentes (a "quotes" abre a Consulta e a cotação de
 * compra); sem ele, o endereço da tela.
 */
export function canOpenLink(
  user: ScreenUser,
  screen: Screen,
  path: string = screenPath(screen),
): boolean {
  return canOpen(user, screen) && linkInPhase(user, path);
}

/**
 * A cotação de compra (`/app/purchase-quotes`, área "Estratégia e cotação de
 * compra") está liberada para o login? Fechada, as linhas dela somem das
 * listas das Pre-orders, da Wellmix e do fornecedor (dono, 21/12/2026, D13b
 * de docs/LIMPEZA_GO_LIVE.md), e o endereço dela na Consulta não abre.
 */
export function purchaseQuotesInPhase(user: Pick<User, "role">): boolean {
  return linkInPhase(user, "/app/purchase-quotes");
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
