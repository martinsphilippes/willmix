import "server-only";
import { realName } from "@/lib/placeholder-name";
import { columnsExcept, listColumns } from "@/lib/db/lookup";

import {
  getStore,
  type Order,
  type OrderItem,
  type Party,
  type Payment,
  type PaymentTermInstallment,
  type Requirement,
  type User,
} from "@/lib/db";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import {
  INSTALLMENT_STATUS_ORDER,
  MAX_TERM_DAYS,
  MAX_TERM_INSTALLMENTS,
  buildSupplierSchedule,
  installmentFromNote,
  parseTerms,
  paymentEventsFor,
  supplierEvents,
  sortTerms,
  termsTotal,
  type EventMilestone,
  type ScheduleInstallment,
  type SupplierSchedule,
} from "@/lib/supplier-terms";
import { readSetting, writeSetting } from "@/lib/integrations/sankhya-settings";
import { audit } from "./audit";
import { notify } from "./notifications";
import { servesFamilies } from "@/lib/party-families";
import { brasiliaDay } from "@/lib/dates";

/*
 * Condição de pagamento ao fornecedor: configurada no cadastro dele (só a
 * Wellmix), copiada no pedido quando o pedido nasce e transformada em
 * parcelas com vencimento. O pagamento não segura mais o fluxo do pedido.
 */

export class SupplierTermsError extends Error {}

export type TermsSource = "order" | "supplier";

/** A condição que vale para o pedido: a copiada nele ou, nos antigos, a atual do fornecedor. */
export function termsForOrder(
  order: Order,
  supplier: Party | null,
): { terms: PaymentTermInstallment[] | null; source: TermsSource | null } {
  const own = parseTerms(order.supplierPaymentTerms ?? null);
  if (own) return { terms: own, source: "order" };
  const current = parseTerms(supplier?.paymentTerms ?? null);
  if (current) return { terms: current, source: "supplier" };
  return { terms: null, source: null };
}

const describe = (terms: PaymentTermInstallment[] | null) =>
  terms?.length
    ? terms.map((t) => `${t.percent}% ${t.base}+${t.days}d`).join(" · ")
    : "sem condição";

/** Salva a condição no cadastro do fornecedor (só a Wellmix). Lista vazia = não configurada. */
export async function saveSupplierPaymentTerms(
  user: User,
  partyId: string,
  input: { terms: PaymentTermInstallment[]; note: string | null },
): Promise<Party> {
  if (!isWellmix(user)) throw new ForbiddenError();
  const store = getStore();
  const party = await store.get("parties", partyId);
  if (!party) throw new SupplierTermsError("not_found");
  // Fornecedor, Trading, Supplier e Factory: quem pode vencer a cotação de
  // compra vira o fornecedor do pedido (docs/PARTNER_FAMILIES.md, decisão 1).
  if (!servesFamilies(party.type)) throw new SupplierTermsError("not_supplier");
  if (input.terms.length > MAX_TERM_INSTALLMENTS)
    throw new SupplierTermsError("terms_too_many");
  for (const term of input.terms)
    if (
      !(term.percent > 0) ||
      term.percent > 100 ||
      !Number.isInteger(term.days) ||
      term.days < 0 ||
      term.days > MAX_TERM_DAYS
    )
      throw new SupplierTermsError("terms_invalid");
  // Salva na ordem em que vencem: a parcela 1 é a primeira a vencer.
  const terms = input.terms.length ? parseTerms(sortTerms(input.terms)) : null;
  if (input.terms.length && !terms) {
    throw new SupplierTermsError(
      Math.round(termsTotal(input.terms) * 100) !== 10_000
        ? "terms_total"
        : "terms_invalid",
    );
  }
  const note = input.note?.trim() || null;
  const before = {
    paymentTerms: parseTerms(party.paymentTerms ?? null),
    paymentTermsNote: party.paymentTermsNote ?? null,
  };
  const updated = await store.update("parties", partyId, {
    paymentTerms: terms,
    paymentTermsNote: note,
  });
  await audit(
    user,
    "party.payment_terms",
    "party",
    partyId,
    `${party.name}: ${describe(terms)}`,
    before,
    { paymentTerms: terms, paymentTermsNote: note },
  );
  // Pedidos de compra esperando a condição (sinal ou conta corrente).
  const { refreshGatesForSupplier } = await import("./purchase-gates");
  await refreshGatesForSupplier(partyId, user);
  return updated;
}

/**
 * Copia a condição atual do fornecedor no pedido que acaba de nascer. Nunca
 * impede o pedido: sem condição, ou com a coluna ainda não publicada no
 * Appwrite, o pedido segue (e usa a condição atual do fornecedor).
 */
export async function snapshotOrderPaymentTerms(order: Order): Promise<void> {
  try {
    const store = getStore();
    const supplier = await store.get("parties", order.supplierId);
    const terms = parseTerms(supplier?.paymentTerms ?? null);
    if (terms)
      await store.update("orders", order.id, { supplierPaymentTerms: terms });
  } catch (error) {
    console.warn("[supplier-terms] condição não copiada no pedido", error);
  }
}

/** Troca a condição do pedido pela atual do cadastro do fornecedor (só a Wellmix). */
export async function applySupplierTermsToOrder(
  user: User,
  orderId: string,
): Promise<void> {
  if (!isWellmix(user)) throw new ForbiddenError();
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order) throw new SupplierTermsError("not_found");
  const [supplier, paid] = await Promise.all([
    store.get("parties", order.supplierId),
    store.list("payments", {
      filter: { orderId, direction: "supplier_out" },
      limit: 1,
    }),
  ]);
  const terms = parseTerms(supplier?.paymentTerms ?? null);
  if (!terms) throw new SupplierTermsError("terms_missing");
  // Com dinheiro já lançado pela condição do pedido, trocar a condição
  // mudaria a parcela que esse dinheiro pagou.
  if (paid.length) throw new SupplierTermsError("terms_has_payments");
  const before = parseTerms(order.supplierPaymentTerms ?? null);
  await store.update("orders", orderId, { supplierPaymentTerms: terms });
  await audit(
    user,
    "order.payment_terms",
    "order",
    orderId,
    `Pedido #${order.number}: ${describe(terms)}`,
    { supplierPaymentTerms: before },
    { supplierPaymentTerms: terms },
  );
  const { refreshPurchaseGates } = await import("./purchase-gates");
  await refreshPurchaseGates(orderId, user);
}

export interface OrderPayable {
  order: Order;
  supplier: Party | null;
  productName: string;
  schedule: SupplierSchedule;
  source: TermsSource | null;
  /**
   * Pedido antigo: quando o fornecedor confirmou o recebimento pela etapa de
   * pagamento. Pagamentos registrados até ali já foram recebidos; os
   * registrados depois seguem pedindo a confirmação dele.
   */
  legacyReceivedAt: string | null;
}

/** Itens da etapa antiga de pagamento: quem marcou, pagou no fluxo antigo. */
export const LEGACY_PAYMENT_KEYS = ["payment_registered", "payment_received"];

/**
 * Pedido de antes da mudança pago pela etapa "Pagamento ao fornecedor" (algum
 * item dela concluído). Os pedidos novos não têm itens nessa etapa, e liberar
 * um pedido parado não conclui item nenhum.
 */
function paidInOldFlow(requirements: Requirement[]) {
  return requirements.some(
    (r) => LEGACY_PAYMENT_KEYS.includes(r.key) && r.status === "done",
  );
}

/** Quando o fornecedor confirmou o recebimento pela etapa antiga (o mais recente). */
export function legacyReceivedAt(
  requirements: Array<
    Pick<Requirement, "key" | "status" | "submittedAt" | "updatedAt">
  >,
): string | null {
  const times = requirements
    .filter((r) => r.key === "payment_received" && r.status === "done")
    .map((r) => r.submittedAt ?? r.updatedAt)
    .filter((t): t is string => !!t)
    .sort();
  return times.at(-1) ?? null;
}

/** Pagamento que já existia quando o fornecedor confirmou pela etapa antiga. */
export function receivedInOldFlow(
  payment: Pick<Payment, "createdAt">,
  receivedAt: string | null,
): boolean {
  return (
    !!receivedAt && Date.parse(payment.createdAt) <= Date.parse(receivedAt)
  );
}

/**
 * Requisitos que o cronograma usa: data de embarque, embarque confirmado,
 * entrega e recebimento (fase 5g, no lugar das datas das etapas) e os itens
 * do pagamento antigo.
 */
export const SCHEDULE_REQUIREMENT_KEYS = [
  "ship_date",
  "shipped",
  "delivered",
  "receipt_confirmed",
  ...LEGACY_PAYMENT_KEYS,
];

/** Marcos gravados que o cronograma usa (sem a data do item). */
export const SCHEDULE_MILESTONE_KEYS = ["shipment", "delivery"];

export function payableFor(
  order: Order,
  supplier: Party | null,
  payments: Payment[],
  milestones: EventMilestone[],
  requirements: Requirement[],
  items: OrderItem[],
  today: string,
  /** O ETD do pedido e os dias até o ETA (`etaTravelDays`). */
  plan: { etd: string | null; travelDays: number },
): OrderPayable {
  // A inspeção não tem parcela: o valor e a condição são do pedido dela
  // (dono, 23/12/2026; docs/FREIGHT_BOOKING.md, seção 7).
  const { terms, source } = order.splitOfOrderId
    ? { terms: null, source: null }
    : termsForOrder(order, supplier);
  const schedule = buildSupplierSchedule({
    total: order.fobTotal,
    currency: order.fobCurrency ?? "USD",
    terms,
    events: supplierEvents(
      paymentEventsFor(order, requirements, milestones),
      plan.etd,
      plan.travelDays,
    ),
    payments: payments
      .filter((p) => p.direction === "supplier_out")
      .map((p) => ({
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        // "Parcela 1/2" gravado pelo portal liga o pagamento à parcela.
        installment: terms ? installmentFromNote(p.note, terms.length) : null,
      })),
    today,
    cancelled: order.status === "CANCELLED",
    legacySettled: paidInOldFlow(requirements),
  });
  return {
    order,
    supplier,
    // Nome de exemplo ("Produto novo XPTO") vale como ausente.
    productName: realName(items[0]?.name) ?? "—",
    schedule,
    source,
    legacyReceivedAt: legacyReceivedAt(requirements),
  };
}

/** Dias do ETD ao ETA: o trânsito e a margem das Configurações. */
export async function etaTravelDays(): Promise<number> {
  const { getSettings } = await import("@/lib/settings");
  const s = await getSettings();
  return s.freightTransitDays + s.etaMarginDays;
}

/** Cronograma de pagamento de um pedido (card do pedido e valor a pagar agora). */
export async function orderPayable(order: Order): Promise<OrderPayable> {
  const store = getStore();
  const [supplier, payments, milestones, items, tracks] = await Promise.all([
    store.get("parties", order.supplierId),
    store.list("payments", {
      filter: { orderId: order.id, direction: "supplier_out" },
    }),
    store
      .list("order_milestones", {
        filter: { orderId: order.id, key: SCHEDULE_MILESTONE_KEYS },
      })
      .catch(() => []),
    store.list("order_items", { filter: { orderId: order.id }, limit: 1 }),
    store
      .list("production_tracks", { filter: { orderId: order.id }, limit: 1 })
      .catch(() => []),
  ]);
  const requirements = await store.list("requirements", {
    filter: { orderId: order.id, key: SCHEDULE_REQUIREMENT_KEYS },
  });
  return payableFor(
    order,
    supplier,
    payments,
    milestones,
    requirements,
    items,
    brasiliaDay(),
    {
      etd: tracks[0]?.etd ?? null,
      travelDays: await etaTravelDays(),
    },
  );
}

/**
 * Cronograma de todos os pedidos (Contas a pagar) ou de um fornecedor (conta
 * corrente dele). Pedido cancelado entra com as parcelas "canceladas" (o que
 * já foi pago continua aparecendo).
 */
export async function listPayables(
  filter: {
    supplierId?: string;
    /**
     * Sem os pedidos do histórico do Sankhya em espera (docs/SANKHYA.md):
     * as pendências (tasks.ts) só olham os outros. Contas a pagar lê todos.
     */
    live?: boolean;
    /**
     * Dia (AAAA-MM-DD, Brasília) da situação das parcelas (vencida, a
     * vencer, agendada). Sem ele, hoje pelo relógio. Quem monta uma tela num
     * "agora" dado (os quadros da Control Tower) passa o dia desse "agora",
     * como o caminho do resumo faz (docs/RESUMOS.md).
     */
    today?: string;
  } = {},
): Promise<OrderPayable[]> {
  const store = getStore();
  const today = filter.today ?? brasiliaDay();
  // Com a chave presente (mesmo vazia), só os pedidos daquele fornecedor.
  // Sem a cópia do registro do ERP (sankhyaRefs), que era mais da metade de
  // pedidos, pagamentos, itens e parceiros (com milhares de pedidos do
  // Sankhya, a Control Tower estourava a memória).
  const orders = await listColumns(
    store,
    "orders",
    columnsExcept("orders", ["sankhyaRefs"]),
    {
      filter: {
        ...("supplierId" in filter
          ? { supplierId: filter.supplierId ?? "" }
          : {}),
        ...(filter.live ? { held: null } : {}),
        // As inspeções não têm parcela: são do pedido delas.
        splitOfOrderId: null,
      },
      orderBy: "number",
      direction: "desc",
    },
  );
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const supplierIds = [...new Set(orders.map((o) => o.supplierId))];
  // Do resumo por pedido (docs/RESUMOS.md): pagamentos, marcos e itens do
  // cronograma sem ler as tabelas de pagamentos, marcos e requisitos.
  const { factsForOrders } = await import("./order-summary");
  // Só pagamentos, marcos, itens do cronograma e o 1º produto.
  const facts = await factsForOrders(orders, [
    "pays",
    "ship",
    "sreqs",
    "product",
    "etd",
  ]);
  const travelDays = await etaTravelDays();
  if (facts) {
    const suppliers = await listColumns(
      store,
      "parties",
      columnsExcept("parties", ["sankhyaRefs"]),
      { filter: { id: supplierIds } },
    );
    const supplierById = new Map(suppliers.map((s) => [s.id, s]));
    return orders.map((order) => {
      const f = facts.get(order.id);
      return payableFor(
        order,
        supplierById.get(order.supplierId) ?? null,
        ((f?.pays ?? []) as Payment[]).filter(
          (p) => p.direction === "supplier_out",
        ),
        (f?.ship ?? []) as EventMilestone[],
        (f?.sreqs ?? []) as Requirement[],
        (f?.product != null ? [{ name: f.product }] : []) as OrderItem[],
        today,
        { etd: f?.etd ?? null, travelDays },
      );
    });
  }

  const [payments, milestones, requirements, items, suppliers, tracks] =
    await Promise.all([
      listColumns(
        store,
        "payments",
        columnsExcept("payments", ["sankhyaRefs"]),
        {
          filter: { orderId: ids, direction: "supplier_out" },
        },
      ),
      store
        .list("order_milestones", {
          filter: { orderId: ids, key: SCHEDULE_MILESTONE_KEYS },
        })
        .catch(() => []),
      store.list("requirements", {
        filter: { orderId: ids, key: SCHEDULE_REQUIREMENT_KEYS },
      }),
      listColumns(
        store,
        "order_items",
        columnsExcept("order_items", ["sankhyaRefs"]),
        { filter: { orderId: ids } },
      ),
      listColumns(store, "parties", columnsExcept("parties", ["sankhyaRefs"]), {
        filter: { id: supplierIds },
      }),
      store
        .list("production_tracks", { filter: { orderId: ids } })
        .catch(() => []),
    ]);
  const etdOf = new Map(tracks.map((x) => [x.orderId, x.etd]));
  const by = <T extends { orderId: string | null }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const row of rows) {
      if (!row.orderId) continue;
      const list = map.get(row.orderId);
      if (list) list.push(row);
      else map.set(row.orderId, [row]);
    }
    return map;
  };
  const supplierById = new Map(suppliers.map((s) => [s.id, s]));
  const paymentsBy = by(payments);
  const milestonesBy = by(milestones);
  const reqsBy = by(requirements);
  const itemsBy = by(items);
  return orders.map((order) =>
    payableFor(
      order,
      supplierById.get(order.supplierId) ?? null,
      paymentsBy.get(order.id) ?? [],
      milestonesBy.get(order.id) ?? [],
      reqsBy.get(order.id) ?? [],
      itemsBy.get(order.id) ?? [],
      today,
      { etd: etdOf.get(order.id) ?? null, travelDays },
    ),
  );
}

export interface PayableRow {
  payable: OrderPayable;
  installment: ScheduleInstallment;
}

/** Uma linha por parcela, na ordem de prioridade (vencidas primeiro, depois pela data). */
export function payableRows(payables: OrderPayable[]): PayableRow[] {
  const rows = payables.flatMap((payable) =>
    payable.schedule.installments.map((installment) => ({
      payable,
      installment,
    })),
  );
  const rank = (s: ScheduleInstallment["status"]) =>
    INSTALLMENT_STATUS_ORDER.indexOf(s);
  return rows.sort(
    (a, b) =>
      rank(a.installment.status) - rank(b.installment.status) ||
      (a.installment.dueDate ?? "9999").localeCompare(
        b.installment.dueDate ?? "9999",
      ) ||
      a.payable.order.number - b.payable.order.number ||
      a.installment.index - b.installment.index,
  );
}

const PAYABLES_DIGEST_SUBJECT = "Pagamento a fornecedores:";
const CONFIRM_REMINDER_SUBJECT = "Wellmix: please confirm receipt of";

/** Quando cada resumo saiu (linha de `settings`): "payables" e "confirm:<fornecedor>". */
const SENT_MARKS_KEY = "supplierTerms.noticesSent";
const SENT_WINDOW_MS = 20 * 3_600_000;

/**
 * Já mandou este aviso nas últimas 20 horas? Vale a marca de quando ele saiu
 * (o aviso do sino pode ser apagado por quem recebe; as cópias de e-mail que
 * faziam esse papel pararam em 21/12/2026, D11 de docs/LIMPEZA_GO_LIVE.md).
 * Sem marca (o resumo de antes dela), olha o aviso do sino.
 */
async function sentRecently(
  mark: string,
  target: { partyId: string } | { role: Array<"admin" | "operator"> },
  subjectPrefix: string,
): Promise<boolean> {
  // Relógio real: o que conta é quando o aviso saiu de fato.
  const since = Date.now() - SENT_WINDOW_MS;
  const marks =
    (await readSetting<Record<string, string>>(SENT_MARKS_KEY)) ?? {};
  if (typeof marks[mark] === "string") return Date.parse(marks[mark]) > since;
  const rows = await getStore().list("notifications", {
    filter: { channel: "inapp", ...target },
    orderBy: "createdAt",
    direction: "desc",
    limit: 200,
  });
  return rows.some(
    (n) =>
      n.subject.startsWith(subjectPrefix) && Date.parse(n.createdAt) > since,
  );
}

/** Marca que o aviso saiu agora; as marcas de mais de 2 dias saem da linha. */
async function markSent(mark: string) {
  const marks =
    (await readSetting<Record<string, string>>(SENT_MARKS_KEY)) ?? {};
  const keepFrom = Date.now() - 2 * 86_400_000;
  const next: Record<string, string> = {};
  for (const [key, at] of Object.entries(marks))
    if (typeof at === "string" && Date.parse(at) > keepFrom) next[key] = at;
  next[mark] = new Date().toISOString();
  await writeSetting(SENT_MARKS_KEY, next);
}

/**
 * Aviso diário à Wellmix (job de lembretes): parcelas vencidas e as que vencem
 * nos próximos dias, num resumo só, com link para Contas a pagar.
 */
export async function notifyPayablesDue(): Promise<number> {
  // Job chamado duas vezes no mesmo dia: um resumo só.
  if (
    await sentRecently("payables", { role: ["admin"] }, PAYABLES_DIGEST_SUBJECT)
  )
    return 0;
  const rows = payableRows(await listPayables()).filter(
    (r) =>
      (r.installment.status === "overdue" ||
        r.installment.status === "due_soon") &&
      r.installment.open > 0,
  );
  if (!rows.length) return 0;
  const overdue = rows.filter((r) => r.installment.status === "overdue");
  const lines = rows
    .slice(0, 6)
    .map(
      (r) =>
        `#${r.payable.order.number} ${r.payable.supplier?.name ?? "—"} · parcela ${r.installment.index}/${r.installment.count} · ${r.payable.schedule.currency} ${r.installment.open.toFixed(2)} · ${r.installment.dueDate}`,
    );
  if (rows.length > lines.length)
    lines.push(`… e mais ${rows.length - lines.length}.`);
  await notify(
    { role: ["admin"] },
    {
      kind: overdue.length ? "alert" : "action",
      actor: "recipient",
      subject: overdue.length
        ? `${PAYABLES_DIGEST_SUBJECT} ${overdue.length} parcela(s) vencida(s)`
        : `${PAYABLES_DIGEST_SUBJECT} ${rows.length} parcela(s) vencem nos próximos dias`,
      body: lines.join("\n"),
      link: overdue.length ? "/app/payables?status=overdue" : "/app/payables",
    },
  );
  await markSent("payables");
  return rows.length;
}

/**
 * Lembrete diário ao fornecedor (job de lembretes): pagamentos que a Wellmix
 * marcou como pagos há mais de 3 dias e que ele ainda não confirmou ter
 * recebido. Um aviso por fornecedor, com link para a conta corrente. Pedidos
 * cancelados e os antigos já confirmados pela etapa ficam de fora.
 */
export async function notifySuppliersToConfirm(
  now = new Date(),
): Promise<number> {
  const store = getStore();
  const limit = now.getTime() - 3 * 86_400_000;
  const paid = (
    await store.list("payments", {
      filter: { direction: "supplier_out", status: "confirmed" },
    })
  ).filter((p) => p.orderId && Date.parse(p.updatedAt) < limit);
  if (!paid.length) return 0;
  const orderIds = [...new Set(paid.map((p) => p.orderId as string))];
  const [orders, oldConfirmed] = await Promise.all([
    store.list("orders", { filter: { id: orderIds } }),
    store.list("requirements", {
      filter: { orderId: orderIds, key: "payment_received", status: "done" },
    }),
  ]);
  // Mapas por pedido (antes: .find/.filter dentro do laço, pagamentos × pedidos).
  const orderById = new Map<string, (typeof orders)[number]>();
  for (const o of orders) if (!orderById.has(o.id)) orderById.set(o.id, o);
  const confirmedBy = new Map<string, typeof oldConfirmed>();
  for (const r of oldConfirmed) {
    const list = confirmedBy.get(r.orderId);
    if (list) list.push(r);
    else confirmedBy.set(r.orderId, [r]);
  }
  const bySupplier = new Map<string, string[]>();
  for (const p of paid) {
    const order = orderById.get(p.orderId as string);
    if (!order || order.status === "CANCELLED") continue;
    // Já recebido pela etapa antiga (pagamento anterior à confirmação dela).
    const receivedAt = legacyReceivedAt(confirmedBy.get(order.id) ?? []);
    if (receivedInOldFlow(p, receivedAt)) continue;
    bySupplier.set(order.supplierId, [
      ...(bySupplier.get(order.supplierId) ?? []),
      `#${order.number} ${p.currency} ${p.amount.toFixed(2)}`,
    ]);
  }
  let sent = 0;
  for (const [supplierId, lines] of bySupplier) {
    // Job chamado duas vezes no mesmo dia: um lembrete só.
    if (
      await sentRecently(
        `confirm:${supplierId}`,
        { partyId: supplierId },
        CONFIRM_REMINDER_SUBJECT,
      )
    )
      continue;
    await notify(
      { role: "supplier", partyId: supplierId },
      {
        kind: "action",
        subject: `${CONFIRM_REMINDER_SUBJECT} ${lines.length} payment(s)`,
        body: lines.slice(0, 6).join("\n"),
        link: "/app/account",
      },
    );
    await markSent(`confirm:${supplierId}`);
    sent++;
  }
  return sent;
}
