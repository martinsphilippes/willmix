import "server-only";
import { canSeeOrderPurchasePrice } from "@/lib/auth/function-access";
import { isWellmix } from "@/lib/auth/permissions";
import {
  getStore,
  type ImportStep,
  type ImportStepKey,
  type Order,
  type ShippingDoc,
  type ShippingDocKind,
  type User,
} from "@/lib/db";
import { expectedCartons } from "@/lib/shipping-docs";
import { dimsCbm } from "@/lib/supplier-sheet";
import { isPurchaseFlow } from "@/lib/workflow/templates";
import { canAccessDocument } from "./documents";
import { orderLinePhotos } from "./order-line-photos";
import { canView as canViewShippingDocs } from "./shipping-docs";

/*
 * Material do trabalho no pedido no passo (dono, 23/12/2026: "telas de
 * trabalho completas para realização"; docs/FLOW_MENU.md): nos passos do
 * pedido inteiro, quem trabalha vê os produtos, a carga (caixas, cubagem e
 * pesos) e os arquivos do embarque, sem procurar em outra tela. Nunca o
 * preço; a invoice, que traz o preço de compra, só para quem pode vê-lo.
 */

export interface StepMaterialLine {
  itemId: string;
  name: string;
  code: string | null;
  photoId: string | null;
  ncm: string | null;
  pieces: number;
  cartons: number | null;
  cbm: number | null;
  netKg: number | null;
  grossKg: number | null;
}

export type StepMaterialFile = {
  id: string;
  name: string;
  at: string | null;
} & (
  | { source: "shipping"; key: Exclude<ShippingDocKind, "load"> }
  | { source: "import"; key: ImportStepKey }
);

/** Um dado da viagem ou da entrega; a data vem em dia ISO. */
export interface StepMaterialFact {
  key:
    | "booking"
    | "vessel"
    | "container"
    | "bl"
    | "loadingAddress"
    | "originPort"
    | "destinationPort"
    | "shipDate"
    | "arrival"
    | "atPort"
    | "invoiceNumber"
    | "deliverTo"
    | "deliveryAddress";
  value: string | null;
  kind: "text" | "date" | "port";
}

export interface StepMaterial {
  /** Viagem e entrega: só o que já foi informado e o login pode ver. */
  facts: StepMaterialFact[];
  lines: StepMaterialLine[];
  /** A carga veio do packing list (senão, é a conta pelo cadastro). */
  fromPackingList: boolean;
  files: StepMaterialFile[];
  /** A tela dos documentos do embarque, para quem a abre. */
  shippingDocsHref: string | null;
}

/**
 * O que já se sabe da viagem e da entrega. O local de coleta identifica a
 * fábrica: só a Wellmix, o fornecedor e o agente de carga. O comprador e o
 * endereço dele: só a Wellmix e a transportadora, como na tela do pedido.
 */
async function tripFacts(
  user: User,
  order: Order,
  docs: ShippingDoc[],
  steps: ImportStep[],
): Promise<StepMaterialFact[]> {
  const store = getStore();
  const [requirements, shipping] = await Promise.all([
    store.list("requirements", {
      filter: { orderId: order.id, key: ["ship_date", "eta", "vessel"] },
    }),
    store.list("order_shipping", { filter: { orderId: order.id } }),
  ]);
  const place = shipping[0] ?? null;
  // "eta" existe na chegada do navio e na entrega: aqui, a do navio.
  const sea = (key: string) =>
    requirements.find((r) => r.key === key && r.role === "shipping_line")
      ?.value ?? null;
  const step = (key: ImportStepKey) =>
    steps.find(
      (s) =>
        s.key === key && (s.status === "submitted" || s.status === "validated"),
    )?.value ?? null;
  const bl = docs.find((d) => d.kind === "bl" && d.status === "accepted");
  const facts: StepMaterialFact[] = [];
  const add = (
    key: StepMaterialFact["key"],
    value: string | null | undefined,
    kind: StepMaterialFact["kind"] = "text",
  ) => {
    if (value) facts.push({ key, value, kind });
  };
  add("booking", step("booking"));
  add("vessel", sea("vessel"));
  add(
    "container",
    step("container_sealed") ??
      docs.find((d) => d.containerNumber)?.containerNumber,
  );
  add("bl", bl?.number ?? step("bl"));
  if (isWellmix(user) || user.role === "supplier" || user.role === "logistics")
    add("loadingAddress", place?.address);
  add("originPort", place?.originPort);
  if (order.arrivalPort) add("destinationPort", order.arrivalPort, "port");
  else add("destinationPort", place?.destinationPort);
  add("shipDate", sea("ship_date"), "date");
  add("arrival", sea("eta"), "date");
  add("atPort", step("container_at_port"), "date");
  if (isWellmix(user) || user.role === "carrier") {
    add("invoiceNumber", step("danfe"));
    const buyer = order.customerId
      ? await store.get("parties", order.customerId)
      : null;
    if (buyer) {
      add("deliverTo", buyer.name);
      // Sem endereço no cadastro, a tela diz que falta.
      facts.push({
        key: "deliveryAddress",
        value:
          [buyer.address, buyer.city].filter((x) => x?.trim()).join(", ") ||
          null,
        kind: "text",
      });
    }
  }
  return facts;
}

const kg = (perPiece: number | null | undefined, pieces: number) =>
  perPiece ? Math.round(perPiece * pieces * 100) / 100 : null;

export async function stepMaterial(
  user: User,
  order: Order,
  /** Os passos da carga em diante mostram a viagem e a entrega. */
  trip = false,
): Promise<StepMaterial> {
  const store = getStore();
  const [items, docs, steps] = await Promise.all([
    store.list("order_items", { filter: { orderId: order.id } }),
    store.list("shipping_docs", { filter: { orderId: order.id } }),
    store.list("import_steps", { filter: { orderId: order.id } }),
  ]);
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const [products, photos] = productIds.length
    ? await Promise.all([
        store.list("products", { filter: { id: productIds } }),
        store.list("product_photos", { filter: { productId: productIds } }),
      ])
    : [[], []];
  const photoOf = await orderLinePhotos({ user, order, products, photos });

  const sent = (kind: ShippingDocKind) =>
    docs.find((d) => d.kind === kind && d.status === "accepted") ?? null;
  const packing = sent("packing_list");

  const candidates: StepMaterialFile[] = [];
  for (const key of ["packing_list", "invoice", "bl"] as const) {
    const doc = sent(key);
    if (!doc?.documentId) continue;
    if (key === "invoice" && !canSeeOrderPurchasePrice(user, order)) continue;
    candidates.push({
      source: "shipping",
      key,
      id: doc.documentId,
      name: "",
      at: doc.submittedAt,
    });
  }
  for (const s of steps)
    if (
      s.documentId &&
      !/^(cert|samples|divergence)_/.test(s.key) &&
      (s.status === "submitted" || s.status === "validated") &&
      !candidates.some((c) => c.id === s.documentId)
    )
      candidates.push({
        source: "import",
        key: s.key,
        id: s.documentId,
        name: "",
        at: s.submittedAt,
      });
  const lines = await Promise.all(
    items.map(async (item): Promise<StepMaterialLine> => {
      const p = products.find((x) => x.id === item.productId) ?? null;
      const v = item.variant ?? null;
      const line = packing?.lines.find((l) => l.itemId === item.id) ?? null;
      const cartons =
        line?.cartons ??
        expectedCartons(item.quantity, v?.masterBoxQty ?? p?.masterBoxQty);
      const cbm =
        p?.cbm ||
        dimsCbm(
          p?.boxLengthCm ?? null,
          p?.boxWidthCm ?? null,
          p?.boxHeightCm ?? null,
        );
      return {
        itemId: item.id,
        name: item.name,
        code: p?.sku ?? null,
        photoId: p ? photoOf(p.id) : null,
        ncm: p?.ncm ?? null,
        pieces: line?.pieces ?? item.quantity,
        cartons,
        cbm:
          cartons && cbm ? Math.round(cartons * cbm * 10_000) / 10_000 : null,
        netKg:
          line?.netKg ?? kg(v?.netWeightKg ?? p?.netWeightKg, item.quantity),
        grossKg:
          line?.grossKg ??
          kg(v?.grossWeightKg ?? p?.grossWeightKg, item.quantity),
      };
    }),
  );

  // Só o que o login abre: nem foto quebrada, nem arquivo que recusa.
  const ids = [
    ...new Set([
      ...candidates.map((c) => c.id),
      ...lines.map((l) => l.photoId).filter((x): x is string => !!x),
    ]),
  ];
  const documents = ids.length
    ? await store.list("documents", { filter: { id: ids } })
    : [];
  const open = new Map(
    (
      await Promise.all(
        documents.map(async (d) =>
          (await canAccessDocument(user, d)) ? d : null,
        ),
      )
    )
      .filter((d) => d !== null)
      .map((d) => [d.id, d]),
  );
  return {
    facts: trip ? await tripFacts(user, order, docs, steps) : [],
    lines: lines.map((l) => ({
      ...l,
      photoId: l.photoId && open.has(l.photoId) ? l.photoId : null,
    })),
    fromPackingList: !!packing,
    files: candidates.flatMap((c) => {
      const d = open.get(c.id);
      return d ? [{ ...c, name: d.name }] : [];
    }),
    shippingDocsHref:
      isPurchaseFlow(order) && canViewShippingDocs(user, order)
        ? `/app/orders/${order.id}/shipping-docs`
        : null,
  };
}
