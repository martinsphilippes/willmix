import { isRoundsParent } from "@/lib/purchase-rounds";
import { cache } from "@/lib/request-cache";
import { isOrderOpen } from "@/lib/order-status";
import type { User } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { matchesQuery } from "@/lib/table-tools";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { followupDays, withActivityDue } from "./activity-due";
import { pendingTasksFor, type Task } from "./tasks";
import { tasksForFunctions } from "@/lib/task-owner";
import {
  BOOK_PERCENT,
  blockOf,
  bookStep,
  isProgressBlock,
  lateDaysSince,
  orderProgress,
  overallOf,
  requestInNegotiation,
  requestPercent,
  type OrderProgress,
} from "@/lib/flow-progress";
import { getSettings } from "@/lib/settings";
import { SAMPLE_ORDER_KEY } from "@/lib/purchase-lanes";
import { receivingApplies } from "./receiving";
import { compactMilestones } from "@/lib/milestones";
import {
  flowClosedCounts,
  importStepReached,
  orderFlowEntries,
  type OrderFlowInput,
} from "./flow-contribution";
import {
  downPaymentStateOf,
  milestoneOfStatus,
  type MilestoneKey,
} from "@/lib/milestones";
import {
  supplierRequestLate,
  supplierRequestSlaDue,
} from "@/lib/supplier-requests";
import {
  casesInStep,
  countByStep,
  stepId,
  stepsOf,
  type FlowBlock,
  type FlowCount,
  type FlowStep,
} from "@/lib/flow";

/*
 * Pendências do login por passo do menu (docs/FLOW_MENU.md): as mesmas da
 * tela Pendências (com o filtro das funções do operador), lidas uma vez por
 * página (cache do React: o menu, o Overview e a tela do passo dividem a
 * mesma leitura). Mais os casos do menu que não são pendências (o
 * recebimento no CD: Armazenagem e Retorno). Só leitura; nada novo no banco.
 */
export const flowTasksFor = cache(async (user: User): Promise<Task[]> =>
  tasksForFunctions(user, await pendingTasksFor(user)),
);

/** Caso do menu: uma pendência ou um recebimento aberto. */
export type FlowCase = Omit<Task, "kind"> & {
  kind:
    | Task["kind"]
    | "receiving_storage"
    | "receiving_return"
    | "sales_sample"
    | "sales_product"
    | "sales_sale"
    | "partner_book_preparing"
    | "book_draft"
    | "inquiry_order"
    | "contract_sign";
  /** Vendas → Ofertas: o produto com a venda ativada. */
  productId?: string | null;
};

/**
 * O contrato antes da Embalagem (dono, 17/12/2026: "em /app/flow/order/contract
 * não tem nada"): as entregas e amostras do pedido de compra nascem em espera
 * (`held`), e as listas gerais escondem o que está em espera; o contrato
 * delas, que vem antes de tudo, aparece aqui. A Wellmix (com "Assinar o
 * contrato") sobe o dela; depois, o fornecedor do pedido, o dele.
 */
export async function heldContractChildren(): Promise<
  Array<{
    order: import("@/lib/db/schema").Order;
    wellmix: import("@/lib/db/schema").Requirement | null;
    supplier: import("@/lib/db/schema").Requirement | null;
  }>
> {
  const store = getStore();
  // Pelos pedidos (dono, 18/12/2026): os itens em espera do histórico do
  // Sankhya passam de mil e cortavam a leitura pelos itens.
  const orders = (
    await store
      .list("orders", { filter: { held: true, flow: "supplier_request" } })
      .catch(() => [])
  ).filter((o) => !!o.parentOrderId && isOrderOpen(o.status));
  if (!orders.length) return [];
  const reqs = await store
    .list("requirements", {
      filter: {
        orderId: orders.map((o) => o.id),
        key: ["order_signed_wellmix", "order_signed_supplier"],
      },
    })
    .catch(() => []);
  return orders
    .map((order) => ({
      order,
      wellmix:
        reqs.find(
          (r) => r.orderId === order.id && r.key === "order_signed_wellmix",
        ) ?? null,
      supplier:
        reqs.find(
          (r) => r.orderId === order.id && r.key === "order_signed_supplier",
        ) ?? null,
    }))
    .filter(
      (c) =>
        (!!c.wellmix && c.wellmix.status !== "done") ||
        (!!c.supplier && c.supplier.status !== "done"),
    );
}

export const flowContractCasesFor = cache(
  async (user: User): Promise<FlowCase[]> => {
    const wellmix = isWellmix(user);
    if (!wellmix && user.role !== "supplier") return [];
    const { can } = await import("@/lib/auth/function-access");
    const { ownsParty } = await import("@/lib/auth/profile-view");
    const out: FlowCase[] = [];
    for (const {
      order,
      wellmix: w,
      supplier: sup,
    } of await heldContractChildren()) {
      const wellmixDone = w?.status === "done";
      const side = !wellmixDone
        ? wellmix && can(user, "contract.sign")
          ? "wellmix"
          : null
        : sup &&
            sup.status !== "done" &&
            !wellmix &&
            ownsParty(user, order.supplierId)
          ? "supplier"
          : null;
      if (!side) continue;
      const since =
        side === "wellmix" ? order.createdAt : (w?.submittedAt ?? null);
      out.push({
        kind: "contract_sign",
        title: `Pedido #${order.number}`,
        detail: "",
        text: {
          title: "flow.contractSign.title",
          detail:
            side === "wellmix"
              ? "flow.contractSign.wellmix"
              : "flow.contractSign.supplier",
          values: { n: order.number },
        },
        link: `/app/orders/${order.id}/purchase-order`,
        dueAt: null,
        overdue: false,
        orderNumber: order.number,
        orderId: order.id,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        sinceAt: since,
        group: "contract_sign",
        due: "none",
        daysLeft: null,
      });
    }
    return out;
  },
);

/** Peças da descarga (Armazenagem); o resto (RIC, devolução, fechamento) é Retorno. */
const STORAGE_PARTS = ["seal", "photos", "checklist", "counts"] as const;

/**
 * Recebimento no CD (Wellmix, quem abre Containers): o pedido já entregue
 * (ou com a descarga começada) e o recebimento aberto. Falta descarga ou
 * contagem: Armazenagem; senão, RIC, devolução do container e fechamento:
 * Retorno.
 */
export const flowReceivingCasesFor = cache(
  async (user: User): Promise<FlowCase[]> => {
    if (!isWellmix(user) || !canOpen(user, "containers")) return [];
    const store = getStore();
    const svc = await import("./receiving");
    // Fase 5g: pelos marcos (Entrega e recebimento começada) e pelos
    // recebimentos abertos, não pela situação antiga.
    const [delivering, opened] = await Promise.all([
      store
        .list("order_milestones", {
          filter: { key: "delivery", status: ["active", "blocked", "done"] },
        })
        .catch(() => []),
      store.list("receivings", { filter: { closedAt: null } }).catch(() => []),
    ]);
    const candidates = [
      ...new Set([
        ...delivering.map((r) => r.orderId),
        ...opened.map((r) => r.orderId),
      ]),
    ];
    if (!candidates.length) return [];
    const [found, milestoneRows] = await Promise.all([
      store.list("orders", { filter: { id: candidates } }),
      store
        .list("order_milestones", { filter: { orderId: candidates } })
        .catch(() => []),
    ]);
    const orders = found.filter(
      (o) =>
        !o.held &&
        o.status !== "CANCELLED" &&
        // O pai da programação não recebe nada: o recebimento é de cada
        // entrega (desde 17/12/2026 todo pedido da consulta é pai; o pai
        // encerrado aparecia aqui como "Aguardando você").
        !isRoundsParent(o) &&
        svc.receivingApplies(
          o,
          milestoneRows.filter((r) => r.orderId === o.id),
        ),
    );
    if (!orders.length) return [];
    const ids = orders.map((o) => o.id);
    const [rows, items] = await Promise.all([
      store.list("receivings", { filter: { orderId: ids } }).catch(() => []),
      store.list("order_items", { filter: { orderId: ids } }),
    ]);
    const deliveryStarted = new Set(delivering.map((r) => r.orderId));
    const out: FlowCase[] = [];
    for (const order of orders) {
      const row = rows.find((r) => r.orderId === order.id) ?? null;
      if (row?.closedAt) continue;
      if (!row && !deliveryStarted.has(order.id)) continue;
      const missing = svc.missingForClose(
        row,
        items.filter((i) => i.orderId === order.id),
      );
      const storage = missing.some((m) =>
        (STORAGE_PARTS as readonly string[]).includes(m),
      );
      out.push({
        kind: storage ? "receiving_storage" : "receiving_return",
        title: `Pedido #${order.number}`,
        detail: missing.join(", "),
        text: {
          title: "flow.receiving.title",
          detail: storage ? "flow.receiving.storage" : "flow.receiving.return",
          values: { n: order.number },
        },
        link: `/app/orders/${order.id}#receiving`,
        dueAt: null,
        overdue: false,
        orderNumber: order.number,
        orderId: order.id,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        sinceAt: row?.createdAt ?? null,
        group: storage ? "receiving_storage" : "receiving_return",
        due: "none",
        daysLeft: null,
      });
    }
    return out;
  },
);

/** Pedidos em andamento (os encerrados e cancelados não entram). */
const LIVE = (status: string) => isOrderOpen(status);

/**
 * Pré-produção (mapa, P12 → R1): pedido de compra com o sinal pago (ou a
 * conta corrente) e a produção sem ETD. Resolve-se com os dados da produção
 * e o ETD (cartão de produção, parte "dados e ETD"). Wellmix com a tela
 * Produção.
 */
export const flowPreProductionCasesFor = cache(
  async (user: User): Promise<FlowCase[]> => {
    // O fornecedor do pedido também (dono, 08/12/2026; mapa R1 forn:R): ele
    // informa os dados da produção e o ETD na tela do passo.
    const wellmix = isWellmix(user);
    if (wellmix ? !canOpen(user, "production") : user.role !== "supplier")
      return [];
    if (!wellmix && !user.partyId) return [];
    const { ownsParty } = await import("@/lib/auth/profile-view");
    const { preProductionApplies } = await import("./flow-contribution");
    const { autoPreProduction, preProductionDone, restInPreProduction } =
      await import("@/lib/pre-production");
    const store = getStore();
    const paid = await store.list("requirements", {
      filter: { key: "down_payment", status: "done" },
    });
    const ids = [...new Set(paid.map((r) => r.orderId))];
    if (!ids.length) return [];
    const [orders, tracks] = await Promise.all([
      store.list("orders", { filter: { id: ids } }),
      store
        .list("production_tracks", { filter: { orderId: ids } })
        .catch(() => []),
    ]);
    const out: FlowCase[] = [];
    for (const order of orders) {
      if (!LIVE(order.status) || order.held) continue;
      // Nunca o Master control nem a amostra emergencial (dono, 18/12/2026).
      if (!preProductionApplies(order)) continue;
      if (!wellmix && !ownsParty(user, order.supplierId)) continue;
      const track = tracks.find((x) => x.orderId === order.id) ?? null;
      // Pedido de compra (dono, 18/12/2026): nada a fazer do lado da
      // Wellmix; o Supplier dá ciência de que a produção começou.
      const auto = autoPreProduction(order);
      if (auto ? wellmix || preProductionDone(track, order) : !!track?.etd)
        continue;
      // O que faltou da inspeção parcial espera o Supplier abrir a nova
      // inspeção, na tela do pedido no passo (dono, 23/12/2026).
      const rest = auto && restInPreProduction(track);
      const since = paid.find((r) => r.orderId === order.id);
      out.push({
        kind: "preproduction_plan",
        title: `Pedido #${order.number}`,
        detail: "",
        text: {
          title: "flow.preproduction.title",
          detail: rest
            ? "flow.preproduction.restMine"
            : auto
              ? "flow.preproduction.ackMine"
              : "flow.preproduction.detail",
          values: { n: order.number },
        },
        link: auto
          ? `/app/flow/production/pre-production${rest ? `/${order.id}` : ""}`
          : `/app/orders/${order.id}#production`,
        dueAt: null,
        overdue: false,
        orderNumber: order.number,
        orderId: order.id,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        sinceAt:
          (rest ? track?.restAwaitingAt : null) ??
          since?.submittedAt ??
          since?.updatedAt ??
          null,
        group: "preproduction_plan",
        due: "none",
        daysLeft: null,
      });
    }
    return out;
  },
);

/**
 * Vendas (dono, 14/11/2026; docs/FLOW_MENU.md): a amostra que chegou ao
 * Brasil (recebida e conferida no show room, passo samples_brazil_received;
 * docs/SAMPLE_FLOW.md) ainda não oferecida a ninguém
 * (Vendas → Amostras) e o produto com a venda ativada (foto real aprovada
 * pelo marketing, R5) ainda não oferecido (Vendas → Ofertas). A oferta fica
 * em sales_offers. Wellmix com a tela Produtos.
 */
export const flowSalesCasesFor = cache(
  async (user: User): Promise<FlowCase[]> => {
    if (!isWellmix(user) || !canOpen(user, "products")) return [];
    const store = getStore();
    const [arrived, approved, offers] = await Promise.all([
      store
        .list("import_steps", {
          filter: { key: "samples_brazil_received" },
        })
        .catch(() => []),
      store
        .list("real_media", { filter: { status: "approved" } })
        .catch(() => []),
      store.list("sales_offers").catch(() => []),
    ]);
    const offeredOrders = new Set(
      offers.filter((o) => o.kind === "sample").map((o) => o.orderId),
    );
    const offeredProducts = new Set(
      offers.filter((o) => o.kind === "product").map((o) => o.productId),
    );
    const out: FlowCase[] = [];
    const base = {
      dueAt: null,
      overdue: false,
      due: "none" as const,
      daysLeft: null,
      customerId: null,
      ownerUserId: null,
    };
    const sampleIds = [
      ...new Set(
        arrived
          .filter(
            (x) =>
              (x.status === "submitted" || x.status === "validated") &&
              !offeredOrders.has(x.orderId),
          )
          .map((x) => x.orderId),
      ),
    ];
    const orders = sampleIds.length
      ? (await store.list("orders", { filter: { id: sampleIds } })).filter(
          (o) => o.status !== "CANCELLED" && !o.held,
        )
      : [];
    // Quantos produtos esperam em cada pedido (dono, 08/12/2026).
    const pending = await (await import("./flow-closed")).salesPendingByOrder();
    for (const order of orders) {
      const step = arrived.find((x) => x.orderId === order.id);
      const products = pending.get(order.id)?.samples?.products.length ?? 0;
      out.push({
        ...base,
        kind: "sales_sample",
        title: `Pedido #${order.number}`,
        detail: "",
        text: {
          title: "flow.sales.sample.title",
          // "(1 amostra)" / "(3 amostras)" (dono, 08/12/2026).
          detail: !products
            ? "flow.sales.sample.detail"
            : products === 1
              ? "flow.sales.sample.detailCount.one"
              : "flow.sales.sample.detailCount",
          values: { n: order.number, count: products },
        },
        link: `/app/flow/sales/samples/${order.id}`,
        orderNumber: order.number,
        orderId: order.id,
        sinceAt: step?.submittedAt ?? step?.updatedAt ?? null,
        group: "sales_sample",
      });
    }
    const productIds = [
      ...new Set(
        approved
          .map((m) => m.productId)
          .filter((x): x is string => !!x && !offeredProducts.has(x)),
      ),
    ];
    const products = productIds.length
      ? await store.list("products", { filter: { id: productIds } })
      : [];
    for (const product of products) {
      const media = approved.find((m) => m.productId === product.id);
      out.push({
        ...base,
        kind: "sales_product",
        title: product.name,
        detail: "",
        // Uma informação por coluna (docs/FLOW_MENU.md): "O que espera" é a
        // ação; o produto vai no Detalhe (e na foto da primeira coluna).
        text: {
          title: "flow.sales.product.detail",
          detail: "flow.sales.product.title",
          values: { name: product.name },
        },
        link: "/app/flow/sales/offers",
        productId: product.id,
        orderId: null,
        sinceAt: media?.decidedAt ?? null,
        group: "sales_product",
      });
    }
    // Venda (mapa V7/V8; dono, 08/12/2026): a ordem de venda aberta até a
    // entrega ser agendada com o cliente (confirmada com a data, na agenda
    // de entregas). Com o pedido de compra de origem, a linha é do pedido e
    // abre o pedido no passo; sem ele, a ordem de venda.
    const drafts = await store
      .list("sales_orders", { filter: { status: "draft" } })
      .catch(() => []);
    const customers = drafts.length
      ? await listByIds(store, "parties", [
          ...new Set(drafts.map((d) => d.customerId)),
        ])
      : [];
    const origins = drafts.some((d) => d.purchaseOrderId)
      ? await listByIds(store, "orders", [
          ...new Set(
            drafts
              .map((d) => d.purchaseOrderId)
              .filter((x): x is string => !!x),
          ),
        ])
      : [];
    for (const so of drafts) {
      const origin = so.purchaseOrderId
        ? (origins.find((o) => o.id === so.purchaseOrderId) ?? null)
        : null;
      // Pedido de compra cancelado ou do histórico em espera: a ordem de
      // venda segue, sem o pedido.
      const order =
        origin && origin.status !== "CANCELLED" && !origin.held ? origin : null;
      const customer =
        customers.find((c) => c.id === so.customerId)?.name ?? "—";
      const products = new Set(so.lines.map((l) => l.productId)).size;
      out.push({
        ...base,
        kind: "sales_sale",
        title: `Ordem de venda nº ${so.number}`,
        detail: customer,
        text: {
          title: "flow.sales.sale.title",
          detail:
            products === 1
              ? "flow.sales.sale.detail.one"
              : "flow.sales.sale.detail",
          values: { n: so.number, customer, count: products },
        },
        link: order
          ? `/app/flow/sales/sale/${order.id}`
          : `/app/sales-orders/${so.id}`,
        ...(order ? { orderNumber: order.number } : {}),
        orderId: order?.id ?? null,
        customerId: so.customerId,
        sinceAt: so.createdAt ?? null,
        group: "sales_sale",
      });
    }
    return out;
  },
);

/** Campos comuns dos casos do menu sem prazo nem pedido. */
const looseCase = {
  dueAt: null,
  overdue: false,
  due: "none" as const,
  daysLeft: null,
  orderId: null,
  customerId: null,
  ownerUserId: null,
};

/**
 * Books (dono, 07/12/2026; docs/FLOW_MENU.md, "Balões do menu"): do lado do
 * parceiro, os books que a empresa dele lançou e ainda preenche (falta
 * "Enviar para Wellmix Conferir"); do lado da Wellmix, o book em rascunho
 * (falta fechar), com quem o importou ou, no book que o parceiro enviou e
 * ninguém da Wellmix pegou, com quem supervisiona os books.
 */
export const flowBookCasesFor = cache(
  async (user: User): Promise<FlowCase[]> => {
    if (!canOpen(user, "booking")) return [];
    const store = getStore();
    const { ownsParty, ownsUser, partyFilter } =
      await import("@/lib/auth/profile-view");
    if (!isWellmix(user)) {
      if (!user.partyId) return [];
      const lots = await store
        .list("booking_lots", {
          filter: { partnerId: partyFilter(user), status: "preparing" },
        })
        .catch(() => []);
      return lots
        .filter((lot) => ownsParty(user, lot.partnerId ?? null))
        .map((lot): FlowCase => ({
          ...looseCase,
          kind: "partner_book_preparing",
          title: lot.fileName,
          detail: "",
          text: {
            title: "flow.books.preparing.title",
            detail: "flow.books.preparing.detail",
            values: { name: lot.fileName },
          },
          link: `/app/booking/lots/${lot.id}`,
          sinceAt: lot.createdAt,
          group: "partner_book_preparing",
        }));
    }
    const lots = await store
      .list("booking_lots", { filter: { status: "draft" } })
      .catch(() => []);
    if (!lots.length) return [];
    const { canSuperviseBooks } = await import("./booking-lots");
    const supervisor = await canSuperviseBooks(user);
    return (
      lots
        // O dono do book e, de todos, quem supervisiona os books (o
        // administrador também; dono, 11/12/2026: com os books de outro
        // login, o balão não aparecia).
        // O de produtos novos de uma TS, até ter Supplier, já conta pela
        // pendência dele (docs/WANTED_PRODUCTS.md).
        .filter(
          (lot) =>
            !(lot.demandKey && !lot.partnerId) &&
            (supervisor ||
              (!!lot.ownerUserId && ownsUser(user, lot.ownerUserId))),
        )
        .map((lot): FlowCase => ({
          ...looseCase,
          kind: "book_draft",
          title: `Book nº ${lot.number}`,
          detail: lot.fileName,
          text: {
            title: "flow.books.draft.title",
            detail: "flow.books.draft.detail",
            values: { n: lot.number, name: lot.fileName },
          },
          link: `/app/booking/lots/${lot.id}`,
          ownerUserId: lot.ownerUserId ?? null,
          sinceAt: lot.statusChangedAt ?? lot.createdAt,
          group: "book_draft",
        }))
    );
  },
);

/**
 * Consulta (dono, 07/12/2026; docs/FLOW_MENU.md, "Balões do menu"): a
 * consulta com todos os itens decididos e os aprovados cadastrados, ainda
 * sem o pedido (`inquiryOrderSummary(...).canOrder`, a regra do quadro
 * "Pedido da consulta"): "Criar pedido", de quem gera o pedido de compra.
 */
export const flowInquiryOrderCasesFor = cache(
  async (user: User): Promise<FlowCase[]> => {
    if (!isWellmix(user) || !canOpen(user, "quotes")) return [];
    const { can } = await import("@/lib/auth/function-access");
    if (user.role !== "admin" && !can(user, "purchaseOrder.generate"))
      return [];
    const store = getStore();
    const waiting = await store
      .list("supplier_requests", {
        filter: { status: "approved", orderId: null },
      })
      .catch(() => []);
    if (!waiting.length) return [];
    const { groupRequests, requestGroupKey } =
      await import("@/lib/supplier-requests");
    const keys = new Set(waiting.map(requestGroupKey));
    // Os outros itens das mesmas consultas (decididos ou não).
    const batched = waiting.filter((r) => r.batchId);
    const siblings = batched.length
      ? await store.list("supplier_requests", {
          filter: { batchId: [...new Set(batched.map((r) => r.batchId!))] },
        })
      : [];
    const byId = new Map(
      [...waiting, ...siblings]
        .filter((r) => keys.has(requestGroupKey(r)))
        .map((r) => [r.id, r]),
    );
    const groups = groupRequests([...byId.values()]);
    const productIds = [
      ...new Set(
        [...byId.values()]
          .map((r) => r.productId)
          .filter((x): x is string => !!x),
      ),
    ];
    const [products, sankhya] = await Promise.all([
      productIds.length
        ? listByIds(store, "products", productIds)
        : Promise.resolve([]),
      import("./inquiry-order")
        .then((m) => m.sankhyaState())
        .catch(() => ({ on: false })),
    ]);
    const productOf = new Map(products.map((p) => [p.id, p]));
    const { inquiryItemState, inquiryOrderSummary } =
      await import("@/lib/inquiry-order");
    const out: FlowCase[] = [];
    for (const rows of groups) {
      const summary = inquiryOrderSummary(
        rows.map((r) =>
          inquiryItemState(
            r,
            r.productId ? (productOf.get(r.productId) ?? null) : null,
            sankhya.on,
          ),
        ),
      );
      if (!summary.canOrder) continue;
      const anchor = [...rows].sort(
        (a, b) => a.number - b.number || a.createdAt.localeCompare(b.createdAt),
      )[0];
      const decided = rows
        .map((r) => r.decidedAt)
        .filter((x): x is string => !!x)
        .sort()
        .at(-1);
      out.push({
        ...looseCase,
        kind: "inquiry_order",
        title: `Pre-order nº ${anchor.number}`,
        detail: "",
        text: {
          title: "flow.inquiryOrder.title",
          detail: "flow.inquiryOrder.detail",
          values: { n: anchor.number, items: summary.ready },
        },
        link: `/app/supplier-requests/${anchor.id}/order`,
        ownerUserId: anchor.createdByUserId ?? null,
        sinceAt: decided ?? anchor.updatedAt,
        group: "inquiry_order",
      });
    }
    return out;
  },
);

/** Todos os casos do menu do login: as pendências e os recebimentos abertos. */
export const flowCasesFor = cache(async (user: User): Promise<FlowCase[]> =>
  // Todo caso tem prazo, como as Pendências (dono, 24/12/2026).
  withActivityDue(await looseCasesFor(user)),
);

const looseCasesFor = async (user: User): Promise<FlowCase[]> => [
  ...(await flowTasksFor(user)),
  ...(await flowReceivingCasesFor(user).catch((error: unknown) => {
    console.error("flowReceivingCasesFor failed", error);
    return [];
  })),
  // A do fornecedor já vem nas Pendências (dono, 23/12/2026).
  ...(isWellmix(user)
    ? await flowPreProductionCasesFor(user).catch((error: unknown) => {
        console.error("flowPreProductionCasesFor failed", error);
        return [];
      })
    : []),
  ...(await flowSalesCasesFor(user).catch((error: unknown) => {
    console.error("flowSalesCasesFor failed", error);
    return [];
  })),
  ...(await flowBookCasesFor(user).catch((error: unknown) => {
    console.error("flowBookCasesFor failed", error);
    return [];
  })),
  ...(await flowInquiryOrderCasesFor(user).catch((error: unknown) => {
    console.error("flowInquiryOrderCasesFor failed", error);
    return [];
  })),
  ...(await flowContractCasesFor(user).catch((error: unknown) => {
    console.error("flowContractCasesFor failed", error);
    return [];
  })),
];

/** Contadores do menu: `bloco/passo` → quantas esperam e quantas atrasaram. */
export async function flowCountsFor(
  user: User,
): Promise<Map<string, FlowCount>> {
  return countByStep(await flowCasesFor(user));
}

/**
 * Os casos de um passo, das atrasadas às sem prazo (a ordem das Pendências);
 * nos passos por produto (Certificação), uma linha por produto.
 */
export async function flowCasesOf(
  user: User,
  step: FlowStep,
): Promise<FlowCase[]> {
  return casesInStep(step, await flowCasesFor(user));
}

export interface FlowStepSummary {
  step: FlowStep;
  count: number;
  overdue: number;
  /** Dias, em média, desde que as pendências chegaram ao passo (nulo: não se sabe). */
  avgDays: number | null;
  /** A mais antiga, em dias. */
  maxDays: number | null;
  tasks: FlowCase[];
}

const DAY = 86_400_000;

/** Linha do tempo do bloco: cada passo com o que espera, o que atrasou e há quantos dias. */
export async function flowBlockSummary(
  user: User,
  block: FlowBlock,
  now = new Date(),
): Promise<FlowStepSummary[]> {
  const tasks = await flowCasesFor(user);
  return stepsOf(block)
    .filter((step) => !step.badgeOnly)
    .map((step) => {
      const mine = casesInStep(step, tasks);
      const ages = mine
        .map((t) => (t.sinceAt ? Date.parse(t.sinceAt) : NaN))
        .filter((ms) => Number.isFinite(ms))
        .map((ms) => Math.max(0, Math.floor((now.getTime() - ms) / DAY)));
      return {
        step,
        count: mine.length,
        overdue: mine.filter((t) => t.overdue).length,
        avgDays: ages.length
          ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length)
          : null,
        maxDays: ages.length ? Math.max(...ages) : null,
        tasks: mine,
      };
    });
}

/** Item aberto de um pedido num passo (aba "Todos" da tela do passo). */
export type { FlowEntityItem } from "./flow-contribution";
type FlowEntityItem = import("./flow-contribution").FlowEntityItem;

/** Pedido que está num passo agora, com o que está aberto nele. */
export interface FlowEntity {
  order: import("@/lib/db/schema").Order;
  items: FlowEntityItem[];
  /** Desde quando o pedido está no passo (o item aberto mais antigo). */
  since: string | null;
}

/**
 * Tudo o que está em cada passo agora, de qualquer responsável (aba "Todos",
 * docs/FLOW_MENU.md): os itens de etapa abertos das etapas em andamento, os
 * passos do embarque, da origem, da certificação e das amostras prontos e não
 * concluídos, os recebimentos abertos, a pré-produção e a produção em
 * andamento (com ETD, na etapa de inspeção). Pedidos em andamento, sem os do
 * histórico em espera. Só a Wellmix; leitura sob demanda (a tela do passo e
 * o Overview), não entra no menu.
 */
export const flowAllFor = cache(
  async (user: User): Promise<Map<string, FlowEntity[]>> =>
    (await flowAllData(user)).entities,
);

/**
 * Completude e atraso por bloco de cada pedido em andamento (dono,
 * 14/11/2026): a mesma leitura das etapas do "Todos no passo", sem consulta
 * nova. Só a Wellmix.
 */
export const flowProgressFor = cache(
  async (user: User): Promise<Map<string, OrderProgress>> =>
    (await flowAllData(user)).progress,
);

const flowAllData = cache(
  (
    user: User,
  ): Promise<{
    entities: Map<string, FlowEntity[]>;
    progress: Map<string, OrderProgress>;
  }> => loadFlowAll(user),
);

/**
 * A leitura do "Todos no passo": de todos os pedidos em andamento ou, com
 * `onlyIds`, só destes (a tela do passo lê só a página que mostra; com o
 * histórico do Sankhya são milhares de pedidos e a leitura de todos estoura
 * a memória da função).
 */
async function loadFlowAll(
  user: User,
  onlyIds?: string[],
): Promise<{
  entities: Map<string, FlowEntity[]>;
  progress: Map<string, OrderProgress>;
}> {
  const out = new Map<string, Map<string, FlowEntity>>();
  const empty = { entities: new Map(), progress: new Map() };
  if (!isWellmix(user)) return empty;
  if (onlyIds && !onlyIds.length) return empty;
  const store = getStore();
  const closedFlow = await import("./flow-closed");
  // O encerrado com o recebimento no CD ou Vendas em aberto também (dono,
  // 08/12/2026): na lista escolhida (`onlyIds`), pela regra do pedido; na
  // leitura de todos, só os candidatos.
  const closed = onlyIds ? null : await closedFlow.closedFlowOrderIds();
  // O histórico em espera também: na situação real, só sem avisos.
  const orders = (
    await store.list("orders", onlyIds ? { filter: { id: onlyIds } } : {})
  ).filter(
    (o) =>
      isOrderOpen(o.status) ||
      (flowClosedCounts(o) && (!closed || closed.has(o.id))),
  );
  if (!orders.length) return empty;
  const orderById = new Map(orders.map((o) => [o.id, o]));
  const ids = orders.map((o) => o.id);
  const add = (
    stepKey: string,
    orderId: string,
    item: FlowEntityItem,
    since: string | null,
  ) => {
    const order = orderById.get(orderId);
    if (!order) return;
    const byOrder = out.get(stepKey) ?? new Map<string, FlowEntity>();
    const entity = byOrder.get(orderId) ?? { order, items: [], since: null };
    entity.items.push(item);
    if (since && (!entity.since || since < entity.since)) entity.since = since;
    byOrder.set(orderId, entity);
    out.set(stepKey, byOrder);
  };
  const [
    importSteps,
    tracks,
    openRequirements,
    receivings,
    downPayments,
    sampleOrders,
    milestoneRows,
  ] = await Promise.all([
    store.list("import_steps", { filter: { orderId: ids } }).catch(() => []),
    store
      .list("production_tracks", { filter: { orderId: ids } })
      .catch(() => []),
    store.list("requirements", {
      filter: { orderId: ids, status: ["pending", "rejected"] },
    }),
    store.list("receivings", { filter: { orderId: ids } }).catch(() => []),
    store.list("requirements", {
      filter: { orderId: ids, key: "down_payment", status: "done" },
    }),
    store.list("requirements", {
      filter: { orderId: ids, key: SAMPLE_ORDER_KEY },
    }),
    store
      .list("order_milestones", { filter: { orderId: ids } })
      .catch(() => []),
  ]);
  // Itens do pedido só de quem está no recebimento (a contagem por SKU).
  const receivingIds = orders
    .filter((o) =>
      receivingApplies(
        o,
        milestoneRows.filter((x) => x.orderId === o.id),
      ),
    )
    .map((o) => o.id);
  const items = receivingIds.length
    ? await store.list("order_items", { filter: { orderId: receivingIds } })
    : [];
  const group = <T extends { orderId: string }>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(r.orderId, [...(m.get(r.orderId) ?? []), r]);
    return m;
  };
  const byReqs = group(openRequirements);
  const bySteps = group(importSteps);
  const byItems = group(items);
  const now = new Date();
  const progress = new Map<string, OrderProgress>();
  const importFlow = await import("./import-flow");
  const lpco = await importFlow.lpcoOrderIds(orders.map((o) => o.id));
  const noSealArt = await importFlow.ordersWithoutSealArt(orders);
  const certNeeded = await importFlow.purchaseOrdersNeedingCert(orders);
  const bookingHeld = await (
    await import("./freight-booking")
  ).bookingHeldIds(orders);
  // Fase 5g: a situação dos marcos (completude por bloco), calculada agora.
  const { ordersRelease } = await import("./order-milestones");
  const views = await ordersRelease(orders.map((o) => o.id));
  const sales = await closedFlow.salesPendingByOrder();
  const followDays = await followupDays();
  for (const order of orders) {
    const input: OrderFlowInput = {
      order,
      views: compactMilestones(views.get(order.id)?.views ?? []),
      openRequirements: byReqs.get(order.id) ?? [],
      importSteps: bySteps.get(order.id) ?? [],
      track: tracks.find((x) => x.orderId === order.id) ?? null,
      receiving: receivings.find((x) => x.orderId === order.id) ?? null,
      items: byItems.get(order.id) ?? [],
      downPayment: downPayments.find((x) => x.orderId === order.id) ?? null,
      sampleOrder: sampleOrders.find((x) => x.orderId === order.id) ?? null,
      lpco: lpco.has(order.id),
      milestones: milestoneRows.filter((x) => x.orderId === order.id),
      sealArt: !noSealArt.has(order.id),
      sales: sales.get(order.id) ?? null,
      certNeeded: certNeeded.has(order.id),
      bookingHeld: bookingHeld.has(order.id),
      followDays,
    };
    progress.set(order.id, orderProgress(input.views, input.milestones, now));
    for (const e of orderFlowEntries(input))
      add(e.step, order.id, e.item, e.since);
  }
  const entities = new Map(
    [...out.entries()].map(([k, byOrder]) => [
      k,
      [...byOrder.values()].sort((a, b) => a.order.number - b.order.number),
    ]),
  );
  return { entities, progress };
}

/**
 * Texto da busca de um pedido no "Todos no passo" (dono, 17/11/2026): o
 * número (#1234), o fornecedor, o cliente e o produto. A busca vale para
 * todos os pedidos do passo, não só para os 50 da página.
 */
export function flowSearchText(parts: {
  number: number;
  supplier?: string | null;
  customer?: string | null;
  product?: string | null;
}): string {
  return [`#${parts.number}`, parts.supplier, parts.customer, parts.product]
    .filter(Boolean)
    .join(" ");
}

/**
 * Texto da busca de cada pedido em andamento, pelos resumos: uma leitura só
 * das chaves curtas de `order_summaries.facts` (nomes do fornecedor, do
 * cliente e do primeiro produto). Só quando há o que buscar.
 */
async function summarySearchTexts(): Promise<Map<string, string>> {
  const rows = await listColumns(
    getStore(),
    "order_summaries",
    ["number", "facts"],
    {
      filter: { live: true },
      jsonKeys: { facts: ["supplier", "customer", "product"] },
    },
  );
  return new Map(
    rows.map((r) => {
      const facts = (r.facts ?? {}) as {
        supplier?: string | null;
        customer?: string | null;
        product?: string | null;
      };
      return [r.id, flowSearchText({ number: r.number, ...facts })];
    }),
  );
}

/**
 * Os pedidos lidos inteiros (sem os resumos) que passam na busca: o texto
 * dos resumos quando estão prontos; senão (ou pedido sem resumo), o número
 * e os nomes do fornecedor e do cliente pelo cadastro.
 */
async function searchEntities(
  all: FlowEntity[],
  query: string,
): Promise<FlowEntity[]> {
  const { summariesReady } = await import("./order-summary");
  const texts = (await summariesReady()) ? await summarySearchTexts() : null;
  const missing = all.filter((e) => !texts?.has(e.order.id));
  const names = new Map<string, string>();
  if (missing.length) {
    const partyIds = [
      ...new Set(
        missing
          .flatMap((e) => [e.order.supplierId, e.order.customerId])
          .filter((x): x is string => !!x),
      ),
    ];
    for (const party of await listByIds(getStore(), "parties", partyIds))
      names.set(party.id, party.name);
  }
  return all.filter((e) =>
    matchesQuery(
      texts?.get(e.order.id) ??
        flowSearchText({
          number: e.order.number,
          supplier: names.get(e.order.supplierId) ?? null,
          customer: names.get(e.order.customerId) ?? null,
        }),
      query,
    ),
  );
}

/**
 * Aba "Todos no passo" da Wellmix, paginada (dono, 15/11/2026: a tela do
 * passo Pedidos não abria). Os pedidos do passo vêm da contribuição de cada
 * pedido (`order_summaries.kpi.f`, docs/RESUMOS.md): os em andamento de
 * verdade primeiro, depois o histórico do Sankhya em espera, cada grupo pelo
 * número; só os da página são lidos das tabelas. Sem os resumos (ou num
 * passo fora de Pedido, Produção e Entrega), a leitura das tabelas sem o
 * histórico em espera, que não tem pendência. `load: false` só conta.
 * `q` (dono, 17/11/2026): a busca da aba, em todos os pedidos do passo
 * (`flowSearchText`), antes de dividir em páginas; `total` continua sendo
 * todos os do passo e `matched`, os que a busca achou.
 */
export async function flowStepEntities(
  user: User,
  step: Pick<FlowStep, "block" | "key">,
  options: {
    page?: number;
    load?: boolean;
    q?: string;
    /** Pedidos por página, os escolhidos no aparelho (`currentPageSize`). */
    size: number;
  },
): Promise<{
  entities: FlowEntity[];
  total: number;
  matched: number;
  page: number;
  pages: number;
}> {
  const found = await stepEntities(user, step, options);
  // Contrato (dono, 17/12/2026): o Master control das entregas em espera com
  // o contrato a assinar entra na lista; a tabela abre os filhos dele com o
  // PDF, o Excel e o envio do assinado.
  if (stepId(step) !== "order/contract" || !isWellmix(user)) return found;
  const children = await heldContractChildren().catch(() => []);
  const parentIds = [
    ...new Set(
      children
        .map((c) => c.order.parentOrderId)
        .filter((x): x is string => !!x),
    ),
  ].filter((pid) => !found.entities.some((e) => e.order.id === pid));
  if (!parentIds.length) return found;
  const query = (options.q ?? "").trim();
  const parents = (
    await getStore().list("orders", { filter: { id: parentIds } })
  ).filter(
    (o) =>
      o.status !== "CANCELLED" &&
      (!query ||
        matchesQuery(
          [
            `#${o.number}`,
            ...children
              .filter((c) => c.order.parentOrderId === o.id)
              .map((c) => `#${c.order.number}`),
          ].join(" "),
          query,
        )),
  );
  const extra: FlowEntity[] = parents.map((order) => ({
    order,
    items: [],
    since: null,
  }));
  return {
    ...found,
    entities:
      found.page === 1 && options.load !== false
        ? [...extra, ...found.entities]
        : found.entities,
    total: found.total + extra.length,
    matched: found.matched + extra.length,
  };
}

async function stepEntities(
  user: User,
  step: Pick<FlowStep, "block" | "key">,
  {
    page = 1,
    load = true,
    q = "",
    size,
  }: { page?: number; load?: boolean; q?: string; size: number },
): Promise<{
  entities: FlowEntity[];
  total: number;
  matched: number;
  page: number;
  pages: number;
}> {
  const id = stepId(step);
  const none = { entities: [], total: 0, matched: 0, page: 1, pages: 1 };
  if (!isWellmix(user)) return none;
  const query = q.trim();
  let ids: string[] | null = null;
  if (isProgressBlock(step.block)) {
    const { summariesReady } = await import("./order-summary");
    if (await summariesReady()) {
      const { flushSummaryChanges } = await import("@/lib/db/summary-dirty");
      await flushSummaryChanges();
      const { readLiveOrderFlows } = await import("./flow-kpis");
      const flows = await readLiveOrderFlows();
      if (flows)
        ids = flows
          .filter(({ f }) => id in f.s)
          .sort((a, b) => (a.f.h ? 1 : 0) - (b.f.h ? 1 : 0) || a.f.n - b.f.n)
          .map((x) => x.id);
    }
  }
  if (!ids) {
    // Os encerrados que ainda contam (recebimento no CD ou Vendas em aberto;
    // dono, 08/12/2026) entram com os em andamento.
    const closed = await (await import("./flow-closed")).closedFlowOrderIds();
    const live = (await getStore().list("orders")).filter(
      (o) => !o.held && (isOrderOpen(o.status) || closed.has(o.id)),
    );
    const all =
      (
        await loadFlowAll(
          user,
          live.map((o) => o.id),
        )
      ).entities.get(id) ?? [];
    const found = query ? await searchEntities(all, query) : all;
    const pages = Math.max(1, Math.ceil(found.length / size));
    const at = Math.min(Math.max(1, page), pages);
    return {
      entities: found.slice((at - 1) * size, at * size),
      total: all.length,
      matched: found.length,
      page: at,
      pages,
    };
  }
  const total = ids.length;
  if (query) {
    const texts = await summarySearchTexts();
    ids = ids.filter((x) => matchesQuery(texts.get(x) ?? "", query));
  }
  const pages = Math.max(1, Math.ceil(ids.length / size));
  const at = Math.min(Math.max(1, page), pages);
  if (!load)
    return { entities: [], total, matched: ids.length, page: at, pages };
  const slice = ids.slice((at - 1) * size, at * size);
  const rank = new Map(slice.map((x, i) => [x, i]));
  const entities = (
    (await loadFlowAll(user, slice)).entities.get(id) ?? []
  ).sort((a, b) => (rank.get(a.order.id) ?? 0) - (rank.get(b.order.id) ?? 0));
  return { entities, total, matched: ids.length, page: at, pages };
}

/** Pedido que está no bloco: os passos em que está, desde quando e a completude. */
export interface FlowBlockEntity {
  order: import("@/lib/db/schema").Order;
  /** Chaves dos passos do bloco em que o pedido está agora. */
  steps: string[];
  items: FlowEntityItem[];
  since: string | null;
  progress: OrderProgress | null;
}

/**
 * Os pedidos de um bloco agora (Overview, dono 14/11/2026): todo pedido com
 * algo aberto em algum passo do bloco (a mesma regra do "Todos no passo"),
 * com os passos, desde quando e a completude do pedido. Só a Wellmix.
 */
export async function flowBlockEntities(
  user: User,
  block: FlowBlock,
): Promise<FlowBlockEntity[]> {
  const { entities, progress } = await flowAllData(user);
  const byOrder = new Map<string, FlowBlockEntity>();
  for (const step of stepsOf(block)) {
    if (step.badgeOnly) continue;
    for (const e of entities.get(stepId(step)) ?? []) {
      const row = byOrder.get(e.order.id) ?? {
        order: e.order,
        steps: [],
        items: [],
        since: null,
        progress: progress.get(e.order.id) ?? null,
      };
      if (!row.steps.includes(step.key)) row.steps.push(step.key);
      row.items.push(...e.items);
      if (e.since && (!row.since || e.since < row.since)) row.since = e.since;
      byOrder.set(e.order.id, row);
    }
  }
  return [...byOrder.values()].sort((a, b) => a.order.number - b.order.number);
}

/**
 * Linha da tabela do Overview (dono, 14/11/2026): um pedido (Pedido,
 * Produção, Entrega) ou, no Produto novo, um book ou uma solicitação ao
 * fornecedor, com os passos do bloco em que está, a situação, desde quando, o
 * atraso e a completude.
 */
export interface OverviewEntity {
  kind: "order" | "book" | "request";
  id: string;
  number: number;
  /** Tela da entidade, aberta na linha do tempo dela. */
  href: string;
  partyId: string | null;
  steps: string[];
  /** Situação: chave do dicionário. */
  statusKey: string;
  /**
   * Marco atual do pedido (fase 4d, docs/MILESTONES.md): o selo mostra
   * "N. Marco" no lugar da etapa (`statusKey` fica para books e solicitações).
   */
  milestone?: MilestoneKey | null;
  since: string | null;
  lateDays: number;
  /** Completude no bloco. */
  percent: number;
  /** Completude geral da entidade. */
  overall: number;
  /** Pedido do histórico do Sankhya em espera até o go-live (sem avisos). */
  held?: boolean;
}

/** As entidades de um bloco no Overview (só a Wellmix). */
export async function flowOverviewEntities(
  user: User,
  block: FlowBlock,
): Promise<OverviewEntity[]> {
  if (!isWellmix(user)) return [];
  if (block === "new-product") return newProductEntities(user);
  if (!isProgressBlock(block)) return [];
  // Com os resumos em uso: da contribuição de cada pedido (docs/RESUMOS.md).
  const { summariesReady } = await import("./order-summary");
  if (await summariesReady()) {
    const { flushSummaryChanges } = await import("@/lib/db/summary-dirty");
    await flushSummaryChanges();
    const { readLiveOrderFlows, entitiesFromFlows } =
      await import("./flow-kpis");
    const flows = await readLiveOrderFlows();
    if (flows) return entitiesFromFlows(flows, block, new Date());
  }
  return (await flowBlockEntities(user, block)).map((e) => {
    const mine = e.progress ? blockOf(e.progress, block) : null;
    return {
      kind: "order",
      id: e.order.id,
      number: e.order.number,
      href: `/app/orders/${e.order.id}?from=${block}#order-progress`,
      partyId: e.order.supplierId || null,
      steps: e.steps,
      statusKey: `stage.${e.order.status}`,
      milestone: milestoneOfStatus(e.order.status),
      since: mine?.startedAt ?? e.since,
      lateDays: mine?.lateDays ?? 0,
      percent: mine?.percent ?? 0,
      overall: e.progress?.overall ?? 0,
      ...(e.order.held ? { held: true } : {}),
    };
  });
}

/**
 * Produto novo: os books em preenchimento, rascunho, fechados ou em
 * andamento (Books ou Seleção de itens; Cotações quando há convite de book
 * concorrente aberto) e as solicitações ao fornecedor em negociação ou
 * aprovadas com a amostra ainda não aprovada e sem pedido (Negociações). A
 * solicitação com vários produtos (mesmo `batchId`) é uma linha só.
 */
export const newProductEntities = cache(
  async (user: User, now = new Date()): Promise<OverviewEntity[]> => {
    if (!isWellmix(user)) return [];
    const { summariesReady } = await import("./order-summary");
    const ready = await summariesReady();
    return (
      await newProductData(user, now, async (ids) => {
        // Completude geral dos pedidos: do resumo (indicadores prontos) ou
        // das etapas lidas na hora (sem os resumos em uso).
        if (ready) {
          const { readOrderFlows } = await import("./flow-kpis");
          const flows = ids.length ? await readOrderFlows(ids) : [];
          if (flows) return new Map(flows.map(({ id, f }) => [id, f.o]));
        }
        const progress = await flowProgressFor(user);
        return new Map([...progress].map(([id, p]) => [id, p.overall]));
      })
    ).rows;
  },
);

/**
 * As linhas do Produto novo e os prazos que mudam o atraso delas (o SLA
 * da negociação). Sem login (`null`): todas, para os
 * indicadores prontos (flow-kpis.ts); com login, só as telas que ele abre.
 * `overall`: a completude geral dos pedidos em andamento, por id (ou a
 * função que a lê, com os ids dos pedidos das solicitações).
 */
export async function newProductData(
  user: User | null,
  now: Date,
  overall:
    | Map<string, number>
    | ((orderIds: string[]) => Promise<Map<string, number>>),
): Promise<{ rows: OverviewEntity[]; dues: number[] }> {
  const store = getStore();
  const sees = (screen: "booking" | "quotes") => !user || canOpen(user, screen);
  const [lots, requests, minutes] = await Promise.all([
    sees("booking")
      ? store.list("booking_lots", {
          filter: {
            status: ["preparing", "draft", "closed", "in_progress"],
          },
        })
      : Promise.resolve([]),
    sees("quotes")
      ? store.list("supplier_requests", {
          filter: { status: ["open", "answered", "approved"] },
        })
      : Promise.resolve([]),
    (async () => (await getSettings()).supplierRequestSlaMinutes)(),
  ]);
  const orderIds = [
    ...new Set(requests.map((r) => r.orderId).filter((x): x is string => !!x)),
  ];
  const overallById =
    typeof overall === "function" ? await overall(orderIds) : overall;
  const out: OverviewEntity[] = [];
  const dues: number[] = [];
  // Pedidos em andamento que nasceram das solicitações de cada book.
  const ordersOfLot = (lotId: string) =>
    [
      ...new Set(
        requests
          .filter((r) => r.bookingLotId === lotId && r.orderId)
          .map((r) => r.orderId!),
      ),
    ]
      .map((id) => overallById.get(id))
      .filter((o): o is number => o !== undefined);
  for (const lot of lots) {
    const step = bookStep(lot.status);
    if (!step) continue;
    const orders = ordersOfLot(lot.id);
    out.push({
      kind: "book",
      id: lot.id,
      number: lot.number,
      href: `/app/booking/lots/${lot.id}#entity-timeline`,
      partyId: lot.supplierId ?? lot.partnerId ?? null,
      steps: [step],
      statusKey: `bookingLots.status.${lot.status}`,
      since: lot.statusChangedAt ?? lot.createdAt ?? null,
      lateDays: 0,
      percent: BOOK_PERCENT[lot.status] ?? 0,
      overall: overallOf(
        BOOK_PERCENT[lot.status] ?? 0,
        orders.length,
        orders.length
          ? Math.round(orders.reduce((n, o) => n + o, 0) / orders.length)
          : 0,
      ),
    });
  }
  const groups = new Map<string, typeof requests>();
  for (const r of requests) {
    if (r.orderId || !requestInNegotiation(r)) continue;
    const key = r.batchId ?? r.id;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const list of groups.values()) {
    const first = [...list].sort((a, b) =>
      a.createdAt < b.createdAt ? -1 : 1,
    )[0];
    const percents = list.map((r) => requestPercent(r) ?? 0);
    const percent = Math.round(
      percents.reduce((a, b) => a + b, 0) / percents.length,
    );
    // A situação mais atrasada do grupo (aberta antes de respondida…).
    const lowest = list.reduce((a, b) =>
      (requestPercent(a) ?? 0) <= (requestPercent(b) ?? 0) ? a : b,
    );
    for (const r of list)
      if (r.status === "open" || r.status === "answered")
        dues.push(Date.parse(supplierRequestSlaDue(r, minutes)));
    out.push({
      kind: "request",
      id: first.id,
      number: first.number,
      href: `/app/supplier-requests/${first.id}#entity-timeline`,
      partyId: first.supplierId,
      steps: ["negotiations"],
      statusKey:
        lowest.status === "approved"
          ? `flow.np.sampling.${lowest.sampling?.status ?? "pending"}`
          : `supplierRequests.status.${lowest.status}`,
      since: first.createdAt ?? null,
      lateDays: Math.max(
        0,
        ...list.map((r) =>
          supplierRequestLate(r, minutes, now)
            ? lateDaysSince(supplierRequestSlaDue(r, minutes), now)
            : 0,
        ),
      ),
      percent,
      overall: percent,
    });
  }
  return {
    rows: out.sort(
      (a, b) =>
        (a.kind === b.kind ? 0 : a.kind === "book" ? -1 : 1) ||
        a.number - b.number,
    ),
    dues,
  };
}

/**
 * Aba "Todos no passo" do parceiro (dono, 14/11/2026; docs/FLOW_MENU.md):
 * os pedidos dele (a regra de canViewOrder) que estão em cada passo dele
 * agora, só com o que é dele: os itens de etapa abertos que o papel faz e os
 * passos do embarque, da origem, da certificação e das amostras prontos que
 * o papel vê (canSeeStep). Só os passos do parceiro (PARTNER_FLOW_STEPS).
 */
export const flowPartnerAllFor = cache(
  async (user: User): Promise<Map<string, FlowEntity[]>> => {
    const { canViewOrder } = await import("@/lib/auth/permissions");
    const { ownsParty } = await import("@/lib/auth/profile-view");
    const { partnerStepsOf, flowStepOfImportKey } = await import("@/lib/flow");
    const { canSubmitRequirement } = await import("@/lib/workflow/engine");
    if (isWellmix(user) || !user.partyId) return new Map();
    const mine = new Set(partnerStepsOf(user.role).map(stepId));
    if (!mine.size) return new Map();
    const store = getStore();
    const orders = (await store.list("orders")).filter(
      (o) => !o.held && isOrderOpen(o.status) && canViewOrder(user, o),
    );
    if (!orders.length) return new Map();
    const ids = orders.map((o) => o.id);
    const orderById = new Map(orders.map((o) => [o.id, o]));
    const out = new Map<string, Map<string, FlowEntity>>();
    const add = (
      key: string,
      orderId: string,
      item: FlowEntityItem,
      since: string | null,
    ) => {
      if (!mine.has(key)) return;
      const order = orderById.get(orderId);
      if (!order) return;
      const byOrder = out.get(key) ?? new Map<string, FlowEntity>();
      const entity = byOrder.get(orderId) ?? { order, items: [], since: null };
      entity.items.push(item);
      if (since && (!entity.since || since < entity.since))
        entity.since = since;
      byOrder.set(orderId, entity);
      out.set(key, byOrder);
    };
    const [open, importSteps, milestoneRows, downPayments] = await Promise.all([
      store.list("requirements", {
        filter: { orderId: ids, status: ["pending", "rejected"] },
      }),
      store.list("import_steps", { filter: { orderId: ids } }).catch(() => []),
      store
        .list("order_milestones", { filter: { orderId: ids } })
        .catch(() => []),
      store.list("requirements", {
        filter: { orderId: ids, key: "down_payment" },
      }),
    ]);
    // Fase 5g: os itens abertos dos marcos em andamento (sem etapas).
    const { openMilestoneItems } = await import("./flow-contribution");
    for (const order of orders) {
      const rows = milestoneRows.filter((x) => x.orderId === order.id);
      const mineOpen = open.filter(
        (r) =>
          r.orderId === order.id &&
          // Só o que é do papel: o item dele ou o que ele pode fazer.
          (r.role === user.role || canSubmitRequirement(user, order, r)),
      );
      for (const e of openMilestoneItems(mineOpen, rows))
        add(
          e.step,
          order.id,
          { kind: "requirement", requirement: e.requirement },
          e.since,
        );
    }
    // Pré-produção e Produção do fornecedor do pedido (dono, 08/12/2026;
    // mapa R1 forn:R): a mesma regra da Wellmix, só nos pedidos dele.
    if (
      user.role === "supplier" &&
      (mine.has("production/pre-production") ||
        mine.has("production/production"))
    ) {
      const [tracks, paid] = await Promise.all([
        store
          .list("production_tracks", { filter: { orderId: ids } })
          .catch(() => []),
        Promise.resolve(downPayments.filter((r) => r.status === "done")),
      ]);
      const { productionFlowEntries } = await import("./flow-contribution");
      const followDays = await followupDays();
      for (const order of orders) {
        if (!ownsParty(user, order.supplierId)) continue;
        for (const e of productionFlowEntries({
          order,
          track: tracks.find((x) => x.orderId === order.id) ?? null,
          downPayment: paid.find((r) => r.orderId === order.id) ?? null,
          milestones: milestoneRows.filter((m) => m.orderId === order.id),
          followDays,
        }))
          add(e.step, order.id, e.item, e.since);
      }
    }
    const flow = await import("./import-flow");
    const { samplesApply } = await import("./sample-flow");
    const lpcoIds = await flow.lpcoOrderIds(ids);
    const noSealArt = await flow.ordersWithoutSealArt(orders);
    for (const order of orders) {
      const steps = importSteps.filter((s) => s.orderId === order.id);
      const samples = await samplesApply(order).catch(() => false);
      for (const key of flow.openImportStepKeys(order, steps, {
        certification: steps.some((s) => s.key.startsWith("cert_")),
        samples,
        lpco: lpcoIds.has(order.id),
        milestones: milestoneRows.filter((m) => m.orderId === order.id),
        downPayment: downPaymentStateOf(
          downPayments.filter((r) => r.orderId === order.id),
        ),
        sealArt: !noSealArt.has(order.id),
      })) {
        if (!flow.canSeeStep(user, order, key)) continue;
        const step = flowStepOfImportKey(key);
        if (
          step &&
          importStepReached(
            order,
            milestoneRows.filter((m) => m.orderId === order.id),
            stepId(step),
            key,
            steps,
          )
        )
          add(
            stepId(step),
            order.id,
            { kind: "import", key },
            order.updatedAt ?? null,
          );
      }
    }
    // Documentos do embarque (dono, 23/12/2026): o check list, o packing list,
    // a invoice e o BL também contam no passo de quem os faz.
    if (mine.has("production/cargo-docs")) {
      const { shippingDocTasks } = await import("./shipping-docs");
      for (const task of await shippingDocTasks(user))
        add(
          "production/cargo-docs",
          task.order.id,
          {
            kind: "case",
            title: {
              title: `shippingDocs.task.${task.kind}.title`,
              detail: task.redo
                ? "shippingDocs.task.redo.detail"
                : `shippingDocs.task.${task.kind}.detail`,
              values: { n: String(task.order.number) },
            },
          },
          task.order.updatedAt ?? null,
        );
    }
    // Pedido → Pedidos é a lista dos pedidos do parceiro (dono, 17/12/2026:
    // a tela do fornecedor ficava vazia sem nada aberto dele no passo, e a
    // lista antiga de /app/orders saiu): todos os pedidos em andamento que
    // ele vê, com o que está aberto dele no passo quando há.
    if (mine.has("order/orders")) {
      const byOrder = out.get("order/orders") ?? new Map<string, FlowEntity>();
      for (const order of orders)
        if (!byOrder.has(order.id))
          byOrder.set(order.id, { order, items: [], since: null });
      out.set("order/orders", byOrder);
    }
    return new Map(
      [...out.entries()].map(([k, byOrder]) => [
        k,
        [...byOrder.values()].sort((a, b) => a.order.number - b.order.number),
      ]),
    );
  },
);

/**
 * Os números do Overview: os indicadores prontos (`kpi_snapshots`, chave
 * "flow") com os resumos em uso; sem eles, somados das linhas lidas das
 * tabelas, pela mesma conta (flow-kpis.ts, `aggregateFlow`).
 */
export async function flowOverviewKpis(
  user: User,
  now = new Date(),
): Promise<Pick<import("./flow-kpis").FlowKpis, "blocks" | "steps" | "held">> {
  const k = await import("./flow-kpis");
  if (!isWellmix(user)) return k.aggregateFlow(new Map());
  const ready = await k.readFlowKpis(now);
  if (ready) return ready;
  const byBlock = new Map<FlowBlock, OverviewEntity[]>();
  for (const block of k.ENTITY_BLOCKS)
    byBlock.set(block, await flowOverviewEntities(user, block));
  return k.aggregateFlow(byBlock);
}
