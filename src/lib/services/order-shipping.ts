import "server-only";

import { can } from "@/lib/auth/function-access";
import { isRoundsParent } from "@/lib/purchase-rounds";
import { ForbiddenError } from "@/lib/auth/permissions";
import {
  getStore,
  type InspectionEvidenceReview,
  type Order,
  type OrderShipping,
  type Party,
  type ShippingBox,
  type User,
} from "@/lib/db";
import { reviewOutcome } from "@/lib/inspection-sheet";
import { isOrderOpen } from "@/lib/order-status";
import {
  colorsValid,
  isPartial,
  linePieces,
  needsColors,
  remainingColors,
  remainingOf,
  splitQuantities,
} from "@/lib/inspection-split";
import {
  addressKey,
  boxCbm,
  canEditShipping,
  cartonTotals,
  contactComplete,
  contactKey,
  destinationPortOf,
  lineKey,
  parseShippingDay,
  sampleRemaining,
  shippingEditable,
  shippingEvidence,
  shippingMissing,
  suggestedCartons,
  type CartonLine,
  type ShippingContact,
  type ShippingKind,
  type SampleUnit,
} from "@/lib/order-shipping";
import { audit } from "./audit";
import { recordStepEvent } from "./step-events";
import { notify, notifyWellmix } from "./notifications";

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11). Pedido de compra: no passo Inspeção, junto com a inspeção dos
 * produtos (o passo só conclui com eles aprovados também). Pedido de
 * amostras: no passo Amostra, com as caixas montadas (a retirada só fecha com
 * eles aprovados). Vão para o booking do agente de carga.
 */

export class OrderShippingError extends Error {}

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

/** Este pedido pede os dados de envio, e de que jeito. */
export async function shippingKindOf(
  order: Order,
): Promise<ShippingKind | null> {
  if (order.sampleOrder) return "sample";
  // Os dados do booking são de cada entrega: nunca do Master control.
  if (order.flow !== "supplier_request" || isRoundsParent(order)) return null;
  const { inspectionSheetGated } = await import("./inspection-sheet");
  return (await inspectionSheetGated(order.id)) ? "purchase" : null;
}

export async function orderShippingOf(
  orderId: string,
): Promise<OrderShipping | null> {
  const [row] = await getStore()
    .list("order_shipping", { filter: { orderId }, limit: 1 })
    .catch(() => [] as OrderShipping[]);
  return row ?? null;
}

/** A situação dos dados de envio do pedido (nula: nada enviado ainda). */
export async function orderShippingStatus(orderId: string) {
  return (await orderShippingOf(orderId))?.status ?? null;
}

/** A Factory do book do pedido (o `supplierId` do book; dono, 26/11/2026). */
async function factoryOf(order: Order): Promise<Party | null> {
  const store = getStore();
  const requests = await store
    .list("supplier_requests", {
      filter: { orderId: order.parentOrderId ?? order.id },
    })
    .catch(() => []);
  for (const r of requests) {
    if (!r.bookingItemId) continue;
    const item = await store
      .get("booking_items", r.bookingItemId)
      .catch(() => null);
    const lot = item
      ? await store.get("booking_lots", item.lotId).catch(() => null)
      : null;
    if (lot?.supplierId) {
      const party = await store
        .get("parties", lot.supplierId)
        .catch(() => null);
      if (party) return party;
    }
  }
  return null;
}

export interface AddressOption {
  partyId: string;
  partyName: string;
  /** Da Factory do book ou do próprio Supplier. */
  owner: "factory" | "supplier";
  address: string;
}

export interface ShippingView {
  order: Order;
  kind: ShippingKind;
  shipping: OrderShipping | null;
  status: OrderShipping["status"];
  factory: Party | null;
  supplier: Party | null;
  /** Os endereços salvos da Factory e do Supplier, sem repetir. */
  addresses: AddressOption[];
  /** O endereço sugerido (o da Factory, quando existe). */
  suggestedAddress: string | null;
  /** Contatos do cadastro (Supplier e Factory) e os já usados, sem repetir. */
  contacts: ShippingContact[];
  /** O contato gravado; sem ele, o último usado ou o do cadastro. */
  contact: ShippingContact;
  ports: string[];
  /** O porto prioritário do Supplier (o preferencial do Sankhya). */
  defaultPort: string | null;
  /** Os portos de destino cadastrados nas Configurações. */
  destinationPorts: string[];
  /** O porto de destino do pedido (ou o que a Wellmix pôs). */
  destinationPort: string | null;
  /** Pedido de compra: cada produto com as caixas e os dados da conta. */
  cartonLines: Array<
    CartonLine & {
      name: string;
      code: string | null;
      suggested: number | null;
      /** Caixas do pedido inteiro (dono, 23/12/2026). */
      ordered: number | null;
      /** Peças do pedido inteiro. */
      orderedPieces: number;
      /** Peças que ainda faltam inspecionar do produto. */
      remaining: number;
      /** O que saiu do produto em cada inspeção já feita deste pedido. */
      history: Array<{
        part: number;
        label: string;
        cartons: number | null;
        pieces: number;
      }>;
      /** Peças que as caixas informadas cobrem. */
      inspected: number;
      /** Os itens (variações) do produto, com o que já saiu em inspeções. */
      items: Array<{
        id: string;
        name: string;
        quantity: number;
        taken: number;
        /** O que falta de cada cor do item. */
        colors: Array<{ color: string; quantity: number }>;
        /** Peças do item nesta inspeção (na parcial). */
        share: number;
        /** Na parcial, o Supplier informa as peças de cada cor. */
        needsColors: boolean;
      }>;
    }
  >;
  /**
   * Inspeção parcial (dono, 21/12/2026): as caixas cobrem menos do que falta;
   * o resto fica no pedido até o Supplier abrir a nova inspeção.
   */
  partial: boolean;
  /** O que falta espera o Supplier abrir a nova inspeção. */
  awaitingOpen: boolean;
  /** Quem vê é o Supplier do pedido, que pode abri-la. */
  canOpen: boolean;
  totals: ReturnType<typeof cartonTotals>;
  /**
   * Pedido de amostras: o que falta encaixotar e se o produto já foi
   * aprovado (só o aprovado entra nas caixas; dono, 22/12/2026).
   */
  units: Array<
    ReturnType<typeof sampleRemaining>[number] & {
      approved: boolean;
      /** O código do produto, para achar no buscador da caixa. */
      code: string | null;
    }
  >;
  boxes: ShippingBox[];
  missing: string[];
  evidence: string[];
  review: Record<string, InspectionEvidenceReview>;
  pendingReview: string[];
  canFill: boolean;
  canReview: boolean;
  gp: boolean;
}

export async function orderShippingView(
  user: User,
  orderId: string,
): Promise<ShippingView | null> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order) return null;
  const kind = await shippingKindOf(order);
  if (!kind) return null;
  // Quem vê e quem age: os mesmos da inspeção (Wellmix, o Supplier do
  // pedido e o GP do book, que valida e não preenche).
  const { inspectionSheetView, isOrderSupplier } =
    await import("./inspection-sheet");
  const sheet = await inspectionSheetView(user, orderId);
  if (!sheet) return null;
  const shipping = await orderShippingOf(order.id);
  const status = shipping?.status ?? "draft";
  const [factory, supplier] = await Promise.all([
    factoryOf(order),
    order.supplierId
      ? store.get("parties", order.supplierId).catch(() => null)
      : Promise.resolve(null),
  ]);
  const parties = [
    ...(factory ? [{ party: factory, owner: "factory" as const }] : []),
    ...(supplier && supplier.id !== factory?.id
      ? [{ party: supplier, owner: "supplier" as const }]
      : []),
  ];
  const saved = parties.length
    ? await store
        .list("party_addresses", {
          filter: { partyId: parties.map((p) => p.party.id) },
        })
        .catch(() => [])
    : [];
  const usedContacts =
    kind === "purchase" && parties.length
      ? await store
          .list("party_contacts", {
            filter: { partyId: parties.map((p) => p.party.id) },
          })
          .catch(() => [])
      : [];
  const contacts: ShippingContact[] = [];
  for (const c of [
    ...usedContacts
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ name, email, phone }) => ({ name, email, phone })),
    ...[...parties].reverse().map(({ party }) => ({
      name: party.contactName ?? null,
      email: party.email ?? null,
      phone: party.phone ?? null,
    })),
  ])
    if (
      (c.name || c.email || c.phone) &&
      !contacts.some((x) => contactKey(x) === contactKey(c))
    )
      contacts.push(c);
  const contact: ShippingContact =
    shipping?.contactName || shipping?.contactEmail || shipping?.contactPhone
      ? {
          name: shipping.contactName ?? null,
          email: shipping.contactEmail ?? null,
          phone: shipping.contactPhone ?? null,
        }
      : (contacts[0] ?? { name: null, email: null, phone: null });
  const seen = new Set<string>();
  const addresses: AddressOption[] = [];
  for (const { party, owner } of parties)
    for (const address of [
      party.address,
      ...saved.filter((a) => a.partyId === party.id).map((a) => a.address),
    ]) {
      const text = address?.trim();
      if (!text || seen.has(addressKey(text))) continue;
      seen.add(addressKey(text));
      addresses.push({
        partyId: party.id,
        partyName: party.name,
        owner,
        address: text,
      });
    }
  const suggestedAddress =
    addresses.find((a) => a.owner === "factory")?.address ?? null;
  const { supplierPortOptions } = await import("./ports");
  const ports = await supplierPortOptions(supplier?.country ?? null);
  const { getSettings } = await import("@/lib/settings");
  const { listedPort, parsePortList } = await import("@/lib/ports");
  const destinationPorts = parsePortList(
    (await getSettings()).destinationPorts,
  );
  // O porto prioritário: o marcado preferencial no Sankhya para o Supplier
  // (dono, 21/12/2026, resposta 3).
  const links = supplier
    ? await store
        .list("product_suppliers", { filter: { supplierId: supplier.id } })
        .catch(() => [])
    : [];
  const defaultPort = listedPort(
    links
      .flatMap((l) => l.sankhyaPorts ?? [])
      .find((p) => p.preferential && p.port)?.port ?? null,
    ports,
  );
  // O nome curto dos pedidos antigos aparece com o nome da lista.
  const destinationPort = listedPort(
    destinationPortOf(order, shipping),
    destinationPorts,
  );
  // O que as inspeções anteriores já levaram de cada item (inspeção parcial).
  const { splitTakes } = await import("./inspection-split");
  const takes =
    kind === "purchase"
      ? await splitTakes(order.id)
      : { pieces: new Map<string, number>(), colors: new Map(), parts: [] };
  const taken = takes.pieces;
  const cartonLines =
    kind === "purchase"
      ? sheet.lines.map((line) => {
          const items = line.items.map((i) => ({
            id: i.id,
            name: i.variant?.name ?? i.name,
            quantity: i.quantity || 0,
            taken: taken.get(i.id) ?? 0,
            // O que falta de cada cor (inspeção parcial, dono, 21/12/2026).
            colors: remainingColors(i.colors, takes.colors.get(i.id)),
            share: 0,
            needsColors: false,
          }));
          const pieces = items.reduce((sum, i) => sum + remainingOf(i), 0);
          const num = (v: unknown) => {
            const n = Number(v);
            return Number.isFinite(n) && n > 0 ? n : null;
          };
          const masterQty = num(line.row.cells.masterQty.value);
          const orderedPieces = items.reduce((sum, i) => sum + i.quantity, 0);
          const sumOf = (map: ReadonlyMap<string, number>) =>
            items.reduce((sum, i) => sum + (map.get(i.id) ?? 0), 0);
          return {
            key: line.item.id,
            name: line.item.name,
            code: line.row.code,
            cartons: num(shipping?.cartons?.[line.item.id]),
            suggested: suggestedCartons(pieces, masterQty),
            ordered: suggestedCartons(orderedPieces, masterQty),
            orderedPieces,
            history: takes.parts
              .map((p) => ({
                part: p.part,
                label: p.label,
                cartons: sumOf(p.cartons) || null,
                pieces: sumOf(p.pieces),
              }))
              .filter((h) => h.pieces > 0),
            masterQty,
            netUnitKg: num(line.row.cells.netUnitKg.value),
            grossUnitKg: num(line.row.cells.grossUnitKg.value),
            cbmPerCarton: num(line.row.cells.cbmPerCarton.value),
            remaining: pieces,
            inspected: linePieces({
              items,
              cartons: num(shipping?.cartons?.[line.item.id]),
              masterQty,
            }),
            items,
          };
        })
      : [];
  const partial = kind === "purchase" && isPartial(cartonLines);
  // As peças de cada item nesta inspeção e, na parcial, as cores que o
  // Supplier informa quando o item não vai inteiro.
  if (partial) {
    const shares = splitQuantities(cartonLines);
    for (const line of cartonLines)
      for (const item of line.items) {
        item.share = shares.get(item.id) ?? 0;
        item.needsColors = needsColors(
          item.colors,
          item.share,
          remainingOf(item),
        );
      }
  }
  const colorsMissing = cartonLines.some((l) =>
    l.items.some(
      (i) =>
        i.needsColors &&
        !colorsValid(shipping?.colorPieces?.[i.id], i.colors, i.share),
    ),
  );
  const items =
    kind === "sample"
      ? (
          await store.list("order_items", { filter: { orderId: order.id } })
        ).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      : [];
  const unitList: SampleUnit[] = items.flatMap((item): SampleUnit[] =>
    item.colors?.length
      ? item.colors.map((c) => ({
          orderItemId: item.id,
          name: item.name,
          variation: c.color ?? null,
          ordered: c.quantity ?? 0,
        }))
      : [
          {
            orderItemId: item.id,
            name: item.name,
            variation: null,
            ordered: item.quantity,
          },
        ],
  );
  const boxes = shipping?.boxes ?? [];
  // Só o produto com a amostra aprovada entra nas caixas (dono, 22/12/2026).
  const unapproved =
    kind === "sample"
      ? await unapprovedSampleItems(order.id)
      : new Set<string>();
  const codeOf = new Map(
    sheet.lines.flatMap((l) =>
      l.items.map((i): [string, string | null] => {
        const p = l.products.find((x) => x.id === i.productId);
        return [i.id, p?.sku || p?.sankhyaCode || null];
      }),
    ),
  );
  const units = sampleRemaining(unitList, boxes).map((u) => ({
    ...u,
    approved: !unapproved.has(u.orderItemId),
    code: codeOf.get(u.orderItemId) ?? null,
  }));
  const missing = shippingMissing({
    kind,
    address: shipping?.address ?? null,
    originPort: shipping?.originPort ?? null,
    contact: {
      name: shipping?.contactName ?? null,
      email: shipping?.contactEmail ?? null,
      phone: shipping?.contactPhone ?? null,
    },
    cartons: shipping?.cartons ?? null,
    // O produto já todo inspecionado não pede caixas de novo.
    cartonKeys: cartonLines.filter((l) => l.remaining > 0).map((l) => l.key),
    boxes,
    remaining: units.reduce((s, u) => s + u.remaining, 0),
    partial,
    colorsMissing,
    pickupDate: shipping?.pickupDate ?? null,
    unapproved: units.some((u) => !u.approved),
  });
  const evidence = shippingEvidence(
    kind,
    boxes,
    cartonLines.filter((l) => l.remaining > 0).map((l) => l.key),
  );
  const review = shipping?.review ?? {};
  const live = isOrderOpen(order.status);
  return {
    order,
    kind,
    shipping,
    status,
    factory,
    supplier,
    addresses,
    suggestedAddress,
    contacts,
    contact,
    ports,
    destinationPorts,
    defaultPort,
    destinationPort,
    cartonLines,
    partial,
    awaitingOpen: sheet.awaitingOpen,
    canOpen: live && sheet.awaitingOpen && isOrderSupplier(user, order),
    totals: cartonTotals(cartonLines),
    units,
    boxes,
    missing,
    evidence,
    review,
    pendingReview:
      status === "submitted"
        ? evidence.filter((k) => typeof review[k]?.ok !== "boolean")
        : [],
    // Não depende do relatório dos produtos (no pedido de amostras a
    // inspeção pode ter sido dada como feita fora dele).
    // Só o Supplier do pedido preenche (dono, 23/12/2026).
    canFill: live && !sheet.awaitingOpen && isOrderSupplier(user, order),
    canReview: live && (sheet.gp || can(user, "inspection.validate")),
    gp: sheet.gp,
  };
}

/** Os produtos do pedido de amostras ainda sem a aprovação (item do pedido). */
async function unapprovedSampleItems(orderId: string): Promise<Set<string>> {
  const { LANE_KEYS, baseKeyOf, itemIdOf } =
    await import("@/lib/purchase-lanes");
  const requirements = await getStore().list("requirements", {
    filter: { orderId },
  });
  return new Set(
    requirements
      .filter(
        (r) =>
          baseKeyOf(r.key) === LANE_KEYS.sampleReview && r.status !== "done",
      )
      .map((r) => itemIdOf(r.key))
      .filter((id): id is string => !!id),
  );
}

async function fillContext(user: User, orderId: string) {
  const view = await orderShippingView(user, orderId);
  if (!view) throw new ForbiddenError();
  if (!view.canFill) throw new OrderShippingError("shipping_closed");
  if (!shippingEditable(view.status))
    throw new OrderShippingError("shipping_locked");
  return view;
}

async function ensureRow(view: ShippingView): Promise<OrderShipping> {
  if (view.shipping) return view.shipping;
  return getStore().create("order_shipping", {
    orderId: view.order.id,
    status: "draft",
    address: view.suggestedAddress,
    addressPartyId: view.factory?.id ?? null,
    originPort: view.defaultPort,
    destinationPort: null,
    cartons: {},
    boxes: [],
    totals: null,
    review: {},
    submittedByUserId: null,
    submittedAt: null,
    reviewedByUserId: null,
    reviewedAt: null,
  });
}

/**
 * Grava o local, o porto de origem e (pedido de compra) as caixas de cada
 * produto. Com `saveAs` (a Factory ou o Supplier), o endereço digitado entra
 * na lista daquele parceiro, sem repetir e sem mudar o endereço do cadastro
 * (dono, 21/12/2026, resposta 2).
 */
export async function saveOrderShipping(
  user: User,
  orderId: string,
  input: {
    address?: string | null;
    saveAs?: string | null;
    originPort?: string | null;
    /** Pedido de amostras: a data da retirada (dia ISO). */
    pickupDate?: string | null;
    /** O contato do Supplier: o novo entra na lista dele para as próximas. */
    contact?: ShippingContact;
    cartons?: Record<string, string>;
    /** Inspeção parcial: peças de cada cor por item (`item → cor → peças`). */
    colorPieces?: Record<string, Record<string, string>>;
  },
): Promise<void> {
  const view = await fillContext(user, orderId);
  const row = await ensureRow(view);
  const can = (key: string) => canEditShipping(view.status, row.review, key);
  const patch: Partial<OrderShipping> = {};
  if (input.address !== undefined && can("address")) {
    const address = input.address?.trim().slice(0, 500) || null;
    patch.address = address;
    const owner = input.saveAs
      ? [view.factory, view.supplier].find((p) => p?.id === input.saveAs)
      : null;
    if (input.saveAs && !owner) throw new OrderShippingError("invalid_input");
    patch.addressPartyId = owner?.id ?? row.addressPartyId;
    if (owner && address) await saveAddress(user, owner.id, address);
  }
  if (input.originPort !== undefined && can("originPort"))
    patch.originPort = input.originPort?.trim().slice(0, 120) || null;
  if (
    input.pickupDate !== undefined &&
    view.kind === "sample" &&
    can("pickupDate")
  ) {
    const raw = input.pickupDate?.trim() || null;
    const day = raw ? parseShippingDay(raw) : null;
    if (raw && !day) throw new OrderShippingError("shipping_invalid_pickup");
    patch.pickupDate = day;
  }
  if (input.contact && view.kind === "purchase" && can("contact")) {
    const clean = (v: string | null, max: number) =>
      v?.trim().replace(/\s+/g, " ").slice(0, max) || null;
    const contact: ShippingContact = {
      name: clean(input.contact.name, 120),
      email: clean(input.contact.email, 254),
      phone: clean(input.contact.phone, 60),
    };
    if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email))
      throw new OrderShippingError("shipping_invalid_contact");
    patch.contactName = contact.name;
    patch.contactEmail = contact.email;
    patch.contactPhone = contact.phone;
    if (view.supplier && contactComplete(contact))
      await saveContact(user, view.supplier, contact);
  }
  if (input.cartons && view.kind === "purchase") {
    const next: Record<string, number> = { ...(row.cartons ?? {}) };
    for (const line of view.cartonLines) {
      const raw = input.cartons[line.key];
      if (raw === undefined || !can(lineKey(line.key))) continue;
      const n = Number(raw.replace(/\s/g, ""));
      if (!raw.trim()) delete next[line.key];
      else if (Number.isInteger(n) && n > 0 && n < 1e7) next[line.key] = n;
      else throw new OrderShippingError("shipping_invalid_cartons");
    }
    patch.cartons = next;
  }
  if (input.colorPieces && view.kind === "purchase") {
    const next: Record<string, Record<string, number>> = {
      ...(row.colorPieces ?? {}),
    };
    for (const line of view.cartonLines.filter((l) => can(lineKey(l.key))))
      for (const item of line.items) {
        const raw = input.colorPieces[item.id];
        if (!raw) continue;
        const counts: Record<string, number> = {};
        for (const c of item.colors) {
          const text = (raw[c.color] ?? "").replace(/\s/g, "");
          if (!text) continue;
          const n = Number(text);
          if (!Number.isInteger(n) || n < 0 || n > c.quantity)
            throw new OrderShippingError("shipping_invalid_colors");
          counts[c.color] = n;
        }
        next[item.id] = counts;
      }
    patch.colorPieces = next;
  }
  // O dado aprovado que muda volta a esperar a conferência (inspeção do que
  // falta, dono, 21/12/2026).
  const evidenceOf = {
    address: "address",
    originPort: "originPort",
    pickupDate: "pickupDate",
    contactName: "contact",
    contactEmail: "contact",
    contactPhone: "contact",
  } as const;
  const changedKeys = (
    Object.keys(evidenceOf) as Array<keyof typeof evidenceOf>
  )
    .filter((k) => k in patch && (patch[k] ?? null) !== (row[k] ?? null))
    .map((k) => evidenceOf[k]);
  if (changedKeys.some((k) => row.review?.[k]?.ok === true)) {
    const review = { ...(row.review ?? {}) };
    for (const k of changedKeys) delete review[k];
    patch.review = review;
  }
  if (Object.keys(patch).length)
    await getStore().update("order_shipping", row.id, patch);
}

/**
 * Inspeção parcial (dono, 23/12/2026): o que falta fica no pedido, na
 * Pré-produção, sem data, e o Supplier abre a nova inspeção quando a tiver
 * pronta. Aí a Pré-produção conclui e o pedido volta para a Inspeção.
 */
export async function openNextInspection(
  user: User,
  orderId: string,
): Promise<void> {
  const view = await orderShippingView(user, orderId);
  if (!view || !view.shipping) throw new ForbiddenError();
  if (!view.awaitingOpen) throw new OrderShippingError("shipping_closed");
  if (!view.canOpen) throw new ForbiddenError();
  const store = getStore();
  await store.update("order_shipping", view.shipping.id, {
    awaitingOpenAt: null,
  });
  for (const track of await store.list("production_tracks", {
    filter: { orderId },
  }))
    if (track.restAwaitingAt)
      await store.update("production_tracks", track.id, {
        restAwaitingAt: null,
      });
  await audit(
    user,
    "order.inspection_opened",
    "order",
    view.order.id,
    `Nova inspeção aberta pelo Supplier: ${view.cartonLines.reduce((n, l) => n + l.remaining, 0)} pcs que faltavam do pedido #${view.order.number}`,
  );
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(orderId, { user });
}

/** O contato novo do Supplier, se ainda não está na lista nem no cadastro. */
async function saveContact(user: User, party: Party, contact: ShippingContact) {
  const store = getStore();
  const key = contactKey(contact);
  if (
    contactKey({
      name: party.contactName ?? null,
      email: party.email ?? null,
      phone: party.phone ?? null,
    }) === key
  )
    return;
  const list = await store.list("party_contacts", {
    filter: { partyId: party.id },
  });
  if (list.some((c) => contactKey(c) === key)) return;
  await store.create("party_contacts", {
    partyId: party.id,
    name: contact.name!,
    email: contact.email!,
    phone: contact.phone!,
    createdByUserId: user.id,
  });
}

/** O endereço novo do parceiro, se ainda não está na lista (nem no cadastro). */
async function saveAddress(user: User, partyId: string, address: string) {
  const store = getStore();
  const key = addressKey(address);
  if (!key) return;
  const party = await store.get("parties", partyId);
  if (party?.address && addressKey(party.address) === key) return;
  const list = await store.list("party_addresses", { filter: { partyId } });
  if (list.some((a) => a.addressKey === key)) return;
  await store.create("party_addresses", {
    partyId,
    address: address.slice(0, 500),
    addressKey: key,
    createdByUserId: user.id,
  });
}

/**
 * Pedido de amostras: monta e fecha uma caixa com os produtos aprovados e
 * as variações que ainda faltam (a quantidade do pedido menos o que já está nas caixas),
 * a foto, o vídeo, as medidas e o código da etiqueta.
 */
export async function addShippingBox(
  user: User,
  orderId: string,
  input: {
    items: Array<{
      orderItemId: string;
      variation: string | null;
      qty: number;
    }>;
    photoDocumentId: string | null;
    /** O vídeo da caixa (dono, 23/12/2026). */
    videoDocumentId: string | null;
    lengthCm: number | null;
    widthCm: number | null;
    heightCm: number | null;
    label: string | null;
  },
): Promise<void> {
  const view = await fillContext(user, orderId);
  if (view.kind !== "sample") throw new OrderShippingError("invalid_input");
  const row = await ensureRow(view);
  if (!canEditShipping(view.status, row.review, "boxes"))
    throw new OrderShippingError("shipping_locked");
  const items = input.items.filter((i) => i.qty > 0);
  if (!items.length) throw new OrderShippingError("shipping_box_empty");
  for (const i of items) {
    const unit = view.units.find(
      (u) =>
        u.orderItemId === i.orderItemId &&
        (u.variation ?? null) === (i.variation ?? null),
    );
    if (!unit || !Number.isInteger(i.qty) || i.qty > unit.remaining)
      throw new OrderShippingError("shipping_box_too_many");
    if (!unit.approved)
      throw new OrderShippingError("shipping_box_not_approved");
  }
  if (!input.photoDocumentId)
    throw new OrderShippingError("shipping_box_photo");
  if (!input.videoDocumentId)
    throw new OrderShippingError("shipping_box_video");
  if (!(input.lengthCm && input.widthCm && input.heightCm))
    throw new OrderShippingError("shipping_box_size");
  if (!input.label?.trim()) throw new OrderShippingError("shipping_box_label");
  const box: ShippingBox = {
    id: crypto.randomUUID().slice(0, 12),
    items,
    closedAt: new Date().toISOString(),
    photoDocumentId: input.photoDocumentId,
    videoDocumentId: input.videoDocumentId,
    lengthCm: input.lengthCm,
    widthCm: input.widthCm,
    heightCm: input.heightCm,
    label: input.label.trim().slice(0, 80),
  };
  await getStore().update("order_shipping", row.id, {
    boxes: [...(row.boxes ?? []), box],
  });
}

/** Tira uma caixa (o que estava nela volta a faltar; a foto fica no pedido). */
export async function removeShippingBox(
  user: User,
  orderId: string,
  boxId: string,
): Promise<void> {
  const view = await fillContext(user, orderId);
  const row = await ensureRow(view);
  if (!canEditShipping(view.status, row.review, "boxes"))
    throw new OrderShippingError("shipping_locked");
  if (!(row.boxes ?? []).some((b) => b.id === boxId))
    throw new OrderShippingError("not_found");
  const review = { ...(row.review ?? {}) };
  delete review[`box.${boxId}`];
  await getStore().update("order_shipping", row.id, {
    boxes: (row.boxes ?? []).filter((b) => b.id !== boxId),
    review,
  });
}

const stepOf = (kind: ShippingKind) =>
  kind === "sample" ? "production/sample" : "production/inspection";

const stepHref = (order: Order, kind: ShippingKind) =>
  kind === "sample"
    ? `/app/flow/production/sample/${order.id}#order-shipping`
    : `/app/flow/production/inspection/${order.id}#order-shipping`;

/** O Supplier envia os dados de envio para a Wellmix validar. */
export async function submitOrderShipping(user: User, orderId: string) {
  const view = await fillContext(user, orderId);
  if (view.missing.length)
    throw new OrderShippingError(`shipping_missing_${view.missing[0]}`);
  const row = await ensureRow(view);
  const review: Record<string, InspectionEvidenceReview> = {
    ...(row.review ?? {}),
  };
  for (const [key, r] of Object.entries(review))
    if (r?.ok === false)
      review[key] = { ...r, ok: null, prevNote: r.note, note: null };
  const now = new Date().toISOString();
  await getStore().update("order_shipping", row.id, {
    status: "submitted",
    review,
    totals:
      view.kind === "purchase"
        ? view.totals
        : {
            cartons: view.boxes.length,
            netKg: null,
            grossKg: null,
            cbm:
              Math.round(
                view.boxes.reduce((s, b) => s + (boxCbm(b) ?? 0), 0) * 10_000,
              ) / 10_000,
          },
    submittedByUserId: user.id,
    submittedAt: now,
  });
  await recordStepEvent(
    user,
    view.order.id,
    { step: stepOf(view.kind), kind: "send", subject: "shipping" },
    "Dados do pedido para o booking enviados para validação",
  );
  await audit(
    user,
    "order_shipping.submit",
    "order",
    view.order.id,
    "Dados do pedido para o booking enviados para validação",
  );
  await notifyWellmix({
    kind: "action",
    link: stepHref(view.order, view.kind),
    text: (t) => ({
      subject: t("orderShipping.notify.sent.subject", {
        n: String(view.order.number),
      }),
      body: t("orderShipping.notify.sent.body"),
    }),
  });
  await afterShippingChange(user, view.order, view.kind);
}

/**
 * Wellmix (ou o GP) diz Sim ou Não: às caixas de cada produto no pedido de
 * compra, a cada dado no de amostras; o Não exige o motivo. No pedido de
 * compra, o porto de destino que ela puser aqui vale (dono, 23/12/2026); no
 * de amostras, só o que falta no pedido.
 */
export async function reviewOrderShipping(
  user: User,
  orderId: string,
  decisions: Record<string, { ok: boolean; note: string | null }>,
  destinationPort: string | null = null,
): Promise<"approved" | "rejected" | "submitted"> {
  const view = await orderShippingView(user, orderId);
  if (!view || !view.canReview) throw new ForbiddenError();
  if (view.status !== "submitted" || !view.shipping)
    throw new OrderShippingError("shipping_not_submitted");
  const now = new Date().toISOString();
  const review = { ...(view.shipping.review ?? {}) };
  let given = 0;
  for (const [key, d] of Object.entries(decisions)) {
    if (!view.evidence.includes(key)) continue;
    const note = d.note?.trim().slice(0, 1000) || null;
    if (!d.ok && !note)
      throw new OrderShippingError("inspection_sheet_note_required");
    review[key] = {
      ...(review[key] ?? {}),
      ok: d.ok,
      note: d.ok ? null : note,
      byUserId: user.id,
      at: now,
    };
    given++;
  }
  const port = destinationPort?.trim().slice(0, 120) || null;
  const purchase = view.kind === "purchase";
  if (!given && !port)
    throw new OrderShippingError("inspection_sheet_no_decision");
  const outcome = reviewOutcome(view.evidence, review);
  // Aprovar exige o que é da Wellmix.
  if (
    (purchase ? outcome === "approved" : review.destinationPort?.ok === true) &&
    !port &&
    !view.destinationPort
  )
    throw new OrderShippingError("shipping_destination_required");
  await getStore().update("order_shipping", view.shipping.id, {
    review,
    ...(port ? { destinationPort: port } : {}),
    ...(outcome === "submitted"
      ? {}
      : { status: outcome, reviewedByUserId: user.id, reviewedAt: now }),
  });
  if (given) {
    const decided = view.evidence.filter((k) => review[k]?.at === now);
    const nameOf = (key: string) =>
      view.cartonLines.find((l) => lineKey(l.key) === key)?.name ?? key;
    await recordStepEvent(
      user,
      view.order.id,
      {
        step: stepOf(view.kind),
        kind: "review",
        subject: "shipping",
        outcome,
        yes: decided.filter((k) => review[k].ok).length,
        no: decided.filter((k) => !review[k].ok).length,
        refused: decided
          .filter((k) => !review[k].ok)
          .map((k) => ({ key: nameOf(k), note: review[k].note })),
      },
      "Dados do pedido para o booking validados",
    );
  }
  if (outcome === "rejected") {
    const note = view.evidence
      .filter((k) => review[k]?.ok === false)
      .map((k) => {
        const line = view.cartonLines.find((l) => lineKey(l.key) === k);
        return `${line ? `${line.name}: ` : ""}${review[k].note ?? ""}`;
      })
      .join(" · ");
    await notify(
      { role: "supplier", partyId: view.order.supplierId },
      {
        kind: "action",
        link: stepHref(view.order, view.kind),
        text: (t) => ({
          subject: t("orderShipping.notify.returned.subject", {
            n: String(view.order.number),
          }),
          body: t("orderShipping.notify.returned.body", { note }),
        }),
      },
    );
  }
  if (outcome !== "submitted")
    await audit(
      user,
      `order_shipping.${outcome === "approved" ? "approve" : "return"}`,
      "order",
      view.order.id,
      outcome === "approved"
        ? "Dados do pedido para o booking aprovados"
        : "Dados do pedido para o booking devolvidos ao Supplier",
    );
  await afterShippingChange(user, view.order, view.kind);
  return outcome;
}

/** A inspeção (compra) ou a retirada das amostras conferem de novo. */
async function afterShippingChange(
  user: User,
  order: Order,
  kind: ShippingKind,
) {
  if (kind === "purchase") {
    // Devolvido: a parte do Supplier na inspeção volta a pendente.
    if ((await orderShippingStatus(order.id)) === "rejected") {
      const store = getStore();
      const { INSPECTION_SHEET_SENT_KEY } =
        await import("@/lib/purchase-lanes");
      const [sent] = await store.list("requirements", {
        filter: { orderId: order.id, key: INSPECTION_SHEET_SENT_KEY },
        limit: 1,
      });
      if (sent?.status === "done")
        await store.update("requirements", sent.id, {
          status: "pending",
          value: null,
          note: "Dados do pedido para o booking devolvidos para correção",
        });
    }
    const { refreshPurchaseGates } = await import("./purchase-gates");
    await refreshPurchaseGates(order.id, user);
    await refreshPurchaseGates(order.id, user);
    // A inspeção aprovada pode fechar uma Solicitação de Container.
    (await import("./freight-closing")).sweepFreightClosingLater();
  } else {
    const { closeSamplePickupIfReady } = await import("./sample-pickup");
    await closeSamplePickupIfReady(user, order);
  }
}

/**
 * Resumo para o booking (dono, 21/12/2026): o que o agente de carga precisa
 * ver para fazer o booking. Lido na tela do passo, que já confere quem vê.
 */
export async function shippingSummaryOf(order: Order) {
  const shipping = await orderShippingOf(order.id);
  if (!shipping || shipping.status === "draft") return null;
  const boxes = shipping.boxes ?? [];
  const { listedPort, parsePortList } = await import("@/lib/ports");
  const { getSettings } = await import("@/lib/settings");
  const settings = await getSettings();
  return {
    status: shipping.status,
    address: shipping.address,
    originPort: listedPort(
      shipping.originPort,
      parsePortList(settings.originPorts),
    ),
    contact: [
      shipping.contactName,
      shipping.contactEmail,
      shipping.contactPhone,
    ]
      .filter(Boolean)
      .join(" · "),
    destinationPort: listedPort(
      destinationPortOf(order, shipping),
      parsePortList(settings.destinationPorts),
    ),
    pickupDate: shipping.pickupDate ?? null,
    /** Data estimada de prontidão (dono, 28/12/2026). */
    readyAt: await (await import("./freight-booking")).orderReadyDate(order.id),
    totals: shipping.totals ?? null,
    boxes: boxes.length,
  };
}

export const isShippingId = (id: string) => ID_RE.test(id);
