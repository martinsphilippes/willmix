/*
 * Acesso já resolvido do login desta requisição (telas e ações das funções,
 * com a configuração do administrador em Equipe → Funções e acessos).
 * `getCurrentUser` calcula uma vez e guarda aqui; `screensFor` e `can` leem
 * sem ir ao banco de novo. Sem nada guardado (testes, outros logins), vale o
 * padrão do código. Módulo sem dependências, para não criar ciclo de import.
 */

export interface ResolvedAccess {
  /** Telas que as funções do login liberam (sem o básico). */
  screens: string[];
  /**
   * Telas do Início que as funções do login liberam (configuráveis por
   * função). Ausente = todas, como antes.
   */
  base?: string[];
  /**
   * Links do menu que as funções do login desmarcaram dentro das telas que
   * abrem (src/lib/auth/menu-links.ts). Ausente = nenhum.
   */
  linksOff?: string[];
  /** Ações que as funções do login liberam. */
  actions: string[];
  /**
   * Login externo (cliente, fornecedor, parceiros): as telas do perfil dele
   * na Gestão de telas (docs/PARTNER_ACCESS.md). Ausente = o padrão do papel.
   */
  external?: string[];
  /** Telas que o login abre mas não aparecem no menu. */
  menuHidden?: string[];
}

const byUser = new WeakMap<object, ResolvedAccess>();

export function attachAccess(user: object, access: ResolvedAccess) {
  byUser.set(user, access);
}

export function accessOf(user: object): ResolvedAccess | null {
  return byUser.get(user) ?? null;
}

/** Endereço pedido nesta requisição (o proxy informa), para a guarda dos links. */
const pathByUser = new WeakMap<object, string | null>();

export function attachRequestPath(user: object, path: string | null) {
  pathByUser.set(user, path);
}

export function requestPathOf(user: object): string | null {
  return pathByUser.get(user) ?? null;
}

/*
 * Go-live gradual (src/lib/rollout.ts): a lente da fase para o login desta
 * requisição, guardada à parte do acesso das funções para não mexer nele.
 * Sem lente (administrador, fase desligada, testes): nada é escondido.
 */
export interface AttachedRollout {
  areas: ReadonlySet<string>;
  path: string | null;
}

const rolloutByUser = new WeakMap<object, AttachedRollout>();

export function attachRollout(user: object, lens: AttachedRollout) {
  rolloutByUser.set(user, lens);
}

export function rolloutOf(user: object): AttachedRollout | null {
  return rolloutByUser.get(user) ?? null;
}

/*
 * Telas liberadas pelo treinamento (src/lib/training-gate.ts): a lente do
 * login desta requisição, à parte das outras. Sem lente (administrador,
 * chave desligada, visão por perfil, testes): nada é travado.
 */
export interface AttachedTrainingGate {
  courses: readonly import("@/lib/training").TrainingCourseId[];
  done: ReadonlySet<string>;
  path: string | null;
}

const trainingGateByUser = new WeakMap<object, AttachedTrainingGate>();

export function attachTrainingGate(user: object, lens: AttachedTrainingGate) {
  trainingGateByUser.set(user, lens);
}

export function trainingGateOf(user: object): AttachedTrainingGate | null {
  return trainingGateByUser.get(user) ?? null;
}
