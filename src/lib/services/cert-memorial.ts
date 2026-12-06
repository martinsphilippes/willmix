import "server-only";
import { ForbiddenError, isOrderOcp, isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import {
  getStore,
  type CertMemorial,
  type Order,
  type OrderItem,
  type Product,
  type Requirement,
  type User,
} from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import {
  CERT_COLUMNS,
  answersToKeep,
  cleanCertValues,
  memorialCells,
  memorialCsv,
  memorialMissing,
  yesNo,
  type MemorialCell,
  type MemorialSource,
} from "@/lib/cert-memorial";
import { LANE_KEYS, baseKeyOf, itemIdOf, laneKey } from "@/lib/purchase-lanes";
import { nameOfLabel, titleWithName } from "@/lib/placeholder-name";
import { audit } from "./audit";

/*
 * Memorial de certificação por produto (dono, 06/12/2026; docs/CERTIFICATION.md,
 * "Memorial de certificação por produto"). No passo Certificação, cada
 * produto que precisa de certificado tem o memorial da planilha
 * MEMORIAL_CERTIFICAÇÃO: o que o portal já tem vem preenchido (cadastro do
 * produto, Cadastrar produto, grupo do Sankhya, foto do book); o que falta, a
 * Wellmix informa ali e envia à certificadora (o item "Memorial de
 * certificação" do produto, que segura o certificado). A certificadora vê o
 * memorial, baixa a planilha e devolve, além do arquivo do certificado, o
 * registro, o número, o link, a validade e o lote.
 */

export class CertMemorialError extends Error {}

const closed = (order: Order) =>
  order.status === "CANCELLED" || order.status === "CLOSED";

/** A Wellmix preenche e envia (quem abre os pedidos). */
export const canFillMemorial = (user: User) =>
  isWellmix(user) && canOpen(user, "orders");

/** A certificadora do pedido devolve os dados do certificado (e o administrador). */
export const canAnswerMemorial = (user: User, order: Pick<Order, "ocpId">) =>
  isOrderOcp(user, order) || user.role === "admin";

/** Vê o memorial: a Wellmix e a certificadora do pedido. */
export const canSeeMemorial = (user: User, order: Pick<Order, "ocpId">) =>
  canFillMemorial(user) || isOrderOcp(user, order);

export interface MemorialLine {
  item: OrderItem;
  product: Product | null;
  photoDocumentId: string | null;
  source: MemorialSource;
  cells: MemorialCell[];
  missing: string[];
  row: CertMemorial | null;
  cert: Record<string, string>;
  /** Item "Memorial de certificação" do produto (nulo nos pedidos sem ele). */
  requirement: Requirement | null;
  sent: boolean;
}

export interface MemorialView {
  order: Order;
  lines: MemorialLine[];
  canFill: boolean;
  canAnswer: boolean;
}

async function listRows(
  filter: Record<string, string | string[]>,
): Promise<CertMemorial[]> {
  try {
    return await getStore().list("cert_memorials", { filter });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

const codeName = (node: { code: string; name: string } | null | undefined) =>
  node ? `${node.code} - ${node.name}` : null;

/** O que o portal sabe de cada produto (cadastro, Cadastrar produto, grupo). */
async function sourcesOf(
  products: Product[],
): Promise<Map<string, MemorialSource>> {
  const store = getStore();
  const ids = products.map((p) => p.id);
  const requests = ids.length
    ? await store
        .list("supplier_requests", { filter: { productId: ids } })
        .catch(() => [])
    : [];
  // O cadastro mais recente de cada produto.
  const registration = new Map<string, Record<string, string>>();
  for (const r of requests
    .filter((r) => r.productId && r.registration?.values)
    .sort((a, b) =>
      (a.registration!.savedAt ?? "").localeCompare(
        b.registration!.savedAt ?? "",
      ),
    ))
    registration.set(r.productId!, r.registration!.values);
  const groups = [...registration.values()]
    .map((v) => v.group)
    .filter((g): g is string => !!g && /^\d+$/.test(g));
  let pathOf: (code: string) => {
    collection: string | null;
    category: string | null;
  } | null = () => null;
  if (groups.length) {
    try {
      const { groupTree } = await import("./sankhya-registry");
      const { groupPath } = await import("@/lib/product-registration");
      const { tree } = await groupTree();
      pathOf = (code) => {
        const path = groupPath(code, tree);
        return path
          ? {
              collection: codeName(path.collection),
              category: codeName(path.category),
            }
          : null;
      };
    } catch (error) {
      console.error("certMemorial: groupTree", error);
    }
  }
  const out = new Map<string, MemorialSource>();
  for (const p of products) {
    const values = registration.get(p.id) ?? {};
    const path = values.group ? pathOf(values.group) : null;
    out.set(p.id, {
      code: p.sku ?? p.sankhyaCode ?? null,
      ean: p.ean ?? null,
      name: p.name,
      brand: p.brand ?? null,
      masterBoxQty: p.masterBoxQty,
      material: p.material,
      registration: values,
      collection: path?.collection ?? null,
      category: path?.category ?? null,
      fromBook: registration.has(p.id),
      hasPhoto: !!p.primaryPhotoDocumentId,
    });
  }
  return out;
}

const EMPTY_SOURCE: MemorialSource = {
  code: null,
  ean: null,
  name: null,
  brand: null,
  masterBoxQty: null,
  material: null,
  registration: {},
  collection: null,
  category: null,
  fromBook: false,
  hasPhoto: false,
};

/**
 * O memorial do pedido: uma linha por produto que precisa de certificado (o
 * item "Memorial de certificação" ou o "Certificado" do produto). Nulo: não
 * abre para quem vê.
 */
export async function certMemorialView(
  user: User,
  orderOrId: Order | string,
): Promise<MemorialView | null> {
  const store = getStore();
  const order =
    typeof orderOrId === "string"
      ? await store.get("orders", orderOrId)
      : orderOrId;
  if (!order || !canSeeMemorial(user, order)) return null;
  const requirements = await store.list("requirements", {
    filter: { orderId: order.id },
  });
  const certItems = new Set(
    requirements
      .filter(
        (r) =>
          r.required !== false &&
          (baseKeyOf(r.key) === LANE_KEYS.memorial ||
            baseKeyOf(r.key) === LANE_KEYS.certificate),
      )
      .map((r) => itemIdOf(r.key))
      .filter((x): x is string => !!x),
  );
  if (!certItems.size) return null;
  const items = (
    await store.list("order_items", { filter: { orderId: order.id } })
  )
    .filter((i) => certItems.has(i.id))
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  if (!items.length) return null;
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const [products, rows, previous] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : Promise.resolve([] as Product[]),
    listRows({ orderId: order.id }),
    productIds.length
      ? listRows({ productId: productIds })
      : Promise.resolve([] as CertMemorial[]),
  ]);
  const sources = await sourcesOf(products);
  // O mesmo produto num pedido anterior: as respostas já dadas valem de novo.
  const lastOf = new Map<string, CertMemorial>();
  for (const r of previous
    .filter((r) => r.orderId !== order.id && r.answers)
    .sort((a, b) => (a.updatedAt ?? "").localeCompare(b.updatedAt ?? "")))
    if (r.productId) lastOf.set(r.productId, r);
  const lines = items.map((item) => {
    const product = products.find((p) => p.id === item.productId) ?? null;
    const source = (product && sources.get(product.id)) || {
      ...EMPTY_SOURCE,
      name: item.name,
    };
    const row = rows.find((r) => r.orderItemId === item.id) ?? null;
    const answers =
      row?.answers ??
      (product ? (lastOf.get(product.id)?.answers ?? {}) : {}) ??
      {};
    const cells = memorialCells(source, answers);
    const requirement =
      requirements.find(
        (r) => r.key === laneKey(LANE_KEYS.memorial, item.id),
      ) ?? null;
    return {
      item,
      product,
      photoDocumentId: product?.primaryPhotoDocumentId ?? null,
      source,
      cells,
      missing: memorialMissing(cells),
      row,
      cert: row?.cert ?? {},
      requirement,
      sent: !!row?.sentAt || requirement?.status === "done",
    };
  });
  return {
    order,
    lines,
    canFill: canFillMemorial(user) && !closed(order),
    canAnswer: canAnswerMemorial(user, order) && !closed(order),
  };
}

async function lineFor(user: User, orderId: string, itemId: string) {
  const view = await certMemorialView(user, orderId);
  if (!view) throw new ForbiddenError();
  const line = view.lines.find((l) => l.item.id === itemId);
  if (!line) throw new CertMemorialError("cert_memorial_item");
  return { view, line };
}

async function upsert(
  line: MemorialLine,
  orderId: string,
  data: Partial<CertMemorial>,
): Promise<CertMemorial> {
  const store = getStore();
  if (line.row) return store.update("cert_memorials", line.row.id, data);
  return store.create("cert_memorials", {
    orderId,
    orderItemId: line.item.id,
    productId: line.item.productId ?? null,
    answers: null,
    sentAt: null,
    sentByUserId: null,
    cert: null,
    certSavedAt: null,
    certSavedByUserId: null,
    updatedByUserId: null,
    ...data,
  });
}

/**
 * A Wellmix grava o que informou (só o que difere do que o portal tem) e,
 * com `send`, envia à certificadora: completo, conclui o item "Memorial de
 * certificação" do produto e avisa a certificadora.
 */
export async function saveCertMemorial(
  user: User,
  orderId: string,
  itemId: string,
  typed: Record<string, unknown>,
  send: boolean,
): Promise<{ sent: boolean }> {
  const { view, line } = await lineFor(user, orderId, itemId);
  if (!canFillMemorial(user)) throw new ForbiddenError();
  if (closed(view.order)) throw new CertMemorialError("cert_memorial_closed");
  const answers = answersToKeep(line.source, typed);
  const cells = memorialCells(line.source, answers);
  const missing = memorialMissing(cells);
  const now = new Date().toISOString();
  const row = await upsert(line, orderId, {
    answers,
    updatedByUserId: user.id,
  });
  await audit(
    user,
    "cert.memorial_saved",
    "order",
    orderId,
    `Memorial de certificação do pedido #${view.order.number}: ${line.item.name}`,
    { answers: line.row?.answers ?? null },
    { answers },
  );
  if (!send) return { sent: false };
  if (missing.length) throw new CertMemorialError("cert_memorial_incomplete");
  // O item do produto conclui pelo motor (ordem do marco e do pedido).
  if (line.requirement && line.requirement.status !== "done") {
    const { submitRequirement } = await import("@/lib/workflow/engine");
    await submitRequirement(user, line.requirement.id, {
      memorial: true,
      value: "sent",
      note: "Memorial de certificação enviado à certificadora",
    });
  }
  await getStore().update("cert_memorials", row.id, {
    sentAt: now,
    sentByUserId: user.id,
  });
  await audit(
    user,
    "cert.memorial_sent",
    "order",
    orderId,
    `Memorial de certificação enviado à certificadora: ${line.item.name} (pedido #${view.order.number})`,
    null,
    { orderItemId: itemId },
  );
  await tellCertifier(view.order, itemId).catch((error) =>
    console.error("certMemorial: aviso", error),
  );
  return { sent: true };
}

/** A certificadora do pedido fica sabendo que o memorial do produto chegou. */
async function tellCertifier(order: Order, itemId: string) {
  if (!order.ocpId) return;
  const { notify } = await import("./notifications");
  await notify(
    { role: "ocp", partyId: order.ocpId },
    {
      kind: "info",
      link: `/app/flow/order/certification/${order.id}?item=${itemId}#cert-memorial`,
      text: (t) => ({
        subject: t("certMemorial.notify.subject", {
          n: String(order.number),
        }),
        body: t("certMemorial.notify.body", { n: String(order.number) }),
      }),
    },
  );
}

/** A certificadora devolve o registro, o número, o link, a validade e o lote. */
export async function saveCertMemorialResult(
  user: User,
  orderId: string,
  itemId: string,
  typed: Record<string, unknown>,
): Promise<void> {
  const { view, line } = await lineFor(user, orderId, itemId);
  if (!canAnswerMemorial(user, view.order)) throw new ForbiddenError();
  if (closed(view.order)) throw new CertMemorialError("cert_memorial_closed");
  const cert = cleanCertValues(typed);
  if (yesNo(cert.needsRegistration) === "Sim" && !cert.registrationNumber)
    throw new CertMemorialError("cert_memorial_number");
  await upsert(line, orderId, {
    cert,
    certSavedAt: new Date().toISOString(),
    certSavedByUserId: user.id,
  });
  await audit(
    user,
    "cert.memorial_result",
    "order",
    orderId,
    `Certificação do produto ${line.item.name} (pedido #${view.order.number})`,
    { cert: line.row?.cert ?? null },
    { cert },
  );
}

/** A planilha do memorial do pedido (CSV nas colunas da planilha da Wellmix). */
export async function certMemorialCsv(
  user: User,
  order: Order | string,
): Promise<{ name: string; body: string } | null> {
  const view = await certMemorialView(user, order);
  if (!view) return null;
  const rows = view.lines.map((l) => {
    const values: Record<string, string | null> = {};
    for (const c of l.cells) values[c.id] = c.value;
    values.photo = l.photoDocumentId ? "Sim (no portal)" : null;
    for (const c of CERT_COLUMNS) values[c.id] = l.cert[c.id] ?? null;
    if (values.validUntil) {
      const [y, m, d] = values.validUntil.split("-");
      values.validUntil = `${d}/${m}/${y}`;
    }
    return { values };
  });
  const created = view.order.createdAt.slice(0, 10).split("-");
  return {
    name: `memorial-certificacao-pedido-${view.order.number}.csv`,
    body: memorialCsv({
      date: `${created[2]}/${created[1]}/${created[0]}`,
      trackId: view.order.sankhyaTrackId ?? null,
      rows,
    }),
  };
}

/*
 * Pedidos já abertos (dono, 06/12/2026): o produto com o certificado ainda
 * por fazer ganha o item "Memorial de certificação" (o certificado passa a
 * esperar por ele). O certificado já enviado ou concluído não muda. Nunca
 * derruba a tela.
 */
export async function adoptMemorialLanesFor(
  orderIds: readonly string[],
): Promise<number> {
  const ids = [...new Set(orderIds.filter(Boolean))];
  if (!ids.length) return 0;
  try {
    const store = getStore();
    const requirements = await store.list("requirements", {
      filter: { orderId: ids },
    });
    const keys = new Set(requirements.map((r) => r.key));
    const certs = requirements.filter(
      (r) =>
        baseKeyOf(r.key) === LANE_KEYS.certificate &&
        r.status === "pending" &&
        r.required !== false &&
        !r.submittedAt,
    );
    const toAdd = certs.filter((r) => {
      const item = itemIdOf(r.key);
      return item && !keys.has(laneKey(LANE_KEYS.memorial, item));
    });
    if (!toAdd.length) return 0;
    const orders = new Map(
      (
        await store.list("orders", {
          filter: { id: [...new Set(toAdd.map((r) => r.orderId))] },
        })
      ).map((o) => [o.id, o]),
    );
    let created = 0;
    for (const r of toAdd) {
      const order = orders.get(r.orderId);
      if (!order || closed(order)) continue;
      const item = itemIdOf(r.key)!;
      await store.create("requirements", {
        orderId: r.orderId,
        stageId: r.stageId ?? null,
        key: laneKey(LANE_KEYS.memorial, item),
        label: titleWithName("Memorial de certificação", nameOfLabel(r.label)),
        type: "confirm",
        required: true,
        role: "operator",
        status: "pending",
        value: null,
        documentId: null,
        submittedByUserId: null,
        submittedAt: null,
        note: null,
        held: r.held ?? null,
        step: r.step ?? "order/certification",
        milestoneKey: r.milestoneKey ?? null,
      });
      created++;
    }
    if (created) {
      const { syncMilestones } = await import("./order-milestones");
      for (const id of new Set(toAdd.map((r) => r.orderId)))
        await syncMilestones(id).catch(() => undefined);
    }
    return created;
  } catch (error) {
    console.error("adoptMemorialLanesFor", error);
    return 0;
  }
}
