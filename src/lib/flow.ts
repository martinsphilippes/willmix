import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Screen } from "@/lib/auth/screens";
import { baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";
import type { StageKey, User } from "@/lib/db/schema";

/*
 * Blocos e passos do menu lateral (dono, 14/11/2026; docs/FLOW_MENU.md),
 * na ordem do mapa do processo: Produto novo → Pedido → Produção → Entrega
 * → Vendas. Cada pendência do login cai em um passo só (`flowStepOf`), e o
 * menu mostra quantas esperam ação em cada passo; o Overview do bloco mostra
 * a linha do tempo dos passos com o que espera, o que atrasou e há quantos
 * dias. Regra pura: sem banco, sem tela.
 */

export const FLOW_BLOCKS = [
  "new-product",
  "order",
  "production",
  "delivery",
  "sales",
  "finance",
  "registry",
] as const;
export type FlowBlock = (typeof FLOW_BLOCKS)[number];

export interface FlowStep {
  block: FlowBlock;
  /** Chave do passo, única no bloco (vai no endereço /app/flow/<bloco>/<passo>). */
  key: string;
  /**
   * Tela que já existe para o passo (Book, Revisão, Containers…). Sem ela, o
   * passo tem a tela própria em /app/flow/<bloco>/<passo>.
   */
  href?: string;
  /** Tela que o login precisa abrir para ver o passo no menu. */
  screen: Screen;
  /** Passo que só conta pendências e já está em outro lugar do menu (Financeiro, Cadastros). */
  badgeOnly?: boolean;
}

const s = (
  block: FlowBlock,
  key: string,
  screen: Screen,
  href?: string,
  badgeOnly?: boolean,
): FlowStep => ({ block, key, screen, href, badgeOnly });

/** Os passos de cada bloco, na ordem do mapa. */
export const FLOW_STEPS: FlowStep[] = [
  // Produto novo (Book do mapa).
  s("new-product", "books", "booking", "/app/booking"),
  s("new-product", "selection", "booking", "/app/booking/selection"),
  // Compra por demanda (mapa B14 e B10; dono, 15/11/2026;
  // docs/PURCHASE_DEMAND.md): encomendas do cliente e reposição do Planner.
  s("new-product", "demands", "requests", "/app/requests"),
  s("new-product", "replenishment", "requests", "/app/replenishment"),
  // Estratégia de Compra (mapa B10?; dono, 18/11/2026): tela própria. Por
  // produto: cotar com a última compra ou com outros parceiros, ou o pedido
  // direto (com a aprovação da Diretoria).
  s("new-product", "strategy", "purchaseStrategy", "/app/purchase-strategy"),
  // Cotação (dono, 22/11/2026; docs/QUOTATION.md): um passo só para o que
  // eram três telas do mesmo marco (Convites de book, Cotação de compra e
  // Negociações). A chave continua "negotiations" (endereços e indicadores
  // gravados); as telas antigas seguem abrindo pelo endereço.
  s("new-product", "negotiations", "quotes", "/app/supplier-requests"),
  // Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
  // produto que veio do book, aprovado na cotação, ganha o cadastro do
  // Sankhya numa tela própria, logo depois da Cotação.
  s(
    "new-product",
    "registration",
    "productRegistration",
    "/app/product-registration",
  ),
  // Pedido.
  // Pedidos: o passo em que o pedido é criado (dono, 14/11/2026), com tela
  // própria (a lista /app/orders continua pelo endereço e pelo link da tela).
  s("order", "orders", "orders"),
  // Contrato antes da Embalagem (dono, 17/12/2026): com o pedido feito, o
  // contrato; assinado, a Embalagem (e o sinal, no Financeiro) e depois o
  // Artwork pronto (a chave "art" continua).
  s("order", "contract", "orders"),
  s("order", "certification", "orders"),
  s("order", "art-material", "orders"),
  s("order", "art", "orders"),
  // Sinal (dono, 18/12/2026): o passo do marco Sinal no bloco Pedido, logo
  // depois do Artwork pronto, para a Wellmix e o Supplier. O item do sinal
  // continua contado também no Financeiro (`SIGNAL_ITEM_KEYS`).
  s("order", "down-payment", "orders"),
  s("order", "review", "reviews", "/app/reviews"),
  // Produção.
  s("production", "pre-production", "production"),
  s("production", "inspection", "production"),
  s("production", "sample", "production"),
  s("production", "production", "production"),
  // Solicitação de Container (dono, 23/12/2026; docs/FREIGHT_BOOKING.md): a Wellmix
  // junta as inspeções em containers e envia a solicitação ao agente de
  // carga. O pedido só entra no Booking com a solicitação enviada.
  s(
    "production",
    "booking-selection",
    "production",
    "/app/production/booking-requests",
  ),
  s("production", "booking", "production"),
  s("production", "loading", "production"),
  s("production", "cargo-docs", "production"),
  s("production", "shipment", "production"),
  // Entrega.
  s("delivery", "lpco", "containers"),
  s("delivery", "cargo-presence", "containers"),
  s("delivery", "channel", "containers"),
  // A nota fiscal vem antes da Logística (dono, 28/12/2026).
  s("delivery", "invoice", "containers"),
  s("delivery", "logistics", "containers"),
  s("delivery", "delivery", "containers"),
  s("delivery", "return", "containers"),
  s("delivery", "storage", "containers"),
  // Vendas (Estoque é a tela que já existe).
  s("sales", "stock", "products", "/app/inventory"),
  s("sales", "samples", "products"),
  s("sales", "offers", "products"),
  s("sales", "sale", "products"),
  // Carteira e atendimento ao cliente (dono, 18/11/2026;
  // docs/TRADE_COMERCIAL.md): dias sem atendimento e o prazo.
  s("sales", "portfolio", "portfolio", "/app/portfolio"),
  // Painel do cliente e do grupo (docs/TRADE_COMERCIAL.md, PR 4).
  s("sales", "salesPanel", "portfolio", "/app/portfolio/panel"),
  // Plano de ação Trade (docs/TRADE_COMERCIAL.md, PR 2).
  s("sales", "tradePlan", "portfolio", "/app/portfolio/plan"),
  // Só o contador, no item que já existe.
  s("finance", "finance", "finance", "/app/finance", true),
  s("registry", "products", "products", "/app/products", true),
];

/** Blocos com Overview e telas por passo (os outros são grupos comuns do menu). */
export const FLOW_OVERVIEW_BLOCKS: readonly FlowBlock[] = [
  "new-product",
  "order",
  "production",
  "delivery",
];

/** Endereço do Overview do bloco; o da Produção é a tela que já existia. */
export const overviewHref = (block: FlowBlock) =>
  block === "production" ? "/app/production" : `/app/flow/${block}`;

export const stepHref = (step: FlowStep) =>
  step.href ?? `/app/flow/${step.block}/${step.key}`;

export const stepsOf = (block: FlowBlock) =>
  FLOW_STEPS.filter((x) => x.block === block);

/**
 * Passos que saíram do menu, para o endereço antigo levar ao passo de agora.
 * Logística da Produção (dono, 28/12/2026): o que restou fica no Carregamento.
 */
const RETIRED_STEPS: Readonly<Record<string, string>> = {
  "production/logistics": "production/loading",
};

/** O endereço do passo de agora, para o de um que saiu (nulo: não saiu). */
export function retiredStepHref(block: string, key: string): string | null {
  const now = RETIRED_STEPS[`${block}/${key}`];
  return now ? `/app/flow/${now}` : null;
}

export function findStep(block: string, key: string): FlowStep | undefined {
  return FLOW_STEPS.find((x) => x.block === block && x.key === key);
}

export const isFlowBlock = (v: string): v is FlowBlock =>
  (FLOW_BLOCKS as readonly string[]).includes(v);

export const blockLabelKey = (block: FlowBlock) =>
  `flow.block.${block}` as DictionaryKey;
export const stepLabelKey = (step: Pick<FlowStep, "block" | "key">) =>
  `flow.step.${step.block}.${step.key}` as DictionaryKey;
export const stepHelpKey = (step: Pick<FlowStep, "block" | "key">) =>
  `flow.help.${step.block}.${step.key}` as DictionaryKey;

/** O que a classificação precisa da pendência. */
export interface FlowTaskLike {
  kind: string;
  stageKey?: StageKey | string | null;
  stepKey?: string | null;
  /** Fase 5g: o passo gravado no item (`requirements.step`) vem primeiro. */
  items?: { key: string; step?: string | null }[];
}

type Ref = `${FlowBlock}/${string}`;

/** Item de etapa do pedido (requisito) → passo, pela chave sem o item. */
const REQUIREMENT_STEP: Record<string, Ref> = {
  // Criação do pedido e programação.
  order_confirmed: "order/orders",
  erp_number: "order/orders",
  // Material de arte: faca (die cut) e foto em alta, com MOQ e prazo (P4).
  die_cut: "order/art-material",
  hd_photo: "order/art-material",
  moq_confirmed: "order/art-material",
  lead_time_confirmed: "order/art-material",
  // Arte, validação e arte final (P5, P5?, P7).
  art: "order/art",
  art_review: "order/art",
  art_final: "order/art",
  art_approval: "order/art",
  // Artwork baixado pelo Supplier (dono, 17/12/2026): fecha o Artwork pronto.
  art_downloaded: "order/art",
  // Retirada das amostras por produto (dono, 18/12/2026).
  sample_pickup: "production/sample",
  // Fotos e vídeo da amostra e a aprovação (dono, 20/12/2026).
  sample_photo_box: "production/sample",
  sample_photo_out: "production/sample",
  sample_photo_scale: "production/sample",
  sample_photo_water: "production/sample",
  sample_photo_numbered: "production/sample",
  sample_photo_package: "production/sample",
  sample_video: "production/sample",
  sample_review: "production/sample",
  // Certificação com o OCP (P15).
  certificate: "order/certification",
  cert_memorial_item: "order/certification",
  // Cadastro e fiscal: NCM e ficha mestre (P9, P14).
  ncm_validated: "registry/products",
  sheet_complete: "registry/products",
  purchase_sheet: "registry/products",
  sheet_validated: "registry/products",
  product_registered: "registry/products",
  // Contrato, contratos de amostras e assinatura (P10, P17, P11).
  sample_order: "order/contract",
  sample_order_supplier: "order/contract",
  order_sign_send: "order/contract",
  order_signed_wellmix: "order/contract",
  order_signed_supplier: "order/contract",
  // Sinal ao fornecedor (P12).
  down_payment: "finance/finance",
  // Aprovações do mapa no fim dos marcos (docs/MILESTONES.md).
  approval_registration: "registry/products",
  approval_certification: "order/certification",
  approval_art_material: "order/art-material",
  approval_pre_production: "production/pre-production",
  approval_down_payment: "finance/finance",
  // Inspeção: fotos, peso, vídeo, conformidade e aprovação dos SKUs (R3, R4?).
  photo_unpacked: "production/inspection",
  photo_packed: "production/inspection",
  photo_scale: "production/inspection",
  weight_measured: "production/inspection",
  production_video: "production/inspection",
  supplier_conformity: "production/inspection",
  sku_approved: "production/inspection",
  inspection_sheet_sent: "production/inspection",
  inspection_sheet_approved: "production/inspection",
  // Embarque (R27).
  ship_date: "production/shipment",
  vessel: "production/shipment",
  shipped: "production/shipment",
  bl_approval: "production/shipment",
  shipped_approval: "production/shipment",
  // Despacho e liberação (E7).
  process_number: "delivery/cargo-presence",
  customs_docs: "delivery/cargo-presence",
  estimated_costs: "delivery/cargo-presence",
  actual_costs: "delivery/cargo-presence",
  release: "delivery/cargo-presence",
  // Transporte e entrega (E13–E18).
  plate: "delivery/logistics",
  status_update: "delivery/delivery",
  delivered: "delivery/delivery",
  receipt_confirmed: "delivery/delivery",
};

/**
 * Chaves-base dos itens com passo próprio (o resto vai pelo passo da etapa):
 * para o SQL revisado da migração dos marcos (scripts/milestone-backfill-sql.ts).
 */
export const REQUIREMENT_STEP_KEYS: readonly string[] =
  Object.keys(REQUIREMENT_STEP);

/**
 * Passo de um item pela chave (sem o produto), quando a chave tem passo
 * próprio; nulo nas chaves que dependiam da etapa (ex.: `eta`, medidas da
 * inspeção). Fase 5g: o item novo já nasce com o passo gravado (`step`).
 */
export function requirementStepOfKey(key: string): string | null {
  const ref = REQUIREMENT_STEP[baseKeyOf(key)];
  return ref ?? null;
}

/**
 * Itens do sinal ao fornecedor (dono, 18/12/2026): gravados no passo do
 * Financeiro, contam também no passo Sinal do bloco Pedido.
 */
const SIGNAL_ITEM_KEYS: ReadonlySet<string> = new Set([
  "down_payment",
  "approval_down_payment",
]);

/** Item do sinal: gravado no Financeiro, é do passo Sinal do bloco Pedido. */
export const isSignalItem = (key: string) =>
  SIGNAL_ITEM_KEYS.has(baseKeyOf(key));

/** Etapa do pedido → passo, quando o item não diz (ex.: medidas da ficha). */
const STAGE_STEP: Partial<Record<string, Ref>> = {
  ORDER_CREATED: "order/orders",
  PREPARATION: "order/orders",
  PACKAGING: "order/art",
  SUPPLIER_PAYMENT: "finance/finance",
  INSPECTION: "production/inspection",
  SHIPPING: "production/shipment",
  CUSTOMS: "delivery/cargo-presence",
  TRANSPORT: "delivery/logistics",
  DELIVERED: "delivery/delivery",
};

/** Passo do embarque e da importação (import-flow, shipping-docs) → passo. */
function importStep(stepKey: string): Ref | null {
  if (stepKey === "assign" || stepKey.startsWith("cert_"))
    return "order/certification";
  if (stepKey.startsWith("samples_")) return "production/sample";
  if (stepKey.startsWith("shipping_")) return "production/cargo-docs";
  // Relatório de inspeção por produto (docs/INSPECTION_SHEET.md).
  if (stepKey === "inspection_sheet") return "production/inspection";
  // Divergência no recebimento (mapa E24 a E27): na Armazenagem, marco 16.
  if (stepKey.startsWith("divergence_")) return "delivery/storage";
  switch (stepKey) {
    case "booking":
      return "production/booking";
    // A Logística da Produção saiu (dono, 28/12/2026): o agente de carga já
    // entrega o container no local de carga na data de carregamento. O que o
    // Supplier registra do container vazio e da compra EXW (R17, R18) fica no
    // Carregamento.
    case "origin_carrier":
    case "origin_carrier_eta":
    case "origin_costs":
    case "container_at_factory":
    case "container_empty":
    case "container_loaded":
    case "container_sealed":
      return "production/loading";
    case "draft_bl":
    case "invoice_packing":
    case "invoice_signed":
    case "bl":
      return "production/cargo-docs";
    case "container_at_port":
    case "container_tracking":
      return "production/shipment";
    case "channel":
      return "delivery/channel";
    case "danfe":
      return "delivery/invoice";
    case "lpco":
      return "delivery/lpco";
    case "cargo_presence":
    case "numerario":
    case "numerario_paid":
    case "di":
    case "ce_mercante":
    case "ci":
      return "delivery/cargo-presence";
    default:
      return null;
  }
}

/** Tipo da pendência → passo (as que não vêm de item de etapa). */
const KIND_STEP: Partial<Record<string, Ref>> = {
  booking_invite: "new-product/negotiations",
  sourcing_demand: "new-product/books",
  supplier_request: "new-product/negotiations",
  sampling: "new-product/negotiations",
  sampling_validate: "new-product/negotiations",
  review: "order/review",
  art_fix: "order/art",
  art_review: "order/art",
  // Foto comercial sem pedido (docs/AGENCY_POOL.md).
  photo_request: "order/art",
  order_photo: "order/art",
  photo_request_review: "order/art",
  cert_step: "order/certification",
  cert_validate: "order/certification",
  production_follow: "production/production",
  sku_inspection: "production/inspection",
  sku_fix: "production/inspection",
  real_media: "production/sample",
  // Lote com divergência (mapa E21, E24 a E27): na Armazenagem, marco 16.
  divergence_lot: "delivery/storage",
  // Qualidade no CD (mapa E19): na Armazenagem, com o recebimento.
  quality_check: "delivery/storage",
  // Amostras chegando ao show room do Brasil: Vendas → Amostras.
  showroom_receive: "sales/samples",
  // Solicitação de Container a montar (docs/FREIGHT_BOOKING.md).
  freight_booking: "production/booking-selection",
  // O agente de carga responde a solicitação que recebeu: é o Booking.
  freight_answer: "production/booking",
  // O Supplier diz se adianta a produção para completar o container.
  freight_advance: "production/inspection",
  // Mudança do ETD a aprovar (docs/PRODUCTION.md).
  etd_change: "production/production",
  confirm_receipt: "delivery/delivery",
  supplier_payment: "finance/finance",
  invoice_due: "finance/finance",
  ncm_classify: "registry/products",
  // Produto novo a aprovar (docs/NEW_PRODUCT.md): Cadastros → Produtos.
  product_approve: "registry/products",
  // Carteira (docs/TRADE_COMERCIAL.md): atender o cliente atrasado e cobrar
  // a confirmação do atendimento.
  customer_attendance: "sales/portfolio",
  attendance_confirm: "sales/portfolio",
  trade_activity: "sales/tradePlan",
  // Encomenda do cliente e reposição (docs/PURCHASE_DEMAND.md).
  new_request: "new-product/demands",
  // Venda aguardando o cliente sem login que possa confirmar (docs/TURNS.md).
  customer_login: "new-product/demands",
  // Supplier de book sem login (docs/SUPPLIER_PRIMACY.md).
  supplier_login: "new-product/books",
  replenishment_request: "new-product/replenishment",
  purchase_strategy: "new-product/strategy",
  purchase_strategy_approve: "new-product/strategy",
  purchase_strategy_order: "new-product/strategy",
  purchase_strategy_send: "new-product/strategy",
  purchase_quote_answer: "new-product/negotiations",
  purchase_quote_choose: "new-product/negotiations",
  purchase_quote_inner: "new-product/negotiations",
  purchase_quote_empty: "new-product/negotiations",
  product_registration: "new-product/registration",
  product_registration_video: "new-product/registration",
  // Ficha técnica corrigida pelo fornecedor: o Cadastro, em Cadastros → Produtos.
  supplier_sheet_review: "registry/products",
  after_sales: "sales/sale",
  // Recebimento no CD (casos do menu, fora das Pendências; docs/FLOW_MENU.md).
  receiving_storage: "delivery/storage",
  // Pré-produção: do Supplier, nas Pendências (dono, 23/12/2026); da Wellmix,
  // no pedido antigo sem ETD, só no menu.
  preproduction_plan: "production/pre-production",
  // Vendas: amostra no Brasil e produto com a venda ativada, a oferecer.
  sales_sample: "sales/samples",
  sales_product: "sales/offers",
  // Venda (mapa V7/V8; dono, 08/12/2026): a ordem de venda com a entrega a
  // agendar com o cliente.
  sales_sale: "sales/sale",
  receiving_return: "delivery/return",
  // Balões do menu (dono, 07/12/2026; docs/FLOW_MENU.md, "Balões do menu"):
  // casos do menu, fora das Pendências. O book que o parceiro ainda preenche
  // (falta enviar à Wellmix) e o book em rascunho com a Wellmix (falta
  // fechar): Books. A consulta com todos os itens decididos e cadastrados,
  // sem o pedido: Consulta ("Criar pedido").
  partner_book_preparing: "new-product/books",
  book_draft: "new-product/books",
  demand_book: "new-product/books",
  demand_final: "new-product/demands",
  inquiry_order: "new-product/negotiations",
  // O contrato das entregas em espera (dono, 17/12/2026): Contrato.
  contract_sign: "order/contract",
};

const toStep = (ref: Ref | null | undefined): FlowStep | null => {
  if (!ref) return null;
  const [block, key] = ref.split("/");
  return findStep(block, key) ?? null;
};

/**
 * Passos de uma pendência: em geral um só; a pendência de etapa que junta
 * itens de passos diferentes (ex.: arte e certificado do mesmo pedido) conta
 * uma vez em cada passo dos itens. Mensagem a responder não entra (fica no
 * topo, em Mensagens).
 */
export function flowStepsOf(task: FlowTaskLike): FlowStep[] {
  if (task.kind === "message_reply") return [];
  if (task.kind === "requirement") {
    const steps = new Map<string, FlowStep>();
    for (const item of task.items ?? []) {
      const step =
        toStep(item.step as Ref | null | undefined) ??
        toStep(REQUIREMENT_STEP[baseKeyOf(item.key)]) ??
        toStep(STAGE_STEP[task.stageKey ?? ""]);
      if (step) steps.set(`${step.block}/${step.key}`, step);
      if (isSignalItem(item.key)) {
        const signal = toStep("order/down-payment");
        if (signal) steps.set(stepId(signal), signal);
      }
    }
    if (steps.size) return [...steps.values()];
    const byGroup = toStep(STAGE_STEP[task.stageKey ?? ""]);
    return byGroup ? [byGroup] : [];
  }
  if (
    (task.kind === "import_step" || task.kind === "import_validate") &&
    task.stepKey
  ) {
    const step = toStep(importStep(task.stepKey));
    if (step) return [step];
  }
  if (task.kind === "cert_step" || task.kind === "cert_validate")
    return [toStep("order/certification")!];
  const byKind = toStep(KIND_STEP[task.kind]);
  if (byKind) return [byKind];
  const byGroup = toStep(STAGE_STEP[task.stageKey ?? ""]);
  return byGroup ? [byGroup] : [];
}

/** Contagem de um passo: quantas esperam ação e quantas já passaram do prazo. */
export interface FlowCount {
  count: number;
  overdue: number;
}

export const stepId = (step: Pick<FlowStep, "block" | "key">) =>
  `${step.block}/${step.key}`;

/**
 * Passos com uma linha por produto (dono, 14/11/2026): na Certificação cada
 * produto do pedido tem o seu certificado e, na Arte, a sua arte, validação
 * e arte final; a pendência de etapa que junta vários produtos vira uma
 * linha para cada um, com o "Resolver" do produto. Os outros passos seguem
 * com uma linha por pendência.
 */
const PER_PRODUCT_STEPS: ReadonlySet<string> = new Set([
  "order/certification",
  "order/art",
]);

export const isPerProductStep = (step: Pick<FlowStep, "block" | "key">) =>
  PER_PRODUCT_STEPS.has(stepId(step));

/**
 * A pendência como linhas do passo: nos passos por produto, uma por produto
 * (cada uma só com os itens daquele produto no passo); nos outros, ela mesma.
 * Itens do pedido inteiro (sem produto na chave) ficam juntos numa linha.
 */
export function splitByProduct<T extends FlowTaskLike>(
  step: Pick<FlowStep, "block" | "key">,
  task: T,
): T[] {
  if (!isPerProductStep(step) || task.kind !== "requirement") return [task];
  const groups = new Map<string, { key: string }[]>();
  for (const item of itemsInStep(step, task)) {
    const product = itemIdOf(item.key) ?? "";
    groups.set(product, [...(groups.get(product) ?? []), item]);
  }
  if (groups.size <= 1) return [task];
  return [...groups.values()].map((items) => ({ ...task, items }) as T);
}

/** As linhas de um passo: as pendências que caem nele, já por produto onde vale. */
export function casesInStep<T extends FlowTaskLike>(
  step: Pick<FlowStep, "block" | "key">,
  tasks: T[],
): T[] {
  const id = stepId(step);
  return tasks
    .filter((task) => flowStepsOf(task).some((x) => stepId(x) === id))
    .flatMap((task) => splitByProduct(step, task));
}

/**
 * O produto da linha no passo (o item do pedido): quando todos os itens dela
 * no passo são do mesmo produto. Nulo nos passos de uma linha por pendência.
 */
export function productOfCase(
  step: Pick<FlowStep, "block" | "key">,
  task: FlowTaskLike,
): string | null {
  if (!isPerProductStep(step) || task.kind !== "requirement") return null;
  const ids = new Set(
    itemsInStep(step, task).map((item) => itemIdOf(item.key)),
  );
  const [only] = ids;
  return ids.size === 1 && only ? only : null;
}

/**
 * Contagem por passo (`bloco/passo`): a mesma das linhas da tela do passo
 * (nos passos por produto, uma por produto).
 */
export function countByStep(
  tasks: (FlowTaskLike & { overdue: boolean })[],
): Map<string, FlowCount> {
  const out = new Map<string, FlowCount>();
  for (const task of tasks)
    for (const step of flowStepsOf(task)) {
      const id = stepId(step);
      const n = splitByProduct(step, task).length;
      const c = out.get(id) ?? { count: 0, overdue: 0 };
      c.count += n;
      if (task.overdue) c.overdue += n;
      out.set(id, c);
    }
  return out;
}

/**
 * Onde se resolve o caso: a tela focada do pedido quando ela existe (Embalagem,
 * documento do pedido, amostras); senão, o atalho da própria pendência.
 */
export function caseHref(
  step: Pick<FlowStep, "block" | "key">,
  task: {
    link: string;
    orderId?: string | null;
    kind: string;
    stageKey?: StageKey | string | null;
    items?: { key: string }[];
  },
): string {
  const order = task.orderId;
  if (order && task.kind === "requirement") {
    // Embalagem: a tela do pedido no passo (o quadro Die Cut saiu, dono,
    // 17/12/2026); a pendência do produto abre o produto.
    if (step.block === "order" && step.key === "art-material")
      return task.link.startsWith(`/app/flow/order/art-material/${order}`)
        ? task.link
        : `/app/flow/order/art-material/${order}`;
    if (step.block === "order" && step.key === "contract")
      return `/app/orders/${order}/purchase-order`;
  }
  // Amostra: a tela do pedido no passo (retirada, fotos e aprovação por
  // produto, docs/SAMPLE_FLOW.md). A página do pedido de amostras antigo
  // (/samples) só abre com o item dele; a pendência que já aponta para lá
  // segue direta (abaixo). Antes, todo caso do passo ia para /samples, que
  // dava "não encontrado" nos pedidos novos.
  // Telas focadas do pedido que já existem (Die Cut, documento do pedido,
  // documentos do embarque, amostras, fotos reais, ficha): o atalho direto.
  if (/\/app\/orders\/[^/]+\/[a-z-]+/.test(task.link)) return task.link;
  // Passo com tela própria (Revisão…): o atalho da pendência já é dela.
  const own = findStep(step.block, step.key)?.href;
  if (own && task.link.startsWith(own)) return task.link;
  // O resto: o pedido na tela do passo (dono, 14/11/2026: a visão é do
  // passo e das necessidades dele, não do pedido inteiro). Nos passos por
  // produto, já no produto da linha; o passo da certificação (memorial,
  // laudo, registro, selo) abre no quadro dele, pela mesma âncora.
  if (order)
    return (
      orderInStepHref(step, order, productOfCase(step, task)) +
      (stepId(step) === "order/certification"
        ? (/#certification-[a-z_-]{1,60}$/.exec(task.link)?.[0] ?? "")
        : "")
    );
  return task.link;
}

/**
 * O pedido aberto na tela do passo: tudo do passo para esse pedido; com o
 * produto (item do pedido), só o que o passo tem para ele.
 */
export const orderInStepHref = (
  step: Pick<FlowStep, "block" | "key">,
  orderId: string,
  itemId?: string | null,
) =>
  `/app/flow/${step.block}/${step.key}/${encodeURIComponent(orderId)}${
    itemId ? `?item=${encodeURIComponent(itemId)}` : ""
  }`;

/**
 * Passos em que a tela do passo é só a lista (dono, 14/11/2026): os cartões
 * por pedido embaixo da tabela repetiam as linhas. O trabalho (anexar foto
 * ou arquivo, validar) fica no detalhe do pedido no passo, aberto pelo
 * "Resolver" da linha.
 */
const LIST_ONLY_STEPS: ReadonlySet<string> = new Set([
  "order/certification",
  "order/art",
]);

export const isListOnlyStep = (step: Pick<FlowStep, "block" | "key">) =>
  LIST_ONLY_STEPS.has(stepId(step));

/**
 * A tela do passo é só a lista para este login? Certificação e Arte, para
 * todos; os outros passos, para a Wellmix (administradores e operadores, dono
 * 14/11/2026: "no acesso dos ADMs e gestores"), com o trabalho no pedido no
 * passo, aberto pelo "Resolver". Os parceiros seguem com os cartões nos
 * outros passos.
 */
export const listOnlyFor = (
  user: Pick<User, "role">,
  step: Pick<FlowStep, "block" | "key">,
) => {
  // Todos os lados, iguais (dono, 05/12/2026: "as visões de todos os lados,
  // internos e externos"): a lista do passo é só a lista, e o trabalho fica
  // no pedido no passo, também para o parceiro.
  void user;
  void step;
  return true;
};

/** Itens da pendência de etapa que caem neste passo (o resto aparece no passo deles). */
export function itemsInStep<T extends { key: string }>(
  step: Pick<FlowStep, "block" | "key">,
  task: Omit<FlowTaskLike, "items"> & { items?: T[] },
): T[] {
  const id = stepId(step);
  const items: T[] = task.items ?? [];
  return items.filter((item) =>
    flowStepsOf({ ...task, items: [item] }).some((x) => stepId(x) === id),
  );
}

/** Passo do menu de um passo do embarque, da importação ou da certificação. */
export function flowStepOfImportKey(key: string): FlowStep | null {
  return toStep(importStep(key));
}

/*
 * Passos de cada parceiro no menu (dono, 14/11/2026; docs/FLOW_MENU.md):
 * onde o papel faz, valida ou acompanha algo no mapa, tirado de quem faz
 * cada passo do embarque e da certificação (IMPORT_STEPS: actor, validator,
 * visibleTo) e do responsável de cada etapa do pedido (STAGE_TEMPLATES).
 * O cliente e o jurídico não têm passos (seguem com a tela de hoje).
 */
export const PARTNER_FLOW_STEPS: Readonly<Record<string, readonly string[]>> = {
  // Ficha e medidas, Die Cut, assinatura, inspeção, amostras, container na
  // origem, documentos do embarque (invoice assinada) e embarque. Pré-produção
  // e Produção (dono, 08/12/2026; mapa R1 forn:R): os dados da produção, o
  // início e o ETD (com o motivo na mudança), só dos pedidos dele.
  supplier: [
    "order/orders",
    "order/contract",
    "order/art-material",
    // Artwork pronto (dono, 17/12/2026): o Supplier baixa o artwork.
    "order/art",
    // Sinal (dono, 18/12/2026): o Supplier acompanha o sinal do pedido.
    "order/down-payment",
    "production/pre-production",
    "production/production",
    "production/inspection",
    "production/sample",
    // Solicitação de Container (dono, 24/12/2026): o Supplier acompanha as
    // da carga dele, com os documentos.
    "production/booking-selection",
    "production/loading",
    "production/cargo-docs",
    "production/shipment",
  ],
  // Arte, arte final e a arte com o selo.
  agency: ["order/art", "order/certification"],
  // Memorial, laudo, registro e selo.
  ocp: ["order/certification"],
  // Desembaraço (responsável da etapa) e o BL.
  broker: ["production/cargo-docs", "delivery/cargo-presence"],
  // Registro da certificação, documentos, origem, presença, canal e NF.
  comex: [
    "order/certification",
    "production/loading",
    "production/cargo-docs",
    "production/shipment",
    "delivery/lpco",
    "delivery/cargo-presence",
    "delivery/channel",
    "delivery/invoice",
  ],
  // Booking, draft BL e BL; acompanha a origem, a chegada e o canal.
  logistics: [
    "production/booking",
    "production/loading",
    "production/cargo-docs",
    "production/shipment",
    "delivery/cargo-presence",
    "delivery/channel",
    "delivery/invoice",
  ],
  // Transporte e entrega.
  carrier: ["delivery/logistics", "delivery/delivery"],
  // Recebe as amostras e devolve (R14/R15).
  marketing_agency: ["production/sample"],
};

/** Passos do parceiro, na ordem do mapa (vazio para quem não tem). */
export function partnerStepsOf(role: string): FlowStep[] {
  const ids = PARTNER_FLOW_STEPS[role] ?? [];
  return FLOW_STEPS.filter((s) => ids.includes(stepId(s)));
}

/*
 * A lista de pedidos de cada login (dono, 17/12/2026): quem tem o passo
 * Pedidos no menu (a Wellmix e o fornecedor) vê os pedidos em Pedido →
 * Pedidos (`/app/flow/order/orders`); a lista antiga (`/app/orders`) segue
 * só para o cliente e o jurídico, que não têm passos.
 */
export const FLOW_ORDERS_HREF = "/app/flow/order/orders";

/**
 * Parceiros com passos e sem o passo Pedidos (dono, 23/12/2026): o "Pedidos"
 * saiu do menu deles e a lista, com os concluídos, é a aba "Todos os
 * pedidos" de cada passo. A agência tem só os trabalhos do Artwork.
 */
export const hasOrdersTab = (role: string): boolean => {
  const steps = partnerStepsOf(role);
  return (
    role !== "agency" &&
    steps.length > 0 &&
    !steps.some((s) => stepId(s) === "order/orders")
  );
};

/** Onde fica essa aba (o Booking do agente de carga tem a tela própria). */
export const ordersTabStep = (role: string): FlowStep | null =>
  hasOrdersTab(role)
    ? (partnerStepsOf(role).find((s) => stepId(s) !== "production/booking") ??
      null)
    : null;

export function usesFlowOrders(
  user: Pick<User, "role">,
  wellmix: boolean,
): boolean {
  return (
    wellmix ||
    partnerStepsOf(user.role).some((s) => stepId(s) === "order/orders")
  );
}
