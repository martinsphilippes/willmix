import "server-only";

import {
  getStore,
  ORDER_EXTRA_DEFAULTS,
  REQUEST_EXTRA_DEFAULTS,
  type Order,
  type OrderItem,
  type OrderShipping,
  type User,
} from "@/lib/db";
import type { Translate } from "@/i18n";
import {
  exhausts,
  remainingOf,
  splitQuantities,
  type SplitLine,
} from "@/lib/inspection-split";
import { sharePieces } from "@/lib/freight-split";
import { sheetStatusOf } from "@/lib/inspection-sheet";
import { inspectionNumber, inspectionTag } from "@/lib/order-kind";
import { cartonTotals } from "@/lib/order-shipping";
import { audit } from "./audit";
import { notify, notifyWellmix } from "./notifications";

/*
 * As inspeções do pedido, N×1 (dono, 23/12/2026; docs/FREIGHT_BOOKING.md,
 * seção 7). Aprovada a parcial, a parte inspecionada vira uma inspeção do
 * pedido, com o número dele e as quantidades dela, e segue sozinha da Produção
 * e do Booking (ao mesmo tempo) ao recebimento. O que falta fica no pedido, que volta para a Pré-produção
 * até o Supplier abrir a próxima. Inspecionado tudo, da Produção em diante só
 * andam as inspeções, e o pedido encerra com todas recebidas.
 *
 * A inspeção é gravada em `orders` com `splitOfOrderId` (os passos, documentos
 * e recebimento a acham como acham um pedido), mas não é um pedido: não tem
 * número, valor nem envio ao Sankhya (`isInspection`, milestone-release.ts).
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

/** O que uma inspeção levou de cada item do pedido. */
export interface PartTake {
  orderId: string;
  part: number;
  /** O nome dela na tela: "1", "2" ou, dividida, "1A" (`inspectionTag`). */
  label: string;
  pieces: Map<string, number>;
  /** Caixas, na chave do item do pedido em que a linha dela ficou. */
  cartons: Map<string, number>;
}

/**
 * O que as inspeções anteriores já levaram de cada item: as peças e, por cor,
 * as peças de cada cor (dono, 21/12/2026).
 */
export async function splitTakes(orderId: string): Promise<{
  pieces: Map<string, number>;
  colors: Map<string, Map<string, number>>;
  /** O que cada inspeção já feita levou de cada item, em ordem. */
  parts: PartTake[];
}> {
  const store = getStore();
  const pieces = new Map<string, number>();
  const colors = new Map<string, Map<string, number>>();
  const live = (await splitsOf(orderId)).filter(
    (o) => o.status !== "CANCELLED",
  );
  if (!live.length) return { pieces, colors, parts: [] };
  const ids = live.map((o) => o.id);
  const [items, shippings] = await Promise.all([
    store.list("order_items", { filter: { orderId: ids } }),
    store
      .list("order_shipping", { filter: { orderId: ids } })
      .catch(() => [] as OrderShipping[]),
  ]);
  const parts = live.map((o, index): PartTake => {
    const own = items.filter((i) => i.orderId === o.id && i.sourceItemId);
    const cartons = shippings.find((s) => s.orderId === o.id)?.cartons ?? null;
    return {
      orderId: o.id,
      part: o.inspectionPart ?? index + 1,
      label: inspectionTag(o) || String(index + 1),
      pieces: new Map(own.map((i) => [i.sourceItemId!, i.quantity])),
      cartons: new Map(
        own
          .filter((i) => cartons?.[i.id])
          .map((i) => [i.sourceItemId!, cartons![i.id]]),
      ),
    };
  });
  for (const i of items) {
    if (!i.sourceItemId) continue;
    pieces.set(i.sourceItemId, (pieces.get(i.sourceItemId) ?? 0) + i.quantity);
    const byColor = colors.get(i.sourceItemId) ?? new Map<string, number>();
    for (const c of i.colors ?? [])
      byColor.set(c.color, (byColor.get(c.color) ?? 0) + c.quantity);
    colors.set(i.sourceItemId, byColor);
  }
  return { pieces, colors, parts };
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
  // Com uma inspeção já dividida (1A e 1B), a seguinte é a 2, e não a 3.
  const nth = Math.max(0, ...previous.map(inspectionNumber)) + 1;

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
  const { split, itemMap } = await createSplitOrder(
    user,
    original,
    { root: original, part, label: nth === part ? null : String(nth) },
    originalItems,
    inspected,
    colorsOf,
  );
  await copyState(original, split, itemMap, view);
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(split.id);

  if (last) await finishOriginal(actor, original, nth);
  else await reopenOriginal(original);
  await syncMilestones(original.id);

  const pieces = [...inspected.values()].reduce((a, n) => a + n, 0);
  await audit(
    actor,
    "order.inspection_split",
    "order",
    original.id,
    `Pedido #${original.number}: ${pieces} pcs inspecionadas são a Inspeção ${nth} dele, que segue para a Produção e o Booking${last ? "; nada mais falta inspecionar" : "; o que falta fica no pedido até o Supplier abrir a nova inspeção"}`,
  );
  const link = `/app/orders/${split.id}`;
  const text = {
    kind: "info" as const,
    link,
    text: (t: Translate) => ({
      subject: t("inspectionSplit.notify.subject", {
        n: String(original.number),
        part: String(nth),
      }),
      body: t(
        last
          ? "inspectionSplit.notify.bodyLast"
          : "inspectionSplit.notify.body",
        { part: String(nth), pieces: String(pieces) },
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

/** De que pedido a inspeção é, a vez dela e, dividida, o nome ("1B"). */
interface PartOf {
  root: Order;
  part: number;
  label: string | null;
}

/**
 * O pedido da parte inspecionada: o mesmo do original, só com o inspecionado.
 * `original` é de onde o estado se copia: o pedido ou, na divisão entre
 * solicitações de booking, a inspeção dividida. Volta também o item novo de
 * cada item dele.
 */
async function createSplitOrder(
  user: User,
  original: Order,
  { root, part, label }: PartOf,
  originalItems: readonly OrderItem[],
  inspected: ReadonlyMap<string, number>,
  colorsOf: ReadonlyMap<string, Array<{ color: string; quantity: number }>>,
): Promise<{ split: Order; itemMap: Map<string, string> }> {
  const store = getStore();
  const itemMap = new Map<string, string>();
  const lines = originalItems
    .filter((i) => (inspected.get(i.id) ?? 0) > 0)
    .map((i) => ({ item: i, quantity: inspected.get(i.id)! }));
  const pieces = lines.reduce((a, l) => a + l.quantity, 0);
  const backing = await store.create("requests", {
    ...REQUEST_EXTRA_DEFAULTS,
    customerId: original.customerId,
    createdByUserId:
      user.id === "system" ? (original.ownerUserId ?? "system") : user.id,
    productId: lines[0]?.item.productId ?? null,
    productName: lines[0]?.item.name ?? "",
    description: `Inspeção ${label ?? part} do pedido #${original.number}`,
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
    // O número é o do pedido: a inspeção não é outro pedido (dono, 23/12/2026).
    number: original.number,
    requestId: backing.id,
    customerId: original.customerId,
    supplierId: original.supplierId,
    lineId: original.lineId,
    status: original.status,
    currentStageId: null,
    // O valor é do pedido (os itens guardam o preço): não soma em dobro.
    fobTotal: null,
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
    parentOrderId: root.parentOrderId ?? root.id,
    roundIndex: original.roundIndex ?? null,
    ...(original.sampleOrder
      ? { sampleOrder: true, sampleIndex: original.sampleIndex ?? null }
      : {}),
    ...(original.samplesApart ? { samplesApart: true } : {}),
    splitOfOrderId: root.id,
    inspectionPart: part,
    ...(label ? { inspectionLabel: label } : {}),
  } as never);
  await store.update("requests", backing.id, { orderId: split.id });
  for (const l of lines) {
    const colors = colorsOf.get(l.item.id) ?? null;
    const created = await store.create("order_items", {
      orderId: split.id,
      productId: l.item.productId,
      name: l.item.name,
      quantity: l.quantity,
      unit: l.item.unit,
      unitPrice: l.item.unitPrice,
      sourceItemId: l.item.sourceItemId ?? l.item.id,
      ...(l.item.variantId
        ? { variantId: l.item.variantId, variant: l.item.variant ?? null }
        : {}),
      // As peças de cada cor desta inspeção (informadas na parcial).
      ...(colors?.length ? { colors } : {}),
    } as never);
    itemMap.set(l.item.id, created.id);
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
    // O que vem antes da Produção é do pedido: o item ainda aberto (o modelo
    // de hoje pode ter um que o pedido não tinha) não nasce na inspeção.
    const { milestoneOfItem, orderHasMilestone } =
      await import("@/lib/milestone-release");
    for (const req of await store.list("requirements", {
      filter: { orderId: split.id },
    })) {
      const key = milestoneOfItem(req);
      if (key && req.status !== "done" && !orderHasMilestone(fresh, key))
        await store.remove("requirements", req.id);
    }
  });
  return { split: (await store.get("orders", split.id)) ?? split, itemMap };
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
  /** Na divisão: as caixas (pela linha do original) e os totais da parte. */
  load?: {
    cartons: Record<string, number>;
    totals: OrderShipping["totals"];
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
    // O relatório é do produto: sem a variação em que ele estava, fica na
    // primeira das que foram.
    const to =
      itemMap.get(sheet.orderItemId) ??
      view.cartonLines
        .find((l) => l.items.some((i) => i.id === sheet.orderItemId))
        ?.items.map((i) => itemMap.get(i.id))
        .find((x) => !!x);
    if (!to) continue;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = sheet;
    void _id;
    void _c;
    void _u;
    await store.create("inspection_sheets", {
      ...rest,
      status: sheetStatusOf(sheet),
      orderId: split.id,
      orderItemId: to,
    } as never);
  }
  // Os dados do pedido para o booking, aprovados, com as caixas de cada
  // produto na linha nova (a do 1º item do produto que foi na parte).
  const shipping = view.shipping!;
  const cartons: Record<string, number> = {};
  for (const line of view.cartonLines) {
    const n = (load?.cartons ?? shipping.cartons)?.[line.key];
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
    ...(load ? { totals: load.totals } : {}),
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
      // A mudança do ETD é do pedido, nunca da inspeção.
      etdRequest: null,
      etdRequestStatus: null,
    } as never);
  }
}

/** As caixas de cada produto (chave da linha) que vão em cada parte. */
export type DivisionLoad = Readonly<Record<string, number>>;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Divide uma inspeção já aprovada entre solicitações de booking (dono,
 * 23/12/2026; docs/FREIGHT_BOOKING.md, seção 8): cada carga vira uma parte
 * dela, com as caixas, as peças, as cores e os totais da carga. A Inspeção 1
 * fica 1A e 1B. Não cria pedido, não muda o pedido nem vai ao Sankhya.
 *
 * O pedido inspecionado inteiro, sem inspeção à parte, ganha as dele aqui. Na
 * inspeção que já existe, a maior carga fica nela mesma e as outras nascem
 * ao lado. Volta o id de cada carga, na ordem recebida.
 */
export async function divideInspection(
  user: User,
  orderId: string,
  loads: readonly DivisionLoad[],
): Promise<string[]> {
  const store = getStore();
  const { orderShippingView } = await import("./order-shipping");
  const view = await orderShippingView(user, orderId);
  const count = (l: DivisionLoad) =>
    Object.values(l).reduce((a, n) => a + n, 0);
  const lines = view?.cartonLines ?? [];
  if (
    !view?.shipping ||
    view.shipping.status !== "approved" ||
    loads.length < 2 ||
    loads.some((l) => count(l) <= 0) ||
    // Todas as caixas de cada produto, nem uma a mais nem a menos.
    lines.some(
      (line) =>
        loads.reduce((a, l) => a + (l[line.key] ?? 0), 0) !==
        (line.cartons ?? 0),
    )
  )
    throw new Error("inspection_division_invalid");
  const source = view.order;
  const own = !!source.splitOfOrderId;
  const root = own ? await store.get("orders", source.splitOfOrderId!) : source;
  if (!root) throw new Error("not_found");
  const siblings = await splitsOf(root.id);

  // As peças e as cores de cada item em cada carga.
  const shares = loads.map(() => ({
    pieces: new Map<string, number>(),
    colors: new Map<string, Array<{ color: string; quantity: number }>>(),
  }));
  for (const line of lines)
    sharePieces(
      line.items,
      loads.map((l) => l[line.key] ?? 0),
      line.masterQty,
    ).forEach((part, i) => {
      for (const p of part) {
        shares[i].pieces.set(p.id, p.quantity);
        if (p.colors.length) shares[i].colors.set(p.id, p.colors);
      }
    });
  const totalsOf = (l: DivisionLoad) =>
    cartonTotals(lines.map((x) => ({ ...x, cartons: l[x.key] ?? 0 })));

  // Os nomes: o número da inspeção e a primeira letra livre.
  const nth = own ? inspectionNumber(source) : 1;
  const used = new Set(
    siblings
      .filter((o) => o.id !== source.id || o.inspectionLabel)
      .map(inspectionTag),
  );
  const nextLabel = () => {
    const letter =
      [...LETTERS].find((c) => !used.has(`${nth}${c}`)) ??
      String(used.size + 1);
    used.add(`${nth}${letter}`);
    return `${nth}${letter}`;
  };
  const items = (
    await store.list("order_items", { filter: { orderId: source.id } })
  ).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const keep = own
    ? loads.reduce(
        (best, l, i) => (count(l) > count(loads[best]) ? i : best),
        0,
      )
    : -1;
  const keepLabel = own
    ? source.inspectionLabel?.match(/[A-Z]$/)
      ? source.inspectionLabel
      : nextLabel()
    : null;
  let part = Math.max(0, ...siblings.map((o) => o.inspectionPart ?? 0));
  const { syncMilestones } = await import("./order-milestones");
  const out: string[] = [];
  const created: string[] = [];
  try {
    for (const [i, load] of loads.entries()) {
      if (i === keep) {
        out.push(source.id);
        continue;
      }
      const { split, itemMap } = await createSplitOrder(
        user,
        source,
        { root, part: ++part, label: nextLabel() },
        items,
        shares[i].pieces,
        shares[i].colors,
      );
      created.push(split.id);
      out.push(split.id);
      await copyState(source, split, itemMap, view, {
        cartons: { ...load },
        totals: totalsOf(load),
      });
    }
  } catch (error) {
    // Pela metade não vale: a inspeção segue inteira, como estava.
    for (const id of created)
      await store.update("orders", id, { status: "CANCELLED" });
    throw error;
  }
  if (own) {
    await reduceInspection(view, items, shares[keep], {
      cartons: loads[keep],
      totals: totalsOf(loads[keep]),
    });
    await store.update("orders", source.id, { inspectionLabel: keepLabel });
  } else await finishOriginal(user, root, 1);
  for (const id of created) await syncMilestones(id);
  await syncMilestones(source.id);
  await audit(
    user,
    "order.inspection_divided",
    "order",
    root.id,
    `Pedido #${root.number}: a Inspeção ${own ? inspectionTag(source) : nth} foi dividida entre solicitações de booking em ${loads.length} partes (${loads.map((l) => `${count(l)} caixas`).join(", ")})`,
  );
  return out;
}

/** A inspeção dividida fica só com a carga dela. */
async function reduceInspection(
  view: NonNullable<
    Awaited<ReturnType<typeof import("./order-shipping").orderShippingView>>
  >,
  items: readonly OrderItem[],
  share: {
    pieces: ReadonlyMap<string, number>;
    colors: ReadonlyMap<string, Array<{ color: string; quantity: number }>>;
  },
  load: { cartons: DivisionLoad; totals: OrderShipping["totals"] },
) {
  const store = getStore();
  const id = view.order.id;
  // O relatório e as caixas ficam na primeira variação que continua aqui.
  const cartons: Record<string, number> = {};
  const sheets = await store
    .list("inspection_sheets", { filter: { orderId: id } })
    .catch(() => []);
  for (const line of view.cartonLines) {
    const first = line.items.find((i) => share.pieces.has(i.id));
    if (!first) continue;
    if (load.cartons[line.key]) cartons[first.id] = load.cartons[line.key];
    const sheet = sheets.find((s) => s.orderItemId === line.key);
    if (sheet && first.id !== line.key)
      await store.update("inspection_sheets", sheet.id, {
        orderItemId: first.id,
      });
  }
  await store.update("order_shipping", view.shipping!.id, {
    cartons,
    totals: load.totals,
  });
  const gone = new Set<string>();
  for (const item of items) {
    const quantity = share.pieces.get(item.id) ?? 0;
    if (!quantity) {
      gone.add(item.id);
      continue;
    }
    if (quantity !== item.quantity)
      await store.update("order_items", item.id, {
        quantity,
        ...(item.colors?.length
          ? { colors: share.colors.get(item.id) ?? [] }
          : {}),
      });
  }
  // O item que foi inteiro para outra parte já está nela, com o relatório e
  // o que estava feito.
  if (gone.size) {
    for (const r of await store.list("requirements", {
      filter: { orderId: id },
    })) {
      const at = r.key.lastIndexOf("__");
      if (at >= 0 && gone.has(r.key.slice(at + 2)))
        await store.remove("requirements", r.id);
    }
    for (const s of await store.list("inspection_sheets", {
      filter: { orderId: id },
    }))
      if (gone.has(s.orderItemId))
        await store.remove("inspection_sheets", s.id);
    for (const item of gone) await store.remove("order_items", item);
  }
}

/**
 * O original volta para a Pré-produção com o que falta e espera o Supplier
 * abrir a nova inspeção. O relatório de cada produto segue aprovado (dono,
 * 23/12/2026): na nova inspeção o Supplier só informa as caixas que vão sair.
 */
async function reopenOriginal(original: Order) {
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
  const [shipping] = await store
    .list("order_shipping", { filter: { orderId: original.id }, limit: 1 })
    .catch(() => []);
  if (shipping)
    await store.update("order_shipping", shipping.id, {
      status: "draft",
      cartons: {},
      totals: null,
      // O local, os portos, o contato e a carga perigosa ficam como estão; a
      // validação é das caixas desta inspeção.
      review: {},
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

/** Nada mais falta inspecionar: da Produção em diante, quem anda são as inspeções. */
async function finishOriginal(
  user: User | null,
  original: Order,
  part: number,
) {
  await getStore().update("orders", original.id, {
    splitDoneAt: new Date().toISOString(),
  });
  await audit(
    user,
    "order.inspection_split_done",
    "order",
    original.id,
    `Pedido #${original.number}: tudo inspecionado em ${part} inspeção(ões); cada uma segue da Produção e do Booking ao recebimento`,
  );
}

/**
 * As datas do embarque e da entrega acontecem nas inspeções, mas as parcelas
 * do Supplier são do pedido: quando todas as inspeções passam pelo item, ele
 * fica feito no pedido também, com a data da última.
 */
export async function mirrorInspectionDates(orderId: string): Promise<void> {
  const store = getStore();
  const original = await store.get("orders", orderId);
  if (!original?.splitDoneAt || original.status === "CANCELLED") return;
  const live = (await splitsOf(orderId)).filter(
    (o) => o.status !== "CANCELLED",
  );
  if (!live.length) return;
  const { SCHEDULE_REQUIREMENT_KEYS, LEGACY_PAYMENT_KEYS } =
    await import("./supplier-terms");
  const keys = SCHEDULE_REQUIREMENT_KEYS.filter(
    (k) => !LEGACY_PAYMENT_KEYS.includes(k),
  );
  const [own, theirs] = await Promise.all([
    store.list("requirements", { filter: { orderId, key: keys } }),
    store.list("requirements", {
      filter: { orderId: live.map((o) => o.id), key: keys },
    }),
  ]);
  const last = (values: Array<string | null | undefined>) =>
    values
      .filter((v): v is string => !!v)
      .sort()
      .at(-1) ?? null;
  for (const req of own) {
    if (req.status === "done") continue;
    const rows = theirs.filter((r) => r.key === req.key);
    if (
      rows.some((r) => r.status !== "done") ||
      live.some((o) => !rows.some((r) => r.orderId === o.id))
    )
      continue;
    await store.update("requirements", req.id, {
      status: "done",
      value: last(rows.map((r) => r.value)),
      submittedAt: last(rows.map((r) => r.submittedAt ?? r.updatedAt)),
    });
  }
}

/** Todas as inspeções do pedido foram recebidas: ele pode encerrar. */
export async function allInspectionsClosed(
  order: Pick<Order, "id" | "status">,
): Promise<boolean> {
  if (order.status === "CLOSED" || order.status === "CANCELLED") return false;
  const live = (await splitsOf(order.id)).filter(
    (o) => o.status !== "CANCELLED",
  );
  return live.length > 0 && live.every((o) => o.status === "CLOSED");
}

/** Quanto do item ainda falta inspecionar (para a tela). */
export const remainingAfter = remainingOf;
