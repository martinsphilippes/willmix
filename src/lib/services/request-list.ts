import "server-only";

import type { Request, StageKey } from "@/lib/db";
import type {
  PurchaseDecisionChoice,
  PurchaseDecisionStatus,
  PurchaseQuoteStatus,
  SupplierRequestStatus,
} from "@/lib/db/schema";
import {
  partyOfRole,
  turnWaitingKey,
  turnWithKey,
  type TurnParty,
  type TurnRole,
} from "@/lib/turn";
import type { Translate } from "@/i18n";
import type { RequestDisplayStatus } from "./order-status";
import { completion, type Completion } from "@/lib/completion";
import { orderMilestoneText } from "@/lib/milestones";

/*
 * Lista de solicitações da Wellmix (tela Solicitações): situação resumida
 * para os filtros (em aberto, viraram pedido, atrasadas) e busca. Funções
 * puras: a tela e o CSV usam as mesmas regras. A RFQ, a cotação e o sinal do
 * cliente saíram em 11/11/2026: a solicitação do cliente fica como entrada
 * de pedidos até seguir o processo das solicitações ao fornecedor.
 */

export const REQUEST_SITUATIONS = [
  "all",
  "open",
  "draft",
  "ordered",
  "late",
  // Vendas TS (dono, 16/12/2026): a etapa da compra do pedido confirmado.
  "quotation",
  "preorder",
] as const;
export type RequestSituation = (typeof REQUEST_SITUATIONS)[number];

/**
 * Situações da lista de Encomendas (dono, 16/11/2026): "Viraram pedido" saiu,
 * porque a encomenda que virou pedido já não é desta etapa. `inSituation`
 * ainda entende "ordered" (a exportação e links antigos). Cards (dono,
 * 19/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 6): Total | Abertas |
 * Rascunhos | Atrasadas, contados por solicitação.
 */
export const LISTED_SITUATIONS = ["all", "open", "draft", "late"] as const;

/**
 * Cards de Vendas TS (dono, 16/12/2026; docs/FLOW_MENU.md, "Vendas TS"): o
 * pedido confirmado pela etapa da compra (Estratégia e cotação, Pre-order,
 * pedido criado) e os atrasados. Rascunho e "aberta" não existem lá.
 */
export const SALES_TS_SITUATIONS = [
  "all",
  "quotation",
  "preorder",
  "ordered",
  "late",
] as const;

/**
 * Em aberto: toda encomenda que ainda depende de uma ação, de quem for a vez
 * (a venda aguardando o cliente também, dono 18/11/2026; RFQ, cotação e sinal
 * só existem em solicitações antigas; "Fornecedor selecionado" é a vencedora
 * da cotação de compra seguindo para a solicitação ao fornecedor).
 */
const OPEN: readonly string[] = [
  "REQUESTED",
  "AWAITING_CUSTOMER",
  "RFQ_OPEN",
  "QUOTATION_RECEIVED",
  "SUPPLIER_SELECTED",
  "WAITING_DOWN_PAYMENT",
];

/** A solicitação está na situação do filtro? */
export function inSituation(
  r: Pick<Request, "status" | "deadline">,
  display: RequestDisplayStatus,
  situation: RequestSituation,
  today: string,
): boolean {
  switch (situation) {
    case "all":
      return true;
    case "open":
      return OPEN.includes(r.status);
    // Rascunho não é solicitação enviada: o card conta os rascunhos à parte.
    case "draft":
      return false;
    case "ordered":
      return display === "ORDERED";
    // A etapa da compra vem do próximo passo (listCards); aqui, em aberto.
    case "quotation":
    case "preorder":
      return OPEN.includes(r.status);
    case "late":
      // Ainda sem pedido e com o prazo de resposta vencido.
      return (
        OPEN.includes(r.status) &&
        !!r.deadline &&
        r.deadline.slice(0, 10) < today
      );
  }
}

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca por número, produto, descrição ou cliente (sem acento). */
export function matchesRequest(
  r: Pick<Request, "number" | "productName" | "description">,
  customerName: string,
  q: string,
): boolean {
  const term = norm(q).trim().replace(/^#/, "");
  if (!term) return true;
  return [String(r.number ?? ""), r.productName, r.description, customerName]
    .map(norm)
    .some((v) => v.includes(term));
}

export type NextStepKey =
  | "new"
  | "strategy"
  | "order"
  | "none"
  /** Venda pela Wellmix: o cliente confirma o pedido (docs/ORDER_TERMS.md). */
  | "confirm"
  /** Ninguém pode confirmar: falta o login do cliente (vai ao administrador). */
  | "login"
  /** Pedido direto: a Diretoria aprova a estratégia. */
  | "strategy_approve"
  /** Pedido direto aprovado: gerar o pedido de compra. */
  | "strategy_order"
  /** Cotação de compra no prazo: os fornecedores respondem. */
  | "quote_answer"
  /** Cotação encerrada: o Comprador escolhe a vencedora. */
  | "quote_choose"
  /** Cotação sem resposta: o Comprador decide o que fazer. */
  | "quote_empty"
  /** Solicitação ao fornecedor aberta (ou contraproposta): ele responde. */
  | "supplier_answer"
  /** Fornecedor respondeu: a Wellmix decide. */
  | "supplier_decide"
  /** Amostragem da solicitação aprovada: o fornecedor envia. */
  | "sampling_send"
  /** Amostragem enviada: a Wellmix valida. */
  | "sampling_validate"
  /** Solicitação ao fornecedor aprovada: gerar o pedido de compra. */
  | "purchase_order";

/** Com quem está a vez (src/lib/turn.ts): a equipe Wellmix ou a parte de fora. */
export type NextStepWho = TurnParty | null;

export interface NextStep {
  key: NextStepKey;
  who: NextStepWho;
  /** Etapa atual do pedido (key "order"). */
  stage?: StageKey | null;
  /** Etapa atual com o prazo vencido. */
  late?: boolean;
  /** Pedido: o prazo da etapa atual (o do marco), quando há. */
  dueAt?: string | null;
  /**
   * Responder, decidir, enviar ou validar a amostragem: a solicitação ao
   * fornecedor com a vez, onde se age (dono, 24/11/2026; a Próxima ação é o
   * link para lá, `supplierRequestStepHref`).
   */
  supplierRequestId?: string | null;
  /**
   * Passos da cotação de compra: a cotação, onde se age (dono, 24/11/2026:
   * o status leva ao lugar de agir, `requestStepHref`).
   */
  quoteId?: string | null;
  /** Aprovar a estratégia ou gerar o pedido direto: a decisão, na Estratégia. */
  decisionId?: string | null;
}

/**
 * Onde a encomenda está na compra (Estratégia → Cotação → Solicitação ao
 * fornecedor), lido das tabelas dela (src/lib/services/request-turns.ts).
 */
export interface PurchaseProgress {
  decision: {
    /** A decisão (o link do status para a Estratégia; dono, 24/11/2026). */
    id?: string;
    status: PurchaseDecisionStatus;
    choice: PurchaseDecisionChoice;
    orderId: string | null;
    /** Prazo de aprovar ou de gerar o pedido (a atividade nas Configurações). */
    dueAt?: string | null;
  } | null;
  /**
   * Cotação de compra da estratégia: a situação e, aberta, a fase pelas
   * respostas (`quoteState` de services/purchase-quote.ts).
   */
  quote: {
    /** A cotação (o link do status para o quadro dela; dono, 24/11/2026). */
    id?: string;
    status: PurchaseQuoteStatus;
    phase: "answering" | "choose" | "empty" | "placing";
    /**
     * Convites ainda no prazo (quem responde a cotação): o parceiro e o
     * prazo dele, o mesmo da pendência de cada um (dono, 19/11/2026).
     */
    invites?: { supplierId: string; dueAt: string }[];
    /** Encerrada: o prazo de o Comprador escolher ou decidir a sem resposta. */
    dueAt?: string | null;
  } | null;
  /**
   * Solicitações ao fornecedor nascidas da vencedora: a situação, de quem é
   * a vez na negociação (`negotiationTurn`, com a contraproposta da Wellmix
   * voltando ao fornecedor) e na amostragem depois de aprovada
   * (`samplingTurn`).
   */
  supplierRequests: {
    /** A solicitação ao fornecedor (o link da Próxima ação). */
    id?: string;
    status: SupplierRequestStatus;
    negotiation: "supplier" | "wellmix" | null;
    sampling: "supplier" | "wellmix" | null;
    /** O fornecedor da solicitação (quem responde e envia a amostragem). */
    supplierId?: string | null;
    /** Prazo da negociação (o SLA das pendências de responder e de decidir). */
    negotiationDueAt?: string | null;
    /** Prazo da amostragem de quem está com a vez: enviar ou validar. */
    samplingDueAt?: string | null;
    /** Aprovada, sem nada a esperar: o prazo de criar o pedido. */
    orderDueAt?: string | null;
  }[];
}

/** O próximo passo da compra (estratégia, cotação, solicitação); nulo fora dela. */
function purchaseStep(p: PurchaseProgress | null | undefined): NextStep | null {
  const d = p?.decision;
  if (!p || !d || d.status === "rejected") return null;
  // Com a decisão e a cotação, onde se age (o status leva ao lugar de agir,
  // dono, 24/11/2026; `requestStepHref`).
  const decision = d.id ? { decisionId: d.id } : {};
  if (d.status === "pending")
    return { key: "strategy_approve", who: "wellmix", ...decision };
  if (d.choice === "last_supplier")
    return d.orderId
      ? null
      : { key: "strategy_order", who: "wellmix", ...decision };
  const q = p.quote;
  if (!q || q.status === "cancelled") return null;
  const quote = q.id ? { quoteId: q.id } : {};
  if (q.status === "open")
    // Decidida: o portal está criando os pedidos.
    return q.phase === "placing"
      ? { key: "purchase_order", who: "wellmix", ...quote }
      : q.phase === "answering"
        ? { key: "quote_answer", who: "supplier", ...quote }
        : {
            key: q.phase === "empty" ? "quote_empty" : "quote_choose",
            who: "wellmix",
            ...quote,
          };
  // Vencedora aprovada: segue a Solicitação ao fornecedor (a negociação, a
  // amostragem e o pedido de compra), a primeira que ainda espera alguém.
  // Com a solicitação ao fornecedor que tem a vez (o link da Próxima ação).
  const list = p.supplierRequests;
  const on = (
    key: NextStepKey,
    who: NextStepWho,
    found: (typeof list)[number] | undefined,
  ): NextStep | null =>
    !found
      ? null
      : found.id
        ? { key, who, supplierRequestId: found.id }
        : { key, who };
  const approved = list.filter((r) => r.status === "approved");
  return (
    on(
      "supplier_answer",
      "supplier",
      list.find((r) => r.negotiation === "supplier"),
    ) ??
    on(
      "supplier_decide",
      "wellmix",
      list.find((r) => r.negotiation === "wellmix"),
    ) ??
    on(
      "sampling_send",
      "supplier",
      approved.find((r) => r.sampling === "supplier"),
    ) ??
    on(
      "sampling_validate",
      "wellmix",
      approved.find((r) => r.sampling === "wellmix"),
    ) ??
    // Gerar o pedido de compra: o quadro com a solicitação aprovada marcada.
    (approved.length ? on("purchase_order", "wellmix", approved[0]) : null)
  );
}

/**
 * Próximo passo da solicitação e com quem está (função pura; a fonte comum
 * da situação, do Próximo passo, dos filtros e das Pendências, dono
 * 18/11/2026, docs/TURNS.md): a venda pela Wellmix espera o cliente
 * confirmar; a encomenda espera o envio para cotação, a estratégia, a
 * cotação e a solicitação ao fornecedor; a que virou pedido segue a etapa
 * atual dele.
 */
export function requestNextStep(input: {
  status: Request["status"];
  display: RequestDisplayStatus;
  /** Pedido gerado: etapa atual, quem responde por ela e o prazo. */
  order: {
    status: StageKey | "CANCELLED";
    responsibleRole: TurnRole | null;
    dueAt: string | null;
    /** Fornecedor do pedido é uma Trading: a vez aparece como Trading. */
    trading?: boolean;
  } | null;
  today: string;
  /**
   * Compra por demanda (dono, 18/11/2026): a encomenda na fila da Estratégia
   * de Compra ("queue"; o "Enviar para cotação" saiu em 22/11/2026).
   */
  strategy?: "queue" | null;
  /** Estratégia, cotação e solicitação ao fornecedor da encomenda. */
  purchase?: PurchaseProgress | null;
  /**
   * Venda aguardando o cliente: há login do cliente que pode confirmar?
   * `false` = ninguém pode (o caso vai para o administrador); sem a
   * informação, vale que há.
   */
  customerLogin?: boolean | null;
}): NextStep {
  const { status, display } = input;
  if (status === "CANCELLED" || display === "ORDER_CANCELLED")
    return { key: "none", who: null };
  if (status === "ORDERED") {
    const o = input.order;
    if (!o || o.status === "CANCELLED") return { key: "none", who: null };
    if (o.status === "CLOSED")
      return { key: "order", who: null, stage: o.status, late: false };
    return {
      key: "order",
      who: partyOfRole(o.responsibleRole, { trading: o.trading }),
      stage: o.status,
      late: !!o.dueAt && o.dueAt.slice(0, 10) < input.today,
      dueAt: o.dueAt,
    };
  }
  if (status === "AWAITING_CUSTOMER")
    return input.customerLogin === false
      ? { key: "login", who: "unassigned" }
      : { key: "confirm", who: "customer" };
  const purchase = purchaseStep(input.purchase);
  if (purchase) return purchase;
  if (status === "REQUESTED" && input.strategy === "queue")
    return { key: "strategy", who: "wellmix" };
  return { key: "new", who: "wellmix" };
}

/** Quantas etapas a solicitação já venceu no passo que falta. */
const STAGES_DONE: Record<NextStepKey, number> = {
  new: 0,
  login: 0,
  confirm: 0,
  strategy: 1,
  strategy_approve: 2,
  strategy_order: 3,
  quote_answer: 2,
  quote_choose: 2,
  quote_empty: 2,
  supplier_answer: 2,
  supplier_decide: 2,
  sampling_send: 2,
  sampling_validate: 2,
  purchase_order: 3,
  order: 4,
  none: 0,
};
const STAGES = 4;

/**
 * Completude da solicitação (dono, 24/12/2026; docs/ORDER_TABLES.md): as
 * quatro etapas até virar pedido (confirmada, com a estratégia de compra
 * escolhida, com a compra decidida e com o pedido gerado), somadas por
 * produto. A cancelada fica fora da conta.
 */
export function requestStagesCompletion(
  steps: readonly NextStep[],
): Completion | null {
  const live = steps.filter((n) => n.key !== "none");
  return live.length
    ? completion(
        live.reduce((sum, n) => sum + STAGES_DONE[n.key], 0),
        live.length * STAGES,
      )
    : null;
}

/**
 * Texto do próximo passo (tela e CSV). Pedido: o marco da etapa atual
 * ("Pedido em 1. Pedido novo"; fase 4d, docs/MILESTONES.md).
 */
export function nextStepText(t: Translate, n: NextStep): string {
  if (n.key === "none") return t("reqList.next.none");
  if (n.key === "order")
    return n.stage === "CLOSED"
      ? t("reqList.next.closed")
      : t("reqList.next.order", {
          stage: n.stage ? orderMilestoneText(t, n.stage) : "—",
        });
  return t(`reqList.next.${n.key}`);
}

/** Com quem está a vez (tela e CSV): "com o cliente"; vazio quando ninguém. */
export function nextStepWho(t: Translate, n: NextStep): string {
  return n.who ? t(turnWithKey(n.who)) : "";
}

/** A situação de quem está com a vez ("Aguardando cliente"); vazio quando ninguém. */
export function nextStepWaiting(t: Translate, n: NextStep): string {
  return n.who ? t(turnWaitingKey(n.who)) : "";
}
