import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { getStore } from "@/lib/db";
import type { Document, Role, StepTouch, User } from "@/lib/db/schema";
import { isSchemaMissing } from "@/lib/db/errors";
import {
  canViewOrder,
  canViewRequest,
  isWellmix,
} from "@/lib/auth/permissions";
import { isProfileView, ownsParty, viewActsOn } from "@/lib/auth/profile-view";
import { flowStepsOf, stepId as stepIdOf } from "@/lib/flow";
import { itemIdOf } from "@/lib/purchase-lanes";
import { isStockCustomer } from "@/lib/services/stock-party";
import {
  firstTouches,
  isDownloadRequest,
  refererPath,
  stepContextsOfPath,
  stepTouchKey,
  type StepTouchCell,
  type StepTouchContext,
  type StepTouchKind,
  type StepTouchSubject,
} from "@/lib/step-touch";

/*
 * 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md):
 * gravar a 1ª vez de cada login (uma linha por tela ou artefato, id pela
 * chave) e ler para as colunas da tabela do passo e o histórico do passo.
 * Regras puras em src/lib/step-touch.ts.
 */

/** Id da linha pela chave natural: a mesma 1ª vez nunca se repete. */
export function stepTouchId(key: string): string {
  return `st${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;
}

/**
 * O assunto do endereço como a tabela do passo o conhece, conferido para
 * quem vê (o aviso do navegador traz só o endereço: confere aqui, como a
 * tela confere). O produto da encomenda vira o grupo dela; o id da Consulta
 * pode ser uma cotação de compra; o produto da consulta (Consulta e
 * Cadastrar produto) fica no grupo dela. Nulo: não é dele ou não existe.
 */
export async function resolveStepContext(
  user: User,
  ctx: StepTouchContext,
): Promise<StepTouchContext | null> {
  const store = getStore();
  const wellmix = isWellmix(user);
  switch (ctx.subject) {
    case "order": {
      const order = await store.get("orders", ctx.subjectId);
      return order && canViewOrder(user, order) ? ctx : null;
    }
    case "booking_lot": {
      const lot = await store.get("booking_lots", ctx.subjectId);
      if (!lot) return null;
      // A mesma regra da tela do book (`isOwnLot`): o parceiro do book.
      return wellmix || ownsParty(user, lot.partnerId ?? lot.supplierId)
        ? ctx
        : null;
    }
    case "booking_item":
      return wellmix && (await store.get("booking_items", ctx.subjectId))
        ? ctx
        : null;
    case "request": {
      // O id pode ser o grupo (a solicitação) ou um produto dele.
      const byId = await store.get("requests", ctx.subjectId);
      const first =
        byId ??
        (
          await store.list("requests", {
            filter: { groupId: ctx.subjectId },
            limit: 1,
          })
        )[0] ??
        null;
      if (!first) return null;
      if (!(canViewRequest(user, first) || user.role === "broker")) return null;
      // A encomenda da reposição (Estoque Wellmix) é do passo Reposição.
      const stepId =
        ctx.stepId === "new-product/strategy"
          ? ctx.stepId
          : isStockCustomer(first.customerId)
            ? "new-product/replenishment"
            : "new-product/demands";
      return {
        ...ctx,
        stepId,
        subjectId: first.groupId ?? first.id,
        itemId: ctx.itemId && byId ? byId.id : null,
      };
    }
    case "purchase_decision":
    case "strategy_send":
    case "review_item":
    case "stock_count":
    case "customer":
    case "trade_activity":
      // Telas só da Wellmix (a própria tela confere a função).
      return wellmix ? ctx : null;
    case "supplier_request": {
      const row = await store.get("supplier_requests", ctx.subjectId);
      if (!row) {
        // A Consulta abre também a cotação de compra pelo mesmo endereço.
        if (ctx.stepId !== "new-product/negotiations") return null;
        return resolveStepContext(user, {
          ...ctx,
          subject: "purchase_quote",
          itemId: ctx.itemId === ctx.subjectId ? null : ctx.itemId,
        });
      }
      if (!(wellmix || ownsParty(user, row.supplierId))) return null;
      return {
        ...ctx,
        subjectId: row.batchId || row.id,
        itemId: ctx.itemId ? row.id : null,
      };
    }
    case "purchase_quote": {
      const quote = await store.get("purchase_quotes", ctx.subjectId);
      if (!quote) return null;
      if (wellmix) return ctx;
      const mine = await store.list("purchase_quote_responses", {
        filter: { quoteId: quote.id },
      });
      return mine.some((r) => ownsParty(user, r.supplierId)) ? ctx : null;
    }
    default:
      return null;
  }
}

/** Grava a 1ª vez (nada quando já existe). Nunca quebra a tela. */
export async function recordStepTouch(
  user: User,
  ctx: StepTouchContext,
  input: { kind: StepTouchKind; target: string; label?: string | null },
): Promise<StepTouch | null> {
  // Visão por perfil do administrador: só nos itens de teste.
  if (isProfileView(user) && !viewActsOn(user, ctx.subjectId)) return null;
  // Quem só consulta não conclui o passo da empresa ao abrir ou baixar.
  if (user.viewOnly) return null;
  const store = getStore();
  const row = {
    kind: input.kind,
    stepId: ctx.stepId,
    subject: ctx.subject,
    subjectId: ctx.subjectId,
    itemId: ctx.itemId,
    userId: user.id,
    partyId: user.partyId ?? null,
    wellmix: isWellmix(user),
    target: input.target.slice(0, 200),
    label: input.label ? input.label.slice(0, 255) : null,
    at: new Date().toISOString(),
  };
  const id = stepTouchId(stepTouchKey(row));
  try {
    if (await store.get("step_touches", id)) return null;
    return await store.create("step_touches", { id, ...row });
  } catch (error) {
    // Tabela ainda não publicada, ou a mesma 1ª vez gravada ao mesmo tempo.
    if (!isSchemaMissing(error)) {
      const again = await store.get("step_touches", id).catch(() => null);
      if (!again) console.error("recordStepTouch", ctx.stepId, error);
    }
    return null;
  }
}

/** A tela de um passo abriu (o aviso do navegador, `/api/step-touch`). */
export async function recordStepAccess(
  user: User,
  pathname: string,
  search: string,
): Promise<number> {
  let n = 0;
  for (const raw of stepContextsOfPath(pathname, search)) {
    const ctx = await resolveStepContext(user, raw).catch(() => null);
    if (!ctx) continue;
    if (
      await recordStepTouch(user, ctx, {
        kind: "access",
        target: `screen:${ctx.screen}`,
      })
    )
      n++;
  }
  return n;
}

/**
 * Tela-mesa (`STEP_DESKS`): a página grava, depois de responder, a 1ª vez
 * de quem vê em cada linha que ela mostra (uma ida ao banco para saber as
 * que já existem e outra para gravar as novas).
 */
export function recordStepDeskAccess(
  user: User,
  screen: string,
  rows: ReadonlyArray<Omit<StepTouchContext, "screen">>,
): void {
  // Visão por perfil do administrador: só nos itens de teste.
  if (isProfileView(user))
    rows = rows.filter((r) => viewActsOn(user, r.subjectId));
  if (!rows.length || user.viewOnly) return;
  later(async () => {
    try {
      const store = getStore();
      const now = new Date().toISOString();
      const target = `screen:${screen}`;
      const all = rows.slice(0, 500).map((ctx) => {
        const row = {
          kind: "access" as const,
          stepId: ctx.stepId,
          subject: ctx.subject,
          subjectId: ctx.subjectId,
          itemId: ctx.itemId,
          userId: user.id,
          partyId: user.partyId ?? null,
          wellmix: isWellmix(user),
          target,
          label: null,
          at: now,
        };
        return { id: stepTouchId(stepTouchKey(row)), ...row };
      });
      const unique = [...new Map(all.map((r) => [r.id, r])).values()];
      const known = new Set<string>();
      for (let i = 0; i < unique.length; i += 100)
        for (const r of await store.list("step_touches", {
          filter: { id: unique.slice(i, i + 100).map((x) => x.id) },
        }))
          known.add(r.id);
      const fresh = unique.filter((r) => !known.has(r.id));
      if (!fresh.length) return;
      if (store.upsertMany) await store.upsertMany("step_touches", fresh);
      else
        for (const r of fresh)
          await store.create("step_touches", r).catch(() => null);
    } catch (error) {
      if (!isSchemaMissing(error))
        console.error("recordStepDeskAccess", screen, error);
    }
  });
}

/**
 * O passo de um arquivo do portal, quando o arquivo diz: o item do pedido
 * (die cut, arte, certificado…) ou a conversa da consulta.
 */
export async function stepContextOfDocument(
  doc: Pick<
    Document,
    "orderId" | "requirementId" | "requestId" | "supplierRequestId"
  >,
): Promise<StepTouchContext | null> {
  const store = getStore();
  if (doc.requirementId) {
    const req = await store
      .get("requirements", doc.requirementId)
      .catch(() => null);
    if (req) {
      const step = flowStepsOf({
        kind: "requirement",
        items: [{ key: req.key, step: req.step }],
      })[0];
      if (step) {
        const id = stepIdOf(step);
        return {
          // Cadastro e fiscal aparecem no passo Pedidos (sem tela própria).
          stepId: id === "registry/products" ? "order/orders" : id,
          subject: "order",
          subjectId: req.orderId,
          itemId: itemIdOf(req.key),
          screen: "step",
        };
      }
    }
  }
  if (doc.requestId)
    return {
      stepId: "new-product/demands",
      subject: "request",
      subjectId: doc.requestId,
      itemId: doc.requestId,
      screen: "requestProduct",
    };
  if (doc.supplierRequestId)
    return {
      stepId: "new-product/negotiations",
      subject: "supplier_request",
      subjectId: doc.supplierRequestId,
      itemId: null,
      screen: "consulta",
    };
  return null;
}

/**
 * Um artefato do passo foi baixado: grava no passo da tela de onde veio o
 * clique (o endereço de origem) ou, sem ele, no passo do artefato
 * (`fallback`). Só o download de verdade (`isDownloadRequest`).
 */
export async function recordStepDownload(input: {
  user: User;
  request: Request;
  target: string;
  label?: string | null;
  fallback?: StepTouchContext | null | (() => Promise<StepTouchContext | null>);
}): Promise<StepTouch | null> {
  const { user, request } = input;
  if (!isDownloadRequest(request.headers)) return null;
  const from = refererPath(request.headers.get("referer"));
  // A tela de onde veio o clique, quando ela é de uma linha só; senão (fora
  // das telas de passo, ou a Seleção de vários itens) o passo do artefato.
  const fromScreen = from ? stepContextsOfPath(from.pathname, from.search) : [];
  let raw: StepTouchContext | null =
    fromScreen.length === 1 ? fromScreen[0] : null;
  if (!raw)
    raw =
      typeof input.fallback === "function"
        ? await input.fallback().catch(() => null)
        : (input.fallback ?? null);
  if (!raw) return null;
  const ctx = await resolveStepContext(user, raw).catch(() => null);
  if (!ctx) return null;
  return recordStepTouch(user, ctx, {
    kind: "download",
    target: input.target,
    label: input.label ?? null,
  });
}

/**
 * O mesmo, depois de responder (o download não espera): para as rotas que
 * devolvem um artefato do passo (`/api/files`, o contrato, o memorial…).
 */
export function recordStepDownloadLater(
  input: Parameters<typeof recordStepDownload>[0],
): void {
  later(() =>
    recordStepDownload(input).catch((error: unknown) =>
      console.error("step-touch download", input.target, error),
    ),
  );
}

/**
 * Depois de responder (`after`); fora de uma requisição (teste, script),
 * na hora, sem esperar.
 */
function later(task: () => Promise<unknown>): void {
  try {
    after(task);
  } catch {
    void task();
  }
}

/** As 1ªs vezes dos assuntos (as linhas da tabela do passo). */
export async function stepTouchRows(
  subject: StepTouchSubject,
  subjectIds: readonly string[],
): Promise<StepTouch[]> {
  const ids = [...new Set(subjectIds.filter(Boolean))];
  if (!ids.length) return [];
  const store = getStore();
  const out: StepTouch[] = [];
  for (let i = 0; i < ids.length; i += 100)
    out.push(
      ...(await store
        .list("step_touches", {
          filter: { subject, subjectId: ids.slice(i, i + 100) },
          limit: 5000,
        })
        .catch(() => [] as StepTouch[])),
    );
  return out;
}

export interface StepTouchCellView {
  at: string;
  /** Quem foi (a dica da célula). */
  name: string | null;
}

export interface StepTouchCells {
  access: StepTouchCellView | null;
  download: StepTouchCellView | null;
}

/**
 * As colunas "1º acesso" e "1º download" de cada linha da tabela do passo,
 * pela regra de quem vê (`countsForViewer`). `keyOf` diz de qual linha é a
 * 1ª vez (o assunto, ou o produto na tabela dos produtos); `stepIds` limita
 * aos passos da tabela (nulo: qualquer passo do assunto).
 */
export async function stepTouchCells(input: {
  user: User;
  subject: StepTouchSubject;
  subjectIds: readonly string[];
  stepIds?: readonly string[] | null;
  keyOf?: (row: StepTouch) => string | null;
}): Promise<Map<string, StepTouchCells>> {
  const rows = (await stepTouchRows(input.subject, input.subjectIds)).filter(
    (r) => !input.stepIds || input.stepIds.includes(r.stepId),
  );
  const firsts = firstTouches(
    rows,
    {
      wellmix: isWellmix(input.user),
      ownsParty: (id) => ownsParty(input.user, id),
    },
    input.keyOf ?? ((r) => r.subjectId),
  );
  return withNames(firsts);
}

async function withNames(
  firsts: Map<string, StepTouchCell>,
): Promise<Map<string, StepTouchCells>> {
  const userIds = [
    ...new Set(
      [...firsts.values()].flatMap((c) =>
        [c.access?.userId, c.download?.userId].filter((x): x is string => !!x),
      ),
    ),
  ];
  const users = new Map(
    (userIds.length
      ? await getStore()
          .list("users", { filter: { id: userIds } })
          .catch(() => [])
      : []
    ).map((u) => [u.id, u.name]),
  );
  const view = (f: { at: string; userId: string } | null) =>
    f ? { at: f.at, name: users.get(f.userId) ?? null } : null;
  return new Map(
    [...firsts].map(([k, c]) => [
      k,
      { access: view(c.access), download: view(c.download) },
    ]),
  );
}

/**
 * As colunas dos casos de um passo (o Overview do bloco): pelo pedido e
 * pelo produto do pedido (`<pedido>|<item>`).
 */
export async function stepTouchCaseCells(
  user: User,
  stepId: string,
  orderIds: readonly string[],
): Promise<Map<string, StepTouchCells>> {
  const [byOrder, byItem] = await Promise.all([
    stepTouchCells({
      user,
      subject: "order",
      subjectIds: orderIds,
      stepIds: [stepId],
    }),
    stepTouchCells({
      user,
      subject: "order",
      subjectIds: orderIds,
      stepIds: [stepId],
      keyOf: (r) => (r.itemId ? `${r.subjectId}|${r.itemId}` : null),
    }),
  ]);
  return new Map([...byOrder, ...byItem]);
}

export interface StepTouchEntry {
  id: string;
  at: string;
  kind: StepTouchKind;
  /** A linha da tabela do passo (o pedido, o book, o item do book…). */
  subjectId: string;
  /** A tela (`screen:<chave>`) ou o artefato. */
  target: string;
  /** Nome do arquivo baixado. */
  label: string | null;
  itemId: string | null;
  actor: { name: string; role: Role } | null;
}

/**
 * O histórico do passo: a 1ª vez de cada login, do mais novo ao mais
 * antigo. A Wellmix vê todos; quem é de fora, os da empresa dele e os da
 * Wellmix (nunca os de outro parceiro).
 */
export async function stepTouchHistory(input: {
  user: User;
  /** O passo (ou os passos: a encomenda e a reposição usam as mesmas telas). */
  stepId: string | readonly string[];
  subject: StepTouchSubject;
  subjectIds: readonly string[];
  /** Produto aberto: só os dele. */
  itemId?: string | null;
  limit?: number;
}): Promise<StepTouchEntry[]> {
  const wellmix = isWellmix(input.user);
  const steps = Array.isArray(input.stepId) ? input.stepId : [input.stepId];
  const rows = (await stepTouchRows(input.subject, input.subjectIds))
    .filter((r) => steps.includes(r.stepId))
    .filter((r) => !input.itemId || r.itemId === input.itemId)
    .filter((r) => wellmix || r.wellmix || ownsParty(input.user, r.partyId))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, input.limit ?? 80);
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const users = new Map(
    (userIds.length
      ? await getStore()
          .list("users", { filter: { id: userIds } })
          .catch(() => [])
      : []
    ).map((u) => [u.id, u]),
  );
  return rows.map((r) => {
    const u = users.get(r.userId);
    return {
      id: r.id,
      at: r.at,
      kind: r.kind,
      subjectId: r.subjectId,
      target: r.target,
      label: r.label,
      itemId: r.itemId,
      actor: u ? { name: u.name, role: u.role } : null,
    };
  });
}
