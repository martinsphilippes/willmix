import { ownsParty } from "@/lib/auth/profile-view";
import "server-only";
import { passesProduction } from "@/lib/pre-production";

import { isRoundsParent } from "@/lib/purchase-rounds";
import { isOrderOpen } from "@/lib/order-status";

import {
  getStore,
  type Order,
  type OrderItem,
  type ProductionTrack,
  type SkuInspection,
  type User,
} from "@/lib/db";
import {
  FOLLOWUP_DAYS,
  functionKeys,
  type FollowupStatus,
  type ProductionMode,
  type SkuInspectionResult,
} from "@/lib/db/schema";
import { ForbiddenError, isAdmin, isWellmix } from "@/lib/auth/permissions";
import { followupDays } from "./activity-due";
import { audit } from "./audit";
import { notify } from "./notifications";
import { isSchemaMissing } from "@/lib/db/errors";
import {
  INSPECTION_MEDIA_KEYS,
  INSPECTION_SHEET_SENT_KEY,
  SUPPLIER_CONFORMITY_KEY,
} from "@/lib/purchase-lanes";

/*
 * Produção (Fase C, docs/PRODUCTION.md), fora das etapas do pedido:
 * - fornecedor fábrica ou trade (trade: informar a fábrica, onde se inspeciona);
 * - início da produção e o primeiro ETD; a mudança do ETD é pedida e a
 *   Diretoria de compras aprova (src/lib/services/etd-change.ts);
 * - follow aos 5, 15 e 25 dias do início, dias das Configurações (pendência
 *   da Wellmix); atraso avisa o analista e o planner;
 * - inspeção agendada (o fornecedor é avisado) e resultado por SKU: reprovado
 *   volta ao fornecedor, que diz o que corrigiu; a Wellmix inspeciona de novo.
 */

export class ProductionError extends Error {}

const DAY = 24 * 60 * 60 * 1000;

/** Dados da produção e correção do SKU: só o fornecedor do pedido. */
export const isProductionSupplier = (user: User, order: Order) =>
  user.role === "supplier" &&
  !!user.partyId &&
  ownsParty(user, order.supplierId);

/** Quem pede a mudança do ETD: a Wellmix ou o fornecedor do pedido. */
export const canEditProduction = (user: User, order: Order) =>
  isWellmix(user) || isProductionSupplier(user, order);

async function loadOrder(orderId: string) {
  const order = await getStore().get("orders", orderId);
  if (!order) throw new ProductionError("order_not_found");
  if (order.status === "CANCELLED" || order.status === "CLOSED")
    throw new ProductionError("order_closed");
  // Produção e inspeção são de cada entrega (dono, 23/12/2026).
  if (isRoundsParent(order)) throw new ProductionError("master_control");
  return order;
}

export async function getTrack(
  orderId: string,
): Promise<ProductionTrack | null> {
  try {
    const [track] = await getStore().list("production_tracks", {
      filter: { orderId },
      limit: 1,
    });
    return track ?? null;
  } catch (error) {
    if (isSchemaMissing(error)) return null;
    throw error;
  }
}

/**
 * A fábrica quando o próprio fornecedor fabrica: o nome do cadastro dele e o
 * endereço da fábrica (o do cartão do fabricante mais novo do produto com
 * esse fornecedor; senão, o endereço do cadastro). Entra sozinho no cartão
 * Produção.
 */
export async function supplierFactory(
  order: Pick<Order, "supplierId" | "requestId">,
): Promise<{ name: string | null; address: string | null }> {
  const store = getStore();
  const party = await store.get("parties", order.supplierId);
  let cardAddress: string | null = null;
  try {
    const request = order.requestId
      ? await store.get("requests", order.requestId)
      : null;
    const cards = request?.productId
      ? await store.list("manufacturer_cards", {
          filter: {
            productId: request.productId,
            supplierId: order.supplierId,
          },
          orderBy: "createdAt",
          direction: "desc",
        })
      : [];
    const card = cards.find((c) => c.factoryAddress?.trim()) ?? null;
    cardAddress = card?.factoryAddress?.trim() || null;
  } catch (error) {
    if (!isSchemaMissing(error)) throw error;
  }
  const registered =
    [party?.address, party?.city, party?.country]
      .map((v) => v?.trim())
      .filter(Boolean)
      .join(", ") || null;
  return {
    name: party?.name?.trim() || null,
    address: cardAddress ?? registered,
  };
}

/**
 * A fábrica do booking quando o pedido saiu em nome de outro responsável
 * (ex.: a trading; decisão do dono, 11/11/2026): o fornecedor do booking de
 * onde vieram os itens. Nulo nos demais pedidos.
 */
export async function bookingFactory(
  order: Pick<Order, "id" | "supplierId" | "parentOrderId">,
): Promise<{ name: string | null; address: string | null } | null> {
  const store = getStore();
  try {
    // Rodada de uma programação de compra: as solicitações são as do pai.
    const requests = await store.list("supplier_requests", {
      filter: { orderId: order.parentOrderId ?? order.id },
    });
    const lotIds = [...new Set(requests.map((r) => r.bookingLotId))];
    if (!lotIds.length) return null;
    const lots = await store.list("booking_lots", { filter: { id: lotIds } });
    const factoryId = lots
      .map((l) => l.supplierId)
      .find((id): id is string => !!id && id !== order.supplierId);
    if (!factoryId) return null;
    const party = await store.get("parties", factoryId);
    if (!party) return null;
    return {
      name: party.name?.trim() || null,
      address:
        [party.address, party.city, party.country]
          .map((v) => v?.trim())
          .filter(Boolean)
          .join(", ") || null,
    };
  } catch (error) {
    if (isSchemaMissing(error)) return null;
    throw error;
  }
}

async function ensureTrack(user: User, orderId: string) {
  const existing = await getTrack(orderId);
  if (existing) return existing;
  return getStore().create("production_tracks", {
    orderId,
    mode: null,
    factoryName: null,
    factoryAddress: null,
    productionStartAt: null,
    etd: null,
    etdOriginal: null,
    etdHistory: [],
    followups: [],
    inspectionScheduledAt: null,
    inspectionNote: null,
    updatedByUserId: user.id,
  });
}

/** Analista do pedido + logins com as funções (ninguém: os admins). */
async function wellmixFor(order: Order, fns: string[]): Promise<string[]> {
  const team = await getStore().list("users", {
    filter: { role: ["admin", "operator"], active: true },
  });
  const ids = new Set<string>();
  if (order.ownerUserId) ids.add(order.ownerUserId);
  for (const u of team)
    if (
      (u.functions ?? []).some((f) =>
        fns.flatMap((fn) => [...functionKeys(fn)]).includes(f),
      )
    )
      ids.add(u.id);
  if (!ids.size) for (const u of team.filter(isAdmin)) ids.add(u.id);
  return [...ids];
}

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "—");

export interface PlanInput {
  mode?: ProductionMode | null;
  factoryName?: string | null;
  factoryAddress?: string | null;
  productionStartAt?: string | null;
  etd?: string | null;
}

/** Fábrica/trade, início da produção e ETD (só o fornecedor). */
export async function savePlan(user: User, orderId: string, input: PlanInput) {
  const order = await loadOrder(orderId);
  if (!isProductionSupplier(user, order)) throw new ForbiddenError();
  const store = getStore();
  const track = await ensureTrack(user, orderId);
  const patch: Partial<ProductionTrack> = { updatedByUserId: user.id };
  if (input.mode !== undefined) patch.mode = input.mode;
  if (input.factoryName !== undefined) patch.factoryName = input.factoryName;
  if (input.factoryAddress !== undefined)
    patch.factoryAddress = input.factoryAddress;
  // Fornecedor é a fábrica: nome e endereço entram sozinhos do cadastro
  // (e do cartão do fabricante) quando ficaram em branco.
  const mode = patch.mode ?? track.mode;
  const name =
    patch.factoryName !== undefined ? patch.factoryName : track.factoryName;
  const address =
    patch.factoryAddress !== undefined
      ? patch.factoryAddress
      : track.factoryAddress;
  if (mode === "factory") {
    if (!name?.trim() || !address?.trim()) {
      const own = await supplierFactory(order);
      if (!name?.trim() && own.name) patch.factoryName = own.name;
      if (!address?.trim() && own.address) patch.factoryAddress = own.address;
    }
  } else if (mode === "trade" && track.mode !== "trade") {
    // Passou a trade: o que era do próprio fornecedor sai (a fábrica é
    // outra empresa e tem de ser informada).
    const own = await supplierFactory(order);
    if (name && name === own.name) patch.factoryName = null;
    if (address && address === own.address) patch.factoryAddress = null;
    // Pedido em nome da trading: a fábrica é a do booking (o que ninguém
    // digitou vem dela).
    const factory = await bookingFactory(order);
    if (factory) {
      const nextName =
        patch.factoryName !== undefined ? patch.factoryName : name;
      const nextAddress =
        patch.factoryAddress !== undefined ? patch.factoryAddress : address;
      if (!nextName?.trim() && factory.name) patch.factoryName = factory.name;
      if (!nextAddress?.trim() && factory.address)
        patch.factoryAddress = factory.address;
    }
  }
  // Início automático (contrato assinado): o que vier do formulário não vale.
  if (input.productionStartAt !== undefined) {
    const { productionStartFor } = await import("./order-signature");
    const start = await productionStartFor(orderId);
    if (!start.auto) patch.productionStartAt = input.productionStartAt;
    else if (start.at && !track.productionStartAt)
      patch.productionStartAt = start.at;
  }

  const etdChanged =
    input.etd !== undefined &&
    input.etd !== null &&
    day(input.etd) !== day(track.etd);
  if (etdChanged) {
    // Só o primeiro ETD entra por aqui; mudar pede a aprovação da Diretoria
    // de compras (dono, 23/12/2026; src/lib/services/etd-change.ts).
    if (track.etd) throw new ProductionError("etd_needs_approval");
    patch.etd = input.etd!;
    if (!track.etdOriginal) patch.etdOriginal = input.etd!;
    patch.etdHistory = [
      ...(track.etdHistory ?? []),
      {
        from: null,
        to: input.etd!,
        at: new Date().toISOString(),
        byUserId: user.id,
        reason: null,
      },
    ];
  }
  const updated = await store.update("production_tracks", track.id, patch);
  await audit(
    user,
    "production.plan",
    "order",
    orderId,
    etdChanged
      ? `ETD informado: ${day(input.etd!)}`
      : "Dados da produção atualizados",
    {
      mode: track.mode,
      productionStartAt: track.productionStartAt,
      etd: track.etd,
    },
    {
      mode: updated.mode,
      productionStartAt: updated.productionStartAt,
      etd: updated.etd,
    },
  );
  return updated;
}

/**
 * Ciência do Supplier de que a produção começou (dono, 18/12/2026;
 * docs/PRODUCTION.md, "Pré-produção automática"): só o fornecedor do pedido,
 * uma vez. Grava o dia do clique; o início da produção (pagamento + 1) não
 * muda, mesmo com a ciência atrasada. Conclui a Pré-produção.
 */
export async function acknowledgeProductionStart(user: User, orderId: string) {
  const order = await loadOrder(orderId);
  const { ownsParty } = await import("@/lib/auth/profile-view");
  if (user.role !== "supplier" || !ownsParty(user, order.supplierId))
    throw new ForbiddenError();
  const { autoPreProduction } = await import("@/lib/pre-production");
  if (
    !autoPreProduction(order) ||
    !isOrderOpen(order.status) ||
    order.held ||
    // A primeira inspeção da entrega já encerrou a Pré-produção da amostra.
    order.sampleReleasedAt
  )
    throw new ProductionError("start_ack_not_applicable");
  const store = getStore();
  const { ensureAutoPlans } = await import("./order-signature");
  await ensureAutoPlans([orderId]);
  const track = await getTrack(orderId);
  // Sem o início gravado, o sinal ainda não foi pago.
  if (!track?.productionStartAt)
    throw new ProductionError("start_ack_not_applicable");
  if (track.startAckAt) return track;
  const at = new Date().toISOString();
  const updated = await store.update("production_tracks", track.id, {
    startAckAt: at,
    startAckByUserId: user.id,
  });
  // A aprovação antiga do Planner, se ficou no pedido, fecha junto.
  for (const r of await store.list("requirements", {
    filter: { orderId, key: "approval_pre_production" },
  }))
    if (r.status !== "done")
      await store.update("requirements", r.id, {
        status: "done",
        note: "Ciência do fornecedor: produção começou",
        submittedByUserId: user.id,
        submittedAt: at,
      });
  await audit(
    user,
    "production.start_ack",
    "order",
    orderId,
    `Ciência do início da produção (início combinado: ${day(track.productionStartAt)})`,
    { startAckAt: null },
    { startAckAt: at },
  );
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(orderId, { user });
  await notify(
    { userIds: await wellmixFor(order, ["planner", "buyer"]) },
    {
      kind: "info",
      link: `/app/flow/production/pre-production?tab=all`,
      actor: null,
      text: (t) => ({
        subject: t("production.notify.startAck.subject", {
          n: String(order.number),
        }),
        body: t("production.notify.startAck.body", {
          start: day(track.productionStartAt),
          etd: day(track.etd),
        }),
      }),
    },
  );
  return updated;
}

/** Os dias dos três acompanhamentos, das Configurações (`followupDaysOf`). */
export type FollowupDays = readonly [number, number, number];

export interface FollowupOpen {
  /** Qual dos três: o número gravado no registro (5, 15 ou 25). */
  day: number;
  /** Dias do início da produção até ele, pelas Configurações. */
  days: number;
  dueAt: string;
}

/** Follows ainda não registrados, vencidos ou não (com a data de cada um). */
export function followupsOpen(
  track: Pick<ProductionTrack, "productionStartAt" | "followups"> | null,
  days: FollowupDays = FOLLOWUP_DAYS,
): FollowupOpen[] {
  if (!track?.productionStartAt) return [];
  const start = Date.parse(track.productionStartAt);
  if (Number.isNaN(start)) return [];
  const done = new Set((track.followups ?? []).map((f) => f.day));
  return FOLLOWUP_DAYS.map((day, i) => ({
    day,
    days: days[i],
    dueAt: new Date(start + days[i] * DAY).toISOString(),
  })).filter((f) => !done.has(f.day));
}

/** Follows que já venceram e ainda não foram registrados. */
export function followupsDue(
  track: Pick<ProductionTrack, "productionStartAt" | "followups"> | null,
  now = new Date(),
  days: FollowupDays = FOLLOWUP_DAYS,
): FollowupOpen[] {
  return followupsOpen(track, days).filter(
    (f) => Date.parse(f.dueAt) <= now.getTime(),
  );
}

/** Wellmix registra o follow da vez (5, 15 ou 25). Atraso avisa o planner. */
export async function recordFollowup(
  user: User,
  orderId: string,
  input: { day: number; status: FollowupStatus; note: string | null },
) {
  if (!isWellmix(user)) throw new ForbiddenError();
  const order = await loadOrder(orderId);
  if (!(FOLLOWUP_DAYS as readonly number[]).includes(input.day))
    throw new ProductionError("invalid_day");
  if (!passesProduction(order)) throw new ProductionError("invalid_day");
  const track = await getTrack(orderId);
  if (!track?.productionStartAt) throw new ProductionError("no_start");
  if ((track.followups ?? []).some((f) => f.day === input.day))
    throw new ProductionError("followup_done");
  if (input.status === "delayed" && !input.note?.trim())
    throw new ProductionError("note_required");
  const updated = await getStore().update("production_tracks", track.id, {
    followups: [
      ...(track.followups ?? []),
      {
        day: input.day,
        days: (await followupDays())[
          (FOLLOWUP_DAYS as readonly number[]).indexOf(input.day)
        ],
        status: input.status,
        note: input.note?.trim() || null,
        at: new Date().toISOString(),
        byUserId: user.id,
      },
    ],
    updatedByUserId: user.id,
  });
  await audit(
    user,
    "production.followup",
    "order",
    orderId,
    `Follow de ${input.day} dias: ${input.status === "delayed" ? "atrasado" : "no prazo"}${input.note ? ` · ${input.note}` : ""}`,
  );
  if (input.status === "delayed")
    await notify(
      { userIds: await wellmixFor(order, ["planner"]) },
      {
        link: `/app/orders/${orderId}#production`,
        kind: "alert",
        actor: null,
        text: (t) => ({
          subject: t("production.notify.delayed.subject", {
            n: String(order.number),
          }),
          body: t("production.notify.delayed.body", {
            day: String(input.day),
            note: input.note ?? "—",
          }),
        }),
      },
    );
  return updated;
}

/** Wellmix agenda a inspeção; trade precisa da fábrica informada. */
export async function scheduleInspection(
  user: User,
  orderId: string,
  input: { at: string; note: string | null },
) {
  if (!isWellmix(user)) throw new ForbiddenError();
  const order = await loadOrder(orderId);
  const track = await ensureTrack(user, orderId);
  if (track.mode === "trade" && !track.factoryAddress?.trim())
    throw new ProductionError("factory_required");
  const updated = await getStore().update("production_tracks", track.id, {
    inspectionScheduledAt: input.at,
    inspectionNote: input.note?.trim() || null,
    updatedByUserId: user.id,
  });
  await audit(
    user,
    "production.inspection_scheduled",
    "order",
    orderId,
    `Inspeção agendada para ${day(input.at)}`,
  );
  await notify(
    { role: "supplier", partyId: order.supplierId },
    {
      link: `/app/orders/${orderId}#production`,
      kind: "action",
      text: (t) => ({
        subject: t("production.notify.scheduled.subject", {
          n: String(order.number),
        }),
        body: t("production.notify.scheduled.body", {
          date: day(input.at),
          note: input.note ?? "—",
        }),
      }),
    },
  );
  return updated;
}

export async function inspectionsOf(orderId: string): Promise<SkuInspection[]> {
  try {
    return await getStore().list("sku_inspections", {
      filter: { orderId },
    });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

/** Última inspeção de cada item. */
export function latestByItem(rows: SkuInspection[]) {
  const map = new Map<string, SkuInspection>();
  for (const row of rows) {
    const current = map.get(row.orderItemId);
    if (!current || row.round > current.round) map.set(row.orderItemId, row);
  }
  return map;
}

/** Wellmix registra o resultado da inspeção de um SKU (nova rodada). */
export async function inspectSku(
  user: User,
  orderId: string,
  input: {
    orderItemId: string;
    result: SkuInspectionResult;
    note: string | null;
  },
  // `asGp`: o GP do book valida pelo relatório de inspeção (dono,
  // 18/12/2026; docs/GP_BOOK.md); quem chama já conferiu que é ele.
  options: { viaSheet?: boolean; asGp?: boolean } = {},
) {
  if (!isWellmix(user) && !options.asGp) throw new ForbiddenError();
  const order = await loadOrder(orderId);
  const store = getStore();
  // Pedido com o relatório de inspeção por produto (dono, 29/11/2026;
  // docs/INSPECTION_SHEET.md): aprovar o SKU e validar a linha do relatório
  // são uma decisão só, tomada na tela do relatório. Reprovar segue aqui.
  if (input.result === "approved" && !options.viaSheet) {
    const { inspectionSheetGated } = await import("./inspection-sheet");
    if (await inspectionSheetGated(orderId))
      throw new ProductionError("use_inspection_sheet");
  }
  const item = await store.get("order_items", input.orderItemId);
  if (!item || item.orderId !== orderId)
    throw new ProductionError("item_not_found");
  if (input.result === "rejected" && !input.note?.trim())
    throw new ProductionError("note_required");
  const previous = latestByItem(await inspectionsOf(orderId)).get(item.id);
  if (previous?.result === "approved")
    throw new ProductionError("already_approved");
  // Reprovado: espera o fornecedor dizer o que corrigiu antes da nova rodada.
  if (previous?.result === "rejected" && !previous.supplierRespondedAt)
    throw new ProductionError("waiting_supplier");
  // Pedido de compra (mapa R4?/R10): a Wellmix inspeciona depois da
  // declaração de conformidade do fornecedor; esgotadas as tentativas, a
  // próxima decisão é o cancelamento, não outra rodada.
  const purchase = order.flow === "supplier_request";
  const { getSettings } = await import("@/lib/settings");
  const maxAttempts = (await getSettings()).purchaseInspectionMaxAttempts;
  if (purchase) {
    if (previous?.result === "rejected" && previous.round > maxAttempts)
      throw new ProductionError("attempts_exhausted");
    const [conformity] = await store.list("requirements", {
      filter: { orderId, key: SUPPLIER_CONFORMITY_KEY },
      limit: 1,
    });
    // A declaração saiu do passo (dono, 20/12/2026: o vídeo do produto na
    // inspeção a substitui); a aposentada não segura a aprovação.
    if (
      conformity &&
      conformity.required !== false &&
      conformity.status !== "done"
    )
      throw new ProductionError("conformity_required");
  }
  const row = await store.create("sku_inspections", {
    orderId,
    orderItemId: item.id,
    round: (previous?.round ?? 0) + 1,
    result: input.result,
    note: input.note?.trim() || null,
    inspectedByUserId: user.id,
    inspectedAt: new Date().toISOString(),
    supplierAction: null,
    supplierRespondedAt: null,
    supplierRespondedByUserId: null,
  });
  await audit(
    user,
    "production.sku_inspected",
    "order",
    orderId,
    `Inspeção ${row.round}ª rodada de ${item.name}: ${input.result === "approved" ? "aprovado" : "reprovado"}${row.note ? ` · ${row.note}` : ""}`,
  );
  if (purchase && input.result === "rejected")
    await afterPurchaseRejection(user, order, item, row, maxAttempts);
  if (purchase || options.viaSheet) {
    // Todos aprovados: a inspeção conclui e o pedido segue ao embarque.
    const { refreshPurchaseGates } = await import("./purchase-gates");
    await refreshPurchaseGates(orderId, user);
  }
  if (input.result === "rejected")
    await notify(
      { role: "supplier", partyId: order.supplierId },
      {
        link: `/app/orders/${orderId}#production`,
        kind: "action",
        text: (t) => ({
          subject: t("production.notify.rejected.subject", {
            n: String(order.number),
            item: item.name,
          }),
          body: t("production.notify.rejected.body", { note: row.note ?? "—" }),
        }),
      },
    );
  return row;
}

/** Tentativa `round` reprovada passou do limite: a Wellmix decide o cancelamento. */
export const attemptsExhausted = (
  row: Pick<SkuInspection, "result" | "round"> | null | undefined,
  maxAttempts: number,
) => row?.result === "rejected" && row.round > maxAttempts;

/**
 * Pedido de compra, SKU reprovado (mapa R10/R11): até o limite de
 * tentativas, o pedido volta à produção, sem mudar o ETD (o fornecedor
 * manda de novo fotos, peso, vídeo e a declaração). Passou do limite: a
 * Wellmix é chamada a confirmar o cancelamento do pedido, com a mensagem ao
 * fornecedor, e a escolher outro fornecedor na Seleção.
 */
async function afterPurchaseRejection(
  user: User,
  order: Order,
  item: OrderItem,
  row: SkuInspection,
  maxAttempts: number,
) {
  const store = getStore();
  if (attemptsExhausted(row, maxAttempts)) {
    await audit(
      user,
      "production.attempts_exhausted",
      "order",
      order.id,
      `${item.name}: ${row.round}ª reprovação (limite de ${maxAttempts} tentativas). Cancelamento a confirmar.`,
    );
    const { notifyWellmix } = await import("./notifications");
    await notifyWellmix({
      kind: "action",
      subject: `Pedido #${order.number}: ${item.name} reprovado ${row.round} vezes`,
      body: `Passou do limite de ${maxAttempts} tentativas na inspeção. Confirme o cancelamento do pedido no portal (com a mensagem ao fornecedor) e escolha outro fornecedor na Seleção de itens.`,
      link: `/app/orders/${order.id}#inspection-cancel`,
    });
    return;
  }
  // O ETD não muda com a reprovação (dono, 23/12/2026): quem precisar de mais
  // prazo pede a mudança à Diretoria de compras.
  // Volta à produção: o fornecedor manda de novo o que vai para a inspeção.
  const reqs = await store.list("requirements", {
    filter: {
      orderId: order.id,
      key: [...INSPECTION_MEDIA_KEYS, SUPPLIER_CONFORMITY_KEY],
    },
  });
  for (const r of reqs)
    if (
      r.required !== false &&
      (r.status === "done" || r.status === "rejected")
    )
      await store.update("requirements", r.id, {
        status: "pending",
        note: `Nova tentativa ${row.round + 1}: ${item.name} reprovado (${row.note ?? "—"})`,
      });
  await audit(
    user,
    "production.retry",
    "order",
    order.id,
    `${item.name}: tentativa ${row.round} de ${maxAttempts} reprovada; volta à produção`,
  );
}

/** Fornecedor diz o que corrigiu no SKU reprovado (volta para a Wellmix). */
export async function respondSku(
  user: User,
  inspectionId: string,
  action: string,
) {
  const store = getStore();
  const row = await store.get("sku_inspections", inspectionId);
  if (!row) throw new ProductionError("not_found");
  const order = await loadOrder(row.orderId);
  if (!isProductionSupplier(user, order)) throw new ForbiddenError();
  const latest = latestByItem(await inspectionsOf(order.id)).get(
    row.orderItemId,
  );
  if (
    latest?.id !== row.id ||
    row.result !== "rejected" ||
    row.supplierRespondedAt
  )
    throw new ProductionError("invalid_status");
  if (!action.trim()) throw new ProductionError("action_required");
  const updated = await store.update("sku_inspections", row.id, {
    supplierAction: action.trim(),
    supplierRespondedAt: new Date().toISOString(),
    supplierRespondedByUserId: user.id,
  });
  const item = await store.get("order_items", row.orderItemId);
  await audit(
    user,
    "production.sku_fixed",
    "order",
    order.id,
    `Correção informada para ${item?.name ?? "item"}: ${action.trim()}`,
  );
  await notify(
    { userIds: await wellmixFor(order, ["buyer"]) },
    {
      link: `/app/orders/${order.id}#production`,
      kind: "action",
      text: (t) => ({
        subject: t("production.notify.fixed.subject", {
          n: String(order.number),
          item: item?.name ?? "—",
        }),
        body: t("production.notify.fixed.body", { action: action.trim() }),
      }),
    },
  );
  return updated;
}

export interface ProductionView {
  /** Pedido com o relatório de inspeção: o SKU é aprovado pela tela dele. */
  sheetGated?: boolean;
  track: ProductionTrack | null;
  items: {
    item: OrderItem;
    latest: SkuInspection | null;
    rounds: number;
    /**
     * Foto do produto na primeira coluna da tabela dos SKUs (dono,
     * 05/12/2026): a da Wellmix (com a principal do catálogo) e a de quem é
     * de fora (só as ligadas ao produto, a regra do relatório de inspeção).
     */
    photoId?: string | null;
    partnerPhotoId?: string | null;
  }[];
  /** Os acompanhamentos por registrar, com a data de cada um. */
  followups: FollowupOpen[];
  due: FollowupOpen[];
  /** A amostra não tem os acompanhamentos de 5, 15 e 25 dias. */
  noFollowups?: boolean;
  allApproved: boolean;
  /** Início da produção automático (contrato assinado + Configurações): não se digita. */
  startAuto: { days: number; signed: boolean } | null;
  /** Nome e endereço do fornecedor como fábrica (entram sozinhos no cartão). */
  supplierFactory: { name: string | null; address: string | null };
}

/** A foto de cada item do pedido (Wellmix e quem é de fora). */
async function itemPhotos(
  items: OrderItem[],
): Promise<Map<string, { wellmix: string | null; partner: string | null }>> {
  const out = new Map<
    string,
    { wellmix: string | null; partner: string | null }
  >();
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter(Boolean)),
  ] as string[];
  if (!productIds.length) return out;
  const store = getStore();
  const [products, productPhotos] = await Promise.all([
    store.list("products", { filter: { id: productIds } }),
    store
      .list("product_photos", { filter: { productId: productIds } })
      .catch(() => []),
  ]);
  const { productPhotoList } = await import("./product-list");
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;
    out.set(item.id, {
      wellmix: productPhotoList(product, productPhotos)[0]?.documentId ?? null,
      partner:
        productPhotoList(
          { ...product, primaryPhotoDocumentId: null },
          productPhotos,
        )[0]?.documentId ?? null,
    });
  }
  return out;
}

/** Tudo o que o cartão "Produção" mostra. */
export async function productionView(order: Order): Promise<ProductionView> {
  const [track, items, rows] = await Promise.all([
    getTrack(order.id),
    getStore().list("order_items", { filter: { orderId: order.id } }),
    inspectionsOf(order.id),
  ]);
  const latest = latestByItem(rows);
  const photos = await itemPhotos(items).catch(() => new Map());
  const view = items.map((item) => ({
    item,
    latest: latest.get(item.id) ?? null,
    rounds: rows.filter((r) => r.orderItemId === item.id).length,
    photoId: photos.get(item.id)?.wellmix ?? null,
    partnerPhotoId: photos.get(item.id)?.partner ?? null,
  }));
  // Início automático: pedido assinado antes desta regra mostra a data
  // calculada mesmo sem ela gravada no acompanhamento.
  const { productionStartFor } = await import("./order-signature");
  const start = await productionStartFor(order.id);
  const shown =
    track && start.auto && start.at && !track.productionStartAt
      ? { ...track, productionStartAt: start.at }
      : track;
  const { inspectionSheetGated } = await import("./inspection-sheet");
  const days = await followupDays();
  return {
    sheetGated: await inspectionSheetGated(order.id).catch(() => false),
    track: shown,
    startAuto: start.auto ? { days: start.days, signed: !!start.at } : null,
    supplierFactory: await supplierFactory(order),
    items: view,
    followups: passesProduction(order) ? followupsOpen(shown, days) : [],
    due: passesProduction(order) ? followupsDue(shown, new Date(), days) : [],
    noFollowups: !passesProduction(order),
    allApproved:
      view.length > 0 && view.every((v) => v.latest?.result === "approved"),
  };
}

export interface ProductionTaskDraft {
  kind: "production_follow" | "sku_inspection" | "sku_fix";
  order: Order;
  title: string;
  detail: string;
  dueAt: string | null;
  /** Correção: a reprovação do SKU; nova inspeção: a correção dele. */
  sinceAt?: string | null;
}

/** Pendências da produção: follow e reinspeção (Wellmix); correção (fornecedor). */
export async function productionTasks(
  user: User,
  orders: Order[],
): Promise<ProductionTaskDraft[]> {
  const live = orders.filter((o) => isOrderOpen(o.status));
  if (!live.length) return [];
  const store = getStore();
  let tracks: ProductionTrack[] = [];
  let rows: SkuInspection[] = [];
  let sheetOrders = new Set<string>();
  try {
    sheetOrders = new Set(
      (
        await store.list("requirements", {
          filter: {
            orderId: live.map((o) => o.id),
            key: INSPECTION_SHEET_SENT_KEY,
          },
        })
      ).map((r) => r.orderId),
    );
    [tracks, rows] = await Promise.all([
      store.list("production_tracks", {
        filter: { orderId: live.map((o) => o.id) },
      }),
      store.list("sku_inspections", {
        filter: { orderId: live.map((o) => o.id) },
      }),
    ]);
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const out: ProductionTaskDraft[] = [];
  const latest = [...latestByItem(rows).values()];
  const wellmix = isWellmix(user);
  const now = new Date();
  const days = await followupDays();
  for (const order of live) {
    if (wellmix) {
      const track = tracks.find((t) => t.orderId === order.id) ?? null;
      const mine = latest.filter((r) => r.orderId === order.id);
      for (const c of dueProductionCandidates(
        wellmixProductionCandidates(
          order,
          track,
          mine,
          sheetOrders.has(order.id),
          days,
        ),
        now,
      ))
        out.push({ ...c, order });
    } else if (user.role === "supplier" && ownsParty(user, order.supplierId)) {
      const open = latest.filter(
        (r) =>
          r.orderId === order.id &&
          r.result === "rejected" &&
          !r.supplierRespondedAt,
      );
      // Com o relatório, a correção é a linha devolvida dele.
      if (open.length && !sheetOrders.has(order.id))
        out.push({
          kind: "sku_fix",
          order,
          title: `Corrigir SKU reprovado: pedido #${order.number}`,
          detail: open
            .map((r) => r.note ?? "")
            .filter(Boolean)
            .join(" · "),
          dueAt: null,
          sinceAt:
            open
              .map((r) => r.inspectedAt)
              .sort()
              .at(0) ?? null,
        });
    }
  }
  return out;
}

/**
 * Pendência de produção da Wellmix antes do dia de hoje (guardada no resumo
 * do pedido, docs/RESUMOS.md): o follow entra com a data dele, ainda que não
 * tenha vencido; a leitura mostra só os vencidos (`dueProductionCandidates`).
 */
export type ProductionCandidate = Omit<ProductionTaskDraft, "order">;

/**
 * Pendências de produção da Wellmix de um pedido (função pura): follows
 * 5/15/25 ainda não registrados e reinspeção dos SKUs corrigidos. `latest`:
 * a última inspeção de cada SKU do pedido (`latestByItem`).
 */
export function wellmixProductionCandidates(
  order: Pick<Order, "number" | "splitOfOrderId" | "sampleOrder">,
  track: Pick<
    ProductionTrack,
    "productionStartAt" | "followups" | "etd" | "inspectionScheduledAt"
  > | null,
  latest: Pick<SkuInspection, "result" | "supplierRespondedAt">[],
  /**
   * Pedido com o relatório de inspeção por produto: a correção e a nova
   * validação são pendências do relatório (linha devolvida e reenviada).
   */
  sheetGated = false,
  days: FollowupDays = FOLLOWUP_DAYS,
): ProductionCandidate[] {
  const out: ProductionCandidate[] = [];
  // O acompanhamento é do pedido, não de cada inspeção dele nem da amostra.
  for (const f of order.splitOfOrderId || !passesProduction(order)
    ? []
    : followupsOpen(track, days))
    out.push({
      kind: "production_follow",
      title: `Follow de ${f.days} dias: pedido #${order.number}`,
      detail: `ETD ${day(track?.etd ?? null)}`,
      dueAt: f.dueAt,
    });
  const fixed = latest.filter(
    (r) => r.result === "rejected" && r.supplierRespondedAt,
  );
  if (fixed.length && !sheetGated)
    out.push({
      kind: "sku_inspection",
      title: `Inspecionar de novo: pedido #${order.number}`,
      detail: `${fixed.length} SKU(s) corrigido(s) pelo fornecedor`,
      dueAt: track?.inspectionScheduledAt ?? null,
      sinceAt:
        fixed
          .map((r) => r.supplierRespondedAt!)
          .sort()
          .at(0) ?? null,
    });
  return out;
}

/** O que já vale hoje: o follow só depois da data dele. */
export function dueProductionCandidates<T extends ProductionCandidate>(
  candidates: T[],
  now: Date,
): T[] {
  return candidates.filter(
    (c) =>
      c.kind !== "production_follow" ||
      (!!c.dueAt && Date.parse(c.dueAt) <= now.getTime()),
  );
}
