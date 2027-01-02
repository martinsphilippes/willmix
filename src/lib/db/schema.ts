/**
 * Fonte única do esquema de dados do Portal Wellmix.
 *
 * Usado por:
 * - MemoryStore (desenvolvimento e testes);
 * - SupabaseStore (produção);
 * - scripts/supabase-sql.ts (gera supabase/schema.sql a partir daqui).
 *
 * Campos `id`, `createdAt` e `updatedAt` existem em todas as tabelas.
 */

import type {
  InquiryOrderDraft,
  InquiryOrderTerms,
} from "@/lib/inquiry-order-terms";
import type {
  BookingBatchBook,
  BookingBatchFile,
  BookingBatchIgnored,
  BookingBatchRules,
} from "@/lib/booking-batch";
import type { FreightTariffData } from "@/lib/services/freight-tariff-calc";
import type { OrderItemSaleQuote } from "@/lib/order-sale-quote";
import type {
  CustomerContacts,
  OrderTerms,
  RequestPriceForecast,
} from "@/lib/order-terms";
import type {
  ChargeNotices,
  CustomerCharge,
  OrderPaymentPlan,
  PaymentPlanInstallment,
  PaymentPlanStatus,
} from "@/lib/customer-payment";

/** Situação da forma de pagamento do cliente no pedido (src/lib/customer-payment.ts). */
export const PAYMENT_PLAN_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;

/** Embarque do pedido de compra do Sankhya: sem embarque, parcial ou todo embarcado. */
export const SHIPMENT_STATES = ["none", "partial", "shipped"] as const;
export type ShipmentState = (typeof SHIPMENT_STATES)[number];

/**
 * Situação do pedido de compra lido do Sankhya (docs/SANKHYA_INTEGRACAO.md):
 * em andamento, aguardando definição (D5), encerrado, interrompido no Sankhya
 * ou caminho antigo (117 → 33 → 30 → 35).
 */
export const SANKHYA_ORDER_SITUATIONS = [
  "in_progress",
  "awaiting_definition",
  "closed",
  "interrupted",
  "legacy_path",
] as const;
export type SankhyaOrderSituation = (typeof SANKHYA_ORDER_SITUATIONS)[number];

/** Um documento da cadeia do pedido no Sankhya, do mais antigo ao atual. */
export interface SankhyaChainDoc {
  nunota: number;
  top: number;
  pending?: boolean;
  date?: string | null;
}

export const ROLES = [
  "admin",
  "operator",
  "customer",
  "supplier",
  "agency",
  "broker",
  "carrier",
  "legal",
  // Fase D: assessoria de comércio exterior e agente de carga (logins próprios).
  "comex",
  "logistics",
  // Fase F: organismo de certificação de produto (logins próprios).
  "ocp",
  // Agência de marketing na China (mapa R14/R15; dono, 14/11/2026): recebe
  // as amostras e faz as fotos e vídeos do produto real.
  "marketing_agency",
] as const;
export type Role = (typeof ROLES)[number];

export const PARTY_TYPES = [
  "customer",
  "supplier",
  "agency",
  "broker",
  "carrier",
  "legal",
  "comex",
  "logistics",
  "ocp",
  "marketing_agency",
  // Parceiros à parte (decisão do dono, 11/11/2026; docs/PARTNER_TYPES.md):
  // não entram em cotação nem pedido como fornecedor. "supplier_partner" é o
  // tipo "Supplier" de Outros parceiros (a chave "supplier" é do Fornecedor).
  "trading",
  "factory",
  "supplier_partner",
  "gp",
  // Parceiro de um tipo criado no painel (`partner_types`): o tipo de verdade
  // está em `parties.partnerTypeId`. Não é papel de login.
  "partner",
] as const;
export type PartyType = (typeof PARTY_TYPES)[number];

export const LOCALES = ["pt", "en", "zh"] as const;
export type Locale = (typeof LOCALES)[number];

export const REQUEST_STATUSES = [
  "REQUESTED",
  // Venda pela Wellmix aguardando o cliente confirmar (docs/ORDER_TERMS.md).
  "AWAITING_CUSTOMER",
  "RFQ_OPEN",
  "QUOTATION_RECEIVED",
  "SUPPLIER_SELECTED",
  "WAITING_DOWN_PAYMENT",
  "ORDERED",
  "CANCELLED",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/**
 * LEGADO (fase 5e, docs/MILESTONES.md): as 10 etapas antigas. O pedido anda
 * pelos 16 marcos (`src/lib/milestones.ts`, `order_milestones`); as etapas
 * ficam só como registro gravado pelo motor (e os valores de
 * `orders.status`) até a fase 5f/5g. Não use para decidir comportamento.
 */
export const STAGE_KEYS = [
  "ORDER_CREATED",
  "PREPARATION",
  "SUPPLIER_PAYMENT",
  "PACKAGING",
  "INSPECTION",
  "SHIPPING",
  "CUSTOMS",
  "TRANSPORT",
  "DELIVERED",
  "CLOSED",
] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

/** "cancelled": etapa que não aconteceu porque o pedido foi cancelado. */
export const STAGE_STATUSES = [
  "pending",
  "active",
  "blocked",
  "done",
  "cancelled",
] as const;
export type StageStatus = (typeof STAGE_STATUSES)[number];

/** Situação do pedido: a etapa em andamento, ou CANCELLED (cancelado pela Wellmix). */
export const ORDER_STATUSES = [...STAGE_KEYS, "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Motivos de cancelamento do pedido (lista curta; o texto livre fica na observação). */
export const ORDER_CANCEL_REASONS = [
  "customer_withdrew",
  "supplier_issue",
  "quality_rejected",
  "price_or_deadline",
  "other",
] as const;
export type OrderCancelReason = (typeof ORDER_CANCEL_REASONS)[number];

/**
 * Condição de pagamento da Wellmix ao fornecedor (negociada com cada um):
 * parcelas em % do FOB, cada uma N dias depois de um marco do pedido.
 */
export const PAYMENT_TERM_BASES = [
  "order_created",
  "shipped",
  "delivered",
] as const;
export type PaymentTermBase = (typeof PAYMENT_TERM_BASES)[number];

export interface PaymentTermInstallment {
  /** Parte do FOB (0 < % ≤ 100); a soma das parcelas é 100. */
  percent: number;
  /** Marco que conta o prazo: pedido gerado, embarque ou entrega ao cliente. */
  base: PaymentTermBase;
  /** Dias depois do marco (0 = na data do marco). */
  days: number;
}

/** Pedido de cancelamento feito pelo cliente: aguardando, recusado ou aceito (pedido cancelado). */
export const CANCEL_REQUEST_STATUSES = [
  "requested",
  "rejected",
  "approved",
] as const;
export type CancelRequestStatus = (typeof CANCEL_REQUEST_STATUSES)[number];

export const REQUIREMENT_TYPES = [
  "file",
  "photo",
  "text",
  "number",
  "date",
  "confirm",
  "approval",
] as const;
export type RequirementType = (typeof REQUIREMENT_TYPES)[number];

export const REQUIREMENT_STATUSES = ["pending", "done", "rejected"] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const PAYMENT_DIRECTIONS = ["customer_in", "supplier_out"] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];
export const PAYMENT_STATUSES = ["pending", "confirmed", "received"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DOCUMENT_TYPES = [
  "manual",
  "dieline",
  "label",
  "photo",
  "proof",
  "inspection",
  "bl",
  "customs",
  "art",
  "attachment",
  "other",
  // Briefing de embalagem: arquivos para a gráfica e foto da embalagem física.
  "print_ready",
  "packaging_sample",
  // Embarque e desembaraço (Fase D): arquivo de um passo (acesso pelo passo).
  "import_step",
  // Fotos e vídeos do produto real da agência de marketing na China.
  "real_media",
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const VISIBILITIES = [
  "internal",
  "customer",
  "supplier",
  "all",
] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const NOTIFICATION_CHANNELS = ["inapp", "email", "whatsapp"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
/** O que o aviso pede de quem recebe: agir, prestar atenção, só saber ou algo concluído. */
export const NOTIFICATION_KINDS = ["action", "alert", "info", "done"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
/** Com quem está o assunto do aviso agora: quem recebe, a Wellmix ou um papel parceiro. */
export type NotificationActor = "recipient" | "wellmix" | Role;

export const PENALTY_STATUSES = [
  "open",
  "disputed",
  "paid",
  "cancelled",
] as const;
export type PenaltyStatus = (typeof PENALTY_STATUSES)[number];

export const ERP_SYNC_STATUSES = [
  "pending",
  "synced",
  "failed",
  "manual",
] as const;
export type ErpSyncStatus = (typeof ERP_SYNC_STATUSES)[number];

/* ---- Evolução incremental (docs/historico/EVOLUTION_PLAN.md): sourcing, ficha, container, inspeção ---- */

/** Origem da informação de um produto: cadastro manual, sourcing na China ou importação de planilha. */
export const PRODUCT_SOURCES = ["manual", "sourcing", "import"] as const;
export type ProductSource = (typeof PRODUCT_SOURCES)[number];

/**
 * Aprovação do produto novo (dono, 17/11/2026; docs/NEW_PRODUCT.md): o
 * produto criado pela tela "Novo produto" nasce inativo e "pending"; o
 * administrador ou o superior de quem criou (o "Responde a") aprova (ativa)
 * ou recusa (com o motivo; corrigido, volta a "pending"). Nulo: produto que
 * não passou pela aprovação (os de antes, os do Sankhya, das planilhas e do
 * Booking).
 */
export const PRODUCT_APPROVAL_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;
export type ProductApprovalStatus = (typeof PRODUCT_APPROVAL_STATUSES)[number];

export const VISIT_STATUSES = ["planned", "done"] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];

export const SOURCING_STATUSES = [
  "draft",
  "negotiating",
  "approved",
  "promoted",
  "discarded",
] as const;
export type SourcingStatus = (typeof SOURCING_STATUSES)[number];

/** Tipos de foto: original é evidência da negociação e nunca é substituída pela comercial. */
export const PHOTO_KINDS = [
  "original",
  "commercial",
  "dimension_front",
  "dimension_side",
  "dimension_depth",
  "dimension_height",
  "dimension_scale",
  "dimension_other",
  "weight_scale",
  "packaging",
  "other",
  /* Ficha de compra (planilha COMPRAS): mais ângulos, cartão do fornecedor e foto de referência. */
  "angle",
  "business_card",
  "prompt",
  /* Foto que veio na planilha do fornecedor (coluna PHOTO): imagem do produto
     no catálogo até a equipe tirar a foto original, que continua pendente. */
  "supplier",
  /* Fase B (fluxo de compras): foto HD do produto e die cut (faca) para o Marketing. */
  "hd",
  "die_cut",
  /* Foto real do produto feita pela agência de marketing na China com a
     amostra, aprovada pelo marketing: substitui as de referência na vitrine. */
  "real",
] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

/** Sim/Não informado (nulo = ainda não informado). */
export const YES_NO = ["yes", "no"] as const;
export type YesNo = (typeof YES_NO)[number];

/* ---- Ficha de compra (planilha COMPRAS, etapa Preparação) ---- */
export const SHEET_INCOTERMS = ["FOB", "EXW"] as const;
export type SheetIncoterm = (typeof SHEET_INCOTERMS)[number];
/** Planilha COMPRAS usa U$/RMB; Real e Euro completam as moedas da Wellmix. */
export const SHEET_CURRENCIES = ["USD", "RMB", "BRL", "EUR"] as const;
export type SheetCurrency = (typeof SHEET_CURRENCIES)[number];
export const SHEET_POWER_SOURCES = [
  "none",
  "battery",
  "110v",
  "220v",
  "bivolt",
  "usb",
] as const;
export type SheetPowerSource = (typeof SHEET_POWER_SOURCES)[number];

export const MEASUREMENT_KINDS = [
  "weight_net",
  "weight_gross",
  "length",
  "width",
  "height",
  "cbm",
  "quantity",
  "master_box",
  "inner_box",
] as const;
export type MeasurementKind = (typeof MEASUREMENT_KINDS)[number];

export const SCHEDULE_STATUSES = [
  "planned",
  "confirmed",
  "ordered",
  "cancelled",
] as const;
export type ScheduleStatus = (typeof SCHEDULE_STATUSES)[number];

export const CONTAINER_STATUSES = [
  "planning",
  "loading",
  "shipped",
  "arrived",
  "closed",
] as const;
export type ContainerStatus = (typeof CONTAINER_STATUSES)[number];

/** Visualizar e confirmar são eventos diferentes; "visualizou" nunca vale como "confirmou". */
export const ACK_EVENTS = ["viewed", "confirmed"] as const;
export type AckEvent = (typeof ACK_EVENTS)[number];

/**
 * 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md):
 * abrir uma tela onde se faz uma atividade do passo e baixar um artefato do
 * passo. Regras em src/lib/step-touch.ts.
 */
export const STEP_TOUCH_KINDS = ["access", "download"] as const;
export type StepTouchKind = (typeof STEP_TOUCH_KINDS)[number];

/** Cotação de frete da companhia marítima para um pedido. */
export const FREIGHT_QUOTE_STATUSES = [
  "invited",
  "answered",
  "cancelled",
] as const;
export type FreightQuoteStatus = (typeof FREIGHT_QUOTE_STATUSES)[number];

/**
 * Como o fornecedor entrou na lista do produto: cadastro (principal), condições
 * negociadas ("quote": solicitação ao fornecedor ou ficha do pedido) ou à mão.
 */
/**
 * "sankhya": o vínculo veio da VW_AD_PRODUTO_FORNECEDOR_WELL (carga do
 * Sankhya, 20/11/2026; docs/SANKHYA.md, "Views do Sankhya").
 */
export const PRODUCT_SUPPLIER_SOURCES = [
  "catalog",
  "quote",
  "manual",
  "sankhya",
] as const;
export type ProductSupplierSource = (typeof PRODUCT_SUPPLIER_SOURCES)[number];

/**
 * Booking como planilha (docs/BOOKING.md, "Booking por planilha"): a lista de
 * itens que um fornecedor mandou, antes de existir produto. Rascunho
 * (editável) → Fechado (importação concluída, previsão de preço feita) →
 * Em andamento (algum item já foi escolhido) → Concluído; e Cancelado.
 *
 * "preparing" (12/11/2026) vem antes do rascunho, só no booking que o
 * parceiro lança: ele subiu a planilha e ainda confere e corrige os campos.
 * A Wellmix não vê o booking nessa situação; ao apertar "Enviar para Wellmix
 * Conferir" ele vira rascunho e ganha o número (docs/BOOKING.md, "Booking do
 * Trading").
 */
export const BOOKING_LOT_STATUSES = [
  "preparing",
  "draft",
  "closed",
  "in_progress",
  "done",
  "cancelled",
] as const;
export type BookingLotStatus = (typeof BOOKING_LOT_STATUSES)[number];

/**
 * De onde vem o book (dono, 23/11/2026; docs/BOOKING.md, "Loja/Fábrica e
 * Tipo de item"): a planilha de uma loja (mercado, intermediário) ou de uma
 * fábrica. Quem importa escolhe.
 */
export const BOOKING_SOURCE_KINDS = ["store", "factory"] as const;
export type BookingSourceKind = (typeof BOOKING_SOURCE_KINDS)[number];

/** Trava de book: um book ou todos os de um tipo de item (docs/BOOKING.md, "Travar books"). */
export const BOOKING_LOCK_SCOPES = ["lot", "type"] as const;
/** Trava da agência no pedido (docs/AGENCY_POOL.md). */
export const AGENCY_LOCK_STATUSES = ["active", "done", "expired"] as const;
export type AgencyLockStatus = (typeof AGENCY_LOCK_STATUSES)[number];
export const AGENCY_EXTENSION_STATUSES = [
  "pending",
  "approved",
  "denied",
] as const;
export type AgencyExtensionStatus = (typeof AGENCY_EXTENSION_STATUSES)[number];
/** Pedido de nova foto comercial do produto (docs/AGENCY_POOL.md, "Foto comercial sem pedido"). */
export const COMMERCIAL_PHOTO_REQUEST_STATUSES = [
  "pool",
  "in_progress",
  "submitted",
  "approved",
  "cancelled",
] as const;
export type CommercialPhotoRequestStatus =
  (typeof COMMERCIAL_PHOTO_REQUEST_STATUSES)[number];
/** O envio da foto aprovada ao Sankhya (TGFPRO.IMAGEM). */
export const PHOTO_SANKHYA_STATUSES = [
  "pending",
  "sent",
  "failed",
  /** Outra foto aprovada depois desta: só a mais nova vai. */
  "superseded",
  /** Produto só do portal: nunca vai ao Sankhya. */
  "not_applicable",
] as const;
export type PhotoSankhyaStatus = (typeof PHOTO_SANKHYA_STATUSES)[number];
/** Solicitação de Container (docs/FREIGHT_BOOKING.md). */
export const FREIGHT_BOOKING_MODES = ["sea", "air"] as const;
export type FreightBookingMode = (typeof FREIGHT_BOOKING_MODES)[number];
export const FREIGHT_BOOKING_STATUSES = ["draft", "sent", "cancelled"] as const;
export type FreightBookingStatus = (typeof FREIGHT_BOOKING_STATUSES)[number];
/** Pedido ao Supplier para adiantar a produção (docs/FREIGHT_BOOKING.md). */
export const FREIGHT_ADVANCE_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "expired",
  "cancelled",
] as const;
export type FreightAdvanceStatus = (typeof FREIGHT_ADVANCE_STATUSES)[number];
/**
 * Autorização da Factory (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md): o
 * book inteiro, um item do book ou um produto do catálogo.
 */
export const FACTORY_AUTH_SCOPES = ["book", "book_item", "product"] as const;
/** Andamento de um vídeo assistido (`video_watches`). */
export const VIDEO_WATCH_STATUSES = [
  "open",
  "playing",
  "paused",
  "ended",
  "done",
  "expired",
  "reset",
  "closed",
] as const;
export type VideoWatchStatus = (typeof VIDEO_WATCH_STATUSES)[number];
export type FactoryAuthScope = (typeof FACTORY_AUTH_SCOPES)[number];
export type BookingLockScope = (typeof BOOKING_LOCK_SCOPES)[number];
/** Carga de vários books (docs/BOOKING.md, "Importar vários books"). */
export const BOOKING_BATCH_STATUSES = [
  "ready",
  "running",
  "done",
  "cancelled",
] as const;
export type BookingBatchStatus = (typeof BOOKING_BATCH_STATUSES)[number];
export const BOOKING_BATCH_SOURCES = ["drive", "zip"] as const;
export type BookingBatchSource = (typeof BOOKING_BATCH_SOURCES)[number];

/** De onde veio o NCM do item do booking: aproximação, despachante ou a Wellmix. */
export const BOOKING_ITEM_NCM_SOURCES = ["match", "broker", "manual"] as const;
export type BookingItemNcmSource = (typeof BOOKING_ITEM_NCM_SOURCES)[number];

/**
 * Solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md): nasce na Seleção de
 * itens. Aberta (esperando o fornecedor) → Respondida (ele disse se faz e em
 * que condições) → Aprovada (a Wellmix segue com ele; o produto nasce depois)
 * ou Recusada; Cancelada pela Wellmix antes da decisão.
 */
export const SUPPLIER_REQUEST_STATUSES = [
  "open",
  "answered",
  "approved",
  "declined",
  "cancelled",
] as const;
export type SupplierRequestStatus = (typeof SUPPLIER_REQUEST_STATUSES)[number];

/** Convite para booking concorrente: aberto → respondido (booking enviado) | cancelado. */
export const BOOKING_INVITE_STATUSES = [
  "open",
  "answered",
  "cancelled",
] as const;
export type BookingInviteStatus = (typeof BOOKING_INVITE_STATUSES)[number];

/** Escolha gravada de um grupo da seleção: gravada, com solicitação aberta, ou trocada por outra. */
export const SELECTION_GROUP_STATUSES = [
  "saved",
  "requested",
  "replaced",
] as const;
export type SelectionGroupStatus = (typeof SELECTION_GROUP_STATUSES)[number];

export const REVIEW_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const INSPECTION_RESULTS = [
  "APPROVED",
  "DIVERGENT",
  "REVIEW_REQUIRED",
] as const;
export type InspectionResult = (typeof INSPECTION_RESULTS)[number];

/* ---- Segunda Onda: NCM, certificações, pós-venda, reposição, sourcing sob demanda ---- */

/**
 * Origem de uma solicitação: manual (padrão), recompra, nova proposta,
 * produto ainda não catalogado, pedido de compra das solicitações ao
 * fornecedor ou o carrinho da vitrine.
 */
export const REQUEST_ORIGINS = [
  "manual",
  "replenishment",
  "proposal",
  "sourcing_demand",
  /** Pedido de compra gerado das solicitações ao fornecedor aprovadas (docs/PURCHASE_ORDER.md). */
  "supplier_request",
  /** Encomenda pela vitrine: o item do carrinho que o estoque não atende (docs/PURCHASE_DEMAND.md). */
  "cart",
] as const;
export type RequestOrigin = (typeof REQUEST_ORIGINS)[number];

/**
 * Porta de entrada da encomenda do cliente (mapa B14, dono 15/11/2026;
 * docs/PURCHASE_DEMAND.md): pela vitrine (carrinho), pela tela do próprio
 * cliente, lançada pelo vendedor (função Vendas) ou por um operador da
 * Wellmix em nome do cliente. Nula na reposição e nas solicitações antigas.
 */
export const DEMAND_CHANNELS = [
  "vitrine",
  "cliente",
  "vendedor",
  "operador",
] as const;
export type DemandChannel = (typeof DEMAND_CHANNELS)[number];

/** Classificação fiscal: sugestão nunca é definitiva; só "validated" vale. */
export const TAX_STATUSES = ["suggested", "validated", "rejected"] as const;
export type TaxStatus = (typeof TAX_STATUSES)[number];
export const TAX_SOURCES = ["manual", "heuristic", "ai", "broker"] as const;
export type TaxSource = (typeof TAX_SOURCES)[number];
/** De onde veio o NCM confirmado da solicitação. */
export const REQUEST_NCM_SOURCES = [
  "product",
  "ai",
  "table",
  "manual",
] as const;
export type RequestNcmSource = (typeof REQUEST_NCM_SOURCES)[number];

/** Sugestão de NCM guardada na solicitação (IA ou tabela). Nunca vale sem confirmação. */
export interface NcmSuggestion {
  ncm: string;
  description: string | null;
  reason: string | null;
  source: "ai" | "table";
  model: string | null;
}

export const CERTIFICATION_STATUSES = [
  "pending",
  "valid",
  "expired",
  "rejected",
] as const;
export type CertificationStatus = (typeof CERTIFICATION_STATUSES)[number];

export const AFTER_SALES_STATUSES = ["open", "answered", "closed"] as const;
export type AfterSalesStatus = (typeof AFTER_SALES_STATUSES)[number];
export const REPURCHASE_INTERESTS = ["yes", "maybe", "no"] as const;
export type RepurchaseInterest = (typeof REPURCHASE_INTERESTS)[number];

/* ---- Visão de Produto ---- */
/** Modalidade de operação do cliente: importação própria (RADAR do cliente) ou via estrutura/trade da Wellmix. */
export const OPERATION_MODES = ["own_import", "via_trade", "other"] as const;
export type OperationMode = (typeof OPERATION_MODES)[number];
/** Habilitação RADAR (Siscomex) do cliente. Nulo = não informado. */
export const RADAR_STATUSES = [
  "none",
  "express",
  "limited",
  "unlimited",
] as const;
export type RadarStatus = (typeof RADAR_STATUSES)[number];
export const AI_SUGGESTION_KINDS = [
  "product_fields",
  "marketing_text",
] as const;
export type AiSuggestionKind = (typeof AI_SUGGESTION_KINDS)[number];
export const AI_SUGGESTION_STATUSES = [
  "suggested",
  "applied",
  "discarded",
] as const;
export type AiSuggestionStatus = (typeof AI_SUGGESTION_STATUSES)[number];
/** De onde veio a sugestão: API real ou mock claramente rotulado (nunca dado falso como real). */
export const AI_SOURCES = ["api", "mock"] as const;
export type AiSource = (typeof AI_SOURCES)[number];
/** Preview → Oferta → Compra → Pagamento → Liberação. */
export const MARKETING_KIT_STATUSES = [
  "draft",
  "preview",
  "offered",
  "purchased",
  "paid",
  "released",
  "cancelled",
] as const;
export type MarketingKitStatus = (typeof MARKETING_KIT_STATUSES)[number];

export const IMPORT_BATCH_STATUSES = [
  "uploaded",
  "mapped",
  "imported",
  "cancelled",
] as const;
export type ImportBatchStatus = (typeof IMPORT_BATCH_STATUSES)[number];

/** Tarifário de frete: o vigente e os substituídos (histórico). */
export const FREIGHT_TARIFF_STATUSES = ["active", "replaced"] as const;
export type FreightTariffStatus = (typeof FREIGHT_TARIFF_STATUSES)[number];

/* Mensagens (chat interno Wellmix × empresas parceiras) */
export const CONVERSATION_STATUSES = ["open", "closed"] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];
/** Assunto da conversa: Geral, uma solicitação ou um pedido. */
/** "item": um produto do pedido (a conversa desce até o item). */
/**
 * Assunto da conversa. "draft" (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md,
 * seção 8): o do rascunho de uma solicitação, que vira "batch" no envio.
 * "batch" (dono, 06/12/2026; docs/ORDER_LEVEL_LISTS.md, seção 12): a
 * conversa do pedido inteiro da encomenda (todas as solicitações do mesmo
 * `groupId`, ou a solicitação sem lote), presa em `requestId` à primeira
 * solicitação do lote; o "request" segue sendo a conversa de um produto.
 * O banco guarda o tipo como texto: nada muda no Supabase.
 */
export const TOPIC_KINDS = [
  "general",
  "request",
  "order",
  "item",
  "draft",
  "batch",
] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];
/** Quem escreveu: a equipe Wellmix ou alguém da empresa parceira. */
export const MESSAGE_SIDES = ["wellmix", "external"] as const;
export type MessageSide = (typeof MESSAGE_SIDES)[number];
/** Tamanho máximo do texto de uma mensagem. */
export const MESSAGE_MAX_LENGTH = 4000;

/* ------------------------------------------------------------------------ */
/* Tipos das linhas                                                          */
/* ------------------------------------------------------------------------ */

/**
 * Funções de um login da Wellmix (docs/historico/QUOTE_FLOW.md): quem compra, quem
 * planeja, quem aprova. Um login pode ter várias. Admin faz tudo.
 */
export const WELLMIX_FUNCTIONS = [
  // Analista de compras (o antigo "Comprador"; a chave continua "buyer").
  "buyer",
  // Assistente de compras (dono, 16/12/2026; docs/INQUIRY_ORDER.md, seção
  // 18.3): os mesmos acessos, ações e avisos do Analista de compras; os
  // nomes são os cargos do Sankhya.
  "purchasing_assistant",
  "product_manager",
  "planner",
  "catalog",
  "finance",
  "purchasing_director",
  "executive_director",
  // Fase F: designer do marketing (artes e embalagens).
  "designer",
  // Comex interno da Wellmix (não é o despachante): rastreio do container.
  "comex_internal",
  // Qualidade do CD (mapa E19): confere a carga recebida contra o pedido.
  "quality",
  // Vendas (mapa B14, V1-V8; dono, 15/11/2026): encomendas, ofertas,
  // amostras, venda, ordens de venda, reservas e pós-venda.
  "sales",
] as const;
export type WellmixFunction = (typeof WELLMIX_FUNCTIONS)[number];

/** As funções de compras: Analista e Assistente de compras (seção 18.3). */
export const PURCHASING_FUNCTIONS: readonly string[] = [
  "buyer",
  "purchasing_assistant",
];

/**
 * A função pedida, com a de compras valendo pelas duas: quem procura
 * "buyer" acha também o Assistente de compras.
 */
export const functionKeys = (fn: string): readonly string[] =>
  fn === "buyer" ? PURCHASING_FUNCTIONS : [fn];

/*
 * Produção (Fase C, docs/PRODUCTION.md): fornecedor fábrica ou trade, follow
 * aos 5/15/25 dias do início da produção e inspeção por SKU.
 */
export const PRODUCTION_MODES = ["factory", "trade"] as const;
export type ProductionMode = (typeof PRODUCTION_MODES)[number];
export const FOLLOWUP_DAYS = [5, 15, 25] as const;
export const FOLLOWUP_STATUSES = ["on_track", "delayed"] as const;
export type FollowupStatus = (typeof FOLLOWUP_STATUSES)[number];
export const SKU_INSPECTION_RESULTS = ["approved", "rejected"] as const;
export type SkuInspectionResult = (typeof SKU_INSPECTION_RESULTS)[number];

/*
 * Embarque e desembaraço (Fase D, docs/IMPORT_FLOW.md): passos do processo de
 * importação, cada um com quem faz e quem valida.
 */
export const IMPORT_STEP_KEYS = [
  "booking",
  "draft_bl",
  "invoice_packing",
  "invoice_signed",
  "bl",
  "cargo_presence",
  "numerario",
  "numerario_paid",
  "channel",
  "di",
  "ce_mercante",
  "ci",
  "danfe",
  // LPCO (mapa E5, E5?): licença da importação, só quando o NCM exige.
  "lpco",
  // Certificação (Fase F): memorial, laboratório e registro, com o OCP.
  "cert_memorial",
  "cert_lab",
  "cert_registration",
  // Selo de certificação: a certificadora envia o selo do pedido e a agência
  // aplica na arte da embalagem (docs/CERTIFICATION.md).
  "cert_seal",
  "cert_seal_art",
  // Container na origem (mapa R19, R20, R7, R25, R26; docs/ORIGIN_CONTAINER.md):
  // chegada do container vazio na fábrica, fotos e vídeos dele vazio, do
  // carregamento (com o check de carga), do lacre (com o número do
  // container) e a volta ao porto. O rastreio diário é do Comex interno.
  "container_at_factory",
  "container_empty",
  "container_loaded",
  "container_sealed",
  "container_at_port",
  "container_tracking",
  // Amostras depois da inspeção (mapa R12 a R14; docs/SAMPLE_FLOW.md): a
  // trading retira, envia 4 × 3 × Nm ao show room no Brasil e 1 × 3 × Nm à
  // agência de marketing na China; a agência recebe, faz as fotos e vídeos
  // reais e devolve a amostra à trading, que a embarca com o pedido.
  "samples_picked",
  "samples_brazil",
  "samples_china",
  "samples_china_received",
  // Recebimento no show room do Brasil, com a conferência por produto.
  "samples_brazil_received",
  "samples_returned",
  // Compra EXW (mapa R17 e R18; docs/ORIGIN_CONTAINER.md): a trading contrata
  // a transportadora que leva o container à fábrica (nome e data prevista) e
  // registra os custos do transporte na origem (POP), que a Wellmix valida.
  "origin_carrier",
  "origin_carrier_eta",
  "origin_costs",
  // Divergência no recebimento (mapa E24 a E27; dono, 14/11/2026;
  // docs/RECEIVING.md): só existem no pedido cuja contagem achou divergência.
  // A qualidade comunica a Compras (o planner valida), o comprador registra a
  // resposta do fornecedor (ou o fornecedor responde pelo portal), a
  // qualidade anexa a evidência (o analista valida) e o financeiro registra
  // o resultado (a diretoria de compras valida).
  "divergence_purchasing",
  "divergence_supplier",
  "divergence_evidence",
  "divergence_finance",
] as const;
export type ImportStepKey = (typeof IMPORT_STEP_KEYS)[number];
export const IMPORT_STEP_STATUSES = [
  "pending",
  "submitted",
  "validated",
  "rejected",
] as const;
export type ImportStepStatus = (typeof IMPORT_STEP_STATUSES)[number];
/** Canal de parametrização da DI/DUIMP. */
export const CUSTOMS_CHANNELS = ["green", "yellow", "red", "grey"] as const;
export type CustomsChannel = (typeof CUSTOMS_CHANNELS)[number];

/* Recebimento (Fase E, docs/RECEIVING.md): conferência da descarga. */
export const RECEIVING_CHECKS = [
  "seal_matches",
  "container_ok",
  "no_moisture",
  "pallets_ok",
  "labels_ok",
  "quantity_counted",
] as const;
export type ReceivingCheck = (typeof RECEIVING_CHECKS)[number];

/* Marketing (Fase F, docs/ARTWORK.md): não conformidade da arte por SKU. */
export const ART_ISSUE_STATUSES = ["open", "fixed", "accepted"] as const;
/** Compromissos da agenda da certificação (dono, 04/12/2026; docs/CERTIFICATION.md, "Agenda"). */
export const CERT_APPOINTMENT_KINDS = [
  "lab_test",
  "audit",
  "inspection",
  "sample_pickup",
  "other",
] as const;
export type CertAppointmentKind = (typeof CERT_APPOINTMENT_KINDS)[number];
export const CERT_APPOINTMENT_STATUSES = [
  "scheduled",
  "done",
  "cancelled",
] as const;
export type CertAppointmentStatus = (typeof CERT_APPOINTMENT_STATUSES)[number];
export type ArtIssueStatus = (typeof ART_ISSUE_STATUSES)[number];

/** Divisões da Wellmix: cada linha de produto e cada analista pertencem a uma. */
export const DIVISIONS = ["wellmix", "wellkids"] as const;
export type Division = (typeof DIVISIONS)[number];

/** Cargo do login da Wellmix (painel de SLA): do mais básico ao mais alto. */
export const JOB_LEVELS = [
  "analyst",
  "coordinator",
  "supervisor",
  "manager",
  "director",
] as const;
export type JobLevel = (typeof JOB_LEVELS)[number];

export interface BaseRow {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface User extends BaseRow {
  email: string;
  name: string;
  role: Role;
  partyId: string | null;
  locale: Locale;
  passwordHash: string | null;
  active: boolean;
  /** Preparação multi-importador: nulo = a importadora dona da plataforma (Wellmix). */
  importerId: string | null;
  /** Cargo (Wellmix; painel de SLA). Opcional: logins antigos ficam sem. */
  jobLevel?: JobLevel | null;
  /** A quem o login responde (Wellmix): o chefe vê o painel dele e de quem está abaixo. */
  managerUserId?: string | null;
  /** Divisão que o analista atende (as solicitações das linhas dela caem nele). */
  division?: Division | null;
  /**
   * Área da empresa em que a pessoa trabalha (Equipe Acessos e Parceiros →
   * Áreas; `team_areas`). Não é o Cargo (`jobLevel`) nem libera telas.
   * Opcional: logins antigos ficam sem.
   */
  areaId?: string | null;
  /**
   * Cargo da pessoa (Equipe Acessos e Parceiros → Cargos; `team_positions`):
   * Analista Financeiro Jr, Vendedor Sênior... O cargo com área leva a área
   * junto (`areaId`). Não é o Nível (`jobLevel`) nem libera telas.
   */
  positionId?: string | null;
  /**
   * "A conferir" (Equipe; dono, 16/11/2026): o motivo de conferir à mão o
   * cargo, a área ou as funções (ex.: login criado pela importação da
   * planilha com a função sugerida pelo cargo). Vazio ou nulo = conferido.
   */
  reviewNote?: string | null;
  /**
   * Funções do login da Wellmix: as de fábrica (comprador, planner,
   * diretoria…) e as criadas pelo administrador (chave "fn_…").
   */
  functions?: string[] | null;
  /**
   * Senha provisória: no próximo acesso o portal só mostra a troca de senha
   * (src/lib/services/password-change.ts). Ausente ou falso: acesso normal.
   */
  mustChangePassword?: boolean | null;
  /**
   * Login suspenso (equipe da Wellmix; dono, 17/11/2026;
   * docs/EQUIPE_ACESSOS.md, D8): a pessoa não entra, mas continua na equipe
   * (árvore do "Responde a", Painel de SLA e distribuição). Diferente de
   * `active` falso, que é ter saído da equipe ("Excluir acesso"). Ausente ou
   * falso: o login entra.
   */
  loginSuspended?: boolean | null;
  /**
   * Valida a arte e a foto da agência (dono, 30/12/2026;
   * docs/AGENCY_POOL.md): o master da agência autoriza. O próprio master
   * valida sempre, sem esta marca.
   */
  artValidator?: boolean | null;
  /**
   * Só consulta (dono, 02/01/2027; docs/EQUIPE_ACESSOS.md, seção 15): o
   * master da empresa parceira deixou a pessoa ver, sem gravar nada. Ausente
   * ou falso: vê e faz.
   */
  viewOnly?: boolean | null;
  /**
   * Código do vendedor no Sankhya (TGFVEN.CODVEND) deste login: liga a
   * carteira dos clientes daquele RCA à pessoa (docs/TRADE_COMERCIAL.md).
   * Só o administrador grava. Opcional.
   */
  sellerCode?: string | null;
  /**
   * Telas liberadas uma a uma pelo administrador (docs/ACCESS.md). Nula ou
   * ausente: o login abre o padrão das funções. Guarda chaves de
   * src/lib/auth/screens.ts (validadas ao salvar e ao ler).
   */
  screens?: string[] | null;
  /**
   * Personalizado de Editar acessos (dono, 14/11/2026; docs/ACCESS.md): as
   * telas que o administrador marcou (`added`) ou desmarcou (`removed`) à mão
   * neste login, por cima do que as funções liberam. Mudou a função, muda o
   * resultado; a exceção continua. Inclui as telas do Início. Nula ou
   * ausente: sem Personalizado por exceções (vale `screens`, se houver, ou o
   * padrão das funções).
   */
  screenExceptions?: ScreenExceptionsValue | null;
}

/** Exceções do Personalizado (users.screenExceptions): telas e links do menu (menu-links.ts). */
export interface ScreenExceptionsValue {
  added: string[];
  removed: string[];
}

/** RCAs do cliente cadastrados no portal (ver `Party.rcaPortal`). */
export interface PartyRcaPortal {
  candidates: string[];
  lockedCode?: string | null;
  lockedUntil?: string | null;
  /** Solicitação confirmada que prendeu o RCA. */
  lockedByRequestId?: string | null;
}

export interface Party extends BaseRow {
  type: PartyType;
  /** Tipo criado no painel (`partner_types`), quando `type` é "partner". */
  partnerTypeId?: string | null;
  name: string;
  country: string | null;
  email: string | null;
  phone: string | null;
  taxId: string | null;
  notes: string | null;
  active: boolean;
  /* Sourcing (opcionais; nulos nos registros antigos) */
  city: string | null;
  address: string | null;
  contactName: string | null;
  wechat: string | null;
  /* Visão de Produto: modalidade de operação do cliente (nulos nos cadastros antigos = não informado) */
  operationMode: OperationMode | null;
  radar: RadarStatus | null;
  radarNotes: string | null;
  /** Preparação multi-importador: nulo = Wellmix. */
  importerId: string | null;
  /* Dados bancários (fornecedor): base do "copiar dados para o banco" no pagamento. */
  bankBeneficiary: string | null;
  bankName: string | null;
  bankAccount: string | null;
  bankSwift: string | null;
  bankAddress: string | null;
  /** Nº da loja no mercado (ex.: Yiwu "A 154678"); vai para a ficha de compra. Nulo nos cadastros antigos. */
  storeNumber?: string | null;
  /** Condição de pagamento ao fornecedor (parcelas). Nulo = não configurada. */
  paymentTerms?: PaymentTermInstallment[] | null;
  /** Observação da condição (ex.: "T/T, banco em Hong Kong"). */
  paymentTermsNote?: string | null;
  /**
   * Cliente: operador da Wellmix responsável pela carteira. Tudo do cliente
   * (solicitações, pedidos, etapas) cai no painel de SLA dele. Opcional.
   */
  ownerUserId?: string | null;
  /**
   * Cliente: grupo econômico da carteira (customer_groups;
   * docs/TRADE_COMERCIAL.md). Um grupo por cliente. Opcional.
   */
  customerGroupId?: string | null;
  /**
   * Cliente: grupo econômico do Sankhya (VW_AD_CLIENTE_WELL.COD_GRUPO_ECONOMICO,
   * o CODPARC da empresa que representa o grupo; docs/ECONOMIC_GROUPS.md).
   * Nulo (ou a view com 0) = fora de grupo. A empresa que representa o grupo
   * tem o próprio código aqui. Diferente do grupo da carteira (customerGroupId).
   */
  economicGroupCode?: string | null;
  /** Nome do grupo econômico (o nome do parceiro que representa o grupo). */
  economicGroupName?: string | null;
  /** Matriz no Sankhya (VW_AD_CLIENTE_WELL.COD_MATRIZ); nula sem matriz. */
  matrixCode?: string | null;
  /**
   * A linha da VW_AD_CLIENTE_WELL na última carga de clientes (todas as
   * colunas do dicionário), e quando foi lida.
   */
  sankhyaCustomer?: Record<string, string | number | null> | null;
  sankhyaCustomerAt?: string | null;
  /**
   * Fornecedor: a linha da VW_AD_FORNECEDOR_WELL na última carga (tipo de
   * fornecedor, incoterm, plus charge, despesa de origem, estrangeiro...), e
   * quando foi lida (20/11/2026).
   */
  sankhyaSupplier?: Record<string, string | number | null> | null;
  sankhyaSupplierAt?: string | null;
  /**
   * Cliente: RCA responsável, o código do vendedor no Sankhya (TGFVEN.CODVEND;
   * docs/CUSTOMER_RCA.md). "0" = sem RCA. Nulo = nunca gravado: vale o
   * vendedor que veio na carga (`sankhyaRefs.CODVEND`). A carga do Sankhya
   * sobrescreve o que foi escolhido no portal (dono, 15/11/2026).
   */
  rcaCode?: string | null;
  /**
   * Cliente sem RCA (nem no Sankhya nem no portal; dono, 19/11/2026,
   * docs/CUSTOMER_RCA.md seção 7): os RCAs cadastrados pelos vendedores na
   * Nova solicitação (`candidates`, códigos do Sankhya, CODVEND) e o que
   * fechou a venda (o cliente confirmou o pedido), padrão do cliente até
   * `lockedUntil` (30 dias).
   */
  rcaPortal?: PartyRcaPortal | null;
  /** Código do parceiro (CODPARC) ou da empresa (EMP-CODEMP) no Sankhya (vínculo da carga; docs/SANKHYA.md). Nulo = não veio do ERP. */
  sankhyaCode?: string | null;
  /** Última sincronização com o Sankhya (docs/SANKHYA.md, fase 3). Alterado depois = pendente. */
  sankhyaSyncedAt?: string | null;
  /** Razão social (TGFPAR.RAZAOSOCIAL); `name` é o nome fantasia. */
  legalName?: string | null;
  /** Inscrição estadual (TGFPAR.IDENTINSCESTAD). */
  stateRegistration?: string | null;
  /** Pessoa física (F) ou jurídica (J) (TGFPAR.TIPPESSOA). */
  personType?: string | null;
  /**
   * Códigos do Sankhya do registro de origem (todas as colunas COD*, NU* e as
   * de endereço): guardam as ligações com outras entidades do ERP para usar
   * depois, mesmo as que o portal não tem como campo.
   */
  sankhyaRefs?: Record<string, string | number> | null;
  /**
   * Cliente: contatos por área (sócio, comprador, financeiro e fiscal,
   * logística), cada um com telefone e e-mail, atualizados pelo vendedor na
   * Nova solicitação (docs/ORDER_TERMS.md). Nulo = nunca atualizados pelo
   * portal (a tela pede às cegas).
   */
  customerContacts?: CustomerContacts | null;
  customerContactsUpdatedAt?: string | null;
  customerContactsUpdatedByUserId?: string | null;
}

export interface RequirementTemplate {
  key: string;
  label: string;
  type: RequirementType;
  required: boolean;
  /** Papel que preenche o requisito. Wellmix pode preencher qualquer um. */
  role: Role;
}

export interface ProductLine extends BaseRow {
  name: string;
  manualDocumentId: string | null;
  /** JSON: RequirementTemplate[] aplicados na etapa PREPARATION. */
  requirements: RequirementTemplate[];
  active: boolean;
  /** Certificações obrigatórias (ex.: ["Inmetro"]); sem certificação válida o pedido entra em revisão. */
  requiredCertifications: string[] | null;
  /** Prompts e regras da linha (Prompt Base + Linha + Produto + Contexto em src/lib/ai/prompts.ts). */
  prompts: LinePrompts | null;
  /** Divisão da linha (Wellmix ou WellKids): define o analista responsável. */
  division?: Division | null;
  /** Código do grupo (CODGRUPOPROD) no Sankhya (vínculo da carga; docs/SANKHYA.md). Nulo = não veio do ERP. */
  sankhyaCode?: string | null;
  /** Agência de arte da linha: os pedidos da linha a herdam (src/lib/services/line-agency.ts). */
  agencyId?: string | null;
  /**
   * Categoria do grupo da linha (docs/PARTNER_FAMILIES.md): o código do
   * grupo do 1º nível da árvore do Sankhya (TGFGRU) acima do grupo da linha
   * (`product_families.code`). A Família sai dela pelo mapeamento
   * (`familyIndex`). Nulo enquanto não foi calculada.
   */
  familyCode?: string | null;
}

/** Configuração de IA e de validação por linha de produto. Tudo opcional; nulo = só o prompt base. */
export interface LinePrompts {
  descriptionPrompt: string | null;
  marketingPrompt: string | null;
  imagePrompt: string | null;
  /** Atributos que a ficha deve ter (ex.: material, cor, pantone); conferência determinística. */
  requiredAttributes: string[];
  /** Regras em texto livre para o operador e para o prompt (ex.: "sem menção a marca de terceiros"). */
  validationRules: string[];
}

/** Licença de importação: não exige, antes do embarque ou depois. */
export const IMPORT_LICENSES = ["no", "pre", "post"] as const;
export type ImportLicense = (typeof IMPORT_LICENSES)[number];

export interface Product extends BaseRow {
  /**
   * Cópia de teste só do portal (dono, 15/12/2026; docs/PRODUCT_REGISTRATION.md,
   * "Cópia de teste só no portal"): nunca vai ao Sankhya, e será apagada.
   */
  portalOnly?: boolean | null;

  lineId: string;
  name: string;
  sku: string | null;
  specification: string | null;
  active: boolean;
  /* Ficha completa (todos opcionais; a linha de produto pode exigir alguns) */
  supplierId: string | null;
  supplierSku: string | null;
  category: string | null;
  material: string | null;
  color: string | null;
  pantone: string | null;
  /** Cores Pantone escolhidas no seletor (código + hex); `pantone` guarda o texto. Nulo nos cadastros antigos. */
  colorPantones?: PantoneColorRef[] | null;
  /**
   * O texto de `notes` vai para o e-commerce (é a descrição do produto lá)?
   * Falso: só observação interna. Ausente ou nulo: produto ainda não gravado
   * pelo cadastro unificado (src/lib/sheet-registration.ts).
   */
  notesToEcommerce?: boolean | null;
  moq: number | null;
  price: number | null;
  currency: string | null;
  masterBoxQty: number | null;
  innerBoxQty: number | null;
  netWeightKg: number | null;
  grossWeightKg: number | null;
  widthCm: number | null;
  heightCm: number | null;
  lengthCm: number | null;
  /** Dimensões da caixa master (cm); o CBM é por caixa master, calculado delas quando não informado. */
  boxLengthCm: number | null;
  boxWidthCm: number | null;
  boxHeightCm: number | null;
  cbm: number | null;
  notes: string | null;
  source: ProductSource | null;
  negotiatedAt: string | null;
  sourcingItemId: string | null;
  primaryPhotoDocumentId: string | null;
  /** NCM validado (cópia da classificação "validated"); nunca vem direto de sugestão. */
  ncm: string | null;
  /** Faixas de preço por quantidade negociadas: [{ minQty, price }]. Base da análise de oportunidade. */
  priceTiers: PriceTier[] | null;
  /**
   * Códigos do Sankhya do registro de origem (todas as colunas COD*, NU* e as
   * de endereço): guardam as ligações com outras entidades do ERP para usar
   * depois, mesmo as que o portal não tem como campo.
   */
  sankhyaRefs?: Record<string, string | number> | null;
  /** Marca (TGFPRO.MARCA). */
  brand?: string | null;
  /** Estoque mínimo (limite): abaixo dele a tela Estoque pede reposição e o admin é avisado. Nulo = sem limite. */
  minStock?: number | null;
  /** Código do produto (CODPROD) no Sankhya (vínculo da carga; docs/SANKHYA.md). Nulo = não veio do ERP. */
  sankhyaCode?: string | null;
  /** EAN (código de barras); no Sankhya fica em REFERENCIA. */
  ean?: string | null;
  /**
   * Dados do relatório de inspeção (docs/INSPECTION_SHEET.md) que o cadastro
   * não tinha: embalagem da peça (cm), DUN-14 da caixa master e da inner e
   * os pesos da caixa master (kg). Copiados quando a Wellmix valida a linha.
   */
  packLengthCm?: number | null;
  packWidthCm?: number | null;
  packHeightCm?: number | null;
  /**
   * Medidas da caixa inner (cm), só do relatório de inspeção (dono,
   * 15/12/2026: as caixas saíram do Cadastrar produto).
   */
  innerBoxLengthCm?: number | null;
  innerBoxWidthCm?: number | null;
  innerBoxHeightCm?: number | null;
  dun14Master?: string | null;
  dun14Inner?: string | null;
  /** Licença de importação (LI), do Cadastrar produto (docs/ORDER_SIGNATURE.md, 2e). */
  importLicense?: ImportLicense | null;
  /**
   * Layout da embalagem do produto que não está no Sankhya (dono, 02/01/2027;
   * docs/PRODUCT_REGISTRATION.md, "Layout da embalagem na ficha do produto"):
   * código na lista do Sankhya e nome. O produto do Sankhya tem o dele lá
   * (AD_CODLAYOUT), e aqui fica vazio.
   */
  packageLayoutCode?: string | null;
  packageLayoutName?: string | null;
  /**
   * Preço/kg (USD) da mercadoria, dado pelo despachante (dono, 24/12/2026;
   * docs/FREIGHT_BOOKING.md): vezes o peso líquido, é o valor da invoice da
   * Solicitação de Container. Não é o preço de compra.
   */
  pricePerKg?: number | null;
  pricePerKgAt?: string | null;
  pricePerKgByUserId?: string | null;
  masterGrossWeightKg?: number | null;
  masterNetWeightKg?: number | null;
  /** Última sincronização com o Sankhya (docs/SANKHYA.md, fase 3). Alterado depois = pendente. */
  sankhyaSyncedAt?: string | null;
  /** Fotos que vieram do Sankhya (TGFPRO.IMAGEM e AD_IMAGEM*): versão e foto de cada coluna. */
  sankhyaImages?: SankhyaImagesState | null;
  /**
   * Aprovação do produto novo (docs/NEW_PRODUCT.md): "pending" e "rejected"
   * deixam o produto inativo e fora do Sankhya até a aprovação. Nulo: não
   * passou pela aprovação.
   */
  approvalStatus?: ProductApprovalStatus | null;
  /** Quem pediu a aprovação (criou o produto ou o reenviou corrigido). */
  approvalRequestedByUserId?: string | null;
  approvalRequestedAt?: string | null;
  /** Quem decidiu por último (aprovou ou recusou) e quando. */
  approvalDecidedByUserId?: string | null;
  approvalDecidedAt?: string | null;
  /** Motivo da recusa (ou observação da aprovação) da última decisão. */
  approvalNote?: string | null;
}

/** Fotos do Sankhya de um produto: NUVERSAOIMG lido e a foto (product_photos.id) de cada coluna. */
export interface SankhyaImagesState {
  version: string | null;
  photos: Record<string, string>;
  syncedAt: string;
}

export interface PriceTier {
  minQty: number;
  price: number;
}

/** O formulário enviado (ver `Request.sentForm`). */
export interface RequestSentForm {
  /** A tela de onde veio (nulo: Nova solicitação de Encomendas). */
  screen: string | null;
  fields: Array<[string, string]>;
}

/**
 * Caixa inner exigida pelo cliente no produto (dono, 21/11/2026; "Caixa
 * inner exigida pelo cliente" na Nova solicitação, docs/ORDER_TERMS.md). A
 * cotação de compra mostra ao fornecedor como exigência, travada. O inner da
 * ficha antiga do produto não conta como pedido do cliente.
 */
export interface RequestInnerRequirement {
  /** Peças por inner; nula = pedida sem a quantidade (a Wellmix corrige). */
  qty: number | null;
}

export interface Request extends BaseRow {
  customerId: string;
  createdByUserId: string;
  productId: string | null;
  productName: string;
  description: string;
  specification: string | null;
  quantity: number;
  unit: string;
  deadline: string | null;
  status: RequestStatus;
  orderId: string | null;
  /** Preço de venda ao cliente definido pela Wellmix ao selecionar fornecedor. */
  sellPrice: number | null;
  sellCurrency: string | null;
  downPaymentAmount: number | null;
  notes: string | null;
  /* Segunda Onda (nulos nas solicitações antigas = manual) */
  origin: RequestOrigin | null;
  /** Pedido anterior de que esta solicitação deriva (recompra, nova proposta). */
  sourceOrderId: string | null;
  /**
   * Login do cliente que solicitou (só ele vê a solicitação e o pedido). Cliente
   * criando = ele mesmo; Wellmix criando em nome do cliente = o login escolhido
   * (nulo = nenhum login do cliente vê).
   */
  requestedForUserId: string | null;
  /*
   * Classificação fiscal da solicitação (opcionais: solicitações antigas ficam
   * sem). NCM do cadastro do produto vale direto; sem cadastro, a IA sugere e a
   * Wellmix confirma. II e IPI saem da tabela TEC/TIPI por este NCM.
   */
  ncm?: string | null;
  ncmSource?: RequestNcmSource | null;
  ncmConfirmedByUserId?: string | null;
  ncmConfirmedAt?: string | null;
  ncmSuggestions?: NcmSuggestion[] | null;
  /**
   * Lote: várias solicitações criadas juntas num formulário só (um produto por
   * solicitação, mesmo lote). Nulo nas solicitações criadas uma a uma.
   */
  groupId?: string | null;
  /** Programação de entregas pedida pelo cliente (N entregas, intervalo, datas). */
  schedule?: RequestSchedule | null;
  /**
   * Número da solicitação (sequencial, desde o envio). Os produtos do mesmo
   * lote têm o mesmo número. Nulo nas antigas e antes do esquema publicado.
   */
  number?: number | null;
  /**
   * Variação escolhida de um produto com variações e a cópia dos valores dela
   * (preço, MOQ, caixa, pesos, medidas, CBM…). Nulos sem variação.
   */
  variantId?: string | null;
  variant?: VariantSnapshot | null;
  /**
   * Analista responsável (automático pela divisão da linha do produto; ver
   * docs/SLA_PANEL.md). O pedido herda. Nulo = sem responsável.
   */
  ownerUserId?: string | null;
  /** NUNOTA da nota no Sankhya enquanto ainda não há pedido (cotação, pre-order). */
  sankhyaCode?: string | null;
  /** Porta de entrada da encomenda (docs/PURCHASE_DEMAND.md); nula na reposição. */
  channel?: DemandChannel | null;
  /** Data desejada pelo cliente ou pelo Planner (encomenda e reposição). */
  desiredAt?: string | null;
  /** Estratégia de compra em que a demanda está (docs/PURCHASE_DEMAND.md). */
  purchaseDecisionId?: string | null;
  /**
   * Encomenda enviada para a cotação (Encomendas → "Enviar para cotação";
   * dono, 18/11/2026): só então entra na Estratégia de Compra. A reposição
   * entra sozinha. Nulo = ainda não enviada.
   */
  strategySentAt?: string | null;
  strategySentByUserId?: string | null;
  /**
   * Condições do pedido escolhidas na Nova solicitação (docs/ORDER_TERMS.md):
   * tipo de operação, formato de venda, entrega, país e grupo. As mesmas em
   * todo o lote. Nulo nas antigas, na compra para estoque e na do cliente.
   */
  orderTerms?: OrderTerms | null;
  /**
   * Previsão de venda ao cliente gravada no envio (dono, 18/11/2026; totais
   * de Encomendas, docs/ORDER_LEVEL_LISTS.md): a cotação V2 recalculada pelo
   * servidor com as condições do pedido. Nula sem as condições, sem o
   * Sankhya ou quando a cotação não respondeu (a lista mostra "—").
   */
  priceForecast?: RequestPriceForecast | null;
  /**
   * Pedido para um grupo econômico (docs/ECONOMIC_GROUPS.md): as peças de
   * cada empresa do grupo em cada programação. A soma por programação é a
   * `schedule` (um pedido só ao fornecedor; a NF de venda é por empresa).
   * Nulo no pedido de um cliente só.
   */
  companyAllocations?: RequestCompanyAllocation[] | null;
  /**
   * O formulário da Nova solicitação como foi enviado (dono, 19/11/2026):
   * "Editar a encomenda" o reabre, com os dados como estavam, enquanto o
   * cliente não confirmou. Só na 1ª solicitação do lote; nulo nas antigas.
   */
  sentForm?: RequestSentForm | null;
  /**
   * Caixa inner exigida pelo cliente neste produto (dono, 21/11/2026). Nulo
   * = o cliente não pediu inner (o padrão, e as solicitações antigas).
   */
  innerRequirement?: RequestInnerRequirement | null;
  /**
   * Item de book enviado pelo parceiro (dono, 26/11/2026;
   * docs/SUPPLIER_REQUESTS.md, "Book enviado pelo parceiro"): a demanda de
   * compra para estoque nasce da escolha na Seleção de itens, uma por
   * variação × embalagem, sem produto do cadastro, e segue para a Estratégia
   * de compra. Nulo nas outras.
   */
  bookingSource?: BookingDemandSource | null;
  /**
   * Produto novo desejado (dono, 22/12/2026; docs/WANTED_PRODUCTS.md): a foto
   * que a Wellmix carregou na TS para um produto que não está no catálogo. A
   * solicitação nasce sem produto nem medidas e abre um book, em vez de ir
   * para a Estratégia de compra. Nulo nas outras.
   */
  wantedPhotoId?: string | null;
  /**
   * Pre-order 1100 do Sankhya que virou esta reposição (dono, 11/12/2026;
   * docs/PURCHASE_DEMAND.md, "Reposição vinda do Sankhya"): o fornecedor da
   * Pre-order, as datas, os containers e as condições, como a carga leu.
   * Nulo nas outras.
   */
  preOrder?: RequestPreOrder | null;
}

/** O que a Pre-order 1100 do Sankhya traz para a reposição (a carga grava). */
export interface RequestPreOrder {
  track: string | null;
  nunota: string | null;
  /** COD_FORNECEDOR e o nome, como vieram do Sankhya. */
  supplierCode: string | null;
  supplierName: string | null;
  /** O parceiro do portal com esse código (nulo: não cadastrado). */
  supplierId: string | null;
  /** AAAA-MM-DD. */
  orderedAt: string | null;
  etd: string | null;
  eta: string | null;
  /** DATA_PREVISTA_ENTREGA: chegada na Wellmix. */
  deliveryAt: string | null;
  /** QTD_CONTAINERS_PEDIDO (do pedido inteiro). */
  containers: number | null;
  incoterm: string | null;
  /** Moeda de origem como o Sankhya escreve ("RMB PARA US$"). */
  currency: string | null;
  /** PRECO_UNITARIO_ORIGEM do item. */
  unitPrice: number | null;
  /** QTD_CAIXAS_CALCULADA do item. */
  boxes: number | null;
}

/**
 * De onde veio a demanda de um item de book: o item, o book, o parceiro que
 * o mandou, a cópia do item (já em embalagens) e a combinação.
 */
export interface BookingDemandSource {
  bookingItemId: string;
  bookingLotId: string;
  /** Quem mandou o book (vem marcado na Estratégia). */
  partnerId: string | null;
  snapshot: SupplierRequestItem;
  variant: SupplierRequestVariant | null;
  selectionGroupId: string | null;
}

/** Parte de uma empresa do grupo econômico num produto do pedido. */
export interface RequestCompanyAllocation {
  /** Cliente (parties) da empresa do grupo. */
  customerId: string;
  /** Peças em cada programação (mesma ordem da `schedule.items`). */
  quantities: number[];
}

/**
 * Distribuição padrão entre as entregas programadas de um cliente
 * (docs/ECONOMIC_GROUPS.md, "Distribuição entre entregas"): o percentual de
 * cada entrega, por número de entregas (3 entregas: 40/30/30). No pedido de
 * um grupo econômico, o cliente é a empresa que representa o grupo.
 */
export interface DeliveryRoundShare extends BaseRow {
  customerId: string;
  /** Número de entregas do pedido a que o padrão vale. */
  rounds: number;
  /** Percentual de cada entrega (somam 100), na ordem das entregas. */
  percents: number[];
  updatedByUserId: string | null;
}

/**
 * Distribuição padrão de um grupo econômico entre as empresas dele
 * (docs/ECONOMIC_GROUPS.md): o percentual de cada empresa, usado no
 * preenchimento em massa de cada produto. Uma linha por empresa.
 */
export interface EconomicGroupShare extends BaseRow {
  /** Código do grupo (o CODPARC da empresa que representa o grupo). */
  groupCode: string;
  customerId: string;
  /** Percentual da empresa (0 a 100). */
  percent: number;
  updatedByUserId: string | null;
}

/** Briefing da arte do pedido (orders.artBrief). */
export interface OrderArtBrief {
  text: string;
  updatedAt: string;
  updatedByUserId: string;
}

export interface Order extends BaseRow {
  /**
   * Cópia de teste só do portal (dono, 15/12/2026; docs/PRODUCT_REGISTRATION.md,
   * "Cópia de teste só no portal"): nunca vai ao Sankhya, e será apagada.
   */
  portalOnly?: boolean | null;

  number: number;
  /**
   * Solicitação do cliente que deu origem ao pedido. Vazio no pedido de
   * compra lido do Sankhya sem solicitação (reposição, D1 de
   * docs/SANKHYA_INTEGRACAO.md).
   */
  requestId: string | null;
  customerId: string;
  supplierId: string;
  lineId: string | null;
  status: OrderStatus;
  currentStageId: string | null;
  fobTotal: number | null;
  fobCurrency: string | null;
  sellPrice: number | null;
  sellCurrency: string | null;
  /**
   * Formato da venda gravada no card "Venda ao cliente" (WD ou Wellmix; dono,
   * 24/11/2026): o preço da cotação V2 que virou `sellUnitPrice`. Nulo = venda
   * digitada (antes) ou ainda não gravada.
   */
  saleFormat?: "wd" | "wellmix" | null;
  erpSyncStatus: ErpSyncStatus;
  erpNumber: string | null;
  agencyId: string | null;
  brokerId: string | null;
  /** Sem uso desde 28/12/2026: a companhia marítima saiu do portal. */
  shippingLineId?: string | null;
  carrierId: string | null;
  /** Assessoria de comércio exterior e agente de carga (Fase D). Opcionais. */
  comexId?: string | null;
  logisticsId?: string | null;
  /** Certificação (OCP) e designer das artes (Fase F). Opcionais. */
  ocpId?: string | null;
  /** Agência de marketing na China: amostras e fotos/vídeos reais. Opcional. */
  marketingAgencyId?: string | null;
  /**
   * Pedido pausado (mapa E7?/E11; dono, 14/11/2026): canal cinza ou vermelho
   * pausa o pedido por tempo indeterminado até um administrador retomar.
   */
  pausedAt?: string | null;
  /** Por que pausou (ex.: "channel_red", "channel_grey"). */
  pauseReason?: string | null;
  /** Porto de chegada (mapa E12?): decide a transportadora padrão. */
  arrivalPort?: string | null;
  designerUserId?: string | null;
  /**
   * Briefing da arte (dono, 04/12/2026, card H05: "tudo que fizer sentido
   * para facilitar o trabalho do artista"): o que a Wellmix pede à agência
   * para a arte deste pedido (texto livre, com quem escreveu e quando). O
   * resto do briefing (faca, foto em alta, medidas, cores, selo e prompts da
   * família) vem do processo e não é gravado aqui.
   */
  artBrief?: OrderArtBrief | null;
  closedAt: string | null;
  notes: string | null;
  /** Modalidade de operação copiada do cliente ao criar o pedido (nulo nos antigos). */
  operationMode: OperationMode | null;
  /** Login do cliente que solicitou: só ele, entre os logins do cliente, vê o pedido. */
  requestedByUserId: string | null;
  /** Analista responsável (herdado da solicitação). Opcional. */
  ownerUserId?: string | null;
  /*
   * Cancelamento (só admin, a qualquer momento). Opcionais: pedidos antigos
   * ficam sem. O acerto financeiro com o cliente é texto livre, editável.
   */
  cancelledAt?: string | null;
  cancelledByUserId?: string | null;
  cancelReason?: OrderCancelReason | null;
  cancelNote?: string | null;
  cancelSettlement?: string | null;
  /** Etapa em que o pedido estava quando foi cancelado. */
  cancelStageKey?: StageKey | null;
  /** Pedido de cancelamento do cliente (até a produção começar). */
  cancelRequestStatus?: CancelRequestStatus | null;
  cancelRequestedAt?: string | null;
  cancelRequestedByUserId?: string | null;
  cancelRequestReason?: string | null;
  cancelRequestResponse?: string | null;
  /**
   * Condição de pagamento ao fornecedor copiada do cadastro ao gerar o pedido
   * (mudar o cadastro depois não mexe no que já foi combinado). Nulo nos
   * pedidos antigos: vale a condição atual do fornecedor.
   */
  supplierPaymentTerms?: PaymentTermInstallment[] | null;
  /** NUNOTA da nota no Sankhya (vínculo da carga/integração; `erpNumber` é o número exibido). Nulo = sem vínculo. */
  sankhyaCode?: string | null;
  /** Faturamento registrado no portal (evento de processo "pedido faturado"). */
  invoicedAt?: string | null;
  invoicedByUserId?: string | null;
  /** Última sincronização com o Sankhya (docs/SANKHYA.md, fase 3). Alterado depois = pendente. */
  sankhyaSyncedAt?: string | null;
  /** Incoterm do pedido (FOB, EXW, CIF...); do Sankhya vem de TGFCAB.CIF_FOB. */
  incoterm?: string | null;
  /** Condição de pagamento (payment_conditions; CODTIPVENDA no Sankhya). */
  paymentConditionId?: string | null;
  /**
   * Fluxo do pedido. "supplier_request": pedido de compra gerado das
   * solicitações ao fornecedor aprovadas (docs/PURCHASE_ORDER.md), com as
   * raias do fornecedor, da agência de arte e da certificadora em paralelo e
   * o contrato assinado pelas duas partes. Vazio: o fluxo de sempre.
   */
  flow?: "supplier_request" | null;
  /** Câmbio do pedido (moeda do pedido → R$; TGFCAB.VLRMOEDA). */
  fxRate?: number | null;
  /**
   * Códigos do Sankhya do registro de origem (todas as colunas COD*, NU* e as
   * de endereço): guardam as ligações com outras entidades do ERP para usar
   * depois, mesmo as que o portal não tem como campo.
   */
  sankhyaRefs?: Record<string, string | number> | null;
  /**
   * Programação de compra (docs/PURCHASE_SCHEDULE.md). No pedido pai: as
   * rodadas, cada uma com a data, as peças de cada produto e o pedido filho
   * que nasceu dela. O pai guarda o total e a negociação; não vai a contrato
   * nem produção. Nulo nos pedidos sem programação.
   */
  purchaseRounds?: PurchaseRound[] | null;
  /**
   * Demandas de compra (encomendas e reposições) de onde o pedido de compra
   * veio (docs/PURCHASE_DEMAND.md).
   */
  demandIds?: string[] | null;
  /** No pedido filho: o pedido pai e o nº da rodada (1, 2, 3…). */
  parentOrderId?: string | null;
  roundIndex?: number | null;
  /**
   * Pedido de amostras como pedido filho do pai (dono, 17/12/2026;
   * docs/SAMPLE_ORDER.md, "Pedido de amostras filho do pai"): nasce na
   * criação do pedido, ao lado das entregas, com 5 × 3 peças por variação
   * de cada produto, e vai ao Sankhya na TOP do pedido com o tipo de
   * importação A (técnico do Sankhya, 17/12/2026).
   */
  sampleOrder?: boolean | null;
  /**
   * Nº do pedido de amostra entre os do pai (dono, 17/12/2026): 1 a 5 os
   * da criação; 6 a 10 as amostras emergenciais. Nulo: o antigo (um só).
   */
  sampleIndex?: number | null;
  /** Amostra emergencial (dono, 17/12/2026), com o ETD em `sampleEtd`. */
  sampleUrgent?: boolean | null;
  /** ETD da amostra emergencial (AAAA-MM-DD): hoje + `urgentSampleEtdDays`. */
  sampleEtd?: string | null;
  /**
   * Amostra normal (1 a 5) liberada para o passo Amostra pela primeira
   * inspeção aprovada de uma entrega do mesmo Master control (dono,
   * 23/12/2026; docs/SAMPLE_FLOW.md).
   */
  sampleReleasedAt?: string | null;
  /**
   * Inspeção do pedido (dono, 23/12/2026; docs/FREIGHT_BOOKING.md, seção 7):
   * esta linha não é um pedido, é uma inspeção (N×1) do pedido
   * `splitOfOrderId`, com o número dele e a vez dela (1, 2…). Guarda as
   * quantidades inspecionadas e anda da Produção ao recebimento.
   */
  splitOfOrderId?: string | null;
  inspectionPart?: number | null;
  /**
   * "1A", "1B": a inspeção dividida entre duas solicitações de container
   * (docs/FREIGHT_BOOKING.md, seção 8). Vazio = o nome é a vez dela.
   */
  inspectionLabel?: string | null;
  /** O pedido todo inspecionado em partes: do Booking em diante, as inspeções. */
  splitDoneAt?: string | null;
  /**
   * O pedido é do jeito novo das amostras (dono, 17/12/2026): a amostra é um
   * pedido filho à parte, então o pai e as entregas nascem sem os itens
   * "Pedido de amostras definido" e "aceito pelo fornecedor".
   */
  samplesApart?: boolean | null;
  /**
   * Pedido da carga do histórico do Sankhya em espera até o go-live
   * (docs/SANKHYA.md): fora das pendências (tasks.ts usa `held: null`). As
   * telas de pedidos continuam mostrando o pedido.
   */
  held?: boolean | null;
  /**
   * Marco atual do pedido (fase 5b, docs/MILESTONES.md "Fase 5"): gravado em
   * sombra por `syncMilestones` (src/lib/services/order-milestones.ts) e pela
   * migração. Nenhuma tela lê ainda (5c). Nulo: ainda não migrado, cancelado
   * ou sem marco que se aplique.
   */
  milestoneKey?: string | null;
  /** Marco em que o pedido estava quando foi cancelado (ao lado de `cancelStageKey`). */
  cancelMilestoneKey?: string | null;
  /**
   * Forma de pagamento do cliente (dono, 15/11/2026; docs/CUSTOMER_PAYMENT.md):
   * a cópia da forma escolhida, com a alçada. `paymentPlanStatus` repete a
   * situação para filtrar (aviso de boletos a gerar).
   */
  customerPaymentPlan?: OrderPaymentPlan | null;
  paymentPlanStatus?: PaymentPlanStatus | null;
  /** Boletos das parcelas (do Sankhya, TGFFIN, ou registrados à mão). */
  customerCharges?: CustomerCharge[] | null;
  /** Avisos de "gerar o boleto" já enviados por parcela. */
  chargeNotices?: ChargeNotices | null;
  /** Vendedor do pedido (login da Wellmix): acompanha e cobra os boletos. */
  sellerUserId?: string | null;
  /**
   * Pedido de compra lido do Sankhya (docs/SANKHYA_INTEGRACAO.md, 4.3): a
   * cadeia de documentos (1100 → 1104), a última mudança, a qualidade, o
   * recebimento, o canal aduaneiro, o embarque e a situação. Nulos nos pedidos
   * que nascem no portal.
   */
  sankhyaChain?: SankhyaChainDoc[] | null;
  sankhyaChangedAt?: string | null;
  sankhyaQuality?: string | null;
  sankhyaInspectedAt?: string | null;
  sankhyaReceipt?: string | null;
  sankhyaReceivedAt?: string | null;
  customsChannel?: string | null;
  sankhyaImportProcesses?: number | null;
  shipmentState?: ShipmentState | null;
  sankhyaSituation?: SankhyaOrderSituation | null;
  /** TRACK_ID do Sankhya: o código do pedido de importação (docs/SANKHYA_TRACK_ID.md). */
  sankhyaTrackId?: string | null;
  /**
   * Dados do pedido de importação confirmados na conferência da consulta
   * (docs/INQUIRY_ORDER.md, seção 7): o que vai ao Sankhya no pedido pai e
   * em cada entrega; fica no pedido para o "Enviar de novo".
   */
  importTerms?: InquiryOrderTerms | null;
}

/** Uma rodada da programação de compra no pedido pai. */
export interface PurchaseRound {
  /** 1, 2, 3… */
  index: number;
  /** AAAA-MM-DD: o dia em que o pedido filho nasce. */
  expectedAt: string;
  /** Peças de cada produto nesta rodada (e de cada cor, quando há variações). */
  items: Array<{
    productId: string;
    quantity: number;
    colors?: ColorQuantity[] | null;
  }>;
  /** Pedido filho desta rodada (nulo até nascer). */
  orderId: string | null;
  createdAt: string | null;
  /**
   * Pedido filho no Sankhya (docs/INQUIRY_ORDER.md, seção 7): todas as
   * entregas vão na confirmação, antes de o pedido filho nascer no portal;
   * o NUNOTA e o track ficam aqui e passam para o filho quando ele nasce.
   */
  sankhyaCode?: string | null;
  sankhyaTrackId?: string | null;
}

export interface OrderItem extends BaseRow {
  orderId: string;
  /** Inspeção parcial: o item do pedido original de onde a parte saiu. */
  sourceItemId?: string | null;
  productId: string | null;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  /**
   * Venda ao cliente por unidade deste item, na moeda de venda do pedido
   * (`orders.sellCurrency`). Nulo = sem preço gravado. Com todos os itens com
   * preço, `orders.sellPrice` é a soma (preço × quantidade); docs/ORDER_SALE.md.
   */
  sellUnitPrice?: number | null;
  /**
   * Cotação do dia dos preços WD e Wellmix deste item (card "Venda ao
   * cliente"; docs/ORDER_SALE.md, "Preços pela API"): guardada para não
   * chamar o Sankhya a cada visita. Vale no dia e com as mesmas entradas.
   */
  saleQuote?: OrderItemSaleQuote | null;
  /** Variação pedida e a cópia dos valores dela (copiadas da solicitação). */
  variantId?: string | null;
  variant?: VariantSnapshot | null;
  /**
   * Peças por cor do produto (variações escolhidas na Seleção): uma linha por
   * cor na tela, somando `quantity`. Nulo = sem variações.
   */
  colors?: ColorQuantity[] | null;
  /**
   * Foto comercial do produto enviada pela agência no passo Artwork (dono,
   * 20/12/2026; docs/INSPECTION_SHEET.md, seção 10.8): ids dos documentos, a
   * última vale. É a foto 7 da inspeção.
   */
  commercialPhotoIds?: string[] | null;
  /** SEQUENCIA do item na nota do Sankhya (a nota é o sankhyaCode do pedido). */
  sankhyaCode?: string | null;
  /**
   * Códigos do Sankhya do registro de origem (todas as colunas COD*, NU* e as
   * de endereço): guardam as ligações com outras entidades do ERP para usar
   * depois, mesmo as que o portal não tem como campo.
   */
  sankhyaRefs?: Record<string, string | number> | null;
  /** Quantidades do Sankhya: já embarcada, recebida e o saldo do item. */
  shippedQty?: number | null;
  receivedQty?: number | null;
  pendingQty?: number | null;
}

/** LEGADO (fase 5e): linha da tabela `stages`; ver `STAGE_KEYS`. */
export interface Stage extends BaseRow {
  orderId: string;
  key: StageKey;
  sequence: number;
  status: StageStatus;
  responsibleRole: Role;
  responsiblePartyId: string | null;
  dueAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  percent: number;
  reminderSentAt: string | null;
  blockReason: string | null;
  /**
   * Em espera até o go-live (pedido da carga do histórico do Sankhya): fora
   * das listas gerais (Pendências, lembretes, SLA). Ver `hidesHeld` (store.ts).
   */
  held?: boolean | null;
}

export interface Requirement extends BaseRow {
  orderId: string;
  /**
   * LEGADO: a etapa do item no registro antigo. Desde a fase 5g o item é
   * identificado pelo passo e pela chave e anda pelo marco gravados (`step`,
   * `milestoneKey`); os itens novos nascem com ela nula. A coluna sai na
   * fase 5f (docs/MILESTONES.md).
   */
  stageId?: string | null;
  key: string;
  label: string;
  type: RequirementType;
  required: boolean;
  role: Role;
  status: RequirementStatus;
  value: string | null;
  documentId: string | null;
  submittedByUserId: string | null;
  submittedAt: string | null;
  note: string | null;
  /** Em espera até o go-live (ver Stage.held). */
  held?: boolean | null;
  /**
   * Passo do menu do item (`bloco/passo`, `flowStepsOf`) e o marco dele
   * (`milestoneOfRequirement`), gravados na criação desde a fase 5b
   * (docs/MILESTONES.md "Fase 5"); os antigos, pela migração. Nulos: ainda
   * não migrado (ou item sem passo nem marco).
   */
  step?: string | null;
  milestoneKey?: string | null;
}

export interface Document extends BaseRow {
  orderId: string | null;
  requestId: string | null;
  requirementId: string | null;
  type: DocumentType;
  name: string;
  mime: string;
  size: number;
  storageKey: string;
  version: number;
  previousDocumentId: string | null;
  uploadedByUserId: string;
  visibility: Visibility;
  /* Fotos de produto e de sourcing (sem pedido nem solicitação) */
  productId: string | null;
  sourcingItemId: string | null;
  /** Arquivo de kit de marketing (prévia ou final); acesso do cliente depende da situação do kit. */
  kitId: string | null;
  /** Impressão digital visual (dHash, 16 hex) para achar a mesma foto no catálogo; "-" = não é imagem legível. */
  imageHash: string | null;
  /**
   * Anexo de uma mensagem do chat: só abre quem vê aquele assunto da conversa
   * (a empresa da conversa e a Wellmix). Opcional: documentos antigos ficam sem.
   */
  conversationTopicId?: string | null;
  /**
   * Arquivo da conversa de uma solicitação ao fornecedor: só a Wellmix e o
   * fornecedor dela abrem. Opcional: documentos antigos ficam sem.
   */
  supplierRequestId?: string | null;
  /**
   * Miniatura (lado maior 640 px, JPEG) no armazenamento: as listas pedem
   * `/api/files/<id>?thumb=1`. Nulo = sem miniatura (serve o original).
   * Hoje só nas fotos que vêm do Sankhya (docs/SANKHYA.md, "Fotos").
   */
  thumbKey?: string | null;
}

export interface Payment extends BaseRow {
  orderId: string | null;
  requestId: string | null;
  direction: PaymentDirection;
  amount: number;
  currency: string;
  fxRate: number | null;
  method: string | null;
  status: PaymentStatus;
  proofDocumentId: string | null;
  registeredByUserId: string;
  confirmedByUserId: string | null;
  confirmedAt: string | null;
  note: string | null;
  /** Pagamento de kit de marketing (sem pedido nem solicitação). */
  kitId: string | null;
  /** Título do financeiro (NUFIN) no Sankhya (vínculo da carga; docs/SANKHYA.md). Nulo = não veio do ERP. */
  sankhyaCode?: string | null;
  /**
   * Códigos do Sankhya do registro de origem (todas as colunas COD*, NU* e as
   * de endereço): guardam as ligações com outras entidades do ERP para usar
   * depois, mesmo as que o portal não tem como campo.
   */
  sankhyaRefs?: Record<string, string | number> | null;
}

export interface Notification extends BaseRow {
  userId: string | null;
  partyId: string | null;
  role: Role | null;
  channel: NotificationChannel;
  subject: string;
  body: string;
  link: string | null;
  status: "sent" | "mock" | "failed";
  readAt: string | null;
  /** O que o aviso pede de quem recebe; nulo nos avisos de antes do campo (a tela infere pelo assunto). */
  kind: NotificationKind | null;
  /** Com quem está o assunto agora; nulo quando não há o que fazer. */
  actor: NotificationActor | null;
}

export interface AuditEntry extends BaseRow {
  userId: string | null;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
  before: unknown;
  after: unknown;
}

export interface Penalty extends BaseRow {
  orderId: string;
  responsiblePartyId: string | null;
  reason: string;
  amount: number;
  currency: string;
  evidenceDocumentId: string | null;
  status: PenaltyStatus;
  createdByUserId: string;
}

export interface Setting extends BaseRow {
  key: string;
  value: unknown;
}

export interface Counter extends BaseRow {
  key: string;
  value: number;
}

/* ---- Sourcing / compras na China ---- */

export interface SupplierVisit extends BaseRow {
  supplierId: string | null;
  /** Nome livre quando o fornecedor ainda não está cadastrado. */
  supplierName: string | null;
  factoryName: string | null;
  city: string | null;
  address: string | null;
  /** Local: feira, loja, fábrica, escritório. */
  location: string | null;
  visitedAt: string;
  participants: string | null;
  notes: string | null;
  nextVisitAt: string | null;
  followUp: string | null;
  status: VisitStatus;
  createdByUserId: string;
}

/** Produto encontrado numa visita ou negociação; vira Product quando aprovado. */
export interface SourcingItem extends BaseRow {
  visitId: string | null;
  supplierId: string | null;
  supplierName: string | null;
  productId: string | null;
  lineId: string | null;
  category: string | null;
  name: string;
  description: string | null;
  supplierSku: string | null;
  material: string | null;
  color: string | null;
  pantone: string | null;
  price: number | null;
  currency: string | null;
  moq: number | null;
  masterBoxQty: number | null;
  innerBoxQty: number | null;
  netWeightKg: number | null;
  grossWeightKg: number | null;
  widthCm: number | null;
  heightCm: number | null;
  lengthCm: number | null;
  boxLengthCm: number | null;
  boxWidthCm: number | null;
  boxHeightCm: number | null;
  cbm: number | null;
  conditions: string | null;
  notes: string | null;
  foundAt: string | null;
  city: string | null;
  location: string | null;
  status: SourcingStatus;
  primaryPhotoDocumentId: string | null;
  createdByUserId: string;
  /** Sourcing sob demanda: solicitação do cliente que originou a busca. */
  requestId: string | null;
  priceTiers: PriceTier[] | null;
}

export interface ProductPhoto extends BaseRow {
  productId: string | null;
  sourcingItemId: string | null;
  orderId: string | null;
  documentId: string;
  kind: PhotoKind;
  caption: string | null;
  takenAt: string | null;
  takenByUserId: string | null;
  /** Imagem comercial derivada de qual original. */
  derivedFromPhotoId: string | null;
  isPrimary: boolean;
  /** Foto de uma variação do produto (a da coluna PHOTO da planilha); nulo nas demais. */
  variantId?: string | null;
}

/** Evidência de peso ou medida: valor informado, valor medido, foto, quem e quando. */
export interface Measurement extends BaseRow {
  entity: "product" | "sourcing_item" | "order";
  entityId: string;
  kind: MeasurementKind;
  declaredValue: number | null;
  measuredValue: number;
  unit: string;
  photoDocumentId: string | null;
  measuredByUserId: string;
  measuredAt: string;
  note: string | null;
}

/** Fotografia lógica do que foi efetivamente comprado; não muda se o cadastro mestre mudar. */
export interface PurchaseSnapshot extends BaseRow {
  orderId: string;
  orderItemId: string | null;
  requestId: string | null;
  productId: string | null;
  sourcingItemId: string | null;
  supplierId: string;
  name: string;
  supplierSku: string | null;
  material: string | null;
  color: string | null;
  pantone: string | null;
  unitPrice: number | null;
  currency: string | null;
  quantity: number;
  unit: string;
  moq: number | null;
  masterBoxQty: number | null;
  innerBoxQty: number | null;
  netWeightKg: number | null;
  grossWeightKg: number | null;
  widthCm: number | null;
  heightCm: number | null;
  lengthCm: number | null;
  boxLengthCm: number | null;
  boxWidthCm: number | null;
  boxHeightCm: number | null;
  cbm: number | null;
  specification: string | null;
  conditions: string | null;
  /** IDs dos documentos de foto no momento da compra. */
  photoDocumentIds: string[];
  /** Ex.: "gerado retroativamente" para pedidos anteriores ao snapshot. */
  note: string | null;
  createdByUserId: string;
  ncm: string | null;
  /** Variação comprada (os valores acima vêm dela quando há uma). */
  variantId?: string | null;
}

export interface PurchaseSchedule extends BaseRow {
  productId: string | null;
  sourcingItemId: string | null;
  customerId: string | null;
  supplierId: string | null;
  requestId: string | null;
  orderId: string | null;
  sequence: number;
  quantity: number;
  unit: string;
  scheduledFor: string | null;
  periodLabel: string | null;
  price: number | null;
  currency: string | null;
  status: ScheduleStatus;
  notes: string | null;
  createdByUserId: string;
}

/* ---- Container ---- */

export interface Container extends BaseRow {
  code: string;
  /** Tipo configurável em settings.containerTypes (ex.: 20GP, 40HC). */
  type: string;
  capacityCbm: number;
  maxWeightKg: number | null;
  customerId: string | null;
  status: ContainerStatus;
  etd: string | null;
  eta: string | null;
  notes: string | null;
  createdByUserId: string;
  /** Embarque do Sankhya: NUNOTA do documento 35, a cadeia (35 → 1 → 37) e o fornecedor. */
  sankhyaCode?: string | null;
  sankhyaChain?: SankhyaChainDoc[] | null;
  supplierId?: string | null;
}

/** Item dentro do container. Com orderId é mercadoria vendida; sem, é estoque disponível. */
export interface ContainerItem extends BaseRow {
  containerId: string;
  orderId: string | null;
  orderItemId: string | null;
  productId: string | null;
  name: string;
  quantity: number;
  unit: string;
  unitsPerBox: number | null;
  boxCount: number;
  cbmPerBox: number;
  weightPerBoxKg: number | null;
}

/* ---- Confirmação de visualização, revisão e inspeção ---- */

export interface Acknowledgement extends BaseRow {
  entity: "document" | "payment";
  entityId: string;
  userId: string;
  partyId: string | null;
  event: AckEvent;
  at: string;
  note: string | null;
}

/** Fila "itens para revisão": o que violou uma regra, esperado × encontrado, quem resolve. */
export interface ReviewItem extends BaseRow {
  orderId: string | null;
  entity: string;
  entityId: string;
  rule: string;
  problem: string;
  expected: string | null;
  found: string | null;
  responsibleRole: Role | null;
  action: string | null;
  link: string | null;
  status: ReviewStatus;
  resolvedByUserId: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface InspectionComparison {
  attribute: string;
  expected: number | string | null;
  found: number | string | null;
  tolerancePercent: number | null;
  ok: boolean;
}

export interface InspectionResultRow extends BaseRow {
  orderId: string;
  /** LEGADO: a etapa antiga; nula desde a fase 5g (sai na 5f). */
  stageId?: string | null;
  snapshotId: string | null;
  result: InspectionResult;
  comparisons: InspectionComparison[];
  measuredByUserId: string | null;
  comparedAt: string;
  note: string | null;
}

/* ---- Importação de planilhas (XLSX/CSV) com mapeamento e conferência ---- */

export interface ImportBatch extends BaseRow {
  entity: string;
  fileDocumentId: string | null;
  fileName: string;
  sheetName: string | null;
  headers: string[];
  /** Linhas lidas (limitadas); cada linha é um objeto cabeçalho → valor. */
  rows: Record<string, string>[];
  /** Coluna de origem → campo de destino. */
  mapping: Record<string, string>;
  /** Decisão por linha: create | update:<id> | skip. */
  decisions: Record<string, string>;
  status: ImportBatchStatus;
  summary: Record<string, number> | null;
  rowCount: number;
  createdByUserId: string;
}

/* ---- Segunda Onda ---- */

/** Candidatas e classificação fiscal validada de um produto. */
export interface TaxClassification extends BaseRow {
  productId: string;
  ncm: string;
  description: string | null;
  /** Alíquotas informadas (%), sem cálculo automático: { II, IPI, PIS, COFINS, ICMS }. */
  taxes: Record<string, number> | null;
  adminTreatment: string | null;
  notes: string | null;
  source: TaxSource;
  /** Texto livre da fonte (site, despachante, tabela). */
  sourceRef: string | null;
  status: TaxStatus;
  suggestedByUserId: string | null;
  validatedByUserId: string | null;
  validatedAt: string | null;
}

/** Certificação/ensaio de produto ou fornecedor, com documento e validade. */
export interface Certification extends BaseRow {
  entity: "product" | "party";
  entityId: string;
  /** Tipo (ex.: Inmetro, CE, ensaio de laboratório) — casa com ProductLine.requiredCertifications. */
  kind: string;
  name: string | null;
  issuer: string | null;
  number: string | null;
  validUntil: string | null;
  documentId: string | null;
  status: CertificationStatus;
  notes: string | null;
  createdByUserId: string;
  validatedByUserId: string | null;
  validatedAt: string | null;
}

/** Pós-venda: aberto na entrega; o cliente responde; a Wellmix encerra. */
export interface AfterSales extends BaseRow {
  orderId: string;
  customerId: string;
  status: AfterSalesStatus;
  rating: number | null;
  experience: string | null;
  problems: string | null;
  perceivedCosts: string | null;
  suggestions: string | null;
  repurchaseInterest: RepurchaseInterest | null;
  answeredAt: string | null;
  answeredByUserId: string | null;
  closedAt: string | null;
  notes: string | null;
}

/** Sugestão de IA (cadastro por foto ou texto de marketing): humano confirma campo a campo. */
export interface AiSuggestion extends BaseRow {
  entity: "product" | "sourcing_item" | "marketing_kit";
  entityId: string;
  kind: AiSuggestionKind;
  source: AiSource;
  model: string | null;
  /** Prompt efetivamente enviado (base + linha + produto + contexto), para auditoria. */
  prompt: string;
  imageDocumentId: string | null;
  /** Campos sugeridos (JSON validado no serviço). */
  fields: Record<string, unknown>;
  rawText: string | null;
  status: AiSuggestionStatus;
  requestedByUserId: string;
  decidedByUserId: string | null;
  decidedAt: string | null;
  /** Quais campos foram aplicados, ou motivo do descarte. */
  note: string | null;
}

/** Kit de marketing por produto: prévia → oferta → compra → pagamento → liberação. Preço vem das configurações. */
export interface MarketingKit extends BaseRow {
  productId: string;
  customerId: string | null;
  name: string;
  price: number;
  currency: string;
  status: MarketingKitStatus;
  concept: string | null;
  slogan: string | null;
  description: string | null;
  campaign: string | null;
  colors: string[] | null;
  pantone: string | null;
  /** Prévias (visíveis ao cliente a partir da oferta). */
  previewDocumentIds: string[];
  /** Arquivos finais (visíveis ao cliente só depois de liberado). */
  releasedDocumentIds: string[];
  paymentId: string | null;
  offeredAt: string | null;
  purchasedAt: string | null;
  paidAt: string | null;
  releasedAt: string | null;
  notes: string | null;
  createdByUserId: string;
}

/** Programação de entregas pedida pelo cliente na solicitação. */
export interface RequestScheduleItem {
  /** 1, 2, 3… */
  index: number;
  quantity: number;
  /**
   * AAAA-MM-DD: 1ª data + intervalo × (n − 1), ou a data fixada à mão
   * (`manual`). É a data que vale (tela, pedido pai e filhos).
   */
  expectedAt: string;
  /**
   * Data escolhida à mão nesta programação (Nova solicitação, dono,
   * 15/11/2026): trocar o intervalo não a muda. Fica no JSON da programação
   * (sem coluna nova).
   */
  manual?: boolean;
}
/** Peças de uma cor (linha por cor do produto, no pedido e na rodada). */
export interface ColorQuantity {
  color: string;
  quantity: number;
}

/**
 * Plano de cores da escolha e da solicitação ao fornecedor: todas as cores do
 * item do Book (`colors`, que não mudam), as incluídas na compra e as peças de
 * cada cor, no total e por data (`rounds` na ordem de `schedule.items`; sem
 * programação, uma data só). As linhas somam a quantidade.
 */
export interface ColorPlan {
  colors: string[];
  included: string[];
  rows: Array<{ color: string; quantity: number; rounds: number[] }>;
  /** As caixas de cada cor foram digitadas na tela (não é a divisão igual). */
  custom?: boolean;
}

export interface RequestSchedule {
  intervalDays: number;
  /** AAAA-MM-DD da 1ª entrega prevista. */
  firstDate: string;
  items: RequestScheduleItem[];
}

/** Cor Pantone na ficha: código como no leque ("185 C") e hex aproximado. */
export interface PantoneColorRef {
  code: string;
  hex: string;
}

/** Lote da programação de compra: intervalo de saída (dias) e quantidade em caixas master. */
export interface PurchaseLot {
  departureIntervalDays: number | null;
  masterCartons: number | null;
}

/**
 * Ficha de compra do pedido (planilha COMPRAS): um registro por pedido, preenchido
 * à mão na Preparação pelo fornecedor ou pela Wellmix; NCM/II/IPI pelo despachante.
 * Cliente nunca vê (fornecedor, contato e preço). Peças, CBM, containers e datas
 * de saída são calculados (services/purchase-sheet.ts), não digitados.
 */
export interface PurchaseSheet extends BaseRow {
  orderId: string;
  productId: string | null;
  sheetDate: string | null;
  location: string | null;
  supplierName: string | null;
  supplierStore: string | null;
  supplierPhone: string | null;
  factoryItemCode: string | null;
  incoterm: SheetIncoterm | null;
  currency: SheetCurrency | null;
  price: number | null;
  moq: number | null;
  masterCartonQty: number | null;
  innerQty: number | null;
  netWeightPcKg: number | null;
  grossWeightPcKg: number | null;
  cbmPerCarton: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
  capacityMl: number | null;
  packageType: string | null;
  colorAssortment: string | null;
  /** Cores Pantone escolhidas na tabela (código e sRGB aproximado). */
  colorPantones?: PantoneColorRef[] | null;
  material: string | null;
  powerSource: SheetPowerSource | null;
  powerDetail: string | null;
  productionStartAt: string | null;
  lots: PurchaseLot[] | null;
  containerType: string | null;
  ncm: string | null;
  importTaxPercent: number | null;
  ipiPercent: number | null;
  /*
   * Despachante (Fase B, docs/historico/PURCHASE_FLOW.md): antidumping, média e se o
   * produto precisa de certificação. Opcionais: fichas antigas ficam sem.
   * Com dumping, a escolha do fornecedor espera a liberação (gerente de
   * produto ou comprador).
   */
  dumping?: YesNo | null;
  dumpingNote?: string | null;
  dumpingReleasedByUserId?: string | null;
  dumpingReleasedAt?: string | null;
  averagePrice?: number | null;
  /**
   * Peso médio por peça (kg): um terceiro peso, além do líquido e do bruto,
   * informado pela fábrica ou medido. Opcional: fichas antigas ficam sem.
   */
  averageWeightPcKg?: number | null;
  certificationRequired?: YesNo | null;
  certificationNote?: string | null;
  ecommerceDescription: string | null;
  notes: string | null;
  updatedByUserId: string | null;
  completedAt: string | null;
}

/**
 * Pedido de frete à companhia marítima: nasce quando o fornecedor envia a
 * cotação (com a ficha) e guarda a carga que a companhia viu (CBM, caixas,
 * peso) e o valor que ela informou. Uma por cotação de fornecedor e companhia.
 */
/**
 * Fornecedor de um produto do catálogo (um produto pode ter vários). O
 * principal continua em `products.supplierId`; aqui fica cada um com o seu
 * código do item na fábrica e o histórico de cotações. Só a Wellmix vê:
 * nada daqui vai para outro fornecedor nem para o cliente.
 */
export interface ProductSupplier extends BaseRow {
  productId: string;
  supplierId: string;
  /** Código do item na fábrica deste fornecedor. */
  supplierSku: string | null;
  /** Última cotação respondida (preço, moeda, MOQ, prazo). */
  price: number | null;
  currency: string | null;
  moq: number | null;
  leadTimeDays: number | null;
  source: ProductSupplierSource;
  createdByUserId: string | null;
  /**
   * Vínculo no Sankhya (VW_AD_PRODUTO_FORNECEDOR_WELL; 20/11/2026): os portos
   * do par produto × fornecedor (uma linha da view por porto), na última
   * carga. Nulo = o vínculo não veio do Sankhya.
   */
  sankhyaPorts?: SankhyaProductSupplierPort[] | null;
  /** Fornecedor preferencial do produto no Sankhya (algum porto com S). */
  sankhyaPreferential?: boolean | null;
  /** Validado no Sankhya (algum porto com S). */
  sankhyaValidated?: boolean | null;
  /** Última compra do par no Sankhya (a mais recente entre os portos). */
  sankhyaLastPurchaseAt?: string | null;
  /**
   * O par ainda está na view (falso: estava e saiu; o vínculo fica, só
   * marcado). Nulo = nunca veio do Sankhya.
   */
  sankhyaListed?: boolean | null;
  sankhyaSyncedAt?: string | null;
}

/** Um porto do par produto × fornecedor na VW_AD_PRODUTO_FORNECEDOR_WELL. */
export interface SankhyaProductSupplierPort {
  portCode: string | null;
  port: string | null;
  countryCode: string | null;
  country: string | null;
  preferential: boolean;
  origin: string | null;
  processes360d: number | null;
  lastPurchaseAt: string | null;
  lastPrice: number | null;
  currencyCode: string | null;
  currency: string | null;
  validated: boolean;
  updatedAt: string | null;
}

export interface FreightQuote extends BaseRow {
  /** Solicitação do pedido; vazia no pedido do Sankhya sem solicitação (D1). */
  requestId: string | null;
  /** Pedido a que este frete se refere (até 11/11/2026 era a cotação do fornecedor). */
  orderId: string;
  /** Agente de carga que cota o frete (até 28/12/2026, a companhia marítima). */
  carrierId: string;
  status: FreightQuoteStatus;
  /** Carga no momento do pedido de frete (muda se o fornecedor reenviar a ficha). */
  totalCbm: number | null;
  cartons: number | null;
  grossWeightKg: number | null;
  /** Valor total do frete informado pela companhia. */
  amount: number | null;
  currency: string | null;
  transitDays: number | null;
  validUntil: string | null;
  notes: string | null;
  answeredByUserId: string | null;
  answeredAt: string | null;
}

/**
 * Cartão do fabricante (foto ou PDF) de um produto: diz quem fabrica. Um
 * produto pode ter vários (por fornecedor e ao longo do tempo); a cada
 * negociação o fornecedor confirma qual vale (o cartão escolhido na solicitação ao fornecedor).
 * Só a Wellmix e o próprio fornecedor veem; o cliente nunca (não pode ir
 * direto à fábrica) e outro fornecedor também não.
 */
export interface ManufacturerCard extends BaseRow {
  /** Produto do catálogo (nulo quando a solicitação ainda não tem produto). */
  productId: string | null;
  /** Fornecedor que apresentou o cartão. */
  supplierId: string;
  documentId: string;
  /** Lido do cartão (pela IA, conferido por quem envia) ou digitado. */
  companyName: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  storeAddress: string | null;
  factoryAddress: string | null;
  /** O cartão diz que é fábrica (endereço de fábrica, "厂家直销"). */
  isFactory: boolean | null;
  notes: string | null;
  source: string | null;
  createdByUserId: string;
}

/**
 * Carrinho do cliente na vitrine (Explorar): um item por produto, por login
 * (como as solicitações, que cada login vê só as suas). Ao enviar, cada item
 * vira uma solicitação de orçamento (lote) e sai do carrinho. Guardado no
 * banco para valer em qualquer aparelho e para a Wellmix ver o interesse.
 */
/**
 * Rascunho da Nova solicitação (dono, 15/11/2026; docs/ORDER_TERMS.md
 * seção 9): o vendedor salva o formulário e completa depois. `payload` são
 * os campos de texto do formulário como foram enviados (sem arquivos). Só
 * quem criou vê e reabre. Some quando a solicitação é enviada.
 */
export interface RequestDraft extends BaseRow {
  userId: string;
  customerId: string | null;
  customerName: string | null;
  /** Resumo para a lista ("Boneca articulada 30 cm + 1"). */
  title: string;
  itemCount: number;
  payload: Array<[string, string]>;
  /**
   * Número da solicitação (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md,
   * seção 6): reservado no primeiro salvamento, da mesma sequência das
   * enviadas (`request_number`), e repetido pela solicitação ao enviar.
   * Rascunho descartado deixa o número sem uso. Nulo nos de antes da coluna.
   */
  number?: number | null;
}

/**
 * Rascunho de um formulário, por login (dono, 17/11/2026;
 * docs/EQUIPE_ACESSOS.md, D11): o Novo parceiro guarda o que foi digitado
 * enquanto a pessoa preenche (sem o limite de 5 minutos do cookie de antes).
 * Um por login e formulário (`form`, ex.: "party-new:partner"); some ao
 * salvar o cadastro ou em "Descartar rascunho".
 */
/**
 * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md): cada
 * texto digitado no portal traduzido uma vez para cada idioma, guardado pelo
 * molde (números trocados por marcas). `id` = resumo do idioma + molde.
 */
export interface TextTranslation extends BaseRow {
  /** Idioma de destino (pt, en, zh). */
  target: string;
  /** O molde do texto original (`textTemplate`). */
  template: string;
  /** A tradução do molde; nulo quando o texto já está no idioma de destino. */
  text: string | null;
  /** O texto já estava no idioma de destino. */
  same: boolean | null;
  /** Modelo que traduziu. */
  model: string | null;
}

/**
 * Andamento do treinamento por login e curso (dono, 15/12/2026;
 * docs/TRAINING.md, seção 7): o player manda os eventos e o painel do
 * treinamento lê. Regra em src/lib/training-progress.ts.
 */
export interface TrainingProgress extends BaseRow {
  userId: string;
  /** Curso (`TRAINING_COURSE_IDS`). */
  course: string;
  /** Língua em que fez por último (pt, zh). */
  lang: string;
  startedAt: string;
  lastAt: string;
  /** Tempo com o curso aberto e a tela à vista (segundos). */
  activeSeconds: number;
  /** Os módulos do curso como o player mandou (`TrainingOutlineItem[]`). */
  outline: unknown[];
  /** Andamento de cada módulo pelo id (`TrainingModuleProgress`). */
  modules: Record<string, unknown>;
  /** Tentativas do quiz final (`TrainingFinalAttempt[]`). */
  finalAttempts: unknown[];
  /** Melhor nota do quiz final (0 a 100). */
  finalBest: number | null;
  /** Aprovado no quiz final em. */
  passedAt: string | null;
}

/**
 * 1ª vez que um login abriu uma tela do passo ou baixou um artefato do
 * passo (dono, 17/12/2026; docs/STEP_TOUCHES.md). Uma linha por login, por
 * tela ou artefato, no assunto do passo (o pedido, o book, a consulta…): o
 * id vem da chave (`stepTouchId`), então a mesma 1ª vez nunca se repete.
 * Entra no histórico do passo e nas colunas "1º acesso" e "1º download" da
 * tabela do passo.
 */
export interface StepTouch extends BaseRow {
  kind: StepTouchKind;
  /** O passo (`<bloco>/<passo>`, ex.: "order/art-material"). */
  stepId: string;
  /** O que a linha da tabela do passo é (`STEP_TOUCH_SUBJECTS`). */
  subject: string;
  subjectId: string;
  /** O produto do pedido, o item do book ou da consulta (tela só dele). */
  itemId: string | null;
  userId: string;
  partyId: string | null;
  /** Login da Wellmix (o lado, para as colunas: a Wellmix vê o de fora). */
  wellmix: boolean;
  /** A tela (`screen:<chave>`) ou o artefato (`file:<documento>`, `contract.pdf:<pedido>`…). */
  target: string;
  /** Nome do arquivo baixado (o da tela vem da chave). */
  label: string | null;
  at: string;
}

/**
 * Conversa de um produto no passo (dono, 17/12/2026, passo Embalagem;
 * docs/FLOW_MENU.md, "Conversa do produto entre Agência e Supplier"): a
 * Agência e o Supplier do pedido conversam sobre o produto da linha; a
 * Wellmix lê tudo e escreve quando precisa. Uma linha por mensagem.
 */
export interface ProductChatMessage extends BaseRow {
  orderId: string;
  orderItemId: string;
  /** O passo (`<bloco>/<passo>`, ex.: "order/art-material"). */
  stepId: string;
  authorUserId: string;
  /** Lado de quem escreveu: "wellmix", "supplier" ou "agency". */
  side: string;
  body: string;
  /**
   * Anexo (dono, 17/12/2026): o documento do pedido (`documents.orderId`),
   * aberto só pela Wellmix, pelo Supplier e pela Agência do pedido.
   */
  attachmentDocumentId?: string | null;
}

export interface FormDraft extends BaseRow {
  userId: string;
  form: string;
  /** Os campos de texto do formulário (nome → valor). */
  payload: Record<string, string>;
}

/** O que o administrador marcou na sugestão (sem marca: nova). */
export const SUGGESTION_TRIAGES = ["analyzing", "discarded"] as const;
export type SuggestionTriage = (typeof SUGGESTION_TRIAGES)[number];
/** O resultado que volta da avaliação: integral, parcial ou desconsiderado. */
export const SUGGESTION_RESOLUTIONS = ["full", "partial", "dismissed"] as const;
export type SuggestionResolution = (typeof SUGGESTION_RESOLUTIONS)[number];

/** Sugestão da equipe sobre uma parte da tela (dono, 25/12/2026; docs/SUGESTOES.md). */
export interface Suggestion extends BaseRow {
  /** O login de verdade, também quando o administrador está numa Visão. */
  userId: string;
  userName: string;
  /** O perfil da Visão em que o administrador estava. */
  viewProfile?: string | null;
  body?: string | null;
  audioKey?: string | null;
  audioMime?: string | null;
  /** Endereço da tela, com a busca. */
  path: string;
  pageTitle?: string | null;
  /** O identificador da div: seletor CSS que a acha na tela. */
  selector: string;
  /** A abertura da tag, com as classes e os `data-*`. */
  elementTag?: string | null;
  elementText?: string | null;
  elementPhotoKey?: string | null;
  pagePhotoKey?: string | null;
  /** Tamanho da janela ("1440x900"). */
  viewport?: string | null;
  triage?: SuggestionTriage | null;
  triagedAt?: string | null;
  triagedByUserId?: string | null;
  resolved?: boolean | null;
  resolution?: SuggestionResolution | null;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
}

/**
 * Gestão do projeto (dono, 25/11/2026; docs/PROJECT_MANAGEMENT.md): os
 * documentos do quadro da Plataforma Wellmix v2 (atividades, pessoas e
 * registros), um por linha, no mesmo formato do banco do artifact de onde
 * vieram. O id da linha é `<coleção>.<docId>`.
 */
export interface ProjectDoc extends BaseRow {
  collection: string;
  docId: string;
  data: Record<string, unknown>;
}

/**
 * Grupo econômico da carteira (docs/TRADE_COMERCIAL.md): lista montada à mão
 * pelo administrador ou por quem tem "Gerir carteira e trade" (dono,
 * 18/11/2026). O cliente entra pelo `parties.customerGroupId`.
 */
export interface CustomerGroup extends BaseRow {
  name: string;
  notes: string | null;
  /** Responsável pelos clientes do grupo que não têm responsável próprio. */
  ownerUserId: string | null;
  archivedAt: string | null;
  createdByUserId: string | null;
}

/** Canal do atendimento ao cliente (docs/TRADE_COMERCIAL.md). */
export const ATTENDANCE_CHANNELS = [
  "visit",
  "call",
  "whatsapp",
  "email",
  "video",
  "other",
] as const;
export type AttendanceChannel = (typeof ATTENDANCE_CHANNELS)[number];

/**
 * Situação do atendimento. Só o confirmado pelos dois lados (quem atendeu
 * registra; o cliente confirma pelo link) zera os dias sem atendimento
 * (dono, 18/11/2026).
 */
export const ATTENDANCE_STATUSES = [
  "pending_customer",
  "confirmed",
  "disputed",
  "cancelled",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/** Atendimento ao cliente (docs/TRADE_COMERCIAL.md). */
export interface CustomerAttendance extends BaseRow {
  customerId: string;
  /** Quem atendeu (login da Wellmix): registrar é a confirmação dele. */
  attendedByUserId: string;
  channel: AttendanceChannel;
  /** Quando o atendimento aconteceu (ISO). */
  occurredAt: string;
  summary: string;
  nextStep: string | null;
  /** Fotos ou arquivos do atendimento (documents). */
  documentIds: string[] | null;
  status: AttendanceStatus;
  /**
   * Parte secreta do link de confirmação: o link é assinado pelo servidor
   * com ela, que não é o link. Trocar invalida o link anterior. Uso único
   * pela situação: respondido ou cancelado, o link só mostra o resultado.
   */
  linkNonce: string | null;
  linkExpiresAt: string | null;
  /** Resposta do cliente pelo link: quando, quem (nome digitado) e o motivo de "Não aconteceu". */
  customerAnsweredAt: string | null;
  customerName: string | null;
  customerNote: string | null;
  cancelledAt: string | null;
  cancelledByUserId: string | null;
}

/**
 * Base de vendas do Sankhya (docs/TRADE_COMERCIAL.md, PR 3): os pedidos de
 * cada cliente acompanhado, somados por mês, produto e unidade, pela view do
 * histórico da Nova solicitação. Derivada: a carga regrava pelo id fixo.
 */
export interface CustomerSaleMonth extends BaseRow {
  customerId: string;
  /** AAAA-MM (mês do pedido). */
  month: string;
  /** CODPROD do Sankhya. */
  productCode: string;
  productName: string | null;
  /** Unidade negociada (UN, CX…). */
  unit: string | null;
  /** Quantidade pedida na unidade negociada. */
  quantity: number;
  /** Peças (a caixa convertida pelo volume do Sankhya); nulo sem conversão. */
  pieces: number | null;
  /** Valor líquido dos itens (após descontos), em R$. */
  valueBrl: number | null;
  /** Pedidos distintos no mês. */
  orders: number;
  /** AAAA-MM-DD do pedido mais recente do mês. */
  lastOrderDate: string | null;
  loadedAt: string;
}

/** Situação da carga de vendas de um cliente (id = o id do cliente). */
/**
 * Cópia bruta das views de pedido do Sankhya, só para análise (stage;
 * dono, 20/11/2026; docs/SANKHYA_PEDIDOS.md). Uma linha por linha da view,
 * com as colunas como vêm do Sankhya. Não alimenta tela nem regra.
 */
export interface SankhyaStageRow extends BaseRow {
  /** purchaseHeaders | purchaseItems | purchaseLinks | saleHeaders. */
  dataset: string;
  /** Chave da linha na origem (NUNOTA, NUNOTA:SEQUENCIA...). */
  rowKey: string;
  nunota: number | null;
  /** Rodada da cópia (início da rodada). */
  runId: string | null;
  row: Record<string, string | number | null>;
  loadedAt: string;
}

/**
 * Ensaio da reconstrução dos pedidos de compra do Sankhya (21/11/2026;
 * docs/SANKHYA_INTEGRACAO.md, seções 3.1 e 9): montado no banco por
 * scripts/sankhya-projection.sql a partir da cópia bruta (sankhya_stage_rows).
 * Uma linha por pedido (ponta da cadeia 1100 → 1104) ou por embarque (35).
 * Só para conferência na tela; não alimenta pedidos nem regras.
 */
export interface SankhyaProjectionRow extends BaseRow {
  /** "order" (pedido) ou "shipment" (embarque). */
  kind: string;
  /** NUNOTA da ponta da cadeia (pedido) ou do documento 35 (embarque). */
  key: string;
  /** in_progress | closed | interrupted | legacy_path | awaiting_definition. */
  situation: string | null;
  /** Marco do portal (MILESTONE_KEYS) em que o pedido entraria. */
  milestone: string | null;
  top: number | null;
  supplierCode: string | null;
  supplierName: string | null;
  /** none | partial | shipped (só pedidos). */
  shipmentState: string | null;
  data: Record<string, unknown> | null;
  computedAt: string | null;
}

export interface CustomerSalesLoad extends BaseRow {
  customerId: string;
  /** Última leitura que deu certo. */
  loadedAt: string | null;
  /** Última tentativa (certa ou com erro). */
  triedAt: string | null;
  /** Pedido mais recente do cliente (AAAA-MM-DD): os dias sem compra. */
  lastOrderDate: string | null;
  rows: number;
  /** Falso quando passou do limite de leitura (totais podem estar menores). */
  complete: boolean | null;
  /** Erro da última tentativa ("no_code" sem código do Sankhya). */
  error: string | null;
}

/**
 * Plano de ação Trade (docs/TRADE_COMERCIAL.md, PR 2; a tela 12 do painel do
 * Projeto Campineira): a ação com responsável e prazo, ligada ao cliente ou
 * ao grupo econômico (e, do diagnóstico, ao produto). Aberta = pendência do
 * responsável e prazo no Painel de SLA; concluída com a resposta ou a
 * evidência.
 */
export const TRADE_ACTIVITY_STATUSES = [
  "pending",
  "investigating",
  "pilot",
  "done",
  "cancelled",
] as const;
export type TradeActivityStatus = (typeof TRADE_ACTIVITY_STATUSES)[number];

export interface TradeActivity extends BaseRow {
  title: string;
  description: string | null;
  /** Cliente da ação (ou nulo, quando é do grupo). */
  customerId: string | null;
  /** Grupo econômico da ação (ou nulo, quando é de um cliente). */
  groupId: string | null;
  /** Produto (CODPROD do Sankhya) quando a ação veio do diagnóstico. */
  productCode: string | null;
  productName: string | null;
  /** Foco do diagnóstico (proteger líderes, ampliar alcance…); nulo à mão. */
  focus: string | null;
  responsibleUserId: string;
  /** Prazo (AAAA-MM-DD, dia de Brasília). */
  dueDate: string;
  status: TradeActivityStatus;
  /** Resposta da gestão e evidências (texto). */
  notes: string | null;
  /** Fotos e arquivos de evidência (documents). */
  documentIds: string[] | null;
  doneAt: string | null;
  doneByUserId: string | null;
  cancelledAt: string | null;
  createdByUserId: string | null;
}

export interface CartItem extends BaseRow {
  userId: string;
  customerId: string;
  productId: string;
  /** Quantidade em unidades (peças). */
  quantity: number;
  /** Personalização pedida pelo cliente (cor, logo, embalagem...). */
  notes: string | null;
  /** Variação escolhida (produto com variações); nulo nos itens antigos. */
  variantId?: string | null;
}

/**
 * Variação de um produto do catálogo (modelo, tamanho, acabamento): preço,
 * MOQ, caixa, pesos, medidas, CBM, cores, material, embalagem, código de
 * fábrica e foto próprios. Escolhida na solicitação, no carrinho e no pedido;
 * os valores viajam como cópia (`VariantSnapshot`). As colunas do produto e a
 * ficha mestre espelham a variação de referência (menor preço). Desativar em
 * vez de apagar. Ver docs/PRODUCT_VARIANTS.md.
 */
export interface ProductVariant extends BaseRow {
  productId: string;
  /** "GRECIE 4X6 / 10 X 15": descrição + tamanho, ou a coluna NAME da planilha. */
  name: string;
  /**
   * Chave normalizada (código de fábrica + nome, minúsculas, sem acentos nem
   * espaços repetidos) para a reimportação achar a mesma variação; única por
   * produto.
   */
  key: string;
  /** Ordem da planilha (e da lista). */
  sortOrder: number | null;
  active: boolean;
  /** SKU/código do item na fábrica. */
  factoryItemCode: string | null;
  /** Texto do tamanho ("8X10 / 20X25", "A4"). */
  sizeText: string | null;
  /** Preço do fornecedor de referência. */
  price: number | null;
  /** USD/CNY/BRL/EUR (convenção do produto; a ficha usa RMB). */
  currency: string | null;
  moq: number | null;
  masterBoxQty: number | null;
  innerBoxQty: number | null;
  /** Pesos por peça. */
  netWeightKg: number | null;
  grossWeightKg: number | null;
  /** Medidas da peça (cm). */
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  /** CBM por caixa master. */
  cbm: number | null;
  /** Cores juntas ("White / Gray / bege"). */
  colorAssortment: string | null;
  material: string | null;
  packageType: string | null;
  capacityMl: number | null;
  notes: string | null;
  /** Foto da variação (documento); nulo sem foto. */
  photoDocumentId: string | null;
  /** Lote da importação que criou/atualizou; nulo quando feita à mão. */
  importBatchId: string | null;
}

/**
 * Cópia dos valores da variação no momento da solicitação/pedido (como o
 * resto da ficha): a variação pode mudar depois sem alterar o que foi pedido.
 * Montada por `variantSnapshot` em src/lib/variants.ts.
 */
export interface VariantSnapshot {
  id: string;
  name: string;
  factoryItemCode: string | null;
  price: number | null;
  currency: string | null;
  moq: number | null;
  masterBoxQty: number | null;
  innerBoxQty: number | null;
  netWeightKg: number | null;
  grossWeightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  cbm: number | null;
  colorAssortment: string | null;
  material: string | null;
  packageType: string | null;
}

/**
 * Tarifário de frete marítimo importado da planilha das companhias marítimas
 * ("ESTIMATIVA DE FRETE"): por agente de cargas, porto de origem e porto de
 * destino, o frete por container 40HQ, as taxas, o prazo de pagamento e o
 * custo total em R$. Um vigente por vez; os anteriores ficam no histórico.
 * Só a Wellmix vê (tem as tarifas de todas as companhias).
 */
export interface FreightTariff extends BaseRow {
  /** Dia de referência (AAAA-MM-DD): vai para a DTREFERENCIA do Sankhya. */
  referenceDate: string;
  fileName: string;
  /** Planilha original (documento interno), para conferência. */
  fileDocumentId: string | null;
  status: FreightTariffStatus;
  /** Câmbio da planilha (dólar + spread), R$ por US$. */
  fx: number;
  /** Frete rodoviário do porto até o CD, R$ por container. */
  roadFreightBrl: number | null;
  rateCount: number;
  forwarderCount: number | null;
  warningCount: number | null;
  /** Tudo o que foi lido (agentes, portos, taxas, tarifas e avisos). */
  data: FreightTariffData;
  uploadedByUserId: string;
  /**
   * Agente de carga dono das tarifas (enviou a própria planilha, ou a
   * Wellmix importou em nome dela). null = planilha consolidada da Wellmix
   * (várias companhias); os registros de antes deste campo também.
   */
  shippingLineId?: string | null;
}

/** Onde a ficha lida pela foto do quadro mora. */
export const SHEET_READING_SCOPES = ["order", "product"] as const;
export type SheetReadingScope = (typeof SHEET_READING_SCOPES)[number];

/**
 * Foto do quadro (a placa que o fornecedor preenche à mão na loja, com o
 * produto, a balança, a régua e o cartão) lida pela IA. Os valores lidos
 * preenchem a ficha onde ela está vazia; onde a ficha já tem outro valor,
 * fica a divergência até a Wellmix dizer qual vale (`resolutions`). A foto
 * fica guardada como prova do que o fornecedor escreveu.
 */
export interface SheetReading extends BaseRow {
  scope: SheetReadingScope;
  /** Ficha: purchase_sheets.orderId (id da cotação, do pedido ou do produto). */
  sheetKey: string;
  /** Foto do quadro (documento interno). */
  documentId: string;
  source: AiSource;
  model: string | null;
  /** Valores lidos, com o nome dos campos da ficha (SheetReadingFields). */
  fields: Record<string, unknown>;
  /** O que a IA não conseguiu ler e observações. */
  notes: string | null;
  rawText: string | null;
  /**
   * Decisão da Wellmix em cada divergência: campo → valor que vale e se veio
   * da foto ou da ficha. Vale enquanto a ficha tiver esse valor.
   */
  resolutions: Record<string, SheetReadingResolution> | null;
  createdByUserId: string;
}

export interface SheetReadingResolution {
  /** "photo": a foto estava certa (a ficha passou a ter o valor dela). */
  choice: "photo" | "sheet";
  value: string | number | null;
  byUserId: string;
  at: string;
}

/**
 * Conversa da Wellmix com uma empresa parceira: uma por empresa (`partyId`),
 * vista e respondida por todos os logins dela; login sem empresa tem a sua
 * (`userId`). A Wellmix (admin e operadores) vê todas.
 */
export interface Conversation extends BaseRow {
  partyId: string | null;
  userId: string | null;
  lastMessageAt: string | null;
  /** Começo da última mensagem (lista de conversas). */
  lastMessagePreview: string | null;
  status: ConversationStatus;
  /*
   * Conversa privada entre dois logins (dono, 18/11/2026; docs/CHAT_IDENTITY.md):
   * a pessoa da Wellmix e a pessoa de fora. Só os dois escrevem e são
   * avisados; o administrador lê tudo, sem escrever. Nulos: conversa antiga
   * da empresa inteira (só leitura). `partyId` continua sendo a empresa de
   * quem é de fora.
   */
  wellmixUserId?: string | null;
  externalUserId?: string | null;
}

/**
 * Assunto de uma conversa: "Geral" (um por conversa) ou ligado a uma
 * solicitação ou a um pedido de que a empresa participa.
 */
export interface ConversationTopic extends BaseRow {
  conversationId: string;
  kind: TopicKind;
  requestId: string | null;
  orderId: string | null;
  /** Referência do assunto (ex.: "#12 · Jarra de vidro"); vazio no Geral. */
  title: string | null;
  lastMessageAt: string | null;
  /** Assunto de item: o item do pedido e o produto dele (opcionais). */
  orderItemId?: string | null;
  productId?: string | null;
  /**
   * Assunto do rascunho (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md, seção
   * 8): o rascunho da solicitação de que se fala. Fica gravado quando o
   * assunto passa para a solicitação enviada (histórico).
   */
  draftId?: string | null;
}

export interface Message extends BaseRow {
  conversationId: string;
  topicId: string;
  authorUserId: string;
  authorSide: MessageSide;
  body: string;
  /** Anexo (documents, com conversationTopicId); null sem anexo. */
  attachmentDocumentId: string | null;
  /**
   * Tradução automática (coluna opcional, preenchida depois do envio): o
   * idioma em que foi escrita e o texto nos outros idiomas do portal. Nula
   * enquanto não traduziu ou quando não precisa (só números, IA desligada).
   */
  translation?: MessageTranslation | null;
  /**
   * Resposta a uma mensagem marcada (citação), sempre do mesmo assunto.
   * Coluna opcional: só é gravada nas respostas.
   */
  replyToMessageId?: string | null;
}

/**
 * Tradução automática de uma mensagem (src/lib/services/message-translation.ts).
 * "done": `lang` é o idioma original (código ISO, ex.: "zh") e `texts` traz
 * a mensagem nos idiomas do portal diferentes dele; `by` diz se veio da IA
 * real ("api") ou do exemplo rotulado ("mock"). "failed": a IA não traduziu
 * (motivo em `error`, um AiErrorCode); quem lê vê o original e pode tentar
 * de novo.
 */
export type MessageTranslation =
  | {
      status: "done";
      lang: string;
      texts: Partial<Record<Locale, string>>;
      by: "api" | "mock";
      at: string;
    }
  | { status: "failed"; error: string; at: string };

export interface EtdChange {
  from: string | null;
  to: string;
  at: string;
  byUserId: string;
  reason: string | null;
  /** Quem aprovou a mudança (Diretoria de compras, desde 23/12/2026). */
  approvedByUserId?: string;
}

/** Mudança do ETD pedida à Diretoria de compras (dono, 23/12/2026). */
export interface EtdRequest {
  from: string;
  to: string;
  reason: string;
  byUserId: string;
  at: string;
  decidedByUserId?: string;
  decidedAt?: string;
  note?: string | null;
}

export interface ProductionFollowup {
  /** Qual dos três follows: 5, 15 ou 25 (`FOLLOWUP_DAYS`), o identificador. */
  day: number;
  /** Dias do início da produção em que ele valia (Configurações) ao registrar. */
  days?: number;
  status: FollowupStatus;
  note: string | null;
  at: string;
  byUserId: string;
}

/** Acompanhamento da produção de um pedido (um por pedido). */
/*
 * Documentos do embarque do pedido de compra (mapa R7, R21, R22?, R23,
 * R23?; docs/SHIPPING_DOCS.md): o check list de carga do fornecedor, o
 * packing list, a invoice da trading e o BL da marítima. Uma linha por
 * pedido e documento; a conferência automática compara linha a linha.
 */
export const SHIPPING_DOC_KINDS = [
  "load",
  "packing_list",
  "invoice",
  "bl",
] as const;
export type ShippingDocKind = (typeof SHIPPING_DOC_KINDS)[number];
export const SHIPPING_DOC_STATUSES = [
  "draft",
  "submitted",
  "accepted",
  "rejected",
] as const;
export type ShippingDocStatus = (typeof SHIPPING_DOC_STATUSES)[number];

/** Uma linha (item do pedido) de um documento do embarque. */
export interface ShippingDocLine {
  itemId: string;
  name: string;
  cartons: number;
  pieces: number;
  netKg: number | null;
  grossKg: number | null;
  /** Invoice: preço por peça. */
  unitPrice?: number | null;
}

/** Diferença achada na conferência automática. */
export interface ShippingDocMismatch {
  itemId: string;
  field: "cartons" | "pieces" | "netKg" | "grossKg" | "item";
  expected: number | null;
  found: number | null;
}

/** Check list de carga: caixas de um item que subiram no container. */
export interface LoadEntry {
  itemId: string;
  cartons: number;
  at: string;
  byUserId: string;
}

export interface ShippingDoc extends BaseRow {
  orderId: string;
  kind: ShippingDocKind;
  status: ShippingDocStatus;
  /** Nº da invoice ou do BL. */
  number: string | null;
  containerNumber: string | null;
  lines: ShippingDocLine[];
  /** Check list de carga: o que foi marcado, entrada a entrada. */
  entries: LoadEntry[] | null;
  /** Conferência com o documento anterior (vazio = bateu). */
  mismatches: ShippingDocMismatch[] | null;
  documentId: string | null;
  currency: string | null;
  version: number;
  submittedByUserId: string | null;
  submittedAt: string | null;
}

/*
 * Fotos e vídeos do produto real (mapa R15, R16 e R5; docs/SAMPLE_FLOW.md):
 * a agência de marketing na China fotografa a amostra de cada produto do
 * pedido; o marketing aprova (troca as fotos do catálogo e ativa a venda) ou
 * pede para refazer.
 */
export const REAL_MEDIA_STATUSES = ["sent", "approved", "rejected"] as const;
export type RealMediaStatus = (typeof REAL_MEDIA_STATUSES)[number];

/*
 * Ofertas da equipe de vendas (mapa E23 e V2; dono, 14/11/2026;
 * docs/FLOW_MENU.md): a amostra que chegou ao Brasil oferecida a um cliente
 * (Vendas → Amostras) e o produto com a venda ativada (foto real aprovada,
 * R5) oferecido a um cliente (Vendas → Ofertas). Uma linha por oferta.
 */
export const SALES_OFFER_KINDS = ["sample", "product"] as const;
export type SalesOfferKind = (typeof SALES_OFFER_KINDS)[number];

export interface SalesOffer extends BaseRow {
  kind: SalesOfferKind;
  /** Amostra: o pedido de onde veio. */
  orderId: string | null;
  /** Produto oferecido (na amostra, quando o pedido tem um só). */
  productId: string | null;
  /** A quem foi oferecido (nome do cliente ou contato). */
  offeredTo: string;
  /** O cliente cadastrado, quando é um. */
  customerId: string | null;
  note: string | null;
  offeredByUserId: string;
  offeredAt: string;
  /**
   * Decisão do cliente (mapa V3; dono, 14/11/2026: vendas registra):
   * "closed" (fechou: vira ordem de venda) ou "declined" (não fechou:
   * ajustar a oferta). Nulo enquanto o cliente avalia.
   */
  decision?: "closed" | "declined" | null;
  decisionNote?: string | null;
  decidedAt?: string | null;
  decidedByUserId?: string | null;
  /** Ordem de venda gerada pelo "fechou". */
  salesOrderId?: string | null;
}

/*
 * Ordem de venda (mapa V7 e V8; docs/SALES_ORDERS.md). Decisões do dono
 * (14/11/2026): o portal registra a ordem (cliente, produtos e quantidades,
 * preço, condição de pagamento) e ela vai ao Sankhya como pedido de venda;
 * a data e a janela da entrega ficam na ordem.
 */
export const SALES_ORDER_STATUSES = [
  "draft",
  "confirmed",
  "cancelled",
  /** Expedida ao cliente (baixa no estoque) e entregue (comprovante). */
  "shipped",
  "delivered",
] as const;
export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];
export const SALES_ORDER_ERP = ["pending", "synced", "error"] as const;
export type SalesOrderErp = (typeof SALES_ORDER_ERP)[number];

export interface SalesOrderLine {
  productId: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  /** Reservado no estoque no Brasil (id da reserva) ou na chegada. */
  reservationId?: string | null;
  onArrival?: boolean;
}

export interface SalesOrder extends BaseRow {
  number: number;
  customerId: string;
  offerId: string | null;
  /** Pedido de compra de onde vem a mercadoria (previsão de chegada). */
  purchaseOrderId: string | null;
  lines: SalesOrderLine[];
  currency: string;
  paymentConditionId: string | null;
  status: SalesOrderStatus;
  /** Agendamento da entrega com o cliente (V8). */
  deliveryDate: string | null;
  deliveryWindow: string | null;
  note: string | null;
  erpStatus: SalesOrderErp;
  erpNumber: string | null;
  erpError: string | null;
  createdByUserId: string;
  confirmedAt: string | null;
  confirmedByUserId: string | null;
  /*
   * Expedição e entrega ao cliente (docs/SALES_ORDERS.md; dono, 15/11/2026):
   * o financeiro emite a NF de venda no Sankhya e registra aqui; a expedição
   * (transportadora cadastrada ou o cliente retira, data e frete) dá a baixa
   * no estoque; a entrega fecha com quem recebeu e o comprovante.
   */
  invoiceNumber?: string | null;
  invoiceDocumentId?: string | null;
  invoicedAt?: string | null;
  invoicedByUserId?: string | null;
  carrierId?: string | null;
  customerPickup?: boolean | null;
  freightValue?: number | null;
  shippedAt?: string | null;
  shippedByUserId?: string | null;
  deliveredAt?: string | null;
  receivedBy?: string | null;
  proofDocumentId?: string | null;
  deliveredByUserId?: string | null;
  /*
   * Frete da venda como conta a pagar à transportadora (dono, 15/11/2026):
   * vence na saída + o prazo informado; o financeiro marca como pago.
   */
  freightDueDate?: string | null;
  freightPaidAt?: string | null;
  freightPaidByUserId?: string | null;
  freightProofDocumentId?: string | null;
}

/*
 * Devolução de venda (docs/SALES_ORDERS.md; dono, 15/11/2026): parcial por
 * item; o financeiro registra a NF de devolução; a qualidade confere e o que
 * está bom volta ao estoque livre no Brasil, o resto fica como perda.
 */
export const SALES_RETURN_STATUSES = ["open", "closed", "cancelled"] as const;
export type SalesReturnStatus = (typeof SALES_RETURN_STATUSES)[number];

export interface SalesReturnLine {
  productId: string;
  name: string;
  quantity: number;
  unit: string;
  /** Conferência da qualidade: bom (volta ao estoque) e perda. */
  goodQty?: number | null;
  lossQty?: number | null;
}

export interface SalesReturn extends BaseRow {
  salesOrderId: string;
  lines: SalesReturnLine[];
  reason: string;
  status: SalesReturnStatus;
  createdByUserId: string;
  invoiceNumber: string | null;
  invoiceDocumentId: string | null;
  invoicedAt: string | null;
  invoicedByUserId: string | null;
  checkedAt: string | null;
  checkedByUserId: string | null;
  lossNote: string | null;
}

export interface RealMedia extends BaseRow {
  orderId: string;
  orderItemId: string;
  productId: string | null;
  status: RealMediaStatus;
  /** Fotos e vídeos enviados (documentos do produto, tipo real_media). */
  documentIds: string[];
  reason: string | null;
  sentByUserId: string | null;
  sentAt: string | null;
  decidedByUserId: string | null;
  decidedAt: string | null;
}

/* Recebimento das amostras no show room do Brasil (docs/SAMPLE_FLOW.md). */
export interface ShowroomLine {
  itemId: string;
  name: string;
  /** Peças esperadas: 4 × 3 × Nm. */
  expected: number;
  received: number;
}

export interface ShowroomReceipt extends BaseRow {
  orderId: string;
  lines: ShowroomLine[];
  /** Alguma linha com peças a mais ou a menos. */
  divergent: boolean;
  note: string | null;
  documentId: string | null;
  receivedByUserId: string;
  receivedAt: string;
}

export interface ProductionTrack extends BaseRow {
  orderId: string;
  mode: ProductionMode | null;
  /** Fornecedor trade: fábrica onde o produto é feito (onde inspecionar). */
  factoryName: string | null;
  factoryAddress: string | null;
  productionStartAt: string | null;
  etd: string | null;
  /** ETD informado na primeira vez (para medir a variação). */
  etdOriginal: string | null;
  etdHistory: EtdChange[];
  followups: ProductionFollowup[];
  inspectionScheduledAt: string | null;
  inspectionNote: string | null;
  updatedByUserId: string | null;
  /**
   * Ciência do Supplier de que a produção começou (dono, 18/12/2026;
   * docs/PRODUCTION.md, "Pré-produção automática"): o dia em que ele clicou.
   * Não muda `productionStartAt` (o início combinado, pagamento + 1); a
   * Wellmix vê as duas datas.
   */
  startAckAt?: string | null;
  startAckByUserId?: string | null;
  /**
   * Inspeção parcial (dono, 23/12/2026): o que faltou do pedido voltou para a
   * Pré-produção e espera o Supplier abrir a nova inspeção. Anda junto com
   * `order_shipping.awaitingOpenAt`; a ciência do início continua gravada.
   */
  restAwaitingAt?: string | null;
  /**
   * A última mudança do ETD pedida (docs/PRODUCTION.md, "Mudança do ETD"): o
   * ETD só muda com a aprovação, e vale para o pedido e as inspeções dele.
   */
  etdRequest?: EtdRequest | null;
  etdRequestStatus?: "pending" | "approved" | "rejected" | null;
}

/*
 * Relatório de inspeção por produto do pedido (planilha FOR-CI-0001 da
 * Wellmix; docs/INSPECTION_SHEET.md): o fornecedor envia as fotos de cada
 * grupo e informa o que o portal ainda não tem; a Wellmix valida linha a linha.
 */
export const INSPECTION_SHEET_STATUSES = [
  "draft",
  "submitted",
  "approved",
  "rejected",
] as const;
export type InspectionSheetStatus = (typeof INSPECTION_SHEET_STATUSES)[number];

export interface InspectionSheet extends BaseRow {
  orderId: string;
  orderItemId: string;
  status: InspectionSheetStatus;
  /** Fotos por grupo (`INSPECTION_PHOTO_SLOTS`): ids dos documentos. */
  photos: Record<string, string[]> | null;
  /** Só o que o fornecedor informou (o que o portal já tem não é copiado). */
  values: Record<string, number | string> | null;
  /**
   * O que o fornecedor mediu diferente do que o portal tem (só as colunas
   * com dado no portal; igual ao portal não é gravado).
   */
  measured?: Record<string, number | string> | null;
  /**
   * Versão do relatório (docs/INSPECTION_SHEET.md, seção 10): 2 = o mapa de
   * 20/12/2026; sem ela, a linha antiga (recomeça, salvo a já validada).
   */
  model?: number | null;
  /** Sim ou Não da Wellmix (ou do GP) a cada foto, ao vídeo e a cada dado. */
  review?: Record<string, InspectionEvidenceReview> | null;
  /** Enviado assim mesmo com dados fora dos 5%: o alerta para a Wellmix. */
  alerts?: InspectionSheetAlerts | null;
  /** O que a IA leu nas fotos (peso, EAN e DUNs), por grupo de foto. */
  aiCheck?: Record<string, InspectionAiRead> | null;
  /** Devolvido pela Wellmix: o que corrigir. */
  reviewNote: string | null;
  submittedByUserId: string | null;
  submittedAt: string | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
}

/** Decisão sobre uma evidência do relatório de inspeção. */
export interface InspectionEvidenceReview {
  /** Sim, Não, ou nulo (reenviada, espera a nova decisão). */
  ok: boolean | null;
  /** O motivo do Não. */
  note: string | null;
  byUserId: string | null;
  at: string | null;
  /** O Não anterior, quando o Supplier reenviou. */
  prevNote?: string | null;
  /** O que o Supplier respondeu ao Não (obrigatório na foto comercial). */
  reply?: string | null;
  /** Sim que o portal deu sozinho no envio: o dado bate com o do portal. */
  auto?: boolean | null;
  /** Código (EAN ou DUN) que já é de outro produto: a Wellmix decide. */
  conflict?: string | null;
}

export interface InspectionSheetAlerts {
  fields: string[];
  /** Fotos em que a IA leu outro valor. */
  ai?: string[];
  at: string;
  byUserId: string;
}

export interface InspectionAiRead {
  /** A foto lida (outra foto no grupo pede outra leitura). */
  documentId: string;
  /** O que a IA leu (nulo: não deu para ler). */
  read: string | null;
  /** Bate com o dado (nulo: não deu para comparar). */
  ok: boolean | null;
  at: string;
  /** Peso da caixa no visor da balança (fotos 5 e 6), em kg. */
  weightKg?: number | null;
  /** Campo que a IA preencheu com esta leitura (dono, 20/12/2026). */
  filled?: string | null;
  /** O valor que ela pôs no campo. */
  filledValue?: number | null;
}

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11): o Supplier informa, no nível do pedido, o local de envio do
 * container, o porto de origem e (no pedido de compra) as caixas de cada
 * produto, ou (no pedido de amostras) as caixas montadas com os produtos; o
 * portal põe o porto de destino e calcula os totais; a Wellmix (ou o GP)
 * valida cada dado. Vão para o booking do agente de carga.
 */
export const ORDER_SHIPPING_STATUSES = [
  "draft",
  "submitted",
  "approved",
  "rejected",
] as const;
export type OrderShippingStatus = (typeof ORDER_SHIPPING_STATUSES)[number];

/** Uma caixa do pedido de amostras. */
export interface ShippingBox {
  id: string;
  /** O que vai na caixa: item do pedido, a variação (cor) e a quantidade. */
  items: Array<{ orderItemId: string; variation: string | null; qty: number }>;
  /** Fechada: com a foto, as medidas e a etiqueta. */
  closedAt: string | null;
  photoDocumentId: string | null;
  /** O vídeo da caixa (dono, 23/12/2026); as caixas de antes não têm. */
  videoDocumentId?: string | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  label: string | null;
}

export interface OrderShipping extends BaseRow {
  orderId: string;
  status: OrderShippingStatus;
  /** Local de envio do container (endereço escolhido ou digitado). */
  address: string | null;
  /** De quem é o endereço: da Factory do book ou do Supplier. */
  addressPartyId: string | null;
  originPort: string | null;
  /**
   * Pedido de amostras (dono, 22/12/2026): a data da retirada das amostras,
   * uma por pedido (dia ISO).
   */
  pickupDate?: string | null;
  /** Porto de destino que a Wellmix pôs na validação (o pedido sem ele). */
  destinationPort: string | null;
  /**
   * Inspeção parcial (dono, 23/12/2026): desde quando o que falta espera, no
   * pedido, o Supplier abrir a nova inspeção; nulo com a inspeção aberta.
   */
  awaitingOpenAt?: string | null;
  /**
   * Inspeção parcial (dono, 21/12/2026): as peças de cada cor inspecionadas,
   * por item do pedido, quando o item não vai inteiro.
   */
  colorPieces?: Record<string, Record<string, number>> | null;
  /**
   * Contato do Supplier para o agente de carga (dono, 22/12/2026), escolhido
   * do cadastro ou digitado (o novo fica salvo em `party_contacts`).
   */
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  /**
   * Carga perigosa informada até 24/12/2026. Sem uso: vale a pilha ou
   * bateria do cadastro do produto (docs/FREIGHT_BOOKING.md).
   */
  dangerousGoods?: boolean | null;
  /** Pedido de compra: caixas de cada produto (chave: item que é a linha). */
  cartons: Record<string, number> | null;
  /** Pedido de amostras: as caixas montadas. */
  boxes: ShippingBox[] | null;
  /** Os totais calculados no envio (o que o booking mostra). */
  totals?: {
    cartons: number;
    netKg: number | null;
    grossKg: number | null;
    cbm: number | null;
  } | null;
  /** Sim ou Não da Wellmix (ou do GP) a cada dado. */
  review: Record<string, InspectionEvidenceReview> | null;
  submittedByUserId: string | null;
  submittedAt: string | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
}

/**
 * Endereços de um parceiro (dono, 21/12/2026): a lista que o Supplier
 * escolhe como local de envio do container; o novo entra sem repetir e sem
 * mudar o endereço do cadastro.
 */
export interface PartyAddress extends BaseRow {
  partyId: string;
  address: string;
  /** O endereço sem acento, caixa ou espaços: não repetir. */
  addressKey: string;
  createdByUserId: string | null;
}

/**
 * Contatos de um parceiro para o booking (dono, 22/12/2026): o que o Supplier
 * informa na Inspeção fica salvo para as próximas, sem mudar o cadastro.
 */
export interface PartyContact extends BaseRow {
  partyId: string;
  name: string;
  email: string;
  phone: string;
  createdByUserId: string | null;
}

/** Inspeção de um item (SKU) do pedido, rodada a rodada. */
export interface SkuInspection extends BaseRow {
  orderId: string;
  orderItemId: string;
  round: number;
  result: SkuInspectionResult;
  note: string | null;
  inspectedByUserId: string;
  inspectedAt: string;
  /** Reprovado: o que o fornecedor fez para corrigir. */
  supplierAction: string | null;
  supplierRespondedAt: string | null;
  supplierRespondedByUserId: string | null;
}

/** Um passo do embarque/desembaraço de um pedido (um por pedido e passo). */
export interface ImportStep extends BaseRow {
  orderId: string;
  key: ImportStepKey;
  status: ImportStepStatus;
  /** Número/texto (booking, BL, DI, CE, NF) ou o canal. */
  value: string | null;
  amount: number | null;
  currency: string | null;
  documentId: string | null;
  submittedByUserId: string | null;
  submittedAt: string | null;
  validatedByUserId: string | null;
  validatedAt: string | null;
  rejectReason: string | null;
  /**
   * Booking (dono, 21/12/2026): a data do agendamento e quantos containers,
   * que o agente de carga registra com o número do booking.
   */
  bookingDate?: string | null;
  containerCount?: number | null;
}

export interface ReceivingItem {
  orderItemId: string;
  expected: number;
  received: number;
  damaged: number;
  note: string | null;
  /**
   * Contado em caixas (dono, 14/11/2026: por unidade ou por caixas): as
   * caixas contadas; `received` fica em unidades (caixas × caixa master).
   */
  cartons?: number | null;
}

/*
 * Lote com divergência (mapa E21, E24 a E27; dono, 15/11/2026): cada
 * divergência da contagem por SKU vira um lote numerado, com os itens e
 * quantidades com problema e os quatro passos dentro dele:
 * E24 o sistema avisa Compras (automático); E25 a Diretoria de compras abre
 * a divergência com o fornecedor e a Trading responde (aceita, contesta ou
 * repõe); E26 Compras com a Logística juntam fotos e vídeos e a Trading
 * aprova; E27 o Financeiro (com o Agente de carga) registra a mitigação e a
 * Trading aprova o Acordo de Divergência, que fecha o lote.
 */
export const DIVERGENCE_LOT_STATUSES = ["open", "closed"] as const;
export type DivergenceLotStatus = (typeof DIVERGENCE_LOT_STATUSES)[number];
export const DIVERGENCE_KINDS = ["shortage", "excess", "damage"] as const;
export type DivergenceKind = (typeof DIVERGENCE_KINDS)[number];

export interface DivergenceLotItem {
  orderItemId: string;
  productId: string | null;
  name: string;
  expected: number;
  received: number;
  damaged: number;
  kinds: DivergenceKind[];
}

/** Um passo do lote: quem faz envia; a Trading aprova (ou devolve). */
export interface DivergenceLotStep {
  status: "pending" | "submitted" | "approved" | "rejected";
  text: string | null;
  /** E25: resposta da Trading; E27: tipo da mitigação. */
  choice: string | null;
  amount: number | null;
  currency: string | null;
  documentIds: string[];
  submittedByUserId: string | null;
  submittedAt: string | null;
  decidedByUserId: string | null;
  decidedAt: string | null;
  /** Resposta da Trading (E25) ou motivo da devolução (E26/E27). */
  decisionText: string | null;
}

export interface DivergenceLot extends BaseRow {
  number: number;
  orderId: string;
  items: DivergenceLotItem[];
  status: DivergenceLotStatus;
  note: string | null;
  createdByUserId: string;
  /** E24: quando o sistema avisou Compras e quem foi avisado. */
  purchasingNotifiedAt: string | null;
  purchasingUserIds: string[];
  supplierStep: DivergenceLotStep;
  evidenceStep: DivergenceLotStep;
  financeStep: DivergenceLotStep;
  closedAt: string | null;
}

/** Recebimento do container no armazém (um por pedido). */
export interface Receiving extends BaseRow {
  orderId: string;
  sealNumber: string | null;
  sealIntact: YesNo | null;
  sealPhotoDocumentId: string | null;
  containerPhotoDocumentIds: string[];
  checklist: ReceivingCheck[];
  items: ReceivingItem[];
  ricNumber: string | null;
  ricDocumentId: string | null;
  containerReturnedAt: string | null;
  containerReturnDocumentId: string | null;
  closedAt: string | null;
  closedByUserId: string | null;
  closingNote: string | null;
  /**
   * Conferência da qualidade no CD (mapa E19/E19?, E22; docs/DELIVERY.md):
   * "ok" (sem divergência: armazenado) ou "divergent" (segue a trilha do
   * lote). Nulo antes da conferência.
   */
  qualityResult?: "ok" | "divergent" | null;
  qualityAt?: string | null;
  qualityByUserId?: string | null;
  qualityNote?: string | null;
  /** Armazenado no CD (sem divergência). */
  storedAt?: string | null;
  updatedByUserId: string | null;
}

/** Não conformidade da arte de um item do pedido; volta ao designer. */
/**
 * Compromisso da agenda da certificação de um pedido (dono, 04/12/2026, card
 * H05; docs/CERTIFICATION.md, "Agenda"): ensaio, auditoria, inspeção ou
 * coleta da amostra, com o dia, o lugar e a situação.
 */
export interface CertAppointment extends BaseRow {
  orderId: string;
  kind: CertAppointmentKind;
  /** Dia (AAAA-MM-DD). */
  date: string;
  /** Hora (HH:MM), opcional. */
  time: string | null;
  place: string | null;
  notes: string | null;
  status: CertAppointmentStatus;
  createdByUserId: string;
  updatedByUserId: string | null;
}

/**
 * Memorial de certificação de um item do pedido (dono, 06/12/2026;
 * docs/CERTIFICATION.md, "Memorial de certificação por produto"): o que a
 * Wellmix informou no passo Certificação além do que o portal já tem
 * (`answers`, coluna → valor, src/lib/cert-memorial.ts), o envio à
 * certificadora e o que ela devolveu (`cert`: registro, número, link,
 * validade e lote).
 */
export interface CertMemorial extends BaseRow {
  orderId: string;
  orderItemId: string;
  productId: string | null;
  answers: Record<string, string> | null;
  sentAt: string | null;
  sentByUserId: string | null;
  cert: Record<string, string> | null;
  certSavedAt: string | null;
  certSavedByUserId: string | null;
  updatedByUserId: string | null;
}

export interface ArtIssue extends BaseRow {
  orderId: string;
  orderItemId: string;
  status: ArtIssueStatus;
  note: string;
  documentId: string | null;
  reportedByUserId: string;
  fixNote: string | null;
  fixDocumentId: string | null;
  fixedByUserId: string | null;
  fixedAt: string | null;
  acceptedByUserId: string | null;
  acceptedAt: string | null;
}

export interface MessageRead extends BaseRow {
  topicId: string;
  userId: string;
  lastReadAt: string;
}

/* ---- Estoque: baixas, inventário às cegas e perdas (docs/INVENTORY.md) ---- */

export const STOCK_MOVEMENT_KINDS = [
  "sale_out",
  "count_loss",
  "count_gain",
  /** Entrada e saída por regra de processo (Configurações → Processos). */
  "process_in",
  "process_out",
  /** Ajuste para o saldo do Sankhya (TGFEST) por local, na carga. */
  "sankhya_balance",
  /** Devolução de venda conferida pela qualidade (volta ao estoque livre). */
  "return_in",
] as const;
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number];

/** Saída ou ajuste do estoque no Brasil (quantidade negativa = saiu). */
export interface StockMovement extends BaseRow {
  productId: string;
  kind: StockMovementKind;
  quantity: number;
  unit: string | null;
  /** Pedido do cliente atendido pela baixa (opcional). */
  orderId: string | null;
  /** Inventário e item de contagem que geraram o ajuste. */
  countId: string | null;
  countItemId: string | null;
  note: string | null;
  createdByUserId: string;
  /** Evento de processo que gerou a movimentação (kind process_in/out). */
  processEventId?: string | null;
  /** Local de estoque (stock_locations; CODLOCAL no Sankhya). */
  locationId?: string | null;
  /** Ordem de venda expedida que gerou a baixa (docs/SALES_ORDERS.md). */
  salesOrderId?: string | null;
}

export const STOCK_COUNT_STATUSES = ["open", "closed"] as const;
export type StockCountStatus = (typeof STOCK_COUNT_STATUSES)[number];

/** Inventário (contagem física): aberto pelo admin, fechado quando tudo foi contado. */
export interface StockCount extends BaseRow {
  number: number;
  status: StockCountStatus;
  note: string | null;
  startedByUserId: string;
  closedByUserId: string | null;
  closedAt: string | null;
}

export const STOCK_COUNT_ITEM_STATUSES = [
  "pending",
  "retry",
  "review",
  "ok",
  "approved",
] as const;
export type StockCountItemStatus = (typeof STOCK_COUNT_ITEM_STATUSES)[number];

/**
 * Produto a contar num inventário. `expected` (o que o sistema tem) nunca vai
 * para quem conta: a contagem é às cegas. Duas tentativas; errou as duas, o
 * admin aprova a quantidade final e a diferença vira perda ou sobra.
 */
export interface StockCountItem extends BaseRow {
  countId: string;
  productId: string;
  expected: number;
  unit: string | null;
  status: StockCountItemStatus;
  attempt1Qty: number | null;
  attempt1ByUserId: string | null;
  attempt1At: string | null;
  attempt2Qty: number | null;
  attempt2ByUserId: string | null;
  attempt2At: string | null;
  finalQty: number | null;
  difference: number | null;
  approvedByUserId: string | null;
  approvedAt: string | null;
  approvalNote: string | null;
}

export const STOCK_RESERVATION_STATUSES = [
  "active",
  "used",
  "cancelled",
] as const;
export type StockReservationStatus =
  (typeof STOCK_RESERVATION_STATUSES)[number];

/**
 * Reserva de estoque no Brasil para um cliente: a quantidade sai do
 * disponível (vitrine e baixa para outros) até ser usada (vira baixa por
 * venda), cancelada ou vencer (`expiresAt` passado = vencida, sem gravar).
 */
/**
 * Retrato da previsão de preço guardado no item do book: o que foi enviado e
 * o resultado. A lista mostra o retrato com a data (não recalcula sozinha).
 * `verdict` nulo = faltou dado (`missing`). Desde 24/11/2026 vem da API de
 * preço do Sankhya (`source: "price_forecast"`, src/lib/booking-forecast.ts);
 * os retratos antigos (sem `source`) eram da conta do portal, que saiu.
 */
export interface BookingAnalysis {
  at: string;
  byUserId: string;
  /** "price_forecast" = API de preço do Sankhya; vazio = retrato antigo. */
  source?: "price_forecast";
  /** Retratos antigos: tipo de negócio usado; vazio na previsão do Sankhya. */
  businessType: string;
  /** Preço de venda analisado (R$ por peça) e se era o preço mínimo. */
  salePriceBrl: number | null;
  usesMinimum: boolean;
  costBrl: number | null;
  minimumBrl: number | null;
  profitPct: number | null;
  targetPct: number;
  verdict: "viable" | "below" | "loss" | null;
  /** Preço para bater a meta; nulo quando impossível ou sem conta. */
  targetPriceBrl: number | null;
  /**
   * O que faltou para calcular (ncm, price, currency, carton, cbm; "manual" =
   * Sankhya não configurado; "error" = o Sankhya recusou, com `message`).
   */
  missing: string[];
  message?: string | null;
  /** Preço com frete (Wellmix e WD) e a situação que o Sankhya devolveu. */
  withFreightBrl?: number | null;
  wdWithFreightBrl?: number | null;
  status?: string | null;
  /** O que foi enviado à API de preço (a ficha do item). */
  sent?: {
    ncm: string | null;
    price: number | null;
    currency: string | null;
    /** Só nos retratos de antes de 24/11/2026: o FOB/EXW não vai mais. */
    incoterm?: string | null;
    pcsPerCarton: number | null;
    cbmPerCarton: number | null;
    quantity: number | null;
  } | null;
  /** Pressupostos da conta, para conferência. */
  inputs?: {
    /** O que a conta usou do produto (para conferir com a linha). */
    unitPrice?: number | null;
    currency?: string | null;
    pcsPerCarton?: number | null;
    cbmPerCarton?: number | null;
    officialRate: number | null;
    futureRate: number | null;
    rmbPerUsd: number | null;
    iiPct: number;
    ipiPct: number;
    /** NCM achado na tabela fiscal (sem ele, II e IPI contam 0). */
    ncmFound: boolean;
    container: string | null;
    freightUsd: number | null;
    /** Peso bruto estimado pelo líquido (a ficha não trouxe o bruto). */
    grossEstimated?: boolean;
  } | null;
}

/**
 * Fornecedor como a planilha do booking escreveu (nome, loja, telefone e
 * cidade): base da sugestão de cadastro quando ele ainda não existe.
 */
export interface BookingLotSupplierHint {
  name: string | null;
  store: string | null;
  phone: string | null;
  city: string | null;
}

/**
 * Booking (a planilha de um fornecedor): status, origem (a cidade do
 * fornecedor), fornecedor e data. Fornecedor e data vêm estimados da
 * planilha e o usuário confirma ou ajusta antes de fechar. Os itens ficam em
 * `booking_items`; nenhum produto do cadastro nasce aqui.
 */
export interface BookingLot extends BaseRow {
  /** Número sequencial (contador `booking_lot_number`). */
  number: number;
  status: BookingLotStatus;
  supplierId: string | null;
  /** Fornecedor lido da planilha (sugestão de cadastro). */
  supplierHint: BookingLotSupplierHint | null;
  /** Cidade do fornecedor (ou a da planilha enquanto não há fornecedor). */
  origin: string | null;
  /** Data do booking (ISO, meia-noite UTC). */
  bookingDate: string | null;
  /** Data como a planilha trouxe, para conferência. */
  sheetDate: string | null;
  fileName: string;
  fileDocumentId: string | null;
  sheetName: string | null;
  /** Cabeçalhos da planilha que não têm campo próprio (guardados nos itens). */
  extraHeaders: string[] | null;
  itemCount: number;
  /** Retratos antigos: tipo de negócio escolhido ao fechar (não é mais usado). */
  businessType: string | null;
  closedAt: string | null;
  closedByUserId: string | null;
  analyzedAt: string | null;
  statusChangedAt: string | null;
  statusChangedByUserId: string | null;
  note: string | null;
  ownerUserId: string | null;
  createdByUserId: string;
  /**
   * Parceiro responsável pelo booking (decisão do dono, 11/11/2026): toda
   * solicitação aberta de um item deste booking vai para ele. Fornecedor,
   * Trading, Factory, Supplier, GP ou tipo criado no painel. Nulo (e nos
   * antigos): vale o fornecedor do booking.
   */
  partnerId?: string | null;
  /**
   * Primeira leitura do pedido (23/11/2026): escolha Loja ou Fábrica. O dono
   * corrigiu em 24/11/2026: são dois campos abertos (`storeNumber` e
   * `supplierName`). A coluna fica, sem uso (evolução aditiva).
   */
  sourceKind?: BookingSourceKind | null;
  /**
   * Nº da loja e nome do supplier, digitados por quem importa (dono,
   * 24/11/2026): só informativos, texto livre; a Seleção de itens busca por
   * eles. Não mudam o fornecedor do book (`supplierId`).
   */
  storeNumber?: string | null;
  supplierName?: string | null;
  /**
   * FOB ou EXW escolhido na importação (dono, 24/11/2026): vale para todos
   * os itens do book, seja qual for o que a planilha trazia. Com EXW, o
   * valor do EXW digitado (`exwValue`), na moeda dos preços do book.
   * Antigos: nulo.
   */
  incoterm?: SheetIncoterm | null;
  exwValue?: number | null;
  /**
   * Quando todos os itens do book ficaram trabalhados na Seleção de itens
   * (dono, 24/11/2026): a trava se libera sozinha e o book volta a ficar à
   * vista de todos. Nulo: ainda há item a trabalhar.
   */
  workDoneAt?: string | null;
  /** Tipo de item do book, escolhido na importação (dono, 23/11/2026). Antigos: nulo. */
  itemType?: string | null;
  /**
   * Família do produto dos itens do book (dono, 26/11/2026): o código do
   * cadastro de Famílias do portal (`families`). A Wellmix escolhe na capa do book e só fecha com ela; na
   * cotação do item de book, sugere os parceiros da família. Antigos: nulo.
   */
  familyCode?: string | null;
  /**
   * Linha de produto do book (dono, 17/12/2026): o código do Cód. Linha do
   * Sankhya (AD_CODLINHA), escolhido ou criado na capa ao lado da família;
   * obrigatória para fechar. O Cadastrar produto leva a do book e não a
   * pede mais. Antigos: nulo.
   */
  productLineCode?: string | null;
  /** O nome da linha de produto do book, para a tela. */
  productLineName?: string | null;
  /**
   * As planilhas que formam o book, na ordem em que os itens entraram (dono,
   * 23/11/2026: várias planilhas num book só). Nulo: uma só, a de `fileName`
   * e `fileDocumentId`.
   */
  sheetFiles?: BookingLotSheetFile[] | null;
  /**
   * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): o parceiro do tipo GP
   * que subiu o book. O vínculo é permanente; o Supplier (`partnerId`) é
   * escolhido depois, pelo menor preço entre os aceites. Nulo: book comum.
   */
  gpPartyId?: string | null;
  /** Até quando os Suppliers convidados respondem o book do GP. */
  gpOfferDueAt?: string | null;
  /** Quando o prazo fechou e o portal escolheu (ou ficou sem aceite). */
  gpOfferClosedAt?: string | null;
  /**
   * Indicação do GP (dono, 19/12/2026; docs/GP_BOOK.md, seção 6): o Supplier
   * e a fábrica que o GP indica, se quiser, enquanto preenche o book. Fica
   * como foi digitado até o envio, quando vira cadastro (`gpSupplierId`,
   * `gpFactoryId`).
   */
  gpIndication?: GpIndication | null;
  /**
   * O Supplier indicado pelo GP: é convidado junto com os da família e tem a
   * preferência só no empate do menor preço.
   */
  gpSupplierId?: string | null;
  /** A fábrica indicada pelo GP (só registro; a Wellmix decide o uso). */
  gpFactoryId?: string | null;
  /**
   * Book de produtos novos de uma TS (dono, 22/12/2026;
   * docs/WANTED_PRODUCTS.md): a solicitação de onde ele nasceu (`groupId` do
   * lote ou o id da solicitação sozinha). A disputa dos Suppliers é a do book
   * do GP (`gpOfferDueAt`, `gpOfferClosedAt`, `booking_gp_offers`), sem GP.
   */
  demandKey?: string | null;
  /** Quando a Wellmix concluiu o book e o abriu à disputa. Nulo: com ela. */
  demandSentAt?: string | null;
  /**
   * Mesa do NCM (dono, 23/12/2026; docs/BOOKING.md): o login do despachante
   * que está com os itens sem NCM deste book. Nulo: livre.
   */
  ncmLock?: NcmLock | null;
}

/** Com quem está o NCM do book, quando há mais de um despachante. */
export interface NcmLock {
  userId: string;
  lockedAt: string;
}

/** O que o GP digita ao indicar o Supplier e a fábrica dele. */
export interface GpIndication {
  supplier: {
    name: string;
    /** E-mail do login que o Supplier novo recebe. */
    email: string;
    contactName: string | null;
    country: string | null;
  } | null;
  factory: { name: string; country: string | null } | null;
}

/** Situações do aceite de um Supplier no book do GP. */
export const GP_OFFER_STATUSES = [
  "invited",
  "accepted",
  "declined",
  "won",
  "lost",
] as const;
export type GpOfferStatus = (typeof GP_OFFER_STATUSES)[number];

/** Mensagem da conversa do book do GP (GP ↔ Fornecedor, sem nomes). */
export interface GpOfferMessage {
  id: string;
  side: "gp" | "supplier";
  authorUserId: string;
  body: string;
  at: string;
}

/**
 * Convite e aceite de um Supplier no book do GP (dono, 18/12/2026;
 * docs/GP_BOOK.md): um por Supplier da família do book. No aceite ele
 * declara que faz e diz o preço de cada item.
 */
export interface BookingGpOffer extends BaseRow {
  lotId: string;
  partnerId: string;
  status: GpOfferStatus;
  dueAt: string;
  currency: SheetCurrency | null;
  incoterm: SheetIncoterm | null;
  /** Preço por item do book: id do item → preço unitário. */
  prices: Record<string, number> | null;
  /** Soma dos preços em USD (pelo câmbio do dia do aceite), para comparar. */
  totalUsd: number | null;
  note: string | null;
  answeredAt: string | null;
  answeredByUserId: string | null;
  chat?: GpOfferMessage[] | null;
}

/** Uma das planilhas de um book feito de várias. */
export interface BookingLotSheetFile {
  name: string;
  documentId: string | null;
  /** Quantos itens vieram desta planilha. */
  items: number;
}

/**
 * Trava da agência no pedido (dono, 18/12/2026; docs/AGENCY_POOL.md): o login
 * da agência inicia o trabalho de um pedido do bolsão, o pedido fica com a
 * agência dele e o prazo começa a contar. No fim do prazo sem terminar, a
 * trava vence e o pedido volta ao bolsão. A linha nunca é apagada: é o
 * histórico de quem trabalhou o pedido.
 */
/** Uma linha (produto de um pedido) da Solicitação de Container. */
export interface FreightBookingLine {
  orderId: string;
  orderNumber: number;
  /** Na inspeção parcial, "10000024-1" (`orderCode`). */
  orderCode?: string;
  itemId: string;
  name: string;
  cartons: number | null;
  cbm: number | null;
}

/**
 * Uma linha do espelho do packing list (dono, 24/12/2026;
 * docs/FREIGHT_BOOKING.md): cada produto da solicitação, sem juntar as
 * variações. Guardado no envio, como a ficha.
 */
export interface FreightPackingRow {
  orderId: string;
  /** O número a mostrar ("10000024-1" na inspeção parcial). */
  orderCode: string;
  itemId: string;
  productId: string | null;
  code: string | null;
  name: string;
  /** A cor ou variação, quando o item tem mais de uma. */
  variation: string | null;
  photoId: string | null;
  pieces: number;
  cartons: number | null;
  netKg: number | null;
  grossKg: number | null;
  cbm: number | null;
  /** Produto com pilha ou bateria no cadastro. */
  battery: boolean;
  /** Preço/kg (USD) do cadastro no envio; sem ele, vale o de agora. */
  pricePerKg: number | null;
}

/**
 * A ficha "Booking Request" (dono, 22/12/2026; docs/FREIGHT_BOOKING.md): o
 * que vai ao agente de carga, uma por solicitação. Montada na hora no
 * rascunho e guardada no envio. Nunca leva o preço de compra.
 */
export interface FreightBookingSheet {
  /** Os números; na inspeção parcial, "10000024-1" (`orderCode`). */
  orderNumbers: Array<number | string>;
  supplierName: string | null;
  loadingAddress: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  incoterm: string | null;
  namedPlace: string | null;
  /** A data mais tarde entre os pedidos (dia ISO). */
  cargoReadyAt: string | null;
  containers: number | null;
  containerCode: string | null;
  commodity: string | null;
  grossKg: number | null;
  grossPerContainerKg: number | null;
  totalCbm: number | null;
  originPort: string | null;
  destinationPort: string | null;
  /** As inspeções estão aprovadas. */
  inspected: boolean;
  /** Algum produto tem pilha ou bateria no cadastro (dono, 24/12/2026). */
  dangerousGoods: boolean | null;
}

/**
 * Solicitação de Container (dono, 21 e 22/12/2026; docs/FREIGHT_BOOKING.md): as
 * inspeções aprovadas de um mesmo Supplier, local de envio, porto de destino
 * e categoria num pedido de reserva ao agente de carga, de 1 a 5 containers
 * inteiros com pelo menos 98% cada (marítimo). O portal fecha e envia
 * sozinho; a Wellmix também pode montar à mão. A amostra emergencial vai
 * sozinha, por aéreo, direto ao agente. Enviada, o agente vê os pedidos no
 * passo Booking e responde o booking de todos de uma vez.
 */
export interface FreightBooking extends BaseRow {
  number: number;
  mode: FreightBookingMode;
  status: FreightBookingStatus;
  supplierId: string | null;
  originPort: string | null;
  /** Local de envio do container. */
  loadingAddress?: string | null;
  destinationPort?: string | null;
  /** A Família da carga (`families.code`). */
  category?: string | null;
  /** Dia em que a carga toda fica pronta (dia ISO). */
  cargoReadyAt?: string | null;
  /** Fechada sozinha pelo portal: por qual regra; nula = à mão. */
  autoReason?: string | null;
  /** A ficha como foi ao agente (gravada no envio). */
  sheet?: FreightBookingSheet | null;
  /** O espelho do packing list como foi ao agente (gravado no envio). */
  packing?: FreightPackingRow[] | null;
  /** Agente de carga (parceiro) que recebe a solicitação. */
  logisticsId: string | null;
  containerCode: string | null;
  /** Containers da solicitação (marítimo). */
  containers: number | null;
  totalCbm: number | null;
  orderIds: string[];
  lines: FreightBookingLine[];
  /** Ocupação de cada container (0 a 1), na ordem. */
  shares: number[] | null;
  notes: string | null;
  createdByUserId: string | null;
  sentAt: string | null;
  sentByUserId: string | null;
  cancelledAt: string | null;
  cancelledByUserId: string | null;
  /** Até quando o agente responde; nulo = o envio + o prazo das Configurações. */
  answerDueAt?: string | null;
  /** O aviso de atraso da resposta já saiu. */
  overdueNotifiedAt?: string | null;
  /**
   * O que o agente reservou, em campos separados (dono, 24/12/2026): armador,
   * navio e viagem; no aéreo, a companhia e o voo. As respostas de antes têm
   * tudo em `vessel`.
   */
  carrier?: string | null;
  vessel?: string | null;
  voyage?: string | null;
  /** Os documentos que o agente carrega com o booking, os três obrigatórios. */
  packingListDocumentId?: string | null;
  invoiceDocumentId?: string | null;
  blDocumentId?: string | null;
  /** Saída, chegada e limite para entregar a carga (dias ISO), só informação. */
  vesselEtd?: string | null;
  vesselEta?: string | null;
  cargoCutoffAt?: string | null;
  /** "Não consigo reservar": quando, por quê e qual agente (até o reenvio). */
  declinedAt?: string | null;
  declineReason?: string | null;
  declinedByUserId?: string | null;
}

/**
 * O portal pergunta ao Supplier se adianta a produção de um pedido (dono,
 * 22/12/2026; docs/FREIGHT_BOOKING.md): a solicitação em construção só tem
 * um container e este pedido ajudaria a encher outro.
 */
export interface FreightAdvance extends BaseRow {
  /** O pedido a adiantar. */
  orderId: string;
  orderNumber: number;
  supplierId: string;
  /** Os pedidos já inspecionados da solicitação em construção. */
  baseOrderIds: string[];
  /** O ETD deles e o novo (dias ISO). */
  baseEtd: string;
  requestedEtd: string;
  /** O ETD do pedido quando a pergunta saiu. */
  previousEtd: string | null;
  loadingAddress: string | null;
  status: FreightAdvanceStatus;
  dueAt: string;
  answeredAt: string | null;
  answeredByUserId: string | null;
  /** Sim: a nova data de inspeção (dia ISO). */
  inspectionAt: string | null;
  note: string | null;
}

export interface AgencyLock extends BaseRow {
  orderId: string;
  /** A agência (parceiro) do login que travou. */
  agencyId: string;
  userId: string;
  status: AgencyLockStatus;
  lockedAt: string;
  /** Fim do prazo (a postergação autorizada soma aqui). */
  dueAt: string;
  /** Quando terminou (feito) ou venceu. */
  endedAt: string | null;
  /** Postergação pedida: dias a mais, motivo e a decisão da Wellmix. */
  extensionDays: number | null;
  extensionReason: string | null;
  extensionRequestedAt: string | null;
  extensionStatus: AgencyExtensionStatus | null;
  extensionDecidedByUserId: string | null;
  extensionDecidedAt: string | null;
}

export const AGENCY_REVIEW_KINDS = [
  "art",
  "art_final",
  "photo",
  /** A arte com o selo, na Certificação (dono, 31/12/2026). */
  "seal",
] as const;
export const AGENCY_REVIEW_STATUSES = [
  "waiting",
  "approved",
  "returned",
  "superseded",
] as const;

/**
 * Arte ou foto comercial de um pedido que espera a validação do time da
 * agência (dono, 30/12/2026; docs/AGENCY_POOL.md, "O time da agência
 * valida"): enviada por um login que não valida.
 */
export interface AgencyReview extends BaseRow {
  agencyId: string;
  orderId: string;
  orderItemId: string | null;
  /** O item da arte; nulo na foto comercial. */
  requirementId: string | null;
  documentId: string;
  /** A visibilidade que o arquivo volta a ter quando validado. */
  visibility: Visibility;
  kind: (typeof AGENCY_REVIEW_KINDS)[number];
  note: string | null;
  submittedByUserId: string;
  status: (typeof AGENCY_REVIEW_STATUSES)[number];
  decidedByUserId: string | null;
  decidedAt: string | null;
  /** O motivo da devolução. */
  decisionNote: string | null;
}

/**
 * Pedido de nova foto comercial de um produto, sem pedido de compra (dono,
 * 22/12/2026; docs/AGENCY_POOL.md, "Foto comercial sem pedido"): nasce na
 * ficha do produto, vai ao bolsão das agências e, aprovado pela Wellmix,
 * vira a foto principal do produto no portal e no Sankhya.
 */
export interface CommercialPhotoRequest extends BaseRow {
  productId: string;
  status: CommercialPhotoRequestStatus;
  /** O que mudar na foto. */
  brief: string;
  requestedByUserId: string;
  /** Quem faz: a agência do login ou a Wellmix (`WELLMIX_AGENCY_ID`). */
  agencyId: string | null;
  workerUserId: string | null;
  lockedAt: string | null;
  dueAt: string | null;
  /** A foto enviada para aprovar (a última vale). */
  documentId: string | null;
  submittedAt: string | null;
  decidedByUserId: string | null;
  decidedAt: string | null;
  /** O motivo da devolução. */
  decisionNote: string | null;
  /** A foto do produto criada na aprovação (`product_photos`). */
  photoId: string | null;
  sankhyaStatus: PhotoSankhyaStatus | null;
  sankhyaDetail: string | null;
  sankhyaAt: string | null;
}

/**
 * Trava de book (dono, 23/11/2026; docs/BOOKING.md, "Travar books"): o
 * analista pega para si um book (`scope: "lot"`) ou todos os de um tipo de
 * item (`scope: "type"`, também os que chegarem depois). Liberar apaga a
 * linha; o histórico fica na auditoria.
 */
export interface BookingLock extends BaseRow {
  scope: BookingLockScope;
  lotId: string | null;
  /** Tipo de item sem acento nem maiúsculas (`itemTypeKey`), para casar. */
  typeKey: string | null;
  /** O tipo como foi escrito, para mostrar. */
  itemType: string | null;
  userId: string;
  lockedAt: string;
}

/**
 * Carga de vários books de uma vez (dono, 05/12/2026; docs/BOOKING.md,
 * "Importar vários books"): a origem (pasta do Drive ou .zip), as regras que
 * quem importou escolheu e o plano, um book por grupo de planilhas, com a
 * situação de cada um. Os books nascem pela mesma importação da tela
 * "Importar book", um por vez.
 */
export interface BookingBatch extends BaseRow {
  status: BookingBatchStatus;
  source: BookingBatchSource;
  /** Link da pasta do Drive (origem "drive"). */
  sourceUrl: string | null;
  /** O .zip guardado no armazenamento (origem "zip") e o nome dele. */
  zipFileKey: string | null;
  zipName: string | null;
  rules: BookingBatchRules;
  files: BookingBatchFile[];
  books: BookingBatchBook[];
  ignored: BookingBatchIgnored[];
  createdByUserId: string;
  startedAt: string | null;
  finishedAt: string | null;
}

/**
 * Vídeo do item assistido no Cadastrar produto (dono, 11/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Vídeo do item"): uma linha por vez que o
 * login abre o vídeo. Conta como assistido só a que chega a `done`: tocou
 * do começo ao fim (tempo tocando conferido no servidor, `playedMs`), sem
 * pausa nem silêncio maior que o limite das Configurações, e a janela foi
 * fechada até esse limite depois do fim. Um login só toca um vídeo por vez.
 */
export interface VideoWatch extends BaseRow {
  userId: string;
  /** O documento do vídeo (o `videoDocumentId` do item do book). */
  documentId: string;
  /** A solicitação (Cadastrar produto) em que foi aberto. */
  subjectId: string | null;
  status: VideoWatchStatus;
  /** Onde o vídeo está (segundos), pelo último sinal. */
  position: number | null;
  /** Duração do vídeo (segundos), pelo aparelho. */
  duration: number | null;
  /** Tempo tocando contado pelo servidor entre os sinais (ms). */
  playedMs: number | null;
  lastBeatAt: string | null;
  pausedAt: string | null;
  endedAt: string | null;
  closedAt: string | null;
}

/**
 * Autorização explícita da Wellmix para uma Factory agir (dono, 04/12/2026;
 * docs/SUPPLIER_PRIMACY.md): sem ela, a Factory com login só consulta. Quem
 * age do lado do fornecedor é o Supplier. Revogar grava `revokedAt` (a linha
 * fica para o histórico).
 */
export interface FactoryAuthorization extends BaseRow {
  partyId: string;
  scope: FactoryAuthScope;
  /** O book (`book`), o item do book (`book_item`) ou o produto (`product`). */
  refId: string;
  authorizedByUserId: string;
  revokedAt: string | null;
  revokedByUserId: string | null;
}

/**
 * Item de um booking: uma linha (ou linhas seguidas da mesma peça em cores
 * diferentes) da planilha. Não é produto: um analista cria o produto depois,
 * na seleção de itens, e liga a ele os itens iguais de vários bookings
 * (`productId`, vazio até lá).
 */
export interface BookingItem extends BaseRow {
  lotId: string;
  /** Ordem na planilha (0, 1, 2…). */
  position: number;
  sourceRows: string | null;
  /** PRODUCT NUMBER LIST: o número do item na planilha. */
  itemNumber: string | null;
  /** SKU / FACTORY ITEM CODE. */
  factoryItemCode: string | null;
  productName: string | null;
  description: string | null;
  incoterm: SheetIncoterm | null;
  currency: SheetCurrency | null;
  price: number | null;
  /** QTY/BOX: peças por caixa master. */
  masterCartonQty: number | null;
  innerQty: number | null;
  netWeightPcKg: number | null;
  grossWeightPcKg: number | null;
  /** CBM da caixa master. */
  cbmPerCarton: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  capacityMl: number | null;
  packageType: string | null;
  material: string | null;
  moq: number | null;
  /* Informativos (não obrigatórios). */
  colorAssortment: string | null;
  /** FUNCTION / BATTERY / 110 / 220. */
  powerDetail: string | null;
  purchaseSchedule: string | null;
  departureIntervalDays: string | null;
  purchaseQty: number | null;
  /** TT PCS: peças planejadas. */
  plannedQty: number | null;
  sizeText: string | null;
  photoDocumentId: string | null;
  /**
   * Fotos adicionais do item (docs/BOOKING.md, "Fotos do item"; dono,
   * 26/11/2026): as outras imagens da linha na planilha e as carregadas na
   * tela do book. A principal continua em `photoDocumentId`. Antigos: nulo.
   */
  extraPhotoDocumentIds?: string[] | null;
  /**
   * Vídeo do item (dono, 10/12/2026; docs/BOOKING.md, "Vídeo do item"):
   * obrigatório nos books que sobem com a chave das Configurações ligada
   * (`bookVideoRequired`). Antigos: nulo.
   */
  videoDocumentId?: string | null;
  /** Arte do item no book do GP (dono, 18/12/2026; docs/GP_BOOK.md). */
  artDocumentId?: string | null;
  /** Produto novo de uma TS: a solicitação dele (docs/WANTED_PRODUCTS.md). */
  demandRequestId?: string | null;
  cardDocumentId: string | null;
  /** Colunas da planilha sem campo próprio: cabeçalho → valor. Não aparecem na tela. */
  extras: Record<string, string> | null;
  /** Retrato da previsão de preço (`BookingAnalysis`). */
  analysis: BookingAnalysis | null;
  /** Produto do cadastro a que o item foi ligado (seleção de itens, depois). */
  productId: string | null;
  updatedByUserId: string | null;
  /*
   * NCM do item (docs/BOOKING.md, "NCM do item"): por aproximação com os
   * produtos do cadastro (o mais provável, ou a moda entre os igualmente
   * prováveis); sem correspondência, o despachante preenche. Obrigatório
   * para fechar. Opcionais: itens antigos ficam sem.
   */
  ncm?: string | null;
  ncmSource?: BookingItemNcmSource | null;
  /** Produtos que deram o NCM por aproximação e a semelhança (0 a 1). */
  ncmMatchProductIds?: string[] | null;
  ncmScore?: number | null;
  /** Quando o item foi para o despachante (sem correspondência). */
  ncmRequestedAt?: string | null;
  ncmAt?: string | null;
  ncmByUserId?: string | null;
  /**
   * Licença de importação (LI) do NCM, dita pelo despachante na Mesa do NCM
   * junto com o NCM (dono, 06/12/2026; docs/ORDER_SIGNATURE.md, seção 2e):
   * "no", "pre" (antes do embarque) ou "post" (depois). Nulo = não informada.
   */
  importLicense?: ImportLicense | null;
  /** Sem uso desde 28/12/2026: o Preço/kg é do NCM (`ncm_prices`). */
  pricePerKg?: number | null;
  /**
   * Item trabalhado na Seleção de itens (dono, 23/11/2026): entrou numa
   * escolha de grupo gravada ou numa solicitação ao fornecedor (como
   * escolhido ou alternativa). A marca não sai.
   */
  workedAt?: string | null;
  workedByUserId?: string | null;
  /**
   * Fabricante como a planilha escreveu nesta linha (coluna SUPPLIER NAME;
   * dono, 24/11/2026). Comparado com a Fábrica do book: diferente, o book
   * não é enviado nem fechado até a linha ser removida ou alguém confirmar
   * que a planilha estava errada (`manufacturerOkAt`). Antigos: nulo.
   */
  sheetSupplier?: string | null;
  manufacturerOkAt?: string | null;
  manufacturerOkByUserId?: string | null;
  /**
   * Item recusado pela Wellmix na tela do book (dono, 24/11/2026): não vai
   * para a seleção e conta como trabalhado (`workedAt` junto).
   */
  refusedAt?: string | null;
  refusedByUserId?: string | null;
  /**
   * Nº da loja como a planilha escreveu nesta linha (coluna SUPPLIER STORE
   * NO; dono, 24/11/2026): é o que a coluna Fabricante compara com o nº da
   * loja digitado na importação. Antigos: nulo.
   */
  sheetStore?: string | null;
}

/** Cópia do item do booking no momento da solicitação (o que o fornecedor vê). */
export interface SupplierRequestItem {
  itemNumber: string | null;
  factoryItemCode: string | null;
  productName: string | null;
  description: string | null;
  incoterm: SheetIncoterm | null;
  currency: SheetCurrency | null;
  price: number | null;
  masterCartonQty: number | null;
  innerQty: number | null;
  netWeightPcKg: number | null;
  grossWeightPcKg: number | null;
  cbmPerCarton: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  capacityMl: number | null;
  /** Sem volume, a capacidade da planilha é um tamanho ("8X10", "A4"). Solicitações antigas não têm. */
  sizeText?: string | null;
  packageType: string | null;
  material: string | null;
  moq: number | null;
  colorAssortment: string | null;
  powerDetail: string | null;
  photoDocumentId: string | null;
}

/**
 * Solicitação ao fornecedor: a Wellmix escolheu um item de um booking (e
 * guardou os parecidos como alternativas) e pergunta ao fornecedor se ele
 * faz o que ela precisa, em que quantidade e condições. O fornecedor vê e
 * responde no portal; nada de produto, cliente ou estoque nasce aqui.
 */
/** Passos da negociação da solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md, "Negociação"). */
export const SUPPLIER_REQUEST_EVENT_KINDS = [
  /** Wellmix devolve com contraproposta (preço, MOQ, prazo e comentário). */
  "proposal",
  /** Fornecedor aceita a contraproposta: ela vira a resposta. */
  "accept",
  /** Fornecedor responde com outra proposta (novos valores). */
  "counter",
  /** Fornecedor recusa a contraproposta: fica a resposta anterior. */
  "reject",
  /** Mensagem livre, com ou sem arquivo (foto, PDF ou Excel). */
  "message",
  /** Resposta do fornecedor (faz ou não e as condições), ou registrada pela Wellmix por ele. */
  "answer",
  /** Wellmix continua negociando depois de aprovar uma solicitação ligada (só a Wellmix vê). */
  "keep",
  /**
   * Wellmix mudou a programação, a quantidade ou o preço do item na Consulta
   * ou ao refazer a Seleção (dono, 08/12/2026): a resposta anterior fica no
   * histórico e o item volta para o fornecedor responder.
   */
  "terms",
] as const;
export type SupplierRequestEventKind =
  (typeof SUPPLIER_REQUEST_EVENT_KINDS)[number];

/** Um passo da conversa da solicitação (histórico, na ordem). */
export interface SupplierRequestEvent {
  id: string;
  at: string;
  kind: SupplierRequestEventKind;
  side: "wellmix" | "supplier";
  byUserId: string;
  price?: number | null;
  currency?: SheetCurrency | null;
  moq?: number | null;
  leadTimeDays?: number | null;
  text?: string | null;
  documentId?: string | null;
  fileName?: string | null;
  /** Resposta ("answer"): faz ou não e a modalidade de entrega. */
  canDo?: YesNo | null;
  incoterm?: SheetIncoterm | null;
  /** Resposta registrada pela Wellmix em nome do fornecedor. */
  onBehalf?: boolean | null;
}

/**
 * Convite para booking concorrente (decisão do dono, 11/11/2026): a Wellmix,
 * ao avaliar um item de booking, convida fornecedores e tradings a subir um
 * booking concorrente. Um registro por parceiro convidado; os do mesmo envio
 * têm o mesmo `groupId`. O parceiro responde subindo a planilha do booking
 * (que nasce com ele como responsável) até `dueAt` (SLA em Configurações).
 */
/*
 * Estratégia de compra (mapa B10?, dono 15/11/2026; docs/PURCHASE_DEMAND.md):
 * o Comprador escolhe, para uma ou mais demandas (encomenda ou reposição) do
 * mesmo produto ou da mesma linha, entre o fornecedor da última compra e a
 * cotação entre fornecedores; a Diretoria de compras aprova.
 */
/*
 * Estratégia de Compra por produto (dono, 18/11/2026; docs/PURCHASE_DEMAND.md,
 * "Estratégia de Compra por produto"): "quote_last" cota só com o fornecedor
 * da última compra; "quote" cota com os parceiros escolhidos (nas antigas,
 * os fornecedores da linha); "last_supplier" é o pedido direto, sem cotação,
 * com a aprovação da Diretoria de compras.
 */
export const PURCHASE_DECISION_CHOICES = [
  "last_supplier",
  "quote",
  "quote_last",
] as const;
export type PurchaseDecisionChoice = (typeof PURCHASE_DECISION_CHOICES)[number];
export const PURCHASE_DECISION_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "done",
  /**
   * Encerrada sem pedido (dono, 19/11/2026): a estratégia aprovada que parou
   * (encomenda cancelada ou já em outro pedido) e o Comprador ou a Diretoria
   * de compras tirou de Em andamento. docs/PURCHASE_DEMAND.md.
   */
  "closed",
] as const;
export type PurchaseDecisionStatus =
  (typeof PURCHASE_DECISION_STATUSES)[number];

/** A última compra de um produto (referência da estratégia e da cotação). */
export interface LastPurchase {
  productId: string;
  supplierId: string;
  supplierName: string | null;
  unitPrice: number | null;
  currency: string | null;
  /** Data do pedido de compra (ISO). */
  date: string;
  orderId: string;
  orderNumber: number;
  leadTimeDays: number | null;
  incoterm: string | null;
  moq: number | null;
}

export interface PurchaseDecision extends BaseRow {
  number: number;
  /** Produto (todas as demandas do mesmo produto) ou nulo (vários da linha). */
  productId: string | null;
  lineId: string | null;
  demandIds: string[];
  quantity: number;
  choice: PurchaseDecisionChoice;
  /** Última compra de cada produto, na hora da escolha. */
  reference: LastPurchase[] | null;
  note: string | null;
  status: PurchaseDecisionStatus;
  chosenByUserId: string;
  chosenAt: string;
  approvedByUserId: string | null;
  approvedAt: string | null;
  approvalNote: string | null;
  /** Pedido de compra gerado (fornecedor da última compra). */
  orderId: string | null;
  /** Cotação de compra aberta (cotar entre fornecedores; docs/PURCHASE_DEMAND.md). */
  quoteId: string | null;
  /**
   * Parceiros escolhidos na Estratégia de Compra (dono, 18/11/2026): quem
   * recebe a cotação. Nulo nas antigas (os fornecedores da linha, sozinho).
   */
  recipientIds?: string[] | null;
  /** Envio da Estratégia de Compra em que a decisão nasceu (nulo nas antigas). */
  sendId?: string | null;
}

/*
 * Cotação de compra (mapa B13, dono 15/11/2026; docs/PURCHASE_DEMAND.md):
 * aberta pelo sistema quando a estratégia "cotar entre fornecedores" é
 * aprovada, para os fornecedores ativos que atendem as linhas dos produtos.
 * Cada fornecedor tem o próprio prazo (24 h por padrão) e responde preço por
 * item e condição de envio, ou recusa. Com as respostas, o portal acha o
 * preço campeão de cada produto e o devolve a todos (`round`; dono,
 * 23/12/2026); o resultado vira pedido, um por fornecedor.
 */
export const PURCHASE_QUOTE_STATUSES = [
  "open",
  "approved",
  "cancelled",
] as const;
export type PurchaseQuoteStatus = (typeof PURCHASE_QUOTE_STATUSES)[number];
export const QUOTE_RESPONSE_STATUSES = [
  "invited",
  "answered",
  "declined",
] as const;
export type QuoteResponseStatus = (typeof QUOTE_RESPONSE_STATUSES)[number];

export interface PurchaseQuoteItem {
  productId: string;
  name: string;
  quantity: number;
  unit: string;
  /*
   * O que o parceiro vê para cotar (dono, 18/11/2026): a especificação, a
   * programação de entrega e a data desejada da demanda, nunca o cliente.
   * Nulos nas cotações antigas.
   */
  specification?: string | null;
  schedule?: RequestSchedule | null;
  desiredAt?: string | null;
  /**
   * Caixa inner exigida pelo cliente (dono, 21/11/2026): copiada das
   * demandas na abertura. Nula = nenhum cliente pediu (o fornecedor não vê
   * inner). Nas cotações antigas não existe.
   */
  inner?: QuoteItemInner | null;
  /**
   * Item de book sem produto do cadastro (dono, 26/11/2026): `productId` é
   * a chave da demanda (`bk-<demanda>`, `quoteItemKey`) e aqui fica o item
   * do book; a vencedora vira a solicitação ligada a ele.
   */
  book?: BookingDemandSource | null;
  /**
   * A quantidade e a programação são as do bloco da Estratégia de compra,
   * ajustadas para os containers fecharem (dono, 23/12/2026;
   * docs/PURCHASE_DEMAND.md): não se refazem pela soma das demandas e a
   * programação passa para a Pre-order.
   */
  planned?: boolean;
}

/** Por que a Wellmix precisa definir o inner do item da cotação. */
export const QUOTE_INNER_ISSUES = ["missing", "conflict"] as const;
export type QuoteInnerIssue = (typeof QUOTE_INNER_ISSUES)[number];

export interface QuoteItemInner {
  /**
   * Peças por inner exigidas. Nula com `issue` (a definir) ou depois que a
   * Wellmix decidiu não exigir inner.
   */
  qty: number | null;
  /**
   * A definir pela Wellmix: "missing" (pedida sem a quantidade) ou
   * "conflict" (demandas com exigências diferentes). Nulo = definida.
   */
  issue: QuoteInnerIssue | null;
  /** As exigências das demandas quando diferem (0 = não pediu inner). */
  requested?: number[] | null;
  /** Quem definiu na cotação e quando (correção da Wellmix). */
  setByUserId?: string | null;
  setAt?: string | null;
}

/*
 * Rodada do preço campeão (dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Preço campeão e contraproposta automática").
 * - proposal: a contraproposta está com os fornecedores;
 * - choose: mais de um aceitou tudo; o Comprador escolhe;
 * - confirm: o Comprador confere antes de criar (ou desmembrar) os pedidos;
 * - placing: os pedidos estão sendo criados;
 * - done: terminou (cada fornecedor com o pedido ou o motivo de não ter).
 */
export const QUOTE_ROUND_STAGES = [
  "proposal",
  "choose",
  "confirm",
  "placing",
  "done",
] as const;
export type QuoteRoundStage = (typeof QUOTE_ROUND_STAGES)[number];

/** Por que o pedido espera a confirmação do Comprador. */
export const QUOTE_HOLD_REASONS = ["containers", "sampling", "actor"] as const;
export type QuoteHoldReason = (typeof QUOTE_HOLD_REASONS)[number];

/** O preço campeão de um produto, na moeda base da rodada. */
export interface QuoteChampion {
  productId: string;
  responseId: string;
  price: number;
}

/** O que um fornecedor leva: um pedido por fornecedor. */
export interface QuoteAward {
  responseId: string;
  supplierId: string;
  /** Produtos e o preço fechado, na moeda e no Incoterm do fornecedor. */
  items: Array<{ productId: string; unitPrice: number }>;
  /** Containers abaixo dos 98% neste pedido (0 = completos). */
  shortContainers?: number;
  orderId?: string | null;
  /** Por que o pedido não nasceu sozinho (código do erro). */
  error?: string | null;
}

export interface QuoteRound {
  stage: QuoteRoundStage;
  openedAt: string;
  /** Moeda dos preços comparáveis e o câmbio (R$) congelado na abertura. */
  base: string;
  rates: Record<string, number | null>;
  containerCbm: number;
  champions: QuoteChampion[];
  /** Respostas com aceite integral. */
  accepted?: string[] | null;
  awards?: QuoteAward[] | null;
  /** Por que espera a confirmação (vazio: nada a conferir). */
  hold?: QuoteHoldReason[] | null;
  closedAt?: string | null;
  confirmedByUserId?: string | null;
  confirmedAt?: string | null;
  /** O Comprador confirmou o pedido mesmo com container incompleto. */
  shortConfirmed?: boolean;
  placingAt?: string | null;
}

export interface PurchaseQuote extends BaseRow {
  number: number;
  decisionId: string;
  demandIds: string[];
  lineIds: string[];
  items: PurchaseQuoteItem[];
  status: PurchaseQuoteStatus;
  /** Horas de prazo de cada fornecedor (Configurações, padrão 24). */
  hours: number;
  openedByUserId: string;
  winnerResponseId: string | null;
  chosenByUserId: string | null;
  chosenAt: string | null;
  chosenNote: string | null;
  approvedByUserId: string | null;
  approvedAt: string | null;
  approvalNote: string | null;
  /** Solicitações ao fornecedor (B7) criadas da vencedora. */
  supplierRequestIds: string[] | null;
  /** Quando o Comprador foi avisado de que ninguém respondeu no prazo. */
  emptyNotifiedAt: string | null;
  /**
   * "Necessita amostragem" (dono, 27/11/2026): só marcada pela Wellmix o
   * fornecedor vê e envia a amostra, e a vencedora precisa dela aprovada.
   * Padrão desmarcado; nula nas de antes (ver `quoteNeedsSampling`).
   * "yes"/"no" e não booleano: o banco lê o booleano nulo como falso.
   */
  samplingNeed?: YesNo | null;
  /** A rodada do preço campeão (dono, 23/12/2026); nula antes de começar. */
  round?: QuoteRound | null;
}

/** Um produto da contraproposta com o preço campeão. */
export interface QuoteProposalItem {
  productId: string;
  /** O que ele tinha oferecido (moeda e Incoterm dele). */
  offered: number;
  /** O preço proposto na condição dele; nulo = sem proposta neste produto. */
  unitPrice: number | null;
  /** O preço proposto é o dele mesmo: já entra aceito. */
  own?: boolean;
  decision: "accept" | "reject" | "counter" | null;
  counterPrice: number | null;
}

/** A contraproposta automática a um fornecedor (dono, 23/12/2026). */
export interface QuoteProposal {
  sentAt: string;
  items: QuoteProposalItem[];
  answeredAt: string | null;
  answeredByUserId: string | null;
}

export interface QuoteResponsePrice {
  productId: string;
  unitPrice: number;
  /**
   * Prazo de produção (dias) e pedido mínimo deste produto (dono,
   * 23/11/2026): por produto, dentro da resposta. Ausentes nas respostas
   * antigas, que tinham um só para a cotação (`leadTimeDays` e `moq` da
   * resposta): leia por `quoteProductTerms`.
   */
  leadTimeDays?: number | null;
  moq?: number | null;
}

/*
 * Ficha técnica do par produto × fornecedor (dono, 20/11/2026;
 * docs/PURCHASE_DEMAND.md, "Ficha técnica na cotação"): quem nunca vendeu o
 * produto informa; quem já vendeu confirma ou corrige o que temos, uma vez
 * só (na primeira cotação do par ou na ficha de compra do pedido direto).
 * Não muda o cadastro do produto nem o Sankhya.
 */
/** Como a ficha chegou: informada em branco, confirmada sem mudar ou corrigida. */
export const SUPPLIER_SHEET_KINDS = [
  "declared",
  "confirmed",
  "corrected",
] as const;
export type SupplierSheetKind = (typeof SUPPLIER_SHEET_KINDS)[number];
/** Revisão do Cadastro (só para a ficha corrigida). */
export const SUPPLIER_SHEET_REVIEWS = [
  "pending",
  "accepted",
  "rejected",
] as const;
export type SupplierSheetReview = (typeof SUPPLIER_SHEET_REVIEWS)[number];
export const SUPPLIER_SHEET_SOURCES = ["quote", "purchase_sheet"] as const;
export type SupplierSheetSource = (typeof SUPPLIER_SHEET_SOURCES)[number];

/** Os campos da ficha técnica, nas unidades da ficha de compra. */
export interface SupplierSheetData {
  /** Peças por caixa master. */
  masterBoxQty: number;
  /**
   * Peças por caixa inner (0 = "Sem inner"), como o fornecedor informava até
   * 21/11/2026. Desde então o inner é exigência do cliente, na cotação, e a
   * ficha do par não pergunta: nulo = não perguntado.
   */
  innerBoxQty: number | null;
  /** Medidas da caixa master (cm); nulas quando ele informou só o CBM. */
  boxLengthCm: number | null;
  boxWidthCm: number | null;
  boxHeightCm: number | null;
  /** CBM da caixa master (m³): o informado ou o das medidas, sem arredondar. */
  cbm: number;
  /** Peso líquido por peça (kg). */
  netWeightKg: number;
  /** Peso bruto da caixa master (kg); nulo com "Sem peso" (nunca zero). */
  grossWeightBoxKg: number | null;
  /**
   * "Sem peso" (dono, 21/11/2026): ele declarou que não sabe o peso bruto.
   * Ausente nas fichas antigas (que sempre têm o peso).
   */
  grossWeightUnknown?: boolean;
  /** Os materiais por extenso (em português, separados por " / "). */
  material: string;
  /**
   * Materiais escolhidos no catálogo (`materials`, dono, 21/11/2026). Ausente
   * nas fichas antigas, de texto livre: ficam para o Cadastro revisar.
   */
  materialIds?: string[] | null;
  /** Código do item na fábrica; nulo = "Sem código". */
  factoryItemCode: string | null;
}
/** Os campos comparáveis da ficha (sem as marcas "Sem peso" e os ids dos materiais). */
export type SupplierSheetField = Exclude<
  keyof SupplierSheetData,
  "grossWeightUnknown" | "materialIds"
>;
/** O que tínhamos de cada campo (nulo = não tínhamos). */
export type SupplierSheetBaseline = {
  [K in SupplierSheetField]: SupplierSheetData[K] | null;
};

export interface SupplierProductSheet extends BaseRow {
  productId: string;
  supplierId: string;
  kind: SupplierSheetKind;
  data: SupplierSheetData;
  /** O que tínhamos quando ele confirmou (quem já vendeu); nulo para quem nunca vendeu. */
  baseline: SupplierSheetBaseline | null;
  /** Campos que ele mudou em relação ao que tínhamos. */
  changedFields: SupplierSheetField[] | null;
  /** Já tinha vendido o produto à Wellmix quando informou. */
  soldBefore: boolean;
  source: SupplierSheetSource;
  quoteId: string | null;
  quoteResponseId: string | null;
  orderId: string | null;
  /** Foto na balança que ele enviou (documento). */
  scalePhotoDocumentId: string | null;
  confirmedAt: string;
  confirmedByUserId: string | null;
  /** Nulo = sem revisão (informada ou confirmada sem mudar). */
  review: SupplierSheetReview | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  reviewNote: string | null;
}

/** A ficha técnica e a foto de um produto, como foram na resposta. */
export interface QuoteResponseItem {
  productId: string;
  /** A ficha usada nesta resposta: a enviada agora ou a já confirmada antes. */
  sheet: SupplierSheetData | null;
  /** Enviada agora (informada, confirmada ou corrigida) ou "existing" (de antes). */
  sheetKind: SupplierSheetKind | "existing" | null;
  changedFields: SupplierSheetField[] | null;
  /** Foto na balança enviada nesta cotação (documento). */
  scalePhotoDocumentId: string | null;
  /**
   * Peças por inner exigidas pelo cliente quando ele respondeu (nulo = sem
   * exigência; dono, 21/11/2026). Ausente nas respostas antigas.
   */
  innerRequired?: number | null;
}

export interface PurchaseQuoteResponse extends BaseRow {
  quoteId: string;
  supplierId: string;
  status: QuoteResponseStatus;
  invitedAt: string;
  /** Prazo deste fornecedor (ISO, UTC). */
  dueAt: string;
  prices: QuoteResponsePrice[] | null;
  currency: string | null;
  incoterm: string | null;
  /**
   * Plus charge do EXW, por container (dono, 23/12/2026; nasceu em
   * 23/11/2026 como "Valor do Incoterm"): o que se paga para levar cada
   * container da fábrica ao porto, na moeda da resposta. Nulo nos outros
   * incoterms e nas respostas antigas.
   */
  incotermValue?: number | null;
  leadTimeDays: number | null;
  /** Um ou mais portos de embarque, separados por " / " (dono, 23/11/2026). */
  port: string | null;
  moq: number | null;
  note: string | null;
  answeredAt: string | null;
  answeredByUserId: string | null;
  /** Lembrete antes de vencer, enviado uma vez. */
  reminderSentAt: string | null;
  /**
   * Ficha técnica e foto de cada produto (dono, 20/11/2026). A foto entra
   * antes da resposta (sobe na hora); a ficha, no envio. Nulo nas antigas.
   */
  items?: QuoteResponseItem[] | null;
  /**
   * Negociação dentro da cotação (dono, 22/11/2026; docs/QUOTATION.md): cada
   * resposta enviada, as contrapropostas da Wellmix por produto e a conversa
   * com este fornecedor. Nulo nas antigas (o histórico mostra só a resposta
   * de hoje).
   */
  negotiation?: QuoteNegotiationEvent[] | null;
  /**
   * Amostragem dentro da cotação (dono, 22/11/2026;
   * docs/SUPPLIER_SAMPLING.md): por produto, as fotos e os vídeos da
   * amostra que este fornecedor enviou e a validação da Wellmix. Sem a
   * chave do produto: ainda não começou (ou o fornecedor é conhecido do
   * produto e a amostragem é dispensada).
   */
  sampling?: Record<string, SupplierRequestSampling> | null;
  /** A contraproposta com os preços campeões; `dueAt` é o prazo dela. */
  proposal?: QuoteProposal | null;
}

/** Um passo da negociação de um fornecedor numa cotação de compra. */
export interface QuoteNegotiationEvent {
  id: string;
  at: string;
  /** Resposta do fornecedor, recusa dele, contraproposta da Wellmix ou mensagem. */
  kind: "answer" | "decline" | "proposal" | "message";
  side: "wellmix" | "supplier";
  byUserId: string;
  /** Produto da contraproposta ou da conversa; nulo na resposta (vale para todos). */
  productId?: string | null;
  /** Resposta: o preço de cada produto naquele envio. */
  prices?: QuoteResponsePrice[] | null;
  /** Contraproposta: o preço unitário proposto para o produto. */
  price?: number | null;
  currency?: string | null;
  incoterm?: string | null;
  moq?: number | null;
  leadTimeDays?: number | null;
  port?: string | null;
  text?: string | null;
  /** Mensagem: o anexo (foto, PDF ou Excel), também a imagem colada. */
  documentId?: string | null;
  fileName?: string | null;
  mime?: string | null;
}

/** Fornecedor × linha de produto (quem atende cada linha; docs/PURCHASE_DEMAND.md). */
export interface SupplierLine extends BaseRow {
  supplierId: string;
  lineId: string;
  createdByUserId: string | null;
  /**
   * Quando o vínculo antigo ("Linhas atendidas") virou a família da linha
   * em `party_families` (dono, 18/11/2026; docs/PARTNER_FAMILIES.md). Depois
   * disso, quem manda é a família: desmarcá-la tira o parceiro da cotação.
   * Vazio: ainda não convertido, e o vínculo vale na cotação como antes.
   */
  familyConvertedAt?: string | null;
}

/**
 * Catálogo de materiais (dono, 21/11/2026; Cadastros → Materiais). O
 * fornecedor escolhe daqui o material da ficha técnica na cotação, sem texto
 * livre. Nasce da "Composição" dos produtos do Sankhya (carga sozinha quando
 * vazio) e o Cadastro ajusta: nome nos três idiomas e ativo.
 */
export interface Material extends BaseRow {
  namePt: string;
  nameEn: string;
  nameZh: string;
  /** Nome em português sem acento e minúsculo: busca e não repetir. */
  nameKey: string;
  active: boolean;
  createdByUserId: string | null;
  updatedByUserId: string | null;
  /**
   * Composição do Sankhya (dono, 03/12/2026): o catálogo é a tabela
   * AD_COMPOSICOES (CODIGO, DESCRICAO). `sankhyaCode` é o CODIGO e `name`, a
   * DESCRICAO, o único nome da tela (a tradução automática mostra no idioma
   * de quem vê). Os nomes em pt/en/zh ficam só para a busca e para as linhas
   * de antes. Sem `sankhyaCode`: material da lista inicial ainda não ligado
   * a uma composição do Sankhya.
   */
  sankhyaCode?: string | null;
  name?: string | null;
  /** Última vez que veio do Sankhya. */
  syncedAt?: string | null;
}

/**
 * Preço/kg (USD) do NCM (dono, 28/12/2026; docs/FREIGHT_BOOKING.md, seção 9),
 * dado pelo despachante. Uma linha por NCM; sem valor, foi só pedido.
 */
export interface NcmPrice extends BaseRow {
  /** 8 dígitos, sem pontos. */
  ncm: string;
  pricePerKg: number | null;
  pricedAt: string | null;
  pricedByUserId: string | null;
  /** O despachante foi avisado de que falta. */
  requestedAt: string | null;
}

/**
 * Categoria do grupo (nome do Sankhya; dono, 23/12/2026,
 * docs/PARTNER_FAMILIES.md): o 1º nível da árvore de grupos (TGFGRU), gravada
 * com o código. A tabela se chama `product_families` porque até 23/12/2026
 * ela era a própria Família. A que sumiu do Sankhya fica inativa.
 */
export interface ProductFamilyRow extends BaseRow {
  /** CODGRUPOPROD do grupo do 1º nível no Sankhya (identificador). */
  code: string;
  name: string;
  /** Chave pelo nome ("fm:<NOME>"). */
  nameKey: string | null;
  active: boolean;
  /** Última vez que veio do Sankhya. */
  syncedAt: string | null;
  /**
   * A Família do portal (`families.code`) que agrega esta Categoria do grupo
   * (dono, 23/12/2026), escolhida em /app/registry/family. Nulo = o
   * agrupamento de partida (`familyOfCategoryDefault`, src/lib/families.ts);
   * "-" = não usamos: sem Família e fora das escolhas (`UNUSED_CATEGORY`).
   */
  familyCode?: string | null;
}

/**
 * Manual de identidade visual (dono, 30/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Manuais de identidade visual"): o nível acima dos layouts de embalagem do
 * Sankhya. Existe só no portal; o Marketing cadastra, e a agência abre o
 * arquivo dele no trabalho do produto que usa um dos seus layouts.
 */
export interface IdentityManual extends BaseRow {
  name: string;
  /** O arquivo do manual (PDF), documento interno. */
  documentId?: string | null;
  /**
   * Códigos dos layouts do Sankhya (AD_LAYOUTS) que ele agrega; o que ainda
   * não está lá entra pelo id (`packaging_layouts`).
   */
  layoutCodes?: string[] | null;
  createdByUserId?: string | null;
  updatedByUserId?: string | null;
}

/**
 * Layout de embalagem criado no portal (dono, 02/01/2027;
 * docs/PRODUCT_REGISTRATION.md, "Layout que o Sankhya ainda não tem"): nasce
 * aqui e depois vai ao Sankhya (AD_LAYOUTS), que dá o código. Sem
 * `sankhyaCode`, ainda não está lá, e o manual o agrupa pelo id da linha.
 */
export interface PackagingLayout extends BaseRow {
  name: string;
  /** Endereço do portal que abre o PDF (vai em AD_LAYOUTS.LINK). */
  link?: string | null;
  /** AD_LAYOUTS.CODIGO; nulo = não sincronizado. */
  sankhyaCode?: string | null;
  /** Última tentativa de envio e o motivo da recusa. */
  triedAt?: string | null;
  syncError?: string | null;
  createdByUserId?: string | null;
}

/**
 * Família do portal (dono, 23/12/2026; docs/PARTNER_FAMILIES.md): agrega uma
 * ou mais Categorias do grupo do Sankhya (`product_families`) e é o que a
 * TS, o book, a Pre-order, o cadastro do parceiro e a Solicitação de Container
 * usam. As regras (checklist, certificações, IA, agência e divisão) ficam
 * nela e valem para os produtos dos grupos das categorias dela.
 */
export interface Family extends BaseRow {
  /** Identificador do portal; não muda quando o nome muda. */
  code: string;
  name: string;
  /** Nome em inglês e em chinês (a ficha "Booking Request" vai em inglês). */
  nameEn?: string | null;
  nameZh?: string | null;
  /** JSON: RequirementTemplate[] da Preparação. Nulo = DEFAULT_PREPARATION_REQUIREMENTS. */
  requirements?: RequirementTemplate[] | null;
  /** Certificações obrigatórias (ex.: ["Inmetro"]). */
  requiredCertifications?: string[] | null;
  /** Prompts e regras de IA da família (src/lib/ai/prompts.ts). */
  prompts?: LinePrompts | null;
  /** Agência de arte: os pedidos dos produtos da família a herdam. */
  agencyId?: string | null;
  /** Divisão (Wellmix ou WellKids): define o analista responsável. */
  division?: Division | null;
}

/**
 * Família atendida por um parceiro (Fornecedor, Trading, Supplier ou
 * Factory): quem entra na cotação de compra das linhas da família.
 */
export interface PartyFamily extends BaseRow {
  partyId: string;
  /** Código da Família (`families.code`). */
  familyCode: string;
  createdByUserId: string | null;
}

/*
 * Envio da Estratégia de Compra (dono, 18/11/2026; docs/PURCHASE_DEMAND.md):
 * cada confirmação grava, por produto, a escolha, os destinatários e o que
 * aconteceu com cada um. "Tentar de novo" refaz só quem ficou de fora, sem
 * convidar duas vezes quem já recebeu.
 */
export const STRATEGY_SEND_STATUSES = ["ok", "failures"] as const;
export type StrategySendStatus = (typeof STRATEGY_SEND_STATUSES)[number];
/** Por destinatário: recebeu, já tinha recebido, ficou de fora (pendência) ou deu erro. */
export const STRATEGY_RECIPIENT_STATUSES = [
  "sent",
  "already",
  "blocked",
  "failed",
] as const;
export type StrategyRecipientStatus =
  (typeof STRATEGY_RECIPIENT_STATUSES)[number];

export interface StrategySendRecipient {
  partyId: string;
  status: StrategyRecipientStatus;
  /** Pendências que impedem receber ou responder (códigos, ex.: "no_login"). */
  reasons: string[];
  /** Mensagem do erro (situação "failed"). */
  error: string | null;
  /** Logins avisados no portal. */
  logins: number;
  at: string;
}

/**
 * O bloco da Estratégia de compra que foi para a cotação (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md): o fornecedor, a família e a quantidade de cada
 * produto em cada programação, já ajustadas para os containers. As
 * reposições de origem ficam como estão.
 */
export interface StrategyBlockPlan {
  supplierId: string | null;
  supplierName: string | null;
  familyCode: string | null;
  familyName: string | null;
  items: Array<{
    productId: string;
    quantity: number;
    unit: string;
    schedule: RequestSchedule | null;
  }>;
}

export interface StrategySendLine {
  /** O bloco por fornecedor e família; ausente = a solicitação inteira. */
  plan?: StrategyBlockPlan;
  /** A demanda (encomenda ou reposição): a 1ª da solicitação. */
  demandId: string;
  /**
   * Todas as demandas da solicitação (a estratégia é da solicitação
   * inteira; dono, 18/11/2026). Ausente nos envios de antes: só `demandId`.
   */
  demandIds?: string[];
  productId: string;
  choice: PurchaseDecisionChoice;
  /** Parceiros escolhidos (vazio no pedido direto). */
  recipientIds: string[];
  decisionId: string | null;
  quoteId: string | null;
  /** Erro da linha antes de convidar (ex.: a demanda já foi para outra estratégia). */
  error: string | null;
  recipients: StrategySendRecipient[];
}

export interface PurchaseStrategySend extends BaseRow {
  number: number;
  status: StrategySendStatus;
  lines: StrategySendLine[];
  createdByUserId: string;
  /** Última tentativa: o envio ou o "Tentar de novo". */
  lastRunAt: string;
  runs: number;
}

export interface BookingInvite extends BaseRow {
  number: number;
  groupId: string;
  status: BookingInviteStatus;
  /** Item avaliado e o booking dele (só a Wellmix vê o booking de origem). */
  bookingItemId: string;
  bookingLotId: string;
  /** Cópia do que o parceiro vê: descrição, código, medidas, quantidade e foto. */
  item: Pick<
    BookingItem,
    | "description"
    | "productName"
    | "factoryItemCode"
    | "material"
    | "capacityMl"
    | "lengthCm"
    | "widthCm"
    | "heightCm"
    | "packageType"
    | "colorAssortment"
    | "photoDocumentId"
  > & { quantity: number | null };
  partnerId: string;
  /** O que a Wellmix precisa (o parceiro lê). */
  message: string | null;
  dueAt: string;
  answeredAt: string | null;
  answeredByUserId: string | null;
  /** Booking que o parceiro subiu em resposta. */
  answeredLotId: string | null;
  cancelledAt: string | null;
  createdByUserId: string;
}

export interface SupplierRequest extends BaseRow {
  /**
   * Cópia de teste só do portal (dono, 15/12/2026; docs/PRODUCT_REGISTRATION.md,
   * "Cópia de teste só no portal"): nunca vai ao Sankhya, e será apagada.
   */
  portalOnly?: boolean | null;

  /** Número sequencial (contador `supplier_request_number`). */
  number: number;
  status: SupplierRequestStatus;
  supplierId: string;
  bookingItemId: string;
  bookingLotId: string;
  /** Itens parecidos de outros bookings (só a Wellmix vê). */
  alternativeItemIds: string[] | null;
  item: SupplierRequestItem;
  quantity: number;
  unit: string;
  /** O que a Wellmix precisa no produto (cor, embalagem, ajuste…). */
  needs: string | null;
  /** Busca usada na seleção (para refazer a comparação). */
  searchQuery: string | null;
  /* Resposta do fornecedor */
  supplierCanDo: YesNo | null;
  supplierPrice: number | null;
  supplierCurrency: SheetCurrency | null;
  supplierMoq: number | null;
  supplierLeadTimeDays: number | null;
  /** Modalidade de entrega da resposta (FOB/EXW). */
  supplierIncoterm?: SheetIncoterm | null;
  supplierNote: string | null;
  /**
   * Código do item na trading (o Supplier), informado na resposta da
   * Consulta (dono, 06/12/2026): vai ao "Trading Code" da folha do pedido.
   */
  supplierTradingCode?: string | null;
  respondedAt: string | null;
  respondedByUserId: string | null;
  /* Decisão da Wellmix */
  decidedAt: string | null;
  decidedByUserId: string | null;
  decisionNote: string | null;
  createdByUserId: string;
  /*
   * Produto (depois de aprovada): criado a partir do item ou associado a um
   * que já existia. O criado fica fora da vitrine até ser liberado.
   */
  productId?: string | null;
  productAction?: "created" | "linked" | null;
  productLinkedAt?: string | null;
  productLinkedByUserId?: string | null;
  showcaseReleasedAt?: string | null;
  showcaseReleasedByUserId?: string | null;
  /** Quando o CODPROD do produto foi conferido no Sankhya (nulo: digitado sem conferir). */
  erpCheckedAt?: string | null;
  /** Negociação: contrapropostas, respostas e mensagens, na ordem (opcional: antigas ficam sem). */
  negotiation?: SupplierRequestEvent[] | null;
  /** Quando o aviso de SLA estourado foi enviado (uma vez só). */
  slaNotifiedAt?: string | null;
  /** Pedido de compra em que o produto desta solicitação entrou (docs/PURCHASE_ORDER.md). */
  orderId?: string | null;
  /**
   * Solicitação a que este produto pertence: os produtos abertos juntos para
   * o mesmo fornecedor têm o mesmo `batchId` e o mesmo `number` (uma
   * solicitação só, com vários produtos). Nulo nas antigas.
   */
  batchId?: string | null;
  /**
   * Programação de compra pedida na escolha do grupo: rodadas, peças por
   * rodada e intervalo (docs/PURCHASE_SCHEDULE.md). `quantity` é o total.
   */
  schedule?: RequestSchedule | null;
  /** Variações de cor copiadas da escolha (peças por cor e por data). */
  colorPlan?: ColorPlan | null;
  /** Referências geradas por IA na escolha do grupo (imagens e ficha); o fornecedor vê. */
  aiAssets?: AiReferenceAsset[] | null;
  /**
   * Amostragem (docs/SUPPLIER_SAMPLING.md): depois da aprovação, o
   * responsável pelo booking envia fotos e vídeos de uma amostra do item e a
   * Wellmix valida. Nulo nas aprovadas antes da etapa (lida como pendente).
   */
  sampling?: SupplierRequestSampling | null;
  /**
   * Cotação de compra de onde a solicitação veio (a resposta vencedora) e as
   * demandas (encomendas e reposições) que ela atende (docs/PURCHASE_DEMAND.md).
   */
  quoteResponseId?: string | null;
  demandIds?: string[] | null;
  /**
   * Variação × embalagem da escolha (dono, 26/11/2026): cada combinação é
   * uma cotação. Nulo nas outras (o item como veio do Book).
   */
  variant?: SupplierRequestVariant | null;
  /**
   * Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
   * cadastro do Sankhya preenchido no portal (os campos da tela do Sankhya e
   * da planilha de cadastro) e o último envio. Nulo antes do primeiro
   * rascunho.
   */
  registration?: SupplierRequestRegistration | null;
  /**
   * Trava do Cadastrar produto (dono, 16/12/2026; docs/PRODUCT_REGISTRATION.md,
   * "Trava da Pre-order no cadastro"): o Analista ou Assistente de compras
   * que iniciou o cadastro fica com a Pre-order inteira (o mesmo valor em
   * todos os itens dela) até cadastrar todos os produtos; ele é quem cria o
   * pedido. Nulo: ninguém iniciou (ou a trava foi liberada).
   */
  registrationLock?: RegistrationLock | null;
  /**
   * Conversa com o Gerente de Produto no Cadastrar produto (dono,
   * 30/11/2026): as dúvidas de quem cadastra e as respostas do GP, em ordem.
   * Nulo antes da primeira mensagem.
   */
  registrationChat?: RegistrationChatMessage[] | null;
  /**
   * "Necessita amostragem" (dono, 27/11/2026): só marcada pela Wellmix o
   * fornecedor vê e envia a amostra, e o produto e o pedido de compra
   * esperam a amostra aprovada. Padrão desmarcado; nula nas de antes (ver
   * `samplingRequired` em src/lib/supplier-request-sampling.ts). "yes"/"no"
   * e não booleano: o banco lê o booleano nulo como falso.
   */
  samplingNeed?: YesNo | null;
  /**
   * Rascunho do pedido da consulta (dono, 01/12/2026; docs/INQUIRY_ORDER.md,
   * seção 7): os dados do pedido de importação, os itens marcados e as
   * quantidades, gravados no primeiro produto da consulta até o pedido ser
   * criado. Nulo sem rascunho.
   */
  orderDraft?: InquiryOrderDraft | null;
}

/** O cadastro do produto da cotação aprovada (Cadastrar produto). */
/** Uma mensagem da conversa com o GP no Cadastrar produto. */
export interface RegistrationChatMessage {
  id: string;
  authorUserId: string;
  /** O nome de quem escreveu, como estava na hora. */
  authorName: string;
  body: string;
  at: string;
}

/** Quem está com o cadastro da Pre-order e desde quando. */
export interface RegistrationLock {
  userId: string;
  lockedAt: string;
}

export interface SupplierRequestRegistration {
  /** Valor de cada campo do cadastro (src/lib/product-registration.ts). */
  values: Record<string, string>;
  savedAt: string;
  savedByUserId: string;
  /** Último envio ao Sankhya: feito, com erro ou sem envio (execução desligada ou sem credencial). */
  sendStatus?: "done" | "error" | "off" | null;
  /** O que o Sankhya respondeu (ou por que não foi). */
  sendDetail?: string | null;
  sentAt?: string | null;
  sentByUserId?: string | null;
  /** Campos com valor que não foram ao Sankhya (sem coluna ou fora da lista). */
  skipped?: string[] | null;
  /**
   * Campos fiscais que foram na inclusão pelo NCM (dono, 27/11/2026;
   * src/lib/ncm-fiscal.ts): o NCM, quantos produtos do Sankhya e os valores.
   */
  fiscal?: {
    ncm: string;
    products: number;
    values: Record<string, string>;
  } | null;
  /**
   * Campos do cadastro trocados fora da tela que ainda vão ao Sankhya, só
   * eles, na alteração do produto (dono, 18/12/2026; docs/PRODUCT_REGISTRATION.md,
   * "Campos alterados fora da tela"). O envio limpa a lista.
   */
  pendingFields?: string[] | null;
}

export const SAMPLING_STATUSES = [
  "pending",
  "submitted",
  "approved",
  "rejected",
] as const;
export type SamplingStatus = (typeof SAMPLING_STATUSES)[number];

/** Foto ou vídeo da amostra (documento com `supplierRequestId`). */
export interface SamplingFile {
  documentId: string;
  fileName: string;
  mime: string;
  kind: "photo" | "video";
  /** Rodada em que entrou (a reprovada abre a seguinte). */
  round: number;
  at: string;
  byUserId: string;
}

/** Passo da amostragem: aberta, enviada, aprovada ou reprovada. */
export interface SamplingEvent {
  id: string;
  at: string;
  kind: "open" | "submit" | "approve" | "reject";
  side: "wellmix" | "supplier";
  byUserId: string;
  round: number;
  text?: string | null;
  /** Arquivos enviados na rodada (no "submit"). */
  files?: number | null;
}

export interface SupplierRequestSampling {
  status: SamplingStatus;
  /** Rodada atual (começa em 1; cada reprovação abre outra). */
  round: number;
  openedAt: string;
  files: SamplingFile[];
  history: SamplingEvent[];
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewedByUserId?: string | null;
  /** Aviso de prazo estourado da rodada atual (uma vez só por rodada). */
  lateNotifiedAt?: string | null;
  /**
   * Dispensada (dono, 22/11/2026; docs/SUPPLIER_SAMPLING.md): o fornecedor
   * já vendeu este produto à Wellmix, então não há amostra a enviar. Fica
   * como aprovada, sem arquivos.
   */
  skipped?: boolean | null;
}

/**
 * Grupo resolvido da seleção de itens (docs/SUPPLIER_REQUESTS.md, "Escolha
 * por grupo"): os itens comparados, o que ganhou e a quantidade. Só a
 * Wellmix vê; a solicitação ao fornecedor nasce depois, do ganhador.
 */
export interface SelectionGroup extends BaseRow {
  status: SelectionGroupStatus;
  /** Itens do grupo comparado (o ganhador incluído). */
  itemIds: string[];
  chosenItemId: string;
  /** Peças a pedir do ganhador. */
  quantity: number;
  needs: string | null;
  /** Solicitação ao fornecedor aberta desta escolha. */
  supplierRequestId: string | null;
  requestedAt: string | null;
  createdByUserId: string;
  updatedByUserId: string | null;
  /** Programação de compra: rodadas com peças e intervalo; `quantity` é o total. */
  schedule?: RequestSchedule | null;
  /**
   * Variações de cor do vencedor (docs/PURCHASE_SCHEDULE.md, "Cores"): as
   * cores do Book, as incluídas e as peças de cada cor por data. Nulo = item
   * sem variações (uma linha só).
   */
  colorPlan?: ColorPlan | null;
  /**
   * Prompts de IA da escolha (imagens e ficha para o fornecedor,
   * docs/SUPPLIER_REQUESTS.md "Referências por IA"). Nulo = os padrões das
   * Configurações.
   */
  aiPrompts?: AiReferencePrompts | null;
  /** Arquivos gerados pela IA com os prompts; vão para a solicitação ao abrir. */
  aiAssets?: AiReferenceAsset[] | null;
  /**
   * Embalagens e variações do vencedor (dono, 26/11/2026;
   * docs/SUPPLIER_REQUESTS.md, "Embalagens e variações"): a caixa alterada,
   * as embalagens novas, as variações e as peças de cada combinação
   * (variação × embalagem), que viram uma cotação cada. Nulo nas antigas
   * (valem `colorPlan` e uma cotação só).
   */
  packing?: SelectionPacking | null;
  /** As cotações abertas desta escolha (uma por combinação). */
  supplierRequestIds?: string[] | null;
  /**
   * Book enviado pelo parceiro: as demandas de compra para estoque que a
   * escolha mandou para a Estratégia de compra (uma por combinação).
   */
  demandIds?: string[] | null;
  /**
   * Briefing da arte para a agência (dono, 17/12/2026): escrito pela Wellmix
   * na Seleção, logo abaixo do bloco "Variações" (saiu do passo Embalagem).
   * A agência lê no quadro do briefing do pedido. Nulo = sem briefing.
   */
  artBrief?: string | null;
}

/** Embalagens e variações gravadas na escolha do grupo. */
export interface SelectionPacking {
  /** Qtd/caixa alterada ("Alterar", x1); nula = a do item. */
  carton: number | null;
  /** CBM da caixa alterada (CBM × x1 ÷ x0); nulo sem alteração. */
  cbm: number | null;
  /** Peças de cada embalagem nova (Qtd/Embalagem). */
  packs: number[];
  /** A tabela pai conta como uma opção de embalagem. */
  parentOption: boolean;
  /** Mix de cores: uma imagem por embalagem. */
  mix: boolean;
  /**
   * Variações incluídas: cores do Book e as digitadas, com o preço por peça
   * próprio da variação (dono, 08/12/2026; nulo ou ausente = o do Book).
   */
  variations: Array<{
    label: string;
    custom: boolean;
    price?: number | null;
    /** Pantone da variação (dono, 11/12/2026). */
    pantone?: string | null;
  }>;
  /**
   * Peças no display (dono, 11/12/2026): registradas na Seleção e levadas
   * ao Cadastrar produto (Qtde de peças no display); nulo = sem display.
   */
  display?: number | null;
  /** Cada combinação (SKU): as peças no total e por data e a imagem. */
  lines: SelectionPackingLine[];
  /** As caixas de cada combinação foram digitadas (não é a divisão igual). */
  custom?: boolean;
}

export interface SelectionPackingLine {
  /** "variação|N" (`comboKey`). */
  key: string;
  variation: string | null;
  /** Peças por embalagem (1 = unitária). */
  units: number;
  /** Peças (não embalagens) no total e em cada data. */
  quantity: number;
  rounds: number[];
  /** Arte de exemplo do SKU (documento interno até abrir a cotação). */
  artDocumentId: string | null;
}

/**
 * O SKU de uma cotação nascida das embalagens e variações da escolha: a
 * cópia do item (`item`) já vem em embalagens; aqui fica de onde veio.
 */
export interface SupplierRequestVariant {
  key: string;
  variation: string | null;
  /** Peças por embalagem (1 = unitária). */
  units: number;
  /** Peças por caixa master (a do item ou a alterada). */
  pieceCarton: number | null;
  mix: boolean;
  /** Arte de exemplo do SKU; o fornecedor vê. */
  artDocumentId: string | null;
  selectionGroupId: string | null;
  /*
   * De onde o SKU partiu no Book (dono, 26/11/2026: o fornecedor continua de
   * onde o trabalho parou). Ausentes nas cotações abertas antes: a tela lê o
   * item do Book (`bookingItemId`).
   */
  /** Peças por caixa no Book (x0), antes de "Alterar". */
  bookCarton?: number | null;
  /** CBM da caixa no Book, antes de "Alterar". */
  bookCbm?: number | null;
  /** Preço por peça no Book (na moeda da cópia do item). */
  bookPrice?: number | null;
  /** Pedido mínimo do Book, em peças. */
  bookMoq?: number | null;
  /** Variação digitada na Seleção (não é uma cor do Book). */
  custom?: boolean;
  /**
   * Pantone da variação digitado na Seleção (dono, 11/12/2026): o fornecedor
   * vê ao lado da variação e o Cadastrar produto leva ao campo Pantone.
   */
  pantone?: string | null;
  /** Peças no display, da Seleção (dono, 11/12/2026). */
  display?: number | null;
}

/** Os três prompts das referências por IA (duas imagens e uma ficha). */
export interface AiReferencePrompts {
  product: string;
  detail: string;
  sheet: string;
}
export type AiReferenceKind = keyof AiReferencePrompts;

/** Arquivo gerado pela IA: imagem aproximada do produto ou ficha em texto. */
export interface AiReferenceAsset {
  kind: AiReferenceKind;
  documentId: string;
  /** "api" (OpenAI) ou "mock" (exemplo rotulado, nunca real). */
  mode: "api" | "mock";
  model: string | null;
  at: string;
}

export interface StockReservation extends BaseRow {
  productId: string;
  customerId: string;
  quantity: number;
  unit: string | null;
  status: StockReservationStatus;
  expiresAt: string | null;
  note: string | null;
  createdByUserId: string;
  /** Baixa por venda que usou a reserva. */
  movementId: string | null;
  closedByUserId: string | null;
  closedAt: string | null;
  /** Encomenda do cliente que a reserva atende (reserva na chegada). */
  requestId?: string | null;
}

/** Condição de pagamento (tabela de tipos de negociação do Sankhya, TGFTPV): vale para compra e venda. */
/** Execução de uma regra de processo (Configurações → Processos; docs/PROCESSES.md). */
export interface ProcessEvent extends BaseRow {
  /** Evento (ex.: "request:ORDERED", "stage:SHIPPING:done", "order:invoiced"). */
  event: string;
  requestId: string | null;
  orderId: string | null;
  /** O que a regra pediu: movimentação de estoque e ação no Sankhya. */
  stockAction: string;
  sankhyaAction: string;
  top: number | null;
  /** done = feito; simulated = integração desligada (só registrado); skipped; error. */
  status: "done" | "simulated" | "skipped" | "error";
  detail: string | null;
  /** NUNOTA antes e depois da ação no Sankhya. */
  nunotaBefore: string | null;
  nunotaAfter: string | null;
  createdByUserId: string | null;
  /** Sincronização de cadastro (fase 3): tabela e id do registro do portal. */
  entity?: string | null;
  entityId?: string | null;
}

/**
 * Resumo de um pedido para as telas de visão geral (Control Tower; docs/RESUMOS.md).
 * Uma linha por pedido, com o mesmo id do pedido. É derivado: recalculado a
 * cada gravação ligada ao pedido (por evento) e reconstruído toda noite;
 * apagar a tabela não perde nada.
 */
export interface OrderSummary extends BaseRow {
  orderId: string;
  number: number;
  /** Situação do pedido (a etapa, CLOSED ou CANCELLED). */
  status: string;
  /** Em andamento (nem encerrado nem cancelado). */
  live: boolean;
  /** Formato do resumo (`facts`); outro número = recalcular. */
  version: number;
  /** O que as telas de visão geral leem do pedido (`OrderFacts`, src/lib/services/order-summary.ts). */
  facts: unknown;
  computedAt: string;
  /**
   * Contribuição do pedido para os indicadores da Control Tower (`OrderKpi`,
   * src/lib/services/tower-kpis.ts): em que quadrados e visões ele entra.
   * Lida sozinha (coluna pequena) para somar os indicadores.
   */
  kpi?: unknown;
  /**
   * Pendências da Wellmix do pedido (`StoredTasks`, src/lib/services/order-summary.ts):
   * as das etapas em andamento, prontas, e as de produção, embarque,
   * certificação, artes e "Pagar fornecedor", com o que a leitura usa para
   * saber de quem cada uma é (docs/RESUMOS.md, "Pendências").
   */
  tasks?: unknown;
  /** O pedido tem pendência guardada em `tasks` (a tela de Pendências lê só esses). */
  hasTasks?: boolean;
}

/* ------------------------------------------------------------------------ */
/* Dashboards do parceiro (docs/PARTNER_DASHBOARDS.md)                       */
/* ------------------------------------------------------------------------ */

/** Situação do título na view do Sankhya: baixado, vencido ou a vencer. */
export const SUPPLIER_TITLE_STATUSES = ["paid", "overdue", "open"] as const;
export type SupplierTitleStatus = (typeof SUPPLIER_TITLE_STATUSES)[number];

/**
 * Título financeiro do fornecedor (cópia da VW_AD_FINANCEIRO_FORNECEDOR_WELL,
 * uma linha por NUFIN). Só leitura: quem manda é o Sankhya.
 */
export interface SupplierTitle extends BaseRow {
  nufin: string;
  /** COD_FORNECEDOR: o mesmo da VW_AD_FORNECEDOR_WELL (`parties.sankhyaCode`). */
  supplierCode: string;
  supplierName: string | null;
  /** NUNOTA: o pedido ou a nota do título. */
  nunota: number | null;
  trackId: string | null;
  document: string | null;
  installment: string | null;
  issuedAt: string | null;
  dueDate: string | null;
  paidAt: string | null;
  currency: string | null;
  fxRate: number | null;
  amountBrl: number | null;
  amountCurrency: number | null;
  paidBrl: number | null;
  paidCurrency: number | null;
  openBrl: number | null;
  openCurrency: number | null;
  /** SALDO_COM_FORNECEDOR_BRL: positivo é o que a Wellmix deve a ele. */
  balanceBrl: number | null;
  status: SupplierTitleStatus;
  daysLate: number | null;
  /** PROVISAO = 'S': previsão de um pedido em andamento. */
  provisional: boolean;
  /** O fornecedor deve à Wellmix (título a receber). */
  owed: boolean;
  /** Colunas da view que o portal ainda não usa. */
  extra: Record<string, string | number | null> | null;
  /** Rodada da carga que trouxe a linha (a que não a traz mais, tira). */
  runId: string | null;
  loadedAt: string;
}

/** Resumo pronto dos títulos de um fornecedor (ou de todos: id "all"). */
export interface SupplierTitleSummary extends BaseRow {
  supplierCode: string;
  supplierName: string | null;
  version: number;
  titles: number;
  balanceBrl: number;
  openBrl: number;
  overdueBrl: number;
  forecastBrl: number;
  paidYearBrl: number;
  data: unknown;
  loadedAt: string;
}

/** Estado da carga dos títulos (id "all"). */
export interface SupplierTitleLoad extends BaseRow {
  runId: string | null;
  /** Último NUFIN lido na rodada em andamento; nulo: nenhuma em andamento. */
  cursor: string | null;
  rows: number;
  startedAt: string | null;
  loadedAt: string | null;
  triedAt: string | null;
  error: string | null;
  missingColumns: string[] | null;
}

/** Como o serviço é contado na tabela de preços. */
export const SERVICE_PRICE_UNITS = ["activity", "order"] as const;
export type ServicePriceUnit = (typeof SERVICE_PRICE_UNITS)[number];

/**
 * Preço de um serviço do parceiro. Dimensão vazia vale para qualquer valor;
 * entre as linhas que servem, vence a mais específica.
 */
export interface PartnerServicePrice extends BaseRow {
  /** Papel do parceiro (agency, broker…). */
  role: string;
  partyId: string | null;
  /** Passo do serviço (`bloco/passo`); nulo: todo serviço do papel. */
  step: string | null;
  familyCode: string | null;
  lineId: string | null;
  supplierId: string | null;
  unit: ServicePriceUnit;
  price: number;
  currency: string;
  validFrom: string | null;
  validTo: string | null;
  note: string | null;
  active: boolean;
  createdByUserId: string | null;
}

/**
 * Preço e SLA que a agência cobra por Situação da embalagem
 * (AD_SITUACAOEMB) e Tipo de embalagem (AD_CODTIPOEMB) do Sankhya (dono,
 * 30/12/2026; docs/AGENCY_RATES.md). Uma linha por agência e combinação; sem
 * valor nem SLA, a combinação conta como não preenchida.
 */
export interface AgencyRate extends BaseRow {
  agencyId: string;
  /** Valor de AD_SITUACAOEMB. */
  packageStatus: string;
  /** Código de AD_CODTIPOEMB (AD_TIPOSEMBALAGEM). */
  packageType: string;
  price: number | null;
  currency: string | null;
  /** SLA: tantos serviços (`slaServices`) em tantos minutos (`slaMinutes`). */
  slaServices: number | null;
  slaMinutes: number | null;
  updatedByUserId: string | null;
}

/**
 * Indicadores prontos de uma tela (docs/RESUMOS.md): uma linha por conjunto
 * (ex.: "tower" = os quadrados, etapas, visões gerais e totais da Control
 * Tower), com o id igual à chave. Derivado: refeito a cada gravação que muda
 * os números e quando passa `validUntil` (um prazo vence, o dia vira).
 */
export interface KpiSnapshot extends BaseRow {
  key: string;
  version: number;
  data: unknown;
  /** Até quando os números valem sem recalcular (prazos que vencem, virada do dia). */
  validUntil: string | null;
  computedAt: string;
}

/** Local de estoque (Sankhya TGFLOC; CODLOCAL). */
export interface StockLocation extends BaseRow {
  /** CODLOCAL no Sankhya (único). */
  code: number;
  name: string;
  active: boolean;
  notes: string | null;
  sankhyaCode: string | null;
}

/** Forma de pagamento do cliente (dono, 15/11/2026; docs/CUSTOMER_PAYMENT.md). */
export interface PaymentPlan extends BaseRow {
  name: string;
  installments: PaymentPlanInstallment[];
  /** Precisa de aprovação por alçada; quem responde é `approverUserId`. */
  requiresApproval: boolean;
  approverUserId: string | null;
  /** Juros compostos ao mês das parcelas depois da entrega (%). */
  monthlyInterestPercent: number | null;
  active: boolean;
  sortOrder: number | null;
  updatedByUserId: string | null;
}

export interface PaymentCondition extends BaseRow {
  /** CODTIPVENDA no Sankhya (único). */
  code: number;
  name: string;
  active: boolean;
  notes: string | null;
  /** Veio do Sankhya (carga) ou foi criada no portal. */
  source: "sankhya" | "portal";
  updatedByUserId: string | null;
  /*
   * O que o Sankhya não tem (dono, 03/12/2026; docs/CUSTOMER_PAYMENT.md,
   * seção 9): a parte do portal da condição usada com o cliente. Parcelas
   * pelos marcos do pedido, alçada e juros depois da entrega, como as antigas
   * formas de pagamento (`payment_plans`). A carga do Sankhya não mexe nelas.
   */
  installments?: PaymentPlanInstallment[] | null;
  requiresApproval?: boolean | null;
  approverUserId?: string | null;
  monthlyInterestPercent?: number | null;
  /** Aparece na Nova solicitação (marcada pelo administrador). */
  customerUse?: boolean | null;
  /**
   * "Ativa" escolhida no portal, pelo toggle da lista (dono, 22/12/2026): a
   * carga do Sankhya respeita, e volta a nulo quando o Sankhya concorda.
   */
  activeOverride?: boolean | null;
}

/**
 * Tipo de parceiro administrável (docs/PARTNER_TYPES.md). Dois usos:
 * `builtin` nulo = tipo criado no painel (o parceiro aponta para ele em
 * `parties.partnerTypeId`); `builtin` preenchido = nome novo ou inativação de
 * um tipo de fábrica (agência, despachante...), sem mexer nos cadastros.
 */
/**
 * Área da equipe da Wellmix (Equipe Acessos e Parceiros → Áreas; dono,
 * 16/11/2026): Marketing, Financeiro, Comex... Cada login da equipe pode
 * ficar em uma área (`users.areaId`). Não é o Cargo (o nível, de Analista a
 * Diretor) nem a Função (que libera telas e ações). Não se apaga: desativada,
 * sai das escolhas e continua em quem já está nela.
 */
export interface TeamArea extends BaseRow {
  /** Nome como o administrador cadastrou (a grafia é mantida). */
  name: string;
  active: boolean;
  createdByUserId: string | null;
  updatedByUserId: string | null;
}

/**
 * Cargo da equipe da Wellmix (Equipe Acessos e Parceiros → Cargos; dono,
 * 16/11/2026): Designer Gráfico Sênior, Analista Financeiro Jr... Cada cargo
 * fica em uma área (`team_areas`); a pessoa recebe o cargo
 * (`users.positionId`) e a área vem junto. Não se apaga: desativado, sai das
 * escolhas e continua em quem já está nele.
 */
export interface TeamPosition extends BaseRow {
  /** Nome como o administrador cadastrou (a grafia é mantida). */
  name: string;
  /** Área do cargo; nulo = sem área (a área da pessoa é escolhida à mão). */
  areaId: string | null;
  active: boolean;
  /**
   * Funções padrão do cargo, escolhidas pelo administrador em Equipe →
   * Cargos (dono, 21/12/2026). Nulo = a regra pelo nome (`suggestFromPosition`).
   * Só sugere: entra na pessoa pelo "Aplicar sugestão" ou pela importação.
   */
  functions?: string[] | null;
  createdByUserId: string | null;
  updatedByUserId: string | null;
}

/** Situação de quem aguarda e-mail (Equipe → "Aguardando e-mail"). */
export const TEAM_PENDING_STATUSES = ["waiting", "created", "removed"] as const;
export type TeamPendingStatus = (typeof TEAM_PENDING_STATUSES)[number];

/**
 * Pessoa da equipe aguardando e-mail (Equipe → "Aguardando e-mail"; dono,
 * 17/11/2026): veio da planilha sem e-mail. O cargo, a área, as funções e o
 * nível sugeridos ficam guardados até o administrador pôr o e-mail e criar o
 * login. Não se apaga: criado ou tirado da lista, fica o registro.
 */
export interface TeamPending extends BaseRow {
  name: string;
  status: TeamPendingStatus;
  positionId: string | null;
  areaId: string | null;
  jobLevel: JobLevel | null;
  functions: string[] | null;
  /** O "a conferir" que o login vai ter. */
  reviewNote: string | null;
  /** De onde veio (ex.: "Importação da planilha, linha 27"). */
  source: string | null;
  /** O login criado depois (situação "created"). */
  userId: string | null;
  createdByUserId: string | null;
  updatedByUserId: string | null;
}

export interface PartnerType extends BaseRow {
  /** Identificador estável (não muda ao renomear). */
  key: string;
  /** Tipo de fábrica a que esta linha se refere; nulo nos criados no painel. */
  builtin: string | null;
  name: string;
  nameEn: string | null;
  nameZh: string | null;
  description: string | null;
  active: boolean;
  /**
   * Classe de login dos usuários deste tipo (só nos criados no painel):
   * "supplier" = entra como o Fornecedor entra; nulo = cadastro sem login.
   */
  loginClass?: string | null;
  createdByUserId: string | null;
  updatedByUserId: string | null;
}

/*
 * Acordos comerciais e comissões (docs/COMMISSIONS.md). As regras do cálculo
 * (componentes, eventos) estão em src/lib/commission.ts.
 */
export const COMMISSION_AGREEMENT_STATUSES = [
  "draft",
  "active",
  "suspended",
  "ended",
] as const;
export type CommissionAgreementStatus =
  (typeof COMMISSION_AGREEMENT_STATUSES)[number];

export const COMMISSION_ENTRY_STATUSES = [
  "estimated",
  "eligible",
  "approved",
  "partially_paid",
  "paid",
  "reversed",
] as const;
export type CommissionEntryStatus = (typeof COMMISSION_ENTRY_STATUSES)[number];

/** Uma versão de um acordo comercial (as versões do mesmo acordo têm o mesmo rootId). */
export interface CommissionAgreement extends BaseRow {
  number: number;
  rootId: string;
  version: number;
  name: string;
  status: CommissionAgreementStatus;
  category: string;
  priority: number;
  beneficiaryPartyId: string | null;
  /** Tipo de parceiro beneficiário (valor do catálogo: "carrier", "custom:<id>"...). */
  beneficiaryType: string | null;
  /** { customerIds, supplierIds, lineIds } */
  scope: unknown;
  /** Vigência, AAAA-MM-DD. */
  validFrom: string | null;
  validTo: string | null;
  currency: string;
  generateOn: string;
  releaseOn: string;
  releaseMode: string;
  dueDays: number;
  /** CommissionComponent[] */
  components: unknown;
  notes: string | null;
  createdByUserId: string | null;
  activatedAt: string | null;
  activatedByUserId: string | null;
}

/** Lançamento de comissão: a apuração de um acordo num pedido para um beneficiário, ou um ajuste dela. */
export interface CommissionEntry extends BaseRow {
  /** Único: pedido + acordo + beneficiário (o mesmo evento não gera dois). */
  key: string;
  kind: "accrual" | "adjustment";
  originalEntryId: string | null;
  orderId: string;
  beneficiaryPartyId: string;
  agreementId: string;
  rootId: string;
  version: number;
  category: string;
  currency: string;
  amount: number;
  /** Parte liberada para pagamento. */
  released: number;
  paidAmount: number;
  status: CommissionEntryStatus;
  /** Data usada para escolher a versão do acordo. */
  referenceDate: string;
  eligibleAt: string | null;
  dueAt: string | null;
  approvedAt: string | null;
  approvedByUserId: string | null;
  /** Memória de cálculo: linhas, substituídas, pendências. */
  memory: unknown;
  note: string | null;
}

/** Liquidação: um pagamento ao beneficiário, ligado a um ou vários lançamentos. */
export interface CommissionPayment extends BaseRow {
  number: number;
  beneficiaryPartyId: string;
  amount: number;
  currency: string;
  paidAt: string;
  reference: string | null;
  documentId: string | null;
  note: string | null;
  /** [{ entryId, amount }] */
  allocations: unknown;
  createdByUserId: string | null;
}

/** Fato confirmado à mão num pedido (sem evento integrado), com a justificativa. */
export interface CommissionEvent extends BaseRow {
  orderId: string;
  event: string;
  note: string;
  documentId: string | null;
  createdByUserId: string | null;
}

export const ORDER_MILESTONE_STATUSES = ["active", "blocked", "done"] as const;
export type OrderMilestoneStatus = (typeof ORDER_MILESTONE_STATUSES)[number];

/**
 * Um marco de um pedido (fase 5b, docs/MILESTONES.md "Fase 5"): a linha nasce
 * quando o marco abre pela primeira vez (ou já concluído, na migração) e
 * guarda início, prazo, conclusão e lembrete, como as etapas. Em sombra:
 * gravada por `syncMilestones` sem avisos nem eventos; nada lê ainda (5c).
 */
export interface OrderMilestone extends BaseRow {
  orderId: string;
  /** Chave do marco (`MILESTONE_KEYS`, src/lib/milestones.ts). */
  key: string;
  status: OrderMilestoneStatus;
  startedAt: string | null;
  dueAt: string | null;
  completedAt: string | null;
  reminderSentAt: string | null;
  blockReason: string | null;
  /** Pedido do histórico do Sankhya em espera (ver Stage.held). */
  held?: boolean | null;
}

export interface Tables {
  commission_agreements: CommissionAgreement;
  commission_entries: CommissionEntry;
  commission_payments: CommissionPayment;
  commission_events: CommissionEvent;
  partner_types: PartnerType;
  team_areas: TeamArea;
  team_positions: TeamPosition;
  team_pending: TeamPending;
  users: User;
  parties: Party;
  product_lines: ProductLine;
  products: Product;
  requests: Request;
  orders: Order;
  order_items: OrderItem;
  stages: Stage;
  requirements: Requirement;
  order_milestones: OrderMilestone;
  documents: Document;
  payments: Payment;
  notifications: Notification;
  audit_log: AuditEntry;
  penalties: Penalty;
  settings: Setting;
  counters: Counter;
  supplier_visits: SupplierVisit;
  sourcing_items: SourcingItem;
  product_photos: ProductPhoto;
  measurements: Measurement;
  purchase_snapshots: PurchaseSnapshot;
  purchase_schedules: PurchaseSchedule;
  containers: Container;
  container_items: ContainerItem;
  acknowledgements: Acknowledgement;
  review_items: ReviewItem;
  inspection_results: InspectionResultRow;
  import_batches: ImportBatch;
  tax_classifications: TaxClassification;
  certifications: Certification;
  after_sales: AfterSales;
  ai_suggestions: AiSuggestion;
  marketing_kits: MarketingKit;
  purchase_sheets: PurchaseSheet;
  freight_quotes: FreightQuote;
  product_suppliers: ProductSupplier;
  sheet_readings: SheetReading;
  manufacturer_cards: ManufacturerCard;
  cart_items: CartItem;
  request_drafts: RequestDraft;
  form_drafts: FormDraft;
  suggestions: Suggestion;
  text_translations: TextTranslation;
  project_docs: ProjectDoc;
  customer_groups: CustomerGroup;
  economic_group_shares: EconomicGroupShare;
  delivery_round_shares: DeliveryRoundShare;
  customer_attendances: CustomerAttendance;
  trade_activities: TradeActivity;
  customer_sales_monthly: CustomerSaleMonth;
  customer_sales_loads: CustomerSalesLoad;
  supplier_titles: SupplierTitle;
  supplier_title_summaries: SupplierTitleSummary;
  supplier_title_loads: SupplierTitleLoad;
  partner_service_prices: PartnerServicePrice;
  agency_rates: AgencyRate;
  agency_reviews: AgencyReview;
  sankhya_stage_rows: SankhyaStageRow;
  sankhya_projection: SankhyaProjectionRow;
  freight_tariffs: FreightTariff;
  product_variants: ProductVariant;
  conversations: Conversation;
  conversation_topics: ConversationTopic;
  messages: Message;
  message_reads: MessageRead;
  production_tracks: ProductionTrack;
  sku_inspections: SkuInspection;
  inspection_sheets: InspectionSheet;
  order_shipping: OrderShipping;
  party_addresses: PartyAddress;
  party_contacts: PartyContact;
  shipping_docs: ShippingDoc;
  real_media: RealMedia;
  showroom_receipts: ShowroomReceipt;
  sales_offers: SalesOffer;
  sales_orders: SalesOrder;
  sales_returns: SalesReturn;
  divergence_lots: DivergenceLot;
  import_steps: ImportStep;
  receivings: Receiving;
  art_issues: ArtIssue;
  cert_appointments: CertAppointment;
  cert_memorials: CertMemorial;
  stock_movements: StockMovement;
  stock_counts: StockCount;
  stock_count_items: StockCountItem;
  stock_reservations: StockReservation;
  booking_lots: BookingLot;
  booking_items: BookingItem;
  booking_locks: BookingLock;
  agency_locks: AgencyLock;
  commercial_photo_requests: CommercialPhotoRequest;
  freight_bookings: FreightBooking;
  freight_advances: FreightAdvance;
  booking_batches: BookingBatch;
  factory_authorizations: FactoryAuthorization;
  video_watches: VideoWatch;
  supplier_requests: SupplierRequest;
  booking_invites: BookingInvite;
  booking_gp_offers: BookingGpOffer;
  purchase_decisions: PurchaseDecision;
  purchase_strategy_sends: PurchaseStrategySend;
  purchase_quotes: PurchaseQuote;
  purchase_quote_responses: PurchaseQuoteResponse;
  supplier_product_sheets: SupplierProductSheet;
  supplier_lines: SupplierLine;
  materials: Material;
  product_families: ProductFamilyRow;
  ncm_prices: NcmPrice;
  families: Family;
  identity_manuals: IdentityManual;
  packaging_layouts: PackagingLayout;
  party_families: PartyFamily;
  selection_groups: SelectionGroup;
  payment_conditions: PaymentCondition;
  payment_plans: PaymentPlan;
  stock_locations: StockLocation;
  process_events: ProcessEvent;
  order_summaries: OrderSummary;
  kpi_snapshots: KpiSnapshot;
  training_progress: TrainingProgress;
  step_touches: StepTouch;
  product_chat_messages: ProductChatMessage;
}
export type TableName = keyof Tables;

/* ------------------------------------------------------------------------ */
/* Definição de colunas (para o banco e validação básica)                   */
/* ------------------------------------------------------------------------ */

/** json = JSON em coluna de texto (64 KB); json_large = JSON em longtext (planilhas importadas). */
export type ColumnType =
  | "string"
  | "text"
  | "int"
  | "float"
  | "bool"
  | "datetime"
  | "json"
  | "json_large";

export interface ColumnDef {
  type: ColumnType;
  size?: number;
  required?: boolean;
  enum?: readonly string[];
}

export interface IndexDef {
  key: string;
  type: "key" | "unique";
  columns: string[];
  /** Índice parcial (Postgres): a condição SQL. */
  where?: string;
}

export interface TableDef {
  label: string;
  columns: Record<string, ColumnDef>;
  indexes?: IndexDef[];
}

const id = (required = true): ColumnDef => ({
  type: "string",
  size: 36,
  required,
});
const str = (size: number, required = false): ColumnDef => ({
  type: "string",
  size,
  required,
});
const text = (required = false): ColumnDef => ({ type: "text", required });
const json = (): ColumnDef => ({ type: "json" });
const jsonLarge = (): ColumnDef => ({ type: "json_large" });
const int = (required = false): ColumnDef => ({ type: "int", required });
const float = (required = false): ColumnDef => ({ type: "float", required });
const bool = (): ColumnDef => ({ type: "bool" });
const datetime = (required = false): ColumnDef => ({
  type: "datetime",
  required,
});
/**
 * Enum obrigatório por padrão (status, tipo, papel). ATENÇÃO: coluna acrescentada
 * a uma tabela que já existe em produção tem de ser opcional (`enumOf(X, false)`):
 * as linhas antigas
 * não têm o valor dela (o teste schema-optional-columns confere).
 */
const enumOf = (values: readonly string[], required = true): ColumnDef => ({
  type: "string",
  size: 40,
  required,
  enum: values,
});

export const TABLES: Record<TableName, TableDef> = {
  users: {
    label: "Usuários",
    columns: {
      email: str(254, true),
      name: str(120, true),
      role: enumOf(ROLES),
      partyId: id(false),
      locale: enumOf(LOCALES),
      passwordHash: str(255),
      active: bool(),
      importerId: id(false),
      jobLevel: enumOf(JOB_LEVELS, false),
      managerUserId: id(false),
      division: enumOf(DIVISIONS, false),
      areaId: id(false),
      positionId: id(false),
      reviewNote: str(500),
      functions: json(),
      screens: json(),
      mustChangePassword: bool(),
      screenExceptions: json(),
      loginSuspended: bool(),
      artValidator: bool(),
      viewOnly: bool(),
      sellerCode: str(20),
    },
    indexes: [
      { key: "email_unique", type: "unique", columns: ["email"] },
      { key: "by_manager", type: "key", columns: ["managerUserId"] },
    ],
  },
  parties: {
    label: "Parceiros",
    columns: {
      type: enumOf(PARTY_TYPES),
      partnerTypeId: id(false),
      name: str(160, true),
      country: str(60),
      email: str(254),
      phone: str(40),
      taxId: str(40),
      notes: text(),
      active: bool(),
      city: str(80),
      address: str(255),
      contactName: str(120),
      wechat: str(80),
      operationMode: enumOf(OPERATION_MODES, false),
      radar: enumOf(RADAR_STATUSES, false),
      radarNotes: text(),
      importerId: id(false),
      bankBeneficiary: str(160),
      bankName: str(160),
      bankAccount: str(80),
      bankSwift: str(20),
      bankAddress: str(255),
      storeNumber: str(60),
      paymentTerms: json(),
      paymentTermsNote: text(),
      ownerUserId: id(false),
      rcaCode: str(20),
      rcaPortal: json(),
      sankhyaCode: str(40),
      sankhyaSyncedAt: datetime(),
      legalName: str(160),
      stateRegistration: str(30),
      personType: str(2),
      sankhyaRefs: json(),
      customerContacts: json(),
      customerContactsUpdatedAt: datetime(),
      customerContactsUpdatedByUserId: id(false),
      customerGroupId: id(false),
      // Grupo econômico do Sankhya (VW_AD_CLIENTE_WELL; 18/11/2026).
      economicGroupCode: str(20),
      economicGroupName: str(160),
      matrixCode: str(20),
      sankhyaCustomer: json(),
      sankhyaCustomerAt: datetime(),
      // Linha da VW_AD_FORNECEDOR_WELL (20/11/2026).
      sankhyaSupplier: json(),
      sankhyaSupplierAt: datetime(),
    },
    indexes: [
      { key: "by_type", type: "key", columns: ["type"] },
      { key: "by_owner", type: "key", columns: ["ownerUserId"] },
      { key: "by_sankhya", type: "key", columns: ["sankhyaCode"] },
      { key: "by_customer_group", type: "key", columns: ["customerGroupId"] },
      {
        key: "by_economic_group",
        type: "key",
        columns: ["economicGroupCode"],
      },
    ],
  },
  product_lines: {
    label: "Linhas de produto",
    columns: {
      name: str(120, true),
      manualDocumentId: id(false),
      requirements: json(),
      active: bool(),
      requiredCertifications: json(),
      prompts: json(),
      division: enumOf(DIVISIONS, false),
      sankhyaCode: str(40),
      agencyId: id(false),
      familyCode: str(40),
    },
    indexes: [
      { key: "by_sankhya", type: "key", columns: ["sankhyaCode"] },
      { key: "by_family", type: "key", columns: ["familyCode"] },
    ],
  },
  products: {
    label: "Produtos",
    columns: {
      portalOnly: bool(),
      lineId: id(),
      name: str(160, true),
      sku: str(60),
      specification: text(),
      active: bool(),
      supplierId: id(false),
      supplierSku: str(60),
      category: str(80),
      material: str(120),
      color: str(60),
      pantone: str(40),
      colorPantones: json(),
      packageLayoutCode: str(40),
      packageLayoutName: str(120),
      moq: int(),
      price: float(),
      currency: str(3),
      masterBoxQty: int(),
      innerBoxQty: int(),
      netWeightKg: float(),
      grossWeightKg: float(),
      widthCm: float(),
      heightCm: float(),
      lengthCm: float(),
      boxLengthCm: float(),
      boxWidthCm: float(),
      boxHeightCm: float(),
      cbm: float(),
      notes: text(),
      notesToEcommerce: bool(),
      source: enumOf(PRODUCT_SOURCES, false),
      negotiatedAt: datetime(),
      sourcingItemId: id(false),
      primaryPhotoDocumentId: id(false),
      ncm: str(10),
      priceTiers: json(),
      sankhyaRefs: json(),
      brand: str(80),
      minStock: float(),
      sankhyaCode: str(40),
      ean: str(20),
      packLengthCm: float(),
      packWidthCm: float(),
      packHeightCm: float(),
      innerBoxLengthCm: float(),
      innerBoxWidthCm: float(),
      innerBoxHeightCm: float(),
      dun14Master: str(20),
      importLicense: enumOf(IMPORT_LICENSES, false),
      pricePerKg: float(),
      pricePerKgAt: datetime(),
      pricePerKgByUserId: id(false),
      dun14Inner: str(20),
      masterGrossWeightKg: float(),
      masterNetWeightKg: float(),
      sankhyaSyncedAt: datetime(),
      sankhyaImages: json(),
      approvalStatus: enumOf(PRODUCT_APPROVAL_STATUSES, false),
      approvalRequestedByUserId: id(false),
      approvalRequestedAt: datetime(),
      approvalDecidedByUserId: id(false),
      approvalDecidedAt: datetime(),
      approvalNote: str(1000),
    },
    indexes: [
      { key: "by_sankhya", type: "key", columns: ["sankhyaCode"] },
      { key: "by_line", type: "key", columns: ["lineId"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      // Só os que passaram pela aprovação (os outros ficam com nulo).
      {
        key: "by_approval",
        type: "key",
        columns: ["approvalStatus"],
        where: `"approvalStatus" is not null`,
      },
    ],
  },
  requests: {
    label: "Solicitações",
    columns: {
      customerId: id(),
      createdByUserId: id(),
      productId: id(false),
      productName: str(160, true),
      description: text(true),
      specification: text(),
      quantity: float(true),
      unit: str(20, true),
      deadline: datetime(),
      status: enumOf(REQUEST_STATUSES),
      orderId: id(false),
      sellPrice: float(),
      sellCurrency: str(3),
      downPaymentAmount: float(),
      notes: text(),
      origin: enumOf(REQUEST_ORIGINS, false),
      sourceOrderId: id(false),
      requestedForUserId: id(false),
      ncm: str(10),
      ncmSource: enumOf(REQUEST_NCM_SOURCES, false),
      ncmConfirmedByUserId: id(false),
      ncmConfirmedAt: datetime(),
      ncmSuggestions: json(),
      groupId: id(false),
      schedule: json(),
      number: int(),
      variantId: id(false),
      variant: json(),
      ownerUserId: id(false),
      // Etapa "Proposta ao cliente" (opcionais; só gravados na aprovação).
      sankhyaCode: str(40),
      // Compra por demanda (docs/PURCHASE_DEMAND.md): porta e data desejada.
      channel: enumOf(DEMAND_CHANNELS, false),
      desiredAt: datetime(),
      purchaseDecisionId: id(false),
      orderTerms: json(),
      // Enviada para a cotação (Encomendas; dono, 18/11/2026).
      strategySentAt: datetime(),
      strategySentByUserId: id(false),
      // Previsão de venda gravada no envio (totais de Encomendas, 18/11/2026).
      priceForecast: json(),
      // Quantidades por empresa do grupo econômico (18/11/2026).
      companyAllocations: json(),
      sentForm: json(),
      // Caixa inner exigida pelo cliente (21/11/2026).
      innerRequirement: json(),
      bookingSource: json(),
      wantedPhotoId: id(false),
      // Pre-order 1100 do Sankhya (reposição; dono, 11/12/2026).
      preOrder: json(),
    },
    indexes: [
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_origin", type: "key", columns: ["origin"] },
      { key: "by_group", type: "key", columns: ["groupId"] },
      { key: "by_number", type: "key", columns: ["number"] },
      { key: "by_owner", type: "key", columns: ["ownerUserId"] },
    ],
  },
  orders: {
    label: "Pedidos",
    columns: {
      portalOnly: bool(),
      number: int(true),
      requestId: id(false),
      customerId: id(),
      supplierId: id(),
      lineId: id(false),
      status: enumOf(ORDER_STATUSES),
      currentStageId: id(false),
      fobTotal: float(),
      fobCurrency: str(3),
      sellPrice: float(),
      sellCurrency: str(3),
      saleFormat: str(10),
      erpSyncStatus: enumOf(ERP_SYNC_STATUSES, false),
      erpNumber: str(60),
      agencyId: id(false),
      brokerId: id(false),
      shippingLineId: id(false),
      carrierId: id(false),
      comexId: id(false),
      logisticsId: id(false),
      ocpId: id(false),
      marketingAgencyId: id(false),
      pausedAt: datetime(),
      pauseReason: str(40),
      arrivalPort: str(10),
      designerUserId: id(false),
      artBrief: json(),
      closedAt: datetime(),
      notes: text(),
      operationMode: enumOf(OPERATION_MODES, false),
      requestedByUserId: id(false),
      cancelledAt: datetime(),
      cancelledByUserId: id(false),
      cancelReason: enumOf(ORDER_CANCEL_REASONS, false),
      cancelNote: text(),
      cancelSettlement: text(),
      cancelStageKey: enumOf(STAGE_KEYS, false),
      cancelRequestStatus: enumOf(CANCEL_REQUEST_STATUSES, false),
      cancelRequestedAt: datetime(),
      cancelRequestedByUserId: id(false),
      cancelRequestReason: text(),
      cancelRequestResponse: text(),
      supplierPaymentTerms: json(),
      ownerUserId: id(false),
      sankhyaCode: str(40),
      invoicedAt: datetime(),
      invoicedByUserId: id(false),
      sankhyaSyncedAt: datetime(),
      incoterm: str(10),
      paymentConditionId: id(false),
      flow: enumOf(["supplier_request"], false),
      fxRate: float(),
      sankhyaRefs: json(),
      purchaseRounds: jsonLarge(),
      demandIds: json(),
      parentOrderId: id(false),
      roundIndex: int(),
      sampleOrder: bool(),
      sampleIndex: int(),
      sampleUrgent: bool(),
      sampleEtd: str(10),
      sampleReleasedAt: datetime(),
      splitOfOrderId: id(false),
      inspectionPart: int(),
      inspectionLabel: str(10),
      splitDoneAt: datetime(),
      samplesApart: bool(),
      held: bool(),
      milestoneKey: str(40),
      cancelMilestoneKey: str(40),
      customerPaymentPlan: json(),
      paymentPlanStatus: enumOf(PAYMENT_PLAN_STATUSES, false),
      customerCharges: jsonLarge(),
      chargeNotices: json(),
      sellerUserId: id(false),
      // Pedido de compra lido do Sankhya (docs/SANKHYA_INTEGRACAO.md, 4.3).
      sankhyaChain: json(),
      sankhyaChangedAt: datetime(),
      sankhyaQuality: str(40),
      sankhyaInspectedAt: datetime(),
      sankhyaReceipt: str(40),
      sankhyaReceivedAt: datetime(),
      customsChannel: str(20),
      sankhyaImportProcesses: int(),
      shipmentState: enumOf(SHIPMENT_STATES, false),
      sankhyaSituation: enumOf(SANKHYA_ORDER_SITUATIONS, false),
      sankhyaTrackId: str(20),
      importTerms: json(),
    },
    indexes: [
      // A inspeção leva o número do pedido dela (dono, 23/12/2026).
      {
        key: "number_order_unique",
        type: "unique",
        columns: ["number"],
        where: `"splitOfOrderId" is null`,
      },
      {
        key: "inspection_part_unique",
        type: "unique",
        columns: ["splitOfOrderId", "inspectionPart"],
        where: `"splitOfOrderId" is not null`,
      },
      { key: "by_payment_plan", type: "key", columns: ["paymentPlanStatus"] },
      {
        key: "live_by_status",
        type: "key",
        columns: ["status"],
        where: `"held" is null`,
      },
      { key: "by_parent", type: "key", columns: ["parentOrderId"] },
      { key: "by_sankhya", type: "key", columns: ["sankhyaCode"] },
      { key: "by_sankhya_track", type: "key", columns: ["sankhyaTrackId"] },
      { key: "by_owner", type: "key", columns: ["ownerUserId"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  order_items: {
    label: "Itens de pedido",
    columns: {
      orderId: id(),
      productId: id(false),
      name: str(160, true),
      quantity: float(true),
      unit: str(20, true),
      unitPrice: float(),
      sellUnitPrice: float(),
      saleQuote: json(),
      variantId: id(false),
      variant: json(),
      commercialPhotoIds: json(),
      colors: json(),
      sankhyaCode: str(40),
      sankhyaRefs: json(),
      shippedQty: float(),
      receivedQty: float(),
      pendingQty: float(),
      sourceItemId: id(false),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  // LEGADO (fase 5e): registro das etapas antigas; sai na fase 5f.
  stages: {
    label: "Etapas",
    columns: {
      orderId: id(),
      key: enumOf(STAGE_KEYS),
      sequence: int(true),
      status: enumOf(STAGE_STATUSES),
      responsibleRole: enumOf(ROLES),
      responsiblePartyId: id(false),
      dueAt: datetime(),
      startedAt: datetime(),
      completedAt: datetime(),
      percent: int(true),
      reminderSentAt: datetime(),
      blockReason: text(),
      held: bool(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_status", type: "key", columns: ["status"] },
      {
        key: "live_by_status",
        type: "key",
        columns: ["status"],
        where: `"held" is not true`,
      },
    ],
  },
  requirements: {
    label: "Requisitos",
    columns: {
      orderId: id(),
      stageId: id(),
      key: str(60, true),
      label: str(160, true),
      type: enumOf(REQUIREMENT_TYPES),
      required: bool(),
      role: enumOf(ROLES),
      status: enumOf(REQUIREMENT_STATUSES),
      value: text(),
      documentId: id(false),
      submittedByUserId: id(false),
      submittedAt: datetime(),
      note: text(),
      held: bool(),
      step: str(60),
      milestoneKey: str(40),
    },
    indexes: [
      { key: "by_stage", type: "key", columns: ["stageId"] },
      {
        key: "by_order_milestone",
        type: "key",
        columns: ["orderId", "milestoneKey"],
      },
      { key: "by_order", type: "key", columns: ["orderId"] },
      {
        key: "live_by_status",
        type: "key",
        columns: ["status"],
        where: `"held" is not true`,
      },
      {
        key: "live_by_key",
        type: "key",
        columns: ["key"],
        where: `"held" is not true`,
      },
    ],
  },
  order_milestones: {
    label: "Marcos do pedido (fase 5; gravado em sombra)",
    columns: {
      orderId: id(),
      key: str(40, true),
      status: enumOf(ORDER_MILESTONE_STATUSES),
      startedAt: datetime(),
      dueAt: datetime(),
      completedAt: datetime(),
      reminderSentAt: datetime(),
      blockReason: text(),
      held: bool(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "order_key_unique", type: "unique", columns: ["orderId", "key"] },
      {
        key: "live_by_status",
        type: "key",
        columns: ["status"],
        where: `"held" is not true`,
      },
    ],
  },
  documents: {
    label: "Documentos",
    columns: {
      orderId: id(false),
      requestId: id(false),
      requirementId: id(false),
      type: enumOf(DOCUMENT_TYPES),
      name: str(255, true),
      mime: str(120, true),
      size: int(true),
      storageKey: str(255, true),
      version: int(true),
      previousDocumentId: id(false),
      uploadedByUserId: id(),
      visibility: enumOf(VISIBILITIES),
      productId: id(false),
      sourcingItemId: id(false),
      kitId: id(false),
      imageHash: str(32),
      conversationTopicId: id(false),
      supplierRequestId: id(false),
      thumbKey: str(255),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_request", type: "key", columns: ["requestId"] },
      { key: "by_product", type: "key", columns: ["productId"] },
    ],
  },
  payments: {
    label: "Pagamentos",
    columns: {
      orderId: id(false),
      requestId: id(false),
      direction: enumOf(PAYMENT_DIRECTIONS),
      amount: float(true),
      currency: str(3, true),
      fxRate: float(),
      method: str(60),
      status: enumOf(PAYMENT_STATUSES),
      proofDocumentId: id(false),
      registeredByUserId: id(),
      confirmedByUserId: id(false),
      confirmedAt: datetime(),
      note: text(),
      kitId: id(false),
      sankhyaCode: str(40),
      sankhyaRefs: json(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_request", type: "key", columns: ["requestId"] },
      { key: "by_sankhya", type: "key", columns: ["sankhyaCode"] },
    ],
  },
  notifications: {
    label: "Notificações",
    columns: {
      userId: id(false),
      partyId: id(false),
      role: enumOf(ROLES, false),
      channel: enumOf(NOTIFICATION_CHANNELS),
      subject: str(200, true),
      body: text(true),
      link: str(255),
      status: enumOf(["sent", "mock", "failed"]),
      readAt: datetime(),
      kind: enumOf(NOTIFICATION_KINDS, false),
      actor: str(40),
    },
    indexes: [
      { key: "by_user", type: "key", columns: ["userId"] },
      // Sino do cabeçalho (todas as telas): as últimas do usuário no app.
      {
        key: "by_user_channel_created",
        type: "key",
        columns: ["userId", "channel", "createdAt"],
      },
    ],
  },
  audit_log: {
    label: "Auditoria",
    columns: {
      userId: id(false),
      action: str(60, true),
      entity: str(40, true),
      entityId: str(36, true),
      summary: str(255, true),
      before: json(),
      after: json(),
    },
    indexes: [
      { key: "by_entity", type: "key", columns: ["entity", "entityId"] },
    ],
  },
  penalties: {
    label: "Multas",
    columns: {
      orderId: id(),
      responsiblePartyId: id(false),
      reason: text(true),
      amount: float(true),
      currency: str(3, true),
      evidenceDocumentId: id(false),
      status: enumOf(PENALTY_STATUSES),
      createdByUserId: id(),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  settings: {
    label: "Configurações",
    columns: {
      key: str(60, true),
      value: json(),
    },
    indexes: [{ key: "key_unique", type: "unique", columns: ["key"] }],
  },
  counters: {
    label: "Contadores",
    columns: {
      key: str(60, true),
      value: int(true),
    },
    indexes: [{ key: "key_unique", type: "unique", columns: ["key"] }],
  },
  supplier_visits: {
    label: "Visitas a fornecedores",
    columns: {
      supplierId: id(false),
      supplierName: str(160),
      factoryName: str(160),
      city: str(80),
      address: str(255),
      location: str(160),
      visitedAt: datetime(true),
      participants: text(),
      notes: text(),
      nextVisitAt: datetime(),
      followUp: text(),
      status: enumOf(VISIT_STATUSES),
      createdByUserId: id(),
    },
    indexes: [
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_date", type: "key", columns: ["visitedAt"] },
    ],
  },
  sourcing_items: {
    label: "Produtos encontrados (sourcing)",
    columns: {
      visitId: id(false),
      supplierId: id(false),
      supplierName: str(160),
      productId: id(false),
      lineId: id(false),
      category: str(80),
      name: str(160, true),
      description: text(),
      supplierSku: str(60),
      material: str(120),
      color: str(60),
      pantone: str(40),
      price: float(),
      currency: str(3),
      moq: int(),
      masterBoxQty: int(),
      innerBoxQty: int(),
      netWeightKg: float(),
      grossWeightKg: float(),
      widthCm: float(),
      heightCm: float(),
      lengthCm: float(),
      boxLengthCm: float(),
      boxWidthCm: float(),
      boxHeightCm: float(),
      cbm: float(),
      conditions: text(),
      notes: text(),
      foundAt: datetime(),
      city: str(80),
      location: str(160),
      status: enumOf(SOURCING_STATUSES),
      primaryPhotoDocumentId: id(false),
      createdByUserId: id(),
      requestId: id(false),
      priceTiers: json(),
    },
    indexes: [
      { key: "by_visit", type: "key", columns: ["visitId"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  product_photos: {
    label: "Fotos de produto",
    columns: {
      productId: id(false),
      sourcingItemId: id(false),
      orderId: id(false),
      documentId: id(),
      kind: enumOf(PHOTO_KINDS),
      caption: str(200),
      takenAt: datetime(),
      takenByUserId: id(false),
      derivedFromPhotoId: id(false),
      isPrimary: bool(),
      variantId: id(false),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_item", type: "key", columns: ["sourcingItemId"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_variant", type: "key", columns: ["variantId"] },
    ],
  },
  measurements: {
    label: "Medições",
    columns: {
      entity: str(20, true),
      entityId: id(),
      kind: enumOf(MEASUREMENT_KINDS),
      declaredValue: float(),
      measuredValue: float(true),
      unit: str(10, true),
      photoDocumentId: id(false),
      measuredByUserId: id(),
      measuredAt: datetime(true),
      note: text(),
    },
    indexes: [
      { key: "by_entity", type: "key", columns: ["entity", "entityId"] },
    ],
  },
  purchase_snapshots: {
    label: "Snapshots de compra",
    columns: {
      orderId: id(),
      orderItemId: id(false),
      requestId: id(false),
      productId: id(false),
      sourcingItemId: id(false),
      supplierId: id(),
      name: str(160, true),
      supplierSku: str(60),
      material: str(120),
      color: str(60),
      pantone: str(40),
      unitPrice: float(),
      currency: str(3),
      quantity: float(true),
      unit: str(20, true),
      moq: int(),
      masterBoxQty: int(),
      innerBoxQty: int(),
      netWeightKg: float(),
      grossWeightKg: float(),
      widthCm: float(),
      heightCm: float(),
      lengthCm: float(),
      boxLengthCm: float(),
      boxWidthCm: float(),
      boxHeightCm: float(),
      cbm: float(),
      specification: text(),
      conditions: text(),
      photoDocumentIds: json(),
      note: text(),
      createdByUserId: id(),
      ncm: str(10),
      variantId: id(false),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  purchase_schedules: {
    label: "Programações de compra",
    columns: {
      productId: id(false),
      sourcingItemId: id(false),
      customerId: id(false),
      supplierId: id(false),
      requestId: id(false),
      orderId: id(false),
      sequence: int(true),
      quantity: float(true),
      unit: str(20, true),
      scheduledFor: datetime(),
      periodLabel: str(60),
      price: float(),
      currency: str(3),
      status: enumOf(SCHEDULE_STATUSES),
      notes: text(),
      createdByUserId: id(),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
    ],
  },
  containers: {
    label: "Containers",
    columns: {
      code: str(40, true),
      type: str(20, true),
      capacityCbm: float(true),
      maxWeightKg: float(),
      customerId: id(false),
      status: enumOf(CONTAINER_STATUSES),
      etd: datetime(),
      eta: datetime(),
      notes: text(),
      createdByUserId: id(),
      sankhyaCode: str(40),
      sankhyaChain: json(),
      supplierId: id(false),
    },
    indexes: [
      { key: "by_sankhya", type: "key", columns: ["sankhyaCode"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  container_items: {
    label: "Itens de container",
    columns: {
      containerId: id(),
      orderId: id(false),
      orderItemId: id(false),
      productId: id(false),
      name: str(160, true),
      quantity: float(true),
      unit: str(20, true),
      unitsPerBox: int(),
      boxCount: int(true),
      cbmPerBox: float(true),
      weightPerBoxKg: float(),
    },
    indexes: [
      { key: "by_container", type: "key", columns: ["containerId"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
    ],
  },
  acknowledgements: {
    label: "Confirmações de visualização",
    columns: {
      entity: str(20, true),
      entityId: id(),
      userId: id(),
      partyId: id(false),
      event: enumOf(ACK_EVENTS),
      at: datetime(true),
      note: text(),
    },
    indexes: [
      { key: "by_entity", type: "key", columns: ["entity", "entityId"] },
    ],
  },
  review_items: {
    label: "Itens para revisão",
    columns: {
      orderId: id(false),
      entity: str(40, true),
      entityId: id(),
      rule: str(60, true),
      problem: text(true),
      expected: str(120),
      found: str(120),
      responsibleRole: enumOf(ROLES, false),
      action: text(),
      link: str(255),
      status: enumOf(REVIEW_STATUSES),
      resolvedByUserId: id(false),
      resolvedAt: datetime(),
      resolutionNote: text(),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
    ],
  },
  inspection_results: {
    label: "Resultados de inspeção",
    columns: {
      orderId: id(),
      stageId: id(),
      snapshotId: id(false),
      result: enumOf(INSPECTION_RESULTS),
      comparisons: json(),
      measuredByUserId: id(false),
      comparedAt: datetime(true),
      note: text(),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  import_batches: {
    label: "Importações de planilha",
    columns: {
      entity: str(40, true),
      fileDocumentId: id(false),
      fileName: str(255, true),
      sheetName: str(120),
      headers: json(),
      rows: jsonLarge(),
      mapping: json(),
      decisions: json(),
      status: enumOf(IMPORT_BATCH_STATUSES),
      summary: json(),
      rowCount: int(true),
      createdByUserId: id(),
    },
    indexes: [{ key: "by_status", type: "key", columns: ["status"] }],
  },
  tax_classifications: {
    label: "Classificação fiscal (NCM)",
    columns: {
      productId: id(),
      ncm: str(10, true),
      description: text(),
      taxes: json(),
      adminTreatment: text(),
      notes: text(),
      source: enumOf(TAX_SOURCES),
      sourceRef: str(255),
      status: enumOf(TAX_STATUSES),
      suggestedByUserId: id(false),
      validatedByUserId: id(false),
      validatedAt: datetime(),
    },
    indexes: [{ key: "by_product", type: "key", columns: ["productId"] }],
  },
  certifications: {
    label: "Certificações",
    columns: {
      entity: str(20, true),
      entityId: id(),
      kind: str(60, true),
      name: str(160),
      issuer: str(160),
      number: str(80),
      validUntil: datetime(),
      documentId: id(false),
      status: enumOf(CERTIFICATION_STATUSES),
      notes: text(),
      createdByUserId: id(),
      validatedByUserId: id(false),
      validatedAt: datetime(),
    },
    indexes: [
      { key: "by_entity", type: "key", columns: ["entity", "entityId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  after_sales: {
    label: "Pós-venda",
    columns: {
      orderId: id(),
      customerId: id(),
      status: enumOf(AFTER_SALES_STATUSES),
      rating: int(),
      experience: text(),
      problems: text(),
      perceivedCosts: text(),
      suggestions: text(),
      repurchaseInterest: enumOf(REPURCHASE_INTERESTS, false),
      answeredAt: datetime(),
      answeredByUserId: id(false),
      closedAt: datetime(),
      notes: text(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  ai_suggestions: {
    label: "Sugestões de IA",
    columns: {
      entity: str(20, true),
      entityId: id(),
      kind: enumOf(AI_SUGGESTION_KINDS),
      source: enumOf(AI_SOURCES),
      model: str(80),
      prompt: text(true),
      imageDocumentId: id(false),
      fields: json(),
      rawText: text(),
      status: enumOf(AI_SUGGESTION_STATUSES),
      requestedByUserId: id(),
      decidedByUserId: id(false),
      decidedAt: datetime(),
      note: text(),
    },
    indexes: [
      { key: "by_entity", type: "key", columns: ["entity", "entityId"] },
    ],
  },
  marketing_kits: {
    label: "Kits de marketing",
    columns: {
      productId: id(),
      customerId: id(false),
      name: str(160, true),
      price: float(true),
      currency: str(3, true),
      status: enumOf(MARKETING_KIT_STATUSES),
      concept: text(),
      slogan: str(255),
      description: text(),
      campaign: text(),
      colors: json(),
      pantone: str(120),
      previewDocumentIds: json(),
      releasedDocumentIds: json(),
      paymentId: id(false),
      offeredAt: datetime(),
      purchasedAt: datetime(),
      paidAt: datetime(),
      releasedAt: datetime(),
      notes: text(),
      createdByUserId: id(),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  purchase_sheets: {
    label: "Fichas de compra (Preparação)",
    columns: {
      orderId: id(),
      productId: id(false),
      sheetDate: datetime(),
      location: str(80),
      supplierName: str(160),
      supplierStore: str(60),
      supplierPhone: str(40),
      factoryItemCode: str(60),
      incoterm: enumOf(SHEET_INCOTERMS, false),
      currency: enumOf(SHEET_CURRENCIES, false),
      price: float(),
      moq: int(),
      masterCartonQty: int(),
      innerQty: int(),
      netWeightPcKg: float(),
      grossWeightPcKg: float(),
      cbmPerCarton: float(),
      heightCm: float(),
      widthCm: float(),
      lengthCm: float(),
      capacityMl: float(),
      packageType: str(120),
      colorAssortment: str(200),
      colorPantones: json(),
      material: str(200),
      powerSource: enumOf(SHEET_POWER_SOURCES, false),
      powerDetail: str(60),
      productionStartAt: datetime(),
      lots: json(),
      containerType: str(20),
      ncm: str(12),
      importTaxPercent: float(),
      ipiPercent: float(),
      ecommerceDescription: text(),
      notes: text(),
      updatedByUserId: id(false),
      completedAt: datetime(),
      dumping: enumOf(YES_NO, false),
      dumpingNote: text(),
      dumpingReleasedByUserId: id(false),
      dumpingReleasedAt: datetime(),
      averagePrice: float(),
      averageWeightPcKg: float(),
      certificationRequired: enumOf(YES_NO, false),
      certificationNote: text(),
    },
    indexes: [{ key: "by_order", type: "unique", columns: ["orderId"] }],
  },
  freight_quotes: {
    label: "Cotações de frete (companhia marítima)",
    columns: {
      requestId: id(false),
      orderId: id(),
      carrierId: id(),
      status: enumOf(FREIGHT_QUOTE_STATUSES),
      totalCbm: float(),
      cartons: int(),
      grossWeightKg: float(),
      amount: float(),
      currency: str(3),
      transitDays: int(),
      validUntil: datetime(),
      notes: text(),
      answeredByUserId: id(false),
      answeredAt: datetime(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_request", type: "key", columns: ["requestId"] },
      {
        key: "by_carrier_status",
        type: "key",
        columns: ["carrierId", "status"],
      },
    ],
  },
  product_suppliers: {
    label: "Fornecedores do produto",
    columns: {
      productId: id(),
      supplierId: id(),
      supplierSku: str(60),
      price: float(),
      currency: str(3),
      moq: int(),
      leadTimeDays: int(),
      source: enumOf(PRODUCT_SUPPLIER_SOURCES),
      createdByUserId: id(false),
      // Vínculo da VW_AD_PRODUTO_FORNECEDOR_WELL (20/11/2026).
      sankhyaPorts: json(),
      sankhyaPreferential: bool(),
      sankhyaValidated: bool(),
      sankhyaLastPurchaseAt: datetime(),
      sankhyaListed: bool(),
      sankhyaSyncedAt: datetime(),
    },
    indexes: [
      {
        key: "product_supplier_unique",
        type: "unique",
        columns: ["productId", "supplierId"],
      },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
    ],
  },
  sheet_readings: {
    label: "Fichas lidas pela foto do quadro",
    columns: {
      scope: enumOf(SHEET_READING_SCOPES),
      sheetKey: id(),
      documentId: id(),
      source: enumOf(AI_SOURCES),
      model: str(80),
      fields: json(),
      notes: text(),
      rawText: text(),
      resolutions: json(),
      createdByUserId: id(),
    },
    indexes: [{ key: "by_sheet", type: "key", columns: ["sheetKey"] }],
  },
  manufacturer_cards: {
    label: "Cartões do fabricante",
    columns: {
      productId: id(false),
      supplierId: id(),
      documentId: id(),
      companyName: str(160),
      contactName: str(120),
      phone: str(60),
      email: str(160),
      storeAddress: text(),
      factoryAddress: text(),
      isFactory: bool(),
      notes: text(),
      source: str(10),
      createdByUserId: id(),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
    ],
  },
  request_drafts: {
    label: "Rascunhos da Nova solicitação",
    columns: {
      userId: id(),
      customerId: id(false),
      customerName: str(160),
      title: str(200, true),
      itemCount: int(true),
      payload: jsonLarge(),
      number: int(),
    },
    indexes: [{ key: "by_user", type: "key", columns: ["userId"] }],
  },
  text_translations: {
    label: "Traduções automáticas da tela",
    columns: {
      target: str(8, true),
      template: text(true),
      text: text(),
      same: bool(),
      model: str(80),
    },
    indexes: [],
  },
  form_drafts: {
    label: "Rascunhos de formulários",
    columns: {
      userId: id(),
      form: str(60, true),
      payload: json(),
    },
    indexes: [
      { key: "by_user_form", type: "unique", columns: ["userId", "form"] },
    ],
  },
  suggestions: {
    label: "Sugestões da equipe",
    columns: {
      userId: id(),
      userName: str(160, true),
      viewProfile: str(80),
      body: text(),
      audioKey: str(80),
      audioMime: str(80),
      path: text(true),
      pageTitle: str(255),
      selector: text(true),
      elementTag: text(),
      elementText: text(),
      elementPhotoKey: str(80),
      pagePhotoKey: str(80),
      viewport: str(20),
      triage: enumOf(SUGGESTION_TRIAGES, false),
      triagedAt: datetime(),
      triagedByUserId: id(false),
      resolved: bool(),
      resolution: enumOf(SUGGESTION_RESOLUTIONS, false),
      resolutionNote: text(),
      resolvedAt: datetime(),
    },
  },
  project_docs: {
    label: "Gestão do projeto (quadro da Plataforma Wellmix)",
    columns: {
      collection: str(40, true),
      docId: str(80, true),
      data: jsonLarge(),
    },
    indexes: [
      { key: "by_doc", type: "unique", columns: ["collection", "docId"] },
      { key: "by_collection", type: "key", columns: ["collection"] },
    ],
  },
  customer_groups: {
    label: "Grupos econômicos (carteira)",
    columns: {
      name: str(160, true),
      notes: text(),
      ownerUserId: id(false),
      archivedAt: datetime(),
      createdByUserId: id(false),
    },
    indexes: [{ key: "by_owner", type: "key", columns: ["ownerUserId"] }],
  },
  economic_group_shares: {
    label: "Distribuição padrão dos grupos econômicos",
    columns: {
      groupCode: str(20, true),
      customerId: id(),
      percent: float(true),
      updatedByUserId: id(false),
    },
    indexes: [
      { key: "by_group", type: "key", columns: ["groupCode"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
    ],
  },
  delivery_round_shares: {
    label: "Distribuição padrão entre entregas (por cliente)",
    columns: {
      customerId: id(),
      rounds: int(true),
      percents: json(),
      updatedByUserId: id(false),
    },
    indexes: [{ key: "by_customer", type: "key", columns: ["customerId"] }],
  },
  customer_attendances: {
    label: "Atendimentos ao cliente (carteira)",
    columns: {
      customerId: id(),
      attendedByUserId: id(),
      channel: enumOf(ATTENDANCE_CHANNELS),
      occurredAt: datetime(true),
      summary: text(true),
      nextStep: text(),
      documentIds: json(),
      status: enumOf(ATTENDANCE_STATUSES),
      linkNonce: str(64),
      linkExpiresAt: datetime(),
      customerAnsweredAt: datetime(),
      customerName: str(160),
      customerNote: text(),
      cancelledAt: datetime(),
      cancelledByUserId: id(false),
    },
    indexes: [
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_attendant", type: "key", columns: ["attendedByUserId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  customer_sales_monthly: {
    label: "Base de vendas do Sankhya (mês × cliente × produto)",
    columns: {
      customerId: id(),
      month: str(7, true),
      productCode: str(20, true),
      productName: str(300),
      unit: str(10),
      quantity: float(true),
      pieces: float(),
      valueBrl: float(),
      orders: int(),
      lastOrderDate: str(10),
      loadedAt: datetime(true),
    },
    indexes: [
      { key: "by_customer", type: "key", columns: ["customerId"] },
      {
        key: "by_customer_month",
        type: "key",
        columns: ["customerId", "month"],
      },
    ],
  },
  supplier_titles: {
    label: "Títulos do financeiro com o fornecedor (Sankhya)",
    columns: {
      nufin: str(20, true),
      supplierCode: str(20, true),
      supplierName: str(200),
      nunota: int(),
      trackId: str(60),
      document: str(60),
      installment: str(20),
      issuedAt: str(10),
      dueDate: str(10),
      paidAt: str(10),
      currency: str(10),
      fxRate: float(),
      amountBrl: float(),
      amountCurrency: float(),
      paidBrl: float(),
      paidCurrency: float(),
      openBrl: float(),
      openCurrency: float(),
      balanceBrl: float(),
      status: enumOf(SUPPLIER_TITLE_STATUSES),
      daysLate: int(),
      provisional: bool(),
      owed: bool(),
      extra: json(),
      runId: str(40),
      loadedAt: datetime(true),
    },
    indexes: [
      { key: "by_nufin", type: "unique", columns: ["nufin"] },
      {
        key: "by_supplier_due",
        type: "key",
        columns: ["supplierCode", "dueDate"],
      },
      { key: "by_nunota", type: "key", columns: ["nunota"] },
      { key: "by_track", type: "key", columns: ["trackId"] },
    ],
  },
  supplier_title_summaries: {
    label: "Resumo pronto dos títulos por fornecedor",
    columns: {
      supplierCode: str(20, true),
      supplierName: str(200),
      version: int(),
      titles: int(),
      balanceBrl: float(),
      openBrl: float(),
      overdueBrl: float(),
      forecastBrl: float(),
      paidYearBrl: float(),
      data: jsonLarge(),
      loadedAt: datetime(true),
    },
    indexes: [
      { key: "by_supplier", type: "unique", columns: ["supplierCode"] },
    ],
  },
  supplier_title_loads: {
    label: "Carga dos títulos do fornecedor (estado)",
    columns: {
      runId: str(40),
      cursor: str(20),
      rows: int(),
      startedAt: datetime(),
      loadedAt: datetime(),
      triedAt: datetime(),
      error: str(500),
      missingColumns: json(),
    },
    indexes: [],
  },
  partner_service_prices: {
    label: "Tabela de preços dos serviços dos parceiros",
    columns: {
      role: str(40, true),
      partyId: id(false),
      step: str(80),
      familyCode: str(40),
      lineId: id(false),
      supplierId: id(false),
      unit: enumOf(SERVICE_PRICE_UNITS),
      price: float(true),
      currency: str(10, true),
      validFrom: str(10),
      validTo: str(10),
      note: str(300),
      active: bool(),
      createdByUserId: id(false),
    },
    indexes: [{ key: "by_role", type: "key", columns: ["role"] }],
  },
  agency_rates: {
    label: "Preços e SLA das agências por embalagem",
    columns: {
      agencyId: id(true),
      packageStatus: str(120, true),
      packageType: str(20, true),
      price: float(),
      currency: str(10),
      slaServices: int(),
      slaMinutes: int(),
      updatedByUserId: id(false),
    },
    indexes: [
      {
        key: "agency_rate_unique",
        type: "unique",
        columns: ["agencyId", "packageStatus", "packageType"],
      },
    ],
  },
  sankhya_stage_rows: {
    label: "Cópia bruta das views de pedido do Sankhya (análise)",
    columns: {
      dataset: str(40, true),
      rowKey: str(120, true),
      nunota: int(),
      runId: str(40),
      row: json(),
      loadedAt: datetime(),
    },
    indexes: [
      {
        key: "by_dataset_nunota",
        type: "key",
        columns: ["dataset", "nunota"],
      },
    ],
  },
  sankhya_projection: {
    label: "Ensaio dos pedidos do Sankhya (conferência)",
    columns: {
      kind: str(20, true),
      key: str(40, true),
      situation: str(30),
      milestone: str(40),
      top: int(),
      supplierCode: str(20),
      supplierName: str(160),
      shipmentState: str(20),
      data: json(),
      computedAt: datetime(),
    },
    indexes: [
      {
        key: "by_kind_situation",
        type: "key",
        columns: ["kind", "situation"],
      },
    ],
  },
  customer_sales_loads: {
    label: "Carga de vendas do Sankhya por cliente",
    columns: {
      customerId: id(),
      loadedAt: datetime(),
      triedAt: datetime(),
      lastOrderDate: str(10),
      rows: int(),
      complete: bool(),
      error: str(500),
    },
    indexes: [{ key: "by_customer", type: "key", columns: ["customerId"] }],
  },
  trade_activities: {
    label: "Plano de ação Trade (ações com responsável e prazo)",
    columns: {
      title: str(200, true),
      description: text(),
      customerId: id(false),
      groupId: id(false),
      productCode: str(20),
      productName: str(300),
      focus: str(20),
      responsibleUserId: id(),
      dueDate: str(10, true),
      status: enumOf(TRADE_ACTIVITY_STATUSES),
      notes: text(),
      documentIds: json(),
      doneAt: datetime(),
      doneByUserId: id(false),
      cancelledAt: datetime(),
      createdByUserId: id(false),
    },
    indexes: [
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_group", type: "key", columns: ["groupId"] },
      { key: "by_responsible", type: "key", columns: ["responsibleUserId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  cart_items: {
    label: "Carrinho da vitrine",
    columns: {
      userId: id(),
      customerId: id(),
      productId: id(),
      quantity: int(true),
      notes: str(500),
      variantId: id(false),
    },
    indexes: [
      // Um item por produto E variação (duas variações do mesmo produto cabem
      // no carrinho). Substitui `user_product_unique` (userId+productId), que
      // o publicador apaga antes de criar este; o serviço continua juntando no
      // mesmo item pela regra produto + variação, sem depender do índice.
      {
        key: "user_product_variant_unique",
        type: "unique",
        columns: ["userId", "productId", "variantId"],
      },
    ],
  },
  freight_tariffs: {
    label: "Tarifários de frete marítimo",
    columns: {
      referenceDate: str(10, true),
      fileName: str(255, true),
      fileDocumentId: id(false),
      status: enumOf(FREIGHT_TARIFF_STATUSES),
      fx: float(true),
      roadFreightBrl: float(),
      rateCount: int(true),
      forwarderCount: int(),
      warningCount: int(),
      data: jsonLarge(),
      uploadedByUserId: id(),
      shippingLineId: id(false),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_line", type: "key", columns: ["shippingLineId", "status"] },
    ],
  },
  product_variants: {
    label: "Variações do produto",
    columns: {
      productId: id(),
      name: str(160, true),
      key: str(80, true),
      sortOrder: int(),
      active: bool(),
      factoryItemCode: str(60),
      sizeText: str(60),
      price: float(),
      currency: str(3),
      moq: int(),
      masterBoxQty: int(),
      innerBoxQty: int(),
      netWeightKg: float(),
      grossWeightKg: float(),
      lengthCm: float(),
      widthCm: float(),
      heightCm: float(),
      cbm: float(),
      colorAssortment: str(200),
      material: str(200),
      packageType: str(120),
      capacityMl: float(),
      notes: text(),
      photoDocumentId: id(false),
      importBatchId: id(false),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      {
        key: "product_key_unique",
        type: "unique",
        columns: ["productId", "key"],
      },
    ],
  },
  conversations: {
    label: "Conversas",
    columns: {
      partyId: id(false),
      userId: id(false),
      lastMessageAt: datetime(),
      lastMessagePreview: str(200),
      status: enumOf(CONVERSATION_STATUSES),
      wellmixUserId: id(false),
      externalUserId: id(false),
    },
    indexes: [
      { key: "by_party", type: "key", columns: ["partyId"] },
      { key: "by_user", type: "key", columns: ["userId"] },
      { key: "by_wellmix_user", type: "key", columns: ["wellmixUserId"] },
      { key: "by_external_user", type: "key", columns: ["externalUserId"] },
    ],
  },
  conversation_topics: {
    label: "Assuntos das conversas",
    columns: {
      conversationId: id(),
      kind: enumOf(TOPIC_KINDS),
      requestId: id(false),
      orderId: id(false),
      title: str(160),
      lastMessageAt: datetime(),
      orderItemId: id(false),
      productId: id(false),
      draftId: id(false),
    },
    indexes: [
      { key: "by_conversation", type: "key", columns: ["conversationId"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_draft", type: "key", columns: ["draftId"] },
    ],
  },
  messages: {
    label: "Mensagens",
    columns: {
      conversationId: id(),
      topicId: id(),
      authorUserId: id(),
      authorSide: enumOf(MESSAGE_SIDES),
      body: text(true),
      attachmentDocumentId: id(false),
      // Tradução automática (opcional; ver MessageTranslation).
      translation: json(),
      // Resposta a uma mensagem marcada do mesmo assunto (opcional).
      replyToMessageId: id(false),
    },
    indexes: [
      { key: "by_topic", type: "key", columns: ["topicId"] },
      { key: "by_conversation", type: "key", columns: ["conversationId"] },
    ],
  },
  production_tracks: {
    label: "Acompanhamento da produção",
    columns: {
      orderId: id(),
      mode: enumOf(PRODUCTION_MODES, false),
      factoryName: str(160),
      factoryAddress: text(),
      productionStartAt: datetime(),
      etd: datetime(),
      etdOriginal: datetime(),
      etdHistory: json(),
      followups: json(),
      inspectionScheduledAt: datetime(),
      inspectionNote: text(),
      updatedByUserId: id(false),
      startAckAt: datetime(),
      startAckByUserId: id(false),
      restAwaitingAt: datetime(),
      etdRequest: json(),
      etdRequestStatus: str(20),
    },
    indexes: [{ key: "order_unique", type: "unique", columns: ["orderId"] }],
  },
  shipping_docs: {
    label: "Documentos do embarque (check list, packing list, invoice, BL)",
    columns: {
      orderId: id(),
      kind: enumOf(SHIPPING_DOC_KINDS),
      status: enumOf(SHIPPING_DOC_STATUSES),
      number: str(80),
      containerNumber: str(40),
      lines: json(),
      entries: json(),
      mismatches: json(),
      documentId: id(false),
      currency: str(3),
      version: int(),
      submittedByUserId: id(false),
      submittedAt: datetime(),
    },
    indexes: [
      {
        key: "order_kind_unique",
        type: "unique",
        columns: ["orderId", "kind"],
      },
    ],
  },
  showroom_receipts: {
    label: "Recebimento das amostras no show room do Brasil",
    columns: {
      orderId: id(),
      lines: json(),
      divergent: bool(),
      note: text(),
      documentId: id(false),
      receivedByUserId: id(),
      receivedAt: datetime(),
    },
    indexes: [{ key: "order_unique", type: "unique", columns: ["orderId"] }],
  },
  real_media: {
    label: "Fotos e vídeos reais do produto (agência na China)",
    columns: {
      orderId: id(),
      orderItemId: id(),
      productId: id(false),
      status: enumOf(REAL_MEDIA_STATUSES),
      documentIds: json(),
      reason: text(),
      sentByUserId: id(false),
      sentAt: datetime(),
      decidedByUserId: id(false),
      decidedAt: datetime(),
    },
    indexes: [
      { key: "item_unique", type: "unique", columns: ["orderItemId"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
    ],
  },
  sales_orders: {
    label: "Ordens de venda (Vendas)",
    columns: {
      number: int(true),
      customerId: id(),
      offerId: id(false),
      purchaseOrderId: id(false),
      lines: json(),
      currency: str(3),
      paymentConditionId: id(false),
      status: enumOf(SALES_ORDER_STATUSES),
      deliveryDate: str(10),
      deliveryWindow: str(60),
      note: text(),
      erpStatus: enumOf(SALES_ORDER_ERP),
      erpNumber: str(40),
      erpError: text(),
      createdByUserId: id(),
      confirmedAt: datetime(),
      confirmedByUserId: id(false),
      invoiceNumber: str(40),
      invoiceDocumentId: id(false),
      invoicedAt: datetime(),
      invoicedByUserId: id(false),
      carrierId: id(false),
      customerPickup: bool(),
      freightValue: float(),
      shippedAt: datetime(),
      shippedByUserId: id(false),
      deliveredAt: datetime(),
      receivedBy: str(120),
      proofDocumentId: id(false),
      deliveredByUserId: id(false),
      freightDueDate: str(10),
      freightPaidAt: datetime(),
      freightPaidByUserId: id(false),
      freightProofDocumentId: id(false),
    },
    indexes: [
      { key: "number_unique", type: "unique", columns: ["number"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
    ],
  },
  divergence_lots: {
    label: "Lotes com divergência no recebimento",
    columns: {
      number: int(true),
      orderId: id(),
      items: json(),
      status: enumOf(DIVERGENCE_LOT_STATUSES),
      note: text(),
      createdByUserId: id(),
      purchasingNotifiedAt: datetime(),
      purchasingUserIds: json(),
      supplierStep: json(),
      evidenceStep: json(),
      financeStep: json(),
      closedAt: datetime(),
    },
    indexes: [
      { key: "number_unique", type: "unique", columns: ["number"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
    ],
  },
  sales_returns: {
    label: "Devoluções de venda (Vendas)",
    columns: {
      salesOrderId: id(),
      lines: json(),
      reason: text(),
      status: enumOf(SALES_RETURN_STATUSES),
      createdByUserId: id(),
      invoiceNumber: str(40),
      invoiceDocumentId: id(false),
      invoicedAt: datetime(),
      invoicedByUserId: id(false),
      checkedAt: datetime(),
      checkedByUserId: id(false),
      lossNote: text(),
    },
    indexes: [
      { key: "by_sales_order", type: "key", columns: ["salesOrderId"] },
    ],
  },
  sales_offers: {
    label: "Ofertas de amostras e produtos a clientes (Vendas)",
    columns: {
      kind: enumOf(SALES_OFFER_KINDS),
      orderId: id(false),
      productId: id(false),
      offeredTo: str(200, true),
      customerId: id(false),
      note: text(),
      offeredByUserId: id(),
      offeredAt: datetime(true),
      decision: str(20),
      decisionNote: text(),
      decidedAt: datetime(),
      decidedByUserId: id(false),
      salesOrderId: id(false),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_product", type: "key", columns: ["productId"] },
    ],
  },
  sku_inspections: {
    label: "Inspeção por SKU",
    columns: {
      orderId: id(),
      orderItemId: id(),
      round: int(true),
      result: enumOf(SKU_INSPECTION_RESULTS),
      note: text(),
      inspectedByUserId: id(),
      inspectedAt: datetime(true),
      supplierAction: text(),
      supplierRespondedAt: datetime(),
      supplierRespondedByUserId: id(false),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_item", type: "key", columns: ["orderItemId"] },
    ],
  },
  inspection_sheets: {
    label: "Relatório de inspeção por produto do pedido (FOR-CI-0001)",
    columns: {
      orderId: id(),
      orderItemId: id(),
      status: enumOf(INSPECTION_SHEET_STATUSES),
      photos: json(),
      values: json(),
      measured: json(),
      model: int(),
      review: json(),
      alerts: json(),
      aiCheck: json(),
      reviewNote: text(),
      submittedByUserId: id(false),
      submittedAt: datetime(),
      reviewedByUserId: id(false),
      reviewedAt: datetime(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "item_unique", type: "unique", columns: ["orderItemId"] },
    ],
  },
  order_shipping: {
    label: "Dados do pedido para o booking (local, portos, caixas)",
    columns: {
      orderId: id(),
      status: enumOf(ORDER_SHIPPING_STATUSES),
      address: text(),
      addressPartyId: id(false),
      originPort: str(120),
      destinationPort: str(120),
      awaitingOpenAt: datetime(),
      pickupDate: str(10),
      contactName: str(120),
      contactEmail: str(254),
      contactPhone: str(60),
      dangerousGoods: bool(),
      colorPieces: json(),
      cartons: json(),
      boxes: json(),
      totals: json(),
      review: json(),
      submittedByUserId: id(false),
      submittedAt: datetime(),
      reviewedByUserId: id(false),
      reviewedAt: datetime(),
    },
    indexes: [{ key: "order_unique", type: "unique", columns: ["orderId"] }],
  },
  party_addresses: {
    label: "Endereços dos parceiros (local de envio do container)",
    columns: {
      partyId: id(),
      address: text(),
      addressKey: str(255),
      createdByUserId: id(false),
    },
    indexes: [{ key: "by_party", type: "key", columns: ["partyId"] }],
  },
  party_contacts: {
    label: "Contatos dos parceiros para o booking",
    columns: {
      partyId: id(),
      name: str(120, true),
      email: str(254, true),
      phone: str(60, true),
      createdByUserId: id(false),
    },
    indexes: [{ key: "by_party", type: "key", columns: ["partyId"] }],
  },
  import_steps: {
    label: "Embarque e desembaraço",
    columns: {
      orderId: id(),
      key: enumOf(IMPORT_STEP_KEYS),
      status: enumOf(IMPORT_STEP_STATUSES),
      value: str(200),
      amount: float(),
      currency: str(3),
      documentId: id(false),
      submittedByUserId: id(false),
      submittedAt: datetime(),
      validatedByUserId: id(false),
      validatedAt: datetime(),
      rejectReason: text(),
      bookingDate: str(10),
      containerCount: int(),
    },
    indexes: [
      { key: "order_key_unique", type: "unique", columns: ["orderId", "key"] },
      { key: "by_document", type: "key", columns: ["documentId"] },
    ],
  },
  receivings: {
    label: "Recebimento",
    columns: {
      orderId: id(),
      sealNumber: str(60),
      sealIntact: enumOf(YES_NO, false),
      sealPhotoDocumentId: id(false),
      containerPhotoDocumentIds: json(),
      checklist: json(),
      items: json(),
      ricNumber: str(60),
      ricDocumentId: id(false),
      containerReturnedAt: datetime(),
      containerReturnDocumentId: id(false),
      closedAt: datetime(),
      closedByUserId: id(false),
      closingNote: text(),
      qualityResult: str(20),
      qualityAt: datetime(),
      qualityByUserId: id(false),
      qualityNote: text(),
      storedAt: datetime(),
      updatedByUserId: id(false),
    },
    indexes: [{ key: "order_unique", type: "unique", columns: ["orderId"] }],
  },
  cert_appointments: {
    label: "Agenda da certificação",
    columns: {
      orderId: id(),
      kind: enumOf(CERT_APPOINTMENT_KINDS),
      date: str(10, true),
      time: str(5),
      place: str(160),
      notes: text(),
      status: enumOf(CERT_APPOINTMENT_STATUSES),
      createdByUserId: id(),
      updatedByUserId: id(false),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  cert_memorials: {
    label: "Memorial de certificação",
    columns: {
      orderId: id(),
      orderItemId: id(),
      productId: id(false),
      answers: json(),
      sentAt: datetime(),
      sentByUserId: id(false),
      cert: json(),
      certSavedAt: datetime(),
      certSavedByUserId: id(false),
      updatedByUserId: id(false),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "item_unique", type: "unique", columns: ["orderItemId"] },
    ],
  },
  art_issues: {
    label: "Não conformidades da arte",
    columns: {
      orderId: id(),
      orderItemId: id(),
      status: enumOf(ART_ISSUE_STATUSES),
      note: text(true),
      documentId: id(false),
      reportedByUserId: id(),
      fixNote: text(),
      fixDocumentId: id(false),
      fixedByUserId: id(false),
      fixedAt: datetime(),
      acceptedByUserId: id(false),
      acceptedAt: datetime(),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  message_reads: {
    label: "Leitura das mensagens",
    columns: {
      topicId: id(),
      userId: id(),
      lastReadAt: datetime(true),
    },
    indexes: [
      {
        key: "topic_user_unique",
        type: "unique",
        columns: ["topicId", "userId"],
      },
      { key: "by_user", type: "key", columns: ["userId"] },
    ],
  },
  stock_movements: {
    label: "Movimentações de estoque",
    columns: {
      productId: id(),
      kind: enumOf(STOCK_MOVEMENT_KINDS),
      quantity: float(true),
      unit: str(20),
      orderId: id(false),
      countId: id(false),
      countItemId: id(false),
      note: text(),
      createdByUserId: id(),
      processEventId: id(false),
      locationId: id(false),
      salesOrderId: id(false),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_count", type: "key", columns: ["countId"] },
    ],
  },
  stock_counts: {
    label: "Inventários (contagem física)",
    columns: {
      number: int(true),
      status: enumOf(STOCK_COUNT_STATUSES),
      note: text(),
      startedByUserId: id(),
      closedByUserId: id(false),
      closedAt: datetime(),
    },
    indexes: [{ key: "by_status", type: "key", columns: ["status"] }],
  },
  stock_count_items: {
    label: "Itens do inventário",
    columns: {
      countId: id(),
      productId: id(),
      expected: float(true),
      unit: str(20),
      status: enumOf(STOCK_COUNT_ITEM_STATUSES),
      attempt1Qty: float(),
      attempt1ByUserId: id(false),
      attempt1At: datetime(),
      attempt2Qty: float(),
      attempt2ByUserId: id(false),
      attempt2At: datetime(),
      finalQty: float(),
      difference: float(),
      approvedByUserId: id(false),
      approvedAt: datetime(),
      approvalNote: text(),
    },
    indexes: [
      {
        key: "count_product_unique",
        type: "unique",
        columns: ["countId", "productId"],
      },
      { key: "by_count", type: "key", columns: ["countId"] },
    ],
  },
  stock_reservations: {
    label: "Reservas de estoque para clientes",
    columns: {
      productId: id(),
      customerId: id(),
      quantity: float(true),
      unit: str(20),
      status: enumOf(STOCK_RESERVATION_STATUSES),
      expiresAt: datetime(),
      note: text(),
      createdByUserId: id(),
      movementId: id(false),
      closedByUserId: id(false),
      closedAt: datetime(),
      requestId: id(false),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_customer", type: "key", columns: ["customerId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  booking_lots: {
    label: "Bookings (planilhas de fornecedor)",
    columns: {
      number: int(true),
      status: enumOf(BOOKING_LOT_STATUSES),
      supplierId: id(false),
      supplierHint: json(),
      origin: str(80),
      bookingDate: datetime(),
      sheetDate: str(40),
      fileName: str(255, true),
      fileDocumentId: id(false),
      sheetName: str(120),
      extraHeaders: json(),
      itemCount: int(true),
      businessType: str(80),
      closedAt: datetime(),
      closedByUserId: id(false),
      analyzedAt: datetime(),
      statusChangedAt: datetime(),
      statusChangedByUserId: id(false),
      note: str(500),
      ownerUserId: id(false),
      createdByUserId: id(),
      partnerId: id(false),
      sourceKind: enumOf(BOOKING_SOURCE_KINDS, false),
      storeNumber: str(60),
      supplierName: str(160),
      incoterm: enumOf(SHEET_INCOTERMS, false),
      exwValue: float(),
      workDoneAt: datetime(),
      itemType: str(80),
      sheetFiles: json(),
      familyCode: str(40),
      productLineCode: str(12),
      productLineName: str(160),
      gpPartyId: id(false),
      gpOfferDueAt: datetime(),
      gpOfferClosedAt: datetime(),
      gpIndication: json(),
      gpSupplierId: id(false),
      gpFactoryId: id(false),
      demandKey: id(false),
      demandSentAt: datetime(),
      ncmLock: json(),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_gp", type: "key", columns: ["gpPartyId"] },
      { key: "by_demand", type: "key", columns: ["demandKey"] },
    ],
  },
  booking_locks: {
    label: "Travas de book (quem está com cada um)",
    columns: {
      scope: enumOf(BOOKING_LOCK_SCOPES),
      lotId: id(false),
      typeKey: str(80),
      itemType: str(80),
      userId: id(),
      lockedAt: datetime(true),
    },
    indexes: [
      { key: "by_user", type: "key", columns: ["userId"] },
      { key: "by_lot", type: "key", columns: ["lotId"] },
    ],
  },
  freight_bookings: {
    label: "Solicitações de Container (reserva ao agente de carga)",
    columns: {
      number: int(true),
      mode: enumOf(FREIGHT_BOOKING_MODES),
      status: enumOf(FREIGHT_BOOKING_STATUSES),
      supplierId: id(false),
      originPort: str(120),
      loadingAddress: text(),
      destinationPort: str(120),
      category: str(20),
      cargoReadyAt: str(10),
      autoReason: str(20),
      sheet: json(),
      packing: jsonLarge(),
      logisticsId: id(false),
      containerCode: str(20),
      containers: int(),
      totalCbm: float(),
      orderIds: json(),
      lines: jsonLarge(),
      shares: json(),
      notes: text(),
      createdByUserId: id(false),
      sentAt: datetime(),
      sentByUserId: id(false),
      cancelledAt: datetime(),
      cancelledByUserId: id(false),
      answerDueAt: datetime(),
      overdueNotifiedAt: datetime(),
      carrier: str(200),
      vessel: str(200),
      voyage: str(60),
      packingListDocumentId: id(false),
      invoiceDocumentId: id(false),
      blDocumentId: id(false),
      vesselEtd: str(10),
      vesselEta: str(10),
      cargoCutoffAt: str(10),
      declinedAt: datetime(),
      declineReason: text(),
      declinedByUserId: id(false),
    },
    indexes: [
      { key: "number_unique", type: "unique", columns: ["number"] },
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_logistics", type: "key", columns: ["logisticsId"] },
    ],
  },
  freight_advances: {
    label: "Pedidos ao Supplier para adiantar a produção (booking)",
    columns: {
      orderId: id(),
      orderNumber: int(true),
      supplierId: id(),
      baseOrderIds: json(),
      baseEtd: str(10, true),
      requestedEtd: str(10, true),
      previousEtd: str(10),
      loadingAddress: text(),
      status: enumOf(FREIGHT_ADVANCE_STATUSES),
      dueAt: datetime(true),
      answeredAt: datetime(),
      answeredByUserId: id(false),
      inspectionAt: str(10),
      note: text(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
    ],
  },
  agency_locks: {
    label: "Travas da agência no pedido (bolsão das agências)",
    columns: {
      orderId: id(),
      agencyId: id(),
      userId: id(),
      status: enumOf(AGENCY_LOCK_STATUSES),
      lockedAt: datetime(true),
      dueAt: datetime(true),
      endedAt: datetime(),
      extensionDays: int(),
      extensionReason: str(1000),
      extensionRequestedAt: datetime(),
      extensionStatus: enumOf(AGENCY_EXTENSION_STATUSES, false),
      extensionDecidedByUserId: id(false),
      extensionDecidedAt: datetime(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_user", type: "key", columns: ["userId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  agency_reviews: {
    label: "Artes e fotos à espera da validação da agência",
    columns: {
      agencyId: id(),
      orderId: id(),
      orderItemId: id(false),
      requirementId: id(false),
      documentId: id(),
      visibility: str(20, true),
      kind: enumOf(AGENCY_REVIEW_KINDS),
      note: text(),
      submittedByUserId: id(),
      status: enumOf(AGENCY_REVIEW_STATUSES),
      decidedByUserId: id(false),
      decidedAt: datetime(),
      decisionNote: str(1000),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_document", type: "key", columns: ["documentId"] },
    ],
  },
  commercial_photo_requests: {
    label: "Pedidos de nova foto comercial do produto (sem pedido)",
    columns: {
      productId: id(),
      status: enumOf(COMMERCIAL_PHOTO_REQUEST_STATUSES),
      brief: str(1000, true),
      requestedByUserId: id(),
      agencyId: id(false),
      workerUserId: id(false),
      lockedAt: datetime(),
      dueAt: datetime(),
      documentId: id(false),
      submittedAt: datetime(),
      decidedByUserId: id(false),
      decidedAt: datetime(),
      decisionNote: str(1000),
      photoId: id(false),
      sankhyaStatus: enumOf(PHOTO_SANKHYA_STATUSES, false),
      sankhyaDetail: str(1000),
      sankhyaAt: datetime(),
    },
    indexes: [
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_sankhya", type: "key", columns: ["sankhyaStatus"] },
    ],
  },
  booking_batches: {
    label: "Cargas de vários books",
    columns: {
      status: enumOf(BOOKING_BATCH_STATUSES),
      source: enumOf(BOOKING_BATCH_SOURCES),
      sourceUrl: str(600),
      zipFileKey: str(64),
      zipName: str(255),
      rules: json(),
      files: jsonLarge(),
      books: jsonLarge(),
      ignored: jsonLarge(),
      createdByUserId: id(),
      startedAt: datetime(false),
      finishedAt: datetime(false),
    },
    indexes: [{ key: "by_creator", type: "key", columns: ["createdByUserId"] }],
  },
  factory_authorizations: {
    label: "Autorizações da Factory (book, item ou produto)",
    columns: {
      partyId: id(),
      scope: enumOf(FACTORY_AUTH_SCOPES),
      refId: id(),
      authorizedByUserId: id(),
      revokedAt: datetime(false),
      revokedByUserId: id(false),
    },
    indexes: [
      { key: "by_party", type: "key", columns: ["partyId"] },
      { key: "by_ref", type: "key", columns: ["refId"] },
    ],
  },
  video_watches: {
    label: "Vídeos assistidos (Cadastrar produto)",
    columns: {
      userId: id(),
      documentId: id(),
      subjectId: id(false),
      status: enumOf(VIDEO_WATCH_STATUSES),
      position: float(),
      duration: float(),
      playedMs: int(),
      lastBeatAt: datetime(false),
      pausedAt: datetime(false),
      endedAt: datetime(false),
      closedAt: datetime(false),
    },
    indexes: [
      { key: "by_user", type: "key", columns: ["userId"] },
      { key: "by_document", type: "key", columns: ["documentId"] },
    ],
  },
  booking_items: {
    label: "Itens do booking",
    columns: {
      lotId: id(),
      position: int(true),
      sourceRows: str(40),
      itemNumber: str(40),
      factoryItemCode: str(60),
      productName: str(160),
      description: text(),
      incoterm: enumOf(SHEET_INCOTERMS, false),
      currency: enumOf(SHEET_CURRENCIES, false),
      price: float(),
      masterCartonQty: int(),
      innerQty: int(),
      netWeightPcKg: float(),
      grossWeightPcKg: float(),
      cbmPerCarton: float(),
      lengthCm: float(),
      widthCm: float(),
      heightCm: float(),
      capacityMl: float(),
      packageType: str(120),
      material: str(200),
      moq: int(),
      colorAssortment: str(200),
      powerDetail: str(60),
      purchaseSchedule: str(80),
      departureIntervalDays: str(40),
      purchaseQty: int(),
      plannedQty: int(),
      sizeText: str(60),
      photoDocumentId: id(false),
      cardDocumentId: id(false),
      extras: json(),
      analysis: json(),
      productId: id(false),
      updatedByUserId: id(false),
      ncm: str(10),
      ncmSource: enumOf(BOOKING_ITEM_NCM_SOURCES, false),
      ncmMatchProductIds: json(),
      ncmScore: float(),
      ncmRequestedAt: datetime(),
      ncmAt: datetime(),
      ncmByUserId: id(false),
      importLicense: enumOf(IMPORT_LICENSES, false),
      pricePerKg: float(),
      workedAt: datetime(),
      workedByUserId: id(false),
      sheetSupplier: str(160),
      manufacturerOkAt: datetime(),
      manufacturerOkByUserId: id(false),
      refusedAt: datetime(),
      refusedByUserId: id(false),
      sheetStore: str(60),
      extraPhotoDocumentIds: json(),
      videoDocumentId: id(false),
      artDocumentId: id(false),
      demandRequestId: id(false),
    },
    indexes: [
      { key: "by_lot", type: "key", columns: ["lotId"] },
      { key: "by_product", type: "key", columns: ["productId"] },
    ],
  },
  purchase_quotes: {
    label: "Cotações de compra",
    columns: {
      number: int(true),
      decisionId: id(),
      demandIds: json(),
      lineIds: json(),
      items: json(),
      status: enumOf(PURCHASE_QUOTE_STATUSES),
      hours: float(true),
      openedByUserId: id(),
      winnerResponseId: id(false),
      chosenByUserId: id(false),
      chosenAt: datetime(),
      chosenNote: text(),
      approvedByUserId: id(false),
      approvedAt: datetime(),
      approvalNote: text(),
      supplierRequestIds: json(),
      emptyNotifiedAt: datetime(),
      samplingNeed: enumOf(YES_NO, false),
      // Rodada do preço campeão (dono, 23/12/2026).
      round: json(),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_decision", type: "key", columns: ["decisionId"] },
    ],
  },
  purchase_quote_responses: {
    label: "Respostas das cotações de compra",
    columns: {
      quoteId: id(),
      supplierId: id(),
      status: enumOf(QUOTE_RESPONSE_STATUSES),
      invitedAt: datetime(true),
      dueAt: datetime(true),
      prices: json(),
      currency: str(3),
      incoterm: str(10),
      incotermValue: float(),
      leadTimeDays: int(),
      port: str(120),
      moq: float(),
      note: text(),
      answeredAt: datetime(),
      answeredByUserId: id(false),
      reminderSentAt: datetime(),
      // Ficha técnica e foto de cada produto (dono, 20/11/2026).
      items: json(),
      // Respostas, contrapropostas e conversa na cotação (dono, 22/11/2026).
      negotiation: json(),
      // Amostragem por produto dentro da cotação (dono, 22/11/2026).
      sampling: jsonLarge(),
      // Contraproposta com os preços campeões (dono, 23/12/2026).
      proposal: json(),
    },
    indexes: [
      { key: "by_quote", type: "key", columns: ["quoteId"] },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      // Um convite por parceiro em cada cotação (o "Tentar de novo" da
      // Estratégia de Compra e o clique duplo não duplicam; 18/11/2026).
      {
        key: "quote_supplier_unique",
        type: "unique",
        columns: ["quoteId", "supplierId"],
      },
    ],
  },
  supplier_product_sheets: {
    label: "Fichas técnicas dos fornecedores",
    columns: {
      productId: id(),
      supplierId: id(),
      kind: enumOf(SUPPLIER_SHEET_KINDS),
      data: json(),
      baseline: json(),
      changedFields: json(),
      soldBefore: bool(),
      source: enumOf(SUPPLIER_SHEET_SOURCES),
      quoteId: id(false),
      quoteResponseId: id(false),
      orderId: id(false),
      scalePhotoDocumentId: id(false),
      confirmedAt: datetime(true),
      confirmedByUserId: id(false),
      review: enumOf(SUPPLIER_SHEET_REVIEWS, false),
      reviewedAt: datetime(),
      reviewedByUserId: id(false),
      reviewNote: text(),
    },
    indexes: [
      // Uma ficha por par: a segunda resposta atualiza a mesma linha.
      {
        key: "product_supplier_sheet_unique",
        type: "unique",
        columns: ["productId", "supplierId"],
      },
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_review", type: "key", columns: ["review"] },
    ],
  },
  supplier_lines: {
    label: "Fornecedores por linha de produto",
    columns: {
      supplierId: id(),
      lineId: id(),
      createdByUserId: id(false),
      familyConvertedAt: datetime(),
    },
    indexes: [
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_line", type: "key", columns: ["lineId"] },
    ],
  },
  materials: {
    label: "Materiais",
    columns: {
      namePt: str(80, true),
      nameEn: str(80, true),
      nameZh: str(80, true),
      nameKey: str(80, true),
      active: bool(),
      createdByUserId: id(false),
      updatedByUserId: id(false),
      sankhyaCode: str(20),
      name: str(200),
      syncedAt: datetime(),
    },
    indexes: [
      { key: "by_name_key", type: "unique", columns: ["nameKey"] },
      { key: "by_sankhya_code", type: "key", columns: ["sankhyaCode"] },
    ],
  },
  ncm_prices: {
    label: "Preço/kg por NCM",
    columns: {
      ncm: str(20, true),
      pricePerKg: float(),
      pricedAt: datetime(),
      pricedByUserId: id(false),
      requestedAt: datetime(),
    },
    indexes: [{ key: "by_ncm", type: "unique", columns: ["ncm"] }],
  },
  product_families: {
    label: "Categorias do grupo (Sankhya)",
    columns: {
      code: str(40, true),
      name: str(160, true),
      nameKey: str(80),
      active: bool(),
      syncedAt: datetime(),
      familyCode: str(40),
    },
    indexes: [{ key: "by_code", type: "unique", columns: ["code"] }],
  },
  identity_manuals: {
    label: "Manuais de identidade visual",
    columns: {
      name: str(120, true),
      documentId: id(false),
      layoutCodes: json(),
      createdByUserId: id(false),
      updatedByUserId: id(false),
    },
    indexes: [],
  },
  packaging_layouts: {
    label: "Layouts de embalagem criados no portal",
    columns: {
      name: str(120, true),
      link: str(500),
      sankhyaCode: str(40),
      triedAt: datetime(),
      syncError: str(300),
      createdByUserId: id(false),
    },
    indexes: [],
  },
  families: {
    label: "Famílias (agregam as Categorias do grupo)",
    columns: {
      code: str(40, true),
      name: str(160, true),
      nameEn: str(160),
      nameZh: str(160),
      requirements: json(),
      requiredCertifications: json(),
      prompts: json(),
      agencyId: id(false),
      division: enumOf(DIVISIONS, false),
    },
    indexes: [{ key: "by_code", type: "unique", columns: ["code"] }],
  },
  party_families: {
    label: "Famílias atendidas por parceiro",
    columns: {
      partyId: id(),
      familyCode: str(40, true),
      createdByUserId: id(false),
    },
    indexes: [
      { key: "by_party", type: "key", columns: ["partyId"] },
      { key: "by_family", type: "key", columns: ["familyCode"] },
    ],
  },
  purchase_decisions: {
    label: "Estratégias de compra",
    columns: {
      number: int(true),
      productId: id(false),
      lineId: id(false),
      demandIds: json(),
      quantity: float(true),
      choice: enumOf(PURCHASE_DECISION_CHOICES),
      reference: json(),
      note: text(),
      status: enumOf(PURCHASE_DECISION_STATUSES),
      chosenByUserId: id(),
      chosenAt: datetime(true),
      approvedByUserId: id(false),
      approvedAt: datetime(),
      approvalNote: text(),
      orderId: id(false),
      quoteId: id(false),
      // Estratégia de Compra por produto (dono, 18/11/2026).
      recipientIds: json(),
      sendId: id(false),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_product", type: "key", columns: ["productId"] },
    ],
  },
  purchase_strategy_sends: {
    label: "Envios da Estratégia de Compra (resultado por destinatário)",
    columns: {
      number: int(true),
      status: enumOf(STRATEGY_SEND_STATUSES),
      lines: jsonLarge(),
      createdByUserId: id(),
      lastRunAt: datetime(true),
      runs: int(true),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_creator", type: "key", columns: ["createdByUserId"] },
    ],
  },
  booking_invites: {
    label: "Convites para booking concorrente",
    columns: {
      number: int(true),
      groupId: id(),
      status: enumOf(BOOKING_INVITE_STATUSES),
      bookingItemId: id(),
      bookingLotId: id(),
      item: json(),
      partnerId: id(),
      message: text(),
      dueAt: datetime(),
      answeredAt: datetime(),
      answeredByUserId: id(false),
      answeredLotId: id(false),
      cancelledAt: datetime(),
      createdByUserId: id(),
    },
    indexes: [
      { key: "by_item", type: "key", columns: ["bookingItemId"] },
      { key: "by_partner", type: "key", columns: ["partnerId"] },
      { key: "by_group", type: "key", columns: ["groupId"] },
    ],
  },
  booking_gp_offers: {
    label: "Aceites dos Suppliers no book do GP",
    columns: {
      lotId: id(),
      partnerId: id(),
      status: enumOf(GP_OFFER_STATUSES),
      dueAt: datetime(true),
      currency: enumOf(SHEET_CURRENCIES, false),
      incoterm: enumOf(SHEET_INCOTERMS, false),
      prices: json(),
      totalUsd: float(),
      note: text(),
      answeredAt: datetime(),
      answeredByUserId: id(false),
      chat: jsonLarge(),
    },
    indexes: [
      { key: "by_lot", type: "key", columns: ["lotId"] },
      { key: "by_partner", type: "key", columns: ["partnerId"] },
    ],
  },
  supplier_requests: {
    label: "Solicitações ao fornecedor",
    columns: {
      portalOnly: bool(),
      number: int(true),
      status: enumOf(SUPPLIER_REQUEST_STATUSES),
      supplierId: id(),
      bookingItemId: id(),
      bookingLotId: id(),
      alternativeItemIds: json(),
      item: json(),
      quantity: int(true),
      unit: str(20, true),
      needs: text(),
      searchQuery: str(200),
      supplierCanDo: enumOf(YES_NO, false),
      supplierPrice: float(),
      supplierCurrency: enumOf(SHEET_CURRENCIES, false),
      supplierMoq: int(),
      supplierLeadTimeDays: int(),
      supplierIncoterm: enumOf(SHEET_INCOTERMS, false),
      supplierNote: text(),
      supplierTradingCode: str(60),
      respondedAt: datetime(),
      respondedByUserId: id(false),
      decidedAt: datetime(),
      decidedByUserId: id(false),
      decisionNote: str(500),
      createdByUserId: id(),
      productId: id(false),
      productAction: enumOf(["created", "linked"], false),
      productLinkedAt: datetime(),
      productLinkedByUserId: id(false),
      showcaseReleasedAt: datetime(),
      showcaseReleasedByUserId: id(false),
      erpCheckedAt: datetime(),
      negotiation: jsonLarge(),
      slaNotifiedAt: datetime(),
      orderId: id(false),
      batchId: id(false),
      schedule: json(),
      colorPlan: json(),
      aiAssets: json(),
      sampling: jsonLarge(),
      quoteResponseId: id(false),
      demandIds: json(),
      variant: json(),
      registration: jsonLarge(),
      registrationLock: json(),
      orderDraft: jsonLarge(),
      registrationChat: jsonLarge(),
      samplingNeed: enumOf(YES_NO, false),
    },
    indexes: [
      { key: "by_supplier", type: "key", columns: ["supplierId"] },
      { key: "by_item", type: "key", columns: ["bookingItemId"] },
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_product", type: "key", columns: ["productId"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
    ],
  },
  selection_groups: {
    label: "Grupos resolvidos da seleção de itens",
    columns: {
      status: enumOf(SELECTION_GROUP_STATUSES),
      itemIds: json(),
      chosenItemId: id(),
      quantity: int(true),
      needs: text(),
      supplierRequestId: id(false),
      requestedAt: datetime(),
      createdByUserId: id(),
      updatedByUserId: id(false),
      schedule: json(),
      colorPlan: json(),
      aiPrompts: json(),
      aiAssets: json(),
      packing: json(),
      supplierRequestIds: json(),
      artBrief: text(),
      demandIds: json(),
    },
    indexes: [
      { key: "by_status", type: "key", columns: ["status"] },
      { key: "by_chosen", type: "key", columns: ["chosenItemId"] },
    ],
  },
  stock_locations: {
    label: "Locais de estoque (Sankhya TGFLOC)",
    columns: {
      code: int(true),
      name: str(120, true),
      active: bool(),
      notes: text(),
      sankhyaCode: str(40),
    },
    indexes: [{ key: "code_unique", type: "unique", columns: ["code"] }],
  },
  commission_agreements: {
    label: "Acordos comerciais (comissões)",
    columns: {
      number: int(true),
      rootId: id(),
      version: int(true),
      name: str(160, true),
      status: enumOf(COMMISSION_AGREEMENT_STATUSES),
      category: str(60, true),
      priority: int(true),
      beneficiaryPartyId: id(false),
      beneficiaryType: str(120),
      scope: json(),
      validFrom: str(10),
      validTo: str(10),
      currency: str(3, true),
      generateOn: str(40, true),
      releaseOn: str(40, true),
      releaseMode: str(20, true),
      dueDays: int(true),
      components: jsonLarge(),
      notes: text(),
      createdByUserId: id(false),
      activatedAt: datetime(),
      activatedByUserId: id(false),
    },
    indexes: [
      { key: "by_root", type: "key", columns: ["rootId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  commission_entries: {
    label: "Lançamentos de comissão (apuração e ajustes)",
    columns: {
      key: str(200, true),
      kind: enumOf(["accrual", "adjustment"] as const),
      originalEntryId: id(false),
      orderId: id(),
      beneficiaryPartyId: id(),
      agreementId: id(),
      rootId: id(),
      version: int(true),
      category: str(60, true),
      currency: str(3, true),
      amount: float(true),
      released: float(true),
      paidAmount: float(true),
      status: enumOf(COMMISSION_ENTRY_STATUSES),
      referenceDate: datetime(true),
      eligibleAt: datetime(),
      dueAt: datetime(),
      approvedAt: datetime(),
      approvedByUserId: id(false),
      memory: jsonLarge(),
      note: text(),
    },
    indexes: [
      { key: "key_unique", type: "unique", columns: ["key"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_beneficiary", type: "key", columns: ["beneficiaryPartyId"] },
      { key: "by_status", type: "key", columns: ["status"] },
    ],
  },
  commission_payments: {
    label: "Liquidações de comissão",
    columns: {
      number: int(true),
      beneficiaryPartyId: id(),
      amount: float(true),
      currency: str(3, true),
      paidAt: datetime(true),
      reference: str(120),
      documentId: id(false),
      note: text(),
      allocations: json(),
      createdByUserId: id(false),
    },
    indexes: [
      { key: "by_beneficiary", type: "key", columns: ["beneficiaryPartyId"] },
    ],
  },
  commission_events: {
    label: "Fatos confirmados à mão para a comissão",
    columns: {
      orderId: id(),
      event: str(40, true),
      note: text(),
      documentId: id(false),
      createdByUserId: id(false),
    },
    indexes: [{ key: "by_order", type: "key", columns: ["orderId"] }],
  },
  team_areas: {
    label: "Áreas da equipe (Marketing, Financeiro, Comex...)",
    columns: {
      name: str(120, true),
      active: bool(),
      createdByUserId: id(false),
      updatedByUserId: id(false),
    },
  },
  team_positions: {
    label: "Cargos da equipe (Analista Financeiro Jr, Vendedor Sênior...)",
    columns: {
      name: str(120, true),
      areaId: id(false),
      active: bool(),
      functions: json(),
      createdByUserId: id(false),
      updatedByUserId: id(false),
    },
    indexes: [{ key: "by_area", type: "key", columns: ["areaId"] }],
  },
  team_pending: {
    label: "Equipe aguardando e-mail (o login é criado depois)",
    columns: {
      name: str(120, true),
      status: enumOf(TEAM_PENDING_STATUSES),
      positionId: id(false),
      areaId: id(false),
      jobLevel: enumOf(JOB_LEVELS, false),
      functions: json(),
      reviewNote: str(500),
      source: str(200),
      userId: id(false),
      createdByUserId: id(false),
      updatedByUserId: id(false),
    },
    indexes: [{ key: "by_status", type: "key", columns: ["status"] }],
  },
  partner_types: {
    label: "Tipos de parceiro (catálogo administrável)",
    columns: {
      key: str(80, true),
      builtin: str(40),
      name: str(120, true),
      nameEn: str(120),
      nameZh: str(120),
      description: str(500),
      active: bool(),
      loginClass: str(40),
      createdByUserId: id(false),
      updatedByUserId: id(false),
    },
    indexes: [{ key: "key_unique", type: "unique", columns: ["key"] }],
  },
  payment_plans: {
    label: "Formas de pagamento do cliente (parcelas, alçada e juros)",
    columns: {
      name: str(160, true),
      installments: json(),
      requiresApproval: bool(),
      approverUserId: id(false),
      monthlyInterestPercent: float(),
      active: bool(),
      sortOrder: int(),
      updatedByUserId: id(false),
    },
  },
  payment_conditions: {
    label: "Condições de pagamento (Sankhya TGFTPV)",
    columns: {
      code: int(true),
      name: str(160, true),
      active: bool(),
      notes: text(),
      source: enumOf(["sankhya", "portal"] as const),
      updatedByUserId: id(false),
      // Parte do portal da condição usada com o cliente (dono, 03/12/2026).
      installments: json(),
      requiresApproval: bool(),
      approverUserId: id(false),
      monthlyInterestPercent: float(),
      customerUse: bool(),
      // "Ativa" escolhida no portal (dono, 22/12/2026).
      activeOverride: bool(),
    },
    indexes: [{ key: "code_unique", type: "unique", columns: ["code"] }],
  },
  process_events: {
    label: "Eventos de processo (regras de status → estoque e Sankhya)",
    columns: {
      event: str(80, true),
      requestId: id(false),
      orderId: id(false),
      stockAction: str(20),
      sankhyaAction: str(20),
      top: int(),
      status: enumOf(["done", "simulated", "skipped", "error"] as const),
      detail: text(),
      nunotaBefore: str(40),
      nunotaAfter: str(40),
      createdByUserId: id(false),
      entity: str(40),
      entityId: id(false),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_request", type: "key", columns: ["requestId"] },
      { key: "by_event", type: "key", columns: ["event"] },
      { key: "by_entity", type: "key", columns: ["entityId"] },
    ],
  },
  order_summaries: {
    label:
      "Resumo dos pedidos (Control Tower; derivado, recalculado por evento)",
    columns: {
      orderId: id(),
      number: int(),
      status: str(40),
      live: bool(),
      version: int(),
      facts: jsonLarge(),
      computedAt: datetime(),
      kpi: json(),
      tasks: jsonLarge(),
      hasTasks: bool(),
    },
    indexes: [
      { key: "by_order", type: "key", columns: ["orderId"] },
      { key: "by_live", type: "key", columns: ["live"] },
      { key: "by_has_tasks", type: "key", columns: ["hasTasks"] },
    ],
  },
  kpi_snapshots: {
    label: "Indicadores prontos (derivado; recalculado por evento)",
    columns: {
      key: str(60, true),
      version: int(),
      data: jsonLarge(),
      validUntil: datetime(),
      computedAt: datetime(),
    },
    indexes: [{ key: "by_key", type: "unique", columns: ["key"] }],
  },
  training_progress: {
    label: "Treinamento: andamento por login e curso",
    columns: {
      userId: id(),
      course: str(20, true),
      lang: str(4),
      startedAt: datetime(),
      lastAt: datetime(),
      activeSeconds: int(),
      outline: json(),
      modules: jsonLarge(),
      finalAttempts: json(),
      finalBest: int(),
      passedAt: datetime(),
    },
    indexes: [
      { key: "by_user_course", type: "unique", columns: ["userId", "course"] },
      { key: "by_course", type: "key", columns: ["course"] },
    ],
  },
  step_touches: {
    label: "1º acesso e 1º download do passo",
    columns: {
      kind: enumOf(STEP_TOUCH_KINDS),
      stepId: str(60, true),
      subject: str(30, true),
      subjectId: id(),
      itemId: id(false),
      userId: id(),
      partyId: id(false),
      wellmix: bool(),
      target: str(200, true),
      label: str(255),
      at: datetime(true),
    },
    indexes: [
      { key: "by_subject", type: "key", columns: ["subject", "subjectId"] },
    ],
  },
  product_chat_messages: {
    label: "Conversa do produto no passo (Agência e Supplier)",
    columns: {
      orderId: id(),
      orderItemId: id(),
      stepId: str(60, true),
      authorUserId: id(),
      side: str(20, true),
      body: text(true),
      attachmentDocumentId: id(false),
    },
    indexes: [
      { key: "by_item", type: "key", columns: ["orderItemId"] },
      { key: "by_order", type: "key", columns: ["orderId"] },
    ],
  },
};

/* ------------------------------------------------------------------------ */
/* Padrões das colunas adicionadas depois do MVP                              */
/* ------------------------------------------------------------------------ */

/**
 * Registros antigos ficam com estas colunas nulas; quem cria registros novos
 * espalha os padrões (`{ ...PARTY_EXTRA_DEFAULTS, ...dados }`) para não ter de
 * conhecer cada coluna nova.
 */
export const PARTY_EXTRA_DEFAULTS = {
  city: null,
  address: null,
  contactName: null,
  wechat: null,
  operationMode: null,
  radar: null,
  radarNotes: null,
  importerId: null,
  bankBeneficiary: null,
  bankName: null,
  bankAccount: null,
  bankSwift: null,
  bankAddress: null,
} satisfies Partial<Party>;

export const USER_EXTRA_DEFAULTS = {
  importerId: null,
} satisfies Partial<User>;

export const LINE_EXTRA_DEFAULTS = {
  requiredCertifications: null,
  prompts: null,
} satisfies Partial<ProductLine>;

export const ORDER_EXTRA_DEFAULTS = {
  operationMode: null,
  requestedByUserId: null,
} satisfies Partial<Order>;

export const PAYMENT_EXTRA_DEFAULTS = {
  kitId: null,
} satisfies Partial<Payment>;

export const PRODUCT_EXTRA_DEFAULTS = {
  supplierId: null,
  supplierSku: null,
  category: null,
  material: null,
  color: null,
  pantone: null,
  moq: null,
  price: null,
  currency: null,
  masterBoxQty: null,
  innerBoxQty: null,
  netWeightKg: null,
  grossWeightKg: null,
  widthCm: null,
  heightCm: null,
  lengthCm: null,
  boxLengthCm: null,
  boxWidthCm: null,
  boxHeightCm: null,
  cbm: null,
  notes: null,
  source: null,
  negotiatedAt: null,
  sourcingItemId: null,
  primaryPhotoDocumentId: null,
  ncm: null,
  priceTiers: null,
} satisfies Partial<Product>;

export const REQUEST_EXTRA_DEFAULTS = {
  origin: null,
  sourceOrderId: null,
  requestedForUserId: null,
} satisfies Partial<Request>;

export const DOCUMENT_EXTRA_DEFAULTS = {
  productId: null,
  sourcingItemId: null,
  kitId: null,
  imageHash: null,
} satisfies Partial<Document>;

export const BUCKET_ID = "arquivos";

/**
 * Extensões que o armazenamento (bucket `arquivos`) aceita: todo
 * tipo aceito nos documentos e no chat (`src/lib/services/documents.ts`)
 * precisa estar aqui (o teste bucket-extensions confere).
 */
export const BUCKET_EXTENSIONS = [
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "heic",
  "heif",
  "xlsx",
  "xlsm",
  "xls",
  "csv",
  "json",
  "zip",
  "ai",
  "svg",
  "psd",
  "eps",
  "cdr",
  "tif",
  "tiff",
  // XML da DI/DUIMP, foto .jfif do Windows e PostScript.
  "xml",
  "jfif",
  "ps",
  // Só do chat: GIF, Word, PowerPoint, texto e vídeo.
  "gif",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "txt",
  "mp4",
  "m4v",
  "mov",
  "qt",
  "webm",
  "3gp",
] as const;

/** 50 MB por arquivo; vídeo maior é reduzido no aparelho. */
export const BUCKET_MAX_BYTES = 50_000_000;
