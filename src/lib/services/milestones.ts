import "server-only";
import type {
  ImportStep,
  Order,
  OrderMilestone,
  ProductionTrack,
  Receiving,
  Requirement,
  Stage,
} from "@/lib/db/schema";
import { isOffFlowItem, stepOfItem } from "@/lib/milestones";
import { getStore } from "@/lib/db";
import { flowStepOfImportKey, flowStepsOf, stepId } from "@/lib/flow";
import {
  MILESTONE_KEYS,
  contractFirst,
  type DepsMode,
  depsOf,
  milestoneOfStep,
  orderMilestones,
  type MilestoneKey,
  type MilestoneView,
  type Subtask,
} from "@/lib/milestones";
import {
  baseKeyOf,
  isRetiredArtReview,
  isRetiredPreProductionApproval,
  LANE_KEYS,
  SAMPLE_ORDER_KEY,
} from "@/lib/purchase-lanes";
import { carriesSamples, parseSampleOrder } from "@/lib/sample-order";
import { isInspection, orderHasStep } from "@/lib/milestone-release";
import { isRoundsParent } from "@/lib/purchase-rounds";
import {
  autoPreProduction,
  preProductionDone,
  passesProduction,
} from "@/lib/pre-production";
import { isPurchaseFlow } from "@/lib/workflow/templates";
import {
  IMPORT_STEPS,
  groupOf,
  importStepDone,
  lpcoApplies,
  sealArtApplies,
  stepApplies,
} from "./import-flow";

/*
 * Subtarefas de um pedido para os marcos (dono, 14/11/2026; fase 2,
 * docs/MILESTONES.md): os itens do pedido (pelo passo do menu de cada um),
 * os passos do embarque, da origem, da certificação e das amostras que valem
 * para ele, a produção (dados e ETD; começo da inspeção) e o recebimento no
 * CD. A situação dos marcos sai da regra pura (`orderMilestones`).
 */

export interface MilestoneInput {
  order: Order;
  /**
   * Só a conferência da migração (fase 5b, `source: "stages"`) lê as etapas
   * antigas dos itens que ainda têm uma; o resto do sistema não (fase 5g).
   */
  legacyStages?: readonly Pick<
    Stage,
    "id" | "key" | "status" | "blockReason"
  >[];
  /** Todos os itens do pedido, de qualquer situação. */
  requirements: Requirement[];
  importSteps: ImportStep[];
  track: ProductionTrack | null;
  receiving: Receiving | null;
  /** O pedido tem produto de NCM que exige LPCO. */
  lpco: boolean;
  /**
   * Passo do item no lugar do calculado pela etapa (fase 5b, conferência da
   * migração): devolve o passo gravado no item (`requirements.step`) ou nulo
   * (o item não entra). Sem ele, o passo sai da etapa e da chave.
   */
  requirementStep?: (r: Requirement) => string | null;
  /**
   * De onde sai o passo do item (fase 5c): "stored" (o padrão) lê o passo
   * gravado no item (`requirements.step`; sem ele, pela chave); "stages" usa
   * a etapa antiga do item quando ele tem uma (a conta antiga, para a
   * conferência da migração; o item sem etapa vai pelo passo gravado).
   */
  source?: "stored" | "stages";
  /**
   * Pedido pai da programação (Master control; dono, 17/12/2026): uma
   * entrega já tem o contrato assinado pelas duas partes. O contrato é de
   * cada filho; no pai ele vira uma subtarefa só, e a Embalagem do pai
   * começa com ela. Sem o valor (leituras que não olham os filhos), o pai
   * fica sem o contrato, como antes.
   */
  roundsContractSigned?: boolean;
}

/** Passos de um item: o gravado (fase 5c) ou, na conta antiga, pela etapa. */
function stepsOfRequirement(
  r: Pick<Requirement, "key" | "step">,
  stage: Pick<Stage, "key"> | undefined,
): string[] {
  if (!stage) {
    const step = stepOfItem(r);
    return step ? [step] : [];
  }
  return flowStepsOf({
    kind: "requirement",
    stageKey: stage.key,
    items: [{ key: r.key }],
  }).map(stepId);
}

/** Passo começado (enviado, validado ou recusado; a linha pendente não conta). */
const startedStep = (step: ImportStep | undefined) =>
  !!step && step.status !== "pending";

/** As subtarefas do pedido, cada uma no passo do menu dela (função pura). */
export function orderSubtasks(input: MilestoneInput): Subtask[] {
  const { order } = input;
  // Etapas antigas (só a migração e a conferência as passam): o item de
  // etapa cancelada não conta, nas duas contas, como antes.
  const legacy = input.legacyStages?.length
    ? new Map(input.legacyStages.map((s) => [s.id, s]))
    : null;
  const byStage = input.source === "stages";
  const out: Subtask[] = [];
  // Itens do pedido (fase 5g: pelo passo gravado; o pedido cancelado não
  // conta, `orderMilestones`).
  for (const r of input.requirements) {
    const stage = legacy && r.stageId ? legacy.get(r.stageId) : undefined;
    if (stage?.status === "cancelled") continue;
    // A validação da arte pendente saiu (dono, 17/12/2026).
    if (isRetiredArtReview(r)) continue;
    // A aprovação da Pré-produção pelo Planner saiu (dono, 18/12/2026).
    if (isRetiredPreProductionApproval(r)) continue;
    // Fase 5d: o item opcional (e o do pagamento antigo, fora do fluxo) não
    // segura os marcos seguintes.
    const optional =
      r.required === false || isOffFlowItem(r) ? true : undefined;
    const steps = input.requirementStep
      ? [input.requirementStep(r)].filter((x): x is string => !!x)
      : stepsOfRequirement(r, byStage ? stage : undefined);
    for (const step of steps)
      out.push({
        step,
        key: r.key,
        done: r.status === "done",
        ...(optional ? { optional } : {}),
      });
  }
  // Pai da programação: o contrato e o sinal são de cada filho; no pai, o
  // contrato é o de uma entrega assinado (`roundsContractSigned`).
  const first = contractFirst(order);
  if (first && isRoundsParent(order)) {
    for (let i = out.length - 1; i >= 0; i--) {
      const key = milestoneOfStep(out[i].step);
      if (key === "contract" || key === "down-payment") out.splice(i, 1);
    }
    if (input.roundsContractSigned !== undefined)
      out.push({
        step: "order/contract",
        key: "rounds_contract",
        done: input.roundsContractSigned,
      });
  }
  // Passos do embarque, da origem, da certificação e das amostras.
  const saved = new Map(input.importSteps.map((s) => [s.key, s]));
  const certification =
    input.importSteps.some((s) => s.key.startsWith("cert_")) ||
    input.requirements.some((r) => baseKeyOf(r.key) === LANE_KEYS.certificate);
  const sampleDoc = parseSampleOrder(
    input.requirements.find((r) => r.key === SAMPLE_ORDER_KEY)?.value,
  );
  const samples =
    isPurchaseFlow(order) &&
    carriesSamples(order) &&
    sampleDoc?.status === "ordered" &&
    !!sampleDoc.lines?.length;
  // Fase 5d: a certificação do cartão do pedido (memorial, selo e arte com
  // o selo) no pedido de compra cuja linha exige (P6, item do certificado);
  // laboratório e registro, e nos outros pedidos qualquer passo, só depois
  // de começados (como o cartão Certificação mostra).
  const fullCertification =
    isPurchaseFlow(order) &&
    input.requirements.some((r) => baseKeyOf(r.key) === LANE_KEYS.certificate);
  // Reposição e encomenda sem certificado novo: sem a arte com o selo.
  const sealArt = sealArtApplies(
    order,
    input.requirements.map((r) => r.key),
  );
  for (const tpl of IMPORT_STEPS) {
    const group = groupOf(tpl);
    if (group === "certification" && !certification) continue;
    if (
      group === "certification" &&
      !startedStep(saved.get(tpl.key)) &&
      !(fullCertification && (tpl.seal || tpl.key === "cert_memorial"))
    )
      continue;
    if (group === "samples" && !samples) continue;
    // Divergência no recebimento: só com as linhas dos passos (contagem com divergência).
    if (!stepApplies(order, tpl.key, input.lpco, input.importSteps, sealArt))
      continue;
    if (tpl.key === "bl" && isPurchaseFlow(order)) continue;
    const step = flowStepOfImportKey(tpl.key);
    if (!step) continue;
    out.push({
      step: stepId(step),
      key: tpl.key,
      done: importStepDone(saved.get(tpl.key)),
    });
  }
  // Master control (dono, 23/12/2026): para nos marcos dele. A produção, a
  // inspeção, o booking e o resto são de cada entrega e de cada amostra; sem
  // isto, o pai ia sozinho para a Inspeção com a quantidade total.
  if (isRoundsParent(order))
    return out.filter((s) => orderHasStep(order, s.step));
  // Pedido inspecionado em partes (dono, 23/12/2026): até as Amostras é
  // do pedido; da Produção em diante, de cada inspeção.
  const own = isInspection(order)
    ? out.filter((s) => orderHasStep(order, s.step))
    : out;
  if (own !== out) out.splice(0, out.length, ...own);
  // Fase 5e: a produção e o recebimento pelos marcos, não mais pela etapa
  // da Inspeção nem pela situação do pedido. Uma primeira conta só com os
  // itens e os passos diz onde o pedido está.
  const firstViews = orderMilestones(out, order.status, first);
  const finished = finishedMilestones(firstViews, first);
  // Produção: dados e ETD depois do sinal; a inspeção começa (como a etapa
  // começava) quando os marcos do bloco Pedido estão prontos; a produção
  // anda junto com o Booking depois da Inspeção (dono, 23/12/2026).
  const paid = input.requirements.some(
    (r) => r.key === "down_payment" && r.status === "done",
  );
  const inspection = firstViews.find((v) => v.key === "inspection");
  const inspecting =
    !!inspection &&
    inspection.state !== "na" &&
    ORDER_BLOCK_MILESTONES.every((k) => finished.has(k));
  if (paid || input.track || inspecting)
    out.push({
      step: "production/pre-production",
      key: "production_plan",
      done: !!input.track?.etd || inspecting || !!order.sampleReleasedAt,
    });
  // Pedido de compra (dono, 18/12/2026): a Pré-produção conclui com a
  // ciência do Supplier de que a produção começou (o início e o ETD são
  // automáticos); com inspeção parcial, o que faltou volta para ela até o
  // Supplier abrir a nova inspeção (dono, 23/12/2026).
  if (autoPreProduction(order) && (paid || input.track))
    out.push({
      step: "production/pre-production",
      key: "production_ack",
      done: preProductionDone(input.track, order),
    });
  // A inspeção já nasce inspecionada: a Produção dela começa na hora.
  const inspected = isInspection(order);
  if (inspected || (inspection && inspection.state !== "na"))
    out.push({
      step: "production/production",
      key: "production",
      // Fecha com a mercadoria no container; sem esse passo no pedido, com o
      // Carregamento.
      // A amostra não passa pela Produção: a emergencial, desde o sinal; a
      // normal, desde a primeira inspeção (dono, 24/12/2026).
      done:
        !!order.sampleUrgent ||
        !!order.sampleReleasedAt ||
        ((inspected || (inspecting && cleared(inspection!))) &&
          (!passesProduction(order) ||
            startedStep(saved.get("container_loaded")) ||
            finished.has("loading"))),
      // O prazo da Produção é o ETD.
      dueAt: input.track?.etd ?? null,
    });
  // Recebimento no CD (descarga, contagem, RIC e fechamento): com a nota
  // fiscal e o transporte prontos (antes, a situação "Entregue").
  if (
    input.receiving ||
    order.status === "CLOSED" ||
    finished.has("invoice-transport")
  )
    out.push({
      step: "delivery/storage",
      key: "receiving",
      done: !!input.receiving?.closedAt || order.status === "CLOSED",
    });
  if (isInspection(order) || order.splitDoneAt)
    return out.filter((s) => orderHasStep(order, s.step));
  return out;
}

/** Marcos do bloco Pedido (antes da produção): os que a etapa da Inspeção esperava. */
const ORDER_BLOCK_MILESTONES: readonly MilestoneKey[] = [
  "new-order",
  "certification",
  "art-material",
  "art",
  "contract",
  "down-payment",
];

/** Todas as obrigatórias feitas (o opcional não segura; fase 5d). */
const cleared = (v: Pick<MilestoneView, "state" | "subtasks">) =>
  v.state === "done" ||
  v.state === "na" ||
  v.subtasks.every((x) => x.done || x.optional);

/**
 * Marcos prontos para os seguintes: as obrigatórias dele e as dos marcos de
 * que depende feitas (o que não se aplica é transparente).
 */
export function finishedMilestones(
  views: readonly Pick<MilestoneView, "key" | "state" | "subtasks">[],
  /** Pedido de compra: as dependências do contrato antes da Embalagem. */
  first: DepsMode = false,
): Set<MilestoneKey> {
  const byKey = new Map(views.map((v) => [v.key, v]));
  const memo = new Map<MilestoneKey, boolean>();
  const ok = (key: MilestoneKey): boolean => {
    const known = memo.get(key);
    if (known !== undefined) return known;
    const v = byKey.get(key);
    const result = (!v || cleared(v)) && depsOf(key, first).every(ok);
    memo.set(key, result);
    return result;
  };
  return new Set(MILESTONE_KEYS.filter(ok));
}

/**
 * Prazo dos marcos pelo gravado em `order_milestones` (fase 5c): o marco em
 * andamento com linha e prazo usa o `dueAt` dela; sem linha (ou sem prazo),
 * fica o da subtarefa aberta mais antiga (o prazo da etapa).
 */
export function withStoredDue<
  T extends Pick<MilestoneView, "key" | "state" | "dueAt">,
>(
  views: T[],
  rows: readonly Pick<OrderMilestone, "key" | "dueAt">[] | null | undefined,
): T[] {
  if (!rows?.length) return views;
  const due = new Map(rows.map((r) => [r.key, r.dueAt ?? null]));
  return views.map((v) => {
    if (v.state !== "active") return v;
    // A Produção vence no ETD, que pode mudar.
    if (v.key === "production" && v.dueAt) return v;
    const stored = due.get(v.key);
    return stored ? { ...v, dueAt: stored } : v;
  });
}

/** Os marcos do pedido pelas subtarefas e pelo prazo gravado (fase 5c). */
export function milestoneViews(
  input: MilestoneInput & {
    milestones?: readonly Pick<OrderMilestone, "key" | "dueAt">[] | null;
  },
): MilestoneView[] {
  return withStoredDue(
    orderMilestones(
      orderSubtasks(input),
      input.order.status,
      contractFirst(input.order),
    ),
    input.milestones,
  );
}

/** Os marcos de um pedido, lendo o que ele tem (leituras pelo pedido). */
export async function milestonesOf(input: Order): Promise<MilestoneView[]> {
  const store = getStore();
  // A situação de agora (o pedido pode ter mudado depois de lido).
  const order = (await store.get("orders", input.id)) ?? input;
  const filter = { orderId: order.id };
  const [requirements, importSteps, tracks, receivings, lpco, rows] =
    await Promise.all([
      store.list("requirements", { filter }),
      store.list("import_steps", { filter }).catch(() => []),
      store.list("production_tracks", { filter }).catch(() => []),
      store.list("receivings", { filter }).catch(() => []),
      lpcoApplies(order).catch(() => false),
      store.list("order_milestones", { filter }).catch(() => []),
    ]);
  const { roundsContractOf } = await import("./order-milestones");
  const rounds = await roundsContractOf([order]);
  return milestoneViews({
    order,
    requirements,
    importSteps,
    track: tracks[0] ?? null,
    receiving: receivings[0] ?? null,
    lpco,
    milestones: rows,
    ...(rounds.has(order.id)
      ? { roundsContractSigned: rounds.get(order.id) }
      : {}),
  });
}
