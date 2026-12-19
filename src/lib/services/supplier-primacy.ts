import "server-only";

import {
  getStore,
  type BookingLot,
  type FactoryAuthorization,
  type FactoryAuthScope,
  type Party,
  type Role,
  type User,
} from "@/lib/db";
import { ForbiddenError, isAdmin, isWellmix } from "@/lib/auth/permissions";
import { isLoginName, loginToEmail } from "@/lib/auth/login-id";
import { isSchemaMissing } from "@/lib/db/errors";
import {
  activeAuthorization,
  bookSupplierGap,
  factoryAuthorizedFor,
  isFactoryParty,
  type BookSupplierGap,
  type FactoryAuthRefs,
} from "@/lib/supplier-primacy";
import { audit } from "./audit";
import { partiesWithoutLogin } from "./portal-access";
import { getSettings } from "@/lib/settings";

/*
 * Primazia do Supplier e autorização da Factory (dono, 04/12/2026;
 * docs/SUPPLIER_PRIMACY.md):
 *
 * - O Supplier do book é quem age do lado do fornecedor: recebe as consultas,
 *   responde, negocia. O book só fecha e a consulta só sai com ele, e com o
 *   login dele ativo ("só trava"). Com a chave das Configurações
 *   `autoSupplierLogin` ligada, o portal cria o login nessa hora, pelo
 *   e-mail do cadastro, e manda o e-mail de definir a senha.
 * - A Factory só age com a autorização explícita da Wellmix (o book, o item
 *   do book ou o produto), gravada em `factory_authorizations`. Sem ela, nem
 *   recebe consulta, nem convite de cotação, nem responde.
 */

export class SupplierPrimacyError extends Error {}

/** As autorizações (em vigor e revogadas) que cobrem as referências. Tabela sem publicar: nenhuma. */
async function authorizationsFor(
  refs: FactoryAuthRefs,
): Promise<FactoryAuthorization[]> {
  const ids = [
    refs.lotId,
    refs.bookingItemId,
    ...(refs.productIds ?? []),
  ].filter((id): id is string => !!id);
  if (!ids.length) return [];
  try {
    return await getStore().list("factory_authorizations", {
      filter: { refId: [...new Set(ids)] },
    });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

/** A Factory está autorizada a agir neste book, item ou produto(s)? */
export async function isFactoryAuthorized(
  partyId: string,
  refs: FactoryAuthRefs,
): Promise<boolean> {
  return factoryAuthorizedFor(partyId, refs, await authorizationsFor(refs));
}

/**
 * A Factory está autorizada em todos os pontos (cada item da cotação)? Sem
 * pontos, não (a Factory só age com autorização explícita).
 */
export async function isFactoryAuthorizedAll(
  partyId: string,
  refsList: readonly FactoryAuthRefs[],
): Promise<boolean> {
  if (!refsList.length) return false;
  const all = await authorizationsFor({ productIds: refIdsOf(refsList) });
  return refsList.every((r) => factoryAuthorizedFor(partyId, r, all));
}

/**
 * A Factory está autorizada em algum dos pontos? Para a conferência da tela
 * (cada linha da Estratégia tem os seus): o convite confere todos os itens
 * da cotação (`isFactoryAuthorizedAll`).
 */
export async function isFactoryAuthorizedAny(
  partyId: string,
  refsList: readonly FactoryAuthRefs[],
): Promise<boolean> {
  if (!refsList.length) return false;
  const all = await authorizationsFor({ productIds: refIdsOf(refsList) });
  return refsList.some((r) => factoryAuthorizedFor(partyId, r, all));
}

/** Todos os ids (book, item, produtos) das referências, para uma leitura só. */
const refIdsOf = (refsList: readonly FactoryAuthRefs[]) =>
  refsList.flatMap((r) => [r.lotId, r.bookingItemId, ...(r.productIds ?? [])]);

/** As referências de cada demanda (encomenda ou item de book enviado pelo parceiro). */
export function demandRefs(
  demands: readonly {
    productId: string | null;
    bookingSource?: { bookingLotId: string; bookingItemId: string } | null;
  }[],
): FactoryAuthRefs[] {
  return demands.map((d) =>
    d.bookingSource
      ? {
          lotId: d.bookingSource.bookingLotId,
          bookingItemId: d.bookingSource.bookingItemId,
        }
      : { productIds: [d.productId] },
  );
}

/** As referências de cada item de uma cotação de compra. */
export function quoteItemRefs(
  items: readonly {
    productId: string;
    book?: { bookingLotId: string; bookingItemId: string } | null;
  }[],
): FactoryAuthRefs[] {
  return items.map((i) =>
    i.book
      ? { lotId: i.book.bookingLotId, bookingItemId: i.book.bookingItemId }
      : { productIds: [i.productId] },
  );
}

/**
 * O cadastro pode agir aqui? Quem não é Factory, sim (a regra das outras
 * telas continua); a Factory, só com a autorização.
 */
export async function partyMayAct(
  partyId: string | null | undefined,
  refs: FactoryAuthRefs,
): Promise<boolean> {
  if (!partyId) return false;
  const party = await getStore().get("parties", partyId);
  if (!isFactoryParty(party)) return true;
  return isFactoryAuthorized(partyId, refs);
}

/** O login de fora pode agir (responder, negociar, enviar a amostra) neste ponto? */
export async function userMayAct(
  user: Pick<User, "partyId" | "role">,
  refs: FactoryAuthRefs,
): Promise<boolean> {
  if (isWellmix(user as User)) return true;
  return partyMayAct(user.partyId, refs);
}

/** Recusa a ação do login de fora sem a autorização (Factory). */
export async function assertUserMayAct(
  user: Pick<User, "partyId" | "role">,
  refs: FactoryAuthRefs,
): Promise<void> {
  if (!(await userMayAct(user, refs)))
    throw new SupplierPrimacyError("factory_not_authorized");
}

/** As referências de uma consulta (solicitação ao fornecedor) para a autorização. */
export async function requestRefs(request: {
  bookingItemId: string | null;
  productId?: string | null;
}): Promise<FactoryAuthRefs> {
  const item = request.bookingItemId
    ? await getStore()
        .get("booking_items", request.bookingItemId)
        .catch(() => null)
    : null;
  return {
    lotId: item?.lotId ?? null,
    bookingItemId: request.bookingItemId,
    productIds: [request.productId ?? item?.productId ?? null],
  };
}

/* ------------------------------------------------------------------------ */
/* Quem autoriza                                                             */
/* ------------------------------------------------------------------------ */

/**
 * Quem autoriza (dono, 04/12/2026): o administrador e o analista que travou
 * o book. Produto do catálogo, sem book: o administrador e quem supervisiona
 * os books.
 */
async function assertCanAuthorize(
  user: User,
  scope: FactoryAuthScope,
  refId: string,
): Promise<{ lot: BookingLot | null }> {
  if (!isWellmix(user)) throw new ForbiddenError();
  const store = getStore();
  let lot: BookingLot | null = null;
  if (scope === "book") lot = await store.get("booking_lots", refId);
  if (scope === "book_item") {
    const item = await store.get("booking_items", refId);
    lot = item ? await store.get("booking_lots", item.lotId) : null;
  }
  if (scope !== "product" && !lot) throw new SupplierPrimacyError("not_found");
  if (scope === "product" && !(await store.get("products", refId)))
    throw new SupplierPrimacyError("not_found");
  if (isAdmin(user)) return { lot };
  const { canSuperviseBooks, listBookingLocks } =
    await import("./booking-lots");
  if (await canSuperviseBooks(user)) return { lot };
  if (lot) {
    const { lockOfLot } = await import("@/lib/booking-locks");
    const lock = lockOfLot(lot, await listBookingLocks());
    if (lock && lock.userId === user.id) return { lot };
  }
  throw new ForbiddenError();
}

/** Pode autorizar a Factory neste book (para mostrar a chave). */
export async function canAuthorizeFactory(
  user: User,
  scope: FactoryAuthScope,
  refId: string,
): Promise<boolean> {
  try {
    await assertCanAuthorize(user, scope, refId);
    return true;
  } catch {
    return false;
  }
}

/** A autorização em vigor da Factory neste ponto (exatamente este escopo). */
export async function currentAuthorization(
  partyId: string,
  scope: FactoryAuthScope,
  refId: string,
): Promise<FactoryAuthorization | null> {
  const rows = await authorizationsFor(
    scope === "book"
      ? { lotId: refId }
      : scope === "book_item"
        ? { bookingItemId: refId }
        : { productIds: [refId] },
  );
  return (
    rows.find(
      (a) =>
        a.partyId === partyId &&
        a.scope === scope &&
        a.refId === refId &&
        activeAuthorization(a),
    ) ?? null
  );
}

/** As Factories autorizadas (em vigor) para um produto do catálogo. */
export async function productFactoryIds(productId: string): Promise<string[]> {
  return (await authorizationsFor({ productIds: [productId] }))
    .filter(
      (a) =>
        a.scope === "product" &&
        a.refId === productId &&
        activeAuthorization(a),
    )
    .map((a) => a.partyId);
}

/** Liga ou desliga a autorização da Factory (com o registro). */
export async function setFactoryAuthorization(
  user: User,
  input: {
    partyId: string;
    scope: FactoryAuthScope;
    refId: string;
    on: boolean;
  },
): Promise<void> {
  await assertCanAuthorize(user, input.scope, input.refId);
  const store = getStore();
  const party = await store.get("parties", input.partyId);
  if (!party || !isFactoryParty(party))
    throw new SupplierPrimacyError("factory_invalid");
  const current = await currentAuthorization(
    party.id,
    input.scope,
    input.refId,
  );
  const now = new Date().toISOString();
  if (input.on && !current)
    await store.create("factory_authorizations", {
      partyId: party.id,
      scope: input.scope,
      refId: input.refId,
      authorizedByUserId: user.id,
      revokedAt: null,
      revokedByUserId: null,
    });
  if (!input.on && current)
    await store.update("factory_authorizations", current.id, {
      revokedAt: now,
      revokedByUserId: user.id,
    });
  if (input.on === !!current) return;
  await audit(
    user,
    input.on ? "factory.authorize" : "factory.revoke",
    input.scope === "product" ? "product" : "booking_lot",
    input.refId,
    `${party.name}: Factory ${input.on ? "autorizada" : "sem autorização"} (${input.scope})`,
  );
}

/* ------------------------------------------------------------------------ */
/* O login do Supplier                                                       */
/* ------------------------------------------------------------------------ */

export type SupplierLoginResult =
  | { ok: true; created: boolean }
  | { ok: false; reason: "no_login" | "no_email" | "create_failed" };

/**
 * Garante o login do Supplier (dono, 04/12/2026, "só trava"): com login
 * ativo, segue. Sem ele e com a chave `autoSupplierLogin` ligada, cria o
 * login pelo e-mail do cadastro (papel do tipo, senha aleatória que ninguém
 * vê, troca no 1º acesso) e manda o e-mail de definir a senha; avisa os
 * administradores. Sem a chave ou sem e-mail, não cria: quem chamou trava.
 */
export async function ensureSupplierLogin(
  actor: User | null,
  partyId: string,
  /**
   * `force`: cria mesmo com a chave desligada. Só para o Supplier que o GP
   * cadastra ao indicar no book (dono, 19/12/2026; docs/GP_BOOK.md, seção 6).
   */
  options: { force?: boolean } = {},
): Promise<SupplierLoginResult> {
  if (!(await partiesWithoutLogin([partyId])).has(partyId))
    return { ok: true, created: false };
  if (!options.force && !(await getSettings()).autoSupplierLogin)
    return { ok: false, reason: "no_login" };
  const store = getStore();
  const party = await store.get("parties", partyId);
  if (!party) return { ok: false, reason: "no_login" };
  const email = loginToEmail((party.email ?? "").trim().toLowerCase());
  if (!email || isLoginName(email)) return { ok: false, reason: "no_email" };
  try {
    const { loginRoleOfParty } = await import("./partner-types");
    const role = await loginRoleOfParty(party);
    if (!role) return { ok: false, reason: "create_failed" };
    const { ROLES } = await import("@/lib/db");
    if (!(ROLES as readonly string[]).includes(role))
      return { ok: false, reason: "create_failed" };
    const { createPortalLogin, suggestPassword } =
      await import("./portal-access");
    const { localeForCountry } = await import("./partner-login");
    const created = await createPortalLogin(actor, {
      partyId: party.id,
      email,
      name: party.contactName?.trim() || party.name,
      role: role as Role,
      locale: localeForCountry(party.country),
      password: suggestPassword(16),
      mustChangePassword: true,
    });
    await sendWelcome(email).catch((error) =>
      console.error("[supplier-primacy] e-mail de definir a senha", error),
    );
    const { notify } = await import("./notifications");
    await notify(
      { role: "admin" },
      {
        kind: "info",
        subject: `Login criado sozinho para o Supplier ${party.name}`,
        body: options.force
          ? `O portal criou o login ${created.email} (Supplier cadastrado por um GP ao indicar no book) e mandou o e-mail para definir a senha.`
          : `O portal criou o login ${created.email} (chave "Criar o login do Supplier sozinho" das Configurações) e mandou o e-mail para definir a senha.`,
        link: `/app/parties/${party.id}#access`,
      },
    ).catch(() => undefined);
    return { ok: true, created: true };
  } catch (error) {
    console.error("[supplier-primacy] login do Supplier", party.id, error);
    return { ok: false, reason: "create_failed" };
  }
}

/**
 * Antes de convidar (cotação de compra): com a chave ligada, cria o login
 * dos destinatários que não são Factory e ainda não têm. Sem a chave, nada
 * (quem não tem login fica de fora do envio, com o motivo).
 */
export async function ensureSupplierLogins(
  actor: User | null,
  partyIds: readonly (string | null | undefined)[],
): Promise<void> {
  if (!(await getSettings()).autoSupplierLogin) return;
  const missing = await partiesWithoutLogin(
    partyIds.filter((id): id is string => !!id),
  );
  if (!missing.size) return;
  const { listByIds } = await import("@/lib/db/lookup");
  for (const party of await listByIds(getStore(), "parties", [...missing]))
    if (party.active && !isFactoryParty(party) && party.type !== "customer")
      await ensureSupplierLogin(actor, party.id);
}

/** O e-mail de definir a senha (o Supabase envia); fora do Supabase, nada. */
async function sendWelcome(email: string) {
  const { dataMode } = await import("@/lib/env");
  if (dataMode() !== "supabase") return;
  let origin = "";
  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
    if (host) origin = `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  } catch {
    // Fora de uma requisição (job): o endereço de produção da Vercel.
  }
  if (!origin && process.env.VERCEL_PROJECT_PRODUCTION_URL)
    origin = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (!origin) return;
  const { supabaseSendRecovery } = await import("@/lib/auth/supabase-auth");
  await supabaseSendRecovery(email, `${origin}/login/reset`);
}

/* ------------------------------------------------------------------------ */
/* O Supplier do book                                                        */
/* ------------------------------------------------------------------------ */

export interface BookSupplierState {
  partner: Party | null;
  gap: BookSupplierGap;
  /** A Factory responsável está autorizada (book inteiro). */
  factoryOk: boolean;
}

/** Quem age do lado do fornecedor neste book e o que falta. */
export async function bookSupplierState(
  lot: Pick<BookingLot, "id" | "partnerId">,
  /** O item da consulta: a autorização do item também vale. */
  bookingItemId?: string | null,
): Promise<BookSupplierState> {
  const partner = lot.partnerId
    ? await getStore().get("parties", lot.partnerId)
    : null;
  const factoryOk =
    !!partner && isFactoryParty(partner)
      ? await isFactoryAuthorized(partner.id, {
          lotId: lot.id,
          bookingItemId: bookingItemId ?? null,
        })
      : false;
  const hasLogin = partner
    ? !(await partiesWithoutLogin([partner.id])).has(partner.id)
    : false;
  return {
    partner,
    factoryOk,
    gap: bookSupplierGap({
      partnerId: lot.partnerId ?? null,
      partner,
      factoryOk,
      hasLogin,
    }),
  };
}

/**
 * Trava do book e da consulta (dono, 04/12/2026): sem Supplier, Factory sem
 * autorização ou Supplier sem login (depois de tentar criar, com a chave
 * ligada), recusa com o motivo. Devolve o id do Supplier.
 */
export async function requireBookSupplier(
  actor: User | null,
  lot: Pick<BookingLot, "id" | "partnerId">,
  bookingItemId?: string | null,
): Promise<string> {
  let state = await bookSupplierState(lot, bookingItemId);
  if (state.gap === "no_login" && state.partner) {
    const login = await ensureSupplierLogin(actor, state.partner.id);
    if (login.ok) state = await bookSupplierState(lot, bookingItemId);
    else if (login.reason === "no_email")
      throw new SupplierPrimacyError("book_supplier_no_email");
  }
  if (state.gap === "no_supplier")
    throw new SupplierPrimacyError("book_supplier_required");
  if (state.gap === "factory_unauthorized")
    throw new SupplierPrimacyError("book_factory_unauthorized");
  if (state.gap === "no_login")
    throw new SupplierPrimacyError("book_supplier_no_login");
  return state.partner!.id;
}

/**
 * Pendência do administrador (dono, 04/12/2026): o Supplier dos books ainda
 * em andamento (nem cancelados) sem login. Um por Supplier, com os books.
 */
export async function supplierLoginTaskDrafts(): Promise<
  Array<{
    partyId: string;
    name: string;
    books: number[];
    sinceAt: string;
  }>
> {
  const store = getStore();
  let lots: BookingLot[];
  try {
    lots = await store.list("booking_lots");
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const open = lots.filter(
    (l) =>
      !!l.partnerId && l.status !== "cancelled" && l.status !== "preparing",
  );
  const missing = await partiesWithoutLogin(open.map((l) => l.partnerId!));
  if (!missing.size) return [];
  const { listByIds } = await import("@/lib/db/lookup");
  const parties = await listByIds(store, "parties", [...missing]);
  const out = [];
  for (const party of parties) {
    if (!party.active || isFactoryParty(party)) continue;
    const own = open.filter((l) => l.partnerId === party.id);
    out.push({
      partyId: party.id,
      name: party.name,
      books: own.map((l) => l.number).sort((a, b) => a - b),
      sinceAt: own.map((l) => l.createdAt).sort()[0] ?? party.createdAt,
    });
  }
  return out;
}
