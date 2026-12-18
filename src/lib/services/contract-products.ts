import "server-only";
import { getStore, type Order, type User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { getSettings } from "@/lib/settings";
import { itemLogistics } from "./item-logistics";
import { orderLinePhotos } from "./order-line-photos";
import { referenceContainer } from "./request-occupancy";
import { containerComposition } from "@/lib/container-composition";
import type { OrderDocument } from "./order-signature";

/*
 * Tabela dos produtos do contrato (dono, 18/12/2026; docs/ORDER_SIGNATURE.md,
 * "Tela do contrato no padrão"): na tela do pedido filho, os produtos do
 * documento na tabela padrão das telas novas, com a foto, o código, as
 * caixas master, o M³ e o quanto cada produto ocupa do container de
 * referência (o das Configurações, 40HC), e no fim os containers do pedido
 * com a ocupação de cada um. Quantidade, preço e total são os do documento
 * que as partes assinam (a mesma ordem, os mesmos números).
 */

export interface ContractProductRow {
  seq: number;
  itemId: string;
  name: string;
  variant: string | null;
  colors: Array<{ color: string; quantity: number }>;
  code: string | null;
  photoId: string | null;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  total: number | null;
  perBox: number | null;
  boxes: number | null;
  cbm: number | null;
  /** Fração do container de referência que o produto ocupa (0 a 1+). */
  share: number | null;
}

export interface ContractProducts {
  rows: ContractProductRow[];
  container: { code: string; capacityCbm: number } | null;
  totals: { boxes: number | null; cbm: number | null; quantity: number };
  /** Containers do pedido, enchidos produto a produto (caixas inteiras). */
  containers: Array<{ n: number; share: number }>;
  /** Produtos sem caixa master ou CBM (fora da conta dos containers). */
  missing: string[];
}

export async function contractProducts(
  user: User,
  order: Order,
  doc: OrderDocument,
): Promise<ContractProducts> {
  const store = getStore();
  const items = (
    await store.list("order_items", { filter: { orderId: order.id } })
  ).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const [products, photos, settings] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : Promise.resolve([]),
    productIds.length
      ? store
          .list("product_photos", { filter: { productId: productIds } })
          .catch(() => [])
      : Promise.resolve([]),
    getSettings(),
  ]);
  const photoOf = await orderLinePhotos({ user, order, products, photos });
  const container = referenceContainer([], settings.containerTypes);
  // O código Wellmix (SKU) é interno do portal; o fornecedor vê o código da
  // fábrica dele, quando há.
  const wellmix = isWellmix(user);
  const rows: ContractProductRow[] = items.map((item, i) => {
    const product = item.productId
      ? (products.find((p) => p.id === item.productId) ?? null)
      : null;
    const logistics = itemLogistics({
      quantity: item.quantity,
      variant: item.variant,
      product,
    });
    const line = doc.items[i];
    return {
      seq: i + 1,
      itemId: item.id,
      name: line?.name ?? item.name,
      variant: line?.variant ?? item.variant?.name ?? null,
      colors: line?.colors ?? [],
      code: wellmix
        ? (logistics.sku ?? logistics.supplierSku)
        : logistics.supplierSku,
      photoId: photoOf(item.productId),
      quantity: line?.quantity ?? item.quantity,
      unit: line?.unit ?? item.unit,
      unitPrice: line?.unitPrice ?? null,
      total: line?.total ?? null,
      perBox: logistics.unitsPerBox,
      boxes: logistics.unitsPerBox ? logistics.boxes : null,
      cbm: logistics.cbm,
      share:
        logistics.cbm !== null && container
          ? logistics.cbm / container.capacityCbm
          : null,
    };
  });
  const sum = (values: Array<number | null>) =>
    values.some((v) => v !== null)
      ? values.reduce<number>((a, v) => a + (v ?? 0), 0)
      : null;
  const composition = container
    ? containerComposition(
        items.map((item) => {
          const product = item.productId
            ? (products.find((p) => p.id === item.productId) ?? null)
            : null;
          return {
            key: item.id,
            name: item.name,
            masterCartonQty:
              item.variant?.masterBoxQty ?? product?.masterBoxQty ?? null,
            cbmPerCarton: item.variant?.cbm ?? product?.cbm ?? null,
            pieces: [item.quantity],
          };
        }),
        1,
        container.capacityCbm,
      )
    : null;
  return {
    rows,
    container,
    totals: {
      boxes: sum(rows.map((r) => r.boxes)),
      cbm: sum(rows.map((r) => r.cbm)),
      quantity: rows.reduce((a, r) => a + r.quantity, 0),
    },
    containers: (composition?.rows ?? []).map((row) => ({
      n: row.n,
      share: row.cells[0]?.share ?? 0,
    })),
    missing: composition ? [...composition.missing, ...composition.tooBig] : [],
  };
}
