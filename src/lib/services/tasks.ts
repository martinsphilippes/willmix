import {
  ownsParty,
  ownsRequester,
  partyFilter,
  requesterScope,
} from "@/lib/auth/profile-view";
import "server-only";
import { isHeld } from "@/lib/db/store";

import { translator } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  getStore,
  type Order,
  type OrderMilestone,
  type Requirement,
  type StageKey,
  type User,
} from "@/lib/db";
import { STAGE_KEYS } from "@/lib/db/schema";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import type { TaskItem } from "@/lib/task-owner";
import type { TaskText } from "@/lib/task-text";
import { can, type ActionKey } from "@/lib/auth/function-access";
import {
  ORDER_SIGN_SEND,
  ORDER_SIGNED_SUPPLIER,
  ORDER_SIGNED_WELLMIX,
  ROLE_PARTY_FIELD,
  isPurchaseFlow,
} from "@/lib/workflow/templates";
import { dieCutHref, dieCutItemOf, dieCutProducts } from "@/lib/die-cut-step";
import {
  SUPPLIER_STEPS,
  isRetiredSupplierGroup,
  legacySupplierSteps,
  supplierGroup,
  supplierStepOfImportKey,
  supplierStepOfItem,
  type SupplierStep,
} from "@/lib/supplier-steps";
import { blockedBy } from "@/lib/purchase-lanes";
import {
  currentLabel,
  realName,
  withoutPlaceholder,
} from "@/lib/placeholder-name";
import { isRoutedLaneKey } from "@/lib/purchase-lanes";
import {
  MILESTONE_KEYS,
  legacyGroupOfItem,
  milestoneOfRequirement,
  milestoneOfStatus,
  milestoneOfStoredItem,
  milestoneRank,
  type MilestoneKey,
  type MilestoneState,
} from "@/lib/milestones";
import {
  milestoneOfItem,
  requirementReleased,
  type MilestoneRelease,
} from "@/lib/milestone-release";
import { formatDate } from "@/lib/dates";
import { daysUntil, dueBucket, type TaskDue } from "@/lib/due";
import { activityDueAt } from "@/lib/activity-due";
import { quoteSlaDeadline } from "@/lib/sla";
import { activityDays, withActivityDue } from "./activity-due";

export type TaskKind =
  // O book do GP (o aceite do Supplier e o book a enviar); o nome ficou do
  // convite de book concorrente, que saiu em 21/12/2026 (D6a).
  | "booking_invite"
  // Book de produtos novos de uma TS com a Wellmix (WANTED_PRODUCTS.md).
  | "demand_book"
  // TS com o Supplier dos produtos novos escolhido: a definição final.
  | "demand_final"
  | "new_request"
  | "replenishment_request"
  | "purchase_strategy"
  | "purchase_strategy_approve"
  | "purchase_strategy_order"
  | "purchase_strategy_send"
  | "purchase_quote_answer"
  | "purchase_quote_choose"
  | "purchase_quote_inner"
  | "purchase_quote_empty"
  | "supplier_sheet_review"
  | "requirement"
  | "review"
  | "after_sales"
  | "sourcing_demand"
  | "freight_quote"
  | "supplier_payment"
  | "confirm_receipt"
  | "production_follow"
  | "sku_inspection"
  | "sku_fix"
  | "import_step"
  | "import_validate"
  | "cert_step"
  | "cert_validate"
  | "message_reply"
  | "ncm_classify"
  | "supplier_request"
  /** Consulta encerrada e pronta: criar o pedido (docs/INQUIRY_ORDER.md). */
  | "inquiry_order"
  /**
   * Pedidos inspecionados que já fecham containers cheios: montar a
   * Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md).
   */
  | "freight_booking"
  /** Supplier: dizer se adianta a produção (docs/FREIGHT_BOOKING.md). */
  | "freight_advance"
  /** Diretoria de compras: aprovar a mudança do ETD (docs/PRODUCTION.md). */
  | "etd_change"
  /**
   * Supplier: dar ciência do início da produção e abrir a nova inspeção com
   * o que falta (dono, 23/12/2026; docs/PRODUCTION.md).
   */
  | "preproduction_plan"
  // Agente de carga: responder a Solicitação de Container recebida.
  | "freight_answer"
  | "sampling"
  | "sampling_validate"
  | "art_fix"
  | "art_review"
  /** Foto comercial sem pedido: fazer e aprovar (docs/AGENCY_POOL.md). */
  | "photo_request"
  /** Foto comercial do pedido com a arte pronta (docs/AGENCY_POOL.md). */
  | "order_photo"
  | "photo_request_review"
  | "invoice_due"
  | "real_media"
  /** Lote com divergência no recebimento (mapa E21, E24 a E27). */
  | "divergence_lot"
  /** Conferência da qualidade no CD (mapa E19). */
  | "quality_check"
  /** Amostras a conferir no show room do Brasil (docs/SAMPLE_FLOW.md). */
  | "showroom_receive"
  /** Produto novo a aprovar ou recusar (docs/NEW_PRODUCT.md). */
  | "product_approve"
  /** Produto da cotação aprovada a cadastrar (docs/PRODUCT_REGISTRATION.md). */
  | "product_registration"
  /**
   * O vídeo do item a assistir inteiro antes de cadastrar, por login (dono,
   * 11/12/2026; docs/PRODUCT_REGISTRATION.md, "Vídeo do item").
   */
  | "product_registration_video"
  /**
   * Carteira (docs/TRADE_COMERCIAL.md): cliente acompanhado passou do prazo
   * sem atendimento confirmado (responsável), e atendimento esperando a
   * confirmação do cliente há 3 dias ou mais (quem atendeu).
   */
  | "customer_attendance"
  | "attendance_confirm"
  | "trade_activity"
  /** Venda aguardando o cliente: o login dele confirma (docs/TURNS.md). */
  | "customer_confirm"
  /** Venda aguardando o cliente sem login que possa confirmar (administrador). */
  | "customer_login"
  /**
   * Supplier de book sem login (administrador; dono, 04/12/2026,
   * docs/SUPPLIER_PRIMACY.md): o book não fecha e a consulta não sai.
   */
  | "supplier_login";

/* A faixa do prazo (dia civil em Brasília): regra pura em src/lib/due.ts. */
export { dueBucket, type TaskDue };

export interface Task {
  kind: TaskKind;
  /** Ação que quem resolve precisa ter, além da tela (task-owner.ts). */
  needs?: ActionKey;
  title: string;
  detail: string;
  /** Pedido/solicitação da conversa (ícone de chat) quando o link não é deles (cotação, embalagem, frete). */
  chat?: {
    orderId?: string | null;
    requestId?: string | null;
    /** A pessoa de fora da conversa (abre direto a conversa com ela). */
    peerUserId?: string | null;
  };
  link: string;
  dueAt: string | null;
  overdue: boolean;
  orderNumber?: number;
  /** Requisito de etapa: a etapa (a tela traduz). */
  stageKey?: StageKey;
  /**
   * Requisito de etapa: o marco do pedido (docs/MILESTONES.md, fase 4a),
   * o que a tela mostra no lugar da etapa (`taskMilestone`).
   */
  milestone?: MilestoneKey | null;
  /**
   * Título e detalhe traduzidos na tela (chave e valores), para pendência de
   * quem usa outro idioma (ex.: fornecedor chinês); sem isto valem `title` e
   * `detail`, em português.
   */
  text?: TaskText;
  /** Filtro "tipo": a etapa (requisito) ou o tipo da pendência. */
  group: string;
  /** Filtro "prazo". */
  due: TaskDue;
  /** Dias até o prazo (negativo = atrasada); nulo sem prazo. */
  daysLeft: number | null;
  /** Cliente da pendência (mostrado no painel de SLA). */
  customerId?: string | null;
  /** Analista responsável (da solicitação/do pedido): dono no painel de SLA. */
  ownerUserId?: string | null;
  /** Solicitação de origem. */
  requestId?: string | null;
  /** Pedido do requisito de etapa. */
  orderId?: string | null;
  /** Desde quando a pendência está com quem a vê (ISO); nulo: não se sabe. */
  sinceAt?: string | null;
  /** Quando o produto foi carregado no sistema (a data da solicitação). */
  loadedAt?: string | null;
  /** Etapa do caminho do fornecedor (só nas pendências do fornecedor). */
  supplierStep?: SupplierStep;
  /** Itens da etapa na pendência (filtro por função do operador, src/lib/task-owner.ts). */
  items?: TaskItem[];
  /** Passo do embarque ou da certificação ("assign": designar o despachante). */
  stepKey?: string | null;
}

/*
 * Caminho do fornecedor e da Trading, do Book à Invoice (filtro "Etapa" da
 * tela de pendências dele; o grupo da pendência vira `supplier.<etapa>`): a
 * regra pura fica em src/lib/supplier-steps.ts.
 */
export {
  SUPPLIER_STEPS,
  isRetiredSupplierGroup,
  supplierGroup,
  supplierStepOfGroup,
  type SupplierStep,
} from "@/lib/supplier-steps";

/**
 * Passo do embarque, da origem, das amostras ou dos documentos do embarque
 * na lista do fornecedor: a etapa do caminho dele; a divergência no
 * recebimento (depois da Invoice) fica no grupo dos lotes com divergência.
 */
function supplierPlaceOfImportKey(
  key: string,
): { supplierStep: SupplierStep } | { group: string } | Record<never, never> {
  const step = supplierStepOfImportKey(key);
  if (step) return { supplierStep: step };
  return key.startsWith("divergence_") ? { group: "divergence_lot" } : {};
}

/** Filtros de prazo, na ordem da tela. */
export const TASK_DUE_FILTERS: TaskDue[] = [
  "overdue",
  "today",
  "week",
  "later",
  "none",
];

/**
 * Ordem da lista: pelo prazo, as mais urgentes primeiro (atrasadas, depois
 * hoje, e assim por diante); sem prazo por último. Empate mantém a ordem de
 * origem (estável).
 */
export function sortTasks<T extends Pick<Task, "daysLeft">>(tasks: T[]): T[] {
  return tasks
    .map((task, i) => ({ task, i }))
    .sort((a, b) => {
      const da = a.task.daysLeft;
      const db = b.task.daysLeft;
      if (da === null && db === null) return a.i - b.i;
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db || a.i - b.i;
    })
    .map((x) => x.task);
}

export interface TaskFilter {
  due?: string | null;
  group?: string | null;
}

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  const due = TASK_DUE_FILTERS.includes(filter.due as TaskDue)
    ? (filter.due as TaskDue)
    : null;
  // Etapa do fornecedor que saiu do caminho (Ficha de compra e Aprovar a
  // arte, dono, 17/12/2026): o link guardado mostra a lista inteira.
  const group =
    filter.group && !isRetiredSupplierGroup(filter.group) ? filter.group : null;
  // Link antigo pela etapa (?type=PREPARATION): as pendências daquela etapa.
  const stage = !!group && STAGE_ORDER.includes(group);
  // Etapa antiga do fornecedor (?type=supplier.shipping, "Embarque"): as
  // etapas que a substituíram.
  const legacy = group ? legacySupplierSteps(group) : null;
  return tasks.filter(
    (t) =>
      (!due || t.due === due) &&
      (!group ||
        t.group === group ||
        (!!legacy && !!t.supplierStep && legacy.includes(t.supplierStep)) ||
        (stage && t.stageKey === group && !t.supplierStep)),
  );
}

/** Grupo das pendências de um marco (filtro "tipo" das Pendências). */
export const milestoneGroup = (key: MilestoneKey) => `m:${key}`;

/** O marco de um grupo `m:<marco>`; nulo nos demais. */
export function milestoneOfGroup(group: string): MilestoneKey | null {
  const key = group.startsWith("m:") ? group.slice(2) : "";
  return (MILESTONE_KEYS as readonly string[]).includes(key)
    ? (key as MilestoneKey)
    : null;
}

/**
 * Marco de uma pendência de etapa (docs/MILESTONES.md, fase 4a): pelo passo
 * de cada item (`milestoneOfRequirement`), o primeiro na ordem dos 16; sem
 * item, pela etapa (`milestoneOfStatus`). Sem etapa: nulo.
 */
export function taskMilestone(
  task: Pick<Task, "stageKey" | "items">,
): MilestoneKey | null {
  const stageKey = task.stageKey;
  if (!stageKey) return null;
  const found = (task.items ?? [])
    .map(
      (i) =>
        milestoneOfStoredItem(i) ?? milestoneOfRequirement(stageKey, i.key),
    )
    .filter((k): k is MilestoneKey => !!k)
    .sort((a, b) => milestoneRank(a) - milestoneRank(b));
  return found[0] ?? milestoneOfStatus(stageKey);
}

/** Situações antigas (links antigos `?type=PREPARATION` e grupos de pendência). */
const STAGE_ORDER: string[] = [...STAGE_KEYS];

/** Item da assinatura do documento → o item da mesma etapa que vem antes dele. */
const SIGN_AFTER: ReadonlyArray<[string, string]> = [
  [ORDER_SIGN_SEND, "art"],
  [ORDER_SIGNED_WELLMIX, ORDER_SIGN_SEND],
  [ORDER_SIGNED_SUPPLIER, ORDER_SIGNED_WELLMIX],
];

/**
 * O item ainda espera outro e não vira pendência (nem tarefa de ninguém na
 * linha do tempo): aprovar a arte antes de ela chegar; a cadeia do documento
 * do pedido (enviar, a Wellmix assina, o fornecedor assina); enviar para
 * assinatura sem o selo aplicado na arte; no pedido de compra, o passo
 * anterior da raia. `open`: os itens abertos da etapa; `all`: todos os itens
 * da etapa (a ordem das raias olha os concluídos).
 */
export function requirementWaiting(
  r: Pick<Requirement, "key">,
  stage: { open: readonly Pick<Requirement, "key">[]; all: Requirement[] },
  options: { sealApplied: boolean; purchase: boolean },
): boolean {
  // Aprovar a arte só vira pendência depois que a arte chega.
  if (r.key === "art_approval" && stage.open.some((x) => x.key === "art"))
    return true;
  // Documento do pedido (ordem nova): enviar para assinatura só depois da
  // arte; a Wellmix assina depois do envio; o fornecedor, depois dela.
  if (
    SIGN_AFTER.some(
      ([key, before]) =>
        r.key === key && stage.open.some((x) => x.key === before),
    )
  )
    return true;
  if (r.key === ORDER_SIGN_SEND && !options.sealApplied) return true;
  // Raias do pedido de compra: só o que já está liberado.
  return options.purchase && blockedBy(r.key, stage.all).length > 0;
}
const KIND_ORDER: string[] = [
  "customer_confirm",
  "customer_login",
  "supplier_login",
  "booking_invite",
  "demand_book",
  "demand_final",
  "product_approve",
  "product_registration_video",
  "product_registration",
  "photo_request",
  "order_photo",
  "photo_request_review",
  "customer_attendance",
  "attendance_confirm",
  "trade_activity",
  "new_request",
  "replenishment_request",
  "purchase_strategy",
  "purchase_strategy_approve",
  "purchase_strategy_order",
  "purchase_strategy_send",
  "purchase_quote_answer",
  "purchase_quote_choose",
  "purchase_quote_inner",
  "purchase_quote_empty",
  "supplier_sheet_review",
  "supplier_request",
  "inquiry_order",
  "freight_booking",
  "freight_advance",
  "etd_change",
  "preproduction_plan",
  "freight_answer",
  "sampling_validate",
  "freight_quote",
  "supplier_payment",
  "confirm_receipt",
  "review",
  "sourcing_demand",
  "after_sales",
];
/*
 * Caminho da agência: o que chega na mão dela, na ordem em que acontece. É o
 * filtro "Etapa" da tela de pendências da agência (o grupo da pendência vira
 * `agency.<etapa>`): a arte do pedido e
 * o selo de certificação a aplicar na arte.
 */
export const AGENCY_STEPS = ["art", "seal"] as const;
export type AgencyStep = (typeof AGENCY_STEPS)[number];
export const agencyGroup = (step: AgencyStep) => `agency.${step}`;
const AGENCY_STEP_OF_KIND: Partial<Record<TaskKind, AgencyStep>> = {
  requirement: "art",
  art_fix: "art",
  photo_request: "art",
  photo_request_review: "art",
  order_photo: "art",
  cert_step: "seal",
};

const GROUP_ORDER = [
  ...SUPPLIER_STEPS.map(supplierGroup),
  ...AGENCY_STEPS.map(agencyGroup),
  // Os 16 marcos na ordem do dono (fase 4a); as etapas ficam para o grupo
  // de pendência montado à mão (testes, telas antigas).
  ...MILESTONE_KEYS.map(milestoneGroup),
  ...STAGE_ORDER,
  ...KIND_ORDER,
];

/**
 * Grupos presentes (marcos na ordem do dono, depois os tipos), com contagem.
 * `stage`: grupo de etapa ou de marco (a tela mostra o nome do marco).
 */
export function taskGroups(
  tasks: Task[],
): { group: string; stage: boolean; count: number }[] {
  const counts = new Map<string, number>();
  for (const t of tasks) counts.set(t.group, (counts.get(t.group) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => GROUP_ORDER.indexOf(a[0]) - GROUP_ORDER.indexOf(b[0]))
    .map(([group, count]) => ({
      group,
      stage: STAGE_ORDER.includes(group) || !!milestoneOfGroup(group),
      count,
    }));
}

/** Completa prazo/grupo de uma pendência montada pelas rotinas abaixo. */
function finish(
  task: Omit<Task, "overdue" | "group" | "due" | "daysLeft"> & {
    group?: string;
  },
  now: Date,
): Task {
  const daysLeft = daysUntil(task.dueAt, now);
  const due = dueBucket(daysLeft);
  // Pendência de etapa: o marco do pedido (fase 4a), calculado na leitura
  // (as pendências guardadas no resumo não mudam de formato).
  const milestone = task.stageKey ? taskMilestone(task) : null;
  return {
    ...task,
    ...(task.stageKey ? { milestone } : {}),
    group:
      task.group ??
      (task.supplierStep
        ? supplierGroup(task.supplierStep)
        : milestone
          ? milestoneGroup(milestone)
          : (task.stageKey ?? task.kind)),
    due,
    daysLeft,
    overdue: due === "overdue",
  };
}

/**
 * Itens abertos liberados pelo marco (fase 5d): o obrigatório liberado; o
 * opcional liberado só com obrigatória aberta e liberada no mesmo marco.
 */
function releasedOpen(
  open: readonly Requirement[],
  orderById: ReadonlyMap<string, Order>,
  release: ReadonlyMap<string, MilestoneRelease>,
): Requirement[] {
  const released = open.filter((r) => {
    const order = orderById.get(r.orderId);
    const rel = release.get(r.orderId);
    return !!order && !!rel && requirementReleased(order, r, rel);
  });
  const requiredOpen = new Set(
    released
      .filter((r) => r.required)
      .map((r) => `${r.orderId}|${milestoneOfItem(r)}`),
  );
  return released.filter(
    (r) => r.required || requiredOpen.has(`${r.orderId}|${milestoneOfItem(r)}`),
  );
}

/** Linha aberta de `order_milestones` como as Pendências a leem. */
export type TaskMilestoneRow = Pick<
  OrderMilestone,
  "orderId" | "key" | "status"
> &
  Partial<Pick<OrderMilestone, "dueAt" | "startedAt">>;

/**
 * Liberação pelas linhas abertas de `order_milestones` (fase 5d): o marco
 * com linha "active" ou "blocked" está em andamento; o resto, aguardando.
 */
export function releaseFromRows(
  rows: readonly TaskMilestoneRow[],
): Map<string, MilestoneRelease> {
  const out = new Map<string, MilestoneRelease>();
  for (const row of rows) {
    if (!(MILESTONE_KEYS as readonly string[]).includes(row.key)) continue;
    const states =
      (out.get(row.orderId)?.states as Map<MilestoneKey, MilestoneState>) ??
      new Map<MilestoneKey, MilestoneState>();
    states.set(
      row.key as MilestoneKey,
      row.status === "done" ? "done" : "active",
    );
    out.set(row.orderId, { states });
  }
  return out;
}

/**
 * Liberação dos pedidos com marco em andamento (fase 5d): as linhas abertas
 * de `order_milestones` dos pedidos dados, ou de todos (fase 5g: sem etapas;
 * na lista geral, o pedido em espera do histórico do Sankhya fica de fora).
 */
async function releasedSources(scope: string[] | null): Promise<{
  rows: TaskMilestoneRow[];
  release: Map<string, MilestoneRelease>;
}> {
  const empty = { rows: [], release: new Map<string, MilestoneRelease>() };
  if (scope && !scope.length) return empty;
  const store = getStore();
  const rows = (
    await store
      .list("order_milestones", {
        filter: {
          ...(scope ? { orderId: scope } : {}),
          status: ["active", "blocked"],
        },
      })
      // Tabela ainda não publicada: nenhum marco em andamento.
      .catch(() => [] as OrderMilestone[])
  ).filter((r) => !!scope || !isHeld(r));
  if (!rows.length) return empty;
  return { rows, release: releaseFromRows(rows) };
}

/** Pendência antes de `finish` (prazo e grupo calculados na hora da leitura). */
export type TaskDraft = Parameters<typeof finish>[0];

type Lanes = typeof import("@/lib/purchase-lanes") & {
  sla: Awaited<ReturnType<typeof import("./purchase-order").purchaseLaneSla>>;
  all: Requirement[];
};

/**
 * Pendências dos itens liberados do pedido (função pura): a regra de
 * `pendingTasksFor`, também usada no resumo de cada pedido para a Wellmix
 * (as mesmas para toda a equipe).
 *
 * Fase 5d: o item entra quando o marco dele o libera (`requirementReleased`);
 * o opcional só enquanto o marco dele ainda tem obrigatória aberta (o dado
 * do Embarque que chega depois não vira pendência). Fase 5g: sem etapas; os
 * itens de um pedido saem juntos pelo grupo em que nasciam
 * (`legacyGroupOfItem`, a mesma divisão de antes), com o prazo e o início
 * pelos marcos deles (`order_milestones`).
 */
export function stageTaskDrafts(
  user: User,
  input: {
    orderById: Map<string, Order>;
    openRequirements: Requirement[];
    sealApplied: Set<string>;
    lanes: Lanes | null;
    release: ReadonlyMap<string, MilestoneRelease>;
    /** Linhas dos marcos (prazo e início das pendências). */
    milestoneRows?: readonly TaskMilestoneRow[];
  },
): TaskDraft[] {
  const { orderById, sealApplied, lanes, release } = input;
  const openRequirements = releasedOpen(
    input.openRequirements,
    orderById,
    release,
  );
  const rowsOf = new Map<string, TaskMilestoneRow[]>();
  for (const r of input.milestoneRows ?? [])
    rowsOf.set(r.orderId, [...(rowsOf.get(r.orderId) ?? []), r]);
  const wellmix = isWellmix(user);
  const supplier = user.role === "supplier" && !!user.partyId;
  const out: TaskDraft[] = [];
  const groups: Array<{ order: Order; key: StageKey }> = [];
  for (const order of orderById.values())
    for (const key of STAGE_KEYS) groups.push({ order, key });
  for (const { order, key: stageKey } of groups) {
    if (!isInvolved(user, order)) continue;
    const inGroup = (x: Requirement) =>
      x.orderId === order.id && legacyGroupOfItem(x, order) === stageKey;
    const stageOpen = openRequirements.filter(inGroup);
    if (!stageOpen.length) continue;
    const stageAll = lanes ? lanes.all.filter(inGroup) : [];
    const mine = stageOpen.filter(
      (r) =>
        (wellmix ||
          r.role === user.role ||
          // Arte e certificado do pedido de compra: o designer da agência e a
          // certificadora recebem por login (routeLaneTasks), não pelo papel.
          (isRoutedLaneKey(r.key) &&
            (user.role === "agency" || user.role === "ocp"))) &&
        !requirementWaiting(
          r,
          { open: stageOpen, all: stageAll },
          {
            sealApplied: sealApplied.has(r.orderId),
            purchase: !!lanes && isPurchaseFlow(order),
          },
        ),
    );
    if (mine.length === 0) continue;
    // Prazo e início pelos marcos dos itens (o prazo mais próximo e o
    // começo mais antigo das linhas abertas deles).
    const keys = new Set(mine.map((r) => milestoneOfItem(r)));
    const rows = (rowsOf.get(order.id) ?? []).filter((r) =>
      keys.has(r.key as MilestoneKey),
    );
    const firstOf = (list: (string | null | undefined)[]) =>
      list.filter((d): d is string => !!d).sort()[0] ?? null;
    const stage = {
      key: stageKey,
      dueAt: firstOf(rows.map((r) => r.dueAt)),
      startedAt: firstOf(rows.map((r) => r.startedAt)),
    };
    // Prazo de cada passo (Configurações → SLA): o mais próximo dos pendentes.
    const laneDue =
      lanes && isPurchaseFlow(order)
        ? (mine
            .map((r) =>
              lanes.laneDueAt(
                r.key,
                order.createdAt,
                stageAll,
                lanes.sla,
                stage.startedAt,
              ),
            )
            .filter((d): d is string => !!d)
            .sort()[0] ?? null)
        : null;
    // Fornecedor: a assinatura do documento é uma etapa dele à parte dos
    // outros itens da etapa do pedido (ficha, arte, inspeção).
    const sign = supplier
      ? mine.filter((r) => r.key === ORDER_SIGNED_SUPPLIER)
      : [];
    const rest = supplier
      ? mine.filter((r) => r.key !== ORDER_SIGNED_SUPPLIER)
      : mine;
    // Fornecedor do pedido de compra: os quatro itens do Die Cut (die-cut,
    // foto em alta, pedido mínimo e prazo) são uma etapa dele, produto a
    // produto, e abrem no quadro Die Cut do pedido.
    const dieCut =
      supplier && isPurchaseFlow(order)
        ? dieCutProducts(rest.filter((r) => dieCutItemOf(r.key)))
        : [];
    const other = dieCut.length
      ? rest.filter((r) => !dieCutItemOf(r.key))
      : rest;
    for (const product of dieCut)
      out.push({
        kind: "requirement",
        // Os itens do produto (die-cut, foto em alta, pedido mínimo e prazo):
        // é por eles que a pendência cai no passo Material de arte do menu
        // (`flowStepsOf`); sem eles, caía no passo da etapa do pedido
        // (Pedidos; dono, 17/12/2026).
        items: Object.values(product.items)
          .filter((r): r is Requirement => !!r && r.status !== "done")
          .map((r) => ({
            key: r.key,
            role: r.role,
            label: currentLabel(r),
            ...(r.step ? { step: r.step } : {}),
          })),
        title: `Embalagem: ${product.name}`,
        detail: `Pedido #${order.number} · die-cut, foto em alta, pedido mínimo e prazo de produção`,
        text: {
          title: "tasks.dieline.title",
          detail: "tasks.dieline.detailOrder",
          values: { product: product.name, n: order.number },
        },
        link: dieCutHref(order.id, product.itemId),
        dueAt: laneDue ?? stage.dueAt,
        orderNumber: order.number,
        stageKey: stage.key,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        requestId: order.requestId,
        orderId: order.id,
        sinceAt: stage.startedAt,
        supplierStep: "dieline",
      });
    // Fornecedor: cada item na etapa do caminho dele pelo passo do menu do
    // item (ficha, arte, aceite do pedido de amostras, sinal, inspeção); o
    // item fora do caminho segue sem etapa, como antes.
    const byStep = new Map<SupplierStep | undefined, typeof mine>();
    for (const r of other) {
      const step = supplier
        ? (supplierStepOfItem(stage.key, r) ?? undefined)
        : undefined;
      byStep.set(step, [...(byStep.get(step) ?? []), r]);
    }
    for (const [items, step] of [
      ...[...byStep].map(([step, items]) => [items, step]),
      [sign, "sign"],
    ] as Array<[typeof mine, SupplierStep | undefined]>) {
      if (!items.length) continue;
      out.push({
        kind: "requirement",
        title: `Pedido #${order.number}: ${stage.key}`,
        detail: withoutPlaceholder(items.map(currentLabel).join(", ")),
        // A assinatura do fornecedor leva direto ao documento do pedido; o
        // resto (o aceite do pedido de amostras, na mesma etapa), ao pedido.
        link:
          items === sign
            ? `/app/orders/${order.id}/purchase-order`
            : `/app/orders/${order.id}`,
        dueAt: laneDue ?? stage.dueAt,
        orderNumber: order.number,
        stageKey: stage.key,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        requestId: order.requestId,
        orderId: order.id,
        sinceAt: stage.startedAt,
        items: items.map((r) => ({
          key: r.key,
          role: r.role,
          label: currentLabel(r),
          ...(r.step ? { step: r.step } : {}),
        })),
        ...(step ? { supplierStep: step } : {}),
      });
    }
  }

  return out;
}

/**
 * As quatro tarefas da Preparação do pedido de compra com dono por login
 * (arte, validação, certificado e arte final; dono, 14/11/2026): cada item
 * fica só com quem o recebe (`seesLaneTask`); o administrador vê todos. No
 * painel da equipe (`team`), todos. Item sem dono certo diz o que falta
 * designar. A pendência que fica sem item sai da lista.
 */
async function routeLaneTasks(
  user: User,
  tasks: Task[],
  team: boolean,
): Promise<Task[]> {
  const routed = tasks.filter(
    (t) =>
      t.kind === "requirement" &&
      !!t.orderId &&
      t.items?.some((i) => isRoutedLaneKey(i.key)),
  );
  if (!routed.length) return tasks;
  const ids = [...new Set(routed.map((t) => t.orderId as string))];
  const store = getStore();
  const { laneRoute, loadRoutingContext, seesLaneTask } =
    await import("./cert-art-routing");
  const [orders, requirements, ctx] = await Promise.all([
    store.list("orders", { filter: { id: ids } }),
    store.list("requirements", { filter: { orderId: ids } }),
    loadRoutingContext(),
  ]);
  const orderById = new Map(orders.map((o) => [o.id, o]));
  const out: Task[] = [];
  for (const task of tasks) {
    const order = task.orderId ? orderById.get(task.orderId) : undefined;
    if (!routed.includes(task) || !order) {
      out.push(task);
      continue;
    }
    const siblings = requirements.filter((r) => r.orderId === order.id);
    const items: TaskItem[] = [];
    let missing: keyof typeof MISSING_TASK_TEXT | null = null;
    for (const item of task.items ?? []) {
      if (!isRoutedLaneKey(item.key)) {
        items.push(item);
        continue;
      }
      const route = laneRoute(item.key, order, ctx, siblings);
      // Arte no bolsão das agências (D6b): ninguém recebe a tarefa, nem o
      // administrador nem o painel da equipe, até alguém travar o pedido.
      if (route?.via === "pool") continue;
      if (!team && !seesLaneTask(user, item.key, order, ctx, siblings))
        continue;
      items.push({ ...item, routed: true });
      if (!missing && route?.missing && route.missing !== "ocp")
        missing = route.missing;
    }
    if (!items.length) continue;
    const detail = withoutPlaceholder(items.map((i) => i.label).join(", "));
    out.push({
      ...task,
      items,
      // O que falta designar e onde (ex.: o pedido sem certificadora).
      detail: missing
        ? `${detail} ${translator("pt")(MISSING_TASK_TEXT[missing])}`.trim()
        : detail,
    });
  }
  return out;
}

/**
 * Pedidos do login de fora da Wellmix (a mesma regra de `isInvolved`), sem os
 * do histórico do Sankhya em espera (pendências só depois do go-live).
 */
async function involvedOrderIds(user: User): Promise<string[]> {
  const { listColumns } = await import("@/lib/db/lookup");
  const store = getStore();
  if (user.role === "customer") {
    if (!user.partyId) return [];
    const rows = await listColumns(store, "orders", ["customerId"], {
      filter: {
        customerId: partyFilter(user),
        ...requesterScope(user, "requestedByUserId"),
        held: null,
      },
    });
    return rows.map((o) => o.id);
  }
  const field = ROLE_PARTY_FIELD[user.role];
  if (!field || !user.partyId) return [];
  const rows = await listColumns(store, "orders", [field], {
    // Pedido do histórico do Sankhya em espera: sem pendência até o go-live.
    filter: { [field]: partyFilter(user), held: null },
  });
  return rows.map((o) => o.id);
}

export interface PendingTasksOptions {
  /**
   * Painel de SLA: as pendências de certificação e artes de toda a equipe
   * Wellmix (cada uma com quem a recebeu como dono), não só as do usuário.
   */
  team?: boolean;
}

/** Pendências do usuário: o que ele precisa fazer agora. */
export async function pendingTasksFor(
  user: User,
  options: PendingTasksOptions = {},
): Promise<Task[]> {
  const store = getStore();
  const tasks: Task[] = [];
  const now = new Date();
  const wellmix = isWellmix(user);
  const supplier = user.role === "supplier" && !!user.partyId;
  // Tarefas de arte e certificado dos pedidos de compra: papel coerente com
  // quem as recebe (as abertas antes de 14/11/2026).
  await (await import("./purchase-order")).normalizeLaneRoles();
  const customer = user.role === "customer" && !!user.partyId;
  const agency = user.role === "agency" && !!user.partyId;
  const none = Promise.resolve([] as never[]);

  // Todas as consultas independentes saem juntas (cada ida ao banco custa uma
  // viagem de rede); os detalhes vêm depois, em lote.
  // Parceiros e cliente: só as etapas dos pedidos deles (antes: as etapas de
  // todos os pedidos, filtradas depois). Wellmix com os resumos em uso: as
  // tarefas das etapas vêm prontas do resumo de cada pedido (docs/RESUMOS.md).
  const scope = wellmix ? null : await involvedOrderIds(user);
  const ready = wellmix
    ? await (await import("./order-summary")).summariesReady()
    : false;
  const [released, newRequests, demands, reviews, openAfterSales] =
    await Promise.all([
      // Fase 5d: os itens liberados pelos marcos em andamento (linhas
      // abertas de `order_milestones`), em qualquer etapa.
      ready
        ? { rows: [] as TaskMilestoneRow[], release: new Map() }
        : releasedSources(scope),
      // Solicitação do cliente ainda sem pedido (as situações da RFQ e do sinal
      // só existem nas antigas): a Wellmix dá o próximo passo.
      wellmix
        ? store.list("requests", {
            filter: {
              status: [
                "REQUESTED",
                "RFQ_OPEN",
                "QUOTATION_RECEIVED",
                "SUPPLIER_SELECTED",
                "WAITING_DOWN_PAYMENT",
              ],
            },
          })
        : none,
      wellmix
        ? store.list("sourcing_items", {
            filter: { status: ["draft", "negotiating"] },
          })
        : none,
      wellmix
        ? store.list("review_items", {
            filter: { status: "open" },
            orderBy: "createdAt",
            direction: "desc",
          })
        : none,
      customer
        ? store.list("after_sales", {
            filter: { customerId: partyFilter(user), status: "open" },
          })
        : none,
    ]);

  const { rows: milestoneRows, release } = released;
  const releasedIds = [...release.keys()];
  // Pedidos, requisitos e solicitações citados acima, em uma rodada paralela.
  // Os pedidos dos itens de revisão entram para pular os de pedido cancelado.
  const orderIds = [
    ...new Set([
      ...releasedIds,
      ...openAfterSales.map((a) => a.orderId),
      ...reviews.map((r) => r.orderId).filter((id): id is string => !!id),
    ]),
  ];
  const [orders, openRequirements] = await Promise.all([
    orderIds.length ? store.list("orders", { filter: { id: orderIds } }) : none,
    releasedIds.length
      ? store.list("requirements", {
          filter: {
            orderId: releasedIds,
            status: ["pending", "rejected"],
          },
        })
      : none,
  ]);
  const orderById = new Map(orders.map((o) => [o.id, o]));

  // "Enviar para assinatura" só é pendência com o selo já aplicado na arte
  // (antes disso não há o que apertar): uma consulta só para os pedidos em
  // que o envio está aberto.
  const sendOrderIds = [
    ...new Set(
      openRequirements
        .filter((r) => r.key === ORDER_SIGN_SEND)
        .map((r) => r.orderId),
    ),
  ];
  const sealApplied = new Set(
    sendOrderIds.length
      ? (
          await store
            .list("import_steps", {
              filter: { orderId: sendOrderIds, key: "cert_seal_art" },
            })
            // Tabela ainda não publicada: nenhum selo aplicado.
            .catch(() => [])
        )
          .filter((s) => s.status === "submitted" || s.status === "validated")
          .map((s) => s.orderId)
      : [],
  );

  // Pedido de compra (docs/PURCHASE_ORDER.md): prazos da arte e da validação
  // (Configurações) e a ordem dentro das raias.
  const lanes = orders.some((o) => isPurchaseFlow(o))
    ? {
        ...(await import("@/lib/purchase-lanes")),
        sla: await (await import("./purchase-order")).purchaseLaneSla(),
        all: await store.list("requirements", {
          filter: {
            orderId: orders.filter((o) => isPurchaseFlow(o)).map((o) => o.id),
          },
        }),
      }
    : null;

  // Wellmix com os resumos em uso: as pendências por pedido vêm prontas do
  // resumo de cada pedido (etapas, produção, embarque, certificação, artes e
  // "Pagar fornecedor"), sem ler os pedidos (docs/RESUMOS.md, "Pendências").
  const readyList = ready
    ? await (await import("./order-summary")).wellmixReadyTasks()
    : null;
  // Requisitos pendentes em etapas ativas/bloqueadas.
  const drafts = readyList
    ? readyList.stage
    : stageTaskDrafts(user, {
        // Pedido em espera (entrega que espera o dia dela, original da
        // inspeção parcial): fora da lista geral.
        orderById: new Map(
          orders
            .filter((o) => release.has(o.id) && (!!scope || !isHeld(o)))
            .map((o) => [o.id, o]),
        ),
        openRequirements,
        sealApplied,
        lanes,
        release,
        milestoneRows,
      });
  // Arte, validação, certificado e arte final do pedido de compra: só com
  // quem recebe cada uma (o resumo do pedido traz a lista da equipe toda).
  tasks.push(
    ...(await routeLaneTasks(
      user,
      drafts.map((draft) => finish(draft, now)),
      !!options.team,
    )),
  );

  const { getSettings } = await import("@/lib/settings");
  const flowSettings = await getSettings();
  // Encomenda nova do cliente e reposição (docs/PURCHASE_DEMAND.md): esperam
  // a estratégia de compra. Quem escolhe a estratégia (o Comprador) as vê no
  // passo Estratégia de compra; os outros, em Encomendas e Reposição. A que
  // já está numa estratégia sai daqui.
  const strategist =
    wellmix && !options.team && can(user, "purchaseStrategy.choose");
  const { inStrategyQueue } = await import("./purchase-strategy");
  // A encomenda vai direto para a fila da Estratégia (dono, 22/11/2026): o
  // "Enviar para cotação" saiu (o ramo, sempre falso, saiu em 21/12/2026).
  for (const request of newRequests.filter((r) => !r.purchaseDecisionId)) {
    if (strategist) continue;
    // Na fila: segue com quem escolhe a estratégia (passo Estratégia).
    if (request.origin !== "replenishment" && inStrategyQueue(request))
      continue;
    tasks.push(
      finish(
        {
          kind:
            request.origin === "replenishment"
              ? "replenishment_request"
              : "new_request",
          title: `${
            request.origin === "replenishment" ? "Reposição" : "Encomenda nova"
          }: ${request.productName}`,
          detail: `${request.quantity.toLocaleString("pt-BR")} ${request.unit}`,
          link: `/app/requests/${request.id}`,
          // Sem o prazo gravado, o SLA da encomenda contado da criação.
          dueAt:
            request.deadline ??
            quoteSlaDeadline(
              flowSettings.quoteSlaBusinessDays,
              new Date(request.createdAt),
            ),
          customerId: request.customerId,
          ownerUserId: request.ownerUserId ?? null,
          sinceAt: request.createdAt,
        },
        now,
      ),
    );
  }
  // De quem é a vez (dono, 18/11/2026; docs/TURNS.md): a venda aguardando o
  // cliente é "Confirmar pedido" do login que pode confirmar; sem nenhum, o
  // caso vai ao administrador, com o que falta resolver.
  if (customer || isAdmin(user))
    tasks.push(
      ...(
        await (
          await import("./request-turns")
        ).turnTaskDrafts(user, translator("pt"))
      ).map((draft) => finish(draft, now)),
    );
  // Supplier de book sem login (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md):
  // o administrador cria o acesso no cadastro dele.
  if (isAdmin(user))
    tasks.push(
      ...(
        await (
          await import("./supplier-primacy")
        )
          .supplierLoginTaskDrafts()
          .catch(() => [])
      ).map((d) => {
        const values = { name: d.name, books: d.books.join(", ") };
        return finish(
          {
            kind: "supplier_login",
            title: translator("pt")("supplierPrimacy.task.title", values),
            detail: translator("pt")("supplierPrimacy.task.detail", values),
            text: {
              title: "supplierPrimacy.task.title",
              detail: "supplierPrimacy.task.detail",
              values,
            },
            link: `/app/parties/${d.partyId}#access`,
            dueAt: null,
            sinceAt: d.sinceAt,
          },
          now,
        );
      }),
    );
  if (wellmix)
    tasks.push(
      ...(
        await (
          await import("./purchase-strategy")
        ).strategyTaskDrafts(newRequests)
      ).map((draft) => finish(draft, now)),
    );
  // Produto novo a aprovar (docs/NEW_PRODUCT.md): o administrador vê todos;
  // o superior, os de quem responde a ele.
  if (wellmix)
    tasks.push(
      ...(
        await (await import("./product-approval")).approvalTaskDrafts(user)
      ).map((draft) => finish(draft, now)),
    );
  // Produto da cotação aprovada a cadastrar (dono, 26/11/2026;
  // docs/PRODUCT_REGISTRATION.md): a tela Cadastrar produto, depois da Cotação.
  if (wellmix)
    tasks.push(
      ...(
        await (
          await import("./product-registration")
        )
          .registrationTaskDrafts(user)
          .catch(() => [])
      ).map((draft) => finish(draft, now)),
    );
  // Foto comercial pedida na ficha do produto, sem pedido (dono, 22/12/2026;
  // docs/AGENCY_POOL.md): quem pegou faz; a Wellmix aprova.
  if (wellmix || agency)
    tasks.push(
      ...(
        await (
          await import("./commercial-photo-request")
        ).photoRequestTaskDrafts(user)
      ).map((draft) => finish(draft, now)),
      ...(await (await import("./agency-lock")).orderPhotoTaskDrafts(user)).map(
        (draft) => finish(draft, now),
      ),
      ...(
        await (await import("./agency-review")).agencyReviewTaskDrafts(user)
      ).map((draft) => finish(draft, now)),
    );
  // Carteira e atendimento (docs/TRADE_COMERCIAL.md): atender o cliente
  // acompanhado atrasado ou nunca atendido e cobrar a confirmação parada. De
  // quem é cada uma decide src/lib/task-owner.ts (e o Painel de SLA).
  if (wellmix)
    tasks.push(
      ...(
        await (
          await import("./portfolio")
        )
          .portfolioTaskDrafts(now)
          .catch(() => [])
      ).map((draft) => finish(draft, now)),
    );
  // Plano de ação Trade (docs/TRADE_COMERCIAL.md, PR 2): cada ação em aberto
  // é pendência do responsável, com o prazo dela.
  if (wellmix)
    tasks.push(
      ...(
        await (
          await import("./trade-plan")
        )
          .tradeTaskDrafts(now)
          .catch(() => [])
      ).map((draft) => finish(draft, now)),
    );
  // Cotação de compra (docs/PURCHASE_DEMAND.md): o fornecedor responde; a
  // Wellmix escolhe, decide sem resposta ou aprova.
  if (supplier || wellmix)
    tasks.push(
      ...(
        await (
          await import("./purchase-quote")
        )
          .quoteTaskDrafts(user, now)
          .catch(() => [])
      ).map((draft) => finish(draft, now)),
    );
  // Ficha técnica corrigida pelo fornecedor na cotação (dono, 20/11/2026):
  // o Cadastro aceita ou recusa.
  if (wellmix)
    tasks.push(
      ...(
        await (
          await import("./supplier-sheets")
        )
          .supplierSheetTaskDrafts(user)
          .catch(() => [])
      ).map((draft) => finish(draft, now)),
    );
  if (supplier) tasks.push(...(await supplierRequestTasks(user, now)));
  // Fornecedor respondeu (dono, 18/11/2026; docs/TURNS.md): a vez é da
  // Wellmix decidir; a pendência vai a quem decide (supplierRequest.decide,
  // kindGate). A mesma regra de quem está com a vez (`negotiationTurn`).
  if (wellmix) tasks.push(...(await supplierRequestDecideTasks(now)));
  // Consulta pronta para virar pedido (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
  // "Criar pedido nas Pendências"): a quem cria o pedido da consulta.
  if (wellmix)
    tasks.push(...(await inquiryOrderTasks(user, now).catch(() => [])));
  // Solicitação de Container a montar (dono, 21/12/2026; docs/FREIGHT_BOOKING.md):
  // um grupo da fila que já fecha containers cheios.
  if (wellmix)
    tasks.push(...(await freightBookingTasks(user, now).catch(() => [])));
  // Mudança do ETD (dono, 23/12/2026): a Diretoria de compras decide.
  if (wellmix)
    tasks.push(
      ...etdChangeTasks(
        readyList
          ? readyList.orders.flatMap(({ order, tasks: t }) =>
              t.e ? [{ order, ask: t.e }] : [],
            )
          : await (await import("./etd-change")).pendingEtdChanges(),
        now,
      ),
    );
  if (supplier)
    tasks.push(
      ...(await freightAdvanceTasks(user, now).catch(() => [])),
      ...(await preProductionTasks(user, now).catch((error: unknown) => {
        console.error("preProductionTasks failed", error);
        return [];
      })),
    );
  // Agente de carga (dono, 22/12/2026): uma pendência por solicitação.
  if (user.role === "logistics")
    tasks.push(...(await freightAnswerTasks(user, now)));
  // Amostragem: o responsável envia; a Wellmix (com a ação) valida.
  if (supplier || (wellmix && can(user, "sampling.validate")))
    tasks.push(...(await samplingTasks(user, supplier, now)));
  // Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): o aceite do Supplier
  // convidado e, para o GP, o book a enviar, a amostra e a inspeção a validar.
  // Produtos novos de uma TS (dono, 22/12/2026): a Wellmix conclui o book.
  if (wellmix)
    tasks.push(...(await demandBookTasks(now).catch(() => [] as Task[])));
  if (supplier)
    tasks.push(...(await gpBookTasks(user, now).catch(() => [] as Task[])));
  // Pós-venda aberto: o cliente avalia a compra (pedido cancelado não conta;
  // os cancelados antes de o cancelamento encerrar o pós-venda ainda o têm aberto).
  for (const a of openAfterSales) {
    const order = orderById.get(a.orderId);
    if (!order || order.status === "CANCELLED" || !isInvolved(user, order))
      continue;
    tasks.push(
      finish(
        {
          kind: "after_sales",
          title: `Avalie a compra: pedido #${order.number}`,
          detail: "Como foi a experiência? Quer repor?",
          link: `/app/orders/${order.id}#after-sales`,
          orderId: order.id,
          dueAt: null,
          sinceAt: a.createdAt,
          orderNumber: order.number,
          customerId: order.customerId,
          ownerUserId: order.ownerUserId ?? null,
        },
        now,
      ),
    );
  }

  // Sourcing sob demanda: produto pedido por cliente ainda sem fornecedor.
  // Com o Sourcing em espera (decisão do dono) não é pendência de ninguém.
  const withRequest = flowSettings.sourcingEnabled
    ? demands.filter((x) => x.requestId)
    : [];
  const demandRequests = withRequest.length
    ? await store.list("requests", {
        filter: { id: [...new Set(withRequest.map((d) => d.requestId!))] },
      })
    : [];
  for (const d of withRequest) {
    tasks.push(
      finish(
        {
          kind: "sourcing_demand",
          title: `Sourcing sob demanda: ${d.name}`,
          detail: d.notes ?? "Localizar fornecedores e cadastrar opções",
          link: `/app/sourcing/items/${d.id}`,
          dueAt: null,
          sinceAt: d.createdAt,
          customerId:
            demandRequests.find((r) => r.id === d.requestId)?.customerId ??
            null,
          ownerUserId:
            demandRequests.find((r) => r.id === d.requestId)?.ownerUserId ??
            null,
        },
        now,
      ),
    );
  }

  // Fila "itens para revisão" (gates): uma pendência por item aberto, só para a Wellmix.
  // Item de pedido cancelado fica de fora (cancelamentos antigos ainda o têm aberto).
  for (const r of reviews) {
    if (r.orderId && orderById.get(r.orderId)?.status === "CANCELLED") continue;
    tasks.push(
      finish(
        {
          kind: "review",
          title: r.problem,
          detail: [
            r.expected !== null ? `esperado ${r.expected}` : null,
            r.found !== null ? `encontrado ${r.found}` : null,
            r.action,
          ]
            .filter(Boolean)
            .join(" · "),
          link: r.link ?? "/app/reviews",
          dueAt: null,
          sinceAt: r.createdAt,
          customerId: r.orderId
            ? (orderById.get(r.orderId)?.customerId ?? null)
            : null,
          ownerUserId: r.orderId
            ? (orderById.get(r.orderId)?.ownerUserId ?? null)
            : null,
        },
        now,
      ),
    );
  }

  // Agente de carga: pedidos de frete a informar.
  if (user.role === "logistics" && user.partyId) {
    const freights = await store.list("freight_quotes", {
      filter: { carrierId: partyFilter(user), status: "invited" },
    });
    const freightOrderIds = [...new Set(freights.map((f) => f.orderId))];
    const freightOrders = freightOrderIds.length
      ? await store.list("orders", { filter: { id: freightOrderIds } })
      : [];
    for (const f of freights) {
      const order = freightOrders.find((o) => o.id === f.orderId);
      if (!order || order.status === "CANCELLED") continue;
      tasks.push(
        finish(
          {
            kind: "freight_quote",
            title: `Frete: pedido #${order.number}`,
            detail: `${f.totalCbm ?? "?"} m³ · ${f.cartons ?? "?"} cx · ${f.grossWeightKg ?? "?"} kg`,
            link: `/app/freight/${f.id}`,
            chat: { orderId: order.id },
            orderId: order.id,
            dueAt: null,
            sinceAt: f.createdAt,
          },
          now,
        ),
      );
    }
  }
  // Fornecedor: pagamentos da Wellmix a confirmar (pedido ou pago, ainda não
  // recebido) nos pedidos dele; confirma na conta corrente.
  if (supplier) {
    const myOrders = await store.list("orders", {
      filter: { supplierId: partyFilter(user), held: null },
    });
    const open = myOrders.filter((o) => o.status !== "CANCELLED");
    // Pedido antigo: o recebimento já foi confirmado pela etapa de pagamento.
    const confirmedInOldFlow = open.length
      ? await store.list("requirements", {
          filter: {
            orderId: open.map((o) => o.id),
            key: "payment_received",
            status: "done",
          },
        })
      : [];
    const { legacyReceivedAt, receivedInOldFlow } =
      await import("./supplier-terms");
    const live = open;
    const toConfirm = live.length
      ? await store.list("payments", {
          filter: {
            orderId: live.map((o) => o.id),
            direction: "supplier_out",
            status: ["pending", "confirmed"],
          },
        })
      : [];
    for (const p of toConfirm) {
      const order = live.find((o) => o.id === p.orderId);
      if (!order) continue;
      // Já recebido pela etapa antiga (registrado antes da confirmação dela).
      const receivedAt = legacyReceivedAt(
        confirmedInOldFlow.filter((r) => r.orderId === order.id),
      );
      if (receivedInOldFlow(p, receivedAt)) continue;
      tasks.push(
        finish(
          {
            kind: "confirm_receipt",
            title: `Confirmar recebimento: pedido #${order.number}`,
            detail: `${p.currency} ${p.amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${p.note ? ` · ${p.note}` : ""}`,
            link: "/app/account",
            dueAt: null,
            sinceAt: p.confirmedAt ?? p.createdAt,
            orderId: order.id,
            orderNumber: order.number,
            // O sinal pago (P12) e as outras parcelas: a etapa Confirmar sinal.
            supplierStep: "deposit",
          },
          now,
        ),
      );
    }
  }

  // Admin (financeiro é só dele): parcelas a pagar a fornecedores vencidas ou vencendo em 7 dias.
  if (isAdmin(user)) {
    const payTask = (
      order: Pick<Order, "id" | "number" | "customerId" | "ownerUserId">,
      supplierName: string | null,
      currency: string,
      i: { index: number; count: number; open: number; dueDate: string | null },
    ) =>
      finish(
        {
          kind: "supplier_payment",
          title: `Pagar fornecedor: pedido #${order.number}`,
          detail: `${supplierName ?? "—"} · parcela ${i.index}/${i.count} · ${currency} ${i.open.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          link: `/app/orders/${order.id}#supplier-payment`,
          dueAt: i.dueDate,
          orderId: order.id,
          orderNumber: order.number,
          customerId: order.customerId,
          ownerUserId: order.ownerUserId ?? null,
        },
        now,
      );
    if (readyList) {
      // Do resumo: a situação da parcela é a do dia (vence sem gravação).
      const { installmentStatusOn } = await import("./order-summary");
      const { brazilDay, INSTALLMENT_STATUS_ORDER } =
        await import("@/lib/supplier-terms");
      const today = brazilDay(now.toISOString()) as string;
      const rank = (s: string) => INSTALLMENT_STATUS_ORDER.indexOf(s as never);
      const rows = readyList.orders
        .flatMap(({ order, tasks: t }) =>
          (t.f?.parts ?? []).map((part) => ({
            order,
            f: t.f!,
            part: { ...part, status: installmentStatusOn(part, today) },
          })),
        )
        .filter(
          (r) => r.part.status === "overdue" || r.part.status === "due_soon",
        )
        .sort(
          (a, b) =>
            rank(a.part.status) - rank(b.part.status) ||
            (a.part.dueDate ?? "9999").localeCompare(
              b.part.dueDate ?? "9999",
            ) ||
            a.order.number - b.order.number ||
            a.part.index - b.part.index,
        );
      for (const r of rows)
        tasks.push(payTask(r.order, r.f.supplier, r.f.currency, r.part));
    } else {
      const { listPayables, payableRows } = await import("./supplier-terms");
      // Só os pedidos fora de espera: com os 16 mil do histórico do Sankhya,
      // ler todos custava ~2.300 consultas a cada abertura de Pendências.
      for (const { payable, installment: i } of payableRows(
        await listPayables({ live: true }),
      )) {
        if (i.status !== "overdue" && i.status !== "due_soon") continue;
        if (!(i.open > 0)) continue;
        // Pedido do histórico do Sankhya em espera: fica em Contas a pagar,
        // mas não vira pendência até o go-live.
        if (payable.order.held) continue;
        tasks.push(
          payTask(
            payable.order,
            payable.supplier?.name ?? null,
            payable.schedule.currency,
            i,
          ),
        );
      }
    }
  }
  // Produção (Fase C): follow 5/15/25 e reinspeção (Wellmix); SKU reprovado
  // a corrigir (fornecedor).
  if (wellmix || supplier) {
    const { productionTasks, dueProductionCandidates } =
      await import("./production");
    const drafts = readyList
      ? // Do resumo: o follow só depois da data dele.
        readyList.orders.flatMap(({ order, tasks: t }) =>
          dueProductionCandidates(t.p ?? [], now).map((c) => ({
            ...c,
            order,
          })),
        )
      : await productionTasks(
          user,
          // Pedido do histórico do Sankhya em espera (held): sem pendência.
          await store.list("orders", {
            filter: supplier
              ? { supplierId: partyFilter(user), held: null }
              : {
                  held: null,
                  status: [
                    "ORDER_CREATED",
                    "PREPARATION",
                    "SUPPLIER_PAYMENT",
                    "PACKAGING",
                    "INSPECTION",
                    "SHIPPING",
                  ],
                },
          }),
        );
    for (const p of drafts)
      tasks.push(
        finish(
          {
            kind: p.kind,
            title: p.title,
            detail: p.detail,
            link: `/app/orders/${p.order.id}#production`,
            orderId: p.order.id,
            dueAt: p.dueAt,
            requestId: p.order.requestId,
            sinceAt: p.sinceAt ?? null,
            ...(supplier ? { supplierStep: "inspection" as const } : {}),
            orderNumber: p.order.number,
            customerId: p.order.customerId,
            ownerUserId: p.order.ownerUserId ?? null,
          },
          now,
        ),
      );
  }
  // Embarque e desembaraço (Fase D) e certificação (Fase F): passos a fazer
  // e a validar. A agência entra pelo selo de certificação a aplicar na arte.
  const importRole =
    user.role === "comex" ||
    user.role === "logistics" ||
    user.role === "ocp" ||
    user.role === "agency" ||
    // Despachante: a certificação é dele (dono, 13/11/2026).
    user.role === "broker" ||
    // Agência de marketing na China: amostras (docs/SAMPLE_FLOW.md).
    user.role === "marketing_agency"
      ? user.role
      : null;
  if (wellmix || supplier || (importRole && user.partyId)) {
    const { importTasks, isDivergenceStep, isOcpOnlyStep, readyImportTasks } =
      await import("./import-flow");
    const { isSchemaMissing } = await import("@/lib/db/errors");
    let orders: Order[] = [];
    if (!readyList)
      try {
        orders = await store.list("orders", {
          filter: importRole
            ? {
                held: null,
                [importRole === "comex"
                  ? "comexId"
                  : importRole === "ocp"
                    ? "ocpId"
                    : importRole === "agency"
                      ? "agencyId"
                      : importRole === "broker"
                        ? "brokerId"
                        : importRole === "marketing_agency"
                          ? "marketingAgencyId"
                          : "logisticsId"]: partyFilter(user),
              }
            : supplier
              ? { supplierId: partyFilter(user), held: null }
              : {
                  held: null,
                  status: [
                    // Pedido recém-criado: só o selo de certificação já vale.
                    "ORDER_CREATED",
                    "PREPARATION",
                    "PACKAGING",
                    "INSPECTION",
                    "SHIPPING",
                    "CUSTOMS",
                    "TRANSPORT",
                    // Entregue: só a divergência no recebimento (E24 a E27).
                    "DELIVERED",
                  ],
                },
        });
      } catch (error) {
        // Coluna nova ainda não publicada no banco: sem pendências.
        if (!isSchemaMissing(error)) throw error;
      }
    const ptText = translator("pt");
    // Certificação (docs/CERTIFICATION.md, "Quem recebe cada tarefa"): cada
    // passo já vem só para o login que o recebe, com o link direto.
    const drafts = readyList
      ? // Do resumo: só o encaminhamento do momento decide de quem é.
        await readyImportTasks(
          user,
          readyList.orders
            .filter(({ tasks: t }) => t.i?.length)
            .map(({ order, tasks: t }) => ({ order, candidates: t.i! })),
          { team: options.team },
        )
      : (await importTasks(user, orders, { team: options.team })).filter(
          // Pedido entregue: só a divergência no recebimento (como o resumo).
          (p) =>
            !wellmix ||
            p.order.status !== "DELIVERED" ||
            isDivergenceStep(p.key),
        );
    // Booking pedido numa solicitação: a pendência do agente é a dela.
    const inBooking =
      importRole === "logistics"
        ? await (
            await import("./freight-booking")
          ).answeredInBooking(
            user,
            drafts.map((p) => p.order.id),
          )
        : new Set<string>();
    // Pedidos que já ganharam a pendência de vincular a certificadora.
    const assigningOcp = new Set<string>();
    for (const p of drafts) {
      // Pedido de amostras: a retirada fecha sozinha com os dados e as
      // caixas aprovados; a pendência é a deles (`orderShippingTasks`).
      if (p.key === "samples_picked" && p.order.sampleOrder) continue;
      if (p.key === "booking" && inBooking.has(p.order.id)) continue;
      const step = IMPORT_STEP_LABEL[p.key] ?? p.key;
      const cert = p.kind === "cert_step" || p.kind === "cert_validate";
      const validate =
        p.kind === "import_validate" || p.kind === "cert_validate";
      // Memorial ou selo sem certificadora (OCP) no pedido: a pendência é de
      // quem vincula a certificadora em Parceiros do pedido (o analista ou a
      // equipe), uma só por pedido; só ela envia os dois (dono, 14/11/2026).
      const assignOcp =
        p.kind === "cert_step" &&
        isOcpOnlyStep(p.key) &&
        p.missing === "certifier";
      if (assignOcp) {
        if (assigningOcp.has(p.order.id)) continue;
        assigningOcp.add(p.order.id);
      }
      // Selo e memorial: texto próprio, traduzido na tela.
      const seal =
        SEAL_TASK_TEXT[assignOcp ? "assign_ocp" : `${p.kind}:${p.key}`];
      // Sem analista: a pendência diz o que falta designar e onde (a
      // certificadora tem texto próprio).
      const missing =
        cert && p.missing && p.missing !== "ocp" && !assignOcp
          ? MISSING_TASK_TEXT[p.missing]
          : null;
      const values = { n: p.order.number };
      const detail = seal ? ptText(seal.detail, values) : "";
      tasks.push(
        finish(
          {
            kind: p.kind,
            title: seal
              ? ptText(seal.title, values)
              : validate
                ? `Validar ${step}: pedido #${p.order.number}`
                : `${step}: pedido #${p.order.number}`,
            detail: missing
              ? `${detail} ${ptText(missing, values)}`.trim()
              : detail,
            ...(seal
              ? {
                  text: {
                    ...seal,
                    ...(missing ? { detailExtra: missing } : {}),
                    values,
                  },
                }
              : {}),
            link: p.link ?? `/app/orders/${p.order.id}#import-flow`,
            // O pedido (uma linha por pedido na tela do passo, Pedido nas
            // Pendências; docs/FLOW_MENU.md, "Tabelas dos passos"), também na
            // Certificação (dono, 09/12/2026: sem ele, as pendências caíam em
            // "Pendências sem pedido").
            orderId: p.order.id,
            stepKey: assignOcp ? "assign" : p.key,
            dueAt: null,
            requestId: p.order.requestId,
            sinceAt: p.sinceAt ?? null,
            // Fornecedor: a etapa do caminho dele pelo passo do menu (amostra,
            // transportadora, carregamento, invoice).
            ...(supplier && !cert ? supplierPlaceOfImportKey(p.key) : {}),
            orderNumber: p.order.number,
            customerId: p.order.customerId,
            ownerUserId:
              p.ownerUserId !== undefined
                ? p.ownerUserId
                : (p.order.ownerUserId ?? null),
          },
          now,
        ),
      );
    }
  }
  // Fotos e vídeos reais (docs/SAMPLE_FLOW.md): a agência na China
  // fotografa a amostra de cada produto; o marketing aprova e ativa a venda.
  if (wellmix || user.role === "marketing_agency") {
    try {
      const { realMediaTasks } = await import("./sample-flow");
      const ptText = translator("pt");
      for (const p of await realMediaTasks(user)) {
        const values = { n: p.order.number, count: p.count };
        const title = `realMedia.task.${p.kind}.title` as DictionaryKey;
        const detail = `realMedia.task.${p.kind}.detail` as DictionaryKey;
        tasks.push(
          finish(
            {
              kind: "real_media",
              title: ptText(title, values),
              detail: ptText(detail, values),
              text: { title, detail, values },
              link: `/app/orders/${p.order.id}/real-media`,
              orderId: p.order.id,
              dueAt: null,
              sinceAt: p.sinceAt,
              requestId: p.order.requestId,
              orderNumber: p.order.number,
              customerId: p.order.customerId,
              ownerUserId: p.order.ownerUserId ?? null,
            },
            now,
          ),
        );
      }
    } catch (error) {
      const { isSchemaMissing } = await import("@/lib/db/errors");
      // Tabela nova ainda não publicada: sem estas pendências.
      if (!isSchemaMissing(error)) throw error;
    }
  }
  // Show room do Brasil (docs/SAMPLE_FLOW.md): amostras enviadas pela
  // trading ainda não conferidas no recebimento.
  if (wellmix) {
    try {
      const { showroomTasks } = await import("./sample-flow");
      const ptText = translator("pt");
      for (const { order, sinceAt } of await showroomTasks(user)) {
        const values = { n: order.number };
        tasks.push(
          finish(
            {
              kind: "showroom_receive",
              group: "showroom",
              title: ptText("showroom.task.title", values),
              detail: ptText("showroom.task.detail", values),
              text: {
                title: "showroom.task.title",
                detail: "showroom.task.detail",
                values,
              },
              link: `/app/orders/${order.id}#samples`,
              orderId: order.id,
              dueAt: null,
              sinceAt,
              requestId: order.requestId,
              orderNumber: order.number,
              customerId: order.customerId,
              ownerUserId: order.ownerUserId ?? null,
            },
            now,
          ),
        );
      }
    } catch (error) {
      const { isSchemaMissing } = await import("@/lib/db/errors");
      if (!isSchemaMissing(error)) throw error;
    }
  }
  // Qualidade no CD (mapa E19; docs/DELIVERY.md): descarga registrada e a
  // conferência da qualidade por concluir.
  if (wellmix) {
    try {
      const { qualityTasks } = await import("./receiving");
      const ptText = translator("pt");
      for (const { order, sinceAt } of await qualityTasks(user)) {
        const values = { n: order.number };
        tasks.push(
          finish(
            {
              kind: "quality_check",
              group: "quality",
              title: ptText("quality.task.title", values),
              detail: ptText("quality.task.detail", values),
              text: {
                title: "quality.task.title",
                detail: "quality.task.detail",
                values,
              },
              link: `/app/orders/${order.id}#receiving`,
              dueAt: null,
              sinceAt,
              requestId: order.requestId,
              orderId: order.id,
              orderNumber: order.number,
              customerId: order.customerId,
              ownerUserId: order.ownerUserId ?? null,
            },
            now,
          ),
        );
      }
    } catch (error) {
      const { isSchemaMissing } = await import("@/lib/db/errors");
      if (!isSchemaMissing(error)) throw error;
    }
  }
  // Lotes com divergência (mapa E21, E24 a E27; docs/RECEIVING.md): quem
  // faz o passo do lote e a Trading (ou o Agente de carga) que decide.
  if (wellmix || user.role === "supplier" || user.role === "logistics") {
    try {
      const { lotTasks } = await import("./divergence-lots");
      const ptText = translator("pt");
      for (const p of await lotTasks(user)) {
        const stepKey = `lot.step.${p.step}` as DictionaryKey;
        const values = {
          n: p.lot.number,
          order: p.order.number,
          step: ptText(stepKey),
        };
        const title = `lot.task.${p.kind}.title` as DictionaryKey;
        const detail = `lot.task.${p.kind}.detail` as DictionaryKey;
        tasks.push(
          finish(
            {
              kind: "divergence_lot",
              group: "divergence_lot",
              title: ptText(title, values),
              detail: ptText(detail, values),
              text: { title, detail, values },
              link: `/app/orders/${p.order.id}/lots/${p.lot.id}`,
              dueAt: null,
              sinceAt: p.sinceAt,
              requestId: p.order.requestId,
              orderId: p.order.id,
              orderNumber: p.order.number,
              customerId: p.order.customerId,
              ownerUserId: p.order.ownerUserId ?? null,
            },
            now,
          ),
        );
      }
    } catch (error) {
      const { isSchemaMissing } = await import("@/lib/db/errors");
      if (!isSchemaMissing(error)) throw error;
    }
  }
  // Fatura ativa em N dias (mapa R24): com os documentos do embarque
  // conferidos, o financeiro registra o faturamento até o vencimento.
  if (wellmix) {
    const { invoiceTasks } = await import("./supplier-invoice");
    const ptText = translator("pt");
    for (const p of await invoiceTasks(user)) {
      const values = { n: p.order.number, days: p.due.days };
      tasks.push(
        finish(
          {
            kind: "invoice_due",
            title: ptText("supplierInvoice.task.title", values),
            detail: ptText("supplierInvoice.task.detail", values),
            text: {
              title: "supplierInvoice.task.title",
              detail: "supplierInvoice.task.detail",
              values,
            },
            link: `/app/orders/${p.order.id}`,
            dueAt: p.due.dueAt,
            sinceAt: p.due.activeAt,
            requestId: p.order.requestId,
            orderId: p.order.id,
            orderNumber: p.order.number,
            customerId: p.order.customerId,
            ownerUserId: p.order.ownerUserId ?? null,
          },
          now,
        ),
      );
    }
  }
  // Relatório de inspeção por produto (docs/INSPECTION_SHEET.md): o
  // fornecedor preenche (ou corrige o devolvido) e a Wellmix valida.
  if (wellmix || user.role === "supplier") {
    try {
      const { inspectionSheetTasks } = await import("./inspection-sheet");
      const ptText = translator("pt");
      for (const p of await inspectionSheetTasks(user)) {
        const values = { n: p.order.number, count: p.count };
        const title = `inspectionSheet.task.${p.kind}.title` as DictionaryKey;
        const detail = `inspectionSheet.task.${p.kind}.detail` as DictionaryKey;
        tasks.push(
          finish(
            {
              kind: "import_step",
              title: ptText(title, values),
              detail: ptText(detail, values),
              text: { title, detail, values },
              link: `/app/flow/production/inspection/${p.order.id}#inspection-sheet`,
              ...(wellmix ? { needs: "inspection.validate" as const } : {}),
              stepKey: "inspection_sheet",
              dueAt: null,
              requestId: p.order.requestId,
              // Fornecedor: na etapa "Inspeção" da faixa (dono, 17/12/2026;
              // sem ela, caía fora da faixa, no grupo do embarque).
              ...(user.role === "supplier"
                ? supplierPlaceOfImportKey("inspection_sheet")
                : {}),
              orderId: p.order.id,
              orderNumber: p.order.number,
              customerId: p.order.customerId,
              ownerUserId: p.order.ownerUserId ?? null,
            },
            now,
          ),
        );
      }
      // Dados do pedido para o booking e as caixas (dono, 22/12/2026): o
      // Supplier informa ou corrige; a Wellmix valida o que foi enviado.
      const { orderShippingTasks } = await import("./shipping-progress");
      for (const p of await orderShippingTasks(user)) {
        const values = { n: p.order.number };
        const title = `orderShipping.task.${p.kind}.title` as DictionaryKey;
        const detail = `orderShipping.task.${p.kind}.detail` as DictionaryKey;
        const sample = !!p.order.sampleOrder;
        const stepKey = sample ? "samples_shipping" : "inspection_sheet";
        tasks.push(
          finish(
            {
              kind: "import_step",
              title: ptText(title, values),
              detail: ptText(detail, values),
              text: { title, detail, values },
              link: `/app/flow/production/${sample ? "sample" : "inspection"}/${p.order.id}#order-shipping`,
              ...(wellmix ? { needs: "inspection.validate" as const } : {}),
              stepKey,
              dueAt: null,
              requestId: p.order.requestId,
              ...(user.role === "supplier"
                ? supplierPlaceOfImportKey(stepKey)
                : {}),
              orderId: p.order.id,
              orderNumber: p.order.number,
              customerId: p.order.customerId,
              ownerUserId: p.order.ownerUserId ?? null,
              sinceAt: p.sinceAt,
            },
            now,
          ),
        );
      }
    } catch (error) {
      const { isSchemaMissing } = await import("@/lib/db/errors");
      // Tabela nova ainda não publicada: sem estas pendências.
      if (!isSchemaMissing(error)) throw error;
    }
  }
  // Documentos do embarque do pedido de compra (docs/SHIPPING_DOCS.md):
  // check list e packing list do fornecedor, invoice da trading e BL do
  // agente de carga (sem agente designado, da Wellmix).
  if (wellmix || user.role === "supplier" || user.role === "logistics") {
    try {
      const { shippingDocTasks } = await import("./shipping-docs");
      const ptText = translator("pt");
      for (const p of await shippingDocTasks(user)) {
        const values = { n: p.order.number };
        const title = `shippingDocs.task.${p.kind}.title` as DictionaryKey;
        const detail = (
          p.redo
            ? "shippingDocs.task.redo.detail"
            : `shippingDocs.task.${p.kind}.detail`
        ) as DictionaryKey;
        tasks.push(
          finish(
            {
              kind: "import_step",
              title: ptText(title, values),
              detail: ptText(detail, values),
              text: { title, detail, values },
              link: `/app/orders/${p.order.id}/shipping-docs#${p.kind}`,
              stepKey: `shipping_${p.kind}`,
              dueAt: null,
              requestId: p.order.requestId,
              // Fornecedor: check list e packing list no Carregamento; a
              // invoice na Invoice.
              ...(user.role === "supplier"
                ? supplierPlaceOfImportKey(`shipping_${p.kind}`)
                : {}),
              orderId: p.order.id,
              orderNumber: p.order.number,
              customerId: p.order.customerId,
              ownerUserId: p.order.ownerUserId ?? null,
            },
            now,
          ),
        );
      }
    } catch (error) {
      const { isSchemaMissing } = await import("@/lib/db/errors");
      // Tabela nova ainda não publicada: sem estas pendências.
      if (!isSchemaMissing(error)) throw error;
    }
  }
  // Artes (cartão Artes do pedido): corrigir a não conformidade (quem faz a
  // arte) e conferir a correção (quem apontou ou quem valida a arte).
  if (wellmix || agency) {
    const { artIssueTasks, readyArtTasks } = await import("./artwork");
    const ptText = translator("pt");
    const drafts = readyList
      ? // Do resumo: as não conformidades guardadas, na ordem de criação.
        await readyArtTasks(
          user,
          readyList.orders.flatMap(({ order, tasks: t }) =>
            (t.a ?? []).map((a) => ({ ...a, order })),
          ),
          { team: options.team },
        )
      : await artIssueTasks(user, { team: options.team });
    for (const a of drafts) {
      const text = ART_TASK_TEXT[a.kind];
      const missing =
        a.missing && a.missing !== "ocp" ? MISSING_TASK_TEXT[a.missing] : null;
      const values = { n: a.order.number, item: a.itemName };
      tasks.push(
        finish(
          {
            kind: a.kind,
            title: ptText(text.title, values),
            detail: [
              ptText(text.detail, values),
              missing ? ptText(missing, values) : "",
            ]
              .filter(Boolean)
              .join(" "),
            text: {
              ...text,
              ...(missing ? { detailExtra: missing } : {}),
              values,
            },
            link: a.link,
            dueAt: null,
            requestId: a.order.requestId,
            sinceAt: a.sinceAt,
            orderId: a.order.id,
            orderNumber: a.order.number,
            customerId: a.order.customerId,
            ownerUserId: a.ownerUserId,
          },
          now,
        ),
      );
    }
  }
  // Mensagens que a Wellmix deve responder (Controladoria de mensagens), no
  // prazo das Configurações, em dias úteis; o analista é a pessoa da Wellmix
  // da conversa privada (na antiga, quem escreveu por último pela Wellmix).
  if (wellmix) {
    const { wellmixMessageDebts } = await import("./message-control");
    for (const m of await wellmixMessageDebts(now)) {
      tasks.push(
        finish(
          {
            kind: "message_reply",
            title: `Responder ${m.partyName}`,
            detail: `${m.title ?? "Geral"} · ${m.lastAuthorName}: ${m.lastPreview}`,
            link: m.href,
            // Geral (sem pedido nem solicitação) e item: o link leva à conversa.
            chat:
              m.orderItemId || (!m.orderId && !m.requestId)
                ? undefined
                : {
                    orderId: m.orderId,
                    requestId: m.requestId,
                    peerUserId: m.peerUserId,
                  },
            dueAt: m.dueAt,
            customerId: m.customerId,
            ownerUserId: m.analystId,
          },
          now,
        ),
      );
    }
  }
  // Despachante: produto de solicitação aberta sem NCM (ele classifica; a
  // Wellmix também pode, na solicitação). Só o produto: sem cliente nem valor.
  if (user.role === "broker" && user.partyId) {
    const { ncmPendingRequests } = await import("./request-ncm");
    for (const request of await ncmPendingRequests()) {
      tasks.push(
        finish(
          {
            kind: "ncm_classify",
            title: `Classificar NCM: ${request.productName}`,
            detail: request.number
              ? `Solicitação nº ${request.number} · confira as sugestões e confirme o NCM`
              : "Confira as sugestões e confirme o NCM",
            text: {
              title: "tasks.ncm.title",
              detail: request.number
                ? "tasks.ncm.detail"
                : "tasks.ncm.detailNoNumber",
              values: {
                product: realName(request.productName) ?? "—",
                n: request.number ?? "",
              },
            },
            link: `/app/requests/${request.id}/ncm`,
            dueAt: request.deadline,
            sinceAt: request.createdAt,
          },
          now,
        ),
      );
    }
    // Itens de booking sem produto parecido no cadastro: um por grupo de
    // parecidos (docs/BOOKING.md, "NCM do item"). Só o produto.
    const { pendingNcmGroups } = await import("./booking-ncm");
    for (const group of await pendingNcmGroups(user)) {
      tasks.push(
        finish(
          {
            kind: "ncm_classify",
            title: `Classificar NCM: ${group.key}`,
            detail: `Itens de book sem NCM: ${group.items.length}`,
            text: {
              title: "bookingNcm.task.title",
              detail: "bookingNcm.task.detail",
              values: { group: group.key, n: group.items.length },
            },
            // Já filtrada pelo grupo de parecidos (dono, 04/12/2026).
            link: `/app/ncm-items?group=${encodeURIComponent(group.key)}`,
            dueAt: null,
            sinceAt: group.sinceAt,
          },
          now,
        ),
      );
    }
  }
  // Preço/kg que falta no NCM dos produtos já pedidos e dos itens de book
  // (dono, 28/12/2026): uma pendência só, com a tabela para preencher.
  if (user.role === "broker" && user.partyId) {
    const { missingPricesPerKg } = await import("./product-price-kg");
    const missing = await missingPricesPerKg(user);
    if (missing.length) {
      const values = { n: missing.length };
      const ptText = translator("pt");
      tasks.push(
        finish(
          {
            kind: "ncm_classify",
            title: ptText("priceKg.task.title", values),
            detail: ptText("priceKg.task.detail", values),
            text: {
              title: "priceKg.task.title",
              detail: "priceKg.task.detail",
              values,
            },
            link: "/app/ncm-items#price",
            dueAt: null,
            sinceAt: missing[0].sinceAt,
          },
          now,
        ),
      );
    }
  }
  if (supplier) await datesForSupplier(tasks);
  if (agency) await dropInReview(tasks);
  // Agência: cada pendência entra na etapa dela (filtros da tela).
  if (agency)
    for (const task of tasks) {
      const step = AGENCY_STEP_OF_KIND[task.kind];
      if (step) task.group = agencyGroup(step);
    }
  // Toda pendência tem prazo (dono, 24/12/2026): a que chegou sem ele ganha
  // o das Configurações. Pelo prazo: as mais urgentes primeiro.
  return sortTasks(await withActivityDue(tasks, now));
}

/**
 * A arte já enviada, que espera o time da agência, sai de "enviar a arte": a
 * vez é de quem valida (docs/AGENCY_POOL.md).
 */
async function dropInReview(tasks: Task[]): Promise<void> {
  const { requirementsInReview } = await import("./agency-review");
  const sent = await requirementsInReview([
    ...new Set(
      tasks.flatMap((t) =>
        t.kind === "requirement" && t.orderId ? [t.orderId] : [],
      ),
    ),
  ]);
  if (!sent.size) return;
  for (let i = tasks.length - 1; i >= 0; i--) {
    const task = tasks[i];
    if (task.kind !== "requirement" || !task.items) continue;
    const left = task.items.filter(
      (x) => !sent.has(`${task.orderId}|${x.key}`),
    );
    if (left.length === task.items.length) continue;
    if (!left.length) tasks.splice(i, 1);
    else {
      task.items = left;
      task.detail = withoutPlaceholder(left.map((x) => x.label).join(", "));
    }
  }
}

/**
 * Datas das pendências do fornecedor: quando o produto foi carregado no
 * sistema (a data da solicitação)
 * e, na assinatura, desde quando o item está com ele (o documento assinado
 * pela Wellmix).
 */
async function datesForSupplier(tasks: Task[]): Promise<void> {
  const store = getStore();
  const requestIds = [
    ...new Set(
      tasks.map((t) => t.requestId).filter((id): id is string => !!id),
    ),
  ];
  if (requestIds.length) {
    const requests = await store.list("requests", {
      filter: { id: requestIds },
    });
    for (const task of tasks) {
      if (!task.requestId) continue;
      task.loadedAt =
        requests.find((r) => r.id === task.requestId)?.createdAt ?? null;
    }
  }
  // A assinatura (o aceite do pedido de amostras não espera a Wellmix). A
  // aprovação da arte pelo fornecedor saiu (dono, 05/12/2026 e 17/12/2026).
  const waiting = tasks.filter(
    (t) =>
      t.kind === "requirement" &&
      !!t.orderId &&
      t.supplierStep === "sign" &&
      !!t.items?.some((i) => i.key === ORDER_SIGNED_SUPPLIER),
  );
  if (!waiting.length) return;
  const before = await store.list("requirements", {
    filter: {
      orderId: [...new Set(waiting.map((t) => t.orderId!))],
      key: ORDER_SIGNED_WELLMIX,
    },
  });
  for (const task of waiting) {
    const row = before.find(
      (r) => r.orderId === task.orderId && r.key === ORDER_SIGNED_WELLMIX,
    );
    if (row?.submittedAt) task.sinceAt = row.submittedAt;
  }
}

/** Passos do embarque/desembaraço (pendências saem em português, como as demais). */
const IMPORT_STEP_LABEL: Record<string, string> = {
  booking: "Booking",
  container_at_factory: "Container vazio na fábrica",
  container_empty: "Fotos e vídeos do container vazio",
  container_loaded: "Carregamento do container",
  container_sealed: "Lacre e número do container",
  container_at_port: "Container lacrado no porto",
  container_tracking: "Rastreio do container",
  samples_picked: "Retirada das amostras",
  samples_brazil: "Envio das amostras ao Brasil",
  samples_china: "Envio das amostras à agência na China",
  samples_china_received: "Amostras recebidas pela agência",
  samples_returned: "Devolução da amostra à trading",
  samples_brazil_received: "Amostras recebidas no show room",
  origin_carrier: "Transportadora na origem (EXW)",
  origin_carrier_eta: "Previsão do container na fábrica (EXW)",
  origin_costs: "Custos de origem (POP)",
  draft_bl: "Draft do BL",
  invoice_packing: "Invoice e packing list",
  invoice_signed: "Invoice assinada",
  bl: "BL",
  cargo_presence: "Presença de carga",
  numerario: "Numerário",
  numerario_paid: "Pagar numerário",
  channel: "Canal de parametrização",
  di: "DI/DUIMP e XML",
  ce_mercante: "CE Mercante",
  ci: "Comprovante de importação (CI)",
  danfe: "DANFE",
  cert_memorial: "Memorial descritivo (certificação)",
  cert_lab: "Ensaio em laboratório (laudo)",
  cert_registration: "Número de registro (certificado)",
  cert_seal: "Selo",
  cert_seal_art: "Selo aplicado na arte",
  divergence_purchasing: "Divergência: comunicar a Compras",
  divergence_supplier: "Divergência: resposta do fornecedor",
  divergence_evidence: "Divergência: evidência",
  divergence_finance: "Divergência: resultado no financeiro",
};

/** Pendências do selo de certificação (tipo da pendência + passo): título e detalhe traduzidos. */
const SEAL_TASK_TEXT: Record<
  string,
  { title: DictionaryKey; detail: DictionaryKey } | undefined
> = {
  "cert_step:cert_seal": {
    title: "tasks.seal.issue.title",
    detail: "tasks.seal.issue.detail",
  },
  "cert_step:cert_seal_art": {
    title: "tasks.seal.apply.title",
    detail: "tasks.seal.apply.detail",
  },
  "cert_validate:cert_seal_art": {
    title: "tasks.seal.validate.title",
    detail: "tasks.seal.validate.detail",
  },
  assign_ocp: {
    title: "tasks.seal.assign.title",
    detail: "tasks.seal.assign.detail",
  },
  "cert_step:cert_memorial": {
    title: "tasks.memorial.send.title",
    detail: "tasks.memorial.send.detail",
  },
  "cert_validate:cert_memorial": {
    title: "tasks.memorial.validate.title",
    detail: "tasks.memorial.validate.detail",
  },
};

/** Pendências do cartão Artes: título e detalhe traduzidos. */
const ART_TASK_TEXT: Record<
  "art_fix" | "art_review",
  { title: DictionaryKey; detail: DictionaryKey }
> = {
  art_fix: { title: "tasks.art.fix.title", detail: "tasks.art.fix.detail" },
  art_review: {
    title: "tasks.art.review.title",
    detail: "tasks.art.review.detail",
  },
};

/** Pendência sem dono certo: o que falta designar e onde (traduzido na tela). */
const MISSING_TASK_TEXT: Record<
  "pool" | "analyst" | "certifier",
  DictionaryKey
> = {
  pool: "tasks.missing.pool",
  analyst: "tasks.missing.analyst",
  certifier: "tasks.missing.certifier",
};

/*
 * Solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md): fica na etapa
 * "Responder a solicitação" enquanto a vez é dele: aberta (dizer se faz e em
 * que condições) ou com contraproposta da Wellmix esperando. O prazo é o SLA
 * da negociação. Banco sem a tabela (esquema antigo): nenhuma pendência.
 */
/** Book de produtos novos de uma TS que espera a Wellmix. */
async function demandBookTasks(now: Date): Promise<Task[]> {
  const { demandBooksPending, finalDefinitionsPending } =
    await import("./demand-book");
  const [books, finals] = await Promise.all([
    demandBooksPending(),
    finalDefinitionsPending(),
  ]);
  const finalTasks = finals.map(({ lot, request }) =>
    finish(
      {
        kind: "demand_final",
        title: `Definição final da TS nº ${request.number ?? "—"}: Supplier escolhido`,
        detail: `Book nº ${lot.number} · confira e reenvie ao cliente`,
        text: {
          title: "demandBook.task.final.title",
          detail: "demandBook.task.final.detail",
          values: { ts: request.number ?? "—", n: lot.number },
        },
        link: `/app/requests/batch/${encodeURIComponent(lot.demandKey!)}`,
        dueAt: null,
        sinceAt: lot.gpOfferClosedAt ?? lot.updatedAt,
      },
      now,
    ),
  );
  const bookTasks = books.map(({ lot, noOffer }) =>
    finish(
      {
        kind: "demand_book",
        title: noOffer
          ? `Book nº ${lot.number}: nenhum Supplier aceitou`
          : `Concluir o book nº ${lot.number} e enviar aos Suppliers`,
        detail: `${lot.fileName} · ${lot.itemCount} produto(s) novo(s)`,
        text: {
          title: noOffer
            ? "demandBook.task.noOffer.title"
            : "demandBook.task.complete.title",
          detail: "demandBook.task.complete.detail",
          values: {
            n: lot.number,
            file: lot.fileName,
            items: lot.itemCount,
          },
        },
        link: `/app/booking/lots/${lot.id}#book-gp`,
        dueAt: null,
        sinceAt: lot.gpOfferClosedAt ?? lot.createdAt,
      },
      now,
    ),
  );
  return [...bookTasks, ...finalTasks];
}

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): o aceite do Supplier
 * convidado, o book a enviar, a amostra e a inspeção a validar.
 */
async function gpBookTasks(user: User, now: Date): Promise<Task[]> {
  const { pendingGpOffersFor, gpPendingFor } = await import("./gp-book");
  const days = await activityDays();
  const out: Task[] = [];
  for (const offer of await pendingGpOffersFor(user))
    out.push(
      finish(
        {
          kind: "booking_invite",
          title:
            offer.from === "wellmix"
              ? `Dar o aceite no book nº ${offer.number}`
              : `Dar o aceite no book do GP nº ${offer.number}`,
          detail: `${offer.itemCount} item(ns): diga se faz e o preço de cada um`,
          text: {
            title:
              offer.from === "wellmix"
                ? "demandBook.task.offer.title"
                : "gpBook.task.offer.title",
            detail: "gpBook.task.offer.detail",
            values: { n: offer.number, items: offer.itemCount },
          },
          link: `/app/booking/gp/${offer.lotId}`,
          dueAt: offer.dueAt,
          supplierStep: "booking",
        },
        now,
      ),
    );
  const pending = await gpPendingFor(user);
  for (const lot of pending.preparing)
    out.push(
      finish(
        {
          kind: "booking_invite",
          title: "Enviar o book que você está preenchendo",
          detail: `${lot.itemCount} item(ns) · ${lot.fileName}`,
          text: {
            title: "gpBook.task.send.title",
            detail: "gpBook.task.send.detail",
            values: { items: lot.itemCount, file: lot.fileName },
          },
          link: `/app/booking/lots/${lot.id}`,
          dueAt: activityDueAt("partner_book_preparing", lot.createdAt, days),
          sinceAt: lot.createdAt,
          supplierStep: "booking",
        },
        now,
      ),
    );
  for (const s of pending.samplings)
    out.push(
      finish(
        {
          kind: "sampling_validate",
          title: `Validar a amostra: ${s.item}`,
          detail: `Pre-order nº ${s.requestNumber}`,
          text: {
            title: "gpBook.task.sampling.title",
            detail: "gpBook.task.sampling.detail",
            values: { item: s.item, n: s.requestNumber },
          },
          link: `/app/booking/gp/${s.lotId}#amostragem`,
          dueAt: null,
          sinceAt: s.submittedAt,
          supplierStep: "sampling",
        },
        now,
      ),
    );
  // A amostra de cada produto do pedido de amostras (dono, 20/12/2026).
  for (const r of pending.sampleReviews)
    out.push(
      finish(
        {
          kind: "sampling_validate",
          title: `Aprovar a amostra: ${r.item}`,
          detail: `Pedido de amostras #${r.orderNumber}`,
          text: {
            title: "gpBook.task.sampleReview.title",
            detail: "gpBook.task.sampleReview.detail",
            values: { item: r.item, n: r.orderNumber },
          },
          link: `/app/booking/gp/${r.lotId}#amostra-pedido`,
          dueAt: null,
          sinceAt: r.submittedAt,
          supplierStep: "sampling",
        },
        now,
      ),
    );
  for (const i of pending.inspections)
    out.push(
      finish(
        {
          kind: "import_step",
          stepKey: "inspection_sheet",
          title: `Validar o relatório de inspeção do pedido #${i.orderNumber}`,
          detail: `${i.submitted} produto(s) enviados para validar`,
          text: {
            title: "gpBook.task.inspection.title",
            detail: "gpBook.task.inspection.detail",
            values: { n: i.orderNumber, count: i.submitted },
          },
          link: `/app/orders/${i.orderId}/inspection-sheet`,
          dueAt: null,
          sinceAt: i.submittedAt,
          supplierStep: "inspection",
        },
        now,
      ),
    );
  return out;
}

async function supplierRequestTasks(user: User, now: Date): Promise<Task[]> {
  const store = getStore();
  let rows;
  try {
    rows = await store.list("supplier_requests", {
      filter: { supplierId: partyFilter(user), status: ["open", "answered"] },
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  if (!rows.length) return [];
  const { negotiationTurn, pendingProposal, supplierRequestSlaDue } =
    await import("@/lib/supplier-requests");
  const { supplierRequestSlaMinutes } =
    await import("./supplier-request-negotiation");
  const minutes = await supplierRequestSlaMinutes();
  return rows
    .filter((r) => negotiationTurn(r) === "supplier")
    .sort((a, b) => a.number - b.number)
    .map((r) => {
      const proposal = pendingProposal(r.negotiation);
      const product =
        r.item.description ??
        r.item.productName ??
        r.item.factoryItemCode ??
        "—";
      return finish(
        {
          kind: "supplier_request",
          title: `Solicitação nº ${r.number}: ${product}`,
          detail: proposal
            ? "A Wellmix enviou uma contraproposta: aceite, proponha de novo ou recuse"
            : `${r.quantity} ${r.unit} · diga se faz o item e em que condições`,
          // Traduzido na tela (o fornecedor costuma usar outro idioma).
          text: {
            title: "supplierTasks.request.title",
            detail: proposal
              ? "supplierTasks.request.counter"
              : "supplierTasks.request.detail",
            values: { n: r.number, product, qty: r.quantity, unit: r.unit },
          },
          link: `/app/supplier-requests/${r.id}`,
          dueAt: supplierRequestSlaDue(r, minutes),
          sinceAt: proposal?.at ?? r.createdAt,
          loadedAt: r.createdAt,
          supplierStep: "request",
        },
        now,
      );
    });
}

/**
 * Solicitações ao fornecedor com a vez da Wellmix (respondidas, sem
 * contraproposta esperando o fornecedor): "Decidir a resposta do
 * fornecedor", no prazo da negociação.
 */
async function supplierRequestDecideTasks(now: Date): Promise<Task[]> {
  let rows;
  try {
    rows = await getStore().list("supplier_requests", {
      filter: { status: "answered" },
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  if (!rows.length) return [];
  const { negotiationTurn, supplierRequestSlaDue } =
    await import("@/lib/supplier-requests");
  const { supplierRequestSlaMinutes } =
    await import("./supplier-request-negotiation");
  const minutes = await supplierRequestSlaMinutes();
  const ptText = translator("pt");
  return rows
    .filter((r) => negotiationTurn(r) === "wellmix")
    .sort((a, b) => a.number - b.number)
    .map((r) => {
      const product =
        r.item.description ??
        r.item.productName ??
        r.item.factoryItemCode ??
        "—";
      const values = { n: r.number, product };
      return finish(
        {
          kind: "supplier_request",
          title: ptText("turn.task.decide.title", values),
          detail: ptText("turn.task.decide.detail", values),
          text: {
            title: "turn.task.decide.title",
            detail: "turn.task.decide.detail",
            values,
          },
          link: `/app/supplier-requests/${r.id}`,
          dueAt: supplierRequestSlaDue(r, minutes),
          sinceAt: r.respondedAt ?? r.createdAt,
          ownerUserId: r.createdByUserId,
        },
        now,
      );
    });
}

/**
 * "Criar o pedido da consulta" (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
 * "Criar pedido nas Pendências"): a consulta decidida com os aprovados
 * cadastrados e a amostra aprovada (`requestOrderState` = pronta, o mesmo
 * botão "Criar pedido" da lista) que o portal não transformou em pedido
 * sozinho (`inquiry-auto-order.ts`, dono, 28/12/2026). Para quem cria o pedido da
 * consulta (`canOrderInquiry`); some quando o pedido nasce.
 */
async function inquiryOrderTasks(user: User, now: Date): Promise<Task[]> {
  const { canOrderInquiry } = await import("./inquiry-order");
  if (!canOrderInquiry(user)) return [];
  let rows;
  try {
    rows = await getStore().list("supplier_requests", {
      filter: { status: "approved" },
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const free = rows.filter((r) => !r.orderId);
  if (!free.length) return [];
  const store = getStore();
  // A consulta inteira (os decididos de outro jeito também contam).
  const batchIds = [
    ...new Set(free.map((r) => r.batchId).filter((id): id is string => !!id)),
  ];
  const all = batchIds.length
    ? await store.list("supplier_requests", { filter: { batchId: batchIds } })
    : [];
  const { groupRequests } = await import("@/lib/supplier-requests");
  const { requestDecided, requestOrderState } =
    await import("@/lib/supplier-request-closing");
  const byId = new Map(
    [...all, ...free.filter((r) => !r.batchId)].map((r) => [r.id, r]),
  );
  const groups = groupRequests([...byId.values()]).filter(
    (products) =>
      requestDecided(products) && requestOrderState(products).kind === "ready",
  );
  if (!groups.length) return [];
  const supplierIds = [
    ...new Set(groups.map((g) => g[0].supplierId).filter(Boolean)),
  ];
  const parties = supplierIds.length
    ? await store.list("parties", { filter: { id: supplierIds } })
    : [];
  const nameOf = new Map(parties.map((p) => [p.id, p.name]));
  const ptText = translator("pt");
  return groups
    .map((products) => [...products].sort((a, b) => a.number - b.number))
    .sort((a, b) => a[0].number - b[0].number)
    .map((products) => {
      const r = products[0];
      const ready = products.filter(
        (p) => p.status === "approved" && !p.orderId,
      );
      const since = ready
        .map((p) => p.decidedAt ?? p.updatedAt)
        .filter((x): x is string => !!x)
        .sort()
        .at(-1);
      const values = {
        n: r.number,
        supplier: nameOf.get(r.supplierId) ?? "—",
        items: ready.length,
      };
      return finish(
        {
          kind: "inquiry_order",
          title: ptText("inquiryOrder.task.title", values),
          detail: ptText("inquiryOrder.task.detail", values),
          text: {
            title: "inquiryOrder.task.title",
            detail: "inquiryOrder.task.detail",
            values,
          },
          link: `/app/supplier-requests/${r.id}/order`,
          dueAt: null,
          sinceAt: since ?? r.createdAt,
          loadedAt: r.createdAt,
        },
        now,
      );
    });
}

/**
 * "Montar a Solicitação de Container" (dono, 21/12/2026; docs/FREIGHT_BOOKING.md,
 * "Pendência"): um grupo da fila do Booking (Supplier, porto de origem e
 * família) com a sugestão do portal, isto é, pedidos inspecionados que já
 * fecham ao menos um container cheio (98%). Leva à tela de montar, filtrada
 * pelo grupo; some quando a solicitação é gravada.
 */
async function freightBookingTasks(user: User, now: Date): Promise<Task[]> {
  if (!isWellmix(user)) return [];
  const { readFreightBookingTasks } = await import("./freight-booking");
  const ptText = translator("pt");
  const drafts = await readFreightBookingTasks(now);
  if (!drafts.length) return [];
  const { familyIndex } = await import("./families");
  const families = await familyIndex();
  return drafts.map((d) => {
    // Fechada pelo portal sem agente: escolher o agente e enviar.
    // Devolvida pelo agente: trocar o agente ou a data.
    const title = d.declined
      ? "freightBooking.task.declined.title"
      : d.draft
        ? "freightBooking.task.agent.title"
        : "freightBooking.task.title";
    const values = {
      ...d.values,
      family: d.values.family ? families.nameOf(d.values.family) : "—",
    };
    return finish(
      {
        kind: "freight_booking",
        title: ptText(title, values),
        detail: ptText("freightBooking.task.detail", values),
        text: { title, detail: "freightBooking.task.detail", values },
        link: d.link,
        dueAt: null,
        sinceAt: d.sinceAt,
      },
      now,
    );
  });
}

/** Agente de carga: as solicitações que esperam o booking dele. */
async function freightAnswerTasks(user: User, now: Date): Promise<Task[]> {
  const { FREIGHT_BOOKING_PATH, bookingRowsFor } =
    await import("./freight-booking");
  const ptText = translator("pt");
  return (await bookingRowsFor(user, now))
    .filter((r) => r.answer === "answer")
    .map(({ booking: b, dueAt, rejected }) => {
      const title = rejected
        ? "freightBooking.task.redo.title"
        : "freightBooking.task.answer.title";
      const detail =
        b.mode === "air"
          ? "freightBooking.task.answer.detailAir"
          : "freightBooking.task.answer.detail";
      const values = {
        n: b.number,
        from: b.originPort ?? "—",
        to: b.destinationPort ?? "—",
        containers: b.containers ?? 0,
        orders: b.orderIds.length,
        date: formatDate(b.cargoReadyAt),
      };
      return finish(
        {
          kind: "freight_answer",
          title: ptText(title, values),
          detail: ptText(detail, values),
          text: { title, detail, values },
          link: `${FREIGHT_BOOKING_PATH}/${b.id}`,
          dueAt,
          sinceAt: b.sentAt,
        },
        now,
      );
    });
}

/** Diretoria de compras: as mudanças do ETD a aprovar. */
function etdChangeTasks(
  rows: Awaited<ReturnType<typeof import("./etd-change").pendingEtdChanges>>,
  now: Date,
): Task[] {
  const ptText = translator("pt");
  return rows.map(({ order, ask }) => {
    const values = {
      n: order.number,
      from: formatDate(ask.from),
      to: formatDate(ask.to),
      reason: ask.reason,
    };
    return finish(
      {
        kind: "etd_change",
        title: ptText("etdChange.task.title", values),
        detail: ptText("etdChange.task.detail", values),
        text: {
          title: "etdChange.task.title",
          detail: "etdChange.task.detail",
          values,
        },
        link: `/app/orders/${order.id}#etd`,
        orderId: order.id,
        orderNumber: order.number,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        dueAt: null,
        sinceAt: ask.at,
      },
      now,
    );
  });
}

/** Supplier: os pedidos que a Wellmix pergunta se dá para adiantar. */
async function freightAdvanceTasks(user: User, now: Date): Promise<Task[]> {
  const { advancePath, advancesFor } = await import("./freight-closing");
  const ptText = translator("pt");
  return (await advancesFor(user, { status: "pending" }))
    .filter((a) => Date.parse(a.dueAt) > now.getTime())
    .map((a) => {
      const values = {
        n: a.orderNumber,
        date: formatDate(a.requestedEtd),
      };
      return finish(
        {
          kind: "freight_advance",
          title: ptText("freightAdvance.task.title", values),
          detail: ptText("freightAdvance.task.detail", values),
          text: {
            title: "freightAdvance.task.title",
            detail: "freightAdvance.task.detail",
            values,
          },
          link: advancePath(a.orderId),
          orderId: a.orderId,
          orderNumber: a.orderNumber,
          dueAt: a.dueAt,
          sinceAt: a.createdAt,
          supplierStep: "inspection",
        },
        now,
      );
    });
}

/**
 * Supplier: a Pré-produção que espera por ele (dono, 23/12/2026), a mesma do
 * passo: a ciência do início da produção, a nova inspeção com o que falta da
 * parcial e, no pedido antigo, os dados da produção.
 */
async function preProductionTasks(user: User, now: Date): Promise<Task[]> {
  const { flowPreProductionCasesFor } = await import("./flow");
  const ptText = translator("pt");
  return (await flowPreProductionCasesFor(user)).map((c) =>
    finish(
      {
        kind: "preproduction_plan",
        title: c.text ? ptText(c.text.title, c.text.values) : c.title,
        detail: c.text?.detail
          ? ptText(c.text.detail, c.text.values)
          : c.detail,
        text: c.text,
        link: c.link,
        orderId: c.orderId,
        orderNumber: c.orderNumber,
        customerId: c.customerId,
        ownerUserId: c.ownerUserId,
        dueAt: null,
        sinceAt: c.sinceAt,
        supplierStep: "inspection",
      },
      now,
    ),
  );
}

/**
 * Amostragem das solicitações aprovadas (docs/SUPPLIER_SAMPLING.md): ao
 * fornecedor, enviar (pendente ou reprovada); à Wellmix, validar a enviada.
 */
async function samplingTasks(
  user: User,
  supplier: boolean,
  now: Date,
): Promise<Task[]> {
  let rows;
  try {
    rows = await getStore().list("supplier_requests", {
      filter: supplier
        ? { supplierId: partyFilter(user), status: "approved" }
        : { status: "approved" },
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  const { samplingDueAt, samplingOf, samplingTurn } =
    await import("@/lib/supplier-request-sampling");
  const { samplingSlaDays } = await import("./supplier-request-sampling");
  const days = await samplingSlaDays();
  const out: Task[] = [];
  for (const r of rows.sort((a, b) => a.number - b.number)) {
    const s = samplingOf(r);
    if (samplingTurn(s) !== (supplier ? "supplier" : "wellmix") || !s) continue;
    const product =
      r.item.description ?? r.item.productName ?? r.item.factoryItemCode ?? "—";
    const link = `/app/supplier-requests/${r.id}?view=item#amostragem`;
    out.push(
      supplier
        ? finish(
            {
              kind: "sampling",
              title: `Amostragem da solicitação nº ${r.number}: ${product}`,
              detail:
                s.status === "rejected"
                  ? "A Wellmix reprovou a amostra: envie de novo"
                  : "Envie fotos e vídeos de uma amostra do item",
              text: {
                title: "supplierTasks.sampling.title",
                detail:
                  s.status === "rejected"
                    ? "supplierTasks.sampling.rejected"
                    : "supplierTasks.sampling.detail",
                values: { n: r.number, product },
              },
              link,
              dueAt: samplingDueAt(s, days),
              sinceAt: s.reviewedAt ?? s.openedAt,
              loadedAt: r.createdAt,
              supplierStep: "sampling",
            },
            now,
          )
        : finish(
            {
              kind: "sampling_validate",
              title: `Validar a amostragem: solicitação nº ${r.number}`,
              detail: product,
              link,
              dueAt: null,
              sinceAt: s.submittedAt ?? null,
            },
            now,
          ),
    );
  }
  return out;
}

export function isInvolved(user: User, order: Order): boolean {
  if (isWellmix(user)) return true;
  // Cliente: só o login solicitante (mesma regra de canViewOrder).
  if (user.role === "customer")
    return (
      ownsParty(user, order.customerId) &&
      ownsRequester(user, order.requestedByUserId)
    );
  const field = ROLE_PARTY_FIELD[user.role];
  // Login sem empresa não casa com pedido que ainda não tem esse parceiro.
  if (!field || !user.partyId) return false;
  return ownsParty(user, order[field]);
}
