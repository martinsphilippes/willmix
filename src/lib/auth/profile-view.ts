import { isTestId } from "@/lib/test-seed/ids";
import { NOT_NULL, type FilterValue } from "@/lib/db/store";

/*
 * Visão por perfil do administrador (dono, 03/12/2026; docs/PROFILE_VIEW.md).
 *
 * O administrador escolhe um perfil (uma função da equipe, como Comprador ou
 * Gerente de produto, ou um perfil de fora, como Fornecedor, Trading ou
 * Cliente) e vê o portal exatamente como esse perfil: o mesmo menu, as mesmas
 * telas e interações. Os dados são os de TODOS daquele perfil juntos, também
 * os das empresas que ainda não têm login.
 *
 * Para isso a sessão devolve um login "lente" (sintético): o papel e as
 * funções do perfil, o id `VIEW_ID` e, nos perfis de fora, o parceiro
 * `VIEW_ID`. As regras de "é meu?" passam por `ownsParty` e `ownsUser` (e os
 * filtros do banco por `partyFilter` e `userFilter`), que na lente valem para
 * qualquer parceiro e qualquer login daquele perfil. Fora da lente, são a
 * mesma comparação de sempre.
 *
 * Módulo sem dependências do servidor: as telas e as regras puras importam.
 */

/** Id do login e do parceiro da lente (nunca é um id do banco). */
export const VIEW_ID = "~profile-view";
/** Cookie com a chave do perfil escolhido (só vale para o administrador). */
export const VIEW_COOKIE = "wm_view";

export interface ViewLens {
  /** Chave do perfil: `fn:<função>`, `role:<papel>` ou `type:<tipo>`. */
  key: string;
  /** Nome do perfil para a faixa e o seletor. */
  label: string;
  /** O administrador que está olhando. */
  adminId: string;
  /**
   * Parceiros do perfil (perfis de fora). Nulo: qualquer parceiro (o campo
   * do pedido já diz o tipo, ex.: `customerId` é sempre um cliente).
   */
  partyIds: ReadonlySet<string> | null;
  /** Logins do perfil (os donos de pedido, de pendência, de conversa…). */
  userIds: ReadonlySet<string>;
}

const lensByUser = new WeakMap<object, ViewLens>();

export function attachViewLens(user: object, lens: ViewLens) {
  lensByUser.set(user, lens);
}

/** A lente do login, ou nulo (login normal). */
export function viewLensOf(user: object | null | undefined): ViewLens | null {
  return user ? (lensByUser.get(user) ?? null) : null;
}

/** O login da requisição é a lente de um perfil (visão do administrador)? */
export const isProfileView = (user: { id: string } | null | undefined) =>
  user?.id === VIEW_ID || viewLensOf(user) !== null;

/*
 * Com a carga de teste ligada (docs/CARGA_TESTE.md), a lente usa o login e a
 * empresa de teste do perfil, para as ações nos artefatos de teste gravarem
 * como ele. O que faz dela uma lente é estar em `lensByUser`, não o id.
 */
const isLens = (user: object, id: string | null | undefined) =>
  id === VIEW_ID || viewLensOf(user) !== null;

/**
 * A lente agindo num artefato de teste: ela tem o login de teste do perfil e
 * a linha é de teste, então a ação vale (docs/CARGA_TESTE.md). No real, a
 * visão continua só consulta.
 */
export const viewActsOn = (user: { id: string }, id: string) =>
  isTestId(user.id) && isTestId(id);

type PartyOwner = { partyId?: string | null };
type UserOwner = { id: string };

/**
 * O parceiro `id` é "do login"? Login normal: a comparação de sempre
 * (`id === user.partyId`). Lente: qualquer parceiro do perfil.
 */
export function ownsParty(
  user: PartyOwner,
  id: string | null | undefined,
): boolean {
  if (!user.partyId || !isLens(user, user.partyId)) return id === user.partyId;
  if (!id) return false;
  // A lente fica guardada no próprio login (objeto da requisição).
  const lens = viewLensOf(user);
  return !lens?.partyIds || lens.partyIds.has(id);
}

/**
 * Valor do filtro do banco pelo parceiro do login: o próprio parceiro (como
 * antes) ou, na lente, os parceiros do perfil (qualquer um preenchido).
 */
export function partyFilter(user: PartyOwner): FilterValue {
  if (!user.partyId || !isLens(user, user.partyId)) return user.partyId ?? null;
  const ids = viewLensOf(user)?.partyIds;
  if (!ids) return NOT_NULL;
  return ids.size ? [...ids] : ["~none"];
}

/** O login `id` é "o login"? Na lente: qualquer login do perfil. */
export function ownsUser(user: UserOwner, id: string | null | undefined) {
  if (!isLens(user, user.id)) return id === user.id;
  return !!id && !!viewLensOf(user)?.userIds.has(id);
}

/**
 * "Este login está ocupado?": a visão que age (carga de teste) é o login de
 * teste do perfil, e o trabalho de um colega não o ocupa. Nos outros casos,
 * o mesmo que `ownsUser`.
 */
export const isSameLogin = (user: UserOwner, id: string | null | undefined) =>
  isLens(user, user.id) && isTestId(user.id)
    ? id === user.id
    : ownsUser(user, id);

/** Filtro do banco pelo login (na lente, os logins do perfil). */
export function userFilter(user: UserOwner): FilterValue {
  if (!isLens(user, user.id)) return user.id;
  const ids = viewLensOf(user)?.userIds;
  return ids?.size ? [...ids] : ["~none"];
}

/**
 * O cliente vê só o que o próprio login pediu (outros logins da mesma
 * empresa não). Na lente, essa separação por login não vale: a visão junta
 * tudo do perfil, também o que foi pedido sem login ou pela Wellmix.
 */
export function ownsRequester(
  user: UserOwner,
  id: string | null | undefined,
): boolean {
  return isLens(user, user.id) || id === user.id;
}

/** Filtro "pedido por este login" (vazio na lente: qualquer um). */
export function requesterScope<F extends string>(
  user: UserOwner,
  field: F,
): Partial<Record<F, string>> {
  return isLens(user, user.id)
    ? {}
    : ({ [field]: user.id } as Record<F, string>);
}
