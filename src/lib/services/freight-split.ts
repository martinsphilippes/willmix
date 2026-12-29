import "server-only";

import { assertCan, canSeePurchasePrice } from "@/lib/auth/function-access";
import type { FreightBooking, OrderItem, User } from "@/lib/db";
import {
  splitBooking,
  splitFromManual,
  splittableContainers,
  type LoadUnit,
  type ManualSplit,
  type SplittableCandidate,
} from "@/lib/freight-split";
import {
  FreightBookingError,
  buildPool,
  saveSeaBooking,
  usdOf,
  type PoolCandidate,
} from "./freight-booking";

/*
 * Dividir o plano em uma ou mais Solicitações de Container (dono, 23/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 8). A conta é de src/lib/freight-split.ts, a
 * mesma da tela; aqui, os produtos de cada inspeção e a gravação.
 */

type Splittable = PoolCandidate & SplittableCandidate;

/** Quanto vale em USD uma unidade da moeda de cada pedido. */
async function usdPerUnit(orderIds: readonly string[]) {
  const { getStore } = await import("@/lib/db");
  const orders = await getStore().list("orders", {
    filter: { id: [...orderIds] },
  });
  const { getFxRates } = await import("./fx");
  const rates = orders.some((o) => (o.fobCurrency ?? "USD") !== "USD")
    ? ((await getFxRates().catch(() => null))?.rates ?? {})
    : {};
  return new Map(
    orders.map((o) => [
      o.id,
      usdOf(1, o.fobCurrency ?? null, rates as Record<string, number>),
    ]),
  );
}

/** Os produtos de cada inspeção, com as caixas e a caixa master aprovadas. */
export async function withLoadUnits(
  user: User,
  candidates: readonly PoolCandidate[],
): Promise<Splittable[]> {
  const { orderShippingView } = await import("./order-shipping");
  const { getStore } = await import("@/lib/db");
  // O mesmo produto em inspeções diferentes: o item do pedido de onde ele
  // veio ou o produto do cadastro.
  const parent = new Map<string, string>();
  const root = (k: string): string => {
    const up = parent.get(k);
    return !up || up === k ? k : root(up);
  };
  // O preço de compra em USD, só para quem o vê (dono, 28/12/2026).
  const usd = canSeePurchasePrice(user)
    ? await usdPerUnit(candidates.map((c) => c.orderId))
    : null;
  const priced = new Map<string, OrderItem[]>();
  const valueOf = (orderId: string, ids: readonly string[] | null) => {
    const items = (priced.get(orderId) ?? []).filter(
      (i) => !ids || ids.includes(i.id),
    );
    const rate = usd?.get(orderId) ?? null;
    const pieces = items.reduce((a, i) => a + i.quantity, 0);
    return {
      pieces,
      valueUsd:
        rate !== null &&
        items.length &&
        items.every((i) => i.unitPrice !== null)
          ? items.reduce((a, i) => a + i.unitPrice! * i.quantity, 0) * rate
          : null,
    };
  };
  const views = await Promise.all(
    candidates.map(async (c) => {
      if (!c.complete || c.sampleOrder) return null;
      const [view, items] = await Promise.all([
        orderShippingView(user, c.orderId).catch(() => null),
        getStore().list("order_items", { filter: { orderId: c.orderId } }),
      ]);
      priced.set(c.orderId, items);
      if (view?.kind !== "purchase" || view.shipping?.status !== "approved")
        return null;
      const lines = view.cartonLines.filter((l) => l.cartons);
      const cbm = lines.reduce(
        (a, l) => a + l.cartons! * (l.cbmPerCarton ?? 0),
        0,
      );
      const cartons = lines.reduce((a, l) => a + l.cartons!, 0);
      // Só divide o que fecha com os totais aprovados na Inspeção.
      if (
        !lines.length ||
        lines.some((l) => !l.cbmPerCarton) ||
        cartons !== c.cartons ||
        Math.abs(cbm - c.cbm) > 0.01
      )
        return null;
      for (const l of lines)
        for (const i of l.items) {
          const item = items.find((x) => x.id === i.id);
          for (const token of [
            `i:${item?.sourceItemId ?? i.id}`,
            ...(item?.productId ? [`p:${item.productId}`] : []),
          ])
            if (parent.has(token)) parent.set(root(`l:${l.key}`), root(token));
            else parent.set(token, root(`l:${l.key}`));
        }
      return lines;
    }),
  );
  return candidates.map((c, i) => {
    const lines = views[i];
    const units: LoadUnit[] = lines
      ? lines.map((l) => ({
          lineKey: l.key,
          orderId: c.orderId,
          productKey: root(`l:${l.key}`),
          name: l.name,
          cartons: l.cartons!,
          cbmPerCarton: l.cbmPerCarton!,
          grossKgPerCarton:
            l.masterQty && l.grossUnitKg ? l.masterQty * l.grossUnitKg : null,
          masterQty: l.masterQty,
          ...valueOf(
            c.orderId,
            l.items.map((x) => x.id),
          ),
        }))
      : c.complete
        ? [
            {
              lineKey: null,
              orderId: c.orderId,
              productKey: `o:${c.orderId}`,
              name: c.lines.map((l) => l.name).join(", "),
              cartons: c.cartons,
              cbmPerCarton: c.cbm / c.cartons,
              grossKgPerCarton: null,
              masterQty: null,
              ...valueOf(c.orderId, null),
            },
          ]
        : [];
    // A soma dos produtos inspecionados do pedido (dono, 28/12/2026).
    const values = units.map((u) => u.valueUsd ?? null);
    return {
      ...c,
      units,
      valueUsd:
        values.length && values.every((v) => v !== null)
          ? values.reduce<number>((a, v) => a + v!, 0)
          : usd
            ? c.valueUsd
            : null,
    };
  });
}

/** Grava uma solicitação por divisão, cada uma com os containers pedidos. */
export async function saveSplitBookings(
  user: User,
  input: {
    orderIds: string[];
    sizes: number[];
    /** A divisão mudada à mão na tela (dono, 28/12/2026). */
    manual?: ManualSplit | null;
    logisticsId: string | null;
    notes: string | null;
  },
): Promise<FreightBooking[]> {
  assertCan(user, "freightBooking.manage");
  const { withClosingPaused } = await import("./freight-closing");
  return withClosingPaused(async () => {
    const pool = await buildPool(new Date());
    if (!pool.container)
      throw new FreightBookingError("freight_booking_no_container");
    const queue = new Map(
      pool.groups.flatMap((g) => g.candidates).map((c) => [c.orderId, c]),
    );
    const picked = await withLoadUnits(
      user,
      [...new Set(input.orderIds)].map((id) => {
        const c = queue.get(id);
        if (!c)
          throw new FreightBookingError("freight_booking_order_unavailable");
        return c;
      }),
    );
    if (input.logisticsId) {
      const { getStore } = await import("@/lib/db");
      const party = await getStore().get("parties", input.logisticsId);
      if (party?.type !== "logistics")
        throw new FreightBookingError("freight_booking_agent_invalid");
    }
    const { capacityCbm, maxWeightKg } = pool.container;
    const wanted = input.sizes.reduce((a, n) => a + n, 0);
    if (wanted > splittableContainers(picked, capacityCbm))
      throw new FreightBookingError("freight_booking_split_too_many");
    const result = input.manual
      ? splitFromManual(
          picked,
          input.sizes,
          input.manual,
          capacityCbm,
          maxWeightKg ?? null,
        )
      : splitBooking(picked, input.sizes, capacityCbm, maxWeightKg ?? null);
    if (!result?.ok)
      throw new FreightBookingError("freight_booking_split_impossible");
    // Cada inspeção com carga em mais de um lugar é dividida; o que não
    // enche container fica na fila, na parte dela.
    const places = [...result.loads.map((l) => l.takes), result.rest];
    const orderIds: string[][] = result.loads.map(() => []);
    const { divideInspection } = await import("./inspection-split");
    for (const c of picked) {
      const mine = places
        .map((takes, at) => ({
          at,
          takes: takes.filter((t) => t.unit.orderId === c.orderId),
        }))
        .filter((p) => p.takes.length);
      const ids =
        mine.length < 2
          ? [c.orderId]
          : await divideInspection(
              user,
              c.orderId,
              mine.map((p) =>
                Object.fromEntries(
                  p.takes.map((t) => [t.unit.lineKey!, t.cartons]),
                ),
              ),
            );
      mine.forEach((p, i) => orderIds[p.at]?.push(ids[i]));
    }
    const out: FreightBooking[] = [];
    for (const ids of orderIds)
      out.push(
        await saveSeaBooking(user, {
          orderIds: ids,
          logisticsId: input.logisticsId,
          notes: input.notes,
        }),
      );
    return out;
  });
}
