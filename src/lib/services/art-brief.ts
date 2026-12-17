import "server-only";
import { isWellmix, ForbiddenError } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import {
  getStore,
  type Document,
  type Order,
  type OrderArtBrief,
  type User,
} from "@/lib/db";
import { LANE_KEYS, baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";
import { realName } from "@/lib/placeholder-name";
import { audit } from "./audit";
import { canFixArt } from "./artwork";
import { canAccessDocument } from "./documents";
import { linesWithRules } from "./family-rules";

/*
 * Briefing da arte (dono, 04/12/2026, card H05: "tudo que fizer sentido para
 * facilitar o trabalho do artista"; mapa P5: "a agência cria a arte a partir
 * do die cut e da foto em alta do fornecedor e do briefing do pedido, com
 * prompt pronto para IA"). Junta, por produto do pedido, o que o artista
 * precisa: a faca e a foto em alta que o fornecedor mandou, as medidas da
 * peça e das caixas, as cores e o Pantone, o EAN, se leva o selo de
 * certificação e os prompts e as regras da família. Em cima, o pedido da
 * Wellmix em texto livre (`orders.artBrief`). Abre para quem faz a arte (a
 * agência ou o designer do pedido) e para a Wellmix; só a Wellmix escreve.
 */

export interface ArtBriefFile {
  id: string;
  name: string;
  mime: string | null;
}

export interface ArtBriefProduct {
  itemId: string;
  name: string;
  code: string | null;
  ean: string | null;
  color: string | null;
  pantones: string[];
  material: string | null;
  pieceCm: [number | null, number | null, number | null];
  boxCm: [number | null, number | null, number | null];
  masterQty: number | null;
  innerQty: number | null;
  /** A arte deste produto leva o selo da certificação (há o certificado na raia). */
  seal: boolean;
  dieCut: ArtBriefFile[];
  hdPhotos: ArtBriefFile[];
  imagePrompt: string | null;
  marketingPrompt: string | null;
  rules: string[];
}

export interface ArtBriefView {
  /**
   * Briefings escritos na Seleção (dono, 17/12/2026), um por escolha do
   * pedido, com o produto quando se sabe qual é.
   */
  selection: Array<{ product: string | null; text: string }>;
  text: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  canEdit: boolean;
  products: ArtBriefProduct[];
}

export class ArtBriefError extends Error {}

/** Escreve o briefing: a Wellmix com a tela Pedidos. */
export const canEditArtBrief = (user: User) =>
  isWellmix(user) && canOpen(user, "orders");

export async function artBriefView(
  user: User,
  order: Order,
): Promise<ArtBriefView | null> {
  if (!canFixArt(user, order)) return null;
  const store = getStore();
  const [items, requirements] = await Promise.all([
    store.list("order_items", { filter: { orderId: order.id } }),
    store.list("requirements", { filter: { orderId: order.id } }),
  ]);
  const productIds = items
    .map((i) => i.productId)
    .filter((v): v is string => !!v);
  const products = productIds.length
    ? await store.list("products", { filter: { id: productIds } })
    : [];
  const productOf = new Map(products.map((p) => [p.id, p]));
  const lines = await linesWithRules(products.map((p) => p.lineId));
  const lineOf = new Map(lines.map((l) => [l.id, l]));

  // Faca e foto em alta de cada item (o arquivo principal e os do "+").
  const fileReqs = requirements.filter((r) => {
    const base = baseKeyOf(r.key);
    return (
      (base === LANE_KEYS.dieCut || base === LANE_KEYS.hdPhoto) &&
      !!itemIdOf(r.key)
    );
  });
  const attached = fileReqs.length
    ? await store.list("documents", {
        filter: { requirementId: fileReqs.map((r) => r.id) },
      })
    : [];
  const mainIds = fileReqs
    .map((r) => r.documentId)
    .filter((v): v is string => !!v && !attached.some((d) => d.id === v));
  const mains = mainIds.length
    ? await store.list("documents", { filter: { id: mainIds } })
    : [];
  const byId = new Map<string, Document>(
    [...attached, ...mains].map((d) => [d.id, d]),
  );
  const allowed = new Set<string>();
  for (const d of byId.values())
    if (await canAccessDocument(user, d).catch(() => false)) allowed.add(d.id);
  const filesOf = (itemId: string, base: string): ArtBriefFile[] => {
    const reqs = fileReqs.filter(
      (r) => itemIdOf(r.key) === itemId && baseKeyOf(r.key) === base,
    );
    const docs = [...byId.values()].filter(
      (d) =>
        allowed.has(d.id) &&
        reqs.some((r) => r.id === d.requirementId || r.documentId === d.id),
    );
    return docs
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((d) => ({ id: d.id, name: d.name, mime: d.mime ?? null }));
  };

  const updater = order.artBrief?.updatedByUserId
    ? await store.get("users", order.artBrief.updatedByUserId)
    : null;

  // Briefing da Seleção (dono, 17/12/2026): as escolhas das solicitações
  // deste pedido (o pai e as entregas são do mesmo pedido).
  const rootId = order.parentOrderId ?? order.id;
  const requests = await store
    .list("supplier_requests", { filter: { orderId: rootId } })
    .catch(() => []);
  const groupIds = [
    ...new Set(
      requests
        .map((r) => r.variant?.selectionGroupId)
        .filter((v): v is string => !!v),
    ),
  ];
  const groups = [
    ...(groupIds.length
      ? await store
          .list("selection_groups", { filter: { id: groupIds } })
          .catch(() => [])
      : []),
    ...(requests.length
      ? await store
          .list("selection_groups", {
            filter: { supplierRequestId: requests.map((r) => r.id) },
          })
          .catch(() => [])
      : []),
  ];
  const seen = new Set<string>();
  const selection: ArtBriefView["selection"] = [];
  for (const g of groups) {
    const text = g.artBrief?.trim();
    if (!text || seen.has(g.id)) continue;
    seen.add(g.id);
    const req = requests.find(
      (r) =>
        r.variant?.selectionGroupId === g.id || g.supplierRequestId === r.id,
    );
    const product = req?.productId ? productOf.get(req.productId) : undefined;
    selection.push({ product: realName(product?.name) ?? null, text });
  }

  return {
    selection,
    text: order.artBrief?.text ?? null,
    updatedAt: order.artBrief?.updatedAt ?? null,
    updatedBy: updater?.name ?? null,
    canEdit: canEditArtBrief(user),
    products: items.map((item) => {
      const p = item.productId ? productOf.get(item.productId) : undefined;
      const line = p?.lineId ? lineOf.get(p.lineId) : undefined;
      const pantones = [
        ...(p?.colorPantones ?? []).map((c) => c.code),
        ...(p?.pantone && !(p.colorPantones ?? []).length ? [p.pantone] : []),
      ];
      return {
        itemId: item.id,
        name: realName(p?.name) ?? item.name,
        code: p?.sku ?? p?.sankhyaCode ?? null,
        ean: p?.ean ?? null,
        color: p?.color ?? null,
        pantones,
        material: p?.material ?? null,
        pieceCm: [p?.lengthCm ?? null, p?.widthCm ?? null, p?.heightCm ?? null],
        boxCm: [
          p?.boxLengthCm ?? null,
          p?.boxWidthCm ?? null,
          p?.boxHeightCm ?? null,
        ],
        masterQty: p?.masterBoxQty ?? null,
        innerQty: p?.innerBoxQty ?? null,
        seal: requirements.some(
          (r) =>
            itemIdOf(r.key) === item.id &&
            baseKeyOf(r.key) === LANE_KEYS.certificate,
        ),
        dieCut: filesOf(item.id, LANE_KEYS.dieCut),
        hdPhotos: filesOf(item.id, LANE_KEYS.hdPhoto),
        imagePrompt: line?.prompts?.imagePrompt ?? null,
        marketingPrompt: line?.prompts?.marketingPrompt ?? null,
        rules: line?.prompts?.validationRules ?? [],
      };
    }),
  };
}

/** Grava o pedido da Wellmix à agência (texto livre; vazio apaga). */
export async function saveArtBrief(
  user: User,
  orderId: string,
  text: string,
): Promise<void> {
  if (!canEditArtBrief(user)) throw new ForbiddenError();
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order) throw new ArtBriefError("order_not_found");
  if (order.status === "CANCELLED") throw new ArtBriefError("order_cancelled");
  const clean = text.trim().slice(0, 8000);
  const artBrief: OrderArtBrief | null = clean
    ? {
        text: clean,
        updatedAt: new Date().toISOString(),
        updatedByUserId: user.id,
      }
    : null;
  await store.update("orders", order.id, { artBrief });
  await audit(
    user,
    "order.art_brief",
    "order",
    order.id,
    `Briefing da arte do pedido #${order.number} ${clean ? "gravado" : "apagado"}`,
    order.artBrief ?? null,
    artBrief,
  );
  if (clean) {
    // A agência (ou o designer) do pedido fica sabendo do briefing novo.
    const { notify } = await import("./notifications");
    const { artMakerRoute, loadRoutingContext, notifyTargetOf } =
      await import("./cert-art-routing");
    const route = artMakerRoute(order, await loadRoutingContext());
    await notify(notifyTargetOf(route), {
      link: `/app/flow/order/art/${order.id}#art-brief`,
      kind: "info",
      text: (t) => ({
        subject: t("artBrief.notify.subject", { n: String(order.number) }),
        body: t("artBrief.notify.body", { n: String(order.number) }),
      }),
    }).catch(() => undefined);
  }
}
