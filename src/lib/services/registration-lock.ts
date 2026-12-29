import "server-only";

import { can } from "@/lib/auth/function-access";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import {
  getStore,
  PURCHASING_FUNCTIONS,
  type RegistrationLock,
  type SupplierRequest,
  type User,
} from "@/lib/db";
import { activeLock } from "@/lib/registration-lock";
import { audit } from "./audit";

/*
 * Trava da Pre-order no Cadastrar produto (dono, 16/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro"). O
 * Analista ou Assistente de compras clica em "Iniciar o cadastro" e fica com
 * a Pre-order inteira: só ele grava e cadastra os produtos dela até o último
 * ser cadastrado (aí a trava se solta sozinha). Antes disso, só o gestor dele
 * (cadeia do "Responde a"), o administrador ou ele mesmo liberam. Quem
 * travou é quem cria o pedido da Pre-order.
 */

export class RegistrationLockError extends Error {}

/** Os itens da mesma Pre-order (o lote da consulta; sem lote, o item só). */
export async function inquiryRowsOf(
  request: SupplierRequest,
): Promise<SupplierRequest[]> {
  if (!request.batchId) return [request];
  const rows = await getStore().list("supplier_requests", {
    filter: { batchId: request.batchId },
  });
  return rows.length ? rows : [request];
}

/**
 * Quem pode travar: quem tem a ação "Cadastrar produto" (dono, 23/12/2026;
 * de fábrica, o Analista e o Assistente de compras). O administrador só com
 * uma das duas funções, como antes: quem trava é o analista do pedido.
 */
export const canLockRegistration = (user: User) =>
  isAdmin(user)
    ? (user.functions ?? []).some((f) => PURCHASING_FUNCTIONS.includes(f))
    : can(user, "product.register");

/**
 * Quem libera a trava de outra pessoa: o administrador e o gestor de quem
 * travou (cadeia do "Responde a"); quem travou também devolve.
 */
async function canRelease(user: User, lock: RegistrationLock) {
  if (lock.userId === user.id || isAdmin(user)) return true;
  if (!isWellmix(user)) return false;
  const users = await getStore().list("users", {
    filter: { role: ["admin", "operator"] },
  });
  const { managerChain } = await import("@/lib/team-hierarchy");
  return managerChain(lock.userId, users).chain.some((n) => n.id === user.id);
}

/** Com quem está a Pre-order, para a tela. */
export interface RegistrationHold {
  lock: RegistrationLock | null;
  /** Nome de quem travou. */
  holderName: string | null;
  /** Quem vê está com a trava (grava e cadastra). */
  mine: boolean;
  /** Quem vê pode iniciar (não travada e é Analista ou Assistente). */
  canStart: boolean;
  /** Quem vê pode liberar a trava. */
  canRelease: boolean;
}

export async function registrationHold(
  user: User,
  request: SupplierRequest,
): Promise<RegistrationHold> {
  const rows = await inquiryRowsOf(request);
  const lock = activeLock(rows);
  const holder = lock ? await getStore().get("users", lock.userId) : null;
  return {
    lock,
    holderName: holder?.name ?? null,
    mine: !!lock && lock.userId === user.id,
    canStart: !lock && canLockRegistration(user),
    canRelease: !!lock && (await canRelease(user, lock)),
  };
}

/** Grava (ou tira) a trava em todos os itens da Pre-order. */
async function writeLock(
  rows: readonly SupplierRequest[],
  lock: RegistrationLock | null,
) {
  const store = getStore();
  for (const row of rows)
    await store.update("supplier_requests", row.id, {
      registrationLock: lock,
    });
}

/** "Iniciar o cadastro desta Pre-order": trava para quem clicou. */
export async function startRegistrationLock(user: User, requestId: string) {
  if (!canLockRegistration(user))
    throw new RegistrationLockError("registration_lock_not_buyer");
  const request = await getStore().get("supplier_requests", requestId);
  if (!request) throw new RegistrationLockError("not_found");
  const rows = await inquiryRowsOf(request);
  const current = activeLock(rows);
  if (current && current.userId !== user.id)
    throw new RegistrationLockError("registration_locked");
  if (current) return current;
  const lock = { userId: user.id, lockedAt: new Date().toISOString() };
  await writeLock(rows, lock);
  await audit(
    user,
    "supplier_request.registration_lock",
    "supplier_requests",
    request.id,
    "Iniciou o cadastro da Pre-order",
    null,
    lock,
  );
  return lock;
}

/** Libera a trava antes do fim (férias, troca de pessoa). */
export async function releaseRegistrationLock(user: User, requestId: string) {
  const request = await getStore().get("supplier_requests", requestId);
  if (!request) throw new RegistrationLockError("not_found");
  const rows = await inquiryRowsOf(request);
  const lock = activeLock(rows);
  if (!lock) return;
  if (!(await canRelease(user, lock)))
    throw new RegistrationLockError("registration_lock_release_denied");
  await writeLock(rows, null);
  await audit(
    user,
    "supplier_request.registration_unlock",
    "supplier_requests",
    request.id,
    "Liberou a trava do cadastro da Pre-order",
    lock,
    null,
  );
}

/**
 * Antes de gravar ou cadastrar um produto: a Pre-order tem de estar travada
 * para quem grava. Sem trava, o primeiro cadastro do Analista ou Assistente
 * de compras trava para ele sozinho (dono, 16/12/2026); quem não pode travar
 * recebe o pedido de iniciar. Com a trava de outra pessoa, recusa.
 */
export async function assertRegistrationHolder(
  user: User,
  request: SupplierRequest,
) {
  const rows = await inquiryRowsOf(request);
  const lock = activeLock(rows);
  if (!lock) {
    if (!canLockRegistration(user))
      throw new RegistrationLockError("registration_lock_start");
    const auto = { userId: user.id, lockedAt: new Date().toISOString() };
    await writeLock(rows, auto);
    await audit(
      user,
      "supplier_request.registration_lock",
      "supplier_requests",
      request.id,
      "Travou a Pre-order no primeiro cadastro",
      null,
      auto,
    );
    return;
  }
  if (lock.userId !== user.id)
    throw new RegistrationLockError("registration_locked");
}
