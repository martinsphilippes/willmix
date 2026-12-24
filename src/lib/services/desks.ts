import { partyFilter } from "@/lib/auth/profile-view";
import type { FilterValue } from "@/lib/db/store";
import "server-only";
import {
  nameOfLabel,
  realName,
  withoutPlaceholder,
} from "@/lib/placeholder-name";

import { isWellmix } from "@/lib/auth/permissions";
import { getStore, type Order, type Requirement, type User } from "@/lib/db";
import {
  LANE_KEYS,
  baseKeyOf,
  blockedBy,
  isRoutedLaneKey,
  itemIdOf,
  laneDueAt,
} from "@/lib/purchase-lanes";
import { milestoneOfItem, requirementReleased } from "@/lib/milestone-release";
import { activityDueAt } from "@/lib/activity-due";
import { activityDays } from "./activity-due";
import { orderSupplierNames } from "./order-supplier-names";
import { productCodes } from "./product-codes";

/*
 * Mesas de trabalho por papel (mapa do processo, "Mesas de trabalho";
 * docs/DESKS.md): o que espera cada área na etapa Pedido, em filas, com o
 * prazo de cada passo e o atalho para a tela onde se faz. Só leitura: as
 * filas saem dos mesmos itens que as pendências e as raias usam.
 *
 * - GP: amostras a avaliar e certificados dos pedidos (aprovação dele).
 * - Cadastro e fiscal: NCM a validar, fichas incompletas, certificações a
 *   vencer e falhas da sincronização com o Sankhya.
 * - Marketing: artes a validar e produtos novos fora da vitrine.
 * - Agência de arte: artes a fazer (e as devolvidas) e artes finais com o selo.
 * - Certificadora: certificados a emitir.
 */

export const DESK_KEYS = ["gp", "cadastro", "mkt", "agency", "ocp"] as const;
export type DeskKey = (typeof DESK_KEYS)[number];

export const isDeskKey = (v: unknown): v is DeskKey =>
  typeof v === "string" && (DESK_KEYS as readonly string[]).includes(v);

export interface DeskRow {
  id: string;
  /** Produto ou assunto. */
  title: string;
  orderNumber: number | null;
  /** Pedido da linha (para o fornecedor na tabela; docs/DESKS.md). */
  orderId?: string | null;
  /** Fornecedor do pedido: só para a Wellmix (a agência e a certificadora
   *  falam com a Wellmix, não com o fornecedor; dono, 04/12/2026). */
  supplier?: string | null;
  /** Chave do texto do título (o título fica como está quando falta). */
  kindKey?: string;
  /** Devolvida para refazer (item recusado na raia). */
  returned?: boolean;
  /** Produto da linha, para o código em cinza embaixo do nome (P17). */
  productId?: string | null;
  /** Código Wellmix do produto (`products.sku`). */
  code?: string | null;
  /** Situação curta (ex.: "Devolvida: Logo maior"). */
  note: string | null;
  dueAt: string | null;
  /** Prazo já vencido (na hora da leitura). */
  late?: boolean;
  link: string;
}

export interface DeskQueue {
  key: string;
  rows: DeskRow[];
}

/** Mesas que o login abre: a Wellmix as dela; agência e certificadora, a sua. */
export function desksFor(user: User): DeskKey[] {
  if (isWellmix(user)) return ["gp", "cadastro", "mkt", "agency", "ocp"];
  if (user.role === "agency") return ["agency"];
  if (user.role === "ocp") return ["ocp"];
  return [];
}

/** Mesa que abre primeiro: pela função do login da Wellmix (GP, cadastro, designer). */
export function defaultDesk(user: User): DeskKey | null {
  const desks = desksFor(user);
  if (!desks.length) return null;
  const fns = user.functions ?? [];
  if (fns.includes("catalog")) return "cadastro";
  if (fns.includes("designer")) return "mkt";
  if (fns.includes("product_manager")) return "gp";
  return desks[0];
}

// O produto do rótulo; sem ele (ou com o nome de exemplo), o título da tarefa.
const productOf = (r: Pick<Requirement, "label">) =>
  nameOfLabel(r.label) || withoutPlaceholder(r.label);

const byDue = (a: DeskRow, b: DeskRow) =>
  (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");

interface LaneData {
  orders: Order[];
  requirements: Requirement[];
  stageStart: Map<string, string | null>;
  items: Map<string, string | null>;
  sla: Awaited<ReturnType<typeof import("./purchase-order").purchaseLaneSla>>;
  /** Fase 5d: liberação dos itens pelos marcos em andamento do pedido. */
  release: Map<string, import("@/lib/milestone-release").MilestoneRelease>;
}

/** Pedidos de compra na Preparação ou no contrato (do parceiro, quando é ele). */
async function laneData(
  filter: Partial<Record<"agencyId" | "ocpId", FilterValue>> = {},
): Promise<LaneData> {
  const store = getStore();
  const orders = (
    await store.list("orders", {
      // Fase 5g: pelo marco atual (Pedido novo ao Sinal), não pela situação.
      filter: {
        flow: "supplier_request",
        milestoneKey: [
          "new-order",
          "certification",
          "art-material",
          "art",
          "contract",
          "down-payment",
        ],
        ...filter,
      },
    })
  ).sort((a, b) => a.number - b.number);
  const ids = orders.map((o) => o.id);
  const [requirements, items, rows] = ids.length
    ? await Promise.all([
        store.list("requirements", { filter: { orderId: ids } }),
        store.list("order_items", { filter: { orderId: ids } }),
        store
          .list("order_milestones", { filter: { orderId: ids } })
          .catch(() => []),
      ])
    : [[], [], []];
  const { purchaseLaneSla } = await import("./purchase-order");
  const { releaseFromRows } = await import("./tasks");
  return {
    orders,
    requirements,
    // Início de cada marco do pedido (prazo das raias).
    stageStart: new Map(
      rows.map((r) => [`${r.orderId}|${r.key}`, r.startedAt ?? null]),
    ),
    items: new Map(items.map((i) => [i.id, i.productId ?? null])),
    sla: await purchaseLaneSla(),
    release: releaseFromRows(
      rows.filter((r) => r.status === "active" || r.status === "blocked"),
    ),
  };
}

/** Quem vê cada item da mesa (arte, validação e certificado: por login). */
type Visible = (
  order: Order,
  r: Requirement,
  siblings: Requirement[],
) => boolean;

/**
 * Arte, validação, certificado e arte final do pedido de compra: só com quem
 * recebe cada uma (dono, 14/11/2026; src/lib/services/cert-art-routing.ts);
 * o administrador vê todas, menos a arte ainda no bolsão das agências. Os
 * outros itens, como antes.
 */
async function laneVisibility(user: User): Promise<Visible> {
  const { loadRoutingContext, receivesLaneTask } =
    await import("./cert-art-routing");
  const ctx = await loadRoutingContext();
  // A arte no bolsão das agências não é de ninguém (D6b), nem do administrador.
  return (order, r, siblings) =>
    !isRoutedLaneKey(r.key) ||
    receivesLaneTask(user, r.key, order, ctx, siblings);
}

/** Itens abertos e já liberados com a chave base dada. */
function openLane(
  data: LaneData,
  bases: string[],
  link: (order: Order, r: Requirement, productId: string | null) => string,
  visible: Visible = () => true,
): DeskRow[] {
  const rows: DeskRow[] = [];
  for (const order of data.orders) {
    const mine = data.requirements.filter((r) => r.orderId === order.id);
    for (const r of mine) {
      if (r.status === "done" || !bases.includes(baseKeyOf(r.key))) continue;
      if (!visible(order, r, mine)) continue;
      const release = data.release.get(order.id);
      if (!release || !requirementReleased(order, r, release)) continue;
      // Fase 5g: a ordem das raias entre os itens do pedido.
      const stage = mine;
      if (blockedBy(r.key, stage).length) continue;
      const productId = data.items.get(itemIdOf(r.key) ?? "") ?? null;
      rows.push({
        id: r.id,
        title: productOf(r),
        orderNumber: order.number,
        orderId: order.id,
        productId,
        note: r.status === "rejected" ? r.note : null,
        returned: r.status === "rejected",
        dueAt: laneDueAt(
          r.key,
          order.createdAt,
          stage,
          data.sla,
          data.stageStart.get(`${order.id}|${milestoneOfItem(r)}`) ?? null,
        ),
        link: link(order, r, productId),
      });
    }
  }
  return rows.sort(byDue);
}

const orderLink =
  (anchor = "") =>
  (order: Order) =>
    `/app/orders/${order.id}${anchor}`;

/** As filas da mesa. Recusa (vazio) a mesa que o login não abre. */
export async function loadDesk(
  user: User,
  desk: DeskKey,
): Promise<DeskQueue[]> {
  const now = Date.now();
  const queues = await queuesOf(user, desk);
  const all = queues.flatMap((q) => q.rows);
  const [suppliers, codes] = await Promise.all([
    isWellmix(user)
      ? orderSupplierNames(all.map((r) => r.orderId))
      : new Map<string, string>(),
    productCodes(all.map((r) => r.productId)),
  ]);
  return queues.map((q) => ({
    ...q,
    rows: q.rows.map((r) => ({
      ...r,
      supplier: (r.orderId && suppliers.get(r.orderId)) || null,
      code: (r.productId && codes.get(r.productId)) || null,
      late: !!r.dueAt && Date.parse(r.dueAt) < now,
    })),
  }));
}

async function queuesOf(user: User, desk: DeskKey): Promise<DeskQueue[]> {
  if (!desksFor(user).includes(desk)) return [];
  const store = getStore();
  const wellmix = isWellmix(user);
  const visible = await laneVisibility(user);
  const days = await activityDays();
  switch (desk) {
    case "gp": {
      const data = await laneData();
      const requests = await store
        .list("supplier_requests", { filter: { status: "approved" } })
        .catch(() => []);
      const samples: DeskRow[] = requests
        .filter((r) => r.sampling?.status === "submitted")
        .map((r) => ({
          id: r.id,
          title:
            r.item.productName ??
            r.item.description ??
            r.item.factoryItemCode ??
            `#${r.number}`,
          orderNumber: null,
          productId: r.productId ?? null,
          note: null,
          dueAt: activityDueAt(
            "sampling_validate",
            r.sampling?.submittedAt ?? r.sampling?.openedAt,
            days,
          ),
          link: `/app/supplier-requests/${r.id}?view=item`,
        }));
      return [
        { key: "samples", rows: samples },
        {
          key: "certificates",
          rows: openLane(
            data,
            [LANE_KEYS.certificate],
            orderLink("#certification"),
            visible,
          ),
        },
      ];
    }
    case "cadastro": {
      const data = await laneData();
      const { expiringCertifications } = await import("./compliance");
      const expiring = await expiringCertifications().catch(() => []);
      const errors = await store
        .list("process_events", { filter: { status: "error" } })
        .catch(() => []);
      const since = Date.now() - 7 * 86_400_000;
      return [
        {
          key: "ncm",
          rows: openLane(data, [LANE_KEYS.ncmValidated], (o, _r, p) =>
            p ? `/app/products/${p}/tax` : `/app/orders/${o.id}`,
          ),
        },
        {
          key: "sheet",
          rows: openLane(data, [LANE_KEYS.sheetComplete], (o, _r, p) =>
            p ? `/app/products/${p}#product-sheet` : `/app/orders/${o.id}`,
          ),
        },
        {
          key: "certExpiring",
          rows: expiring
            .map((c) => ({
              id: c.id,
              title: `${c.kind}${c.number ? ` ${c.number}` : ""}`,
              orderNumber: null,
              note: c.name,
              dueAt: c.validUntil,
              link:
                c.entity === "product"
                  ? `/app/products/${c.entityId}`
                  : `/app/parties/${c.entityId}`,
            }))
            .sort(byDue),
        },
        {
          key: "sankhya",
          rows: errors
            .filter((e) => Date.parse(e.createdAt) >= since)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 50)
            .map((e) => ({
              id: e.id,
              title: e.event,
              orderNumber: null,
              note: e.detail,
              dueAt: activityDueAt("sankhya_error", e.createdAt, days),
              link: "/app/settings/sankhya?tab=process",
            })),
        },
      ];
    }
    case "mkt": {
      const data = await laneData();
      const { hiddenBookingProductIds } = await import("./booking-visibility");
      const hidden = [...(await hiddenBookingProductIds())];
      const products = hidden.length
        ? await store.list("products", { filter: { id: hidden } })
        : [];
      return [
        {
          key: "artReview",
          rows: openLane(data, [LANE_KEYS.artReview], orderLink(), visible),
        },
        {
          key: "showcase",
          rows: products
            .filter((p) => p.active)
            .map((p) => ({
              id: p.id,
              title: realName(p.name) ?? "—",
              orderNumber: null,
              productId: p.id,
              note: null,
              dueAt: activityDueAt("showcase", p.createdAt, days),
              link: `/app/products/${p.id}`,
            })),
        },
      ];
    }
    case "agency": {
      const data = await laneData(
        wellmix ? {} : { agencyId: partyFilter(user) },
      );
      return [
        {
          key: "art",
          rows: openLane(data, [LANE_KEYS.art], orderLink(), visible),
        },
        {
          key: "artFinal",
          rows: openLane(data, [LANE_KEYS.artFinal], orderLink(), visible),
        },
      ];
    }
    case "ocp": {
      const data = await laneData(wellmix ? {} : { ocpId: partyFilter(user) });
      // Agenda da certificação (dono, 04/12/2026, H05): os compromissos
      // marcados dos pedidos da certificadora, do mais cedo ao mais tarde.
      const { certAgendaForOrders } = await import("./cert-agenda");
      const agenda = (
        await certAgendaForOrders(user, data.orders).catch(() => [])
      ).filter((a) => a.status === "scheduled");
      const numberOf = new Map(data.orders.map((o) => [o.id, o.number]));
      return [
        {
          key: "certificates",
          rows: openLane(
            data,
            [LANE_KEYS.certificate],
            orderLink("#certification"),
            visible,
          ),
        },
        {
          key: "agenda",
          rows: agenda.map((a) => ({
            id: a.id,
            title: [a.time, a.place].filter(Boolean).join(" · "),
            kindKey: `certAgenda.kind.${a.kind}`,
            orderNumber: numberOf.get(a.orderId) ?? null,
            orderId: a.orderId,
            note: a.notes,
            dueAt: `${a.date}T${a.time ?? "23:59"}:00-03:00`,
            link: `/app/flow/order/certification/${a.orderId}#cert-agenda`,
          })),
        },
      ];
    }
  }
}
