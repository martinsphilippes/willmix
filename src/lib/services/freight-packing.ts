import "server-only";

import {
  getStore,
  type FreightBooking,
  type FreightPackingRow,
  type Order,
  type OrderItem,
  type Product,
} from "@/lib/db";
import { packingShares, type PackingLoad } from "@/lib/freight-packing";
import { orderCode } from "@/lib/order-kind";

/*
 * O espelho do packing list de uma Solicitação de Container (dono,
 * 24/12/2026; docs/FREIGHT_BOOKING.md, seção 9): uma linha por produto e
 * variação, com as peças, as caixas, os pesos e o CBM que a Inspeção (ou a
 * Amostra) aprovou. Sem os dados do Supplier (pedido de antes), a conta sai
 * do cadastro do produto.
 */

/** As variações de um item com as peças de cada uma. */
type Part = { item: OrderItem; variation: string | null; pieces: number };

const positive = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** As cores do item, quando somam as peças dele; senão, uma linha só. */
function partsOf(
  item: OrderItem,
  pieces: number,
  colors: ReadonlyArray<{ color: string; quantity: number }>,
): Part[] {
  const mine = colors.filter((c) => c.quantity > 0);
  return mine.length && mine.reduce((a, c) => a + c.quantity, 0) === pieces
    ? mine.map((c) => ({ item, variation: c.color, pieces: c.quantity }))
    : [{ item, variation: null, pieces }];
}

/** A conta pelo cadastro do produto (ou da variação dele). */
function registeredLoad(
  item: OrderItem,
  product: Product | null,
  pieces: number,
): PackingLoad {
  const masterQty = positive(
    item.variant?.masterBoxQty ?? product?.masterBoxQty,
  );
  return {
    cartons: masterQty ? Math.ceil(pieces / masterQty - 1e-9) : null,
    masterQty,
    netUnitKg: positive(item.variant?.netWeightKg ?? product?.netWeightKg),
    grossUnitKg: positive(
      item.variant?.grossWeightKg ?? product?.grossWeightKg,
    ),
    cbmPerCarton: positive(item.variant?.cbm ?? product?.cbm),
  };
}

type Measured = ReturnType<typeof packingShares>[number];

async function orderRows(
  order: Order,
  items: OrderItem[],
  products: ReadonlyMap<string, Product>,
): Promise<Array<{ part: Part; load: Measured }>> {
  const [{ orderShippingView }, { SYSTEM_USER }] = await Promise.all([
    import("./order-shipping"),
    import("./inspection-split"),
  ]);
  const view = await orderShippingView(SYSTEM_USER, order.id);
  const itemOf = new Map(items.map((i) => [i.id, i]));
  const productOf = (i: OrderItem) =>
    (i.productId ? products.get(i.productId) : null) ?? null;
  if (view?.kind === "purchase" && view.cartonLines.some((l) => l.cartons))
    return view.cartonLines.flatMap((line) => {
      if (!line.cartons) return [];
      const parts = line.items.flatMap((i) => {
        const item = itemOf.get(i.id);
        const pieces = view.partial ? i.share : i.quantity - i.taken;
        if (!item || pieces <= 0) return [];
        const informed = view.shipping?.colorPieces?.[i.id];
        return partsOf(
          item,
          pieces,
          i.needsColors && informed
            ? Object.entries(informed).map(([color, quantity]) => ({
                color,
                quantity,
              }))
            : i.colors,
        );
      });
      const loads = packingShares(
        line,
        parts.map((p) => p.pieces),
      );
      return parts.map((part, n) => ({
        part,
        load: loads[n],
      }));
    });
  if (view?.kind === "sample" && view.boxes.length) {
    // A caixa com vários produtos conta uma vez, na linha com mais peças
    // dela; o CBM se reparte pelas peças.
    const rows = new Map<
      string,
      { part: Part; cartons: number; cbm: number | null }
    >();
    for (const box of view.boxes) {
      const inside = box.items.filter((i) => i.qty > 0);
      const all = inside.reduce((a, i) => a + i.qty, 0);
      const most = inside.toSorted((a, b) => b.qty - a.qty)[0];
      const volume =
        box.lengthCm && box.widthCm && box.heightCm
          ? (box.lengthCm * box.widthCm * box.heightCm) / 1_000_000
          : null;
      for (const i of inside) {
        const item = itemOf.get(i.orderItemId);
        if (!item) continue;
        const key = `${i.orderItemId}|${i.variation ?? ""}`;
        const row = rows.get(key) ?? {
          part: { item, variation: i.variation, pieces: 0 },
          cartons: 0,
          cbm: 0 as number | null,
        };
        row.part.pieces += i.qty;
        if (i === most) row.cartons++;
        row.cbm =
          row.cbm === null || volume === null
            ? null
            : row.cbm + (volume * i.qty) / all;
        rows.set(key, row);
      }
    }
    return [...rows.values()].map(({ part, cartons, cbm }) => {
      const p = productOf(part.item);
      const net = positive(part.item.variant?.netWeightKg ?? p?.netWeightKg);
      const gross = positive(
        part.item.variant?.grossWeightKg ?? p?.grossWeightKg,
      );
      const kg = (unit: number | null) =>
        unit === null ? null : Math.round(unit * part.pieces * 1000) / 1000;
      return {
        part,
        load: {
          pieces: part.pieces,
          cartons,
          netKg: kg(net),
          grossKg: kg(gross),
          cbm: cbm === null ? null : Math.round(cbm * 10_000) / 10_000,
        },
      };
    });
  }
  return items.flatMap((item) => {
    const parts = partsOf(item, item.quantity, item.colors ?? []);
    const loads = packingShares(
      registeredLoad(item, productOf(item), item.quantity),
      parts.map((p) => p.pieces),
    );
    return parts.map((part, n) => ({ part, load: loads[n] }));
  });
}

/** As linhas do packing list da solicitação, com os dados de agora. */
export async function packingOf(
  booking: Pick<FreightBooking, "orderIds">,
): Promise<FreightPackingRow[]> {
  const store = getStore();
  const ids = booking.orderIds ?? [];
  if (!ids.length) return [];
  const [orders, items] = await Promise.all([
    store.list("orders", { filter: { id: ids } }),
    store.list("order_items", { filter: { orderId: ids } }),
  ]);
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const { productsWithBattery } = await import("./inspection-sheet");
  const { orderLinePhotos } = await import("./order-line-photos");
  const { SYSTEM_USER } = await import("./inspection-split");
  const [products, photos, battery] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : [],
    productIds.length
      ? store
          .list("product_photos", { filter: { productId: productIds } })
          .catch(() => [])
      : [],
    productsWithBattery(productIds),
  ]);
  const productOf = new Map(products.map((p) => [p.id, p]));
  const { productPricesPerKg } = await import("./product-price-kg");
  const priceOf = await productPricesPerKg(products);
  const out: FreightPackingRow[] = [];
  for (const order of orders.toSorted(
    (a, b) =>
      a.number - b.number || (a.inspectionPart ?? 0) - (b.inspectionPart ?? 0),
  )) {
    const mine = items
      .filter((i) => i.orderId === order.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const photoOf = await orderLinePhotos({
      user: SYSTEM_USER,
      order,
      products,
      photos,
    });
    for (const { part, load } of await orderRows(order, mine, productOf)) {
      const { item, variation } = part;
      const product = item.productId ? productOf.get(item.productId) : null;
      out.push({
        orderId: order.id,
        orderCode: orderCode(order),
        itemId: item.id,
        productId: item.productId,
        code: product?.sku || product?.sankhyaCode || null,
        name: item.variant?.name ?? item.name,
        variation,
        // A foto comercial da agência; sem ela, a da linha do pedido.
        photoId: item.commercialPhotoIds?.at(-1) ?? photoOf(item.productId),
        ...load,
        battery: battery.has(item.productId),
        pricePerKg: (product && priceOf.get(product.id)) ?? null,
      });
    }
  }
  return out;
}

/** O Preço/kg que faltava no envio e já está no cadastro entra agora. */
export async function withCurrentPrices(
  rows: readonly FreightPackingRow[],
): Promise<FreightPackingRow[]> {
  const ids = [
    ...new Set(
      rows
        .filter((r) => r.pricePerKg === null && r.productId)
        .map((r) => r.productId!),
    ),
  ];
  if (!ids.length) return [...rows];
  const products = await getStore().list("products", { filter: { id: ids } });
  const { productPricesPerKg } = await import("./product-price-kg");
  const priceOf = await productPricesPerKg(products);
  return rows.map((r) =>
    r.pricePerKg === null && r.productId
      ? { ...r, pricePerKg: priceOf.get(r.productId) ?? null }
      : r,
  );
}
