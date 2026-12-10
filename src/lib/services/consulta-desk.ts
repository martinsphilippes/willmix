import "server-only";
import { assertWellmix } from "@/lib/auth/permissions";
import {
  getStore,
  type SupplierRequest,
  type SupplierRequestStatus,
  type User,
} from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { cbmFromDimensions } from "@/lib/logistics/cbm";
import { getSettings } from "@/lib/settings";
import { inferInterval } from "@/lib/consulta-rounds";
import { requestTermsEditable } from "./supplier-request-terms";
import type { SelectionGroupEntry } from "./selection-groups";

/*
 * Gestão da consulta na Seleção de itens (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Gestão da consulta e ajuste dos containers"):
 * a aba "Com Solicitação Aberta" ganha uma tabela com um produto da consulta
 * por linha e os campos para ajustar a consulta (1ª programação, intervalo,
 * caixas, CBM e containers), filtrável pela consulta. A consulta inteira
 * entra (os produtos vivos do lote dos itens já pedidos), com a mesma conta
 * do modal "Containers e programações" da Consulta.
 */

export interface ConsultaDeskRow {
  id: string;
  /** O lote da consulta (ou o próprio item sem lote). */
  consultaKey: string;
  consultaNumber: number;
  /** O 1º item da consulta: abre a Consulta e ancora os ajustes em massa. */
  anchorId: string;
  supplierName: string | null;
  bookingItemId: string;
  code: string | null;
  name: string | null;
  variant: string | null;
  photoId: string | null;
  status: SupplierRequestStatus;
  /** Na unidade do item (peças ou embalagens). */
  quantity: number;
  masterQty: number | null;
  rounds: number;
  firstDate: string | null;
  lastDate: string | null;
  intervalDays: number | null;
  cartons: number | null;
  cbm: number | null;
  /** CBM de cada data (a entrega única sem data fica em ""). */
  cbmByDate: Record<string, number>;
  price: number | null;
  currency: string | null;
  orderId: string | null;
  orderNumber: number | null;
  editable: boolean;
  createdAt: string;
}

export interface ConsultaDesk {
  rows: ConsultaDeskRow[];
  container: { code: string; capacityCbm: number } | null;
}

const CLOSED: readonly SupplierRequestStatus[] = ["cancelled", "declined"];

export async function consultaDesk(
  user: User,
  entries: readonly SelectionGroupEntry[],
): Promise<ConsultaDesk> {
  assertWellmix(user);
  const store = getStore();
  const { referenceContainer } = await import("./request-occupancy");
  const container = referenceContainer(
    [],
    (await getSettings()).containerTypes,
  );
  const ids = [
    ...new Set(
      entries.flatMap(({ group }) =>
        group.supplierRequestIds?.length
          ? group.supplierRequestIds
          : group.supplierRequestId
            ? [group.supplierRequestId]
            : [],
      ),
    ),
  ];
  if (!ids.length) return { rows: [], container };
  const own = await store.list("supplier_requests", { filter: { id: ids } });
  const batchIds = [
    ...new Set(own.map((r) => r.batchId).filter((v): v is string => !!v)),
  ];
  const batched = batchIds.length
    ? await store.list("supplier_requests", { filter: { batchId: batchIds } })
    : [];
  const all = new Map<string, SupplierRequest>();
  for (const r of [...own, ...batched]) all.set(r.id, r);
  const live = [...all.values()].filter((r) => !CLOSED.includes(r.status));
  const supplierIds = [...new Set(live.map((r) => r.supplierId))];
  const parties = supplierIds.length
    ? await store.list("parties", { filter: { id: supplierIds } })
    : [];
  const nameOf = new Map(parties.map((p) => [p.id, p.name]));
  const orderIds = [
    ...new Set(live.map((r) => r.orderId).filter((v): v is string => !!v)),
  ];
  const orders = orderIds.length
    ? await listColumns(store, "orders", ["number"], {
        filter: { id: orderIds },
      })
    : [];
  const orderNumberOf = new Map(orders.map((o) => [o.id, o.number]));
  // O 1º item de cada consulta (o número dela e o que a abre).
  const byKey = new Map<string, SupplierRequest[]>();
  for (const r of live) {
    const key = r.batchId ?? r.id;
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  const anchorOf = new Map(
    [...byKey].map(([key, rows]) => [
      key,
      [...rows].sort(
        (a, b) => a.number - b.number || a.createdAt.localeCompare(b.createdAt),
      )[0],
    ]),
  );
  const rows = live.map((r): ConsultaDeskRow => {
    const key = r.batchId ?? r.id;
    const anchor = anchorOf.get(key) ?? r;
    const items = r.schedule?.items ?? [];
    const masterQty =
      r.item.masterCartonQty && r.item.masterCartonQty > 0
        ? r.item.masterCartonQty
        : null;
    const cbmPerCarton =
      r.item.cbmPerCarton ??
      cbmFromDimensions(
        r.item.lengthCm ?? null,
        r.item.widthCm ?? null,
        r.item.heightCm ?? null,
      );
    const parts = items.length
      ? items.map((i) => ({ date: i.expectedAt, q: i.quantity }))
      : [{ date: "", q: r.quantity }];
    const cartonsOf = (q: number) =>
      masterQty ? Math.ceil(q / masterQty - 1e-9) : null;
    const cbmByDate: Record<string, number> = {};
    let cartons: number | null = masterQty ? 0 : null;
    for (const p of parts) {
      const c = cartonsOf(p.q);
      if (c === null) continue;
      cartons = (cartons ?? 0) + c;
      if (cbmPerCarton)
        cbmByDate[p.date] = (cbmByDate[p.date] ?? 0) + c * cbmPerCarton;
    }
    return {
      id: r.id,
      consultaKey: key,
      consultaNumber: anchor.number,
      anchorId: anchor.id,
      supplierName: nameOf.get(r.supplierId) ?? null,
      bookingItemId: r.bookingItemId,
      code: r.item.factoryItemCode ?? null,
      name: r.item.description ?? r.item.productName ?? null,
      variant: r.variant?.variation ?? null,
      photoId: r.variant?.artDocumentId ?? r.item.photoDocumentId ?? null,
      status: r.status,
      quantity: r.quantity,
      masterQty,
      rounds: items.length,
      firstDate: items.length
        ? r.schedule!.firstDate || items[0].expectedAt
        : null,
      lastDate: items.length ? items[items.length - 1].expectedAt : null,
      intervalDays: items.length > 1 ? inferInterval(r.schedule!) : null,
      cartons,
      cbm: cartons !== null && cbmPerCarton ? cartons * cbmPerCarton : null,
      cbmByDate,
      price: r.item.price ?? null,
      currency: r.item.currency ?? null,
      orderId: r.orderId ?? null,
      orderNumber: r.orderId ? (orderNumberOf.get(r.orderId) ?? null) : null,
      editable: requestTermsEditable(r),
      createdAt: r.createdAt,
    };
  });
  rows.sort(
    (a, b) =>
      b.consultaNumber - a.consultaNumber ||
      a.createdAt.localeCompare(b.createdAt),
  );
  return { rows, container };
}
