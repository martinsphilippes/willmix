import type { DictionaryKey } from "@/i18n/dictionaries";
import type { StageKey } from "@/lib/db/schema";
import {
  flowStepOfImportKey,
  flowStepsOf,
  requirementStepOfKey,
  stepId,
  type FlowBlock,
} from "@/lib/flow";
import {
  baseKeyOf,
  isCertificateKey,
  laneTurnRole,
} from "@/lib/purchase-lanes";

/*
 * Marcos do pedido (dono, 14/11/2026; fase 2 do plano, docs/MILESTONES.md):
 * 16 marcos na ordem do mapa do processo (docs/MAPA_PROCESSO.md), cada um
 * juntando os passos do menu lateral (que já seguem o mapa) e, por eles, as
 * subtarefas que o pedido já tem (itens, passos do embarque, produção,
 * recebimento). A situação do marco sai das subtarefas e das dependências do
 * mapa: concluído, liberado (em andamento), aguardando outro marco, ou não se
 * aplica. Regra pura: sem banco, sem tela.
 */

/*
 * Contrato antes da Embalagem (dono, 17/12/2026; docs/FLOW_MENU.md, "Contrato
 * antes da Embalagem"): no pedido de compra, com o pedido feito vem o
 * contrato; assinado, correm juntos o sinal e a Embalagem; com a Embalagem
 * pronta, o Artwork pronto (a agência sobe o artwork, sem validação da
 * Wellmix); baixado pelo Supplier e pago o sinal, a Pré-produção. A ordem
 * dos marcos segue essa sequência (a de antes fica em
 * `LEGACY_MILESTONE_ORDER`, para o pedido clássico e a carga do Sankhya).
 */
export const MILESTONE_KEYS = [
  "new-order",
  "contract",
  "certification",
  "art-material",
  "down-payment",
  "art",
  "pre-production",
  "inspection",
  "samples",
  "production",
  "booking",
  "loading",
  "shipment",
  "customs",
  "invoice-transport",
  "delivery",
] as const;
export type MilestoneKey = (typeof MILESTONE_KEYS)[number];

/**
 * Quem é informado quando o marco conclui (coluna "Informado" do RACI,
 * docs/MILESTONES.md; fase 4c). Cada persona do mapa vira um alvo que existe
 * no sistema:
 *
 * - funções da equipe (Equipe → Funções e acessos): `buyer` (Comprador),
 *   `finance` (Financeiro), `planner` (Planner), `product_manager` (GP),
 *   `designer` (Marketing), `comex_internal` (Comex interno);
 * - `sales` (Vendas): quem tem "Avisar Vendas do pedido de compra"
 *   (`purchaseOrder.salesNotice`), a mesma ação do aviso do pedido gerado;
 * - `owner` (Dono): os administradores;
 * - parceiros do pedido (só com a empresa definida): `supplier` (Fornecedor;
 *   Trading é o fornecedor do pedido), `agency` (Agência), `ocp` (OCP),
 *   `logistics` (Agente de carga);
 * - `customer` (Cliente): só o login solicitante (`requesterTarget`).
 */
export const MILESTONE_INFORMED = [
  "buyer",
  "finance",
  "planner",
  "product_manager",
  "designer",
  "comex_internal",
  "sales",
  "owner",
  "supplier",
  "agency",
  "ocp",
  "logistics",
  "customer",
] as const;
export type MilestoneInformed = (typeof MILESTONE_INFORMED)[number];

export interface MilestoneDef {
  key: MilestoneKey;
  /** Bloco do mapa (o mesmo do menu lateral). */
  block: FlowBlock;
  /** Passos do menu (`bloco/passo`) cujas subtarefas o marco junta. */
  steps: string[];
  /** Marcos que precisam estar concluídos antes (o mapa). */
  deps: MilestoneKey[];
  /** Passos do mapa que o marco cobre (docs/MAPA_PROCESSO.md). */
  map: string[];
  /** Informados (I) quando o marco conclui (fase 4c). */
  informed: MilestoneInformed[];
}

const m = (
  key: MilestoneKey,
  block: FlowBlock,
  steps: string[],
  deps: MilestoneKey[],
  map: string[],
): MilestoneDef => ({
  key,
  block,
  steps,
  deps,
  map,
  informed: INFORMED[key],
});

/**
 * Informados de cada marco, pela tabela "Os 16 marcos" (docs/MILESTONES.md).
 * Desembaraço: o Dono só é informado do canal cinza ou vermelho, que já tem
 * aviso próprio (o pedido pausa; docs/DELIVERY.md), então o marco não avisa
 * ninguém ao concluir.
 */
const INFORMED: Record<MilestoneKey, MilestoneInformed[]> = {
  "new-order": ["sales", "finance", "supplier"],
  certification: ["comex_internal", "buyer"],
  "art-material": ["agency"],
  art: ["supplier", "ocp", "buyer"],
  contract: ["owner", "finance", "supplier", "designer"],
  "down-payment": ["owner", "supplier"],
  "pre-production": ["buyer", "sales"],
  inspection: ["product_manager"],
  samples: ["customer", "sales"],
  production: ["buyer", "sales"],
  booking: ["logistics", "finance"],
  loading: ["comex_internal", "owner"],
  shipment: ["planner", "sales"],
  customs: [],
  "invoice-transport": ["customer", "sales"],
  delivery: ["customer"],
};

/**
 * Os 16 marcos, na ordem definida pelo dono (14/11/2026), com as
 * dependências do mapa (sempre para trás).
 */
export const MILESTONES: MilestoneDef[] = [
  // Pedido.
  m(
    "new-order",
    "order",
    ["order/orders", "registry/products"],
    [],
    ["P1", "P2", "P3", "P9", "P14", "P16"],
  ),
  m(
    "contract",
    "order",
    ["order/contract"],
    ["new-order", "certification", "art"],
    ["P10", "P17", "P11"],
  ),
  m(
    "certification",
    "order",
    ["order/certification"],
    // As três frentes começam juntas com o pedido gerado, em paralelo com o
    // cadastro (docs/PURCHASE_ORDER.md, 1a); só o Contrato espera todas.
    [],
    ["P6", "P8", "P15"],
  ),
  m("art-material", "order", ["order/art-material"], [], ["P4"]),
  m(
    "down-payment",
    "order",
    // O passo Sinal do bloco Pedido (dono, 18/12/2026) é o passo do marco
    // no bloco (`milestoneHomeStep`); os itens seguem gravados no Financeiro.
    ["finance/finance", "order/down-payment"],
    ["contract"],
    ["P12?", "P12"],
  ),
  // A arte de cada produto começa com o die cut dele (dono, 05/12/2026),
  // não com o Material de arte do pedido inteiro: a ordem fica na raia
  // (`prerequisitesOf`), e o marco Arte anda junto com o Material de arte.
  m("art", "order", ["order/art"], [], ["P5", "P5?", "P7?", "P7"]),
  // Produção.
  m(
    "pre-production",
    "production",
    ["production/pre-production"],
    ["down-payment"],
    ["R1"],
  ),
  m(
    "inspection",
    "production",
    ["production/inspection"],
    ["pre-production"],
    ["R3", "R4?", "R10", "R11"],
  ),
  m(
    "samples",
    "production",
    ["production/sample"],
    ["inspection"],
    ["R12", "R13", "R14", "R15", "R5", "R16"],
  ),
  // A inspeção concluída vai à Produção e ao Booking ao mesmo tempo (dono,
  // 23/12/2026); a Produção fecha com a mercadoria carregada no container.
  m(
    "production",
    "production",
    ["production/production"],
    ["inspection"],
    ["R1"],
  ),
  m(
    "booking",
    "production",
    // O Booking vem primeiro: é o passo do marco (`milestoneHomeStep`).
    ["production/booking", "production/booking-selection"],
    ["inspection"],
    ["R8", "R17?", "R17", "R18", "R19"],
  ),
  m(
    "loading",
    "production",
    ["production/loading", "production/cargo-docs"],
    ["booking"],
    ["R20", "R7", "R21", "R22", "R22?", "R23", "R23?", "R24", "R25"],
  ),
  m(
    "shipment",
    "production",
    ["production/shipment"],
    ["loading"],
    ["R26", "R27"],
  ),
  // Entrega.
  m(
    "customs",
    "delivery",
    ["delivery/lpco", "delivery/cargo-presence", "delivery/channel"],
    ["shipment"],
    ["E5", "E5?", "E6", "E7", "E7?", "E11"],
  ),
  m(
    "invoice-transport",
    "delivery",
    ["delivery/invoice", "delivery/logistics"],
    ["customs"],
    ["E12?", "E13", "E14", "E15", "E16"],
  ),
  m(
    "delivery",
    "delivery",
    ["delivery/delivery", "delivery/storage", "delivery/return"],
    ["invoice-transport"],
    [
      "E17?",
      "E9",
      "E18",
      "E19",
      "E20",
      "E19?",
      "E21",
      "E22",
      // Os 4 últimos da Entrega (nomes do dono, 14/11/2026).
      "E24",
      "E25",
      "E26",
      "E27",
    ],
  ),
];

/** A ordem dos marcos antes de 17/12/2026 (pedido clássico, carga do Sankhya). */
export const LEGACY_MILESTONE_ORDER: readonly MilestoneKey[] = [
  "new-order",
  "certification",
  "art-material",
  "art",
  "contract",
  "down-payment",
  ...MILESTONE_KEYS.slice(MILESTONE_KEYS.indexOf("pre-production")),
];

/**
 * Dependências no pedido de compra (dono, 17/12/2026): o contrato logo com o
 * pedido feito; o sinal e a Embalagem depois do contrato; o Artwork pronto
 * depois da Embalagem e do certificado (`certificateHoldsArt`); a
 * Pré-produção com o sinal pago e o artwork baixado pelo Supplier (o item `art_downloaded`, do marco Artwork pronto), e com o
 * cadastro e a certificação, que antes seguravam o contrato.
 */
const CONTRACT_FIRST_DEPS: Partial<Record<MilestoneKey, MilestoneKey[]>> = {
  contract: [],
  "art-material": ["contract"],
  "down-payment": ["contract"],
  art: ["art-material"],
  "pre-production": ["new-order", "certification", "art", "down-payment"],
};

/**
 * Amostra emergencial (dono, 18/12/2026): contrato com as duas assinaturas,
 * depois o sinal; com o sinal pago, abre a etapa Amostras (o envio ao show
 * room ou à agência); o Booking, com a amostra validada
 * (`sampleHoldsBooking`; dono, 24/12/2026). Embalagem,
 * arte, certificação, pré-produção e inspeção nascem concluídas
 * (`startUrgentSample`); a produção conclui com o sinal.
 */
const URGENT_SAMPLE_DEPS: Partial<Record<MilestoneKey, MilestoneKey[]>> = {
  "pre-production": ["down-payment"],
  inspection: ["down-payment"],
  production: ["down-payment"],
  samples: ["down-payment"],
  booking: ["down-payment"],
};

/**
 * Amostra normal liberada (dono, 23/12/2026): a primeira inspeção aprovada de
 * uma entrega do mesmo Master control abre o passo Amostra
 * (`orders.sampleReleasedAt`) e encerra a Pré-produção e a Inspeção da
 * amostra (`closeReleasedSample`), como na emergencial; o Booking espera a
 * amostra validada (`sampleHoldsBooking`), sem passar pela Produção
 * (`passesProduction`).
 */
const RELEASED_SAMPLE_DEPS: Partial<Record<MilestoneKey, MilestoneKey[]>> = {
  "pre-production": ["down-payment"],
  inspection: ["down-payment"],
  production: ["down-payment"],
  samples: ["down-payment"],
  booking: ["down-payment"],
};

/**
 * Ordem das dependências do pedido: `false` a de sempre, `true` a do pedido
 * de compra (contrato antes da Embalagem), `"urgent"` a da amostra
 * emergencial (a do pedido de compra com `URGENT_SAMPLE_DEPS` por cima),
 * `"sample"` a da amostra normal liberada (`RELEASED_SAMPLE_DEPS`).
 */
export type DepsMode = boolean | "urgent" | "sample";

/** O pedido segue a ordem nova (contrato antes da Embalagem)? Pedido de compra. */
export const contractFirst = (order: {
  flow?: string | null;
  sampleUrgent?: boolean | null;
  sampleReleasedAt?: string | null;
}): DepsMode =>
  order.flow === "supplier_request"
    ? order.sampleUrgent
      ? "urgent"
      : order.sampleReleasedAt
        ? "sample"
        : true
    : false;

/** Dependências do marco: as do pedido de compra ou as de sempre. */
export function depsOf(
  key: MilestoneKey,
  first: DepsMode = false,
): MilestoneKey[] {
  const def = MILESTONES.find((d) => d.key === key)!;
  return (
    (first === "urgent" ? URGENT_SAMPLE_DEPS[key] : undefined) ??
    (first === "sample" ? RELEASED_SAMPLE_DEPS[key] : undefined) ??
    (first ? CONTRACT_FIRST_DEPS[key] : undefined) ??
    def.deps
  );
}

/**
 * O Booking do pedido de amostras espera a amostra validada (dono,
 * 24/12/2026): o item `samples_picked` do marco Amostras, que fecha com todos
 * os produtos, os dados e as caixas aprovados. O resto do marco (os
 * recebimentos, as fotos reais) vem depois do embarque e não segura.
 */
const sampleHoldsBooking = (
  key: MilestoneKey,
  first: DepsMode,
  samples: readonly Subtask[] | undefined,
): boolean =>
  key === "booking" &&
  (first === "urgent" || first === "sample") &&
  !!samples?.some((s) => s.key === "samples_picked" && !s.done);

/**
 * O Artwork espera o certificado de cada produto que precisa dele (dono,
 * 02/01/2027). Só o certificado: o resto do marco Certificação (a aprovação
 * do GP, a arte com o selo, que a própria agência faz) não segura, senão um
 * marco esperaria o outro.
 */
const certificateHoldsArt = (
  key: MilestoneKey,
  certification: readonly Subtask[] | undefined,
): boolean =>
  key === "art" &&
  !!certification?.some((s) => isCertificateKey(s.key) && !s.done);

const BY_STEP = new Map<string, MilestoneKey>();
for (const def of MILESTONES)
  for (const s of def.steps) BY_STEP.set(s, def.key);

/** Marco de um passo do menu (`bloco/passo`); nulo fora dos marcos. */
export const milestoneOfStep = (step: string): MilestoneKey | null =>
  BY_STEP.get(step) ?? null;

/** Etapa antiga → marco, para o item que nenhum passo do menu reclama. */
const STAGE_MILESTONE: Partial<Record<string, MilestoneKey>> = {
  ORDER_CREATED: "new-order",
  PREPARATION: "new-order",
  PACKAGING: "contract",
  SUPPLIER_PAYMENT: "down-payment",
  INSPECTION: "inspection",
  SHIPPING: "shipment",
  CUSTOMS: "customs",
  TRANSPORT: "invoice-transport",
  DELIVERED: "delivery",
  CLOSED: "delivery",
};

/**
 * Marco de um item do pedido (fase 3, tela do pedido): pelo passo do menu do
 * item (`flowStepsOf`), o mesmo das subtarefas; sem passo nos marcos, pela
 * etapa dele.
 */
export function milestoneOfRequirement(
  stageKey: string,
  key: string,
): MilestoneKey | null {
  for (const step of flowStepsOf({
    kind: "requirement",
    stageKey,
    items: [{ key }],
  })) {
    const found = milestoneOfStep(stepId(step));
    if (found) return found;
  }
  return STAGE_MILESTONE[stageKey] ?? null;
}

/** Marco de um passo do embarque, da certificação, das amostras ou da origem. */
export function milestoneOfImportKey(key: string): MilestoneKey | null {
  const step = flowStepOfImportKey(key);
  return step ? milestoneOfStep(stepId(step)) : null;
}

export const milestoneLabelKey = (key: MilestoneKey) =>
  `milestone.${key}` as DictionaryKey;

/** Subtarefa do pedido, já com o passo do menu dela. */
export interface Subtask {
  /** Passo do menu (`bloco/passo`). */
  step: string;
  /** Identificação (chave do item ou do passo do embarque). */
  key: string;
  done: boolean;
  /** Prazo da subtarefa, se tiver. */
  dueAt?: string | null;
  /**
   * Fase 5d: item opcional do pedido (`required: false`) ou da etapa fora do
   * fluxo. Conta no andamento, mas não segura os marcos seguintes: o marco
   * libera os que dependem dele quando todas as obrigatórias estão feitas.
   */
  optional?: boolean;
}

export type MilestoneState = "done" | "active" | "waiting" | "na";

export interface MilestoneView {
  key: MilestoneKey;
  block: FlowBlock;
  state: MilestoneState;
  /** Marco que falta concluir antes (no "aguardando"). */
  waitingFor: MilestoneKey | null;
  total: number;
  done: number;
  percent: number;
  subtasks: Subtask[];
  /** Prazo mais antigo das subtarefas abertas (atraso). */
  dueAt: string | null;
}

/**
 * Situação de cada marco do pedido: concluído (todas as subtarefas feitas),
 * aguardando (falta concluir um marco anterior), liberado (em andamento) ou
 * não se aplica (sem subtarefa, ex.: certificação numa linha que não exige).
 * Marco que não se aplica conta como concluído para os seguintes.
 */
export function orderMilestones(
  subtasks: Subtask[],
  /** Situação do pedido: encerrado conclui tudo; cancelado não se aplica. */
  status?: string,
  /** Pedido de compra: o contrato antes da Embalagem (`contractFirst`). */
  first: DepsMode = false,
): MilestoneView[] {
  const groups = new Map<MilestoneKey, Subtask[]>();
  for (const s of subtasks) {
    const key = milestoneOfStep(s.step);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const out = new Map<MilestoneKey, MilestoneView>();
  const defs = new Map(MILESTONES.map((d) => [d.key, d]));
  // Todas as subtarefas obrigatórias feitas (fase 5d: o opcional não segura).
  const cleared = new Map<MilestoneKey, boolean>();
  // Concluído para os seguintes: feito; ou que não se aplica, ou com as
  // obrigatórias feitas, e com as dependências dele concluídas (o marco que
  // não se aplica é transparente).
  const finished = (key: MilestoneKey): boolean => {
    const v = out.get(key);
    if (!v) return true;
    if (v.state === "done") return true;
    if (v.state !== "na" && !cleared.get(key)) return false;
    return depsOf(key, first).every(finished);
  };
  // O primeiro marco não concluído na corrente de dependências.
  const blocker = (key: MilestoneKey): MilestoneKey | null => {
    for (const d of depsOf(key, first)) {
      if (finished(d)) continue;
      // Transparente (sem aplicação, ou só com opcionais abertos): quem
      // segura é o marco antes dele.
      return out.get(d)?.state === "na" || cleared.get(d)
        ? (blocker(d) ?? d)
        : d;
    }
    return null;
  };
  // Na ordem das dependências (o marco depois dos que ele espera).
  const order = first ? MILESTONE_KEYS : LEGACY_MILESTONE_ORDER;
  for (const def of order.map((k) => defs.get(k)!)) {
    const list = groups.get(def.key) ?? [];
    const done = list.filter((s) => s.done).length;
    // Fase 5d: concluído com todas as obrigatórias feitas (o opcional
    // aberto, como o BL que chega depois do embarque, não segura); marco só
    // com opcionais, com todas feitas.
    const complete = list.some((s) => !s.optional)
      ? list.every((s) => s.done || s.optional)
      : done === list.length;
    cleared.set(def.key, complete);
    const open = list
      .filter((s) => !s.done && s.dueAt)
      .map((s) => s.dueAt!)
      .sort();
    const waitingFor =
      blocker(def.key) ??
      (sampleHoldsBooking(def.key, first, groups.get("samples"))
        ? "samples"
        : certificateHoldsArt(def.key, groups.get("certification"))
          ? "certification"
          : null);
    const state: MilestoneState =
      !list.length || status === "CANCELLED"
        ? "na"
        : complete || status === "CLOSED"
          ? "done"
          : waitingFor
            ? "waiting"
            : "active";
    out.set(def.key, {
      key: def.key,
      block: def.block,
      state,
      waitingFor: state === "waiting" ? waitingFor : null,
      total: list.length,
      done,
      percent: list.length ? Math.round((done / list.length) * 100) : 0,
      subtasks: list,
      dueAt: open[0] ?? null,
    });
  }
  return MILESTONES.map((d) => out.get(d.key)!);
}

/*
 * Fase 4a (docs/MILESTONES.md, "Telas que leem os marcos"): as listas e os
 * painéis mostram o marco atual do pedido no lugar da etapa antiga.
 */

/** Número do marco (1 a 16, na ordem do dono). */
export const milestoneNumber = (key: MilestoneKey) =>
  MILESTONE_KEYS.indexOf(key) + 1;

/**
 * Marco de uma situação do pedido (etapa antiga, `orders.status`): para o
 * resumo de formato antigo e as telas que não têm os marcos à mão. Cancelado
 * (ou situação desconhecida): nulo.
 */
export const milestoneOfStatus = (
  status: string | null | undefined,
): MilestoneKey | null => (status ? (STAGE_MILESTONE[status] ?? null) : null);

/**
 * Marco de itens de uma etapa (lembretes e SLA, fase 4c): o dos itens (o
 * primeiro na ordem dos 16, `milestoneOfRequirement`); sem item nos marcos,
 * o da etapa (`milestoneOfStatus`).
 */
export function milestoneOfItems(
  stageKey: string,
  itemKeys: readonly string[],
): MilestoneKey | null {
  let best: MilestoneKey | null = null;
  for (const key of itemKeys) {
    const found = milestoneOfRequirement(stageKey, key);
    if (found && (!best || milestoneRank(found) < milestoneRank(best)))
      best = found;
  }
  return best ?? milestoneOfStatus(stageKey);
}

type MilestoneLike = Pick<MilestoneView, "key" | "state">;

/** Os marcos em andamento (podem correr em paralelo), na ordem do dono. */
export function activeMilestones(
  views: readonly MilestoneLike[],
): MilestoneKey[] {
  const active = new Set(
    views.filter((v) => v.state === "active").map((v) => v.key),
  );
  return MILESTONE_KEYS.filter((k) => active.has(k));
}

/**
 * O marco atual do pedido (a manchete das listas): o primeiro em andamento,
 * na ordem do dono; sem nenhum, o primeiro aguardando; tudo concluído (ou sem
 * aplicação), "Entrega e recebimento" (encerrado) ou, sem esse marco (o
 * Master control), o último concluído. Pedido cancelado, ou sem
 * nenhum marco que se aplique (e não encerrado): nulo.
 *
 * A Produção corre junto com o Booking e o Carregamento (dono, 23/12/2026):
 * a manchete é a do marco que faz o pedido andar.
 */
export function currentMilestone(
  views: readonly MilestoneLike[],
  status?: string | null,
): MilestoneKey | null {
  if (status === "CANCELLED") return null;
  const state = new Map(views.map((v) => [v.key, v.state]));
  const first = (s: MilestoneState) => {
    const found = MILESTONE_KEYS.filter((k) => state.get(k) === s);
    return found.find((k) => k !== "production") ?? found[0] ?? null;
  };
  const found = first("active") ?? first("waiting");
  if (found) return found;
  if (status === "CLOSED") return "delivery";
  const done = MILESTONE_KEYS.filter((k) => state.get(k) === "done");
  if (!done.length) return null;
  // O Master control pronto não tem Entrega e recebimento (é das entregas):
  // fica no último marco dele.
  return state.get("delivery") === "na" ? done[done.length - 1] : "delivery";
}

/**
 * Marco no resumo do pedido (`order_summaries.facts.m`, docs/RESUMOS.md):
 * chave, situação, feitas, total e prazo da subtarefa aberta mais antiga.
 */
export interface CompactMilestone {
  k: MilestoneKey;
  s: MilestoneState;
  d: number;
  t: number;
  due?: string;
  /** Travado (fase 5e: a linha gravada em "blocked", ex.: divergência na inspeção). */
  b?: 1;
}

/** Os marcos no formato curto do resumo. */
export const compactMilestones = (
  views: readonly MilestoneView[],
  /** Marcos travados (linhas gravadas em "blocked"). */
  blocked?: ReadonlySet<string>,
): CompactMilestone[] =>
  views.map((v) => ({
    k: v.key,
    s: v.state,
    d: v.done,
    t: v.total,
    ...(v.dueAt ? { due: v.dueAt } : {}),
    ...(v.state === "active" && blocked?.has(v.key) ? { b: 1 as const } : {}),
  }));

/**
 * Marco atual pelo resumo; resumo sem `m` (formato antigo até a
 * reconstrução) ou sem marco que se aplique, pela situação do pedido
 * (`milestoneOfStatus`). Cancelado: nulo.
 */
export function milestoneOfFacts(
  m: readonly CompactMilestone[] | null | undefined,
  status: string | null | undefined,
): MilestoneKey | null {
  if (status === "CANCELLED") return null;
  const found = m?.length
    ? currentMilestone(
        m.map((x) => ({ key: x.k, state: x.s })),
        status,
      )
    : null;
  return found ?? milestoneOfStatus(status);
}

/** Texto "N. Marco" para listas, filtros e cabeçalhos. */
export const milestoneTitle = (
  t: (key: DictionaryKey) => string,
  key: MilestoneKey,
) => `${milestoneNumber(key)}. ${t(milestoneLabelKey(key))}`;

/**
 * Texto da situação do pedido pelo marco (listas sem os marcos à mão):
 * "N. Marco" pelo resumo (`m`) ou pela situação; cancelado ou situação sem
 * marco, o nome antigo (`stage.<situação>`).
 */
export function orderMilestoneText(
  t: (key: DictionaryKey) => string,
  status: string,
  m?: readonly CompactMilestone[] | null,
): string {
  const key = milestoneOfFacts(m, status);
  return key ? milestoneTitle(t, key) : t(`stage.${status}` as DictionaryKey);
}

/** Ordem de um marco (0 a 15); sem marco, depois de todos. */
export const milestoneRank = (key: MilestoneKey | null | undefined) =>
  key ? MILESTONE_KEYS.indexOf(key) : MILESTONE_KEYS.length;

/**
 * Marcos que acabaram de concluir (fase 4c, aviso aos informados): estavam
 * no resumo anterior e não concluídos, e agora concluíram com todas as
 * subtarefas feitas. Sem resumo anterior (pedido novo, formato antigo):
 * nenhum. O "concluído" só pela situação do pedido (encerrado conclui tudo)
 * não conta, para o encerramento não disparar um aviso por marco.
 */
export function newlyDoneMilestones(
  previous: readonly CompactMilestone[] | null | undefined,
  next: readonly CompactMilestone[] | null | undefined,
): MilestoneKey[] {
  if (!previous?.length || !next?.length) return [];
  const before = new Map(previous.map((x) => [x.k, x]));
  return next
    .filter((x) => {
      const old = before.get(x.k);
      return (
        !!old && old.s !== "done" && x.s === "done" && x.t > 0 && x.d === x.t
      );
    })
    .map((x) => x.k);
}

/**
 * Marcos que acabaram de começar (fase 4d, eventos das regras de processo,
 * `milestone:<marco>:start`): estavam no resumo anterior fora do "em
 * andamento" (aguardando, sem aplicação ou concluído e reaberto) e agora
 * estão em andamento. Sem resumo anterior (pedido novo, formato antigo):
 * nenhum, como em `newlyDoneMilestones`.
 */
export function newlyStartedMilestones(
  previous: readonly CompactMilestone[] | null | undefined,
  next: readonly CompactMilestone[] | null | undefined,
): MilestoneKey[] {
  if (!previous?.length || !next?.length) return [];
  const before = new Map(previous.map((x) => [x.k, x]));
  return next
    .filter((x) => {
      const old = before.get(x.k);
      return !!old && old.s !== "active" && x.s === "active";
    })
    .map((x) => x.k);
}

/** Marcos de um bloco do mapa, na ordem dos 16. */
export const milestonesOfBlock = (block: FlowBlock): MilestoneKey[] =>
  MILESTONES.filter((d) => d.block === block).map((d) => d.key);

/** Blocos que têm marcos (Pedido, Produção, Entrega), na ordem do mapa. */
export const MILESTONE_BLOCKS: FlowBlock[] = [
  ...new Set(MILESTONES.map((d) => d.block)),
];

/*
 * Fase 5 (docs/MILESTONES.md, "Fase 5: plano e andamento"): o motor passa a
 * andar pelos marcos. 5a/5b gravam, em sombra, o passo e o marco de cada
 * item (`requirements.step`/`milestoneKey`) e os marcos do pedido
 * (`order_milestones`, `orders.milestoneKey`).
 */

/**
 * Passo do menu e marco de um item do pedido, para gravar na criação e na
 * migração: o passo é o de `flowStepsOf` (um item tem no máximo um), o marco
 * é o de `milestoneOfRequirement` (pelo passo; sem passo nos marcos, pela
 * etapa).
 */
export function requirementFlowFields(
  stageKey: string,
  key: string,
): { step: string | null; milestoneKey: MilestoneKey | null } {
  const [step] = flowStepsOf({
    kind: "requirement",
    stageKey,
    items: [{ key }],
  });
  return {
    step: step ? stepId(step) : null,
    milestoneKey: milestoneOfRequirement(stageKey, key),
  };
}

/** Etapas antigas de cada marco (o inverso do de-para etapa → marco). */
export const MILESTONE_STAGES: Record<MilestoneKey, string[]> = (() => {
  const out = Object.fromEntries(
    MILESTONE_KEYS.map((k) => [k, [] as string[]]),
  ) as Record<MilestoneKey, string[]>;
  for (const [stage, key] of Object.entries(STAGE_MILESTONE))
    if (key) out[key].push(stage);
  return out;
})();

/**
 * Prazo de cada marco em dias, tirado do prazo das etapas
 * (`settings.stageDueDays`) enquanto `settings.milestoneDueDays` não foi
 * gravado: a soma das etapas que caem no marco (Pedido criado + Preparação →
 * Pedido novo; Entregue + Encerrado → Entrega e recebimento). Marco sem etapa
 * antiga (Certificação, artes, pré-produção, amostras, produção, booking,
 * carregamento): 1 dia (24 h), padrão definido pelo dono em 15/11/2026 para o
 * marco sem prazo claro, até ele gravar outro valor.
 */
export const DEFAULT_MILESTONE_DUE_DAYS = 1;

export function milestoneDueDaysFromStages(
  stageDueDays: Record<string, number | null | undefined>,
): Record<MilestoneKey, number | null> {
  const out = {} as Record<MilestoneKey, number | null>;
  for (const key of MILESTONE_KEYS) {
    const stages = MILESTONE_STAGES[key];
    const days = stages
      .map((s) => stageDueDays[s])
      .filter((d): d is number => typeof d === "number" && Number.isFinite(d));
    out[key] = days.length
      ? days.reduce((a, b) => a + b, 0)
      : DEFAULT_MILESTONE_DUE_DAYS;
  }
  return out;
}

/** Marco gravado (linha de `order_milestones`) ou calculado (visão, `facts.m`). */
export interface MilestoneProgressLike {
  key: string;
  /** Linha gravada: "active", "blocked" ou "done". */
  status?: string | null;
  /** Visão calculada: "active", "done", "waiting" ou "na". */
  state?: string | null;
}

/**
 * O pedido já chegou ao marco `from` (fase 5e, no lugar das listas de
 * situações antigas, ex.: "da Inspeção em diante")? Algum marco do `from`
 * em diante começou (em andamento, travado ou concluído). Encerrado: sim;
 * cancelado: não. Sem marcos (pedido ainda não sincronizado, só nos
 * testes e nos dados de antes da migração), pela situação antiga.
 */
export function milestoneReached(
  order: { status: string | null | undefined },
  milestones: readonly MilestoneProgressLike[] | null | undefined,
  from: MilestoneKey,
): boolean {
  if (order.status === "CLOSED") return true;
  if (order.status === "CANCELLED") return false;
  const min = milestoneRank(from);
  if (milestones?.length)
    return milestones.some((m) => {
      const key = (MILESTONE_KEYS as readonly string[]).includes(m.key)
        ? (m.key as MilestoneKey)
        : null;
      if (!key || milestoneRank(key) < min) return false;
      const s = m.state ?? m.status;
      return s === "active" || s === "blocked" || s === "done";
    });
  const legacy = LEGACY_STATUS_START[order.status ?? ""];
  return !!legacy && milestoneRank(legacy) >= min;
}

/**
 * Situação antiga → o primeiro marco que ela já tinha começado (só para o
 * pedido sem marcos, `milestoneReached`): a Inspeção começava com a
 * pré-produção; o Embarque, com o booking.
 */
const LEGACY_STATUS_START: Partial<Record<string, MilestoneKey>> = {
  ORDER_CREATED: "new-order",
  PREPARATION: "new-order",
  SUPPLIER_PAYMENT: "contract",
  PACKAGING: "contract",
  INSPECTION: "pre-production",
  SHIPPING: "booking",
  CUSTOMS: "customs",
  TRANSPORT: "invoice-transport",
  DELIVERED: "delivery",
};

/**
 * Prazo do pedido pelos marcos (fase 5e, Control Tower): o mais próximo dos
 * marcos em andamento, do resumo (`facts.m`) ou das linhas gravadas. Sem
 * nenhum dos dois: `undefined` (quem chama decide o que fazer).
 */
export function milestoneDueOf(
  m: readonly CompactMilestone[] | null | undefined,
  rows?: readonly { status: string; dueAt?: string | null }[] | null,
): string | null | undefined {
  const dates = m?.length
    ? m.filter((x) => x.s === "active" && x.due).map((x) => x.due!)
    : rows?.length
      ? rows.filter((r) => r.status !== "done" && r.dueAt).map((r) => r.dueAt!)
      : undefined;
  if (!dates) return undefined;
  return (
    dates
      .filter((d) => Number.isFinite(Date.parse(d)))
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null
  );
}

/** Algum marco travado (fase 5e)? Sem marcos: `undefined`. */
export function milestoneBlockedOf(
  m: readonly CompactMilestone[] | null | undefined,
  rows?: readonly { status: string }[] | null,
): boolean | undefined {
  if (m?.length) return m.some((x) => x.b === 1);
  if (rows?.length) return rows.some((r) => r.status === "blocked");
  return undefined;
}

/** Sinal ao fornecedor do pedido (item `down_payment`): feito, aberto ou sem o item. */
export type DownPaymentState = "done" | "pending" | "absent";

/** Estado do sinal pelos itens do pedido (o item `down_payment`). */
export function downPaymentStateOf(
  requirements: readonly { key: string; status: string }[],
): DownPaymentState {
  const items = requirements.filter((r) => r.key === "down_payment");
  if (!items.length) return "absent";
  return items.every((r) => r.status === "done") ? "done" : "pending";
}

/**
 * Passos do embarque e da origem abertos (decisão do dono, 15/11/2026): o
 * contrato assinado e confirmado (marco Contrato concluído) e, no pedido de
 * compra, o sinal resolvido: o item `down_payment` conclui sozinho com a
 * conta corrente com o fornecedor (sem parcela antes da produção) ou com o
 * sinal pago (purchase-gates.ts). A aprovação da Diretoria de compras não
 * entra. Pedido sem marcos gravados (antes da migração e nos testes): pela
 * situação antiga, da Inspeção em diante.
 */
export function shipmentStepsOpen(
  order: {
    status: string | null | undefined;
    flow?: string | null;
    splitOfOrderId?: string | null;
  },
  milestones: readonly MilestoneProgressLike[] | null | undefined,
  downPayment: DownPaymentState,
): boolean {
  if (order.status === "CLOSED" || order.status === "CANCELLED") return false;
  // A inspeção começa no Booking: o contrato e o sinal são do pedido dela e
  // já valeram para a Inspeção (dono, 23/12/2026).
  if (order.splitOfOrderId) return true;
  if (!milestones?.length)
    return milestoneReached(order, milestones, "pre-production");
  const contract = milestones.find((m) => m.key === "contract");
  const contractDone =
    !!contract && (contract.state ?? contract.status) === "done";
  if (!contractDone) return false;
  if (order.flow !== "supplier_request") return true;
  return downPayment !== "pending";
}

/*
 * Fase 5g (docs/MILESTONES.md): o motor sem etapas. O item do pedido é
 * identificado pelo passo do menu e pela chave (`requirements.step` +
 * `key`; a chave sozinha só é única dentro do passo: `eta` existe no
 * Embarque e no Transporte) e anda pelo marco gravado
 * (`requirements.milestoneKey`). A etapa (`requirements.stageId`) fica nula
 * nos itens novos; a dos itens antigos não é mais lida.
 */

/** Item como os marcos o leem: a chave, o passo e o marco gravados. */
export interface StoredItem {
  key: string;
  step?: string | null;
  milestoneKey?: string | null;
}

/** Passo do item: o gravado; sem ele (dado de antes da fase 5b), pela chave. */
export const stepOfItem = (r: StoredItem): string | null =>
  r.step || requirementStepOfKey(r.key);

const isMilestoneKey = (key: string | null | undefined): key is MilestoneKey =>
  !!key && (MILESTONE_KEYS as readonly string[]).includes(key);

/** Marco do item: o gravado; sem ele, pelo passo. */
export function milestoneOfStoredItem(r: StoredItem): MilestoneKey | null {
  if (isMilestoneKey(r.milestoneKey)) return r.milestoneKey;
  const step = stepOfItem(r);
  return step ? milestoneOfStep(step) : null;
}

/**
 * O passo do marco no bloco dele (dono, 24/11/2026, depois do pedido
 * #10000002): o item aberto num passo fora dos blocos do pedido (o cadastro
 * do produto do Pedido novo, em Cadastros → Produtos) também põe o pedido
 * neste passo, para ele não sumir do bloco do marco atual. Pedido novo →
 * Pedido > Pedidos; o Sinal, no passo Sinal do Pedido (dono, 18/12/2026);
 * nulo quando o marco não tem passo no próprio bloco.
 */
export function milestoneHomeStep(key: MilestoneKey): string | null {
  const def = MILESTONES.find((d) => d.key === key);
  if (!def) return null;
  return def.steps.find((s) => s.split("/")[0] === def.block) ?? null;
}

/** Os dois itens do Financeiro que andam no fluxo (o sinal e a aprovação dele). */
const FINANCE_FLOW_KEYS: ReadonlySet<string> = new Set([
  "down_payment",
  "approval_down_payment",
]);

/**
 * Item do pagamento ao fornecedor antigo, fora do fluxo (a etapa
 * "Pagamento ao fornecedor" dos pedidos antigos: pagamento registrado,
 * recebimento confirmado): no passo do Financeiro, sem ser o sinal. Não
 * segura marco nenhum e não é mais tarefa (o pagamento vive em Contas a
 * pagar).
 */
export const isOffFlowItem = (r: StoredItem): boolean =>
  stepOfItem(r) === "finance/finance" &&
  !FINANCE_FLOW_KEYS.has(baseKeyOf(r.key));
/**
 * Valor antigo de `orders.status` equivalente a cada marco (fase 5g): a
 * coluna continua gravada para relatórios e integrações que ainda a leem,
 * derivada do marco atual. Quando o marco cobre duas situações antigas, a
 * primeira que ainda tem item obrigatório aberto (`legacyGroupOfItem`).
 */
const MILESTONE_LEGACY_STATUS: Record<MilestoneKey, StageKey[]> = {
  "new-order": ["ORDER_CREATED", "PREPARATION"],
  certification: ["PREPARATION"],
  "art-material": ["PREPARATION"],
  // Pedido de compra: a arte era da Preparação; nos outros, da etapa Arte e
  // embalagem (ajuste em `legacyStatusOf`).
  art: ["PREPARATION"],
  contract: ["PACKAGING"],
  "down-payment": ["PACKAGING"],
  "pre-production": ["INSPECTION"],
  inspection: ["INSPECTION"],
  samples: ["SHIPPING"],
  production: ["SHIPPING"],
  booking: ["SHIPPING"],
  loading: ["SHIPPING"],
  shipment: ["SHIPPING"],
  customs: ["CUSTOMS"],
  "invoice-transport": ["TRANSPORT"],
  delivery: ["TRANSPORT", "DELIVERED"],
};

const isPurchase = (order: { flow?: string | null }) =>
  order.flow === "supplier_request";

/**
 * Situação antiga do item (o grupo em que ele nascia), pelo marco e pela
 * chave: só para derivar `orders.status` (fase 5g). Fora dos marcos: nulo.
 */
export function legacyGroupOfItem(
  r: StoredItem,
  order: { flow?: string | null },
): StageKey | null {
  const key = milestoneOfStoredItem(r);
  if (!key) return null;
  const base = baseKeyOf(r.key);
  switch (key) {
    case "new-order":
      return base === "order_confirmed" ||
        base === "erp_number" ||
        base === "compliance_check"
        ? "ORDER_CREATED"
        : "PREPARATION";
    case "art":
      return isPurchase(order) ? "PREPARATION" : "PACKAGING";
    case "down-payment":
      return isOffFlowItem(r) ? "SUPPLIER_PAYMENT" : "PACKAGING";
    case "delivery":
      return base === "receipt_confirmed" ? "DELIVERED" : "TRANSPORT";
    default:
      return MILESTONE_LEGACY_STATUS[key][0];
  }
}

/**
 * `orders.status` derivado dos marcos (fase 5g, função pura; o valor "em
 * andamento" novo depende do dono, fase 5f): encerrado e cancelado ficam
 * como estão; o pedido aberto ganha a situação antiga do marco atual, só
 * para a frente (nunca volta para uma situação anterior à gravada). O pedido
 * pai de uma programação de compra para na Preparação (como o registro das
 * etapas parava). Sem marco atual: a situação de agora.
 */
export function legacyStatusOf(
  order: { status: string; flow?: string | null },
  current: MilestoneKey | null,
  requirements: readonly (StoredItem & {
    required?: boolean;
    status?: string;
  })[],
  options: { roundsParent?: boolean } = {},
): string {
  if (order.status === "CLOSED" || order.status === "CANCELLED")
    return order.status;
  if (!current) return order.status;
  let candidates = MILESTONE_LEGACY_STATUS[current];
  if (current === "art" && !isPurchase(order)) candidates = ["PACKAGING"];
  let status: StageKey = candidates[candidates.length - 1];
  if (candidates.length > 1) {
    const open = new Set(
      requirements
        .filter((r) => r.required !== false && r.status !== "done")
        .map((r) => legacyGroupOfItem(r, order)),
    );
    status = candidates.find((c) => open.has(c)) ?? status;
  }
  if (
    options.roundsParent &&
    status !== "ORDER_CREATED" &&
    status !== "PREPARATION"
  )
    status = "PREPARATION";
  // Só para a frente, como o registro das etapas andava: um marco que reabre
  // (ou o pedido do histórico do Sankhya, que entra na situação da TOP com
  // passos do embarque que não existem) não volta a situação gravada.
  const order0 = LEGACY_ORDER.indexOf(order.status as StageKey);
  if (order0 > LEGACY_ORDER.indexOf(status)) return order.status;
  return status;
}

/** Ordem das situações antigas (só para a frente, `legacyStatusOf`). */
const LEGACY_ORDER: readonly StageKey[] = [
  "ORDER_CREATED",
  "PREPARATION",
  "SUPPLIER_PAYMENT",
  "PACKAGING",
  "INSPECTION",
  "SHIPPING",
  "CUSTOMS",
  "TRANSPORT",
  "DELIVERED",
];

/**
 * O pedido encerra pelo último marco (fase 5g; antes, a conclusão da última
 * etapa): os itens obrigatórios de Entrega e recebimento feitos (o
 * recebimento confirmado) e nenhum item obrigatório aberto no pedido (os do
 * pagamento antigo, fora do fluxo, não contam). O recebimento no CD e os
 * passos sem item (devolução, divergência) não seguram o encerramento, como
 * antes. Pedido pai da programação de compra não encerra (as rodadas, sim).
 */
export function closesOrder(
  order: { status: string },
  requirements: readonly (StoredItem & {
    required?: boolean;
    status?: string;
  })[],
  options: { roundsParent?: boolean } = {},
): boolean {
  if (order.status === "CLOSED" || order.status === "CANCELLED") return false;
  if (options.roundsParent) return false;
  const flow = requirements.filter(
    (r) => r.required !== false && !isOffFlowItem(r),
  );
  const last = flow.filter((r) => milestoneOfStoredItem(r) === "delivery");
  return (
    last.length > 0 &&
    last.every((r) => r.status === "done") &&
    flow.every((r) => r.status === "done")
  );
}

/**
 * Quem age agora no pedido (fase 5g, no lugar do responsável da etapa em
 * andamento): o papel do primeiro item obrigatório aberto do marco atual, na
 * ordem em que os itens nasceram. Sem item aberto nele: nulo. A arte e a
 * arte final de cada produto são da agência (dono, 17/12/2026) ou do
 * Designer da Wellmix que travou o pedido (D6b, 21/12/2026; `laneTurnRole`).
 */
export function responsibleOfItems<R extends string>(
  current: MilestoneKey | null,
  requirements: readonly (StoredItem & {
    required?: boolean;
    status?: string;
    role?: R;
  })[],
): R | "agency" | "designer" | null {
  if (!current) return null;
  const next = requirements.find(
    (r) =>
      r.required !== false &&
      r.status !== "done" &&
      !isOffFlowItem(r) &&
      milestoneOfStoredItem(r) === current,
  );
  return next ? laneTurnRole(next) : null;
}
