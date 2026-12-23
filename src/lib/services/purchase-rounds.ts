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
import {
  dueRounds,
  isRoundsParent,
  mapLaneKey,
  roundStartAt,
} from "@/lib/purchase-rounds";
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
  SAMPLE_ORDER_COUNT,
  sampleChildQuantity,
  sampleOrderHash,
  urgentSampleDestination,
  type SampleLine,
  type SampleOrderDoc,
} from "@/lib/sample-order";
import {} from "@/lib/workflow/request-schedule";
import type { Translate } from "@/i18n";
import { audit } from "./audit";
import { brasiliaDay } from "@/lib/dates";

/*
 * Pedidos filhos da programação de compra (docs/PURCHASE_SCHEDULE.md). O
 * pedido pai guarda o total, a negociação e a Preparação (artes, certificado,
 * MOQ e prazo confirmados). No dia de começar cada rodada (`roundStarts`, antes
 * do Prazo de entrega) nasce um pedido filho com as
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
  // Pedido de compra (dono, 17/12/2026: o contrato antes da Embalagem): os
  // marcos do pai (pedido novo, certificação, Embalagem e Artwork pronto)
  // concluídos ou sem aplicação.
  const { contractFirst } = await import("@/lib/milestones");
  const parent = await getStore().get("orders", orderId);
  if (parent && contractFirst(parent)) {
    const { ROUNDS_PARENT_MILESTONES } =
      await import("@/lib/milestone-release");
    return (
      !!found &&
      ROUNDS_PARENT_MILESTONES.every((k) => {
        const state = found.views.find((v) => v.key === k)?.state;
        return state === "done" || state === "na";
      })
    );
  }
  const contract = found?.views.find((v) => v.key === "contract");
  return contract?.state === "active" || contract?.state === "done";
}

/**
 * O dia em que cada entrega do pai começa, pelo número dela (`roundStartAt`).
 * O prazo de produção é o maior entre os confirmados na Embalagem do pai para
 * os produtos da entrega: é ele que o ETD dela vai usar.
 */
export async function roundStarts(
  parent: Pick<Order, "id" | "purchaseRounds">,
): Promise<Map<number, string>> {
  const store = getStore();
  const { getSettings } = await import("@/lib/settings");
  const { leadTimeDaysOf } = await import("@/lib/pre-production");
  const { LANE_KEYS, itemIdOf } = await import("@/lib/purchase-lanes");
  const [settings, items, requirements] = await Promise.all([
    getSettings(),
    store.list("order_items", { filter: { orderId: parent.id } }),
    store.list("requirements", { filter: { orderId: parent.id } }),
  ]);
  const rules = {
    transitDays: settings.freightTransitDays,
    marginDays: settings.etaMarginDays,
    slackDays: settings.roundStartSlackDays,
  };
  const productOf = new Map(items.map((i) => [i.id, i.productId]));
  const leads = requirements.filter((r) =>
    r.key.startsWith(LANE_KEYS.leadTime),
  );
  return new Map(
    (parent.purchaseRounds ?? []).map((round) => {
      const products = new Set(round.items.map((i) => i.productId));
      const own = leads.filter((r) => {
        const product = productOf.get(itemIdOf(r.key) ?? "");
        return !!product && products.has(product);
      });
      return [round.index, roundStartAt(round, leadTimeDaysOf(own), rules)];
    }),
  );
}

/**
 * Faz nascer os pedidos filhos das rodadas que chegaram ao dia de começar (de um pai ou
 * de todos). Pai cancelado não gera; pai com a Preparação aberta espera.
 * Devolve os pedidos criados.
 */
export async function spawnDueRounds(
  user: User | null,
  options: { orderId?: string; now?: Date } = {},
): Promise<Order[]> {
  const store = getStore();
  const today = brasiliaDay(options.now);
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
    // Pedido de homologação: a rodada diária não o move (as entregas avisariam
    // o fornecedor de verdade).
    if (!options.orderId && parent.portalOnly) continue;
    // Algo no dia: uma rodada por nascer, um filho em espera por começar ou
    // o pedido de amostras em espera (ele não espera data, só a Preparação).
    const starts = await roundStarts(parent);
    if (
      ![...starts.values()].some((start) => start <= today) &&
      !(parent.samplesApart && (await heldSampleOrders(parent.id)).length)
    )
      continue;
    if (!(await preparationDone(parent.id))) continue;
    created.push(...(await spawnParent(user, parent, today, starts)));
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
  starts: ReadonlyMap<number, string>,
): Promise<Order[]> {
  const startOf = (r: PurchaseRound) => starts.get(r.index) ?? r.expectedAt;
  const store = getStore();
  // Os filhos que já existem valem mais que a marca no pai (dois disparos
  // juntos, ou a marca que não chegou a ser gravada).
  const existing = await store.list("orders", {
    filter: { parentOrderId: parent.id },
  });
  const rounds: PurchaseRound[] = (parent.purchaseRounds ?? []).map((r) => {
    const child = existing.find(
      (o) => !o.splitOfOrderId && o.roundIndex === r.index,
    );
    return child && !r.orderId
      ? { ...r, orderId: child.id, createdAt: child.createdAt }
      : r;
  });
  const created: Order[] = [];
  for (const round of dueRounds(rounds, today, startOf)) {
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
  // em espera até a Preparação do pai concluir e o dia de começar chegar;
  // aí recebem a Preparação pronta e começam no contrato.
  for (const round of rounds) {
    if (!round.orderId || startOf(round) > today) continue;
    const child = existing.find((o) => o.id === round.orderId);
    if (!child?.held) continue;
    created.push(await releaseRoundOrder(user, parent, child, rounds.length));
  }
  // O pedido de amostras (dono, 17/12/2026) começa com a Preparação do pai
  // pronta, sem esperar data.
  // Todos os pedidos de amostra em espera (cinco, e mais cinco emergenciais).
  if (parent.samplesApart)
    for (const sample of await heldSampleOrders(parent.id))
      created.push(
        await releaseRoundOrder(user, parent, sample, rounds.length),
      );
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
 * nem avisos, até a Preparação do pai concluir e o dia de começar chegar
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
    const born = existing.find(
      (o) => !o.splitOfOrderId && o.roundIndex === round.index,
    );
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

/** Os pedidos de amostra filhos do pai ainda em espera. */
async function heldSampleOrders(parentId: string): Promise<Order[]> {
  return (await sampleOrdersOf(parentId)).filter((o) => o.held);
}

/**
 * Os pedidos de amostra filhos do pai (dono, 17/12/2026: cinco, e mais cinco
 * emergenciais), na ordem do nº da amostra; sem os cancelados.
 */
export async function sampleOrdersOf(parentId: string): Promise<Order[]> {
  const children = await getStore().list("orders", {
    filter: { parentOrderId: parentId, sampleOrder: true },
  });
  return children
    .filter((o) => o.status !== "CANCELLED")
    .sort(
      (a, b) =>
        (a.sampleIndex ?? 1) - (b.sampleIndex ?? 1) || a.number - b.number,
    );
}

/**
 * Pedidos de amostra filhos do pai (dono, 17/12/2026; docs/SAMPLE_ORDER.md,
 * "Cinco pedidos de amostra e as amostras emergenciais"): só no pedido de
 * origem book (quem chama confere), nascem na criação do pedido, ao lado das
 * entregas, sempre cinco, cada um com 3 peças de cada variação de cada
 * produto e o preço negociado. Ficam em espera até a Preparação do pai
 * concluir; aí começam no contrato, com as duas assinaturas, como uma
 * entrega. Uma vez só por pai. Devolve os pedidos (os que já existiam, ou
 * vazio quando o pai não tem produto).
 */
export async function spawnSampleOrders(
  user: User | null,
  parentId: string,
): Promise<Order[]> {
  const store = getStore();
  const parent = await store.get("orders", parentId);
  if (!parent?.samplesApart || parent.status === "CANCELLED") return [];
  const existing = (await sampleOrdersOf(parent.id)).filter(
    (o) => !o.sampleUrgent,
  );
  if (existing.length) return existing;
  const lines = await sampleChildLines(parent.id);
  if (!lines.length) return [];
  const created: Order[] = [];
  for (let index = 1; index <= SAMPLE_ORDER_COUNT; index++)
    created.push(
      await createSampleChild(user, parent, lines, {
        index,
        urgent: false,
        etd: null,
      }),
    );
  // O registro na 1ª entrega, com o total das cinco.
  await recordSamplesOnFirstRound(
    user,
    parent,
    created,
    lines.map((l) => ({ ...l, quantity: l.quantity * SAMPLE_ORDER_COUNT })),
  );
  return created;
}

/** Compatível com quem chamava o pedido de amostras único: o 1º. */
export async function spawnSampleOrder(
  user: User | null,
  parentId: string,
): Promise<Order | null> {
  return (await spawnSampleOrders(user, parentId))[0] ?? null;
}

/** As linhas de cada pedido de amostra: 3 peças por variação de cada produto. */
async function sampleChildLines(parentId: string): Promise<SampleLine[]> {
  const { sampleProposal } = await import("./sample-order");
  return (await sampleProposal(parentId))
    .filter((l) => l.productId)
    .map((l) => ({ ...l, quantity: sampleChildQuantity(l.variants) }))
    .filter((l) => l.quantity > 0);
}

async function createSampleChild(
  user: User | null,
  parent: Order,
  lines: SampleLine[],
  sample: SampleSpec,
): Promise<Order> {
  return createRoundOrder(
    user,
    parent,
    {
      index: 0,
      expectedAt: sample.etd ?? brasiliaDay(),
      items: lines.map((l) => ({
        productId: l.productId!,
        quantity: l.quantity,
      })),
      orderId: null,
      createdAt: null,
    },
    (parent.purchaseRounds ?? []).length,
    { waiting: true, sample },
  );
}

/**
 * Amostras emergenciais (dono, 17/12/2026): no pedido pai (Master control),
 * mais um grupo de cinco pedidos de amostra, com a mesma quantidade e
 * distribuição dos outros, e o ETD de hoje + `urgentSampleEtdDays` dias
 * (Configurações → Pedido e produção). Uma vez só por pai; só com as
 * amostras da criação (pedido de origem book). Não esperam a Preparação do
 * pai (dono, 18/12/2026; corrige o "direto para o Booking" de 17/12): cada
 * uma começa no Contrato (as duas assinaturas), depois o Sinal, e com o
 * sinal pago abrem juntas a etapa Amostras (as quatro primeiras para o show
 * room no Brasil, a quinta para a agência na China) e o Booking do agente
 * de carga. O pai já no Sankhya leva as cinco também.
 */
export async function spawnUrgentSampleOrders(
  user: User,
  parentId: string,
): Promise<{ created: Order[]; sankhya: string }> {
  assertWellmix(user);
  assertScreen(user, "orders");
  const { assertCan } = await import("@/lib/auth/function-access");
  assertCan(user, "purchaseOrder.generate");
  const store = getStore();
  const parent = await store.get("orders", parentId);
  if (!parent) throw new PurchaseRoundsError("not_found");
  if (
    parent.parentOrderId ||
    !parent.samplesApart ||
    parent.status === "CANCELLED"
  )
    throw new PurchaseRoundsError("urgent_samples_not_applicable");
  const all = await sampleOrdersOf(parent.id);
  if (!all.some((o) => !o.sampleUrgent))
    throw new PurchaseRoundsError("urgent_samples_not_applicable");
  if (all.some((o) => o.sampleUrgent))
    throw new PurchaseRoundsError("urgent_samples_already");
  const lines = await sampleChildLines(parent.id);
  if (!lines.length) throw new PurchaseRoundsError("sample_adopt_no_items");
  const { getSettings } = await import("@/lib/settings");
  const days = (await getSettings()).urgentSampleEtdDays ?? 3;
  const etd = addDaysIso(brasiliaDay(), days);
  const created: Order[] = [];
  for (let i = 1; i <= SAMPLE_ORDER_COUNT; i++)
    created.push(
      await createSampleChild(user, parent, lines, {
        index: SAMPLE_ORDER_COUNT + i,
        urgent: true,
        etd,
      }),
    );
  await audit(
    user,
    "order.urgent_samples",
    "order",
    parent.id,
    `Master control #${parent.number}: ${SAMPLE_ORDER_COUNT} pedidos de amostra emergenciais (${created
      .map((o) => `#${o.number}`)
      .join(", ")}), ETD ${etd}`,
  );
  // Começa no Contrato; depois o Sinal, e então a etapa Amostras e o
  // Booking juntos (dono, 18/12/2026).
  for (const [i, child] of created.entries())
    created[i] = await startUrgentSample(user, parent, child, lines);
  let sankhya = "off";
  if (parent.sankhyaCode) {
    const { sendOrderToSankhya } = await import("./inquiry-order");
    sankhya = (await sendOrderToSankhya(user, parent.id)).status;
  }
  return { created, sankhya };
}

/**
 * Pedido de amostras antigo, único (5 × 3 peças por variação), de um pedido
 * criado antes da regra dos cinco pedidos de amostra (dono, 17/12/2026,
 * pedido #10000013): ele vira a Amostra 1, com 3 peças por variação (a nota
 * dele no Sankhya acompanha), e nascem as Amostras 2 a 5 no mesmo estado,
 * que vão ao Sankhya filhas do pai. Recusa o pai sem esse pedido único.
 */
export async function splitLegacySampleOrder(
  user: User,
  parentId: string,
): Promise<{ created: Order[]; sankhya: string }> {
  assertWellmix(user);
  assertScreen(user, "orders");
  const { assertCan } = await import("@/lib/auth/function-access");
  assertCan(user, "purchaseOrder.generate");
  const store = getStore();
  const parent = await store.get("orders", parentId);
  if (!parent) throw new PurchaseRoundsError("not_found");
  if (!parent.samplesApart || parent.status === "CANCELLED")
    throw new PurchaseRoundsError("sample_split_not_applicable");
  const samples = (await sampleOrdersOf(parent.id)).filter(
    (o) => !o.sampleUrgent,
  );
  const legacy = legacySampleOf(samples);
  if (!legacy) throw new PurchaseRoundsError("sample_split_not_applicable");
  const lines = await sampleChildLines(parent.id);
  if (!lines.length) throw new PurchaseRoundsError("sample_adopt_no_items");
  // A Amostra 1: 3 peças por variação.
  const each = new Map(lines.map((l) => [l.productId!, l.quantity]));
  for (const item of await store.list("order_items", {
    filter: { orderId: legacy.id },
  })) {
    const quantity =
      (item.productId && each.get(item.productId)) ||
      Math.max(1, Math.round(item.quantity / SAMPLE_ORDER_COUNT));
    if (quantity !== item.quantity)
      await store.update("order_items", item.id, { quantity });
  }
  const legacyItems = await store.list("order_items", {
    filter: { orderId: legacy.id },
  });
  const pieces = legacyItems.reduce((sum, i) => sum + i.quantity, 0);
  await store.update("orders", legacy.id, {
    sampleIndex: 1,
    fobTotal: legacyItems.every((i) => i.unitPrice !== null)
      ? legacyItems.reduce((sum, i) => sum + i.unitPrice! * i.quantity, 0)
      : null,
  });
  if (legacy.requestId)
    await store
      .update("requests", legacy.requestId, {
        quantity: pieces,
        description: `Pedido de amostra 1 do pedido de compra #${parent.number}`,
      })
      .catch(() => null);
  // As Amostras 2 a 5, no mesmo estado da 1.
  const created: Order[] = [];
  for (let index = 2; index <= SAMPLE_ORDER_COUNT; index++) {
    const child = await createSampleChild(user, parent, lines, {
      index,
      urgent: false,
      etd: null,
    });
    created.push(
      legacy.held
        ? child
        : await releaseRoundOrder(
            user,
            parent,
            child,
            (parent.purchaseRounds ?? []).length,
          ),
    );
  }
  await audit(
    user,
    "order.split_sample_order",
    "order",
    parent.id,
    `Master control #${parent.number}: o pedido de amostras #${legacy.number} virou a Amostra 1 (3 peças por variação) e nasceram as Amostras 2 a 5 (${created
      .map((o) => `#${o.number}`)
      .join(", ")})`,
  );
  // O Sankhya: a quantidade da nota da Amostra 1 e as Amostras 2 a 5.
  let sankhya = "off";
  if (legacy.sankhyaCode && !legacy.portalOnly) {
    const { getSankhyaErpSettings } =
      await import("@/lib/integrations/sankhya-settings");
    const erp = await getSankhyaErpSettings();
    if (erp.ordersEnabled) {
      const { syncOrderItems } =
        await import("@/lib/integrations/sankhya-sync");
      const fresh = (await store.get("orders", legacy.id)) ?? legacy;
      const synced = await syncOrderItems(user, fresh, erp);
      if (synced.status === "error") sankhya = "error";
    }
  }
  if (parent.sankhyaCode) {
    const { sendOrderToSankhya } = await import("./inquiry-order");
    const sent = (await sendOrderToSankhya(user, parent.id)).status;
    if (sankhya !== "error") sankhya = sent;
  }
  return { created, sankhya };
}

/** O pedido de amostras antigo, único (sem nº), se é o único do pai. */
export const legacySampleOf = (samples: Order[]): Order | null =>
  samples.length === 1 && !samples[0].sampleIndex ? samples[0] : null;

const URGENT_SKIP_NOTE =
  "Amostra emergencial: não passa por esta etapa (contrato, sinal, amostras e booking)";

/**
 * Marcos que a amostra emergencial não percorre (dono, 18/12/2026): nascem
 * concluídos. Ficam o Contrato, o Sinal, a etapa Amostras, o Booking e os
 * seguintes; a ordem entre eles está em `URGENT_SAMPLE_DEPS`
 * (src/lib/milestones.ts).
 */
const URGENT_SKIPPED_MILESTONES: readonly string[] = [
  "new-order",
  "certification",
  "art-material",
  "art",
  "pre-production",
  "inspection",
  "production",
];

/**
 * A amostra emergencial sai da espera sem a Preparação do pai e começa no
 * Contrato (dono, 18/12/2026): o que é dos marcos que ela não percorre
 * (itens e passos) nasce concluído, com a nota de por quê, e ela ganha o
 * registro do que foi pedido com o destino dela, que abre os passos da
 * etapa Amostras desse destino.
 */
async function startUrgentSample(
  user: User,
  parent: Order,
  child: Order,
  lines: SampleLine[],
): Promise<Order> {
  const store = getStore();
  const [{ milestoneOfItem }, { milestoneOfStep }, flow] = await Promise.all([
    import("@/lib/milestone-release"),
    import("@/lib/milestones"),
    import("@/lib/flow"),
  ]);
  const skipped = new Set<string>(URGENT_SKIPPED_MILESTONES);
  const at = new Date().toISOString();
  const writes: Array<() => Promise<unknown>> = [];
  const requirements = await store.list("requirements", {
    filter: { orderId: child.id },
  });
  for (const req of requirements) {
    const key = milestoneOfItem(req);
    const skip = req.status === "pending" && !!key && skipped.has(key);
    writes.push(() =>
      store.update("requirements", req.id, {
        held: null,
        ...(skip
          ? {
              status: "done" as const,
              note: URGENT_SKIP_NOTE,
              submittedByUserId: user.id,
              submittedAt: at,
            }
          : {}),
      }),
    );
  }
  for (const row of await store
    .list("order_milestones", { filter: { orderId: child.id, held: true } })
    .catch(() => []))
    await store.update("order_milestones", row.id, { held: null });
  const { IMPORT_STEPS } = await import("./import-flow");
  const have = new Set(
    (await store.list("import_steps", { filter: { orderId: child.id } })).map(
      (st) => st.key,
    ),
  );
  for (const t of IMPORT_STEPS) {
    if (have.has(t.key)) continue;
    const step = flow.flowStepOfImportKey(t.key);
    const milestone = step ? milestoneOfStep(flow.stepId(step)) : null;
    if (!milestone || !skipped.has(milestone)) continue;
    writes.push(() =>
      store.create("import_steps", {
        orderId: child.id,
        key: t.key,
        status: "validated",
        value: URGENT_SKIP_NOTE,
        amount: null,
        currency: null,
        documentId: null,
        submittedByUserId: user.id,
        submittedAt: at,
        validatedByUserId: user.id,
        validatedAt: at,
        rejectReason: null,
      } as never),
    );
  }
  // Em lotes, como a carga do Sankhya: são dezenas de itens por pedido.
  for (let i = 0; i < writes.length; i += 8)
    await Promise.all(writes.slice(i, i + 8).map((w) => w()));
  // O que foi pedido, com o destino desta amostra: abre a etapa Amostras.
  if (!requirements.some((r) => r.key === SAMPLE_ORDER_KEY)) {
    const destination = urgentSampleDestination(child.sampleIndex);
    const items = await store.list("order_items", {
      filter: { orderId: child.id },
    });
    const own: SampleLine[] = items
      .filter((i) => i.quantity > 0)
      .map((i) => ({
        itemId: i.id,
        productId: i.productId ?? null,
        name: i.name,
        variants:
          lines.find((l) => l.productId && l.productId === i.productId)
            ?.variants ?? 1,
        quantity: i.quantity,
        destination,
      }));
    const doc: SampleOrderDoc = {
      status: "ordered",
      lines: own,
      note: `Amostra emergencial ${child.sampleIndex ?? ""} (${destination === "china" ? "agência na China" : "show room no Brasil"})`,
      at,
      userId: user.id,
      userName: user.name,
      hash: sampleOrderHash(child.id, "ordered", own),
    };
    await store.create("requirements", {
      orderId: child.id,
      stageId: null,
      key: SAMPLE_ORDER_KEY,
      label: "Pedido de amostras definido (show room e agência na China)",
      type: "confirm",
      required: false,
      role: "operator",
      status: "done",
      value: JSON.stringify(doc),
      documentId: null,
      submittedByUserId: user.id,
      submittedAt: at,
      note: null,
      ...requirementFlowFields("PACKAGING", SAMPLE_ORDER_KEY),
    });
  }
  await store.update("orders", child.id, { held: null });
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(child.id).catch((error) =>
    console.error("[purchase-rounds] marcos da emergencial", child.id, error),
  );
  const fresh = (await store.get("orders", child.id)) ?? child;
  await notifyRoundBorn(parent, fresh);
  return fresh;
}

const addDaysIso = (iso: string, days: number): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

interface SampleSpec {
  /** 1 a 5: as da criação; 6 a 10: as emergenciais. */
  index: number;
  urgent: boolean;
  /** ETD da emergencial (AAAA-MM-DD). */
  etd: string | null;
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
  samples: Order[],
  lines: SampleLine[],
): Promise<void> {
  const store = getStore();
  const first = (
    await store.list("orders", {
      filter: {
        parentOrderId: parent.id,
        roundIndex: 1,
        splitOfOrderId: null,
      },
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
    note: `Pedidos de amostra ${samples.map((o) => `#${o.number}`).join(", ")}`,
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
  const first = children.find((o) => !o.splitOfOrderId && o.roundIndex === 1);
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
  options: { waiting?: boolean; sample?: SampleSpec } = {},
): Promise<Order> {
  const store = getStore();
  const spec = options.sample ?? null;
  const sample = !!spec;
  const sampleText = spec
    ? `Pedido de amostra ${spec.index}${spec.urgent ? " (emergencial)" : ""}`
    : "";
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
      ? `${sampleText} do pedido de compra #${parent.number}`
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
    ...(spec
      ? {
          sampleOrder: true,
          sampleIndex: spec.index,
          ...(spec.urgent ? { sampleUrgent: true, sampleEtd: spec.etd } : {}),
        }
      : { roundIndex: round.index }),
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
      ? `${sampleText} do pedido de compra #${parent.number}: pedido #${child.number}, ${pieces} pcs${spec?.etd ? `, ETD ${spec.etd}` : ""}`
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
  // Pedido de amostras: a data da retirada de cada produto (dono, 18/12/2026).
  if (fresh.sampleOrder) {
    const { adoptSamplePickupLanesFor } = await import("./sample-pickup");
    await adoptSamplePickupLanesFor([fresh.id]);
  }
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
