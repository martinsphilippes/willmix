import { ownsParty, ownsUser } from "@/lib/auth/profile-view";
import "server-only";
import { isOrderOpen } from "@/lib/order-status";
import { sampleStepApplies } from "@/lib/sample-order";
import {
  downPaymentStateOf,
  milestoneReached,
  shipmentStepsOpen,
  type DownPaymentState,
  type MilestoneProgressLike,
} from "@/lib/milestones";
import { cache } from "@/lib/request-cache";
import { can, holdersOf, type ActionKey } from "@/lib/auth/function-access";
import { loadFunctionDefs } from "./team-functions";

import { getStore, type ImportStep, type Order, type User } from "@/lib/db";
import {
  CUSTOMS_CHANNELS,
  type ImportStepKey,
  type Role,
} from "@/lib/db/schema";
import {
  ForbiddenError,
  canViewOrder,
  hasCertifier,
  hasOcp,
  isAdmin,
  isOrderCertifier,
  isOrderOcp,
  isWellmix,
} from "@/lib/auth/permissions";
import { getSettings } from "@/lib/settings";
import { isPurchaseFlow } from "@/lib/workflow/templates";
import { baseKeyOf, LANE_KEYS } from "@/lib/purchase-lanes";
import { audit } from "./audit";
import { assertFilesMine, lockedFiles, tookOverArt } from "./file-owner";
import { notify, type NotifyTarget } from "./notifications";
import { isSchemaMissing } from "@/lib/db/errors";
import {
  artMakerRoute,
  artValidatorRoute,
  canValidateArt,
  certifierRoute,
  internalRoute,
  loadRoutingContext,
  makesArt,
  notifyTargetOf,
  ocpRoute,
  reaches,
  routeLabel,
  routeOwnerUserId,
  withoutSubmitter,
  type MissingAssignment,
  type Route,
  type RouteVia,
  type RoutingContext,
} from "./cert-art-routing";
import { brasiliaDay } from "@/lib/dates";
import type { TurnParty } from "@/lib/turn";

/*
 * Embarque e desembaraço (Fase D, docs/IMPORT_FLOW.md): passos do processo de
 * importação, cada um com quem faz (agente de carga, comex, fornecedor,
 * financeiro ou Wellmix), quem valida e quem vê. Sem parceiro designado, a
 * Wellmix faz a parte dele. O financeiro (função da Wellmix) valida e paga o
 * numerário. A Wellmix vê e pode agir em tudo, menos no que é do financeiro.
 *
 * Certificação (Fase F, docs/CERTIFICATION.md) usa o mesmo mecanismo: além de
 * memorial, laudo e registro, o selo de certificação. O pedido já nasce na
 * mão da certificadora (OCP), que envia o selo; o selo vai para quem faz a
 * arte da embalagem (a agência do pedido ou, sem ela, a Wellmix), que envia
 * a arte com o selo aplicado; a Wellmix confere.
 */

export class ImportFlowError extends Error {}

/**
 * Motivo gravado no passo "selo aplicado na arte" quando a certificadora
 * troca o selo: é um marcador, e a tela mostra o texto no idioma de quem lê
 * (certFlow.sealReplaced).
 */
export const SEAL_REPLACED_REASON = "@seal_replaced";

/** Quem age num passo. */
export type StepActor =
  | "logistics"
  | "comex"
  | "ocp"
  | "agency"
  | "supplier"
  | "finance"
  // Comex interno da Wellmix (função "Comex (interno)"): rastreio do container.
  | "comex_internal"
  // Agência de marketing na China: amostras e fotos/vídeos reais.
  | "marketing_agency"
  // Divergência no recebimento (mapa E24 a E27; docs/RECEIVING.md): funções
  // da Wellmix resolvidas pela ação em Equipe → Funções e acessos.
  // Qualidade do CD ("Concluir a conferência da qualidade").
  | "quality"
  // Comprador ("Acompanhar o recebimento": quem é avisado da divergência).
  | "buyer"
  // Planner ("Aprovar como Planner").
  | "planner"
  // Diretoria de compras ("Aprovar como Diretoria de compras").
  | "purchasing_director"
  | "wellmix";
/** Cartão do passo: embarque/desembaraço ou certificação (Fase F). */
export type StepGroup =
  | "import"
  | "certification"
  | "origin"
  // Amostras depois da inspeção (pedido de compra com pedido de amostras).
  | "samples"
  // Divergência no recebimento (mapa E24 a E27): só com divergência na contagem.
  | "divergence";
/** O que o passo pede ("file_text": arquivo obrigatório e texto opcional). */
export type StepInput =
  | "text"
  | "file"
  | "text_file"
  | "file_text"
  | "money_file"
  | "channel"
  | "date"
  // Resposta do fornecedor (divergência): escolha + texto, arquivo opcional.
  | "reply"
  // Resultado no financeiro (divergência): escolha, valor e arquivo (sem
  // valor: só a escolha, o resto opcional).
  | "outcome";

export interface StepTemplate {
  key: ImportStepKey;
  actor: StepActor;
  validator: StepActor | null;
  input: StepInput;
  /** Papéis externos que veem o passo (além da Wellmix). */
  visibleTo: Role[];
  /** Passo que precisa estar concluído antes. */
  after?: ImportStepKey;
  /** Outro passo que também precisa estar concluído antes (dois anteriores). */
  alsoAfter?: ImportStepKey;
  /**
   * Parceiro que também pode enviar o passo pelo portal (além de quem faz):
   * a resposta do fornecedor na divergência.
   */
  alsoBy?: "supplier";
  /** Escolhas do passo ("reply" e "outcome"), guardadas no início do valor. */
  choices?: readonly string[];
  /** Sem valor: embarque e desembaraço. */
  group?: StepGroup;
  /**
   * Selo de certificação: vale para todo pedido, desde que ele nasce (os
   * demais passos da certificação dependem de OCP designado ou de já terem
   * começado, e só viram pendência a partir da Preparação).
   */
  seal?: boolean;
}

export const groupOf = (tpl: StepTemplate): StepGroup => tpl.group ?? "import";

export const IMPORT_STEPS: StepTemplate[] = [
  {
    key: "booking",
    actor: "logistics",
    validator: "wellmix",
    // Só o número (dono, 24/12/2026): o Packing List, a Invoice e o BL vão na
    // Solicitação de Container.
    input: "text",
    visibleTo: ["logistics", "comex", "supplier"],
  },
  {
    key: "draft_bl",
    actor: "logistics",
    validator: "comex",
    input: "file",
    visibleTo: ["logistics", "comex", "supplier"],
    after: "booking",
  },
  {
    key: "invoice_packing",
    actor: "comex",
    validator: "supplier",
    input: "file",
    visibleTo: ["comex", "supplier", "logistics"],
  },
  {
    key: "invoice_signed",
    actor: "supplier",
    validator: "comex",
    input: "file",
    visibleTo: ["comex", "supplier", "logistics"],
    after: "invoice_packing",
  },
  {
    key: "bl",
    actor: "logistics",
    validator: "comex",
    input: "text_file",
    visibleTo: ["logistics", "comex", "supplier", "broker"],
    after: "draft_bl",
  },
  {
    key: "cargo_presence",
    actor: "comex",
    validator: null,
    input: "date",
    visibleTo: ["comex", "logistics"],
    after: "bl",
  },
  {
    key: "numerario",
    actor: "comex",
    validator: "finance",
    input: "money_file",
    visibleTo: ["comex"],
  },
  {
    key: "numerario_paid",
    actor: "finance",
    validator: null,
    input: "file",
    visibleTo: ["comex"],
    after: "numerario",
  },
  {
    key: "channel",
    actor: "comex",
    validator: null,
    input: "channel",
    visibleTo: ["comex", "logistics"],
  },
  {
    key: "di",
    actor: "comex",
    validator: null,
    input: "text_file",
    visibleTo: ["comex"],
  },
  {
    key: "ce_mercante",
    actor: "comex",
    validator: null,
    input: "text",
    visibleTo: ["comex", "logistics"],
  },
  {
    key: "ci",
    actor: "comex",
    validator: null,
    input: "file",
    visibleTo: ["comex"],
  },
  {
    key: "danfe",
    // NF da mercadoria nacionalizada (mapa E16; dono, 14/11/2026): o
    // financeiro emite no Sankhya e registra aqui o número e o arquivo.
    actor: "finance",
    validator: null,
    input: "text_file",
    visibleTo: ["comex", "logistics"],
    after: "di",
  }, // LPCO (mapa E5, E5?; dono, 14/11/2026): o comex registra o pedido da
  // licença (número e arquivo) e a Wellmix marca deferida ou indeferida. Só
  // no pedido com produto de NCM que exige LPCO (Configurações, lpcoApplies).
  {
    key: "lpco",
    actor: "comex",
    validator: "wellmix",
    input: "text_file",
    visibleTo: ["comex", "logistics", "broker"],
  },

  /*
   * Container na origem (mapa R19, R20, R7, R25, R26; docs/ORIGIN_CONTAINER.md):
   * depois do booking, o fornecedor (ou a trading, que entra como fornecedor)
   * registra o container vazio na fábrica, as fotos e vídeos dele, o
   * carregamento com o check de carga, o lacre com o número do container e a
   * volta ao porto. O Comex interno acompanha o rastreio todo dia.
   */
  // Compra EXW (mapa R17 e R18): antes do container na fábrica, a trading
  // contrata a transportadora e registra os custos de origem (POP).
  {
    key: "origin_carrier",
    actor: "supplier",
    validator: null,
    input: "text",
    visibleTo: ["supplier", "logistics", "comex"],
    after: "booking",
    group: "origin",
  },
  {
    key: "origin_carrier_eta",
    actor: "supplier",
    validator: null,
    input: "date",
    visibleTo: ["supplier", "logistics", "comex"],
    after: "origin_carrier",
    group: "origin",
  },
  {
    key: "origin_costs",
    actor: "supplier",
    validator: "wellmix",
    input: "money_file",
    visibleTo: ["supplier"],
    after: "origin_carrier_eta",
    group: "origin",
  },
  {
    key: "container_at_factory",
    actor: "supplier",
    validator: null,
    input: "date",
    visibleTo: ["supplier", "logistics", "comex"],
    after: "booking",
    group: "origin",
  },
  {
    key: "container_empty",
    actor: "supplier",
    validator: null,
    input: "file",
    visibleTo: ["supplier", "logistics"],
    after: "container_at_factory",
    group: "origin",
  },
  {
    key: "container_loaded",
    actor: "supplier",
    validator: "wellmix",
    input: "file_text",
    visibleTo: ["supplier", "logistics", "comex"],
    after: "container_empty",
    group: "origin",
  },
  {
    key: "container_sealed",
    actor: "supplier",
    validator: null,
    input: "text_file",
    visibleTo: ["supplier", "logistics", "comex"],
    after: "container_loaded",
    group: "origin",
  },
  {
    key: "container_at_port",
    actor: "supplier",
    validator: null,
    input: "date",
    visibleTo: ["supplier", "logistics", "comex"],
    after: "container_sealed",
    group: "origin",
  },
  {
    key: "container_tracking",
    actor: "comex_internal",
    validator: null,
    input: "text",
    visibleTo: [],
    after: "container_at_factory",
    group: "origin",
  },
  // Amostras (mapa R12 a R14; docs/SAMPLE_FLOW.md): abrem com o SKU aprovado.
  {
    key: "samples_picked",
    actor: "supplier",
    validator: null,
    input: "date",
    visibleTo: ["supplier", "marketing_agency"],
    group: "samples",
  },
  {
    key: "samples_brazil",
    actor: "supplier",
    validator: null,
    input: "text_file",
    visibleTo: ["supplier"],
    after: "samples_picked",
    group: "samples",
  },
  {
    key: "samples_china",
    actor: "supplier",
    validator: null,
    input: "text_file",
    visibleTo: ["supplier", "marketing_agency"],
    after: "samples_picked",
    group: "samples",
  },
  {
    // Show room do Brasil: a Wellmix confere peça a peça (cartão Amostras).
    key: "samples_brazil_received",
    actor: "wellmix",
    validator: null,
    input: "date",
    visibleTo: ["supplier"],
    after: "samples_brazil",
    group: "samples",
  },
  {
    key: "samples_china_received",
    actor: "marketing_agency",
    validator: null,
    input: "date",
    visibleTo: ["supplier", "marketing_agency"],
    after: "samples_china",
    group: "samples",
  },
  {
    // "Devolve": a amostra da China volta à trading para seguir com o
    // pedido; a trading confirma que recebeu. Só depois das fotos reais.
    key: "samples_returned",
    actor: "marketing_agency",
    validator: "supplier",
    input: "text",
    visibleTo: ["supplier", "marketing_agency"],
    after: "samples_china_received",
    group: "samples",
  },
  /*
   * Divergência no recebimento (mapa E24 a E27; dono, 14/11/2026;
   * docs/RECEIVING.md): os quatro passos nascem quando a contagem por SKU
   * acha a primeira divergência (receiving.ts, saveCounts); sem divergência
   * não existem. A qualidade comunica a Compras e o planner valida; depois,
   * em paralelo, o comprador registra a resposta do fornecedor (o fornecedor
   * também responde pelo portal) e a qualidade anexa a evidência, que o
   * analista do pedido valida; com as duas, o financeiro registra o
   * resultado e a diretoria de compras valida.
   */
  {
    key: "divergence_purchasing",
    actor: "quality",
    validator: "planner",
    input: "text",
    visibleTo: [],
    group: "divergence",
  },
  {
    key: "divergence_supplier",
    actor: "buyer",
    alsoBy: "supplier",
    validator: null,
    input: "reply",
    choices: ["accepts", "contests", "replaces"],
    visibleTo: ["supplier"],
    after: "divergence_purchasing",
    group: "divergence",
  },
  {
    key: "divergence_evidence",
    actor: "quality",
    validator: "wellmix",
    input: "text_file",
    visibleTo: [],
    after: "divergence_purchasing",
    group: "divergence",
  },
  {
    key: "divergence_finance",
    actor: "finance",
    validator: "purchasing_director",
    input: "outcome",
    choices: ["discount", "credit", "penalty", "none"],
    visibleTo: [],
    after: "divergence_evidence",
    alsoAfter: "divergence_supplier",
    group: "divergence",
  },
  // Certificação (Fase F, docs/CERTIFICATION.md): com o OCP do pedido.
  // Memorial descritivo: a certificadora (OCP) vinculada ao pedido preenche e
  // envia (dono, 14/11/2026; antes a Wellmix enviava e a certificadora
  // validava). Sem validação: o envio dela conclui o passo.
  {
    key: "cert_memorial",
    actor: "ocp",
    validator: null,
    input: "file",
    visibleTo: ["ocp"],
    group: "certification",
  },
  {
    key: "cert_lab",
    actor: "ocp",
    validator: null,
    input: "text_file",
    visibleTo: ["ocp"],
    after: "cert_memorial",
    group: "certification",
  },
  {
    key: "cert_registration",
    actor: "ocp",
    validator: "wellmix",
    input: "text_file",
    visibleTo: ["ocp", "comex"],
    after: "cert_lab",
    group: "certification",
  },
  // Selo de certificação: a certificadora envia o selo do pedido desde que
  // ele nasce; quem faz a arte (agência ou Wellmix) aplica o selo na arte da
  // embalagem, que corre em paralelo. A da agência, o time dela valida
  // (dono, 31/12/2026); a do Designer da Wellmix, a Wellmix confere.
  {
    key: "cert_seal",
    actor: "ocp",
    validator: null,
    input: "file_text",
    visibleTo: ["ocp", "agency"],
    group: "certification",
    seal: true,
  },
  {
    key: "cert_seal_art",
    actor: "agency",
    validator: "wellmix",
    input: "file",
    visibleTo: ["agency", "ocp"],
    after: "cert_seal",
    group: "certification",
    seal: true,
  },
];

export const stepTemplate = (key: ImportStepKey) =>
  IMPORT_STEPS.find((s) => s.key === key)!;

/** Passos da divergência no recebimento (mapa E24 a E27), na ordem. */
export const DIVERGENCE_STEPS: readonly ImportStepKey[] = IMPORT_STEPS.filter(
  (tpl) => groupOf(tpl) === "divergence",
).map((tpl) => tpl.key);

export const isDivergenceStep = (key: string) =>
  (DIVERGENCE_STEPS as readonly string[]).includes(key);

/** O pedido tem o caminho da divergência (as linhas dos passos existem). */
export const hasDivergence = (steps: readonly Pick<ImportStep, "key">[]) =>
  steps.some((s) => isDivergenceStep(s.key));

/**
 * Onde o pedido está para os passos do embarque, da divergência e do
 * rastreio (fase 5g: pelos marcos, não pela situação antiga):
 * - `live`: embarque, origem e desembaraço abertos (`shipmentStepsOpen`: o
 *   contrato concluído e o sinal resolvido; no pedido clássico, o contrato),
 *   a mesma regra da aba "Todos no passo";
 * - `divergence`: o caminho da divergência no recebimento anda (do
 *   Desembaraço em diante, com o pedido aberto);
 * - `tracking`: o rastreio diário do container (aberto e antes da Nota
 *   fiscal e transporte);
 * - `beforeDelivery`: antes da Entrega e recebimento (a Wellmix ainda tem
 *   passos do embarque e da certificação).
 */
export interface ImportPhaseInput {
  milestones?: readonly MilestoneProgressLike[] | null;
  downPayment?: DownPaymentState;
}

export function importPhase(
  order: Pick<Order, "status" | "flow">,
  input: ImportPhaseInput = {},
) {
  const open = isOrderOpen(order.status);
  const reached = (key: Parameters<typeof milestoneReached>[2]) =>
    milestoneReached(order, input.milestones, key);
  const live =
    open &&
    shipmentStepsOpen(order, input.milestones, input.downPayment ?? "absent");
  return {
    live,
    divergence: open && reached("customs"),
    tracking: live && !reached("invoice-transport"),
    beforeDelivery: open && !reached("delivery"),
  };
}

/**
 * Escolha e texto de um passo com escolhas ("reply", "outcome"): o valor é
 * guardado como "escolha:texto" (ou só a escolha).
 */
export function parseChoice(
  tpl: Pick<StepTemplate, "choices">,
  value: string | null | undefined,
): { choice: string | null; text: string | null } {
  if (!tpl.choices?.length || !value)
    return { choice: null, text: value ?? null };
  const at = value.indexOf(":");
  const head = at < 0 ? value : value.slice(0, at);
  if (!tpl.choices.includes(head)) return { choice: null, text: value };
  const text = at < 0 ? "" : value.slice(at + 1).trim();
  return { choice: head, text: text || null };
}

/*
 * Pedido de compra: packing list, invoice e BL saem dos documentos do
 * embarque (docs/SHIPPING_DOCS.md: fornecedor, trading e marítima, conferidos
 * pelo sistema). Os passos antigos do despachante e do agente não aparecem;
 * o "BL" fica, concluído sozinho quando o BL é conferido.
 */
const PURCHASE_HIDDEN_STEPS: readonly ImportStepKey[] = [
  "draft_bl",
  "invoice_packing",
  "invoice_signed",
];

/** O passo vale para o pedido (container na origem só no de compra; papéis antigos fora dele). */
export function stepApplies(
  order: Order,
  key: ImportStepKey,
  /** LPCO: o pedido tem produto de NCM que exige (lpcoApplies). */
  lpco = false,
  /**
   * Passos gravados do pedido: a divergência no recebimento só vale quando
   * a linha do passo existe (nasce na contagem com divergência). Sem a
   * lista, não vale.
   */
  steps?: readonly Pick<ImportStep, "key">[],
  /**
   * A arte com o selo vale (`sealArtApplies`): na reposição e na encomenda
   * sem certificado novo, a arte e o certificado já estão prontos e a
   * certificação não pede a arte com o selo (dono, 15/11/2026).
   */
  sealArt = true,
): boolean {
  if (key === "cert_seal_art" && !sealArt) return false;
  if (key === "lpco") return lpco;
  // Amostra emergencial (dono, 18/12/2026): só os passos do destino dela.
  if (key.startsWith("samples_") && !sampleStepApplies(order, key))
    return false;
  if (isDivergenceStep(key)) return !!steps?.some((s) => s.key === key);
  const purchase = isPurchaseFlow(order);
  if (EXW_STEPS.includes(key)) return isExwOrder(order);
  if (groupOf(stepTemplate(key)) === "origin") return purchase;
  return !(purchase && PURCHASE_HIDDEN_STEPS.includes(key));
}

const PARTNER_FIELD = {
  logistics: "logisticsId",
  comex: "comexId",
  ocp: "ocpId",
  agency: "agencyId",
  supplier: "supplierId",
  marketing_agency: "marketingAgencyId",
} as const;

/** Passos da certificação enviados no quadro em destaque do alto do cartão. */
export const CERT_FEATURED_STEPS: ImportStepKey[] = [
  "cert_seal",
  "cert_memorial",
];

/**
 * Passos que só a certificadora (OCP) vinculada ao pedido preenche e envia
 * (dono, 14/11/2026): o memorial descritivo e o selo (número e arquivo). A
 * Wellmix (inclusive o administrador) e o despachante só acompanham; sem
 * certificadora, a equipe interna vincula uma em Parceiros do pedido.
 */
export const OCP_ONLY_STEPS: readonly ImportStepKey[] = [
  "cert_memorial",
  "cert_seal",
];

export const isOcpOnlyStep = (key: ImportStepKey) =>
  OCP_ONLY_STEPS.includes(key);

/**
 * Link direto para a tarefa no pedido: o quadro em destaque (selo e memorial
 * a enviar) ou a linha do passo no cartão Certificação; embarque e
 * desembaraço, o cartão.
 */
export function stepLink(
  orderId: string,
  tpl: StepTemplate,
  action: "do" | "validate" = "validate",
): string {
  if (groupOf(tpl) === "origin")
    return `/app/orders/${orderId}#container-origin`;
  if (groupOf(tpl) === "samples") return `/app/orders/${orderId}#samples-flow`;
  if (groupOf(tpl) === "divergence")
    return `/app/orders/${orderId}#divergence-flow`;
  if (groupOf(tpl) !== "certification")
    return `/app/orders/${orderId}#import-flow`;
  if (action === "do" && CERT_FEATURED_STEPS.includes(tpl.key))
    return `/app/orders/${orderId}#certification-featured`;
  return `/app/orders/${orderId}#certification-step-${tpl.key}`;
}

/** Nome do cartão nos registros da auditoria. */
const auditLabel = (tpl: StepTemplate) =>
  groupOf(tpl) === "certification"
    ? "Certificação"
    : groupOf(tpl) === "origin"
      ? "Container na origem"
      : groupOf(tpl) === "samples"
        ? "Amostras"
        : groupOf(tpl) === "divergence"
          ? "Divergência no recebimento"
          : "Embarque/desembaraço";
/** Financeiro do pedido: permissão "Numerário" (padrão: função financeiro) ou admin. */
export const isFinance = (user: User) =>
  isAdmin(user) || (isWellmix(user) && can(user, "numerario.manage"));

/**
 * Funções da Wellmix resolvidas pela ação (Equipe → Funções e acessos): quem
 * tem a ação age pelo papel; o administrador sempre.
 */
const ACTOR_ACTION = {
  finance: "numerario.manage",
  comex_internal: "container.tracking",
  quality: "receiving.quality",
  buyer: "receiving.follow",
  planner: "approve.planner",
  purchasing_director: "approve.purchasingDirector",
} as const satisfies Partial<Record<StepActor, ActionKey>>;

type FunctionActor = keyof typeof ACTOR_ACTION;

const isFunctionActor = (actor: StepActor): actor is FunctionActor =>
  actor in ACTOR_ACTION;

/** O usuário é quem age (ou valida) por esse papel neste pedido? */
export function actsAs(user: User, order: Order, actor: StepActor): boolean {
  if (isFunctionActor(actor))
    return isAdmin(user) || (isWellmix(user) && can(user, ACTOR_ACTION[actor]));
  // O passo do parceiro que o pedido tem é só dele (dono, 02/01/2027;
  // src/lib/auth/partner-acts.ts).
  if (isWellmix(user))
    return actor === "wellmix" || !partnerAssigned(order, actor);
  if (actor === "wellmix") return false;
  // Certificação: o despachante do pedido (ou a certificadora designada).
  if (actor === "ocp") return isOrderCertifier(user, order);
  const field = PARTNER_FIELD[actor];
  // Pelo helper da Visão por perfil (docs/PROFILE_VIEW.md): na lente, o
  // parceiro do pedido é qualquer um do perfil.
  return (
    user.role === actor &&
    !!user.partyId &&
    ownsParty(user, order[field] as string | null)
  );
}

/**
 * Faz o passo: memorial e selo, só a certificadora (OCP) do pedido; os
 * demais, quem age pelo papel do passo (`actsAs`).
 */
function doesStep(user: User, order: Order, key: ImportStepKey): boolean {
  if (isOcpOnlyStep(key)) return isOrderOcp(user, order);
  const tpl = stepTemplate(key);
  if (actsAs(user, order, tpl.actor)) return true;
  // O parceiro que também responde pelo portal (o fornecedor do pedido).
  return !!tpl.alsoBy && !isWellmix(user) && actsAs(user, order, tpl.alsoBy);
}

/**
 * O parceiro do papel está designado no pedido? Certificação: o despachante
 * ou a certificadora (a certificação é do despachante, dono, 13/11/2026).
 */
const partnerAssigned = (order: Order, actor: keyof typeof PARTNER_FIELD) =>
  actor === "ocp" ? hasCertifier(order) : !!order[PARTNER_FIELD[actor]];

/**
 * Pode enviar o passo: quem age por ele. O passo da agência só é dela quando
 * é ela quem faz a arte; com a arte feita pela Wellmix nas configurações, a
 * agência do pedido só acompanha (a mesma regra do item "Arte" da etapa).
 */
export async function canSubmitStep(
  user: User,
  order: Order,
  key: ImportStepKey,
): Promise<boolean> {
  const tpl = stepTemplate(key);
  if (
    !stepApplies(
      order,
      key,
      key === "lpco" && (await lpcoApplies(order)),
      isDivergenceStep(key) ? await stepsOf(order.id) : undefined,
      key !== "cert_seal_art" ||
        !(await ordersWithoutSealArt([order])).has(order.id),
    )
  )
    return false;
  // Pedido de compra: o BL vem dos documentos do embarque, conferido.
  if (key === "bl" && isPurchaseFlow(order)) return false;
  // Recebimento no show room: pela conferência do cartão Amostras.
  if (key === "samples_brazil_received") return false;
  // Memorial e selo: só a certificadora (OCP) do pedido (dono, 14/11/2026).
  if (isOcpOnlyStep(key)) return isOrderOcp(user, order);
  // Arte com o selo: só quem travou o pedido no bolsão das agências (a
  // agência ou o Designer da Wellmix; o administrador sempre; D6b).
  if (tpl.actor === "agency")
    return makesArt(user, order, await loadRoutingContext());
  return doesStep(user, order, key);
}

/** Vê o passo: Wellmix sempre; o parceiro, se o passo é visível ao papel dele. */
export function canSeeStep(user: User, order: Order, key: ImportStepKey) {
  if (isWellmix(user)) return true;
  if (!canViewOrder(user, order)) return false;
  const visibleTo = stepTemplate(key).visibleTo;
  // O despachante certifica: vê o que a certificadora vê.
  if (user.role === "broker" && visibleTo.includes("ocp")) return true;
  return visibleTo.includes(user.role);
}

/** O card aparece para o usuário (vê algum passo). */
export function canSeeImportFlow(user: User, order: Order) {
  return IMPORT_STEPS.some((s) => canSeeStep(user, order, s.key));
}

async function stepsOf(orderId: string): Promise<ImportStep[]> {
  try {
    return await getStore().list("import_steps", { filter: { orderId } });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

const isDone = (step: ImportStep | undefined) => {
  if (!step) return false;
  const tpl = stepTemplate(step.key);
  return tpl.validator
    ? step.status === "validated"
    : step.status === "submitted" || step.status === "validated";
};

/** Passo concluído: validado (se tem quem valide) ou enviado. Control Tower usa. */
export const importStepDone = isDone;

/** Compra EXW: pedido de compra com algum produto EXW (dono, 14/11/2026). */
export const isExwOrder = (order: Pick<Order, "flow" | "incoterm">) =>
  isPurchaseFlow(order as Order) && order.incoterm === "EXW";

/** Passos só da compra EXW (transportadora e custos de origem). */
const EXW_STEPS: readonly ImportStepKey[] = [
  "origin_carrier",
  "origin_carrier_eta",
  "origin_costs",
];

/**
 * Passo anterior: o do modelo; na compra EXW, o container só chega à fábrica
 * depois dos custos de origem validados (mapa R17? → R17 → R18 → R19).
 */
function afterOf(key: ImportStepKey, order?: Order): ImportStepKey | undefined {
  if (key === "container_at_factory" && order && isExwOrder(order))
    return "origin_costs";
  const after = stepTemplate(key).after;
  // Pedido de amostras sem o envio com rastreio (dono, 18/12/2026): o
  // recebimento vem logo depois da retirada.
  if (
    after &&
    order &&
    after.startsWith("samples_") &&
    !sampleStepApplies(order, after)
  )
    return stepTemplate(after).after;
  return after;
}

/** O passo já pode ser feito (o anterior, ou os dois anteriores, concluídos)? */
/*
 * Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): no
 * pedido de compra, o agente de carga só faz o booking com o pedido numa
 * solicitação enviada pela Wellmix (a amostra emergencial vai direto, por
 * aéreo). `primeBookingGate` lê isso antes das contas de cada entrada
 * (envio, tela e Pendências); o pedido não lido segue como antes.
 */
const bookingGate = new Map<string, boolean>();

async function primeBookingGate(orders: readonly Order[]) {
  try {
    const { bookingReleasedIds, followsFreightBooking } =
      await import("./freight-booking");
    const watched = orders.filter(followsFreightBooking);
    if (!watched.length) return;
    const released = await bookingReleasedIds(watched);
    for (const o of watched) bookingGate.set(o.id, released.has(o.id));
  } catch (error) {
    console.error("[import-flow] solicitação de container", error);
  }
}

/** O booking do pedido espera a Solicitação de Container da Wellmix. */
const bookingHeld = (key: ImportStepKey, order?: Order) =>
  key === "booking" && !!order && bookingGate.get(order.id) === false;

function ready(key: ImportStepKey, steps: ImportStep[], order?: Order) {
  if (bookingHeld(key, order)) return false;
  const after = afterOf(key, order);
  const also = stepTemplate(key).alsoAfter;
  return (
    (!after || isDone(steps.find((s) => s.key === after))) &&
    (!also || isDone(steps.find((s) => s.key === also)))
  );
}

/** O anterior que ainda falta (para a tela dizer "aguardando X"). */
function pendingAfterOf(
  key: ImportStepKey,
  steps: ImportStep[],
  order?: Order,
): ImportStepKey | undefined {
  const after = afterOf(key, order);
  const also = stepTemplate(key).alsoAfter;
  if (after && !isDone(steps.find((s) => s.key === after))) return after;
  if (also && !isDone(steps.find((s) => s.key === also))) return also;
  return after;
}

/**
 * De quem é a vez num passo aberto (docs/TURNS.md): quem valida o que foi
 * enviado; senão, quem faz. O passo que espera o anterior está com quem faz
 * o anterior, e o booking sem a solicitação enviada (`held`), com a Wellmix.
 * As funções da Wellmix (financeiro, comex interno, qualidade…) e o parceiro
 * que o pedido não tem são com a Wellmix; a arte sem agência é do bolsão.
 */
export function importStepTurn(
  order: Order,
  key: ImportStepKey,
  steps: ImportStep[],
  options: { trading?: boolean; held?: boolean } = {},
): { party: TurnParty; waiting: boolean; key: ImportStepKey } {
  const partyOf = (actor: StepActor): TurnParty => {
    if (actor === "wellmix" || isFunctionActor(actor)) return "wellmix";
    if (actor === "agency")
      return !order.agencyId && order.designerUserId ? "designer" : "agency";
    if (actor === "supplier" && options.trading) return "trading";
    if (actor === "ocp") {
      if (hasOcp(order)) return "ocp";
      return hasCertifier(order) ? "broker" : "wellmix";
    }
    return partnerAssigned(order, actor) ? actor : "wellmix";
  };
  const tpl = stepTemplate(key);
  const step = steps.find((s) => s.key === key);
  if (tpl.validator && step?.status === "submitted")
    return { party: partyOf(tpl.validator), waiting: false, key };
  if (key === "booking" && options.held)
    return { party: "wellmix", waiting: true, key };
  if (!ready(key, steps, order)) {
    const before = pendingAfterOf(key, steps, order);
    if (
      before &&
      before !== key &&
      !isDone(steps.find((s) => s.key === before))
    )
      return {
        ...importStepTurn(order, before, steps, options),
        waiting: true,
      };
  }
  return { party: partyOf(tpl.actor), waiting: false, key };
}

async function loadOrder(orderId: string) {
  const order = await getStore().get("orders", orderId);
  if (!order) throw new ImportFlowError("order_not_found");
  if (order.status === "CANCELLED" || order.status === "CLOSED")
    throw new ImportFlowError("order_cancelled");
  return order;
}

/** Destino dos avisos para um papel do passo neste pedido. */
async function targetFor(
  order: Order,
  actor: StepActor,
): Promise<NotifyTarget> {
  // Quem faz a arte (quem travou o pedido no bolsão: a agência ou o Designer
  // da Wellmix; no bolsão, ninguém) e quem certifica (o despachante): o mesmo
  // destino das pendências.
  if (actor === "agency")
    return notifyTargetOf(artMakerRoute(order, await loadRoutingContext()));
  if (actor === "ocp")
    return notifyTargetOf(ocpRoute(order, await loadRoutingContext()));
  if (isFunctionActor(actor)) {
    const team = await getStore().list("users", {
      filter: { role: ["admin", "operator"], active: true },
    });
    const finance = holdersOf(
      team,
      ACTOR_ACTION[actor],
      await loadFunctionDefs(),
    );
    return {
      userIds: (finance.length ? finance : team.filter(isAdmin)).map(
        (u) => u.id,
      ),
    };
  }
  if (actor !== "wellmix") {
    const partyId = order[PARTNER_FIELD[actor]];
    if (partyId) return { role: actor, partyId };
  }
  // Wellmix (ou o parceiro que não foi designado): o analista do pedido ou a equipe.
  return order.ownerUserId
    ? { userIds: [order.ownerUserId] }
    : { role: ["admin", "operator"] };
}

/**
 * Certificação: quem faz o passo (docs/CERTIFICATION.md, "Quem recebe cada
 * tarefa"). Memorial e selo: a certificadora (OCP) do pedido (dono,
 * 14/11/2026); laudo e registro: o despachante; arte com o selo: quem faz a
 * arte.
 */
function certDoRoute(
  order: Order,
  tpl: StepTemplate,
  ctx: RoutingContext,
): Route {
  if (isOcpOnlyStep(tpl.key)) return certifierRoute(order, ctx);
  if (tpl.actor === "ocp") return ocpRoute(order, ctx);
  if (tpl.actor === "agency") return artMakerRoute(order, ctx);
  return internalRoute(order, ctx);
}

/**
 * Certificação: quem valida o passo enviado. A arte com o selo, quem pode
 * validar arte (o analista, se pode); o memorial, a certificadora (sem ela,
 * a Wellmix valida no lugar); o registro, o responsável interno. Quem enviou
 * nunca recebe a validação do próprio envio.
 */
function certValidateRoute(
  order: Order,
  tpl: StepTemplate,
  ctx: RoutingContext,
  submitterId: string | null,
): Route | null {
  if (!tpl.validator) return null;
  if (tpl.key === "cert_seal_art")
    return artValidatorRoute(order, ctx, submitterId);
  const route =
    tpl.validator === "ocp" ? ocpRoute(order, ctx) : internalRoute(order, ctx);
  return withoutSubmitter(route, ctx, submitterId);
}

export interface SubmitInput {
  value?: string | null;
  /**
   * Booking (dono, 21/12/2026): a data do agendamento e quantos containers,
   * com o número do booking.
   */
  bookingDate?: string | null;
  containerCount?: number | null;
  amount?: number | null;
  currency?: string | null;
  documentId?: string | null;
  /** Passo com escolhas ("reply", "outcome"): a escolha (uma das do modelo). */
  choice?: string | null;
  /**
   * Substituir o arquivo (quadro do alto da Certificação, dono, 14/11/2026):
   * troca só o arquivo de um documento já enviado. O número do selo (e o
   * resto do passo) fica como estava; o arquivo antigo continua nos
   * documentos do pedido e na auditoria.
   */
  replace?: boolean;
  /**
   * Arte com o selo já validada pelo time da agência: quem validou. Só
   * services/agency-review.ts marca.
   */
  agencyApprover?: User;
  /**
   * Passo que fecha com o dado que o próprio parceiro já enviou noutra tela
   * (a retirada das amostras). Só o serviço marca, nunca a ação da tela.
   */
  fromPartner?: boolean;
}

/** Documentos com "Substituir arquivo" no quadro do alto: o selo e o memorial. */
export const REPLACEABLE_STEPS: readonly ImportStepKey[] = CERT_FEATURED_STEPS;

/*
 * Amostras (docs/SAMPLE_FLOW.md): os passos só valem com o SKU aprovado e o
 * pedido de amostras; a amostra só volta à trading com as fotos reais de
 * todos os produtos aprovadas; e o container só é carregado depois que ela
 * voltou (a trading embarca a amostra com o pedido).
 */
async function assertSampleGates(
  order: Order,
  key: ImportStepKey,
  steps: ImportStep[],
) {
  const tpl = stepTemplate(key);
  if (groupOf(tpl) !== "samples" && key !== "container_loaded") return;
  const flow = await import("./sample-flow");
  if (groupOf(tpl) === "samples") {
    if (!(await flow.samplesApply(order)))
      throw new ImportFlowError("samples_closed");
    if (key === "samples_returned" && !(await flow.realMediaComplete(order)))
      throw new ImportFlowError("real_media_required");
    return;
  }
  // A emergencial que vai ao show room no Brasil não tem a devolução da
  // agência (dono, 23/12/2026): o carregamento não a espera.
  if (!sampleStepApplies(order, "samples_returned")) return;
  if (!(await flow.samplesOrdered(order))) return;
  const returned = steps.find((s) => s.key === "samples_returned");
  if (returned?.status !== "validated")
    throw new ImportFlowError("samples_return_required");
}

/** Quem age envia o passo (número, data, canal, valor e/ou arquivo). */
export async function submitStep(
  user: User,
  orderId: string,
  key: ImportStepKey,
  input: SubmitInput,
): Promise<ImportStep> {
  const order = await loadOrder(orderId);
  const tpl = stepTemplate(key);
  if (!input.fromPartner && !(await canSubmitStep(user, order, key)))
    throw new ForbiddenError();
  // Pedido pausado (canal cinza ou vermelho): nada anda até o admin retomar.
  (await import("./delivery")).assertNotPaused(order);
  const store = getStore();
  const steps = await stepsOf(orderId);
  if (key === "booking") {
    await primeBookingGate([order]);
    if (bookingHeld(key, order))
      throw new ImportFlowError("freight_booking_required");
    const { bookingLacksDocuments } = await import("./freight-booking");
    if (await bookingLacksDocuments(order.id))
      throw new ImportFlowError("freight_booking_document_required");
  }
  if (!ready(key, steps, order)) throw new ImportFlowError("previous_step");
  await assertSampleGates(order, key, steps);
  // Pedido de compra de antes, sem incoterm: o booking decide pelos produtos.
  if (key === "booking" && isPurchaseFlow(order) && !order.incoterm) {
    const { syncPurchaseIncoterm } = await import("./purchase-order");
    await syncPurchaseIncoterm(order.id);
  }
  const current = steps.find((s) => s.key === key);
  // Substituir: só o selo e o memorial, que já têm arquivo, por outro arquivo.
  const replacing = !!input.replace;
  if (replacing) {
    if (!REPLACEABLE_STEPS.includes(key))
      throw new ImportFlowError("replace_not_allowed");
    if (!current?.documentId) throw new ImportFlowError("replace_nothing");
    if (!input.documentId) throw new ImportFlowError("file_required");
  }
  if (current && tpl.validator && current.status === "validated")
    throw new ImportFlowError("already_validated");
  // O arquivo que veio do parceiro, a Wellmix não troca (dono, 31/12/2026).
  if (
    input.documentId &&
    input.documentId !== current?.documentId &&
    !(key === "cert_seal_art" && tookOverArt(user, order))
  )
    await assertFilesMine(
      user,
      [current?.documentId],
      (code) => new ImportFlowError(code),
    );
  // Passo com escolhas (divergência): a escolha vai no início do valor.
  const choice = tpl.choices ? (input.choice ?? null) : null;
  if (tpl.choices && !replacing && !tpl.choices.includes(choice ?? ""))
    throw new ImportFlowError("choice_required");
  // "Sem valor" no financeiro: nem valor nem arquivo obrigatórios.
  const noAmount = tpl.input === "outcome" && choice === "none";
  // O que cada tipo de passo exige. Na substituição, o número do selo (o
  // valor do passo) fica como estava: só o arquivo muda.
  const text = input.value?.trim() || null;
  const value = replacing
    ? (current?.value ?? null)
    : choice
      ? (text ? `${choice}:${text}` : choice).slice(0, 200)
      : text;
  const needsValue = ["text", "text_file", "channel", "date"].includes(
    tpl.input,
  );
  if (tpl.input === "reply" && !replacing && !text)
    throw new ImportFlowError("value_required");
  const needsFile =
    ["file", "text_file", "file_text", "money_file"].includes(tpl.input) ||
    (tpl.input === "outcome" && !noAmount);
  if (needsValue && !value) throw new ImportFlowError("value_required");
  if (
    tpl.input === "channel" &&
    !(CUSTOMS_CHANNELS as readonly string[]).includes(value ?? "")
  )
    throw new ImportFlowError("invalid_channel");
  const money =
    tpl.input === "money_file" || (tpl.input === "outcome" && !noAmount);
  if (money && !(input.amount && input.amount > 0))
    throw new ImportFlowError("amount_required");
  const documentId = input.documentId ?? current?.documentId ?? null;
  if (needsFile && !documentId) throw new ImportFlowError("file_required");
  if (documentId) {
    const doc = await store.get("documents", documentId);
    if (!doc || doc.orderId !== orderId)
      throw new ImportFlowError("file_required");
  }
  // Arte com o selo enviada pela agência: vale a validação do time dela, sem
  // a conferência da Wellmix (dono, 31/12/2026; docs/AGENCY_POOL.md).
  let approver: User | null = null;
  if (key === "cert_seal_art") {
    approver = input.agencyApprover ?? null;
    if (!approver) {
      const { holdForReview } = await import("./agency-review");
      if (
        await holdForReview(user, order, {
          kind: "seal",
          orderItemId: null,
          requirementId: null,
          documentId: documentId!,
        })
      )
        // O passo segue aberto até a validação.
        return (
          current ??
          store.create("import_steps", {
            orderId,
            key,
            status: "pending",
            value: null,
            amount: null,
            currency: null,
            documentId: null,
            submittedByUserId: null,
            submittedAt: null,
            validatedByUserId: null,
            validatedAt: null,
            rejectReason: null,
          })
        );
      if (user.role === "agency") approver = user;
    }
  }
  const now = new Date().toISOString();
  const data = {
    status: approver ? ("validated" as const) : ("submitted" as const),
    value,
    amount: money ? (input.amount ?? null) : null,
    currency: money ? (input.currency || "BRL").slice(0, 3) : null,
    documentId,
    submittedByUserId: user.id,
    submittedAt: now,
    validatedByUserId: approver?.id ?? null,
    validatedAt: approver ? now : null,
    rejectReason: null,
    ...(key === "booking" &&
    (input.bookingDate !== undefined || input.containerCount !== undefined)
      ? {
          bookingDate: input.bookingDate ?? null,
          containerCount: input.containerCount ?? null,
        }
      : {}),
  };
  let step: ImportStep;
  try {
    step = current
      ? await store.update("import_steps", current.id, data)
      : await store.create("import_steps", { orderId, key, ...data });
  } catch (error) {
    // Passo novo cujo valor ainda não foi publicado no banco (enum da
    // coluna "key", gravada só na criação da linha): a tela explica, em vez
    // de "erro inesperado".
    if (!current && isEnumPending(error))
      throw new ImportFlowError("schema_pending");
    throw error;
  }
  await audit(
    user,
    replacing ? "import.step_file_replaced" : "import.step_submitted",
    "order",
    orderId,
    replacing
      ? `${auditLabel(tpl)}: ${key} com arquivo substituído (o anterior fica nos documentos do pedido)`
      : `${auditLabel(tpl)}: ${key} enviado${value ? ` (${value})` : ""}${data.amount ? ` · ${data.currency} ${data.amount}` : ""}`,
    replacing ? { documentId: current?.documentId ?? null } : null,
    replacing ? { documentId } : null,
  );
  const link = stepLink(orderId, tpl);
  if (approver)
    await audit(
      approver,
      "import.step_validated",
      "order",
      orderId,
      `${auditLabel(tpl)}: ${key} validado pelo time da agência`,
    );
  else if (tpl.validator)
    await notify(await validatorTarget(order, tpl.validator, user, key), {
      link,
      kind: "action",
      text: (t) => ({
        subject: t("importFlow.notify.validate.subject", {
          n: String(order.number),
          step: t(`importFlow.step.${key}`),
        }),
        body: t("importFlow.notify.validate.body"),
      }),
    });
  // Canal vermelho/cinza: alerta à Wellmix (conferência física/documental demorada).
  if (key === "channel" && (value === "red" || value === "grey"))
    await notify(await targetFor(order, "wellmix"), {
      link,
      kind: "alert",
      actor: null,
      text: (t) => ({
        subject: t("importFlow.notify.channel.subject", {
          n: String(order.number),
          channel: t(`importFlow.channel.${value}`),
        }),
        body: t("importFlow.notify.channel.body"),
      }),
    });
  // E o pedido pausa por tempo indeterminado (mapa E11; dono, 14/11/2026).
  if (key === "channel" && (value === "red" || value === "grey"))
    await (await import("./delivery")).pauseForChannel(user, order, value);
  // Selo de certificação: vai para quem faz a arte (agência ou Wellmix).
  if (key === "cert_seal")
    await handOverSeal(user, order, steps, current ?? null, step);
  // Divergência: passo sem validação concluído libera o seguinte (E25 → E27).
  if (groupOf(tpl) === "divergence" && !tpl.validator)
    await notifyDivergenceNext(order, key, [
      ...steps.filter((s) => s.key !== key),
      step,
    ]);
  return step;
}

/**
 * Divergência no recebimento: os passos que dependiam deste e ficaram
 * prontos (com os dois anteriores concluídos, no caso do financeiro) avisam
 * quem faz; a resposta do fornecedor avisa também o fornecedor do pedido.
 */
async function notifyDivergenceNext(
  order: Order,
  key: ImportStepKey,
  steps: ImportStep[],
) {
  for (const next of IMPORT_STEPS) {
    if (next.after !== key && next.alsoAfter !== key) continue;
    if (!steps.some((s) => s.key === next.key)) continue;
    if (!ready(next.key, steps, order)) continue;
    if (isDone(steps.find((s) => s.key === next.key))) continue;
    const targets = [await targetFor(order, next.actor)];
    if (next.alsoBy === "supplier" && order.supplierId)
      targets.push({ role: "supplier", partyId: order.supplierId });
    for (const target of targets)
      await notify(target, {
        link: stepLink(order.id, next, "do"),
        kind: "action",
        text: (t) => ({
          subject: t("importFlow.notify.next.subject", {
            n: String(order.number),
            step: t(`importFlow.step.${next.key}`),
          }),
          body: t("importFlow.notify.next.body"),
        }),
      });
  }
}

/**
 * Primeira divergência na contagem do recebimento (receiving.ts,
 * saveCounts): nascem os quatro passos do caminho (mapa E24 a E27), em
 * "pendente", e a qualidade é avisada de que precisa comunicar a Compras.
 * Idempotente: os que já existem ficam como estão.
 */
export async function openDivergenceSteps(
  user: User,
  order: Order,
): Promise<ImportStep[]> {
  if (order.status === "CANCELLED" || order.status === "CLOSED") return [];
  const store = getStore();
  const steps = await stepsOf(order.id);
  const missing = DIVERGENCE_STEPS.filter(
    (key) => !steps.some((s) => s.key === key),
  );
  if (!missing.length) return [];
  const created: ImportStep[] = [];
  for (const key of missing)
    created.push(
      await store.create("import_steps", {
        orderId: order.id,
        key,
        status: "pending",
        value: null,
        amount: null,
        currency: null,
        documentId: null,
        submittedByUserId: null,
        submittedAt: null,
        validatedByUserId: null,
        validatedAt: null,
        rejectReason: null,
      }),
    );
  await audit(
    user,
    "import.divergence_opened",
    "order",
    order.id,
    "Divergência no recebimento: abertos Comunicar a Compras, Fornecedor, Evidência e Financeiro",
  );
  if (missing.includes("divergence_purchasing")) {
    const tpl = stepTemplate("divergence_purchasing");
    await notify(await targetFor(order, tpl.actor), {
      link: stepLink(order.id, tpl, "do"),
      kind: "action",
      text: (t) => ({
        subject: t("importFlow.notify.next.subject", {
          n: String(order.number),
          step: t(`importFlow.step.${tpl.key}`),
        }),
        body: t("importFlow.notify.next.body"),
      }),
    });
  }
  return created;
}

/**
 * Quem valida recebe o aviso. Quando a própria Wellmix enviou o passo que a
 * Wellmix valida e o aviso iria só para quem enviou (o analista do pedido),
 * ele vai para o resto da equipe: quem enviou não valida o próprio passo.
 */
async function validatorTarget(
  order: Order,
  validator: StepActor,
  submitter: User,
  key: ImportStepKey,
): Promise<NotifyTarget> {
  // Certificação: o mesmo destino da pendência de validar.
  const tpl = stepTemplate(key);
  if (groupOf(tpl) === "certification") {
    const route = certValidateRoute(
      order,
      tpl,
      await loadRoutingContext(),
      submitter.id,
    );
    if (route) return notifyTargetOf(route);
  }
  const target = await targetFor(order, validator);
  if (validator !== "wellmix" || !isWellmix(submitter)) return target;
  if (!target.userIds?.length) return target;
  if (target.userIds.some((id) => id !== submitter.id)) return target;
  const team = await getStore().list("users", {
    filter: { role: ["admin", "operator"], active: true },
  });
  const others = team.filter((u) => u.id !== submitter.id);
  return others.length ? { userIds: others.map((u) => u.id) } : target;
}

/** Valor novo de enum ainda não publicado no banco (esquema desatualizado). */
function isEnumPending(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    ["document_invalid_structure", "row_invalid_structure"].includes(
      String((error as { type?: unknown }).type ?? ""),
    ) ||
    /invalid (document|row) structure|not a valid enum|invalid.*enum/i.test(
      error.message,
    )
  );
}

/**
 * O selo chegou (ou foi trocado): quem faz a arte é avisado. Selo trocado com
 * a arte já enviada ou validada: o passo da arte reabre, porque a arte leva o
 * selo antigo. Reenviar sem mudar nada não avisa nem reabre.
 */
async function handOverSeal(
  user: User,
  order: Order,
  steps: ImportStep[],
  before: ImportStep | null,
  seal: ImportStep,
) {
  const replaced = !!before && before.status !== "pending";
  if (
    replaced &&
    before.documentId === seal.documentId &&
    (before.value ?? null) === (seal.value ?? null)
  )
    return;
  const link = stepLink(order.id, stepTemplate("cert_seal_art"), "do");
  const art = steps.find((s) => s.key === "cert_seal_art");
  // A arte à espera do time da agência também leva o selo antigo.
  if (replaced)
    await (await import("./agency-review")).supersedeReviews(order.id, "seal");
  if (
    replaced &&
    (art?.status === "submitted" || art?.status === "validated")
  ) {
    await getStore().update("import_steps", art.id, {
      status: "rejected",
      validatedByUserId: null,
      validatedAt: null,
      // A arte antiga leva o selo antigo: sai do passo, para o reenvio pedir
      // um arquivo novo (o antigo continua nos documentos do pedido).
      documentId: null,
      rejectReason: SEAL_REPLACED_REASON,
    });
    await audit(
      user,
      "import.step_rejected",
      "order",
      order.id,
      "Certificação: cert_seal_art reaberto (a certificadora trocou o selo)",
    );
  }
  await notify(await targetFor(order, "agency"), {
    link,
    kind: "action",
    text: (t) => ({
      subject: t(
        replaced
          ? "certFlow.notify.sealChanged.subject"
          : "certFlow.notify.sealReady.subject",
        { n: String(order.number) },
      ),
      body: t(
        replaced
          ? "certFlow.notify.sealChanged.body"
          : "certFlow.notify.sealReady.body",
      ),
    }),
  });
}

/**
 * Pedido novo (ou OCP designado depois): avisa a certificadora de que há um
 * selo a emitir; a pendência dela nasce junto. Todo pedido precisa de selo:
 * sem certificadora no pedido (nenhuma ou mais de uma ativa; com uma só ela
 * é designada sozinha), a Wellmix é avisada para vincular, e a pendência de
 * vincular fica com ela (só a certificadora envia o selo e o memorial).
 */
export async function notifySealRequested(order: Order): Promise<void> {
  if (order.status === "CANCELLED" || order.status === "CLOSED") return;
  // Selo e memorial: a certificadora (OCP) do pedido (dono, 14/11/2026).
  if (order.ocpId) {
    await notify(
      { role: "ocp", partyId: order.ocpId },
      {
        link: stepLink(order.id, stepTemplate("cert_seal"), "do"),
        kind: "action",
        text: (t) => ({
          subject: t("certFlow.notify.sealRequested.subject", {
            n: String(order.number),
          }),
          body: t("certFlow.notify.sealRequested.body"),
        }),
      },
    );
    return;
  }
  await notify(await targetFor(order, "wellmix"), {
    link: `/app/orders/${order.id}#order-partners`,
    kind: "action",
    text: (t) => ({
      subject: t("certFlow.notify.noOcp.subject", { n: String(order.number) }),
      body: t("certFlow.notify.noOcp.body"),
    }),
  });
}

/**
 * Parceiro trocado no pedido já criado (em "Parceiros" ou pela trava do
 * bolsão das agências). OCP novo: é avisado do selo ainda não enviado.
 * Agência ou Designer da Wellmix que travou (ou saiu): quem passa a fazer a
 * arte é avisado do selo que já chegou e ainda não foi aplicado.
 */
export async function notifySealPartner(
  order: Order,
  field: "ocpId" | "brokerId" | "agencyId" | "designerUserId",
  /** Quem estava no campo antes da troca (para não avisar de novo quem já fazia a arte). */
  previousPartyId?: string | null,
): Promise<void> {
  if (order.status === "CANCELLED" || order.status === "CLOSED") return;
  const steps = await stepsOf(order.id);
  const sealDone = isDone(steps.find((s) => s.key === "cert_seal"));
  // Certificadora vinculada ou trocada: o selo a emitir é dela. O
  // despachante (laudo e registro) não recebe o selo (dono, 14/11/2026).
  if (field === "ocpId" || field === "brokerId") {
    if (field === "ocpId" && hasOcp(order) && !sealDone)
      await notifySealRequested(order);
    return;
  }
  if (previousPartyId !== undefined) {
    // Quem faz a arte não mudou: nada a avisar.
    const ctx = await loadRoutingContext();
    const maker = (o: Order) => {
      const route = artMakerRoute(o, ctx);
      return JSON.stringify([
        route.party?.partyId ?? null,
        route.userIds ?? [],
      ]);
    };
    if (maker({ ...order, [field]: previousPartyId }) === maker(order)) return;
  }
  const art = steps.find((s) => s.key === "cert_seal_art");
  const artOpen = !art || art.status === "pending" || art.status === "rejected";
  if (!sealDone || !artOpen) return;
  await notify(await targetFor(order, "agency"), {
    link: stepLink(order.id, stepTemplate("cert_seal_art"), "do"),
    kind: "action",
    text: (t) => ({
      subject: t("certFlow.notify.sealReady.subject", {
        n: String(order.number),
      }),
      body: t("certFlow.notify.sealReady.body"),
    }),
  });
}

/** Selo de certificação visto por quem faz a arte (tela do briefing). */
export type SealState = "pending" | "ready" | "rejected" | "sent" | "done";

/**
 * Situação do selo para o usuário: aguardando a certificadora, disponível
 * para aplicar, arte com o selo recusada (refazer), enviada ou conferida.
 * Todo pedido tem selo;
 * nulo só para pedido cancelado ou encerrado, ou quando o usuário não vê o
 * passo (ou não é quem aplica o selo).
 */
export async function sealStateFor(
  user: User,
  order: Order,
): Promise<SealState | null> {
  // Pedido cancelado ou encerrado: os passos não aceitam mais envio.
  if (order.status === "CANCELLED" || order.status === "CLOSED") return null;
  if (!canSeeStep(user, order, "cert_seal")) return null;
  // De fora da Wellmix, só quem travou o pedido aplica o selo (D6b).
  if (!isWellmix(user) && !makesArt(user, order, await loadRoutingContext()))
    return null;
  const steps = await stepsOf(order.id);
  if (!isDone(steps.find((s) => s.key === "cert_seal"))) return "pending";
  const art = steps.find((s) => s.key === "cert_seal_art");
  if (isDone(art)) return "done";
  if (art?.status === "submitted") return "sent";
  // Com o time da agência: esperando a validação dele, ou devolvida.
  const { sealReviewState } = await import("./agency-review");
  const review = await sealReviewState(order);
  if (review) return review === "waiting" ? "sent" : "rejected";
  // Recusada pela Wellmix ou reaberta por selo trocado: refazer.
  return art?.status === "rejected" ? "rejected" : "ready";
}

/** Arquivo atual do selo de certificação do pedido (para o zip das artes). */
export async function sealDocumentId(orderId: string): Promise<string | null> {
  const seal = (await stepsOf(orderId)).find((s) => s.key === "cert_seal");
  return seal && isDone(seal) ? seal.documentId : null;
}

/** Quem valida aprova ou recusa (com motivo; volta para quem fez). */
export async function validateStep(
  user: User,
  orderId: string,
  key: ImportStepKey,
  decision: "validated" | "rejected",
  reason: string | null,
) {
  const order = await loadOrder(orderId);
  (await import("./delivery")).assertNotPaused(order);
  const tpl = stepTemplate(key);
  if (!tpl.validator) throw new ImportFlowError("no_validation");
  if (!actsAs(user, order, tpl.validator)) throw new ForbiddenError();
  // Arte com o selo: só quem pode validar arte (ação "Validar a arte" em
  // Equipe → Funções e acessos; o administrador sempre), como a validação da
  // arte do pedido de compra.
  if (key === "cert_seal_art" && !can(user, "art.validate"))
    throw new ForbiddenError();
  const step = (await stepsOf(orderId)).find((s) => s.key === key);
  if (!step || step.status !== "submitted")
    throw new ImportFlowError("invalid_status");
  if (decision === "rejected" && !reason?.trim())
    throw new ImportFlowError("reason_required");
  // Quem enviou não valida o próprio passo (exceto admin).
  if (ownsUser(user, step.submittedByUserId) && !isAdmin(user))
    throw new ImportFlowError("own_step");
  const updated = await getStore().update("import_steps", step.id, {
    status: decision,
    validatedByUserId: user.id,
    validatedAt: new Date().toISOString(),
    rejectReason: decision === "rejected" ? reason!.trim() : null,
  });
  await audit(
    user,
    decision === "validated" ? "import.step_validated" : "import.step_rejected",
    "order",
    orderId,
    `${auditLabel(tpl)}: ${key} ${decision === "validated" ? "validado" : `recusado (${reason})`}`,
  );
  // Booking pedido numa solicitação: o prazo recomeça e o agente refaz nela.
  const request =
    key === "booking" && decision === "rejected"
      ? await (await import("./freight-booking")).restartAnswer(orderId)
      : null;
  if (decision === "rejected")
    await notify(await targetFor(order, tpl.actor), {
      link: request ?? stepLink(orderId, tpl, "do"),
      kind: "action",
      text: (t) => ({
        subject: t("importFlow.notify.rejected.subject", {
          n: String(order.number),
          step: t(`importFlow.step.${key}`),
        }),
        body: t("importFlow.notify.rejected.body", { reason: reason ?? "—" }),
      }),
    });
  else if (groupOf(tpl) === "divergence")
    // Divergência: E24 libera o fornecedor e a evidência; E26, o financeiro.
    await notifyDivergenceNext(order, key, await stepsOf(orderId));
  else {
    // Próximo passo que dependia deste: avisa quem faz.
    const next = IMPORT_STEPS.find((s) => s.after === key);
    if (next)
      await notify(await targetFor(order, next.actor), {
        link: stepLink(orderId, next, "do"),
        kind: "action",
        text: (t) => ({
          subject: t("importFlow.notify.next.subject", {
            n: String(order.number),
            step: t(`importFlow.step.${next.key}`),
          }),
          body: t("importFlow.notify.next.body"),
        }),
      });
  }
  return updated;
}

export interface StepView {
  template: StepTemplate;
  step: ImportStep | null;
  ready: boolean;
  done: boolean;
  canSubmit: boolean;
  canValidate: boolean;
  /**
   * Certificação, visão interna da Wellmix: com quem está o passo aberto
   * agora (fazer ou validar) e o que falta designar. Nulo nos concluídos e
   * para quem é de fora.
   */
  assignee?: StepAssignee | null;
  /**
   * Data já preenchida no formulário: a do container vazio no local de carga é
   * a data de carregamento que o agente de carga informou (dono, 28/12/2026).
   */
  suggested?: string | null;
}

export interface StepAssignee {
  /** Validar o envio (senão, fazer o passo). */
  validating: boolean;
  via: RouteVia;
  /** Nome de quem recebe (empresa parceira ou logins); nulo: a equipe. */
  label: string | null;
  /** O que falta designar para a tarefa ter dono certo. */
  missing: MissingAssignment | null;
}

/** Arte com o selo do pedido com agência: quem valida é o time dela. */
const agencyChecksSeal = (
  order: Pick<Order, "agencyId">,
  key: ImportStepKey,
  step: ImportStep | null | undefined,
) =>
  key === "cert_seal_art" && !!order.agencyId && step?.status !== "submitted";

/** Passos que o usuário vê, com o que ele pode fazer em cada um. */
export async function importFlowView(
  user: User,
  order: Order,
  group: StepGroup = "import",
): Promise<StepView[]> {
  // Amostras: só no pedido de compra com amostras pedidas e o SKU aprovado.
  if (group === "samples") {
    const { samplesApply } = await import("./sample-flow");
    if (!(await samplesApply(order))) return [];
  }
  const steps = await stepsOf(order.id);
  if (group === "import") await primeBookingGate([order]);
  // Divergência no recebimento: só no pedido em que a contagem a achou.
  if (group === "divergence" && !hasDivergence(steps)) return [];
  // Pedido encerrado: só leitura.
  const open = isOrderOpen(order.status);
  const lpco = group === "import" && (await lpcoApplies(order));
  const sealArt =
    group !== "certification" ||
    !(await ordersWithoutSealArt([order])).has(order.id);
  const shown = IMPORT_STEPS.filter(
    (tpl) =>
      groupOf(tpl) === group &&
      // Container na origem só no pedido de compra; nele, sem os papéis antigos.
      stepApplies(order, tpl.key, lpco, steps, sealArt) &&
      canSeeStep(user, order, tpl.key),
  );
  // Passo da agência: só de quem travou o pedido no bolsão (a agência ou o
  // Designer da Wellmix; o administrador sempre; D6b).
  const agencyActs =
    !shown.some((tpl) => tpl.actor === "agency") ||
    makesArt(user, order, await loadRoutingContext());
  // Visão interna da Wellmix: com quem está cada passo aberto, pela mesma
  // regra das pendências (só onde há pendência).
  const ctx =
    group === "certification" && isWellmix(user) && open
      ? await loadRoutingContext()
      : null;
  const gate = ctx
    ? certGate(
        order,
        steps,
        isPurchaseFlow(order) && (await purchaseNeedsCertification(order)),
      )
    : null;
  const assigneeOf = async (
    tpl: StepTemplate,
    step: ImportStep | null,
  ): Promise<StepAssignee | null> => {
    if (!ctx || !gate) return null;
    const task = certTask(order, tpl, step ?? undefined, steps, ctx, gate);
    if (!task) return null;
    return {
      validating: task.kind === "cert_validate",
      via: task.route.via,
      label: await routeLabel(task.route, ctx),
      missing: task.route.missing ?? null,
    };
  };
  const artValidator = can(user, "art.validate");
  // O agente responde o booking na solicitação, por todos os pedidos dela.
  const inRequest =
    group === "import" &&
    user.role === "logistics" &&
    (
      await (
        await import("./freight-booking")
      ).answeredInBooking(user, [order.id])
    ).has(order.id);
  // O arquivo que veio do parceiro, a Wellmix não troca: sem formulário.
  const locked = await lockedFiles(
    user,
    steps.map((s) => s.documentId),
  );
  const partnerFile = (step: ImportStep | null) =>
    !!step?.documentId &&
    locked.has(step.documentId) &&
    !(step.key === "cert_seal_art" && tookOverArt(user, order));
  return Promise.all(
    shown.map(async (tpl) => {
      const step = steps.find((s) => s.key === tpl.key) ?? null;
      // Pedido de compra: o BL vem conferido dos documentos do embarque (sem
      // o draft do agente antes dele, e ninguém envia por aqui).
      const purchaseBl = tpl.key === "bl" && isPurchaseFlow(order);
      const isReady = purchaseBl || ready(tpl.key, steps, order);
      const done = isDone(step ?? undefined);
      return {
        template: purchaseBl
          ? { ...tpl, after: undefined }
          : {
              ...tpl,
              after: pendingAfterOf(tpl.key, steps, order),
              // Pedido com agência: o time dela valida. O que já está com a
              // Wellmix (enviado por ela, ou antes de 31/12/2026) segue nela.
              ...(agencyChecksSeal(order, tpl.key, step)
                ? { validator: "agency" as const }
                : {}),
            },
        step,
        ready: isReady,
        done,
        canSubmit:
          open &&
          !purchaseBl &&
          !(tpl.key === "booking" && inRequest) &&
          tpl.key !== "samples_brazil_received" &&
          isReady &&
          !(tpl.validator && step?.status === "validated") &&
          !partnerFile(step) &&
          // Memorial e selo: só a certificadora (OCP) do pedido; quem mais
          // vê o passo só acompanha (situação e arquivo).
          doesStep(user, order, tpl.key) &&
          (tpl.actor !== "agency" || agencyActs),
        canValidate:
          open &&
          !!tpl.validator &&
          step?.status === "submitted" &&
          actsAs(user, order, tpl.validator) &&
          // Arte com o selo: só quem pode validar arte.
          (tpl.key !== "cert_seal_art" || artValidator) &&
          (!ownsUser(user, step.submittedByUserId) || isAdmin(user)),
        assignee: await assigneeOf(tpl, step),
        suggested:
          tpl.key === "container_at_factory"
            ? (steps
                .find((s) => s.key === "booking")
                ?.bookingDate?.slice(0, 10) ?? null)
            : null,
      };
    }),
  );
}

/** Acesso ao arquivo de um passo: quem vê o passo. */
export async function canAccessStepDocument(
  user: User,
  documentId: string,
): Promise<boolean> {
  const store = getStore();
  let rows: ImportStep[] = [];
  try {
    rows = await store.list("import_steps", { filter: { documentId } });
  } catch (error) {
    if (isSchemaMissing(error)) return false;
    throw error;
  }
  for (const row of rows) {
    const order = await store.get("orders", row.orderId);
    if (order && canSeeStep(user, order, row.key)) return true;
  }
  return false;
}

export interface ImportTaskDraft {
  /** Embarque/desembaraço (import_*) ou certificação (cert_*): fazer ou validar. */
  kind: "import_step" | "import_validate" | "cert_step" | "cert_validate";
  order: Order;
  key: ImportStepKey;
  /** Desde quando o passo está com quem o vê (envio a validar; passo anterior concluído). */
  sinceAt?: string | null;
  /** Certificação: link direto para a tarefa no pedido. */
  link?: string;
  /** Certificação: o que falta designar (sinalizado na pendência e no cartão). */
  missing?: MissingAssignment | null;
  /** Certificação: dono da pendência no painel de SLA (quem a recebeu). */
  ownerUserId?: string | null;
}

export interface ImportTasksOptions {
  /**
   * Painel de SLA: as pendências da certificação que estão com qualquer
   * login da Wellmix (não só com o usuário), para acompanhar a equipe.
   */
  team?: boolean;
}

/**
 * Pedidos de compra cujos produtos exigem certificação: os que têm o item
 * "Certificado" na Preparação (mapa do processo, P6). Sem exigência, o selo,
 * o memorial e a arte com o selo não viram pendência.
 */
export async function purchaseOrdersNeedingCert(
  orders: Pick<Order, "id" | "flow">[],
): Promise<Set<string>> {
  const ids = orders.filter(isPurchaseFlow).map((o) => o.id);
  if (!ids.length) return new Set();
  const { listColumns } = await import("@/lib/db/lookup");
  const rows = await listColumns(
    getStore(),
    "requirements",
    ["orderId", "key"],
    { filter: { orderId: ids } },
  );
  return new Set(
    rows
      .filter((r) => baseKeyOf(r.key) === LANE_KEYS.certificate)
      .map((r) => r.orderId),
  );
}

/**
 * A arte com o selo vale para o pedido (dono, 15/11/2026)? Não no pedido de
 * compra com certificado e sem arte final: a reposição e a encomenda sem
 * certificado novo (a arte final só nasce com certificado novo, ou no
 * pedido do Book). Pelas chaves dos itens do pedido.
 */
export function sealArtApplies(
  order: Pick<Order, "flow">,
  requirementKeys: readonly string[],
): boolean {
  if (!isPurchaseFlow(order)) return true;
  const bases = requirementKeys.map(baseKeyOf);
  return (
    !bases.includes(LANE_KEYS.certificate) || bases.includes(LANE_KEYS.artFinal)
  );
}

/** Pedidos (dos dados) em que a arte com o selo não vale (`sealArtApplies`). */
export async function ordersWithoutSealArt(
  orders: Pick<Order, "id" | "flow">[],
): Promise<Set<string>> {
  const ids = orders.filter(isPurchaseFlow).map((o) => o.id);
  if (!ids.length) return new Set();
  const { listColumns } = await import("@/lib/db/lookup");
  const rows = await listColumns(
    getStore(),
    "requirements",
    ["orderId", "key"],
    { filter: { orderId: ids } },
  );
  const keys = new Map<string, string[]>();
  for (const r of rows)
    keys.set(r.orderId, [...(keys.get(r.orderId) ?? []), r.key]);
  return new Set(
    orders
      .filter(
        (o) => isPurchaseFlow(o) && !sealArtApplies(o, keys.get(o.id) ?? []),
      )
      .map((o) => o.id),
  );
}

/** O pedido de compra exige certificação (a tela avisa quando não exige). */
export async function purchaseNeedsCertification(
  order: Pick<Order, "id" | "flow">,
): Promise<boolean> {
  return (await purchaseOrdersNeedingCert([order])).has(order.id);
}

/**
 * Pendências: o parceiro (comex, agente de carga, fornecedor, OCP, agência)
 * faz os passos dele que estão prontos; quem valida, os enviados; o
 * financeiro, o numerário. A Wellmix só ganha pendência de embarque e
 * desembaraço quando valida ou quando o passo é dela (DANFE).
 *
 * Certificação (docs/CERTIFICATION.md, "Quem recebe cada tarefa"): cada passo
 * vai para um login certo, pelo que o pedido já tem (cert-art-routing): o
 * selo, a certificadora (sem ela, quem designa: o analista ou a equipe); o
 * memorial, o analista, e a validação dele, a certificadora; a arte com o
 * selo, o designer do pedido, a agência que faz a arte ou a Wellmix, e a
 * validação, quem pode validar arte. O selo vale para todo pedido, desde que
 * ele nasce; memorial, laudo e registro, com OCP designado ou passo deles já
 * começado, a partir da Preparação. Pedido de compra: só com produto que
 * exige certificação (P6), e o memorial desde que o pedido nasce.
 */

export async function importTasks(
  user: User,
  orders: Order[],
  options: ImportTasksOptions = {},
): Promise<ImportTaskDraft[]> {
  const open = orders.filter((o) => isOrderOpen(o.status));
  if (!open.length) return [];
  await primeBookingGate(open);
  let rows: ImportStep[] = [];
  try {
    rows = await getStore().list("import_steps", {
      filter: { orderId: open.map((o) => o.id) },
    });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  // Fase 5g: onde cada pedido está pelos marcos gravados e pelo sinal.
  const phaseOf = await importPhases(open);
  const out: ImportTaskDraft[] = [];
  // Certificação: quem recebe cada passo, lido uma vez para a lista toda.
  const ctx = await loadRoutingContext();
  const certPurchase = await purchaseOrdersNeedingCert(open);
  const noSealArt = await ordersWithoutSealArt(open);
  // Wellmix: a mesma regra que o resumo do pedido guarda (docs/RESUMOS.md),
  // em duas partes: o que não depende de quem vê e, na hora, para quem é.
  if (isWellmix(user)) {
    const today = brasiliaDay();
    for (const order of open) {
      const steps = rows.filter((r) => r.orderId === order.id);
      out.push(
        ...routeImportCandidates(
          user,
          order,
          wellmixImportCandidates(
            order,
            steps,
            certPurchase.has(order.id),
            await lpcoApplies(order),
            !noSealArt.has(order.id),
            phaseOf.get(order.id),
          ),
          ctx,
          today,
          options,
        ),
      );
    }
    return out;
  }
  // Já enviada e com o time da agência: sai de "aplicar o selo".
  const sealsWaiting =
    user.role === "agency"
      ? await (
          await import("./agency-review")
        ).sealsInReview(open.map((o) => o.id))
      : new Set<string>();
  for (const order of open) {
    const steps = rows.filter((r) => r.orderId === order.id);
    const phase = importPhase(order, phaseOf.get(order.id));
    const importLive = phase.live;
    const gate = certGate(order, steps, certPurchase.has(order.id));
    // Amostras: só com o pedido de amostras e o SKU aprovado.
    const samplesOn =
      isPurchaseFlow(order) &&
      (await (await import("./sample-flow")).samplesApply(order));
    const lpco = importLive && (await lpcoApplies(order));
    for (const tpl of IMPORT_STEPS) {
      const cert = groupOf(tpl) === "certification";
      const divergence = groupOf(tpl) === "divergence";
      if (divergence ? !phase.divergence : !cert && !importLive) continue;
      if (groupOf(tpl) === "samples" && !samplesOn) continue;
      // Container na origem só no pedido de compra; nele, sem os papéis antigos.
      if (!stepApplies(order, tpl.key, lpco, steps, !noSealArt.has(order.id)))
        continue;
      const step = steps.find((s) => s.key === tpl.key);
      if (tpl.key === "cert_seal_art" && sealsWaiting.has(order.id)) continue;
      if (cert) {
        const candidate = certCandidate(order, tpl, step, steps, gate);
        const task = candidate && routeCert(order, tpl, candidate, ctx);
        if (!task) continue;
        const { route, ...draft } = task;
        if (!reaches(user, route)) continue;
        // Quem enviou não valida o próprio envio.
        if (
          draft.kind === "cert_validate" &&
          ownsUser(user, step?.submittedByUserId)
        )
          continue;
        out.push({
          ...draft,
          order,
          ownerUserId: routeOwnerUserId(route, order, ctx),
        });
        continue;
      }
      // Validar o que foi enviado.
      if (
        tpl.validator &&
        step?.status === "submitted" &&
        !ownsUser(user, step.submittedByUserId) &&
        actsAs(user, order, tpl.validator)
      ) {
        out.push({
          kind: "import_validate",
          order,
          key: tpl.key,
          sinceAt: step.submittedAt,
          link: stepLink(order.id, tpl),
        });
        continue;
      }
      // Fazer (ou refazer) o passo. O rastreio do container é todo dia, até
      // a chegada: a pendência volta quando o último registro não é de hoje.
      const todo =
        !step ||
        step.status === "pending" ||
        step.status === "rejected" ||
        (tpl.key === "container_tracking" &&
          phase.tracking &&
          brasiliaDay(step.submittedAt ?? "") < brasiliaDay());
      if (!todo || !ready(tpl.key, steps, order)) continue;
      // Pedido de compra: o BL vem conferido dos documentos do embarque.
      if (tpl.key === "bl" && isPurchaseFlow(order)) continue;
      // Quem faz (e o fornecedor que responde a divergência pelo portal).
      if (!doesStep(user, order, tpl.key)) continue;
      // Passo de quem faz a arte: só de quem travou o pedido (D6b).
      if (tpl.actor === "agency" && !makesArt(user, order, ctx)) continue;
      out.push({
        kind: "import_step",
        order,
        key: tpl.key,
        link: stepLink(order.id, tpl, "do"),
        sinceAt: doSinceAt(tpl, step, steps),
      });
    }
  }
  return out;
}

/**
 * Marcos gravados e sinal de cada pedido (fase 5g), para `importPhase`.
 * Tabela ainda não publicada: sem marcos (a regra cai na situação).
 */
async function importPhases(
  orders: readonly Order[],
): Promise<Map<string, ImportPhaseInput>> {
  const ids = orders.map((o) => o.id);
  const out = new Map<string, ImportPhaseInput>();
  if (!ids.length) return out;
  const store = getStore();
  const [rows, payments] = await Promise.all([
    store
      .list("order_milestones", { filter: { orderId: ids } })
      .catch(() => []),
    store.list("requirements", {
      filter: { orderId: ids, key: "down_payment" },
    }),
  ]);
  for (const id of ids)
    out.set(id, {
      milestones: rows.filter((r) => r.orderId === id),
      downPayment: downPaymentStateOf(payments.filter((r) => r.orderId === id)),
    });
  return out;
}

/** Recusado: desde a recusa; senão, desde que o passo anterior fechou. */
function doSinceAt(
  tpl: StepTemplate,
  step: ImportStep | undefined,
  steps: ImportStep[],
): string | null {
  return step?.status === "rejected"
    ? step.validatedAt
    : tpl.after
      ? (steps.find((x) => x.key === tpl.after)?.validatedAt ?? null)
      : null;
}

/** Papéis dos passos que a Wellmix faz e valida sempre (os demais, só no lugar do parceiro). */
const WELLMIX_DOES: readonly StepActor[] = [
  "wellmix",
  "finance",
  "comex_internal",
  "quality",
  "buyer",
];

/** Quem valida pela Wellmix sempre (o resto, só no lugar do parceiro que falta). */
const WELLMIX_VALIDATES: readonly StepActor[] = [
  "wellmix",
  "finance",
  "comex_internal",
  "planner",
  "purchasing_director",
];

/**
 * Pendência de embarque, desembaraço ou certificação da Wellmix antes de
 * saber quem vê (guardada no resumo do pedido, docs/RESUMOS.md). Guarda o
 * que a escolha do login usa: quem enviou (não valida o próprio envio), o
 * papel de quem faz ou valida e, no rastreio do container, o dia do último
 * registro (a pendência volta quando ele não é de hoje). A rota da
 * certificação é calculada na leitura, com o encaminhamento do momento.
 */
export type ImportCandidate =
  | {
      c: "cert";
      key: ImportStepKey;
      mode: "do" | "validate";
      sinceAt: string | null;
      submitterId: string | null;
    }
  | {
      c: "step";
      key: ImportStepKey;
      validate?: {
        validator: StepActor;
        submitterId: string | null;
        sinceAt: string | null;
      };
      do?: {
        actor: StepActor;
        sinceAt: string | null;
        /** Rastreio do container já registrado: o dia do último registro. */
        tracking?: string;
      };
    };

/**
 * Pendências de embarque, desembaraço e certificação da Wellmix num pedido,
 * antes de saber quem vê (função pura). `purchaseNeedsCert`: pedido de
 * compra com produto que exige certificação.
 */
export function wellmixImportCandidates(
  order: Order,
  steps: ImportStep[],
  purchaseNeedsCert: boolean,
  /** LPCO: o pedido tem produto de NCM que exige (lpcoApplies). */
  lpcoRequired = false,
  /** A arte com o selo vale (`sealArtApplies`). */
  sealArt = true,
  /** Marcos e sinal do pedido (fase 5g, `importPhase`). */
  phaseInput: ImportPhaseInput = {},
): ImportCandidate[] {
  if (order.status === "CLOSED" || order.status === "CANCELLED") return [];
  const out: ImportCandidate[] = [];
  const phase = importPhase(order, phaseInput);
  const importLive = phase.live;
  const gate = certGate(order, steps, purchaseNeedsCert);
  const lpco = importLive && lpcoRequired;
  for (const tpl of IMPORT_STEPS) {
    const cert = groupOf(tpl) === "certification";
    // Divergência no recebimento: do desembaraço à entrega, com as linhas.
    if (groupOf(tpl) === "divergence") {
      if (!phase.divergence) continue;
    } else if (!cert && !importLive) continue;
    // Container na origem só no pedido de compra; nele, sem os passos antigos
    // do despachante e do agente (docs/SHIPPING_DOCS.md).
    if (!stepApplies(order, tpl.key, lpco, steps, sealArt)) continue;
    // Amostras: passos da trading e da agência na China, nunca da Wellmix
    // por esta lista (docs/SAMPLE_FLOW.md).
    if (groupOf(tpl) === "samples") continue;
    const step = steps.find((s) => s.key === tpl.key);
    if (cert) {
      const candidate = certCandidate(order, tpl, step, steps, gate);
      if (candidate) out.push(candidate);
      continue;
    }
    const candidate: Extract<ImportCandidate, { c: "step" }> = {
      c: "step",
      key: tpl.key,
    };
    // Validar o que foi enviado: a Wellmix só valida no lugar do parceiro
    // quando ele não foi designado.
    if (
      tpl.validator &&
      step?.status === "submitted" &&
      (WELLMIX_VALIDATES.includes(tpl.validator) ||
        (tpl.validator !== "supplier" &&
          !isFunctionActor(tpl.validator) &&
          !partnerAssigned(order, tpl.validator as keyof typeof PARTNER_FIELD)))
    )
      candidate.validate = {
        validator: tpl.validator,
        submitterId: step.submittedByUserId ?? null,
        sinceAt: step.submittedAt,
      };
    // Fazer (ou refazer) o passo: o dela, o do financeiro, o do comex
    // interno e o de quem faz a arte (quando não é a agência).
    const always =
      !step || step.status === "pending" || step.status === "rejected";
    const tracking =
      !always && tpl.key === "container_tracking" && phase.tracking;
    if (
      (always || tracking) &&
      ready(tpl.key, steps, order) &&
      // Pedido de compra: o BL vem conferido dos documentos do embarque.
      !(tpl.key === "bl" && isPurchaseFlow(order)) &&
      (tpl.actor === "agency" || WELLMIX_DOES.includes(tpl.actor))
    )
      candidate.do = {
        actor: tpl.actor,
        sinceAt: doSinceAt(tpl, step, steps),
        ...(tracking
          ? { tracking: (step?.submittedAt ?? "").slice(0, 10) }
          : {}),
      };
    if (candidate.validate || candidate.do) out.push(candidate);
  }
  return out;
}

/**
 * As pendências de um pedido que são deste login da Wellmix (função pura
 * sobre o encaminhamento do momento e o dia de hoje, AAAA-MM-DD em Brasília).
 * `team`: painel de SLA, a certificação de qualquer login da Wellmix.
 */
export function routeImportCandidates(
  user: User,
  order: Order,
  candidates: ImportCandidate[],
  ctx: RoutingContext,
  today: string,
  options: ImportTasksOptions = {},
): ImportTaskDraft[] {
  const teamView = isWellmix(user) && !!options.team;
  const mine = (route: Route) =>
    teamView
      ? !!route.team ||
        (route.userIds ?? []).some((id) => ctx.team.some((u) => u.id === id))
      : reaches(user, route);
  const out: ImportTaskDraft[] = [];
  for (const candidate of candidates) {
    const tpl = stepTemplate(candidate.key);
    if (candidate.c === "cert") {
      const task = routeCert(order, tpl, candidate, ctx);
      if (!task) continue;
      const { route, ...draft } = task;
      if (!mine(route)) continue;
      if (draft.kind === "cert_validate" && !teamView) {
        // Quem enviou não valida o próprio envio; a arte com o selo, só
        // quem pode validar arte.
        if (ownsUser(user, candidate.submitterId)) continue;
        if (tpl.key === "cert_seal_art" && !canValidateArt(user, ctx)) continue;
      }
      out.push({
        ...draft,
        order,
        ownerUserId: routeOwnerUserId(route, order, ctx),
      });
      continue;
    }
    const v = candidate.validate;
    if (
      v &&
      !ownsUser(user, v.submitterId) &&
      actsAs(user, order, v.validator)
    ) {
      out.push({
        kind: "import_validate",
        order,
        key: candidate.key,
        sinceAt: v.sinceAt,
        link: stepLink(order.id, tpl),
      });
      continue;
    }
    const d = candidate.do;
    if (!d) continue;
    // Rastreio do container: de novo quando o último registro não é de hoje.
    if (d.tracking !== undefined && !(d.tracking < today)) continue;
    if (!actsAs(user, order, d.actor)) continue;
    // Passo de quem faz a arte: só de quem travou o pedido (o Designer da
    // Wellmix; a agência e o bolsão não são da Wellmix; D6b).
    if (d.actor === "agency" && !mine(artMakerRoute(order, ctx))) continue;
    out.push({
      kind: "import_step",
      order,
      key: candidate.key,
      sinceAt: d.sinceAt,
      link: stepLink(order.id, tpl, "do"),
    });
  }
  return out;
}

interface CertGate {
  /** A certificação vale no pedido (pedido de compra: só com produto que exige, P6). */
  on: boolean;
  /** Memorial, laudo e registro valem (OCP designado ou passo começado). */
  classicCert: boolean;
  /** Laudo ou registro já começados (pedido antigo segue o caminho dele). */
  classicDeep: boolean;
}

/**
 * Quando cada passo da certificação vira pendência. Memorial, laudo e
 * registro: com OCP designado ou passo deles começado; com o pedido
 * recém-criado ninguém ganha a pendência de começar, mas o que já começou
 * pelo cartão segue (validar, passo seguinte). Pedido de compra: só com
 * produto que exige certificação, e o memorial desde que ele nasce (vai
 * junto com o selo).
 */
function certGate(
  order: Order,
  steps: ImportStep[],
  purchaseNeedsCert: boolean,
): CertGate {
  const purchase = isPurchaseFlow(order);
  const on = !purchase || purchaseNeedsCert;
  const classicStarted = steps.some((s) => {
    const tpl = stepTemplate(s.key);
    return groupOf(tpl) === "certification" && !tpl.seal;
  });
  return {
    on,
    classicCert: purchase
      ? on
      : order.status === "ORDER_CREATED"
        ? classicStarted
        : // O memorial é da certificadora (dono, 14/11/2026): com ela
          // vinculada, vale como com o despachante.
          hasCertifier(order) || hasOcp(order) || classicStarted,
    classicDeep: steps.some(
      (s) => s.key === "cert_lab" || s.key === "cert_registration",
    ),
  };
}

/**
 * Passos que ainda vão ser deste login da Wellmix e não são pendência agora
 * (linha do tempo do operador, em cinza; src/lib/services/order-timeline.ts).
 * Mesmas regras das pendências: na certificação, quem faz e quem valida cada
 * passo (certCandidate, certDoRoute e certValidateRoute); no embarque e
 * desembaraço, o lado da Wellmix (o
 * responsável interno, `analyst`) e o numerário (o financeiro). `openKeys`:
 * os passos que já são pendência dele agora (não contam de novo).
 */
export async function laterStepsFor(
  user: User,
  order: Order,
  options: { analyst: boolean; openKeys: ReadonlySet<string> },
): Promise<{ certification: number; import: number }> {
  const out = { certification: 0, import: 0 };
  if (
    !isWellmix(user) ||
    order.status === "CLOSED" ||
    order.status === "CANCELLED"
  )
    return out;
  const steps = await stepsOf(order.id);
  const ctx = await loadRoutingContext();
  const gate = certGate(
    order,
    steps,
    isPurchaseFlow(order) ? await purchaseNeedsCertification(order) : false,
  );
  const noSealArt = (await ordersWithoutSealArt([order])).has(order.id);
  for (const tpl of IMPORT_STEPS) {
    if (options.openKeys.has(tpl.key)) continue;
    if (tpl.key === "cert_seal_art" && noSealArt) continue;
    const step = steps.find((x) => x.key === tpl.key);
    if (isDone(step)) continue;
    const group = groupOf(tpl);
    if (group === "certification") {
      if (!gate.on || (!tpl.seal && !gate.classicCert)) continue;
      const submitted = step?.status === "submitted";
      // Laudo e registro só valem no pedido que já os começou (certTask).
      const inPlay =
        submitted ||
        ((tpl.seal || tpl.key === "cert_memorial" || gate.classicDeep) &&
          !(
            tpl.actor === "ocp" &&
            !isOcpOnlyStep(tpl.key) &&
            !hasCertifier(order)
          ));
      if (!inPlay) continue;
      const doing = !submitted && reaches(user, certDoRoute(order, tpl, ctx));
      const validateRoute = certValidateRoute(
        order,
        tpl,
        ctx,
        step?.submittedByUserId ?? null,
      );
      const validating =
        !!validateRoute &&
        !agencyChecksSeal(order, tpl.key, step) &&
        reaches(user, validateRoute) &&
        !ownsUser(user, step?.submittedByUserId) &&
        (tpl.key !== "cert_seal_art" || canValidateArt(user, ctx));
      if (doing || validating) out.certification++;
      continue;
    }
    if (group !== "import") continue;
    // O lado da Wellmix: fazer (o responsável interno; o numerário, o
    // financeiro) e validar no lugar do parceiro que o pedido não tem.
    const side = (role: StepActor | null) =>
      role === "finance"
        ? isFinance(user)
        : role === "wellmix"
          ? options.analyst
          : !!role &&
            role !== "supplier" &&
            role !== "comex_internal" &&
            role !== "agency" &&
            !isFunctionActor(role) &&
            !partnerAssigned(order, role as keyof typeof PARTNER_FIELD) &&
            options.analyst;
    const doing =
      step?.status !== "submitted" &&
      (tpl.actor === "finance" || tpl.actor === "wellmix") &&
      side(tpl.actor);
    if (doing || side(tpl.validator)) out.import++;
  }
  return out;
}

/**
 * Passo da certificação que pede algo agora (fazer ou validar), antes de
 * saber para quem vai; nulo quando o passo não pede nada.
 */
function certCandidate(
  order: Order,
  tpl: StepTemplate,
  step: ImportStep | undefined,
  steps: ImportStep[],
  gate: CertGate,
): Extract<ImportCandidate, { c: "cert" }> | null {
  if (!gate.on) return null;
  if (!tpl.seal && !gate.classicCert) return null;
  // Validar o que foi enviado.
  if (tpl.validator && step?.status === "submitted")
    return {
      c: "cert",
      key: tpl.key,
      mode: "validate",
      sinceAt: step.submittedAt,
      submitterId: step.submittedByUserId ?? null,
    };
  // Laudo e registro não viram pendência de começar: o PDF do memorial e do
  // selo basta (dono, 10/11/2026). Pedido antigo com laudo ou registro já
  // começados segue o caminho dele. O memorial e o selo são da
  // certificadora (OCP) do pedido (dono, 14/11/2026); sem ela, a equipe
  // interna recebe a pendência de vincular (`certifierRoute`).
  if (!tpl.seal && tpl.key !== "cert_memorial" && !gate.classicDeep)
    return null;
  // Laudo e registro sem despachante: ninguém começa por ele.
  if (tpl.actor === "ocp" && !isOcpOnlyStep(tpl.key) && !hasCertifier(order))
    return null;
  // Fazer (ou refazer) o passo, quando o anterior já foi feito.
  const todo = !step || step.status === "pending" || step.status === "rejected";
  if (!todo || !ready(tpl.key, steps)) return null;
  const before = tpl.after ? steps.find((x) => x.key === tpl.after) : null;
  return {
    c: "cert",
    key: tpl.key,
    mode: "do",
    // Recusado: desde a recusa; senão, desde que o passo anterior fechou.
    sinceAt:
      step?.status === "rejected"
        ? step.validatedAt
        : (before?.validatedAt ?? before?.submittedAt ?? null),
    submitterId: null,
  };
}

/**
 * Passos da certificação com algo a fazer ou validar agora, pela mesma regra
 * das Pendências (`certCandidate`), sem olhar para quem vê: o "Todos no
 * passo" e o Overview contam o pedido desde o primeiro passo (vincular a
 * certificadora), antes de qualquer passo gravado (dono, 09/12/2026).
 */
export function openCertKeys(
  order: Order,
  steps: ImportStep[],
  purchaseNeedsCert: boolean,
  sealArt = true,
): ImportStepKey[] {
  if (order.status === "CANCELLED" || order.status === "CLOSED") return [];
  const gate = certGate(order, steps, purchaseNeedsCert);
  if (!gate.on) return [];
  return IMPORT_STEPS.filter(
    (tpl) =>
      groupOf(tpl) === "certification" &&
      stepApplies(order, tpl.key, false, steps, sealArt) &&
      !!certCandidate(
        order,
        tpl,
        steps.find((s) => s.key === tpl.key),
        steps,
        gate,
      ),
  ).map((tpl) => tpl.key);
}

/**
 * Pendência de um passo da certificação (fazer ou validar) e para quem ela
 * vai; nula quando o passo não pede nada agora.
 */
function certTask(
  order: Order,
  tpl: StepTemplate,
  step: ImportStep | undefined,
  steps: ImportStep[],
  ctx: RoutingContext,
  gate: CertGate,
) {
  const candidate = certCandidate(order, tpl, step, steps, gate);
  return candidate ? routeCert(order, tpl, candidate, ctx) : null;
}

/**
 * Pendência de um passo da certificação e para quem ela vai, pelo
 * encaminhamento do momento; nula quando ninguém valida.
 */
function routeCert(
  order: Order,
  tpl: StepTemplate,
  candidate: Extract<ImportCandidate, { c: "cert" }>,
  ctx: RoutingContext,
): (Omit<ImportTaskDraft, "order"> & { route: Route }) | null {
  if (candidate.mode === "validate") {
    const route = certValidateRoute(order, tpl, ctx, candidate.submitterId);
    if (!route) return null;
    return {
      kind: "cert_validate",
      key: tpl.key,
      sinceAt: candidate.sinceAt,
      link: stepLink(order.id, tpl, "validate"),
      missing: route.missing ?? null,
      route,
    };
  }
  const route = certDoRoute(order, tpl, ctx);
  return {
    kind: "cert_step",
    key: tpl.key,
    sinceAt: candidate.sinceAt,
    // Memorial e selo sem certificadora: quem vincula vai direto a
    // Parceiros do pedido.
    link:
      isOcpOnlyStep(tpl.key) && route.missing === "certifier"
        ? `/app/orders/${order.id}#order-partners`
        : stepLink(order.id, tpl, "do"),
    missing: route.missing ?? null,
    route,
  };
}

/**
 * Pendências de embarque, desembaraço e certificação do login da Wellmix a
 * partir das guardadas no resumo de cada pedido (docs/RESUMOS.md), sem ler
 * pedidos nem passos: só o encaminhamento do momento (equipe, funções e
 * configurações).
 */
export async function readyImportTasks(
  user: User,
  entries: { order: Order; candidates: ImportCandidate[] }[],
  options: ImportTasksOptions = {},
): Promise<ImportTaskDraft[]> {
  if (!entries.length) return [];
  const ctx = await loadRoutingContext();
  const today = brasiliaDay();
  return entries.flatMap(({ order, candidates }) =>
    routeImportCandidates(user, order, candidates, ctx, today, options),
  );
}

/**
 * Passos abertos do pedido (prontos e ainda não concluídos), quem quer que
 * os faça: a aba "Todos" das telas dos passos do menu (docs/FLOW_MENU.md).
 * Embarque, origem e amostras só com o contrato concluído e o sinal
 * resolvido (conta corrente ou sinal pago; `shipmentStepsOpen`); a
 * certificação e as amostras só quando o chamador diz que valem para o
 * pedido (certificação começada; amostras pedidas). O BL do pedido de compra
 * vem dos documentos do embarque (não entra).
 */
export function openImportStepKeys(
  order: Order,
  steps: ImportStep[],
  options: {
    certification: boolean;
    samples: boolean;
    lpco?: boolean;
    /** Marcos do pedido (gravados ou calculados), para saber onde ele está. */
    milestones?: readonly MilestoneProgressLike[] | null;
    /** O sinal ao fornecedor (item `down_payment`): feito, aberto ou sem. */
    downPayment?: DownPaymentState;
    /** A arte com o selo vale (`sealArtApplies`). */
    sealArt?: boolean;
    /**
     * As listas da Wellmix contam o booking aberto também antes da
     * solicitação enviada (o pedido fica na Solicitação de Container); a trava é
     * de quem responde.
     */
    listed?: boolean;
  },
): ImportStepKey[] {
  if (order.status === "CANCELLED" || order.status === "CLOSED") return [];
  // Embarque, origem e amostras (dono, 15/11/2026): com o contrato assinado
  // e confirmado e, sem conta corrente com o fornecedor, o sinal pago.
  const flowing = shipmentStepsOpen(
    order,
    options.milestones,
    options.downPayment ?? "absent",
  );
  return IMPORT_STEPS.filter((tpl) => {
    const group = groupOf(tpl);
    if (group === "certification" ? !options.certification : !flowing)
      return false;
    if (group === "samples" && !options.samples) return false;
    if (
      !stepApplies(
        order,
        tpl.key,
        options.lpco ?? false,
        steps,
        options.sealArt ?? true,
      )
    )
      return false;
    if (tpl.key === "bl" && isPurchaseFlow(order)) return false;
    return (
      (ready(tpl.key, steps, order) ||
        (!!options.listed && tpl.key === "booking")) &&
      !isDone(steps.find((s) => s.key === tpl.key))
    );
  }).map((tpl) => tpl.key);
}

/** Prefixos de NCM que exigem LPCO (Configurações; vírgula, espaço ou linha). */
export function lpcoPrefixes(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .split(/[\s,;]+/)
    .map((p) => p.replace(/\D/g, ""))
    .filter((p) => p.length >= 2);
}

/** O NCM (com ou sem pontos) começa por algum prefixo da lista? */
export function ncmNeedsLpco(
  ncm: string | null | undefined,
  prefixes: readonly string[],
): boolean {
  const digits = (ncm ?? "").replace(/\D/g, "");
  return !!digits && prefixes.some((p) => digits.startsWith(p));
}

/**
 * LPCO (mapa E5; dono, 14/11/2026): o pedido tem produto cujo NCM começa por
 * um dos prefixos de Configurações → LPCO. Lista vazia: nenhum pedido exige.
 */
export const lpcoApplies = cache(async (order: Order): Promise<boolean> => {
  const settings = await getSettings();
  const prefixes = lpcoPrefixes(settings.lpcoNcmPrefixes);
  if (!prefixes.length) return false;
  const store = getStore();
  const items = await store.list("order_items", {
    filter: { orderId: order.id },
  });
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  if (!productIds.length) return false;
  const products = await store.list("products", {
    filter: { id: productIds },
  });
  return products.some((p) => ncmNeedsLpco(p.ncm, prefixes));
});

/**
 * Os pedidos (da lista) que exigem LPCO, em três leituras: Configurações,
 * itens dos pedidos e produtos. A mesma regra de lpcoApplies, para as telas
 * que leem muitos pedidos (Todos no passo, Overview, resumo do pedido).
 */
export async function lpcoOrderIds(
  orderIds: readonly string[],
): Promise<Set<string>> {
  const out = new Set<string>();
  if (!orderIds.length) return out;
  const prefixes = lpcoPrefixes((await getSettings()).lpcoNcmPrefixes);
  if (!prefixes.length) return out;
  const store = getStore();
  const items = await store.list("order_items", {
    filter: { orderId: [...orderIds] },
  });
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  if (!productIds.length) return out;
  const products = await store.list("products", { filter: { id: productIds } });
  const needs = new Set(
    products.filter((p) => ncmNeedsLpco(p.ncm, prefixes)).map((p) => p.id),
  );
  for (const i of items)
    if (i.productId && needs.has(i.productId)) out.add(i.orderId);
  return out;
}
