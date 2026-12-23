import "server-only";
import { orderCode } from "@/lib/order-kind";

import { isRoundsParent } from "@/lib/purchase-rounds";
import { isOrderOpen } from "@/lib/order-status";
import { indexBy, listByIds, listColumns } from "@/lib/db/lookup";

import {
  getStore,
  type Container,
  type ContainerItem,
  type ContainerStatus,
  type User,
} from "@/lib/db";
import { assertWellmix } from "@/lib/auth/permissions";
import {
  boxCbm,
  boxesFor,
  commercialSplit,
  containerUsage,
  type CommercialSplit,
  type ContainerUsage,
} from "@/lib/logistics/cbm";
import { getSettings } from "@/lib/settings";
import { audit } from "./audit";
import { openReview, resolveReviews } from "./reviews";

/**
 * Container: capacidade por tipo (configurável), itens com caixas e CBM,
 * ocupação determinística e regra de consolidação (docs/historico/EVOLUTION_PLAN.md):
 * vários produtos do MESMO cliente podem dividir o container; clientes diferentes
 * só manualmente, e apenas se settings.containerAllowMultiCustomer permitir.
 */
export class ContainerError extends Error {}

/** Chegada prevista (ETA) nunca antes da saída prevista (ETD). */
function assertContainerDates(etd: string | null, eta: string | null) {
  if (etd && eta && eta.slice(0, 10) < etd.slice(0, 10))
    throw new ContainerError("eta_before_etd");
}

export async function createContainer(
  user: User,
  input: {
    code: string;
    type: string;
    customerId?: string | null;
    capacityCbm?: number | null;
    maxWeightKg?: number | null;
    etd?: string | null;
    eta?: string | null;
    notes?: string | null;
  },
): Promise<Container> {
  assertWellmix(user);
  assertContainerDates(input.etd ?? null, input.eta ?? null);
  const settings = await getSettings();
  const type = settings.containerTypes.find((t) => t.code === input.type);
  if (!type && !input.capacityCbm) throw new ContainerError("container_type");
  const container = await getStore().create("containers", {
    code: input.code,
    type: input.type,
    capacityCbm: input.capacityCbm ?? type?.capacityCbm ?? 0,
    maxWeightKg: input.maxWeightKg ?? type?.maxWeightKg ?? null,
    customerId: input.customerId ?? null,
    status: "planning",
    etd: input.etd ?? null,
    eta: input.eta ?? null,
    notes: input.notes ?? null,
    createdByUserId: user.id,
  });
  await audit(
    user,
    "container.create",
    "container",
    container.id,
    `${container.code} (${container.type})`,
  );
  return container;
}

export async function updateContainer(
  user: User,
  id: string,
  patch: Partial<
    Pick<
      Container,
      | "code"
      | "type"
      | "capacityCbm"
      | "maxWeightKg"
      | "customerId"
      | "status"
      | "etd"
      | "eta"
      | "notes"
    >
  >,
) {
  assertWellmix(user);
  if ("etd" in patch || "eta" in patch) {
    const current = await getStore().get("containers", id);
    assertContainerDates(
      "etd" in patch ? (patch.etd ?? null) : (current?.etd ?? null),
      "eta" in patch ? (patch.eta ?? null) : (current?.eta ?? null),
    );
  }
  const container = await getStore().update("containers", id, patch);
  await audit(user, "container.update", "container", id, container.code);
  await checkContainerGates(user, id);
  return container;
}

export async function setContainerStatus(
  user: User,
  id: string,
  status: ContainerStatus,
) {
  return updateContainer(user, id, { status });
}

/**
 * Adiciona um item. Dados de caixa vêm do produto quando não informados:
 * unidades por caixa = masterBoxQty; CBM por caixa = cbm do produto (ou das dimensões da caixa);
 * peso por caixa = peso bruto unitário × unidades por caixa.
 */
export async function addContainerItem(
  user: User,
  containerId: string,
  input: {
    orderId?: string | null;
    orderItemId?: string | null;
    productId?: string | null;
    name?: string | null;
    quantity: number;
    unit?: string | null;
    unitsPerBox?: number | null;
    boxCount?: number | null;
    cbmPerBox?: number | null;
    weightPerBoxKg?: number | null;
  },
): Promise<ContainerItem> {
  assertWellmix(user);
  const store = getStore();
  const settings = await getSettings();
  const container = await store.get("containers", containerId);
  if (!container) throw new ContainerError("container_not_found");
  if (container.status === "closed")
    throw new ContainerError("container_closed");

  const order = input.orderId ? await store.get("orders", input.orderId) : null;
  if (input.orderId && !order) throw new ContainerError("order_not_found");
  // A carga é de cada entrega; a do Master control seria contada duas vezes.
  if (order && isRoundsParent(order))
    throw new ContainerError("container_master_control");
  // Regra de consolidação: não misturar clientes sem permissão explícita.
  if (order) {
    if (!container.customerId) {
      await store.update("containers", containerId, {
        customerId: order.customerId,
      });
    } else if (
      container.customerId !== order.customerId &&
      !settings.containerAllowMultiCustomer
    ) {
      throw new ContainerError("container_other_customer");
    }
  }
  const orderItem = input.orderItemId
    ? await store.get("order_items", input.orderItemId)
    : null;
  const productId = input.productId ?? orderItem?.productId ?? null;
  const product = productId ? await store.get("products", productId) : null;

  const unitsPerBox = input.unitsPerBox ?? product?.masterBoxQty ?? null;
  const quantity =
    input.quantity > 0 ? input.quantity : (orderItem?.quantity ?? 0);
  if (!(quantity > 0)) throw new ContainerError("quantity_required");
  const boxCount = input.boxCount ?? boxesFor(quantity, unitsPerBox);
  const cbmPerBox = input.cbmPerBox ?? (product ? boxCbm(product) : null);
  if (!(boxCount > 0)) throw new ContainerError("box_count_required");
  if (!cbmPerBox || cbmPerBox <= 0) throw new ContainerError("cbm_required");
  const weightPerBoxKg =
    input.weightPerBoxKg ??
    (product?.grossWeightKg && unitsPerBox
      ? Math.round(product.grossWeightKg * unitsPerBox * 100) / 100
      : null);

  const item = await store.create("container_items", {
    containerId,
    orderId: input.orderId ?? null,
    orderItemId: input.orderItemId ?? null,
    productId,
    name: input.name || orderItem?.name || product?.name || "Item",
    quantity,
    unit: input.unit || orderItem?.unit || "un",
    unitsPerBox,
    boxCount,
    cbmPerBox,
    weightPerBoxKg,
  });
  await audit(
    user,
    "container.addItem",
    "container",
    containerId,
    `${item.name}: ${boxCount} cx, ${cbmPerBox} m³/cx`,
  );
  await checkContainerGates(user, containerId);
  return item;
}

export async function removeContainerItem(user: User, itemId: string) {
  assertWellmix(user);
  const store = getStore();
  const item = await store.get("container_items", itemId);
  if (!item) return;
  await store.remove("container_items", itemId);
  await audit(
    user,
    "container.removeItem",
    "container",
    item.containerId,
    item.name,
  );
  await checkContainerGates(user, item.containerId);
}

/** Número em pt-BR para os textos da fila de revisão (até 4 casas, sem zeros à direita). */
const fmt = (n: number | null | undefined) =>
  n === null || n === undefined
    ? "—"
    : n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

/** Gates: CBM acima da capacidade ou peso acima do máximo entram na fila de revisão. */
async function checkContainerGates(user: User, containerId: string) {
  const data = await loadContainer(containerId);
  if (!data) return;
  const link = `/app/containers/${containerId}`;
  const settings = await getSettings();
  if (
    data.usage.overCapacity ||
    data.usage.occupancyPercent > settings.containerMaxOccupancyPercent
  ) {
    await openReview(user, {
      entity: "container",
      entityId: containerId,
      rule: "container.overCapacity",
      problem: `Container ${data.container.code} acima da ocupação permitida`,
      expected: `≤ ${settings.containerMaxOccupancyPercent}% de ${fmt(data.container.capacityCbm)} m³`,
      found: `${fmt(data.usage.occupancyPercent)}% (${fmt(data.usage.totalCbm)} m³)`,
      responsibleRole: "operator",
      action: "Remover itens ou trocar o tipo de container.",
      link,
    });
  } else {
    await resolveReviews(user, "container", containerId, {
      rulePrefix: "container.overCapacity",
    });
  }
  if (data.usage.overWeight) {
    await openReview(user, {
      entity: "container",
      entityId: containerId,
      rule: "container.overWeight",
      problem: `Container ${data.container.code} acima do peso máximo`,
      expected: `≤ ${fmt(data.container.maxWeightKg)} kg`,
      found: `${fmt(data.usage.totalWeightKg)} kg`,
      responsibleRole: "operator",
      action: "Reduzir carga ou revisar pesos por caixa.",
      link,
    });
  } else {
    await resolveReviews(user, "container", containerId, {
      rulePrefix: "container.overWeight",
    });
  }
}

export interface ContainerView {
  container: Container;
  items: ContainerItem[];
  usage: ContainerUsage;
  split: CommercialSplit;
  customerName: string | null;
  /** Valor de venda dos pedidos presentes (moeda do primeiro), para a visão comercial. */
  soldValue: number;
  soldCurrency: string;
  orderNumbers: Record<string, string>;
}

export async function loadContainer(id: string): Promise<ContainerView | null> {
  const store = getStore();
  const container = await store.get("containers", id);
  if (!container) return null;
  const items = await store.list("container_items", {
    filter: { containerId: id },
  });
  const orderIds = [
    ...new Set(items.map((i) => i.orderId).filter((x): x is string => !!x)),
  ];
  const orders = orderIds.length
    ? await store.list("orders", { filter: { id: orderIds } })
    : [];
  const customer = container.customerId
    ? await store.get("parties", container.customerId)
    : null;
  const soldCurrency = orders[0]?.sellCurrency ?? "BRL";
  const soldValue = orders
    .filter((o) => (o.sellCurrency ?? "BRL") === soldCurrency)
    .reduce((s, o) => s + (o.sellPrice ?? 0), 0);
  return {
    container,
    items,
    usage: containerUsage(items, container.capacityCbm, container.maxWeightKg),
    split: commercialSplit(items),
    customerName: customer?.name ?? null,
    soldValue,
    soldCurrency,
    orderNumbers: Object.fromEntries(orders.map((o) => [o.id, orderCode(o)])),
  };
}

export async function listContainers(
  filter: { customerId?: string; status?: ContainerStatus[] } = {},
) {
  const store = getStore();
  const containers = await store.list("containers", {
    filter: {
      ...(filter.customerId ? { customerId: filter.customerId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: "createdAt",
    direction: "desc",
  });
  // Com filtro, só os itens desses containers (desempenho, 05/12/2026).
  const scoped = !!(filter.customerId || filter.status);
  const items =
    scoped && !containers.length
      ? []
      : await store.list(
          "container_items",
          scoped
            ? { filter: { containerId: containers.map((c) => c.id) } }
            : {},
        );
  const itemsOf = new Map<string, typeof items>();
  for (const i of items) {
    const list = itemsOf.get(i.containerId);
    if (list) list.push(i);
    else itemsOf.set(i.containerId, [i]);
  }
  // Só os clientes dos containers (antes: a tabela inteira, ~32 mil).
  const parties = indexBy(
    await listByIds(
      store,
      "parties",
      containers.map((c) => c.customerId),
    ),
    "id",
  );
  return containers.map((c) => {
    const mine = itemsOf.get(c.id) ?? [];
    return {
      container: c,
      itemCount: mine.length,
      usage: containerUsage(mine, c.capacityCbm, c.maxWeightKg),
      split: commercialSplit(mine),
      customerName:
        (c.customerId ? parties.get(c.customerId)?.name : undefined) ?? null,
    };
  });
}

/** Containers em que um pedido está (para a tela do pedido e o isolamento do cliente). */
export async function containersForOrder(orderId: string) {
  const store = getStore();
  const items = await store.list("container_items", { filter: { orderId } });
  const ids = [...new Set(items.map((i) => i.containerId))];
  return ids.length ? store.list("containers", { filter: { id: ids } }) : [];
}

/** Item de pedido ativo que pode entrar num container (select "por pedido"). */
export interface OrderItemChoice {
  orderItemId: string;
  orderId: string;
  orderNumber: number;
  customerId: string;
  customerName: string;
  name: string;
  quantity: number;
  unit: string;
}

/** Pedidos não encerrados com item, para o formulário "Adicionar item por pedido". */
export async function listOrderItemChoices(): Promise<OrderItemChoice[]> {
  const store = getStore();
  // Só as colunas usadas (antes: pedidos e itens inteiros, com a cópia do
  // registro do ERP; ~8 mil pedidos e ~100 mil itens).
  const [orders, items] = await Promise.all([
    listColumns(
      store,
      "orders",
      ["number", "status", "customerId", "purchaseRounds"],
      { orderBy: "number", direction: "desc" },
    ),
    listColumns(store, "order_items", ["orderId", "name", "quantity", "unit"]),
  ]);
  // O Master control fica fora: a carga é das entregas (dono, 23/12/2026).
  const open = orders.filter(
    (o) => isOrderOpen(o.status) && !isRoundsParent(o),
  );
  // Só os clientes dos pedidos abertos (antes: a tabela inteira, ~32 mil).
  const parties = indexBy(
    await listByIds(
      store,
      "parties",
      open.map((o) => o.customerId),
    ),
    "id",
  );
  const itemsByOrder = new Map<string, typeof items>();
  for (const i of items) {
    const list = itemsByOrder.get(i.orderId);
    if (list) list.push(i);
    else itemsByOrder.set(i.orderId, [i]);
  }
  const choices: OrderItemChoice[] = [];
  for (const order of open) {
    for (const item of itemsByOrder.get(order.id) ?? []) {
      choices.push({
        orderItemId: item.id,
        orderId: order.id,
        orderNumber: order.number,
        customerId: order.customerId,
        customerName: parties.get(order.customerId)?.name ?? "—",
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
      });
    }
  }
  return choices;
}

export type ContainerType = {
  code: string;
  capacityCbm: number;
  maxWeightKg: number;
};

/**
 * Tipos de container a partir do texto das Configurações: uma linha por tipo,
 * "código;capacidadeCbm;pesoMaxKg" (ex.: "40HC;68;26500"). JSON também é aceito
 * (formato antigo). Lança "invalid_container_types" quando alguma linha não fecha.
 */
export function parseContainerTypes(text: string): ContainerType[] {
  const raw = text.trim();
  if (!raw) throw new ContainerError("invalid_container_types");
  const valid = (t: unknown): t is ContainerType =>
    !!t &&
    typeof t === "object" &&
    typeof (t as ContainerType).code === "string" &&
    (t as ContainerType).code.trim().length > 0 &&
    Number.isFinite((t as ContainerType).capacityCbm) &&
    (t as ContainerType).capacityCbm > 0 &&
    Number.isFinite((t as ContainerType).maxWeightKg) &&
    (t as ContainerType).maxWeightKg >= 0;
  let types: unknown[];
  if (raw.startsWith("[")) {
    try {
      types = JSON.parse(raw) as unknown[];
    } catch {
      throw new ContainerError("invalid_container_types");
    }
  } else {
    types = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [code, cbm, kg] = line.split(/[;\t]/).map((s) => s.trim());
        return {
          code: code?.toUpperCase() ?? "",
          capacityCbm: Number(String(cbm ?? "").replace(",", ".")),
          maxWeightKg:
            kg === undefined || kg === "" ? 0 : Number(kg.replace(",", ".")),
        };
      });
  }
  if (!Array.isArray(types) || types.length === 0 || !types.every(valid))
    throw new ContainerError("invalid_container_types");
  // Código repetido deixaria o select ambíguo e o createContainer pegaria o primeiro.
  const codes = types.map((t) => t.code.trim().toUpperCase());
  if (new Set(codes).size !== codes.length)
    throw new ContainerError("invalid_container_types");
  return types.map((t) => ({
    code: t.code.trim(),
    capacityCbm: t.capacityCbm,
    maxWeightKg: t.maxWeightKg,
  }));
}

/** Texto para o textarea das Configurações (inverso de parseContainerTypes). */
export function formatContainerTypes(types: ContainerType[]): string {
  return types
    .map((t) => `${t.code};${t.capacityCbm};${t.maxWeightKg}`)
    .join("\n");
}

export interface ProductStock {
  /** Total sem pedido (chegou + a caminho). */
  quantity: number;
  /** Parte ainda em container não chegado (planejamento, carregando, embarcado). */
  inTransit: number;
  unit: string;
}

/**
 * Estoque disponível por produto: itens de container sem pedido (estoque dentro
 * do container), em containers ainda não encerrados. Só dados lançados.
 */
export async function availableStockByProduct(): Promise<
  Map<string, ProductStock>
> {
  const store = getStore();
  const containers = await store.list("containers", {
    filter: { status: ["planning", "loading", "shipped", "arrived"] },
  });
  const out = new Map<string, ProductStock>();
  if (containers.length === 0) return out;
  const statusById = new Map(containers.map((c) => [c.id, c.status]));
  const items = await store.list("container_items", {
    filter: { containerId: containers.map((c) => c.id) },
  });
  for (const item of items) {
    if (item.orderId || !item.productId || !(item.quantity > 0)) continue;
    const entry = out.get(item.productId) ?? {
      quantity: 0,
      inTransit: 0,
      unit: item.unit,
    };
    entry.quantity += item.quantity;
    if (statusById.get(item.containerId) !== "arrived")
      entry.inTransit += item.quantity;
    out.set(item.productId, entry);
  }
  // Baixas por venda e ajustes do inventário saem do que já chegou ao Brasil.
  const { listStockMovements } = await import("./inventory");
  for (const m of await listStockMovements()) {
    const entry = out.get(m.productId);
    if (!entry) continue;
    const arrived = Math.max(0, entry.quantity - entry.inTransit + m.quantity);
    entry.quantity = entry.inTransit + arrived;
  }
  // Reservas para clientes saem do que está livre no Brasil.
  const { listStockReservations } = await import("./inventory");
  const { reservedByProduct } = await import("./reservation-rules");
  const { brazilDay } = await import("@/lib/supplier-terms");
  const reserved = reservedByProduct(
    await listStockReservations(),
    brazilDay(new Date().toISOString()) ?? "",
  );
  for (const [productId, qty] of reserved) {
    const entry = out.get(productId);
    if (!entry) continue;
    const arrived = Math.max(0, entry.quantity - entry.inTransit - qty);
    entry.quantity = entry.inTransit + arrived;
  }
  return out;
}
