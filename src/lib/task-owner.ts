import { ownsUser } from "@/lib/auth/profile-view";
import { can, type ActionKey } from "@/lib/auth/function-access";
import { canOpen, type Screen } from "@/lib/auth/screens";
import { isLinkOff } from "@/lib/auth/menu-links";
import { rolloutOf } from "@/lib/auth/access-cache";
import { isPathReleased } from "@/lib/rollout";
import type { Role, StageKey, User } from "@/lib/db/schema";
import {
  DOWN_PAYMENT_KEY,
  LANE_KEYS,
  SAMPLE_ORDER_KEY,
  baseKeyOf,
} from "@/lib/purchase-lanes";

/*
 * De quem é cada pendência da Wellmix (dono, 13/11/2026): o operador vê em
 * Pendências só o que as funções dele fazem (Equipe → Funções e acessos);
 * o administrador vê tudo, como antes. Cada pendência aponta para uma ação
 * (ex.: fazer a arte = "art.design", padrão Designer) ou uma tela (ex.:
 * frete e desembaraço = "freight", padrão Comprador e Planejamento). O que é
 * de fornecedor e parceiros (assinatura do fornecedor, certificação do
 * despachante) não entra na lista do operador.
 */

export type TaskGate =
  | { action: ActionKey }
  | { screen: Screen }
  /** Só o administrador (financeiro, certificação sem despachante). */
  | { admin: true };

/** Item de etapa dentro da pendência (para o filtro do operador). */
export interface TaskItem {
  key: string;
  role: Role;
  label: string;
  /** Passo do item (fase 5g: o item é identificado pelo passo e pela chave). */
  step?: string;
  /**
   * Item com dono por login (arte, validação, certificado e arte final do
   * pedido de compra): já foi decidido que é deste login; a função não
   * filtra de novo.
   */
  routed?: boolean;
}

const COMPRAS: TaskGate = { action: "purchaseOrder.generate" };
const LOGISTICA: TaskGate = { screen: "freight" };
const ADMIN: TaskGate = { admin: true };

/** Etapas do embarque à entrega: frete, desembaraço e transporte. */
const LOGISTICS_STAGES: readonly StageKey[] = [
  "SHIPPING",
  "CUSTOMS",
  "TRANSPORT",
  "DELIVERED",
];

/** Item de etapa feito pela Wellmix: a ação ou tela que o faz. */
export function requirementGate(
  key: string,
  stageKey: StageKey | null | undefined,
): TaskGate {
  const base = baseKeyOf(key);
  switch (base) {
    case LANE_KEYS.art:
    case LANE_KEYS.artFinal:
      return { action: "art.design" };
    case LANE_KEYS.artReview:
    case "art_approval":
      return { action: "art.validate" };
    case "order_signed_wellmix":
      return { action: "contract.sign" };
    // Certificado do produto: é do despachante (sem ele, do administrador).
    case LANE_KEYS.certificate:
      return ADMIN;
    case DOWN_PAYMENT_KEY:
      return ADMIN;
    case SAMPLE_ORDER_KEY:
      return { action: "sampling.validate" };
    case LANE_KEYS.ncmValidated:
    case LANE_KEYS.sheetComplete:
      return { screen: "lines" };
  }
  if (stageKey && LOGISTICS_STAGES.includes(stageKey)) return LOGISTICA;
  // Documento, confirmação, número no ERP e os itens da linha: compras.
  return COMPRAS;
}

/** Pendência pelo tipo (e o passo, no embarque e na certificação). */
export function kindGate(
  kind: string,
  stepKey?: string | null,
): TaskGate | null {
  switch (kind) {
    case "new_request":
    case "replenishment_request":
      return { screen: "requests" };
    // Estratégia de compra (docs/PURCHASE_DEMAND.md).
    case "purchase_strategy":
    // Envio da Estratégia com parceiro sem receber: quem escolhe a estratégia.
    case "purchase_strategy_send":
      return { action: "purchaseStrategy.choose" };
    case "purchase_strategy_approve":
      return { action: "purchaseStrategy.approve" };
    case "purchase_strategy_order":
      return { action: "purchaseOrder.generate" };
    case "purchase_quote_choose":
    case "purchase_quote_empty":
    // Inner do cliente a definir na cotação (dono, 21/11/2026): o Comprador.
    case "purchase_quote_inner":
      return { action: "purchaseQuote.choose" };
    case "purchase_quote_approve":
      return { action: "purchaseQuote.approve" };
    case "supplier_sheet_review":
      return { action: "supplierSheet.review" };
    case "review":
      return { screen: "reviews" };
    // Produto novo a aprovar: já vem só para o administrador e os superiores
    // de quem pediu (docs/NEW_PRODUCT.md); a aprovação é na tela Produtos.
    case "product_approve":
      return { screen: "products" };
    // Foto comercial sem pedido (docs/AGENCY_POOL.md): quem pegou faz; quem
    // valida a arte aprova.
    case "photo_request":
    case "order_photo":
      return { action: "art.design" };
    case "photo_request_review":
      return { action: "art.validate" };
    // Produto da cotação a cadastrar (docs/PRODUCT_REGISTRATION.md): quem
    // abre a tela Cadastrar produto.
    case "product_registration":
    case "product_registration_video":
      return { screen: "productRegistration" };
    // Carteira e atendimento (docs/TRADE_COMERCIAL.md): o dono da pendência
    // é decidido em tasksForFunctions; aqui, só a tela.
    case "customer_attendance":
    case "attendance_confirm":
    case "trade_activity":
      return { screen: "portfolio" };
    // Book de produtos novos de uma TS (docs/WANTED_PRODUCTS.md).
    case "demand_book":
      return { screen: "booking" };
    case "demand_final":
      return { screen: "requestTs" };
    case "sourcing_demand":
      return { screen: "sourcing" };
    case "sampling":
    case "sampling_validate":
      return { action: "sampling.validate" };
    case "supplier_request":
      return { action: "supplierRequest.decide" };
    // Criar o pedido da consulta: quem gera o pedido de compra.
    case "inquiry_order":
      return { action: "purchaseOrder.generate" };
    // Montar a Solicitação de Booking (dono, 23/12/2026).
    case "freight_booking":
      return { action: "freightBooking.manage" };
    // Mudança do ETD (dono, 23/12/2026): a Diretoria de compras aprova.
    case "etd_change":
      return { action: "approve.purchasingDirector" };
    case "freight_answer":
    case "freight_advance":
    case "preproduction_plan":
      return { screen: "production" };
    case "production_follow":
    case "sku_inspection":
      return COMPRAS;
    case "supplier_payment":
    // Venda aguardando o cliente sem login que possa confirmar: quem cria o
    // acesso do cliente (docs/TURNS.md).
    case "customer_login":
    // Supplier de book sem login: quem cria o acesso (docs/SUPPLIER_PRIMACY.md).
    case "supplier_login":
      return ADMIN;
    case "import_step":
    case "import_validate":
      return stepKey === "numerario" || stepKey === "numerario_paid"
        ? { action: "numerario.manage" }
        : LOGISTICA;
    case "cert_step":
      // Aplicar o selo na arte (sem agência): quem faz a arte.
      if (stepKey === "cert_seal_art") return { action: "art.design" };
      // Designar o despachante do pedido (parceiros do pedido): compras.
      if (stepKey === "assign") return COMPRAS;
      return ADMIN;
    case "cert_validate":
      if (stepKey === "cert_seal_art") return { action: "art.validate" };
      return ADMIN;
  }
  return null;
}

type Who = Pick<User, "role"> & Partial<Pick<User, "functions" | "screens">>;

export function passesGate(user: Who, gate: TaskGate): boolean {
  if (user.role === "admin") return true;
  if ("admin" in gate) return false;
  if ("action" in gate) return can(user, gate.action);
  return canOpen(user, gate.screen);
}

interface Filterable {
  kind: string;
  detail: string;
  stageKey?: StageKey;
  stepKey?: string | null;
  items?: TaskItem[];
  ownerUserId?: string | null;
  /** Ação que quem resolve precisa ter, além da tela da pendência. */
  needs?: ActionKey;
  /** Para onde a pendência leva (o go-live gradual confere a área). */
  link?: string;
}

/**
 * Go-live gradual (docs/GO_LIVE.md): com a fase ligada, a pendência que leva
 * a uma área ainda não liberada não aparece para quem não é administrador.
 */
function tasksInPhase<T extends Filterable>(user: Who, all: T[]): T[] {
  // Também a que leva a um link desmarcado nas funções do login (dono,
  // 23/12/2026; src/lib/auth/menu-links.ts).
  const tasks = all.filter((task) => !task.link || !isLinkOff(user, task.link));
  const lens = rolloutOf(user);
  if (!lens) return tasks;
  return tasks.filter(
    (task) => !task.link || isPathReleased(lens.areas, user, task.link),
  );
}

/**
 * Pendências do operador da Wellmix: só as das funções dele. Pendência de
 * etapa com vários itens fica só com os itens dele (o detalhe é refeito).
 * Administrador e logins de fora: a lista como veio.
 */
export function tasksForFunctions<T extends Filterable>(
  user: Who & Pick<User, "id">,
  all: T[],
): T[] {
  const tasks = tasksInPhase(user, all);
  if (user.role !== "operator") return tasks;
  const out: T[] = [];
  for (const task of tasks) {
    if (task.kind === "requirement") {
      const items = task.items;
      if (!items?.length) {
        if (passesGate(user, requirementGate("", task.stageKey)))
          out.push(task);
        continue;
      }
      const mine = items.filter(
        (i) =>
          i.routed ||
          (i.role === "operator" &&
            passesGate(user, requirementGate(i.key, task.stageKey))),
      );
      if (!mine.length) continue;
      out.push(
        mine.length === items.length
          ? task
          : {
              ...task,
              items: mine,
              detail: mine.map((i) => i.label).join(", "),
            },
      );
      continue;
    }
    // Mensagem: de quem cuida da conversa (ou de todos, sem analista).
    if (task.kind === "message_reply") {
      if (!task.ownerUserId || ownsUser(user, task.ownerUserId)) out.push(task);
      continue;
    }
    // Carteira: o responsável pelo cliente (ou quem atendeu, na cobrança da
    // confirmação); cliente sem responsável fica com quem gere a carteira.
    if (
      task.kind === "customer_attendance" ||
      task.kind === "attendance_confirm" ||
      task.kind === "trade_activity"
    ) {
      if (!canOpen(user, "portfolio")) continue;
      if (
        task.ownerUserId
          ? ownsUser(user, task.ownerUserId)
          : can(user, "trade.manage")
      )
        out.push(task);
      continue;
    }
    if (task.needs && !can(user, task.needs)) continue;
    const gate = kindGate(task.kind, task.stepKey);
    if (!gate || passesGate(user, gate)) out.push(task);
  }
  return out;
}
