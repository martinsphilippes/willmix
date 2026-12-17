import "server-only";
import { orderRequest } from "@/lib/services/order-request";

import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import {
  getStore,
  ORDER_EXTRA_DEFAULTS,
  REQUEST_EXTRA_DEFAULTS,
  type Order,
  type PurchaseRound,
  type User,
} from "@/lib/db";
import { dueRounds, isRoundsParent, mapLaneKey } from "@/lib/purchase-rounds";
import {
  legacyGroupOfItem,
  requirementFlowFields,
  stepOfItem,
} from "@/lib/milestones";
import {
  SAMPLE_ORDER_KEY,
  SAMPLE_ORDER_SUPPLIER_KEY,
} from "@/lib/purchase-lanes";
import {
  sampleOrderHash,
  type SampleLine,
  type SampleOrderDoc,
} from "@/lib/sample-order";
import { todayIso } from "@/lib/workflow/request-schedule";
import type { Translate } from "@/i18n";
import { audit } from "./audit";

/*
 * Pedidos filhos da programação de compra (docs/PURCHASE_SCHEDULE.md). O
 * pedido pai guarda o total, a negociação e a Preparação (artes, certificado,
 * MOQ e prazo confirmados). No dia de cada rodada nasce um pedido filho com as
 * peças da rodada, o preço negociado e os parceiros do pai; os itens da
 * Preparação vêm feitos (cópia dos do pai, com os mesmos arquivos) e o filho
 * começa no contrato, que cada rodada assina de novo.
 *
 * Quem chama: o job diário (/api/jobs/reminders), os marcos 1 a 4 do pai
 * prontos (`syncMilestones`, fase 5d) e o botão "Gerar as rodadas do dia" no pedido pai.
 */

export class PurchaseRoundsError extends Error {}

/** Preparação do pai concluída: as artes e o certificado existem para copiar. */
async function preparationDone(orderId: string): Promise<boolean> {
  // Fase 5d: os marcos 1 a 4 (pedido novo, certificação, material de arte e
  // arte) prontos = o contrato (marco 5) não aguarda mais nenhum deles.
  const { orderRelease } = await import("./order-milestones");
  const found = await orderRelease(orderId);
  const contract = found?.views.find((v) => v.key === "contract");
  return contract?.state === "active" || contract?.state === "done";
}

/**
 * Faz nascer os pedidos filhos das rodadas que chegaram ao dia (de um pai ou
 * de todos). Pai cancelado não gera; pai com a Preparação aberta espera.
 * Devolve os pedidos criados.
 */
export async function spawnDueRounds(
  user: User | null,
  options: { orderId?: string; now?: Date } = {},
): Promise<Order[]> {
  const store = getStore();
  const today = todayIso(options.now);
  const parents = options.orderId
    ? [await store.get("orders", options.orderId)].filter(
        (o): o is Order => !!o,
      )
    : await store
        .list("orders", { filter: { flow: "supplier_request" } })
        .catch(async (error) => {
          const { isSchemaMissing } = await import("@/lib/db/errors");
          if (isSchemaMissing(error)) return [] as Order[];
          throw error;
        });
  const created: Order[] = [];
  for (const parent of parents) {
    if (
      !isRoundsParent(parent) ||
      parent.status === "CANCELLED" ||
      parent.status === "CLOSED"
    )
      continue;
    // Algo no dia: uma rodada por nascer, um filho em espera por começar ou
    // o pedido de amostras em espera (ele não espera data, só a Preparação).
    if (
      !(parent.purchaseRounds ?? []).some((r) => r.expectedAt <= today) &&
      !(parent.samplesApart && (await heldSampleOrder(parent.id)))
    )
      continue;
    if (!(await preparationDone(parent.id))) continue;
    created.push(...(await spawnParent(user, parent, today)));
  }
  return created;
}

/** Botão do pedido pai: só a Wellmix com a tela Pedidos. */
export async function spawnRoundsNow(
  user: User,
  orderId: string,
): Promise<Order[]> {
  assertWellmix(user);
  assertScreen(user, "orders");
  const order = await getStore().get("orders", orderId);
  if (!order) throw new PurchaseRoundsError("not_found");
  if (!isRoundsParent(order))
    throw new PurchaseRoundsError("rounds_not_parent");
  return spawnDueRounds(user, { orderId });
}

async function spawnParent(
  user: User | null,
  parent: Order,
  today: string,
): Promise<Order[]> {
  const store = getStore();
  // Os filhos que já existem valem mais que a marca no pai (dois disparos
  // juntos, ou a marca que não chegou a ser gravada).
  const existing = await store.list("orders", {
    filter: { parentOrderId: parent.id },
  });
  const rounds: PurchaseRound[] = (parent.purchaseRounds ?? []).map((r) => {
    const child = existing.find((o) => o.roundIndex === r.index);
    return child && !r.orderId
      ? { ...r, orderId: child.id, createdAt: child.createdAt }
      : r;
  });
  const created: Order[] = [];
  for (const round of dueRounds(rounds, today)) {
    const child = await createRoundOrder(user, parent, round, rounds.length);
    // Pedido da consulta (docs/INQUIRY_ORDER.md): o documento da entrega
    // já foi incluído no Sankhya na confirmação; o filho o recebe.
    const { sendRoundOrderToSankhya } = await import("./inquiry-order");
    await sendRoundOrderToSankhya(user, child);
    round.orderId = child.id;
    round.createdAt = child.createdAt;
    created.push(child);
    await store.update("orders", parent.id, { purchaseRounds: rounds });
  }
  // Filhos nascidos na confirmação (docs/INQUIRY_ORDER.md, seção 9): ficam
  // em espera até a Preparação do pai concluir e o dia da entrega chegar;
  // aí recebem a Preparação pronta e começam no contrato.
  for (const round of rounds) {
    if (!round.orderId || round.expectedAt > today) continue;
    const child = existing.find((o) => o.id === round.orderId);
    if (!child?.held) continue;
    created.push(await releaseRoundOrder(user, parent, child, rounds.length));
  }
  // O pedido de amostras (dono, 17/12/2026) começa com a Preparação do pai
  // pronta, sem esperar data.
  const sample = parent.samplesApart ? await heldSampleOrder(parent.id) : null;
  if (sample)
    created.push(await releaseRoundOrder(user, parent, sample, rounds.length));
  // A última rodada começou: o pai encerra (o resto do caminho é dos filhos).
  const waiting = new Set(
    (await store.list("orders", { filter: { parentOrderId: parent.id } }))
      .filter((o) => o.held)
      .map((o) => o.id),
  );
  if (
    rounds.every((r) => r.orderId && !waiting.has(r.orderId)) &&
    !waiting.size &&
    parent.status !== "CLOSED"
  )
    await store.update("orders", parent.id, {
      purchaseRounds: rounds,
      status: "CLOSED",
      closedAt: new Date().toISOString(),
      currentStageId: null,
    });
  else if (!created.length)
    await store.update("orders", parent.id, { purchaseRounds: rounds });
  return created;
}

/**
 * Todos os pedidos filhos nascem na confirmação do pedido pai (dono,
 * 01/12/2026; docs/INQUIRY_ORDER.md, seção 9), cada um com as peças da sua
 * entrega. Nascem em espera: aparecem nas telas de pedidos, sem pendências
 * nem avisos, até a Preparação do pai concluir e o dia da entrega chegar
 * (`spawnDueRounds`). Devolve os criados.
 */
export async function spawnWaitingRounds(
  user: User | null,
  parentId: string,
): Promise<Order[]> {
  const store = getStore();
  const parent = await store.get("orders", parentId);
  if (!parent || !isRoundsParent(parent) || parent.status === "CANCELLED")
    return [];
  const existing = await store.list("orders", {
    filter: { parentOrderId: parent.id },
  });
  const rounds: PurchaseRound[] = (parent.purchaseRounds ?? []).map((r) => ({
    ...r,
  }));
  const created: Order[] = [];
  for (const round of rounds) {
    const born = existing.find((o) => o.roundIndex === round.index);
    if (born) {
      round.orderId = born.id;
      round.createdAt = born.createdAt;
      continue;
    }
    if (round.orderId) continue;
    const child = await createRoundOrder(user, parent, round, rounds.length, {
      waiting: true,
    });
    round.orderId = child.id;
    round.createdAt = child.createdAt;
    created.push(child);
    await store.update("orders", parent.id, { purchaseRounds: rounds });
  }
  return created;
}

/** O pedido de amostras filho do pai, se ainda está em espera. */
async function heldSampleOrder(parentId: string): Promise<Order | null> {
  const children = await getStore().list("orders", {
    filter: { parentOrderId: parentId, sampleOrder: true },
  });
  return children.find((o) => o.held && o.status !== "CANCELLED") ?? null;
}

/** O pedido de amostras filho do pai (nulo: sem amostras). */
export async function sampleOrderOf(parentId: string): Promise<Order | null> {
  const children = await getStore().list("orders", {
    filter: { parentOrderId: parentId, sampleOrder: true },
  });
  return children.find((o) => o.status !== "CANCELLED") ?? null;
}

/**
 * Pedido de amostras como pedido filho do pai (dono, 17/12/2026;
 * docs/SAMPLE_ORDER.md, "Pedido de amostras filho do pai"): nasce na criação
 * do pedido, ao lado das entregas, com 5 × 3 peças por variação de cada
 * produto e o preço negociado. Fica em espera até a Preparação do pai
 * concluir; aí começa no contrato, com as duas assinaturas, como uma
 * entrega. Uma vez só por pai. Devolve o pedido (o que já existia, ou nulo
 * quando o pai não tem produto).
 */
export async function spawnSampleOrder(
  user: User | null,
  parentId: string,
): Promise<Order | null> {
  const store = getStore();
  const parent = await store.get("orders", parentId);
  if (!parent?.samplesApart || parent.status === "CANCELLED") return null;
  const existing = await sampleOrderOf(parent.id);
  if (existing) return existing;
  const { sampleProposal } = await import("./sample-order");
  const lines = (await sampleProposal(parent.id)).filter(
    (l) => l.productId && l.quantity > 0,
  );
  if (!lines.length) return null;
  const child = await createRoundOrder(
    user,
    parent,
    {
      index: 0,
      expectedAt: todayIso(),
      items: lines.map((l) => ({
        productId: l.productId!,
        quantity: l.quantity,
      })),
      orderId: null,
      createdAt: null,
    },
    (parent.purchaseRounds ?? []).length,
    { waiting: true, sample: true },
  );
  await recordSamplesOnFirstRound(user, parent, child, lines);
  return child;
}

/**
 * As amostras andam com a 1ª entrega depois da inspeção (retirada, envios,
 * fotos reais e a devolução antes do carregamento; docs/SAMPLE_FLOW.md). O
 * pedido de amostras filho deixa nela o registro do que foi pedido, já feito
 * e não obrigatório (o contrato da entrega não espera nada por ele), no
 * mesmo formato do pedido de amostras antigo, que essas telas leem.
 */
async function recordSamplesOnFirstRound(
  user: User | null,
  parent: Order,
  sample: Order,
  lines: SampleLine[],
): Promise<void> {
  const store = getStore();
  const first = (
    await store.list("orders", {
      filter: { parentOrderId: parent.id, roundIndex: 1 },
    })
  )[0];
  if (!first) return;
  const existing = await store.list("requirements", {
    filter: { orderId: first.id, key: SAMPLE_ORDER_KEY },
  });
  // Já decidido pelo jeito antigo: fica como está.
  if (existing.some((r) => r.status === "done")) return;
  const items = await store.list("order_items", {
    filter: { orderId: first.id },
  });
  const own = lines.map((l) => ({
    ...l,
    itemId: items.find((i) => i.productId === l.productId)?.id ?? l.itemId,
  }));
  const at = new Date().toISOString();
  const doc: SampleOrderDoc = {
    status: "ordered",
    lines: own,
    note: `Pedido de amostras #${sample.number}`,
    at,
    userId: user?.id ?? "system",
    userName: user?.name ?? "Portal",
    hash: sampleOrderHash(first.id, "ordered", own),
  };
  // Pedido antigo adotado (`adoptSampleOrder`): o item que esperava a
  // decisão passa a guardar o que foi pedido.
  if (existing.length) {
    await store.update("requirements", existing[0].id, {
      status: "done",
      required: false,
      value: JSON.stringify(doc),
      submittedByUserId: user?.id ?? null,
      submittedAt: at,
    });
    return;
  }
  await store.create("requirements", {
    orderId: first.id,
    stageId: null,
    key: SAMPLE_ORDER_KEY,
    label: "Pedido de amostras definido (show room e agência na China)",
    type: "confirm",
    required: false,
    role: "operator",
    status: "done",
    value: JSON.stringify(doc),
    documentId: null,
    submittedByUserId: user?.id ?? null,
    submittedAt: at,
    note: null,
    ...(first.held ? { held: true } : {}),
    ...requirementFlowFields("PACKAGING", SAMPLE_ORDER_KEY),
  });
}

/**
 * Pedido criado antes de 17/12/2026 (o pedido de amostras ainda pelo jeito
 * antigo, no contrato da 1ª entrega): a Wellmix gera agora o pedido de
 * amostras filho do pai, como na criação nova (dono, 17/12/2026, pedido
 * #10000007). Os itens antigos do pedido de amostras deixam de esperar (o da
 * 1ª entrega guarda o que foi pedido), o pai e os filhos passam ao jeito
 * novo e o pedido de amostras vai ao Sankhya, filho do pai que já está lá.
 * Recusa o pedido em que a amostra já foi decidida pelo jeito antigo.
 */
export async function adoptSampleOrder(
  user: User,
  parentId: string,
): Promise<{ sample: Order; sankhya: string }> {
  assertWellmix(user);
  assertScreen(user, "orders");
  const { assertCan } = await import("@/lib/auth/function-access");
  assertCan(user, "purchaseOrder.generate");
  const store = getStore();
  const parent = await store.get("orders", parentId);
  if (!parent) throw new PurchaseRoundsError("not_found");
  if (
    !isRoundsParent(parent) ||
    !parent.importTerms ||
    parent.status === "CANCELLED" ||
    parent.samplesApart
  )
    throw new PurchaseRoundsError("sample_adopt_not_applicable");
  const children = await store.list("orders", {
    filter: { parentOrderId: parent.id },
  });
  const family = [parent, ...children];
  const oldReqs = await store.list("requirements", {
    filter: {
      orderId: family.map((o) => o.id),
      key: [SAMPLE_ORDER_KEY, SAMPLE_ORDER_SUPPLIER_KEY],
    },
  });
  if (oldReqs.some((r) => r.key === SAMPLE_ORDER_KEY && r.status === "done"))
    throw new PurchaseRoundsError("sample_adopt_decided");
  for (const o of family)
    await store.update("orders", o.id, {
      samplesApart: true,
      ...(o.id === parent.id
        ? { importTerms: { ...parent.importTerms, samples: true } }
        : {}),
    });
  // Os itens antigos deixam de esperar: o aceite não se aplica mais, e o do
  // pai (que não vai a contrato) também fecha. O da 1ª entrega guarda o que
  // foi pedido (`recordSamplesOnFirstRound`).
  const first = children.find((o) => o.roundIndex === 1);
  const now = new Date().toISOString();
  for (const req of oldReqs) {
    if (req.status === "done") continue;
    if (req.key === SAMPLE_ORDER_KEY && req.orderId === first?.id) continue;
    await store.update("requirements", req.id, {
      status: "done",
      required: false,
      value: "not_applicable",
      note: "Pedido de amostras à parte, filho do pai",
      submittedByUserId: user.id,
      submittedAt: now,
    });
  }
  const sample = await spawnSampleOrder(user, parent.id);
  if (!sample) throw new PurchaseRoundsError("sample_adopt_no_items");
  await audit(
    user,
    "order.adopt_sample_order",
    "order",
    parent.id,
    `Pedido de compra #${parent.number}: pedido de amostras #${sample.number} gerado à parte, filho do pai (pedido criado antes de 17/12/2026)`,
  );
  const { syncMilestones } = await import("./order-milestones");
  for (const o of family) await syncMilestones(o.id).catch(() => null);
  // O Sankhya: só o que falta (o pai e as entregas já estão lá).
  const { sendOrderToSankhya } = await import("./inquiry-order");
  const sent = await sendOrderToSankhya(user, parent.id);
  return {
    sample: (await store.get("orders", sample.id)) ?? sample,
    sankhya: sent.status,
  };
}

/** O filho em espera começa: a Preparação do pai, pronta, e o contrato. */
async function releaseRoundOrder(
  user: User | null,
  parent: Order,
  child: Order,
  totalRounds: number,
): Promise<Order> {
  const store = getStore();
  const parentItems = await store.list("order_items", {
    filter: { orderId: parent.id },
  });
  await copyPreparation(parent.id, child.id, parentItems);
  for (const req of await store.list("requirements", {
    filter: { orderId: child.id, held: true },
  }))
    await store.update("requirements", req.id, { held: null });
  for (const row of await store
    .list("order_milestones", { filter: { orderId: child.id, held: true } })
    .catch(() => []))
    await store.update("order_milestones", row.id, { held: null });
  await store.update("orders", child.id, { held: null });
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(child.id);
  const fresh = (await store.get("orders", child.id)) ?? child;
  await audit(
    user,
    "order.release_round",
    "order",
    child.id,
    child.sampleOrder
      ? `Pedido de amostras do pedido de compra #${parent.number}: o pedido #${child.number} saiu da espera`
      : `Rodada ${child.roundIndex} de ${totalRounds} do pedido de compra #${parent.number}: o pedido #${child.number} saiu da espera`,
  );
  await notifyRoundBorn(parent, fresh);
  return fresh;
}

async function notifyRoundBorn(parent: Order, child: Order) {
  const { notify } = await import("./notifications");
  const text = (t: Translate) =>
    child.sampleOrder
      ? {
          subject: t("purchaseRounds.notify.sample.subject", {
            n: child.number,
          }),
          body: t("purchaseRounds.notify.sample.body", {
            n: child.number,
            parent: parent.number,
          }),
        }
      : {
          subject: t("purchaseRounds.notify.child.subject", {
            n: child.number,
            round: child.roundIndex ?? 0,
          }),
          body: t("purchaseRounds.notify.child.body", {
            n: child.number,
            round: child.roundIndex ?? 0,
            parent: parent.number,
          }),
        };
  for (const target of [
    { role: ["admin", "operator"] as ("admin" | "operator")[] },
    { role: "supplier" as const, partyId: parent.supplierId },
  ])
    await notify(target, {
      link: `/app/orders/${child.id}`,
      kind: "info",
      text,
    }).catch((error) => console.error("notify(order.round)", error));
}

async function createRoundOrder(
  user: User | null,
  parent: Order,
  round: PurchaseRound,
  totalRounds: number,
  options: { waiting?: boolean; sample?: boolean } = {},
): Promise<Order> {
  const store = getStore();
  const sample = !!options.sample;
  const [parentItems, parentRequest] = await Promise.all([
    store.list("order_items", { filter: { orderId: parent.id } }),
    orderRequest(parent, store),
  ]);
  const lines = round.items
    .map((it) => {
      const item = parentItems.find((p) => p.productId === it.productId);
      return item
        ? { item, quantity: it.quantity, colors: it.colors ?? null }
        : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x && x.quantity > 0);
  if (!lines.length) throw new PurchaseRoundsError("rounds_empty");
  const fobTotal = lines.every((l) => l.item.unitPrice !== null)
    ? lines.reduce((sum, l) => sum + l.item.unitPrice! * l.quantity, 0)
    : null;
  const first = lines[0];
  const pieces = lines.reduce((sum, l) => sum + l.quantity, 0);
  const actor = user?.id ?? parentRequest?.createdByUserId ?? "system";

  const backing = await store.create("requests", {
    ...REQUEST_EXTRA_DEFAULTS,
    customerId: parent.customerId,
    createdByUserId: actor,
    productId: first.item.productId,
    productName: first.item.name,
    description: sample
      ? `Pedido de amostras do pedido de compra #${parent.number}`
      : `Rodada ${round.index} de ${totalRounds} do pedido de compra #${parent.number}`,
    specification: null,
    quantity: pieces,
    unit: "pcs",
    deadline: null,
    status: "ORDERED",
    orderId: null,
    sellPrice: null,
    sellCurrency: null,
    downPaymentAmount: null,
    notes: null,
    origin: "supplier_request",
    ownerUserId: parent.ownerUserId ?? null,
  });
  const child = await store.create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    // A entrega da cópia de teste também fica só no portal (dono, 15/12/2026).
    ...(parent.portalOnly ? { portalOnly: true } : {}),
    number: await store.nextNumber("order_number"),
    requestId: backing.id,
    customerId: parent.customerId,
    supplierId: parent.supplierId,
    lineId: parent.lineId,
    status: "ORDER_CREATED",
    currentStageId: null,
    fobTotal,
    fobCurrency: parent.fobCurrency,
    sellPrice: null,
    sellCurrency: null,
    erpSyncStatus: "pending",
    erpNumber: null,
    agencyId: parent.agencyId,
    brokerId: parent.brokerId,
    shippingLineId: parent.shippingLineId,
    carrierId: parent.carrierId,
    comexId: parent.comexId ?? null,
    logisticsId: parent.logisticsId ?? null,
    ocpId: parent.ocpId ?? null,
    marketingAgencyId: parent.marketingAgencyId ?? null,
    designerUserId: parent.designerUserId ?? null,
    closedAt: null,
    notes: null,
    ownerUserId: parent.ownerUserId ?? null,
    flow: "supplier_request",
    supplierPaymentTerms: parent.supplierPaymentTerms ?? null,
    incoterm: parent.incoterm ?? null,
    paymentConditionId: parent.paymentConditionId ?? null,
    parentOrderId: parent.id,
    ...(sample ? { sampleOrder: true } : { roundIndex: round.index }),
    ...(parent.samplesApart ? { samplesApart: true } : {}),
    ...(options.waiting ? { held: true } : {}),
  });
  await store.update("requests", backing.id, { orderId: child.id });
  for (const l of lines)
    await store.create("order_items", {
      orderId: child.id,
      productId: l.item.productId,
      name: l.item.name,
      quantity: l.quantity,
      unit: l.item.unit,
      unitPrice: l.item.unitPrice,
      ...(l.item.variantId
        ? { variantId: l.item.variantId, variant: l.item.variant ?? null }
        : {}),
      // Peças de cada cor desta rodada (gravadas no pai; nada é refeito).
      ...(l.colors?.length ? { colors: l.colors } : {}),
    });
  await audit(
    user,
    "order.create_round",
    "order",
    child.id,
    sample
      ? `Pedido de amostras do pedido de compra #${parent.number}: pedido #${child.number}, ${pieces} pcs`
      : `Rodada ${round.index} de ${totalRounds} do pedido de compra #${parent.number} (programado para ${round.expectedAt}): pedido #${child.number}, ${pieces} pcs`,
  );

  // Itens do filho com a Preparação copiada do pai: ele começa no contrato.
  // Nascido na confirmação, fica em espera: os itens sem pendência nem aviso
  // até a Preparação do pai concluir (`releaseRoundOrder`).
  const { createOrderRequirements } = await import("@/lib/workflow/engine");
  await createOrderRequirements(
    child,
    options.waiting
      ? async () => {
          for (const req of await store.list("requirements", {
            filter: { orderId: child.id },
          }))
            await store.update("requirements", req.id, { held: true });
        }
      : () => copyPreparation(parent.id, child.id, parentItems),
    { shadow: !!options.waiting },
  );
  const fresh = (await store.get("orders", child.id)) ?? child;
  if (!options.waiting) await notifyRoundBorn(parent, fresh);
  return fresh;
}

/** Itens da Preparação do pai, já feitos, viram feitos no filho (mesmo arquivo). */
async function copyPreparation(
  parentId: string,
  childId: string,
  parentItems: Array<{ id: string; productId: string | null }>,
): Promise<void> {
  const store = getStore();
  const [parentReqs, childReqs, childItems] = await Promise.all([
    store.list("requirements", { filter: { orderId: parentId } }),
    store.list("requirements", { filter: { orderId: childId } }),
    store.list("order_items", { filter: { orderId: childId } }),
  ]);
  // Fase 5g: os itens da Preparação (raias e aprovações) pelo marco e pela
  // chave; o do filho é o do mesmo passo com a chave do item dele.
  const prep = (r: (typeof parentReqs)[number]) =>
    legacyGroupOfItem(r, { flow: "supplier_request" }) === "PREPARATION";
  for (const req of parentReqs) {
    if (!prep(req) || req.status !== "done") continue;
    const key = mapLaneKey(req.key, parentItems, childItems);
    if (!key) continue;
    const target = childReqs.find(
      (r) => prep(r) && r.key === key && stepOfItem(r) === stepOfItem(req),
    );
    if (!target || target.status === "done") continue;
    await store.update("requirements", target.id, {
      status: "done",
      value: req.value,
      documentId: req.documentId,
      submittedByUserId: req.submittedByUserId,
      submittedAt: req.submittedAt,
      note: req.note,
    });
  }
  await copyCertificationSteps(parentId, childId);
}

/**
 * Os passos da certificação do pai (memorial, selo e a arte com o selo) são
 * da Preparação e valem para os filhos (dono, 17/12/2026: todo pedido da
 * consulta passou a ter filhos). Sem eles o filho ficava parado no marco
 * Certificação e o "Enviar para assinatura" esperava o selo. Copia o que o
 * pai já enviou ou validou e o filho ainda não tem.
 */
async function copyCertificationSteps(
  parentId: string,
  childId: string,
): Promise<void> {
  const store = getStore();
  const [parentSteps, childSteps] = await Promise.all([
    store
      .list("import_steps", { filter: { orderId: parentId } })
      .catch(() => []),
    store
      .list("import_steps", { filter: { orderId: childId } })
      .catch(() => []),
  ]);
  for (const step of parentSteps) {
    if (!step.key.startsWith("cert_")) continue;
    if (step.status !== "submitted" && step.status !== "validated") continue;
    if (childSteps.some((c) => c.key === step.key)) continue;
    await store.create("import_steps", {
      orderId: childId,
      key: step.key,
      status: step.status,
      value: step.value,
      amount: step.amount,
      currency: step.currency,
      documentId: step.documentId,
      submittedByUserId: step.submittedByUserId,
      submittedAt: step.submittedAt,
      validatedByUserId: step.validatedByUserId,
      validatedAt: step.validatedAt,
      rejectReason: null,
    });
  }
}
