import type { DictionaryKey } from "@/i18n/dictionaries";
import { businessDeadline } from "@/lib/sla";
// Só os tipos (a lista das pendências e dos casos do menu): nada do servidor.
import type { FlowCase } from "@/lib/services/flow";
import type { Settings } from "@/lib/settings";

/*
 * Prazo de toda atividade e pendência, configurável no portal (dono,
 * 24/12/2026; docs/SLA_PANEL.md, "Toda atividade tem prazo configurável").
 *
 * `ACTIVITY_DUES`: as atividades cujo prazo se escolhe em Configurações →
 * "Prazo de cada atividade", na aba do assunto, com o padrão em dias.
 * `DUE_RULES`: de onde sai o prazo de cada tipo de pendência. O tipo novo
 * não compila sem uma regra: nenhuma pendência nasce sem prazo. Regra pura;
 * quem lê as Configurações é `src/lib/services/activity-due.ts`.
 */

/** A aba das Configurações em que o prazo fica. */
export type ActivityTab = "book" | "vendas" | "pedido" | "entrega";

export interface ActivityDue {
  tab: ActivityTab;
  /** Padrão, em dias, enquanto o administrador não escolhe outro. */
  days: number;
  /** Dias úteis (segunda a sexta); sem isto, dias corridos. */
  business?: true;
  /** O nome da atividade: o mesmo do filtro das Pendências, quando existe. */
  label: DictionaryKey;
}

export const ACTIVITY_DUES = {
  // Book e Pre-order
  partner_book_preparing: {
    tab: "book",
    days: 5,
    label: "activityDue.partner_book_preparing",
  },
  book_draft: { tab: "book", days: 2, label: "activityDue.book_draft" },
  book_work: { tab: "book", days: 5, label: "activityDue.book_work" },
  demand_book: { tab: "book", days: 2, label: "tasks.group.demand_book" },
  demand_final: { tab: "book", days: 2, label: "tasks.group.demand_final" },
  supplier_login: { tab: "book", days: 1, label: "tasks.group.supplier_login" },
  ncm_classify: { tab: "book", days: 2, label: "tasks.group.ncm_classify" },
  sampling_validate: {
    tab: "book",
    days: 2,
    label: "tasks.group.sampling_validate",
  },
  product_approve: {
    tab: "book",
    days: 1,
    label: "tasks.group.product_approve",
  },
  supplier_sheet_review: {
    tab: "book",
    days: 2,
    label: "tasks.group.supplier_sheet_review",
  },
  inquiry_order: { tab: "book", days: 2, label: "tasks.group.inquiry_order" },
  sourcing_demand: {
    tab: "book",
    days: 5,
    label: "tasks.group.sourcing_demand",
  },

  // Trade Sales e vendas
  request_draft: {
    tab: "vendas",
    days: 2,
    label: "activityDue.request_draft",
  },
  customer_confirm: {
    tab: "vendas",
    days: 3,
    label: "tasks.group.customer_confirm",
  },
  customer_login: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.customer_login",
  },
  purchase_strategy: {
    tab: "vendas",
    days: 2,
    label: "tasks.group.purchase_strategy",
  },
  purchase_strategy_approve: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.purchase_strategy_approve",
  },
  purchase_strategy_order: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.purchase_strategy_order",
  },
  purchase_strategy_send: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.purchase_strategy_send",
  },
  purchase_quote_choose: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.purchase_quote_choose",
  },
  purchase_quote_empty: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.purchase_quote_empty",
  },
  purchase_quote_inner: {
    tab: "vendas",
    days: 1,
    label: "tasks.group.purchase_quote_inner",
  },
  sales_sample: { tab: "vendas", days: 7, label: "activityDue.sales_sample" },
  sales_product: { tab: "vendas", days: 7, label: "activityDue.sales_product" },
  sales_sale: { tab: "vendas", days: 3, label: "activityDue.sales_sale" },
  attendance_confirm: {
    tab: "vendas",
    days: 3,
    label: "tasks.group.attendance_confirm",
  },
  after_sales: { tab: "vendas", days: 7, label: "tasks.group.after_sales" },
  message_reply: {
    tab: "vendas",
    days: 1,
    business: true,
    label: "tasks.group.message_reply",
  },
  showcase: { tab: "vendas", days: 5, label: "activityDue.showcase" },

  // Pedido e produção
  agency_pool: {
    tab: "pedido",
    days: 2,
    label: "activityDue.agency_pool",
  },
  photo_request_review: {
    tab: "pedido",
    days: 2,
    label: "tasks.group.photo_request_review",
  },
  art_fix: { tab: "pedido", days: 2, label: "tasks.group.art_fix" },
  confirm_receipt: {
    tab: "pedido",
    days: 3,
    label: "tasks.group.confirm_receipt",
  },
  inspection_due: {
    tab: "pedido",
    days: 7,
    label: "activityDue.inspection_due",
  },
  production_follow_1: {
    tab: "pedido",
    days: 5,
    label: "activityDue.production_follow_1",
  },
  production_follow_2: {
    tab: "pedido",
    days: 15,
    label: "activityDue.production_follow_2",
  },
  production_follow_3: {
    tab: "pedido",
    days: 25,
    label: "activityDue.production_follow_3",
  },
  sku_fix: { tab: "pedido", days: 3, label: "tasks.group.sku_fix" },
  sku_inspection: {
    tab: "pedido",
    days: 3,
    label: "tasks.group.sku_inspection",
  },
  etd_change: { tab: "pedido", days: 1, label: "tasks.group.etd_change" },
  freight_booking: {
    tab: "pedido",
    days: 2,
    label: "tasks.group.freight_booking",
  },
  freight_quote: { tab: "pedido", days: 2, label: "activityDue.freight_quote" },
  real_media: { tab: "pedido", days: 5, label: "tasks.group.real_media" },
  review: { tab: "pedido", days: 2, label: "activityDue.review" },
  sankhya_error: { tab: "pedido", days: 1, label: "activityDue.sankhya_error" },

  // Entrega e containers
  showroom_receive: {
    tab: "entrega",
    days: 2,
    label: "activityDue.showroom_receive",
  },
  quality_check: {
    tab: "entrega",
    days: 2,
    label: "activityDue.quality_check",
  },
  divergence_lot: {
    tab: "entrega",
    days: 3,
    label: "tasks.group.divergence_lot",
  },
  stock_count: { tab: "entrega", days: 3, label: "activityDue.stock_count" },
} as const satisfies Record<string, ActivityDue>;

export type ActivityKey = keyof typeof ACTIVITY_DUES;

export const ACTIVITY_KEYS = Object.keys(ACTIVITY_DUES) as ActivityKey[];

export const activityDue = (key: ActivityKey): ActivityDue =>
  ACTIVITY_DUES[key];

/** Limites do campo nas Configurações, em dias (zero: no mesmo dia). */
export const ACTIVITY_DUE_MIN = 0;
export const ACTIVITY_DUE_MAX = 365;

export type ActivityDays = Readonly<Record<ActivityKey, number>>;

const validDays = (v: unknown): v is number =>
  typeof v === "number" &&
  Number.isInteger(v) &&
  v >= ACTIVITY_DUE_MIN &&
  v <= ACTIVITY_DUE_MAX;

/** Os dias de cada atividade: o gravado nas Configurações ou o padrão. */
export function activityDaysOf(
  settings: { activityDueDays?: Record<string, number> | null } = {},
): ActivityDays {
  const stored = settings.activityDueDays ?? {};
  return Object.fromEntries(
    ACTIVITY_KEYS.map((key) => [
      key,
      validDays(stored[key]) ? stored[key] : ACTIVITY_DUES[key].days,
    ]),
  ) as Record<ActivityKey, number>;
}

/** Uma data (ISO ou AAAA-MM-DD) mais N dias corridos; nulo sem a data. */
export function plusDays(
  from: string | null | undefined,
  days: number,
): string | null {
  const at = from ? Date.parse(from) : NaN;
  return Number.isNaN(at)
    ? null
    : new Date(at + days * 86_400_000).toISOString();
}

/** Prazo de uma atividade: de quando ela começou mais os dias dela. */
export function activityDueAt(
  key: ActivityKey,
  since: string | null | undefined,
  days: ActivityDays,
): string | null {
  if (!since) return null;
  return activityDue(key).business
    ? businessDeadline(since, days[key])
    : plusDays(since, days[key]);
}

/**
 * O prazo do book pela situação dele: preencher (o parceiro), fechar o
 * rascunho ou trabalhar os itens. Travado por alguém, vale o da trava
 * (`bookClock`); com os itens trabalhados, nada espera.
 */
export function bookDueAt(
  lot: {
    status: string;
    createdAt: string;
    statusChangedAt?: string | null;
    workDoneAt?: string | null;
  },
  days: ActivityDays,
): string | null {
  const since = lot.statusChangedAt ?? lot.createdAt;
  if (lot.status === "preparing")
    return activityDueAt("partner_book_preparing", lot.createdAt, days);
  if (lot.status === "draft") return activityDueAt("book_draft", since, days);
  return !lot.workDoneAt &&
    (lot.status === "closed" || lot.status === "in_progress")
    ? activityDueAt("book_work", since, days)
    : null;
}

/* ------------------------------------------------------------------------ */
/* De onde sai o prazo de cada tipo de pendência                             */
/* ------------------------------------------------------------------------ */

/** Os dias dos acompanhamentos da produção, na ordem de `FOLLOWUP_DAYS`. */
export const followupDaysOf = (
  days: ActivityDays,
): [number, number, number] => [
  days.production_follow_1,
  days.production_follow_2,
  days.production_follow_3,
];

/** Um prazo em dias que já tinha campo próprio nas Configurações. */
export type DaysSetting =
  | "purchaseRegistrationSlaDays"
  | "purchaseArtReviewSlaDays"
  | "purchaseSignatureSlaDays";

export type DueRule =
  /** "Prazo de cada atividade", contado de quando ela começou. */
  | { activity: ActivityKey }
  /** Outro prazo em dias das Configurações, contado de quando começou. */
  | { days: DaysSetting }
  /** "Prazo por marco": o do marco do pedido em que a atividade está. */
  | { milestone: true }
  /** Quem monta a pendência já traz o prazo, deste campo das Configurações. */
  | { own: keyof Settings }
  /** A data é escolhida por uma pessoa no próprio registro. */
  | { date: true };

export const DUE_RULES: Readonly<Record<FlowCase["kind"], DueRule>> = {
  requirement: { milestone: true },
  import_step: { milestone: true },
  import_validate: { milestone: true },
  cert_step: { milestone: true },
  cert_validate: { milestone: true },
  preproduction_plan: { milestone: true },
  receiving_storage: { milestone: true },
  receiving_return: { milestone: true },

  product_registration: { days: "purchaseRegistrationSlaDays" },
  product_registration_video: { days: "purchaseRegistrationSlaDays" },
  art_review: { days: "purchaseArtReviewSlaDays" },
  contract_sign: { days: "purchaseSignatureSlaDays" },

  booking_invite: { own: "bookingInviteSlaDays" },
  new_request: { own: "quoteSlaBusinessDays" },
  replenishment_request: { own: "quoteSlaBusinessDays" },
  purchase_quote_answer: { own: "purchaseQuoteHours" },
  supplier_request: { own: "supplierRequestSlaMinutes" },
  sampling: { own: "samplingSlaDays" },
  order_photo: { own: "agencyLockSlaDays" },
  freight_answer: { own: "freightBookingAnswerDays" },
  freight_advance: { own: "freightAdvanceAnswerDays" },
  invoice_due: { own: "invoiceDays" },
  customer_attendance: { own: "attendanceSlaDays" },

  supplier_payment: { date: true },
  trade_activity: { date: true },

  // O primeiro acompanhamento; a data de cada um vem de `followupsOpen`.
  production_follow: { activity: "production_follow_1" },
  partner_book_preparing: { activity: "partner_book_preparing" },
  book_draft: { activity: "book_draft" },
  demand_book: { activity: "demand_book" },
  demand_final: { activity: "demand_final" },
  supplier_login: { activity: "supplier_login" },
  ncm_classify: { activity: "ncm_classify" },
  sampling_validate: { activity: "sampling_validate" },
  product_approve: { activity: "product_approve" },
  supplier_sheet_review: { activity: "supplier_sheet_review" },
  inquiry_order: { activity: "inquiry_order" },
  sourcing_demand: { activity: "sourcing_demand" },
  customer_confirm: { activity: "customer_confirm" },
  customer_login: { activity: "customer_login" },
  purchase_strategy: { activity: "purchase_strategy" },
  purchase_strategy_approve: { activity: "purchase_strategy_approve" },
  purchase_strategy_order: { activity: "purchase_strategy_order" },
  purchase_strategy_send: { activity: "purchase_strategy_send" },
  purchase_quote_choose: { activity: "purchase_quote_choose" },
  purchase_quote_empty: { activity: "purchase_quote_empty" },
  purchase_quote_inner: { activity: "purchase_quote_inner" },
  sales_sample: { activity: "sales_sample" },
  sales_product: { activity: "sales_product" },
  sales_sale: { activity: "sales_sale" },
  attendance_confirm: { activity: "attendance_confirm" },
  after_sales: { activity: "after_sales" },
  message_reply: { activity: "message_reply" },
  // No bolsão; com quem faz, o prazo da trava (`agencyLockSlaDays`).
  photo_request: { activity: "agency_pool" },
  photo_request_review: { activity: "photo_request_review" },
  art_fix: { activity: "art_fix" },
  confirm_receipt: { activity: "confirm_receipt" },
  sku_fix: { activity: "sku_fix" },
  sku_inspection: { activity: "sku_inspection" },
  etd_change: { activity: "etd_change" },
  freight_booking: { activity: "freight_booking" },
  freight_quote: { activity: "freight_quote" },
  real_media: { activity: "real_media" },
  review: { activity: "review" },
  showroom_receive: { activity: "showroom_receive" },
  quality_check: { activity: "quality_check" },
  divergence_lot: { activity: "divergence_lot" },
};
