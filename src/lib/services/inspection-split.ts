import "server-only";

import {
  getStore,
  ORDER_EXTRA_DEFAULTS,
  REQUEST_EXTRA_DEFAULTS,
  type Order,
  type OrderItem,
  type User,
} from "@/lib/db";
import type { Translate } from "@/i18n";
import {
  exhausts,
  remainingOf,
  splitQuantities,
  type SplitLine,
} from "@/lib/inspection-split";
import { audit } from "./audit";
import { notify, notifyWellmix } from "./notifications";

/*
 * Inspeção parcial (dono, 21/12/2026; docs/FREIGHT_BOOKING.md, "Inspeção
 * parcial"). Aprovados os dados do pedido para o booking com a parcial
 * autorizada, a parte inspecionada vira um pedido só do portal (o Sankhya fica
 * com o original, que não muda), que segue para o Booking com tudo o que o
 * original já fez; o que falta fica no original, que volta para a Pré-produção
 * até o Supplier abrir a nova inspeção (dono, 23/12/2026). Quando a última parte é inspecionada, ela também vira
 * um pedido, e o original fica parado ("todo dividido em inspeções").
 */

/** Quem age quando a Inspeção conclui sem um login (passada do sistema). */
const SYSTEM_USER = {
  id: "system",
  role: "admin",
  partyId: null,
  functions: [],
  screens: null,
} as unknown as User;

/** Marcos que o original refaz para o que falta. */
const REOPEN_MILESTONES = new Set(["inspection", "production"]);

/** O que as inspeções anteriores já levaram de cada item do pedido. */
export async function takenBySplits(
  orderId: string,
): Promise<Map<string, number>> {
  return (await splitTakes(orderId)).pieces;
}

/**
 * O que as inspeções anteriores já levaram de cada item: as peças e, por cor,
 * as peças de cada cor (dono, 21/12/2026).
 */
export async function splitTakes(orderId: string): Promise<{
  pieces: Map<string, number>;
  colors: Map<string, Map<string, number>>;
}> {
  const store = getStore();
  const pieces = new Map<string, number>();
  const colors = new Map<string, Map<string, number>>();
  const splits = await store
    .list("orders", { filter: { splitOfOrderId: orderId } })
    .catch(() => [] as Order[]);
  const live = splits.filter((o) => o.status !== "CANCELLED");
  if (!live.length) return { pieces, colors };
  const items = await store.list("order_items", {
    filter: { orderId: live.map((o) => o.id) },
  });
  for (const i of items) {
    if (!i.sourceItemId) continue;
    pieces.set(i.sourceItemId, (pieces.get(i.sourceItemId) ?? 0) + i.quantity);
    const byColor = colors.get(i.sourceItemId) ?? new Map<string, number>();
    for (const c of i.colors ?? [])
      byColor.set(c.color, (byColor.get(c.color) ?? 0) + c.quantity);
    colors.set(i.sourceItemId, byColor);
  }
  return { pieces, colors };
}

/** Os pedidos que nasceram das inspeções do pedido, em ordem. */
export async function splitsOf(orderId: string): Promise<Order[]> {
  return (
    await getStore()
      .list("orders", { filter: { splitOfOrderId: orderId } })
      .catch(() => [] as Order[])
  ).sort((a, b) => (a.inspectionPart ?? 0) - (b.inspectionPart ?? 0));
}

/** Troca o item do original pelo da parte na chave da raia (`…__<item>`). */
function mapKey(key: string, itemMap: ReadonlyMap<string, string>) {
  const at = key.lastIndexOf("__");
  if (at < 0) return key;
  const mapped = itemMap.get(key.slice(at + 2));
  return mapped ? `${key.slice(0, at)}__${mapped}` : null;
}

/**
 * Divide o pedido depois da aprovação dos dados do pedido para o booking.
 * Nada a fazer na inspeção inteira de um pedido nunca dividido. Devolve o
 * pedido novo (a parte inspecionada), ou nulo.
 */
export async function applyInspectionSplit(
  actor: User | null,
  orderId: string,
): Promise<Order | null> {
  const store = getStore();
  // A conta é do sistema (o aviso e o registro levam quem agiu, se houver).
  const user = actor ?? SYSTEM_USER;
  const { orderShippingView } = await import("./order-shipping");
  const view = await orderShippingView(user, orderId);
  if (!view || view.kind !== "purchase" || !view.shipping) return null;
  if (view.shipping.status !== "approved") return null;
  // Só com todos os produtos da inspeção aprovados também.
  const { inspectionSheetProgress } = await import("./inspection-sheet");
  if (!(await inspectionSheetProgress(orderId)).approvedAll) return null;
  const original = view.order;
  const previous = await splitsOf(original.id);
  if (!view.partial && !previous.length) return null;
  const lines: SplitLine[] = view.cartonLines.map((l) => ({
    items: l.items,
    cartons: l.cartons,
    masterQty: l.masterQty,
  }));
  const inspected = splitQuantities(lines);
  if (!inspected.size) return null;
  const allItems = lines.flatMap((l) => l.items);
  const last = exhausts(allItems, inspected);
  const part = (previous.at(-1)?.inspectionPart ?? previous.length) + 1;

  const originalItems = await store.list("order_items", {
    filter: { orderId: original.id },
  });
  // As cores de cada item da parte (dono, 21/12/2026): as que o Supplier
  // informou na parcial; o item que vai com tudo o que falta leva o que
  // falta de cada cor.
  const colorsOf = new Map<
    string,
    Array<{ color: string; quantity: number }>
  >();
  for (const line of view.cartonLines)
    for (const item of line.items) {
      const pieces = inspected.get(item.id) ?? 0;
      if (!pieces || !item.colors.length) continue;
      const informed = view.shipping.colorPieces?.[item.id];
      if (item.needsColors && informed)
        colorsOf.set(
          item.id,
          item.colors
            .map((c) => ({ color: c.color, quantity: informed[c.color] ?? 0 }))
            .filter((c) => c.quantity > 0),
        );
      else if (pieces >= remainingOf(item)) colorsOf.set(item.id, item.colors);
      else if (item.colors.length === 1)
        colorsOf.set(item.id, [
          { color: item.colors[0].color, quantity: pieces },
        ]);
    }
  const split = await createSplitOrder(
    user,
    original,
    part,
    originalItems,
    inspected,
    colorsOf,
  );
  const splitItems = await store.list("order_items", {
    filter: { orderId: split.id },
  });
  const itemMap = new Map(
    splitItems
      .filter((i) => i.sourceItemId)
      .map((i) => [i.sourceItemId!, i.id]),
  );
  await copyState(original, split, itemMap, view);
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(split.id);

  if (last) await parkOriginal(actor, original, part);
  else
    await reopenOriginal(
      original,
      new Set(
        view.cartonLines
          .filter((l) => exhausts(l.items, inspected))
          .map((l) => l.key),
      ),
    );
  await syncMilestones(original.id);

  const pieces = [...inspected.values()].reduce((a, n) => a + n, 0);
  await audit(
    actor,
    "order.inspection_split",
    "order",
    original.id,
    `Inspeção ${part} do pedido #${original.number}: ${pieces} pcs inspecionadas viraram o pedido #${split.number} (só no portal), que segue para o Booking${last ? "; nada mais falta inspecionar" : "; o que falta fica no pedido até o Supplier abrir a nova inspeção"}`,
  );
  const link = `/app/orders/${split.id}`;
  const text = {
    kind: "info" as const,
    link,
    text: (t: Translate) => ({
      subject: t("inspectionSplit.notify.subject", {
        n: String(original.number),
        part: String(part),
      }),
      body: t(
        last
          ? "inspectionSplit.notify.bodyLast"
          : "inspectionSplit.notify.body",
        { split: String(split.number), pieces: String(pieces) },
      ),
    }),
  };
  await notify({ role: "supplier", partyId: original.supplierId }, text).catch(
    (error) => console.error("notify(inspection_split)", error),
  );
  await notifyWellmix(text).catch((error) =>
    console.error("notify(inspection_split)", error),
  );
  return split;
}

/** O pedido da parte inspecionada: o mesmo do original, só com o inspecionado. */
async function createSplitOrder(
  user: User,
  original: Order,
  part: number,
  originalItems: readonly OrderItem[],
  inspected: ReadonlyMap<string, number>,
  colorsOf: ReadonlyMap<string, Array<{ color: string; quantity: number }>>,
): Promise<Order> {
  const store = getStore();
  const lines = originalItems
    .filter((i) => (inspected.get(i.id) ?? 0) > 0)
    .map((i) => ({ item: i, quantity: inspected.get(i.id)! }));
  const pieces = lines.reduce((a, l) => a + l.quantity, 0);
  const fobTotal = lines.every((l) => l.item.unitPrice !== null)
    ? lines.reduce((a, l) => a + l.item.unitPrice! * l.quantity, 0)
    : null;
  const backing = await store.create("requests", {
    ...REQUEST_EXTRA_DEFAULTS,
    customerId: original.customerId,
    createdByUserId:
      user.id === "system" ? (original.ownerUserId ?? "system") : user.id,
    productId: lines[0]?.item.productId ?? null,
    productName: lines[0]?.item.name ?? "",
    description: `Inspeção ${part} do pedido #${original.number}`,
    specification: null,
    quantity: pieces,
    unit: "pcs",
    deadline: null,
    status: "ORDERED",
    orderId: null,
    sellPrice: null,
    sellCurrency: null,
    downPaymentAmount: null,
    notes: null,
    origin: "supplier_request",
    ownerUserId: original.ownerUserId ?? null,
  });
  // Tudo do original (parceiros, condições, entrega), sem o que é do
  // Sankhya: o pedido da parte nunca vai para lá (dono, 21/12/2026).
  const split = await store.create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    ...(original.portalOnly ? { portalOnly: true } : {}),
    number: await store.nextNumber("order_number"),
    requestId: backing.id,
    customerId: original.customerId,
    supplierId: original.supplierId,
    lineId: original.lineId,
    status: original.status,
    currentStageId: null,
    fobTotal,
    fobCurrency: original.fobCurrency,
    sellPrice: null,
    sellCurrency: null,
    erpSyncStatus: null,
    erpNumber: null,
    agencyId: original.agencyId,
    brokerId: original.brokerId,
    shippingLineId: original.shippingLineId,
    carrierId: original.carrierId,
    comexId: original.comexId ?? null,
    logisticsId: original.logisticsId ?? null,
    ocpId: original.ocpId ?? null,
    marketingAgencyId: original.marketingAgencyId ?? null,
    designerUserId: original.designerUserId ?? null,
    closedAt: null,
    notes: null,
    ownerUserId: original.ownerUserId ?? null,
    flow: "supplier_request",
    supplierPaymentTerms: original.supplierPaymentTerms ?? null,
    incoterm: original.incoterm ?? null,
    paymentConditionId: original.paymentConditionId ?? null,
    arrivalPort: original.arrivalPort ?? null,
    parentOrderId: original.parentOrderId ?? original.id,
    roundIndex: original.roundIndex ?? null,
    ...(original.sampleOrder
      ? { sampleOrder: true, sampleIndex: original.sampleIndex ?? null }
      : {}),
    ...(original.samplesApart ? { samplesApart: true } : {}),
    splitOfOrderId: original.id,
    inspectionPart: part,
  } as never);
  await store.update("requests", backing.id, { orderId: split.id });
  for (const l of lines) {
    const colors = colorsOf.get(l.item.id) ?? null;
    await store.create("order_items", {
      orderId: split.id,
      productId: l.item.productId,
      name: l.item.name,
      quantity: l.quantity,
      unit: l.item.unit,
      unitPrice: l.item.unitPrice,
      sourceItemId: l.item.id,
      ...(l.item.variantId
        ? { variantId: l.item.variantId, variant: l.item.variant ?? null }
        : {}),
      // As peças de cada cor desta inspeção (informadas na parcial).
      ...(colors?.length ? { colors } : {}),
    } as never);
  }
  const { createOrderRequirements } = await import("@/lib/workflow/engine");
  const fresh = (await store.get("orders", split.id)) ?? split;
  await createOrderRequirements(fresh, async () => {
    // Os itens que o original já concluiu valem para a parte (o contrato,
    // o sinal, a embalagem, a arte, a inspeção aprovada…).
    const [from, to] = await Promise.all([
      store.list("requirements", { filter: { orderId: original.id } }),
      store.list("requirements", { filter: { orderId: split.id } }),
    ]);
    const itemMap = new Map(
      (await store.list("order_items", { filter: { orderId: split.id } }))
        .filter((i) => i.sourceItemId)
        .map((i) => [i.sourceItemId!, i.id]),
    );
    for (const req of from) {
      if (req.status !== "done") continue;
      const key = mapKey(req.key, itemMap);
      if (!key) continue;
      const target = to.find(
        (r) =>
          r.key === key &&
          (r.milestoneKey ?? null) === (req.milestoneKey ?? null),
      );
      if (!target || target.status === "done") continue;
      await store.update("requirements", target.id, {
        status: "done",
        value: req.value,
        documentId: req.documentId,
        submittedByUserId: req.submittedByUserId,
        submittedAt: req.submittedAt,
        note: req.note,
      });
    }
  });
  return (await store.get("orders", split.id)) ?? split;
}

/** Passos, relatório, dados do booking e produção do original na parte. */
async function copyState(
  original: Order,
  split: Order,
  itemMap: ReadonlyMap<string, string>,
  view: {
    shipping: NonNullable<
      Awaited<ReturnType<typeof import("./order-shipping").orderShippingView>>
    >["shipping"];
    cartonLines: Array<{ key: string; items: Array<{ id: string }> }>;
    totals: unknown;
  },
) {
  const store = getStore();
  // Os passos do embarque e da certificação já feitos.
  const steps = await store
    .list("import_steps", { filter: { orderId: original.id } })
    .catch(() => []);
  for (const step of steps) {
    if (step.status !== "submitted" && step.status !== "validated") continue;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = step;
    void _id;
    void _c;
    void _u;
    await store.create("import_steps", { ...rest, orderId: split.id } as never);
  }
  // O relatório de inspeção aprovado de cada produto que foi na parte.
  const sheets = await store
    .list("inspection_sheets", { filter: { orderId: original.id } })
    .catch(() => []);
  for (const sheet of sheets) {
    const to = itemMap.get(sheet.orderItemId);
    if (!to) continue;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = sheet;
    void _id;
    void _c;
    void _u;
    await store.create("inspection_sheets", {
      ...rest,
      orderId: split.id,
      orderItemId: to,
    } as never);
  }
  // Os dados do pedido para o booking, aprovados, com as caixas de cada
  // produto na linha nova (a do 1º item do produto que foi na parte).
  const shipping = view.shipping!;
  const cartons: Record<string, number> = {};
  for (const line of view.cartonLines) {
    const n = shipping.cartons?.[line.key];
    if (!n) continue;
    const to =
      itemMap.get(line.key) ??
      line.items.map((i) => itemMap.get(i.id)).find((x) => !!x);
    if (to) cartons[to] = n;
  }
  const { id: _sid, createdAt: _sc, updatedAt: _su, ...ship } = shipping;
  void _sid;
  void _sc;
  void _su;
  await store.create("order_shipping", {
    ...ship,
    orderId: split.id,
    cartons,
    awaitingOpenAt: null,
  } as never);
  // A produção (fábrica, início, ETD).
  const [track] = await store
    .list("production_tracks", { filter: { orderId: original.id }, limit: 1 })
    .catch(() => []);
  if (track) {
    const { id: _tid, createdAt: _tc, updatedAt: _tu, ...rest } = track;
    void _tid;
    void _tc;
    void _tu;
    await store.create("production_tracks", {
      ...rest,
      orderId: split.id,
      restAwaitingAt: null,
    } as never);
  }
}

/**
 * O original volta para a Pré-produção com o que falta e espera o Supplier
 * abrir a nova inspeção.
 * O produto já todo inspecionado (`done`, a chave da linha) segue aprovado.
 */
async function reopenOriginal(original: Order, done: ReadonlySet<string>) {
  const store = getStore();
  const reqs = await store.list("requirements", {
    filter: { orderId: original.id },
  });
  for (const r of reqs)
    if (
      r.status === "done" &&
      REOPEN_MILESTONES.has(r.milestoneKey ?? "") &&
      !(r.key.startsWith("lead_time") || r.key.startsWith("moq"))
    )
      await store.update("requirements", r.id, {
        status: "pending",
        value: null,
        submittedByUserId: null,
        submittedAt: null,
        note: "Inspeção parcial: o que falta volta a ser inspecionado",
      });
  for (const sheet of await store
    .list("inspection_sheets", { filter: { orderId: original.id } })
    .catch(() => [])) {
    if (done.has(sheet.orderItemId)) continue;
    // O que a Wellmix aprovou fica aprovado (dono, 21/12/2026): o Supplier
    // muda só o que for novo, e só isso volta para a conferência.
    await store.update("inspection_sheets", sheet.id, {
      status: "draft",
      reviewNote: null,
      submittedAt: null,
      submittedByUserId: null,
    } as never);
  }
  const [shipping] = await store
    .list("order_shipping", { filter: { orderId: original.id }, limit: 1 })
    .catch(() => []);
  if (shipping)
    await store.update("order_shipping", shipping.id, {
      status: "draft",
      cartons: {},
      totals: null,
      // O local, os portos, o contato e a carga perigosa ficam; as caixas, a parcial e as
      // cores são desta inspeção.
      review: Object.fromEntries(
        Object.entries(shipping.review ?? {}).filter(
          ([k, r]) =>
            [
              "address",
              "originPort",
              "destinationPort",
              "contact",
              "dangerousGoods",
            ].includes(k) && r?.ok === true,
        ),
      ),
      colorPieces: null,
      awaitingOpenAt: new Date().toISOString(),
      submittedAt: null,
      submittedByUserId: null,
      reviewedAt: null,
      reviewedByUserId: null,
    });
  const [track] = await store
    .list("production_tracks", { filter: { orderId: original.id }, limit: 1 })
    .catch(() => []);
  // A Inspeção deixa de estar concluída: espera a Pré-produção e recomeça,
  // com prazo novo, quando o Supplier abrir a nova inspeção
  // (`planMilestoneRows` tira a linha que voltou a esperar).
  for (const row of await store.list("order_milestones", {
    filter: { orderId: original.id, key: "inspection" },
  }))
    if (row.status === "done")
      await store.update("order_milestones", row.id, {
        status: "active",
        completedAt: null,
      });
  // A data da inspeção que já passou não vale para o que falta, que volta
  // para a Pré-produção.
  if (track)
    await store.update("production_tracks", track.id, {
      inspectionScheduledAt: null,
      restAwaitingAt: new Date().toISOString(),
    });
}

/** Nada mais falta: o original fica parado, todo dividido em inspeções. */
async function parkOriginal(user: User | null, original: Order, part: number) {
  await getStore().update("orders", original.id, {
    held: true,
    splitDoneAt: new Date().toISOString(),
  });
  await audit(
    user,
    "order.inspection_split_done",
    "order",
    original.id,
    `Pedido #${original.number}: tudo inspecionado em ${part} parte(s); o pedido fica parado e as partes seguem`,
  );
}

/** Quanto do item ainda falta inspecionar (para a tela). */
export const remainingAfter = remainingOf;
