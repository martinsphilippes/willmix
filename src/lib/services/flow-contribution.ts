import "server-only";
import { isOrderOpen } from "@/lib/order-status";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  FOLLOWUP_DAYS,
  type ImportStep,
  type Order,
  type OrderItem,
  type ProductionTrack,
  type Receiving,
  type Requirement,
} from "@/lib/db/schema";
import { flowStepOfImportKey, flowStepsOf, stepId } from "@/lib/flow";
import {
  PROGRESS_BLOCKS,
  orderProgress,
  type MilestoneProgressRow,
  type MilestoneProgressView,
  type ProgressBlock,
} from "@/lib/flow-progress";
import { isPurchaseFlow } from "@/lib/workflow/templates";
import { isRoundsParent } from "@/lib/purchase-rounds";
import { orderHasStep } from "@/lib/milestone-release";
import { isRetiredPreProductionApproval } from "@/lib/purchase-lanes";
import {
  autoPreProduction,
  preProductionDone,
  restInPreProduction,
} from "@/lib/pre-production";
import { carriesSamples, parseSampleOrder } from "@/lib/sample-order";
import { salesPendingKey } from "@/lib/sales-pending";
import { openCertKeys, openImportStepKeys } from "./import-flow";
import {
  downPaymentStateOf,
  milestoneHomeStep,
  milestoneOfStoredItem,
  milestoneOfStep,
  milestoneReached,
  stepOfItem,
  type MilestoneKey,
  type MilestoneProgressLike,
} from "@/lib/milestones";
import { missingForClose, receivingApplies } from "./receiving";
import { DAY_MONTH, formatDate } from "@/lib/dates";

/*
 * Em que passo do menu cada pedido está agora e a contribuição dele para o
 * Overview (dono, 14/11/2026; docs/FLOW_MENU.md e docs/RESUMOS.md). Uma regra
 * só, pura, usada pelo "Todos no passo" lido das tabelas (flow.ts) e pelo
 * resumo do pedido (`order_summaries.kpi.f`), que soma os indicadores
 * prontos do Overview (`kpi_snapshots`, chave "flow", flow-kpis.ts).
 */

/** Item aberto de um pedido num passo (aba "Todos" da tela do passo). */
export type FlowEntityItem =
  | { kind: "requirement"; requirement: Requirement }
  | { kind: "import"; key: string }
  | {
      kind: "case";
      title: {
        title: DictionaryKey;
        detail: DictionaryKey;
        values: Record<string, string | number>;
      };
      /**
       * Produtos com algo aberto no passo (Vendas; dono, 08/12/2026: a linha
       * diz quantos produtos esperam, ex.: "3 produtos").
       */
      products?: string[];
    };

/** O passo em que o pedido espera a Solicitação de Container ser enviada. */
export const BOOKING_SELECTION_STEP = "production/booking-selection";

/** Passos de Vendas que contam o pedido pelos produtos em aberto. */
export const SALES_FLOW_STEPS = ["samples", "offers", "sale"] as const;
export type SalesFlowStep = (typeof SALES_FLOW_STEPS)[number];

/** Produtos de um pedido com algo aberto num passo de Vendas, e desde quando. */
export interface SalesPending {
  products: string[];
  since: string | null;
  /**
   * Quantos esperam, na unidade do passo (dono, 08/12/2026): amostras e
   * produtos sem oferta contam os produtos; a Venda, as ordens de venda a
   * agendar. Sem valor, os produtos.
   */
  count?: number;
  /** Quantos o pedido tem ao todo no passo (a completude da linha). */
  total?: number;
}

/** O que a regra lê de um pedido. */
export interface OrderFlowInput {
  order: Order;
  /** Itens do pedido não concluídos (pendentes ou recusados). */
  openRequirements: Requirement[];
  importSteps: ImportStep[];
  track: ProductionTrack | null;
  receiving: Receiving | null;
  /** Itens do pedido (contagem do recebimento). */
  items: OrderItem[];
  /** Sinal ao fornecedor concluído (item `down_payment`), se houver. */
  downPayment: Requirement | null;
  /** Item do pedido de amostras (`sample_order`), se houver. */
  sampleOrder: Requirement | null;
  /** LPCO: o pedido tem produto de NCM que exige (lpcoOrderIds). */
  lpco?: boolean;
  /**
   * Marcos gravados do pedido (`order_milestones`, fase 5e): onde ele está
   * (contrato, amostras, entrega), no lugar da situação antiga.
   */
  milestones?: readonly (MilestoneProgressLike & MilestoneProgressRow)[] | null;
  /**
   * Situação dos 16 marcos (o formato curto do resumo, `facts.m`): a
   * completude por bloco (fase 5g); sem ela, pelas linhas gravadas.
   */
  views?: readonly MilestoneProgressView[] | null;
  /** A arte com o selo vale (`sealArtApplies`); sem valor, vale. */
  sealArt?: boolean;
  /**
   * Vendas (dono, 08/12/2026): os produtos do pedido com algo aberto em
   * Amostras (amostra no show room a oferecer), Ofertas (venda ativada a
   * oferecer) e Venda (ordem de venda com a entrega a agendar).
   */
  sales?: Partial<Record<SalesFlowStep, SalesPending>> | null;
  /**
   * Pedido de compra com o certificado entre os itens
   * (`purchaseOrdersNeedingCert`): a certificação vale. Sem valor, o pedido
   * só entra na Certificação com um passo dela já gravado (como antes).
   */
  certNeeded?: boolean;
  /**
   * O booking espera a solicitação ser enviada (`bookingHeldIds`): o pedido
   * está na Solicitação de Container, e não no Booking (dono, 23/12/2026).
   */
  bookingHeld?: boolean;
  /** Os dias dos acompanhamentos da produção (`followupDays`). */
  followDays?: readonly [number, number, number];
}

/**
 * Itens abertos dos marcos em andamento (fase 5g, no lugar dos itens das
 * etapas em andamento): o passo de cada um e desde quando o marco dele está
 * aberto (`order_milestones.startedAt`).
 */
export function openMilestoneItems(
  open: readonly Requirement[],
  rows: readonly MilestoneProgressRow[] | null | undefined,
): Array<{
  step: string;
  requirement: Requirement;
  since: string | null;
  /** O marco do item (para o passo dele no bloco, `milestoneHomeStep`). */
  milestone: MilestoneKey;
}> {
  const rowOf = new Map((rows ?? []).map((r) => [r.key, r]));
  const out: Array<{
    step: string;
    requirement: Requirement;
    since: string | null;
    milestone: MilestoneKey;
  }> = [];
  for (const r of open) {
    if (r.status === "done") continue;
    // A aprovação da Pré-produção pelo Planner saiu (dono, 18/12/2026).
    if (isRetiredPreProductionApproval(r)) continue;
    const key = milestoneOfStoredItem(r);
    const row = key ? rowOf.get(key) : undefined;
    if (!key || !row || (row.status !== "active" && row.status !== "blocked"))
      continue;
    const step = stepOfItem(r);
    if (step)
      out.push({
        step,
        requirement: r,
        since: row.startedAt ?? null,
        milestone: key,
      });
  }
  return out;
}

export interface FlowEntry {
  step: string;
  item: FlowEntityItem;
  since: string | null;
}

/**
 * Pedido em andamento (nem encerrado, nem cancelado). O do histórico do
 * Sankhya em espera também (dono, 14/11/2026): aparece na situação real, nos
 * passos em que tem atividade, só sem avisos (docs/SANKHYA.md).
 */
export const flowLive = (o: Pick<Order, "status">) => isOrderOpen(o.status);

/**
 * Pedido encerrado que ainda conta nos passos (dono, 08/12/2026; docs/FLOW_MENU.md,
 * "Decisões do dono sobre os passos parados"): o encerrado (nem cancelado,
 * nem do histórico em espera) segue no passo enquanto o recebimento no CD
 * (descarga, RIC, devolução do container) ou algo de Vendas estiver aberto.
 */
export const flowClosedCounts = (o: Pick<Order, "status" | "held">) =>
  o.status === "CLOSED" && !o.held;

/** Peças da descarga (Armazenagem); o resto (RIC, devolução, fechamento) é Retorno. */
const STORAGE_PARTS = ["seal", "photos", "checklist", "counts"] as const;

const DAY_MS = 86_400_000;

/**
 * Próximo acompanhamento da produção (três, nos dias das Configurações,
 * contados do início da produção; o padrão é 5, 15 e 25) ainda não
 * registrado; nulo sem início ou com todos feitos. Só informação (dono,
 * 08/12/2026): não vira pendência nem acende o menu antes do dia
 * (`dueProductionCandidates`).
 */
export function nextFollowupOf(
  track: Pick<ProductionTrack, "productionStartAt" | "followups"> | null,
  days: readonly [number, number, number] = FOLLOWUP_DAYS,
): { day: number; days: number; dueAt: string } | null {
  if (!track?.productionStartAt) return null;
  const start = Date.parse(track.productionStartAt);
  if (!Number.isFinite(start)) return null;
  const done = new Set((track.followups ?? []).map((f) => f.day));
  const i = FOLLOWUP_DAYS.findIndex((d) => !done.has(d));
  return i < 0
    ? null
    : {
        day: FOLLOWUP_DAYS[i],
        days: days[i],
        dueAt: new Date(start + days[i] * DAY_MS).toISOString(),
      };
}

/**
 * Pré-produção (sinal pago e a produção sem ETD) e Produção (da inspeção
 * concluída ao container carregado; dono, 23/12/2026) de um pedido em
 * andamento: a mesma regra para a
 * Wellmix (todos) e para o fornecedor do pedido (dono, 08/12/2026, mapa R1
 * forn:R). Na Produção, a linha diz quando é o próximo acompanhamento.
 */
/**
 * A Pré-produção (dados da produção e ETD) é do pedido que vai para a
 * fábrica (dono, 18/12/2026): nunca do Master control (o sinal e a produção
 * são de cada entrega e de cada amostra) nem da amostra emergencial, que
 * não passa pela Pré-produção (do sinal vai para Amostras e Booking).
 */
export const preProductionApplies = (
  order: Pick<Order, "purchaseRounds" | "sampleUrgent">,
): boolean => !isRoundsParent(order) && !order.sampleUrgent;

export function productionFlowEntries(input: {
  order: Pick<
    Order,
    | "number"
    | "status"
    | "purchaseRounds"
    | "sampleUrgent"
    | "flow"
    | "splitOfOrderId"
    | "sampleReleasedAt"
  >;
  track: ProductionTrack | null;
  downPayment: Pick<Requirement, "submittedAt" | "updatedAt"> | null;
  milestones?: OrderFlowInput["milestones"];
  /** Os dias dos acompanhamentos (`followupDaysOf`); sem isto, o padrão. */
  followDays?: readonly [number, number, number];
}): FlowEntry[] {
  const { order, track } = input;
  const out: FlowEntry[] = [];
  // Pedido de compra (dono, 18/12/2026): o início e o ETD são automáticos e
  // a Pré-produção espera só a ciência do Supplier.
  const auto = autoPreProduction(order);
  // Produção em andamento: o marco aberto, junto com o Booking.
  const producing = input.milestones?.find((m) => m.key === "production");
  if (producing && (producing.state ?? producing.status) === "active") {
    // O acompanhamento é do pedido, não de cada inspeção dele.
    const next = order.splitOfOrderId
      ? null
      : nextFollowupOf(track, input.followDays);
    out.push({
      step: "production/production",
      item: {
        kind: "case",
        title: next
          ? {
              title: "flow.all.production",
              detail: "flow.all.productionNext",
              values: {
                n: order.number,
                date: formatDate(next.dueAt.slice(0, 10), undefined, DAY_MONTH),
                day: next.days,
              },
            }
          : {
              title: "flow.all.production",
              detail: "flow.all.production",
              values: { n: order.number },
            },
      },
      since: track?.productionStartAt ?? null,
    });
  }
  // Pré-produção: sinal pago e a produção sem ETD.
  if (
    input.downPayment &&
    (auto ? !preProductionDone(track, order) : !track?.etd) &&
    preProductionApplies(order)
  )
    out.push({
      step: "production/pre-production",
      item: {
        kind: "case",
        title: {
          title: "flow.preproduction.title",
          detail: !auto
            ? "flow.preproduction.detail"
            : restInPreProduction(track)
              ? "flow.preproduction.rest"
              : "flow.preproduction.ack",
          values: { n: order.number },
        },
      },
      since:
        track?.restAwaitingAt ??
        input.downPayment.submittedAt ??
        input.downPayment.updatedAt ??
        null,
    });
  return out;
}

/** Vendas: o pedido em cada passo com produtos em aberto, e quantos. */
function salesFlowEntries(sales: OrderFlowInput["sales"]): FlowEntry[] {
  const out: FlowEntry[] = [];
  for (const key of SALES_FLOW_STEPS) {
    const pending = sales?.[key];
    if (!pending?.products.length) continue;
    // "1 amostra a oferecer", "2 produtos sem oferta", "3 ordens de venda a
    // agendar" (dono, 08/12/2026: singular e plural, sem "produto(s)").
    const count = pending.count ?? pending.products.length;
    out.push({
      step: `sales/${key}`,
      item: {
        kind: "case",
        title: {
          title: salesPendingKey(key, count),
          detail: salesPendingKey(key, count),
          values: { count },
        },
        products: pending.products,
      },
      since: pending.since,
    });
  }
  return out;
}

/** Recebimento no CD: entregue (ou com a descarga começada) e aberto. */
function receivingFlowEntries(input: OrderFlowInput): FlowEntry[] {
  const { order } = input;
  const row = input.receiving;
  if (
    !receivingApplies(order, input.milestones) ||
    row?.closedAt ||
    !(row || milestoneReached(order, input.milestones, "delivery"))
  )
    return [];
  const missing = missingForClose(row, input.items);
  const storage = missing.some((m) =>
    (STORAGE_PARTS as readonly string[]).includes(m),
  );
  return flowStepsOf({
    kind: storage ? "receiving_storage" : "receiving_return",
  }).map((step) => ({
    step: stepId(step),
    item: {
      kind: "case" as const,
      title: {
        title: "flow.receiving.title" as DictionaryKey,
        detail: (storage
          ? "flow.receiving.storage"
          : "flow.receiving.return") as DictionaryKey,
        values: { n: order.number },
      },
    },
    since: row?.createdAt ?? null,
  }));
}

/**
 * O pedido só aparece no passo quando chega ao marco dele (dono,
 * 18/12/2026): com o contrato e o sinal resolvidos, o Booking, a Presença
 * de carga e o Canal (passos sem passo anterior) abriam para o pedido ainda
 * na Pré-produção. Agora o passo do embarque, da origem e do desembaraço
 * entra na lista com o marco dele começado (Booking com a produção
 * concluída; Presença de carga e Canal com o embarque) ou quando alguém já
 * começou o passo (o trabalho adiantado não some da lista). Passo fora dos
 * marcos: como antes.
 */
export function importStepReached(
  order: { status: string | null | undefined },
  milestones: OrderFlowInput["milestones"],
  step: string,
  key: string,
  steps: readonly { key: string }[],
): boolean {
  const milestone = milestoneOfStep(step);
  if (!milestone) return true;
  return (
    milestoneReached(order, milestones, milestone) ||
    steps.some((s) => s.key === key)
  );
}

/**
 * Tudo o que está aberto no pedido, passo a passo: os itens abertos dos
 * marcos em andamento (ou travados), os passos do embarque, da origem, da
 * certificação e das amostras prontos e não concluídos, a produção em
 * andamento (com ETD, da pré-produção ao booking), o recebimento no CD e a
 * pré-produção. Vazio para pedido fora de andamento.
 */
export function orderFlowEntries(input: OrderFlowInput): FlowEntry[] {
  const { order } = input;
  if (!flowLive(order)) {
    // Encerrado: só o recebimento no CD e Vendas em aberto (dono, 08/12/2026).
    if (!flowClosedCounts(order)) return [];
    // O recebimento, pelos mesmos candidatos das Pendências
    // (`flowReceivingCasesFor`): recebimento aberto ou o marco Entrega
    // gravado (o encerrado antigo, sem marcos, não volta ao passo).
    const tracked =
      !!input.receiving ||
      (input.milestones ?? []).some(
        (m) =>
          m.key === "delivery" &&
          ["active", "blocked", "done"].includes(String(m.status)),
      );
    return [
      ...(tracked ? receivingFlowEntries(input) : []),
      ...salesFlowEntries(input.sales),
    ];
  }
  const out: FlowEntry[] = [];
  // Itens abertos dos marcos em andamento (ou travados).
  for (const e of openMilestoneItems(
    input.openRequirements,
    input.milestones,
  )) {
    const item = { kind: "requirement" as const, requirement: e.requirement };
    out.push({ step: e.step, item, since: e.since });
    // Item num passo fora dos blocos do pedido (dono, 24/11/2026, opção 1:
    // o cadastro do produto do Pedido novo, em Cadastros → Produtos): o
    // pedido aparece também no passo do marco (Pedido > Pedidos, "Todos no
    // passo"), para não sumir do bloco. A pendência continua contada só no
    // passo do item (as Pendências e os contadores vêm das tarefas).
    if (!inProgressBlocks(e.step)) {
      const home = milestoneHomeStep(e.milestone);
      if (home && home !== e.step)
        out.push({ step: home, item, since: e.since });
    }
  }
  // Passos do embarque, da origem, da certificação e das amostras.
  const steps = input.importSteps;
  const certification = steps.some((s) => s.key.startsWith("cert_"));
  const sampleDoc = parseSampleOrder(input.sampleOrder?.value);
  // Amostras: depois da inspeção (o marco Amostras começou; sample-flow.ts).
  const reached = (from: MilestoneKey) =>
    milestoneReached(order, input.milestones, from);
  const samples =
    reached("samples") &&
    isPurchaseFlow(order) &&
    carriesSamples(order) &&
    sampleDoc?.status === "ordered" &&
    !!sampleDoc.lines?.length;
  const after =
    steps
      .map((s) => s.updatedAt ?? s.createdAt ?? null)
      .filter((d): d is string => !!d)
      .sort()
      .pop() ?? null;
  // Certificação pela regra das Pendências (dono, 09/12/2026): o pedido
  // entra desde o primeiro passo, antes de gravar algum.
  const certKeys =
    input.certNeeded === undefined
      ? []
      : openCertKeys(order, steps, input.certNeeded, input.sealArt ?? true);
  const keys = new Set([
    ...openImportStepKeys(order, steps, {
      certification,
      samples,
      lpco: input.lpco ?? false,
      milestones: input.milestones,
      downPayment: input.downPayment
        ? "done"
        : downPaymentStateOf(input.openRequirements),
      sealArt: input.sealArt,
      listed: true,
    }),
    ...certKeys,
  ]);
  for (const key of keys) {
    const step = flowStepOfImportKey(key);
    if (
      !step ||
      !importStepReached(order, input.milestones, stepId(step), key, steps)
    )
      continue;
    // Antes da solicitação enviada, o pedido está na Solicitação de Container; o
    // booking já respondido por fora dela segue no Booking.
    if (
      key === "booking" &&
      input.bookingHeld &&
      !steps.some((s) => s.key === "booking")
    )
      out.push({
        step: BOOKING_SELECTION_STEP,
        item: {
          kind: "case",
          title: {
            title: "flow.bookingSelection.title",
            detail: "flow.bookingSelection.detail",
            values: { n: order.number },
          },
        },
        since: after,
      });
    else
      out.push({
        step: stepId(step),
        item: { kind: "import", key },
        since: after,
      });
  }
  // Produção em andamento (com ETD) e pré-produção (sinal pago, sem ETD).
  out.push(
    ...productionFlowEntries({
      order,
      track: input.track,
      downPayment: input.downPayment,
      milestones: input.milestones,
      followDays: input.followDays,
    }),
  );
  // Recebimento no CD: entregue (ou com a descarga começada) e aberto.
  out.push(...receivingFlowEntries(input));
  // Vendas: amostras, ofertas e ordens de venda em aberto.
  out.push(...salesFlowEntries(input.sales));
  // Master control (dono, 18/12/2026): só nos passos dos marcos dele.
  // O pedido inspecionado em partes e cada inspeção, o mesmo (23/12/2026).
  if (isRoundsParent(order) && !isPurchaseFlow(order)) return out;
  return out.filter((e) => orderHasStep(order, e.step));
}

/**
 * Contribuição do pedido para o Overview, guardada no resumo
 * (`order_summaries.kpi.f`). Só datas e números: o atraso é contado na
 * leitura, contra o "agora".
 */
export interface OrderFlow {
  /** Número do pedido. */
  n: number;
  /** Situação do pedido (`orders.status`, derivada dos marcos). */
  st: string;
  /** Fornecedor. */
  sup: string | null;
  /** Passos em que o pedido está (`bloco/passo`) e desde quando. */
  s: Record<string, string | null>;
  /** Completude de Pedido, Produção e Entrega (PROGRESS_BLOCKS). */
  p: number[];
  /** Completude geral. */
  o: number;
  /** Prazo mais antigo dos marcos abertos de cada bloco (atraso). */
  d: (string | null)[];
  /** Início de cada bloco (o primeiro marco dele que começou). */
  b: (string | null)[];
  /**
   * Histórico do Sankhya em espera até o go-live: entra nos passos reais,
   * como os outros, marcado (sem avisos; docs/SANKHYA.md).
   */
  h?: true;
}

/** Só os passos dos blocos com Overview pelos pedidos. */
const inProgressBlocks = (step: string) =>
  (PROGRESS_BLOCKS as readonly string[]).includes(step.split("/")[0]);

export function buildOrderFlow(input: OrderFlowInput): OrderFlow | null {
  const { order } = input;
  if (!flowLive(order) && !flowClosedCounts(order)) return null;
  const s: Record<string, string | null> = {};
  for (const e of orderFlowEntries(input)) {
    if (!inProgressBlocks(e.step)) continue;
    const prev = s[e.step];
    if (!(e.step in s)) s[e.step] = e.since;
    else if (e.since && (!prev || e.since < prev)) s[e.step] = e.since;
  }
  // Encerrado sem o recebimento aberto: fora do Overview, como antes.
  if (!flowLive(order) && !Object.keys(s).length) return null;
  const progress = orderProgress(input.views, input.milestones);
  const due = (block: ProgressBlock) => {
    const dates = progress.blocks
      .find((b) => b.block === block)!
      .milestones.filter((x) => x.state === "active" || x.state === "blocked")
      .map((x) => x.dueAt)
      .filter((d): d is string => !!d && Number.isFinite(Date.parse(d)))
      .sort((a, b) => Date.parse(a) - Date.parse(b));
    return dates[0] ?? null;
  };
  return {
    n: input.order.number,
    st: input.order.status,
    sup: input.order.supplierId || null,
    s,
    p: PROGRESS_BLOCKS.map(
      (b) => progress.blocks.find((x) => x.block === b)!.percent,
    ),
    o: progress.overall,
    d: PROGRESS_BLOCKS.map(due),
    b: PROGRESS_BLOCKS.map(
      (b) => progress.blocks.find((x) => x.block === b)!.startedAt,
    ),
    ...(order.held ? { h: true as const } : {}),
  };
}
