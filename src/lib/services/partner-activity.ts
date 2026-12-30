import "server-only";

import { after } from "next/server";
import { getStore, type Order, type Role, type User } from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { NOT_NULL } from "@/lib/db/store";
import { brasiliaDay } from "@/lib/dates";
import { flowStepOfImportKey, stepId } from "@/lib/flow";
import {
  downPaymentStateOf,
  isOffFlowItem,
  milestoneOfImportKey,
  milestoneOfStoredItem,
  stepOfItem,
} from "@/lib/milestones";
import { isOrderOpen } from "@/lib/order-status";
import { NEGOTIATION_STEP, type ActivityFact } from "@/lib/partner-activity";
import { withoutPlaceholder } from "@/lib/placeholder-name";
import { getSettings } from "@/lib/settings";
import {
  negotiationTurn,
  supplierRequestSlaDue,
} from "@/lib/supplier-requests";
import { isTestId } from "@/lib/test-seed/ids";
import { ROLE_PARTY_FIELD } from "@/lib/workflow/templates";
import { importStepReached } from "./flow-contribution";
import {
  lpcoOrderIds,
  openImportStepKeys,
  ordersWithoutSealArt,
  stepTemplate,
} from "./import-flow";
import { samplesApply } from "./sample-flow";

/*
 * Atividades dos parceiros (docs/PARTNER_DASHBOARDS.md): o que alguém do time
 * do parceiro concluiu no portal (itens do pedido, passos do embarque e da
 * certificação, respostas de Pre-order) e o que está com a vez dele agora.
 * O que veio do histórico do Sankhya ou foi feito pela Wellmix não conta:
 * ninguém do time fez.
 *
 * Indicador pronto (docs/RESUMOS.md): a lista fica numa linha de
 * `kpi_snapshots`; a tela lê essa linha e recorta a empresa de quem abre.
 */

const KEY = "partner-activity";
const VERSION = 1;
const VALID_MS = 10 * 60_000;
/** Meses de atividades concluídas guardados (12 do período + 12 para comparar). */
const BACK_DAYS = 760;

interface Snapshot {
  version: number;
  computedAt: string;
  facts: ActivityFact[];
}

const day = (v: string | null | undefined) => (v ? brasiliaDay(v) : null);

export async function rebuildPartnerActivity(
  now = new Date(),
): Promise<Snapshot> {
  const store = getStore();
  const since = brasiliaDay(new Date(now.getTime() - BACK_DAYS * 86_400_000));
  const roles = Object.keys(ROLE_PARTY_FIELD).filter(
    (r) => r !== "customer",
  ) as Role[];
  const [users, doneItems, doneSteps, milestones, requests, settings] =
    await Promise.all([
      listColumns(store, "users", ["name", "role", "partyId"], {
        filter: { partyId: NOT_NULL, role: roles },
      }),
      listColumns(
        store,
        "requirements",
        [
          "orderId",
          "key",
          "label",
          "role",
          "step",
          "milestoneKey",
          "submittedByUserId",
          "submittedAt",
        ],
        { filter: { status: "done", submittedByUserId: NOT_NULL } },
      ),
      listColumns(
        store,
        "import_steps",
        ["orderId", "key", "submittedByUserId", "submittedAt"],
        { filter: { submittedByUserId: NOT_NULL } },
      ),
      listColumns(
        store,
        "order_milestones",
        ["orderId", "key", "status", "startedAt", "dueAt", "held"],
        { filter: { status: ["active", "blocked", "done"] } },
      ),
      listColumns(store, "supplier_requests", [
        "number",
        "status",
        "supplierId",
        "respondedAt",
        "respondedByUserId",
        "negotiation",
      ]),
      getSettings(),
    ]);
  const partnerUsers = new Map(users.map((u) => [u.id, u]));
  const milestoneOf = new Map(
    milestones.map((m) => [`${m.orderId}:${m.key}`, m]),
  );
  // Os pedidos com marco em andamento fora do histórico em espera.
  const liveIds = [
    ...new Set(
      milestones
        .filter((m) => m.status === "active" && !m.held)
        .map((m) => m.orderId),
    ),
  ];
  const byPartner = <T extends { submittedByUserId: string | null }>(r: T) =>
    !!r.submittedByUserId && partnerUsers.has(r.submittedByUserId);
  const doneI = doneItems.filter(byPartner);
  const doneS = doneSteps.filter(byPartner);
  const [orders, openItems] = await Promise.all([
    listByIds(store, "orders", [
      ...liveIds,
      ...doneI.map((r) => r.orderId),
      ...doneS.map((r) => r.orderId),
    ]),
    liveIds.length
      ? listColumns(
          store,
          "requirements",
          ["orderId", "key", "label", "role", "step", "milestoneKey", "held"],
          {
            filter: {
              orderId: liveIds,
              status: ["pending", "rejected"],
              role: roles,
            },
          },
        )
      : [],
  ]);
  const orderById = new Map(orders.map((o) => [o.id, o]));
  const facts: ActivityFact[] = [];
  type OrderBits = Pick<
    ActivityFact,
    "orderId" | "number" | "lineId" | "supplierId" | "link"
  >;
  const bits = (orderId: string, step: string): OrderBits => {
    const o = orderById.get(orderId);
    return {
      orderId,
      number: o?.number ?? null,
      lineId: o?.lineId ?? null,
      supplierId: o?.supplierId ?? null,
      link: step.includes("/")
        ? `/app/flow/${step}/${orderId}`
        : `/app/orders/${orderId}`,
    };
  };
  const times = (orderId: string, milestone: string | null) => {
    const m = milestone ? milestoneOf.get(`${orderId}:${milestone}`) : null;
    return { start: day(m?.startedAt), due: day(m?.dueAt), m };
  };

  for (const r of doneI) {
    const u = partnerUsers.get(r.submittedByUserId!)!;
    const step = stepOfItem(r) ?? "order/orders";
    const { start, due } = times(r.orderId, milestoneOfStoredItem(r));
    facts.push({
      party: u.partyId!,
      role: u.role,
      user: u.id,
      step,
      key: r.key,
      label: withoutPlaceholder(r.label),
      ...bits(r.orderId, step),
      start,
      due,
      done: day(r.submittedAt),
    });
  }
  for (const r of openItems) {
    if (r.held || isOffFlowItem(r)) continue;
    const o = orderById.get(r.orderId);
    const field = ROLE_PARTY_FIELD[r.role];
    const party = o && field ? (o[field] as string | null) : null;
    if (!o || !party || !isOrderOpen(o.status)) continue;
    const { start, due, m } = times(r.orderId, milestoneOfStoredItem(r));
    if (!m || m.status !== "active" || m.held) continue;
    const step = stepOfItem(r) ?? "order/orders";
    facts.push({
      party,
      role: r.role,
      user: null,
      step,
      key: r.key,
      label: withoutPlaceholder(r.label),
      ...bits(r.orderId, step),
      start,
      due,
      done: null,
    });
  }

  const importStep = (key: string) => {
    const s = flowStepOfImportKey(key);
    return s ? stepId(s) : "production/shipment";
  };
  for (const r of doneS) {
    const u = partnerUsers.get(r.submittedByUserId!)!;
    const step = importStep(r.key);
    const { start, due } = times(r.orderId, milestoneOfImportKey(r.key));
    facts.push({
      party: u.partyId!,
      role: u.role,
      user: u.id,
      step,
      key: `import:${r.key}`,
      label: r.key,
      ...bits(r.orderId, step),
      start,
      due,
      done: day(r.submittedAt),
    });
  }
  for (const f of await openImportFacts(liveIds, orders)) {
    const { start, due, m } = times(f.orderId, milestoneOfImportKey(f.key));
    if (!m || m.status !== "active" || m.held) continue;
    const step = importStep(f.key);
    facts.push({
      party: f.party,
      role: f.role,
      user: null,
      step,
      key: `import:${f.key}`,
      label: f.key,
      ...bits(f.orderId, step),
      start,
      due,
      done: null,
    });
  }

  for (const r of requests) {
    const u = r.respondedByUserId
      ? partnerUsers.get(r.respondedByUserId)
      : null;
    const turn = negotiationTurn(r) === "supplier";
    if (!u && !turn) continue;
    const base = {
      party: u?.partyId ?? r.supplierId,
      role: "supplier",
      step: NEGOTIATION_STEP,
      key: "supplier_request.answer",
      label: "",
      orderId: null,
      number: r.number,
      lineId: null,
      supplierId: r.supplierId,
      link: `/app/supplier-requests/${r.id}`,
      start: day(r.createdAt),
      due: day(supplierRequestSlaDue(r, settings.supplierRequestSlaMinutes)),
    };
    if (u && r.respondedAt)
      facts.push({ ...base, user: u.id, done: day(r.respondedAt) });
    if (turn && !(u && r.status === "open"))
      facts.push({ ...base, party: r.supplierId, user: null, done: null });
  }

  const snapshot: Snapshot = {
    version: VERSION,
    computedAt: now.toISOString(),
    facts: facts.filter((f) => !f.done || f.done >= since),
  };
  await writeSnapshot(snapshot);
  return snapshot;
}

/**
 * Passos do embarque, da certificação e das amostras com a vez de um
 * parceiro, pela mesma regra das telas dos passos (`openImportStepKeys` e
 * `importStepReached`).
 */
async function openImportFacts(liveIds: string[], orders: readonly Order[]) {
  const live = new Set(liveIds);
  const open = orders.filter((o) => live.has(o.id) && isOrderOpen(o.status));
  if (!open.length) return [];
  const store = getStore();
  const ids = open.map((o) => o.id);
  const [steps, milestones, downPayments, lpcoIds, noSealArt] =
    await Promise.all([
      store.list("import_steps", { filter: { orderId: ids } }),
      store.list("order_milestones", { filter: { orderId: ids } }),
      store.list("requirements", {
        filter: { orderId: ids, key: "down_payment" },
      }),
      lpcoOrderIds(ids),
      ordersWithoutSealArt(open),
    ]);
  const stepsOf = groupByOrder(steps);
  const milestonesOf = groupByOrder(milestones);
  const paymentsOf = groupByOrder(downPayments);
  const out: Array<{
    orderId: string;
    key: string;
    role: string;
    party: string;
  }> = [];
  for (const order of open) {
    const own = stepsOf.get(order.id) ?? [];
    const rows = milestonesOf.get(order.id) ?? [];
    const samples =
      rows.some((m) => m.key === "samples" && m.status === "active") &&
      (await samplesApply(order).catch(() => false));
    for (const key of openImportStepKeys(order, own, {
      certification: own.some((s) => s.key.startsWith("cert_")),
      samples,
      lpco: lpcoIds.has(order.id),
      milestones: rows,
      downPayment: downPaymentStateOf(paymentsOf.get(order.id) ?? []),
      sealArt: !noSealArt.has(order.id),
    })) {
      const role = stepTemplate(key).actor as Role;
      const field = ROLE_PARTY_FIELD[role];
      const party = field ? (order[field] as string | null) : null;
      const step = flowStepOfImportKey(key);
      // Enviado e esperando a conferência de outro: a vez não é mais dele.
      const sent = own.some((s) => s.key === key && s.status === "submitted");
      if (party && step && !sent)
        if (importStepReached(order, rows, stepId(step), key, own))
          out.push({ orderId: order.id, key, role, party });
    }
  }
  return out;
}

function groupByOrder<T extends { orderId: string }>(rows: readonly T[]) {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const list = map.get(r.orderId);
    if (list) list.push(r);
    else map.set(r.orderId, [r]);
  }
  return map;
}

async function writeSnapshot(snapshot: Snapshot) {
  const store = getStore();
  const row = {
    id: KEY,
    key: KEY,
    version: VERSION,
    data: snapshot,
    validUntil: new Date(
      Date.parse(snapshot.computedAt) + VALID_MS,
    ).toISOString(),
    computedAt: snapshot.computedAt,
  };
  if (store.upsertMany) {
    await store.upsertMany("kpi_snapshots", [row]);
    return;
  }
  const { id, ...rest } = row;
  if (await store.get("kpi_snapshots", id))
    await store.update("kpi_snapshots", id, rest);
  else await store.create("kpi_snapshots", row);
}

/**
 * As atividades prontas. Vencida, devolve a última e refaz depois da
 * resposta; sem nenhuma, ou fora de uma requisição, calcula antes.
 */
async function readSnapshot(now: Date): Promise<Snapshot> {
  const row = await getStore()
    .get("kpi_snapshots", KEY)
    .catch((e) => {
      if (isSchemaMissing(e)) return null;
      throw e;
    });
  const data = row?.data as Snapshot | undefined;
  if (data?.version !== VERSION) return rebuildPartnerActivity(now);
  if (Date.parse(data.computedAt) + VALID_MS > now.getTime()) return data;
  // De um dia para o outro o prazo vira: aí a conta sai antes da resposta.
  if (brasiliaDay(data.computedAt) !== brasiliaDay(now))
    return rebuildPartnerActivity(now);
  try {
    after(async () => {
      await rebuildPartnerActivity(new Date()).catch((e) =>
        console.error("[partner-activity] reconstrução", e),
      );
    });
  } catch {
    return rebuildPartnerActivity(now);
  }
  return data;
}

/**
 * As atividades da empresa (`owns` diz qual). As de teste (docs/CARGA_TESTE.md)
 * só aparecem para o login de teste: as pessoas reais medem trabalho real.
 */
export async function partnerActivity(
  user: Pick<User, "id">,
  owns: (partyId: string) => boolean,
  now = new Date(),
): Promise<{ facts: ActivityFact[]; computedAt: string }> {
  const snapshot = await readSnapshot(now);
  const testing = isTestId(user.id);
  return {
    computedAt: snapshot.computedAt,
    facts: snapshot.facts.filter(
      (f) => owns(f.party) && isTestId(f.orderId ?? f.party) === testing,
    ),
  };
}
