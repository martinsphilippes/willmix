import "server-only";
import { getStore, type Order, type Requirement, type User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { PARTNER_HIDDEN_PHOTO_KINDS, productPhotoList } from "./product-list";
import { partyOfRole, type TurnParty } from "@/lib/turn";
import { laneTurnRole } from "@/lib/purchase-lanes";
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

/**
 * O que foi preenchido numa célula concluída (dono, 17/12/2026): o texto (o
 * número do pedido mínimo, do prazo...), as fotos em miniatura (a principal
 * primeiro) ou o arquivo que não é foto (a faca em PDF).
 */
export interface LaneValue {
  text: string | null;
  images: string[];
  file: { id: string; name: string } | null;
}

export interface StepProductRow {
  itemId: string;
  /** Posição do produto no pedido (1, 2, ...). */
  seq: number;
  name: string;
  code: string | null;
  photoId: string | null;
  lanes: Record<string, LaneState>;
  /** O que foi preenchido em cada célula concluída. */
  values: Record<string, LaneValue | null>;
  /** Célula concluída que quem vê pode refazer (o preenchimento em massa). */
  redo: Record<string, boolean>;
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
  /** O que foi preenchido no item concluído (para mostrar na célula). */
  cellValueOf?: (r: Requirement) => LaneValue | null;
  /** O item concluído pode ser refeito por quem vê. */
  redo?: (r: Requirement) => boolean;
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
  // Foto da linha (dono, 17/12/2026): a "Foto Marketing", a arte de cada
  // variação que subiu na Seleção de itens (`variant.artDocumentId` da
  // solicitação), para a Wellmix e o fornecedor do pedido (os dois a abrem,
  // `canOpenRequestFile`). Sem ela, o fornecedor fica com a foto do item do
  // book da solicitação dele (a da Consulta; as fotos do cadastro do produto
  // do book são internas e ele não as abre). Rodada: as do pedido pai.
  const supplierViewer = input.user.role === "supplier";
  const marketingPhotos = new Map<string, string>();
  const requestPhotos = new Map<string, string>();
  if ((wellmix || supplierViewer) && productIds.length) {
    const requests = await store
      .list("supplier_requests", {
        filter: { orderId: input.order.parentOrderId ?? input.order.id },
      })
      .catch(() => []);
    for (const r of requests) {
      if (!r.productId) continue;
      if (supplierViewer && !ownsParty(input.user, r.supplierId)) continue;
      const art = r.variant?.artDocumentId;
      if (art && !marketingPhotos.has(r.productId))
        marketingPhotos.set(r.productId, art);
      const photoId = r.item?.photoDocumentId;
      if (supplierViewer && photoId && !requestPhotos.has(r.productId))
        requestPhotos.set(r.productId, photoId);
    }
  }
  // Sem a foto do book, só as fotos do cadastro marcadas como públicas (as
  // internas dariam a imagem quebrada); sem nenhuma, o espaço vazio.
  const publicPhotos =
    input.user.role === "supplier" && photos.length
      ? new Set(
          (
            await store
              .list("documents", {
                filter: { id: photos.map((ph) => ph.documentId) },
              })
              .catch(() => [])
          )
            .filter((d) => d.visibility === "all")
            .map((d) => d.id),
        )
      : null;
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
    // A Foto Marketing primeiro; depois, a principal do catálogo só para a
    // Wellmix; quem é de fora, as fotos ligadas ao produto (a regra da
    // tabela de itens do pedido), sem as que ele não abre; o fornecedor, a
    // do item do book antes delas.
    const photo = product
      ? (marketingPhotos.get(product.id) ??
        requestPhotos.get(product.id) ??
        productPhotoList(
          wellmix ? product : { ...product, primaryPhotoDocumentId: null },
          wellmix
            ? photos
            : photos.filter(
                (ph) =>
                  !PARTNER_HIDDEN_PHOTO_KINDS.includes(ph.kind) &&
                  (!publicPhotos || publicPhotos.has(ph.documentId)),
              ),
        )[0]?.documentId ??
        null)
      : null;
    const states: Record<string, LaneState> = {};
    const values: Record<string, LaneValue | null> = {};
    const redo: Record<string, boolean> = {};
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
      if (r.status === "done") {
        values[lane] = input.cellValueOf?.(r) ?? null;
        redo[lane] = !!input.redo?.(r);
      }
      if (r.status === "done") done++;
      else if (!isWaiting) {
        mine ||= isMine;
        turn ??= partyOfRole(laneTurnRole(r), { trading });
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
      values,
      redo,
      done,
      total,
      turn: done === total ? null : turn,
      now: productNow(lanes, row, all, {
        viewer,
        trading,
        // O briefing saiu do passo Embalagem e foi para a Seleção (dono,
        // 17/12/2026): a arte não espera mais o briefing aqui.
        briefWritten: null,
      }),
      mine,
      dueAt: due?.dueAt ?? null,
      overdue: !!due?.overdue,
      href: input.hrefOf(item.id),
    });
  });
  return out;
}

/**
 * 1º envio ou preenchimento do fornecedor em cada linha do passo (dono,
 * 17/12/2026, passo Embalagem): por item do pedido, a data mais antiga em
 * que um login do fornecedor do pedido enviou um item do produto no passo,
 * pela auditoria (o envio refeito depois não muda a data); sem registro, a
 * data gravada no item enviado por ele.
 */
export async function firstSupplierFills(
  order: Order,
  stepId: string,
  requirements: readonly Requirement[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!order.supplierId) return out;
  const byItem = laneRequirements(stepId, requirements);
  const itemOf = new Map<string, string>();
  const reqs: Requirement[] = [];
  for (const [item, row] of byItem)
    for (const r of row.values()) {
      itemOf.set(r.id, item);
      reqs.push(r as Requirement);
    }
  if (!reqs.length) return out;
  const store = getStore();
  const ids = [...itemOf.keys()];
  const CHUNK = 100;
  const rows = (
    await Promise.all(
      Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) =>
        store
          .list("audit_log", {
            filter: {
              entity: "requirement",
              entityId: ids.slice(i * CHUNK, (i + 1) * CHUNK),
              action: "requirement.submit",
            },
            orderBy: "createdAt",
            limit: 1000,
          })
          .catch(() => []),
      ),
    )
  ).flat();
  const userIds = [
    ...new Set([
      ...rows.map((r) => r.userId).filter((x): x is string => !!x),
      ...reqs.map((r) => r.submittedByUserId).filter((x): x is string => !!x),
    ]),
  ];
  const users = userIds.length
    ? await store.list("users", { filter: { id: userIds } }).catch(() => [])
    : [];
  const supplierUsers = new Set(
    users
      .filter((u) => !isWellmix(u) && u.partyId === order.supplierId)
      .map((u) => u.id),
  );
  const keep = (item: string, at: string | null | undefined) => {
    if (!at) return;
    const prev = out.get(item);
    if (!prev || at < prev) out.set(item, at);
  };
  for (const row of rows) {
    if (!row.userId || !supplierUsers.has(row.userId)) continue;
    const item = itemOf.get(row.entityId);
    if (item) keep(item, row.createdAt);
  }
  for (const r of reqs) {
    const item = itemOf.get(r.id)!;
    if (out.has(item)) continue;
    if (r.submittedByUserId && supplierUsers.has(r.submittedByUserId))
      keep(item, r.submittedAt);
  }
  return out;
}
