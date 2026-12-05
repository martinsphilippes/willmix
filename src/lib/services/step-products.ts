import "server-only";
import { getStore, type Order, type Requirement, type User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { productPhotoList } from "./product-list";
import { partyOfRole, type TurnParty } from "@/lib/turn";
import {
  laneRequirements,
  laneState,
  productNow,
  stepProductLanes,
  type ProductNow,
  type LaneState,
} from "@/lib/step-products";

/*
 * Linhas da tabela "Produtos do pedido neste passo" (dono, 05/12/2026;
 * docs/FLOW_MENU.md, "Pedido, depois produto"): cada produto do pedido com
 * os itens do passo, de quem é a vez, o prazo de quem vê e o atalho para o
 * produto. Quem chama diz o que é do login (`mine`), o que espera outro
 * item (`waiting`) e para onde o produto abre (`hrefOf`).
 */

export interface StepProductRow {
  itemId: string;
  /** Posição do produto no pedido (1, 2, ...). */
  seq: number;
  name: string;
  code: string | null;
  photoId: string | null;
  lanes: Record<string, LaneState>;
  done: number;
  total: number;
  /** De quem é a vez no próximo item aberto; nulo com tudo feito. */
  turn: TurnParty | null;
  /** O que o produto espera agora e de quem. */
  now: ProductNow;
  /** Há item a fazer por quem vê. */
  mine: boolean;
  dueAt: string | null;
  overdue: boolean;
  href: string;
}

export async function stepProductRows(input: {
  user: User;
  order: Order;
  stepId: string;
  /** Os itens do pedido que quem vê enxerga no passo. */
  requirements: readonly Requirement[];
  /** Todos os itens do pedido (o que o produto espera de outro passo). */
  all?: readonly Requirement[];
  mine: (r: Requirement) => boolean;
  waiting: (r: Requirement) => boolean;
  hrefOf: (itemId: string) => string;
  /** Prazo das pendências de quem vê, por produto. */
  dueOf?: Map<string, { dueAt: string | null; overdue: boolean }>;
}): Promise<StepProductRow[]> {
  const lanes = stepProductLanes(input.stepId);
  if (!lanes) return [];
  const byItem = laneRequirements(input.stepId, input.requirements);
  if (!byItem.size) return [];
  const store = getStore();
  const items = (
    await store.list("order_items", { filter: { orderId: input.order.id } })
  ).sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const [products, photos, supplier] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : Promise.resolve([]),
    productIds.length
      ? store
          .list("product_photos", { filter: { productId: productIds } })
          .catch(() => [])
      : Promise.resolve([]),
    input.order.supplierId
      ? store.get("parties", input.order.supplierId).catch(() => null)
      : Promise.resolve(null),
  ]);
  const wellmix = isWellmix(input.user);
  const trading = supplier?.type === "trading";
  const viewer: TurnParty | null = wellmix
    ? "wellmix"
    : partyOfRole(input.user.role, { trading });
  const all = input.all ?? input.requirements;
  const out: StepProductRow[] = [];
  items.forEach((item, index) => {
    const row = byItem.get(item.id);
    if (!row) return;
    const product = item.productId
      ? (products.find((p) => p.id === item.productId) ?? null)
      : null;
    // A principal do catálogo só para a Wellmix; quem é de fora, as fotos
    // ligadas ao produto (a regra da tabela de itens do pedido).
    const photo = product
      ? (productPhotoList(
          wellmix ? product : { ...product, primaryPhotoDocumentId: null },
          photos,
        )[0]?.documentId ?? null)
      : null;
    const states: Record<string, LaneState> = {};
    let done = 0;
    let total = 0;
    let turn: TurnParty | null = null;
    let mine = false;
    for (const lane of lanes) {
      const r = row.get(lane) ?? null;
      const isMine = !!r && input.mine(r);
      const isWaiting = !!r && input.waiting(r);
      states[lane] = laneState(r, { mine: isMine, waiting: isWaiting });
      if (!r) continue;
      total++;
      if (r.status === "done") done++;
      else if (!isWaiting) {
        mine ||= isMine;
        turn ??= partyOfRole(r.role, { trading });
      }
    }
    const due = input.dueOf?.get(item.id) ?? null;
    out.push({
      itemId: item.id,
      seq: index + 1,
      name: item.name,
      code: product?.sku ?? null,
      photoId: photo,
      lanes: states,
      done,
      total,
      turn: done === total ? null : turn,
      now: productNow(lanes, row, all, { viewer, trading }),
      mine,
      dueAt: due?.dueAt ?? null,
      overdue: !!due?.overdue,
      href: input.hrefOf(item.id),
    });
  });
  return out;
}
