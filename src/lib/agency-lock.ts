import type { AgencyLock, Requirement } from "@/lib/db/schema";
import {
  baseKeyOf,
  blockedBy,
  isRetiredInspectionItem,
  LANE_KEYS,
} from "@/lib/purchase-lanes";

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): regras puras,
 * sem banco. A Wellmix não vincula mais a agência ao pedido. Toda agência
 * cadastrada vê os pedidos com arte por fazer (o bolsão); o login que clica
 * em "Iniciar trabalho" trava o pedido para a agência dele e o prazo começa.
 * Faltando menos de 24 h, ele pode pedir mais dias, e a Wellmix autoriza ou
 * não. No fim do prazo sem terminar, o pedido volta ao bolsão e essa agência
 * fica 24 h sem poder travar o mesmo pedido. O trabalho é a arte e a foto
 * comercial de cada produto, no mesmo prazo (dono, 23/12/2026); quem entrega
 * tudo fica vinculada ao pedido. Cada login trabalha um pedido por vez.
 *
 * Designer da Wellmix no bolsão (dono, 21/12/2026, D6b): quem tem "Fazer a
 * arte" na Wellmix atua como uma agência. Trava, prazo, postergação, fim do
 * prazo e o bloqueio de 24 h valem igual; a trava dele leva a "agência"
 * `WELLMIX_AGENCY_ID` (a Wellmix inteira é uma agência para o bloqueio) e o
 * pedido ganha o designer (`orders.designerUserId`), nunca a agência.
 */

/**
 * A "agência" da trava do Designer da Wellmix (D6b): não é um parceiro;
 * marca a trava como da Wellmix e faz o bloqueio de 24 h valer para todos
 * os designers dela, como vale para todos os logins de uma agência.
 */
export const WELLMIX_AGENCY_ID = "wellmix";

/** A trava é de um Designer da Wellmix (e não de uma agência)? */
export const isWellmixLock = (lock: Pick<AgencyLock, "agencyId">) =>
  lock.agencyId === WELLMIX_AGENCY_ID;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A postergação só pode ser pedida nas últimas 24 h do prazo. */
export const EXTENSION_WINDOW_MS = DAY;
/** Depois de vencer, a agência fica 24 h sem travar o mesmo pedido. */
export const RELOCK_BLOCK_MS = DAY;
/** Dias a mais que cabem num pedido de postergação. */
export const EXTENSION_MAX_DAYS = 30;
type Req = Pick<Requirement, "key" | "status"> & {
  required?: boolean | null;
};

/** O trabalho da agência: a arte e a arte final (com o selo) de cada produto. */
export function isAgencyWorkKey(key: string): boolean {
  if (key === "art") return true;
  const base = baseKeyOf(key);
  return base === LANE_KEYS.art || base === LANE_KEYS.artFinal;
}

/** A arte e a arte final ainda por fazer no pedido. */
export function agencyWorkOpen<R extends Req>(requirements: readonly R[]): R[] {
  return requirements.filter(
    (r) =>
      isAgencyWorkKey(r.key) &&
      r.status !== "done" &&
      !isRetiredInspectionItem(r),
  );
}

/** Dessas, as que a agência já pode fazer (o material do fornecedor chegou). */
export function agencyWorkReady<R extends Req>(
  requirements: readonly R[],
): R[] {
  return agencyWorkOpen(requirements).filter(
    (r) => !blockedBy(r.key, [...requirements]).length,
  );
}

/** O pedido tem arte e toda ela está feita (falta conferir a foto comercial). */
export function agencyWorkDone(requirements: readonly Req[]): boolean {
  const work = requirements.filter(
    (r) => isAgencyWorkKey(r.key) && !isRetiredInspectionItem(r),
  );
  return work.length > 0 && work.every((r) => r.status === "done");
}

/** Fim do prazo: a hora da trava mais os dias das Configurações. */
export function lockDueAt(lockedAtIso: string, slaDays: number): string {
  return new Date(
    Date.parse(lockedAtIso) + Math.max(0, slaDays) * DAY,
  ).toISOString();
}

type LockClock = Pick<AgencyLock, "status" | "dueAt">;

/** A trava ativa passou do prazo? */
export const lockOverdue = (lock: LockClock, now: number) =>
  lock.status === "active" && Date.parse(lock.dueAt) <= now;

/**
 * Pode pedir a postergação agora: trava ativa, dentro das últimas 24 h do
 * prazo e sem outro pedido esperando a Wellmix.
 */
export function canRequestExtension(
  lock: LockClock & Pick<AgencyLock, "extensionStatus">,
  now: number,
): boolean {
  if (lock.status !== "active" || lock.extensionStatus === "pending")
    return false;
  const left = Date.parse(lock.dueAt) - now;
  return left > 0 && left <= EXTENSION_WINDOW_MS;
}

/** O prazo com os dias a mais autorizados. */
export function extendedDueAt(dueAtIso: string, days: number): string {
  return new Date(Date.parse(dueAtIso) + days * DAY).toISOString();
}

/**
 * Até quando a agência não pode travar este pedido de novo: 24 h depois da
 * última trava dela que venceu nele. Nulo: pode travar.
 */
export function relockBlockedUntil(
  locks: ReadonlyArray<
    Pick<AgencyLock, "orderId" | "agencyId" | "status" | "endedAt">
  >,
  agencyId: string,
  orderId: string,
  now: number,
): string | null {
  let until = 0;
  for (const lock of locks) {
    if (lock.status !== "expired" || !lock.endedAt) continue;
    if (lock.agencyId !== agencyId || lock.orderId !== orderId) continue;
    until = Math.max(until, Date.parse(lock.endedAt) + RELOCK_BLOCK_MS);
  }
  return until > now ? new Date(until).toISOString() : null;
}

/** A trava ativa do pedido (só existe uma por pedido). */
export const activeLockOfOrder = <
  L extends Pick<AgencyLock, "orderId" | "status">,
>(
  locks: readonly L[],
  orderId: string,
): L | null =>
  locks.find((l) => l.orderId === orderId && l.status === "active") ?? null;

/** A trava ativa do login (um pedido por vez). */
export const activeLockOfUser = <
  L extends Pick<AgencyLock, "userId" | "status">,
>(
  locks: readonly L[],
  userId: string,
): L | null =>
  locks.find((l) => l.userId === userId && l.status === "active") ?? null;
