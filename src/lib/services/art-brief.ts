import "server-only";
import { getStore, type Document, type Order, type User } from "@/lib/db";
import { LANE_KEYS, baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";
import { realName } from "@/lib/placeholder-name";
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
 * certificação e os prompts e as regras da família. Em cima, o briefing
 * escrito na Seleção (`selection_groups.artBrief`, dono, 17/12/2026). Abre
 * para quem faz a arte (a agência ou o designer do pedido) e para a Wellmix,
 * só para ler.
 *
 * O "Pedido à agência" do passo (texto livre em `orders.artBrief`) saiu em
 * 21/12/2026 (D6c de docs/LIMPEZA_GO_LIVE.md): o briefing fica só na
 * Seleção e o recado vai pela conversa. A coluna fica no banco, sem leitura.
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
  products: ArtBriefProduct[];
}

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
