import "server-only";

import { getStore, type Order } from "@/lib/db";
import type { ShippingDocKind } from "@/lib/db/schema";
import { listByIds } from "@/lib/db/lookup";
import { completion } from "@/lib/completion";
import {
  flowStepOfImportKey,
  isSignalItem,
  stepId as stepIdOf,
} from "@/lib/flow";
import {
  currentMilestone,
  milestoneOfStep,
  type MilestoneKey,
  type MilestoneView,
  type Subtask,
} from "@/lib/milestones";
import { milestoneOfItem } from "@/lib/milestone-release";
import {
  INSPECTION_SHEET_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  baseKeyOf,
  blockedBy,
  laneDueAt,
  laneTurnRole,
} from "@/lib/purchase-lanes";
import { stepProductLanes } from "@/lib/step-products";
import {
  earliestDue,
  situationOf,
  type StepActivity,
  type StepSituation,
} from "@/lib/step-situation";
import { partyOfRole, type TurnParty } from "@/lib/turn";
import { isPurchaseFlow } from "@/lib/workflow/templates";
import type { SalesFlowStep } from "./flow-contribution";
import { activityDueAt, plusDays, type ActivityKey } from "@/lib/activity-due";
import { getSettings, milestoneDueDaysOf } from "@/lib/settings";
import { activityDays } from "./activity-due";
import { importStepDone, importStepTurn } from "./import-flow";
import { withStoredDue } from "./milestones";
import { ordersRelease, type OrderReleaseInfo } from "./order-milestones";
import { SHIPPING_DOC_ORDER, shippingDocsDone } from "./shipping-docs";

/*
 * Completude, com quem está e prazo de cada pedido nas tabelas de nível 1
 * (dono, 24/12/2026; docs/ORDER_TABLES.md, "Completude, com quem está e
 * prazo"). As atividades são as subtarefas do pedido no passo (as mesmas dos
 * marcos, `orderSubtasks`), e em alguns passos as partes de uma delas: os
 * documentos do embarque, a descarga no CD e o que espera em Vendas. A conta
 * é a de `situationOf`, a mesma para a Wellmix e para os parceiros.
 *
 * O prazo é o da atividade nas Configurações (SLA); sem um próprio, o do
 * marco dela (`order_milestones.dueAt`). A Produção vence no ETD.
 */

/** A atividade das Configurações de cada passo de Vendas (o prazo dela). */
const SALES_ACTIVITY = {
  samples: "sales_sample",
  offers: "sales_product",
  sale: "sales_sale",
} as const satisfies Record<SalesFlowStep, ActivityKey>;

/** Pedidos é o passo em que o pedido inteiro anda: a linha é o marco atual. */
const WHOLE_ORDER_STEP = "order/orders";

export interface OrderSituation extends StepSituation {
  /** Os marcos do pedido, já com o prazo gravado. */
  views: MilestoneView[];
}

export async function stepSituations(
  step: string,
  orderIds: readonly string[],
  /** Quem vê: na mesma altura do passo, a vez dele vem primeiro. */
  viewer: TurnParty | null = null,
): Promise<Map<string, OrderSituation>> {
  const out = new Map<string, OrderSituation>();
  const ids = [...new Set(orderIds)];
  if (!ids.length) return out;
  const released = await ordersRelease(ids);
  const orders = [...released.values()].map((r) => r.input.order);
  if (!orders.length) return out;
  const [ctx, special, settings] = await Promise.all([
    loadContext(step, orders),
    specialActivities(step, orders, released),
    getSettings(),
  ]);
  const dueDays = milestoneDueDaysOf(settings);
  const lanes = stepProductLanes(step) ?? [];
  const contracts = await parentContracts(step, orders, released, viewer);
  for (const [id, info] of released) {
    const { order } = info.input;
    const views = withStoredDue(info.views, info.rows);
    const activities = special?.get(id) ?? [
      ...subtasksAt(step, order, views).map((s) => ({
        ...activityOf(s, info, views, ctx),
        ...(lanes.length ? { stage: laneStage(lanes, s.key) } : {}),
      })),
      ...cargoDocs(info, views, ctx),
    ];
    const situation = situationOf(activities, viewer);
    // O Master control espera o contrato de uma entrega dele.
    const child = contracts.get(id);
    const now =
      order.status === "CLOSED" && !special
        ? closedSituation(situation)
        : child && situation.party === null && !isComplete(situation)
          ? { ...situation, party: child.party, dueAt: child.dueAt }
          : situation;
    out.set(id, {
      ...now,
      // Toda atividade tem prazo (dono, 24/12/2026).
      dueAt:
        now.dueAt ?? (now.party ? runningDueAt(info, views, dueDays) : null),
      views,
    });
  }
  return out;
}

/**
 * O prazo da atividade cujo marco ainda não começou: o do marco em andamento
 * do pedido, que é o que a segura; sem prazo gravado, os dias do marco atual
 * nas Configurações, contados de quando ele começou.
 */
function runningDueAt(
  info: OrderReleaseInfo,
  views: readonly MilestoneView[],
  dueDays: ReturnType<typeof milestoneDueDaysOf>,
): string | null {
  const { order } = info.input;
  const running = earliestDue(
    views.filter((v) => v.state === "active").map((v) => v.dueAt),
  );
  if (running) return running;
  const key = currentMilestone(views, order.status);
  return plusDays(
    info.rows.find((r) => r.key === key)?.startedAt ?? order.createdAt,
    (key && dueDays[key]) || 0,
  );
}

const isComplete = (s: StepSituation) => s.completion?.percent === 100;

/** Pedido encerrado: nada pendente. */
function closedSituation(s: StepSituation): StepSituation {
  const total = s.completion?.total ?? 1;
  return { completion: completion(total, total), party: null, dueAt: null };
}

/** Ordem do item no passo com itens por produto; o que é do pedido, no fim. */
const laneStage = (lanes: readonly string[], key: string) => {
  const at = lanes.indexOf(baseKeyOf(key));
  return at < 0 ? lanes.length : at;
};

/** As subtarefas da linha: as do passo ou, em Pedidos, as do marco atual. */
function subtasksAt(
  step: string,
  order: Pick<Order, "status">,
  views: readonly MilestoneView[],
): Subtask[] {
  if (step === WHOLE_ORDER_STEP) {
    const key = currentMilestone(views, order.status);
    return views.find((v) => v.key === key)?.subtasks ?? [];
  }
  const all = views.flatMap((v) => v.subtasks);
  // O sinal é gravado no Financeiro (`isSignalItem`).
  if (step === "order/down-payment")
    return all.filter((s) => isSignalItem(s.key));
  return all.filter((s) => s.step === step);
}

type Context = Awaited<ReturnType<typeof loadContext>>;

/**
 * O que a vez e o prazo leem além do que os marcos já leram. Na Amostra e na
 * Inspeção, o que falta do pedido além dos produtos (dados, caixas e a
 * validação deles); nos Documentos de carga, os documentos do embarque.
 */
async function loadContext(step: string, orders: readonly Order[]) {
  const packs =
    step === "production/sample" ||
    step === "production/inspection" ||
    step === WHOLE_ORDER_STEP;
  const [suppliers, sla, held, shipping, docs, inspection] = await Promise.all([
    listByIds(
      getStore(),
      "parties",
      orders.map((o) => o.supplierId),
    ),
    import("./purchase-order").then((m) => m.purchaseLaneSla()),
    import("./freight-booking")
      .then((m) => m.bookingHeldIds(orders))
      .catch(() => new Set<string>()),
    packs
      ? import("./shipping-progress").then((m) => m.shippingProgressOf(orders))
      : null,
    step === "production/cargo-docs" ? shippingDocsDone(orders) : null,
    packs && step !== "production/sample"
      ? import("./inspection-sheet").then((m) => m.inspectionPartsOf(orders))
      : null,
  ]);
  const trading = new Set(
    suppliers.filter((p) => p.type === "trading").map((p) => p.id),
  );
  return { trading, sla, held, shipping, docs, inspection };
}

/**
 * A Inspeção anda produto a produto (dono, 28/12/2026: "a completude não está
 * alterando"): o envio e a validação contam pelas fotos e dados de cada
 * produto, mais os dados do pedido para o booking.
 */
function inspectionParts(
  key: string,
  orderId: string,
  ctx: Context,
): Pick<StepActivity, "parts"> {
  const parts = ctx.inspection?.get(orderId);
  const sent = key === INSPECTION_SHEET_SENT_KEY;
  if (!parts || (!sent && key !== INSPECTION_SHEET_APPROVED_KEY)) return {};
  const shipping = ctx.shipping?.get(orderId)?.facts;
  const status = shipping?.closed ? "approved" : shipping?.status;
  const extra = shipping ? 1 : 0;
  const ok =
    status === "approved" || (sent && status === "submitted") ? extra : 0;
  return {
    parts: {
      total: parts.total + extra,
      done: (sent ? parts.sent : parts.approved) + ok,
    },
  };
}

/** Uma subtarefa do marco como atividade: com quem está e o prazo. */
function activityOf(
  subtask: Subtask,
  info: OrderReleaseInfo,
  views: readonly MilestoneView[],
  ctx: Context,
): StepActivity {
  const { order, requirements, importSteps, track } = info.input;
  const trading = ctx.trading.has(order.supplierId);
  const base = {
    key: subtask.key,
    done: subtask.done,
    ...(subtask.optional ? { optional: true } : {}),
    ...inspectionParts(subtask.key, order.id, ctx),
  };
  if (subtask.done) return { ...base, party: null, dueAt: null };
  const dueOf = (key: MilestoneKey | null) =>
    views.find((v) => v.key === key && v.state === "active")?.dueAt ?? null;
  const own = milestoneOfStep(subtask.step);
  const supplier: TurnParty = trading ? "trading" : "supplier";
  // A retirada das amostras e a aprovação da Inspeção esperam os dados do
  // pedido, as caixas ou a validação deles.
  const pack =
    subtask.key === "samples_picked" ||
    subtask.key === INSPECTION_SHEET_APPROVED_KEY
      ? ctx.shipping?.get(order.id)?.pending[0]
      : undefined;
  const packParty = pack
    ? pack.party === "supplier"
      ? supplier
      : pack.party
    : null;
  const requirement = requirements.find((r) => r.key === subtask.key);
  if (requirement) {
    const purchase = isPurchaseFlow(order);
    const before = purchase
      ? blockedBy(requirement.key, requirements)[0]
      : undefined;
    const now = requirements.find((r) => r.key === before) ?? requirement;
    const milestone = milestoneOfItem(now) ?? own;
    const startedAt =
      info.rows.find((r) => r.key === milestone)?.startedAt ?? null;
    return {
      ...base,
      waiting: now !== requirement,
      party:
        (now === requirement ? packParty : null) ??
        partyOfRole(laneTurnRole(now), { trading }),
      dueAt:
        (purchase
          ? laneDueAt(
              now.key,
              order.createdAt,
              requirements,
              ctx.sla,
              startedAt,
            )
          : null) ?? dueOf(milestone),
    };
  }
  if (flowStepOfImportKey(subtask.key)) {
    const turn = importStepTurn(order, subtask.key as never, importSteps, {
      trading,
      held: ctx.held.has(order.id),
    });
    const at = flowStepOfImportKey(turn.key);
    return {
      ...base,
      waiting: turn.waiting,
      party: (turn.waiting ? null : packParty) ?? turn.party,
      dueAt: dueOf(at ? milestoneOfStep(stepIdOf(at)) : own),
    };
  }
  switch (subtask.key) {
    // Os dados da produção, a ciência do início e a produção: do fornecedor.
    case "production_plan":
    case "production_ack":
      return { ...base, party: supplier, dueAt: dueOf(own) };
    case "production":
      return { ...base, party: supplier, dueAt: track?.etd ?? dueOf(own) };
    case "receiving":
      return { ...base, party: "wellmix", dueAt: dueOf(own) };
    // O contrato do Master control é o de uma entrega (`parentContracts`).
    default:
      return { ...base, party: null, dueAt: dueOf(own) };
  }
}

/**
 * Documentos do embarque do pedido de compra (docs/SHIPPING_DOCS.md), depois
 * do container vazio na fábrica: o check list, o Packing List e a Invoice do
 * fornecedor e o BL da marítima (a Wellmix no lugar da que falta), um depois
 * do outro.
 */
function cargoDocs(
  info: OrderReleaseInfo,
  views: readonly MilestoneView[],
  ctx: Context,
): StepActivity[] {
  const { order, importSteps } = info.input;
  const done = ctx.docs?.get(order.id);
  if (!done) return [];
  const trading = ctx.trading.has(order.supplierId);
  const dueAt =
    views.find((v) => v.key === "loading" && v.state === "active")?.dueAt ??
    null;
  const partyOf = (kind: ShippingDocKind): TurnParty =>
    kind === "bl"
      ? order.shippingLineId
        ? "shipping_line"
        : "wellmix"
      : trading
        ? "trading"
        : "supplier";
  const empty = importStepDone(
    importSteps.find((s) => s.key === "container_empty"),
  );
  const next = SHIPPING_DOC_ORDER.find((k) => !done[k]);
  return SHIPPING_DOC_ORDER.map((kind) => ({
    key: `shipping_${kind}`,
    done: done[kind],
    waiting: !empty || kind !== next,
    party: empty
      ? partyOf(next ?? kind)
      : importStepTurn(order, "container_empty", importSteps, { trading })
          .party,
    dueAt,
  }));
}

/**
 * O contrato do Master control está com quem está o da entrega mais adiantada
 * dele (dono, 17/12/2026: o pai segue com uma entrega assinada).
 */
async function parentContracts(
  step: string,
  orders: readonly Order[],
  released: ReadonlyMap<string, OrderReleaseInfo>,
  viewer: TurnParty | null,
): Promise<Map<string, StepSituation>> {
  const out = new Map<string, StepSituation>();
  if (step !== WHOLE_ORDER_STEP && step !== "order/contract") return out;
  const parents = orders.filter((o) =>
    released
      .get(o.id)!
      .views.some((v) =>
        v.subtasks.some((s) => s.key === "rounds_contract" && !s.done),
      ),
  );
  if (!parents.length) return out;
  const children = (
    await getStore().list("orders", {
      filter: { parentOrderId: parents.map((o) => o.id) },
    })
  ).filter((o) => o.status !== "CANCELLED" && !o.sampleOrder);
  const found = await stepSituations(
    "order/contract",
    children.map((o) => o.id),
    viewer,
  );
  for (const child of children) {
    const s = found.get(child.id);
    if (!s || !child.parentOrderId) continue;
    const best = out.get(child.parentOrderId);
    if (!best || (s.completion?.percent ?? 0) > (best.completion?.percent ?? 0))
      out.set(child.parentOrderId, s);
  }
  return out;
}

/** Passos em que a linha conta as partes de uma subtarefa, e não ela. */
async function specialActivities(
  step: string,
  orders: readonly Order[],
  released: ReadonlyMap<string, OrderReleaseInfo>,
): Promise<Map<string, StepActivity[]> | null> {
  const dueAtOf = (order: Order, key: MilestoneKey) => {
    const info = released.get(order.id)!;
    return (
      withStoredDue(info.views, info.rows).find(
        (v) => v.key === key && v.state === "active",
      )?.dueAt ?? null
    );
  };
  const out = new Map<string, StepActivity[]>();
  // Descarga (lacre, fotos, checklist e contagem) e retorno do container.
  if (step === "delivery/storage" || step === "delivery/return") {
    const { missingForClose } = await import("./receiving");
    const items = await getStore().list("order_items", {
      filter: { orderId: orders.map((o) => o.id) },
    });
    for (const order of orders) {
      const { receiving, importSteps } = released.get(order.id)!.input;
      const missing = new Set<string>(
        receiving?.closedAt
          ? []
          : missingForClose(
              receiving,
              items.filter((i) => i.orderId === order.id),
            ),
      );
      const parts =
        step === "delivery/storage"
          ? ["seal", "photos", "checklist", "counts"]
          : ["ric", "containerReturn"];
      const dueAt = dueAtOf(order, "delivery");
      const list: StepActivity[] = parts.map((key) => ({
        key,
        done: !missing.has(key),
        party: "wellmix",
        dueAt,
      }));
      if (step === "delivery/return")
        list.push({
          key: "close",
          done: !!receiving?.closedAt,
          party: "wellmix",
          dueAt,
        });
      // Divergência no recebimento: os passos que nasceram na contagem.
      else
        for (const s of released
          .get(order.id)!
          .views.flatMap((v) => v.subtasks)
          .filter((x) => x.key.startsWith("divergence_")))
          list.push({
            key: s.key,
            done: s.done,
            party: importStepTurn(order, s.key as never, importSteps).party,
            dueAt,
          });
      out.set(order.id, list);
    }
    return out;
  }
  // Vendas: as amostras, os produtos e as ordens de venda que esperam.
  if (step.startsWith("sales/")) {
    const { salesPendingByOrder } = await import("./flow-closed");
    const pending = await salesPendingByOrder();
    const key = step.split("/")[1] as SalesFlowStep;
    const days = await activityDays();
    const activity = SALES_ACTIVITY[key];
    for (const order of orders) {
      const mine = pending.get(order.id)?.[key];
      const open = mine ? (mine.count ?? mine.products.length) : 0;
      const total = mine?.total ?? open;
      out.set(
        order.id,
        Array.from({ length: total }, (_, i) => ({
          key: `${key}-${i}`,
          done: i >= open,
          party: "wellmix" as const,
          dueAt: activityDueAt(activity, mine?.since, days),
        })),
      );
    }
    return out;
  }
  return null;
}
