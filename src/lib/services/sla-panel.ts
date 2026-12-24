import "server-only";
import { withoutTests } from "@/lib/test-seed/ids";
import { withoutPlaceholder } from "@/lib/placeholder-name";
import { indexBy, listByIds, listColumns } from "@/lib/db/lookup";

import {
  getStore,
  type Division,
  type JobLevel,
  type OrderMilestone,
  type Role,
  type StageKey,
  type User,
} from "@/lib/db";
import { WELLMIX_ROLES, isAdmin, isWellmix } from "@/lib/auth/permissions";
import { ForbiddenError } from "@/lib/auth/permissions";
import { MILESTONE_KEYS, type MilestoneKey } from "@/lib/milestones";
import { isOrderOpen } from "@/lib/order-status";
import {
  milestonePendingKey,
  openMilestoneRows,
  pendingByMilestone,
} from "./milestone-due";
import { storedMilestone } from "./order-milestones";
import {
  dueBucket,
  pendingTasksFor,
  taskMilestone,
  type TaskDue,
  type TaskKind,
} from "./tasks";
import { visibleTeamIds, wellmixTeam } from "./team";
import { hierarchyIssues, type HierarchyIssue } from "@/lib/team-hierarchy";
import { brasiliaDay } from "@/lib/dates";
import { daysUntil } from "@/lib/due";

/*
 * Painel de SLA (docs/SLA_PANEL.md). Cada pendência da Wellmix cai no painel
 * do operador responsável pela carteira do cliente dela; o que está atrasado
 * com um parceiro (fornecedor, agência, companhia marítima, despachante,
 * transportador) aparece à parte, para ele cobrar. Quem vê quem: o
 * administrador vê todos e o que está "sem responsável"; os demais, o próprio
 * painel e o de todos abaixo deles na equipe. Só leitura.
 */

/** Pendências sem cliente com responsável. */
export const UNASSIGNED = "unassigned";
/** Visão "todos" (de quem o login vê). */
export const ALL = "all";

export interface SlaItem {
  /** "task": a Wellmix deve; "partner": um parceiro está atrasado. */
  source: "task" | "partner";
  kind: TaskKind | "partner_stage" | "supplier_request";
  title: string;
  detail: string;
  link: string;
  dueAt: string | null;
  due: TaskDue;
  daysLeft: number | null;
  customerId: string | null;
  customerName: string | null;
  /** Operador responsável (ou UNASSIGNED). */
  ownerId: string;
  stageKey?: StageKey;
  /**
   * Marco do pedido (fase 4c, docs/MILESTONES.md): o que a tela mostra no
   * lugar da etapa. Nulo fora dos marcos (solicitação ao fornecedor).
   */
  milestone: MilestoneKey | null;
  /** Parceiro: papéis de quem está devendo (a tela traduz). */
  waitingOn?: Role[];
  /** Parceiro: nome da empresa que está devendo, quando há uma só. */
  waitingParty?: string | null;
}

export interface SlaCounts {
  overdue: number;
  today: number;
  week: number;
  later: number;
  partnerLate: number;
}

export interface SlaPerson {
  id: string;
  name: string;
  jobLevel: JobLevel | null;
  /** Cargo, área e funções (R9): o painel mostra tudo da pessoa. */
  positionId: string | null;
  areaId: string | null;
  functions: string[];
  managerUserId: string | null;
  /** Profundidade na árvore do que o login vê (0 = topo). */
  depth: number;
  /** Divisão que a pessoa atende (Wellmix ou WellKids). */
  division: Division | null;
  counts: SlaCounts;
  /** Marcos concluídos nos últimos 30 dias: no prazo / total com prazo. */
  onTime: { done: number; total: number };
}

/**
 * Marco do pedido concluído nos últimos 30 dias (com prazo): a linha do
 * indicador "no prazo". Desde a fase 5c, de `order_milestones` (prazo e
 * conclusão gravados); antes era a etapa.
 */
export interface SlaDoneRow {
  orderId: string;
  orderNumber: number;
  link: string;
  /** Etapa antiga (antes da fase 5c); os marcos não têm. */
  stageKey?: StageKey;
  /** Marco concluído. */
  milestone: MilestoneKey | null;
  dueAt: string;
  completedAt: string;
  onTime: boolean;
  /** Operador responsável (ou UNASSIGNED). */
  ownerId: string;
  customerId: string | null;
  customerName: string | null;
}

export interface SlaBoard {
  people: SlaPerson[];
  /** Linha "Sem responsável" (só o admin vê). */
  unassigned: SlaPerson | null;
  /** O que está escolhido: id de pessoa, UNASSIGNED ou ALL. */
  selected: string;
  items: SlaItem[];
  /** Totais do que está escolhido. */
  totals: SlaCounts;
  onTime: { done: number; total: number };
  /** As etapas por trás de `onTime` (mais recentes primeiro), para a tabela do cartão. */
  recentDone: SlaDoneRow[];
  /** O login tem equipe (ou é admin): mostra a tabela da equipe. */
  manages: boolean;
  /**
   * Os mesmos números da visão escolhida por marco (fase 4c): pendências,
   * atrasadas, com parceiros e etapas no prazo. Na ordem dos 16; nulo
   * (fora dos marcos) no fim. Só marcos com algum número.
   */
  byMilestone: SlaMilestoneRow[];
  /**
   * Saúde da árvore do "Responde a" (R9): referências inválidas, ciclos e o
   * aviso de nível. Só o administrador (vazio para os demais).
   */
  issues: HierarchyIssue[];
  /**
   * Mudanças de acesso na equipe que o login vê, nos últimos 30 dias (R1 e
   * D2): o Gestor vê o impacto na própria equipe; o administrador, em todos.
   * Vazio para quem não tem equipe.
   */
  accessChanges: SlaAccessChange[];
}

/** Uma mudança de acesso de alguém da equipe (Auditoria). */
export interface SlaAccessChange {
  id: string;
  at: string;
  /** Quem mudou (o administrador). */
  byName: string;
  personId: string;
  personName: string;
  /** Mudou a regra de uma função (com o que a pessoa ganhou e perdeu) ou o cadastro da pessoa. */
  kind: "function" | "member";
  fnKey: string | null;
  gainedScreens: string[];
  lostScreens: string[];
  gainedActions: string[];
  lostActions: string[];
}

export interface SlaMilestoneRow {
  milestone: MilestoneKey | null;
  counts: SlaCounts;
  onTime: { done: number; total: number };
}

/** Agrupa pendências e etapas concluídas pelo marco (ordem dos 16). */
export function groupByMilestone(
  items: readonly Pick<SlaItem, "milestone" | "source" | "due">[],
  done: readonly Pick<SlaDoneRow, "milestone" | "onTime">[],
): SlaMilestoneRow[] {
  const rows = new Map<MilestoneKey | null, SlaMilestoneRow>();
  const row = (milestone: MilestoneKey | null) => {
    let found = rows.get(milestone);
    if (!found) {
      found = {
        milestone,
        counts: emptyCounts(),
        onTime: { done: 0, total: 0 },
      };
      rows.set(milestone, found);
    }
    return found;
  };
  for (const i of items) addTo(row(i.milestone).counts, i as SlaItem);
  for (const st of done) {
    const r = row(st.milestone);
    r.onTime.total++;
    if (st.onTime) r.onTime.done++;
  }
  const order: Array<MilestoneKey | null> = [...MILESTONE_KEYS, null];
  return order.flatMap((k) => (rows.has(k) ? [rows.get(k)!] : []));
}

const emptyCounts = (): SlaCounts => ({
  overdue: 0,
  today: 0,
  week: 0,
  later: 0,
  partnerLate: 0,
});

function addTo(counts: SlaCounts, item: SlaItem) {
  if (item.source === "partner") counts.partnerLate++;
  else if (item.due === "overdue") counts.overdue++;
  else if (item.due === "today") counts.today++;
  else if (item.due === "week") counts.week++;
  else counts.later++;
}

/** Etapa concluída dentro do prazo (pelo dia em Brasília). */
function onTimeDay(completedAt: string, dueAt: string): boolean {
  return brasiliaDay(completedAt) <= brasiliaDay(dueAt);
}

/** Ordena a equipe como árvore (chefe, depois a equipe dele), com profundidade. */
function treeOrder(team: User[], visible: Set<string>) {
  const shown = team.filter((u) => visible.has(u.id));
  const ids = new Set(shown.map((u) => u.id));
  const roots = shown.filter(
    (u) => !u.managerUserId || !ids.has(u.managerUserId),
  );
  const out: Array<{ user: User; depth: number }> = [];
  const seen = new Set<string>();
  const walk = (u: User, depth: number) => {
    if (seen.has(u.id)) return;
    seen.add(u.id);
    out.push({ user: u, depth });
    for (const child of shown.filter((c) => c.managerUserId === u.id))
      walk(child, depth + 1);
  };
  for (const r of roots) walk(r, 0);
  // Ciclo no cadastro (ninguém é raiz): entra no fim, no nível 0.
  for (const u of shown) if (!seen.has(u.id)) walk(u, 0);
  return out;
}

/**
 * Painel do login (Wellmix). `selected`: id de alguém que ele vê, UNASSIGNED
 * (admin) ou ALL; vazio = padrão (quem tem equipe: todos; senão, o próprio).
 */
export async function slaBoardFor(
  viewer: User,
  selected?: string | null,
): Promise<SlaBoard> {
  if (!isWellmix(viewer)) throw new ForbiddenError();
  const store = getStore();
  const now = new Date();
  const team = await wellmixTeam();
  if (!team.some((u) => u.id === viewer.id)) team.push(viewer);
  const visible = visibleTeamIds(viewer, team);
  const admin = isAdmin(viewer);
  const manages = admin || visible.size > 1;

  const [tasks, partnerItems, recentDone] = await Promise.all([
    // Equipe: as pendências de certificação e artes de qualquer login da
    // Wellmix, cada uma com quem a recebeu como dono (acompanhamento).
    pendingTasksFor(viewer, { team: true }),
    partnerDelays(now),
    // Indicador pronto: as etapas concluídas com prazo dos últimos 30 dias
    // (antes: todas as etapas concluídas, ~31 mil, a cada abertura).
    readSlaDone(now),
  ]);
  // Só os clientes que aparecem (antes: todos os clientes, ~26 mil).
  const customerById = new Map<string, { name: string }>();
  const loadCustomers = async (ids: Array<string | null | undefined>) => {
    const missing = ids.filter((id) => id && !customerById.has(id));
    for (const p of await listByIds(store, "parties", missing))
      if (p.type === "customer") customerById.set(p.id, p);
  };
  await loadCustomers([
    ...tasks.map((t) => t.customerId),
    ...partnerItems.map((p) => p.customerId),
  ]);
  // Dono: o analista da solicitação/do pedido, se ainda é da equipe ativa.
  const teamIds = new Set(team.map((u) => u.id));
  const ownerFor = (ownerUserId: string | null | undefined) =>
    ownerUserId && teamIds.has(ownerUserId) ? ownerUserId : UNASSIGNED;

  const all: SlaItem[] = [
    ...tasks.map((t): SlaItem => ({
      source: "task",
      kind: t.kind,
      title: t.title,
      detail: t.detail,
      link: t.link,
      dueAt: t.dueAt,
      due: t.due,
      daysLeft: t.daysLeft,
      customerId: t.customerId ?? null,
      customerName: t.customerId
        ? (customerById.get(t.customerId)?.name ?? null)
        : null,
      ownerId: ownerFor(t.ownerUserId),
      stageKey: t.stageKey,
      milestone: t.milestone ?? taskMilestone(t),
    })),
    ...partnerItems.map((p) => ({
      ...p,
      customerName: p.customerId
        ? (customerById.get(p.customerId)?.name ?? null)
        : null,
      ownerId: ownerFor(p.ownerUserId),
    })),
  ];
  const mine = all.filter(
    (i) => visible.has(i.ownerId) || (admin && i.ownerId === UNASSIGNED),
  );

  // Marcos concluídos nos últimos 30 dias (com prazo): no prazo ou não.
  const since = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const doneStages = recentDone.filter(
    (s) =>
      !!s.completedAt &&
      !!s.dueAt &&
      s.completedAt >= since &&
      !isOffFlowMilestone(s.key),
  );
  const orderIds = [...new Set(doneStages.map((s) => s.orderId))];
  const orders = orderIds.length
    ? await store.list("orders", { filter: { id: orderIds } })
    : [];
  await loadCustomers(orders.map((o) => o.customerId));
  const stageOwner = new Map(
    doneStages.map((s) => [
      s.id,
      ownerFor(orders.find((o) => o.id === s.orderId)?.ownerUserId),
    ]),
  );
  const onTimeFor = (match: (ownerId: string) => boolean) => {
    const of = doneStages.filter((s) => match(stageOwner.get(s.id)!));
    return {
      total: of.length,
      done: of.filter((s) => onTimeDay(s.completedAt!, s.dueAt!)).length,
    };
  };
  const countsFor = (match: (ownerId: string) => boolean) => {
    const c = emptyCounts();
    for (const i of mine) if (match(i.ownerId)) addTo(c, i);
    return c;
  };

  const people: SlaPerson[] = treeOrder(team, visible).map(
    ({ user, depth }) => ({
      id: user.id,
      name: user.name,
      jobLevel: user.jobLevel ?? null,
      positionId: user.positionId ?? null,
      areaId: user.areaId ?? null,
      functions: [...(user.functions ?? [])],
      managerUserId: user.managerUserId ?? null,
      depth,
      division: user.division ?? null,
      counts: countsFor((o) => o === user.id),
      onTime: onTimeFor((o) => o === user.id),
    }),
  );
  const unassigned: SlaPerson | null = admin
    ? {
        id: UNASSIGNED,
        name: "",
        jobLevel: null,
        positionId: null,
        areaId: null,
        functions: [],
        managerUserId: null,
        depth: 0,
        division: null,
        counts: countsFor((o) => o === UNASSIGNED),
        onTime: onTimeFor((o) => o === UNASSIGNED),
      }
    : null;

  // Escolha: só quem o login vê; o resto cai no padrão.
  const valid =
    selected === ALL ||
    (selected === UNASSIGNED && admin) ||
    (!!selected && visible.has(selected));
  const pick = valid ? selected! : manages ? ALL : viewer.id;
  const match = (o: string) => (pick === ALL ? true : o === pick);
  const items = mine
    .filter((i) => match(i.ownerId))
    .sort(
      (a, b) =>
        (a.daysLeft ?? Number.POSITIVE_INFINITY) -
        (b.daysLeft ?? Number.POSITIVE_INFINITY),
    );
  // "No prazo" olha o mesmo conjunto de pessoas que as pendências.
  const onTimeMatch =
    pick === ALL
      ? (o: string) => visible.has(o) || (admin && o === UNASSIGNED)
      : match;
  const stageRows: SlaDoneRow[] = doneStages
    .filter((s) => onTimeMatch(stageOwner.get(s.id)!))
    .map((s) => {
      const order = orders.find((o) => o.id === s.orderId);
      return {
        orderId: s.orderId,
        orderNumber: order?.number ?? 0,
        link: `/app/orders/${s.orderId}`,
        milestone: storedMilestone(s.key),
        dueAt: s.dueAt!,
        completedAt: s.completedAt!,
        onTime: onTimeDay(s.completedAt!, s.dueAt!),
        ownerId: stageOwner.get(s.id)!,
        customerId: order?.customerId ?? null,
        customerName: order?.customerId
          ? (customerById.get(order.customerId)?.name ?? null)
          : null,
      };
    })
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  return {
    people,
    unassigned,
    selected: pick,
    items,
    totals: countsFor(match),
    onTime: onTimeFor(onTimeMatch),
    recentDone: stageRows,
    manages,
    byMilestone: groupByMilestone(items, stageRows),
    issues: admin ? await teamIssues(team) : [],
    accessChanges: manages ? await accessChangesFor(visible, now) : [],
  };
}

/**
 * Saúde da árvore (R9): com os logins desativados, para separar quem saiu de
 * quem não existe.
 */
async function teamIssues(team: User[]): Promise<HierarchyIssue[]> {
  const all = await getStore().list("users", {
    filter: { role: WELLMIX_ROLES },
  });
  return hierarchyIssues(team, all);
}

/**
 * Mudanças de acesso dos últimos 30 dias de quem o login vê (R1 e D2): a
 * regra de uma função (com o que cada pessoa ganhou e perdeu, gravado na
 * Auditoria ao salvar) e o cadastro da pessoa (funções, telas, cargo...).
 */
async function accessChangesFor(
  visible: Set<string>,
  now: Date,
): Promise<SlaAccessChange[]> {
  const since = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const store = getStore();
  const log = await store.list("audit_log", {
    filter: { action: ["team.function_permissions", "team.member"] },
    orderBy: "createdAt",
    direction: "desc",
    limit: 300,
  });
  const recent = log.filter((e) => e.createdAt >= since);
  const users = await listByIds(store, "users", [
    ...new Set(recent.flatMap((e) => [e.userId, e.entityId]).filter(Boolean)),
  ] as string[]);
  const nameOf = (id: string | null | undefined) =>
    (id && users.find((u) => u.id === id)?.name) || "—";
  const out: SlaAccessChange[] = [];
  for (const e of recent) {
    if (e.action === "team.member") {
      if (!visible.has(e.entityId)) continue;
      out.push({
        id: e.id,
        at: e.createdAt,
        byName: nameOf(e.userId),
        personId: e.entityId,
        personName: nameOf(e.entityId),
        kind: "member",
        fnKey: null,
        gainedScreens: [],
        lostScreens: [],
        gainedActions: [],
        lostActions: [],
      });
      continue;
    }
    const after = (e.after ?? {}) as {
      key?: string;
      impact?: Array<{
        id: string;
        name: string;
        gainedLinks?: string[];
        lostLinks?: string[];
        gainedScreens?: string[];
        lostScreens?: string[];
        gainedActions?: string[];
        lostActions?: string[];
      }>;
    };
    for (const row of after.impact ?? []) {
      if (!visible.has(row.id)) continue;
      out.push({
        id: `${e.id}:${row.id}`,
        at: e.createdAt,
        byName: nameOf(e.userId),
        personId: row.id,
        personName: row.name,
        kind: "function",
        fnKey: after.key ?? null,
        // Com os links do menu das telas divididas (menu-links.ts).
        gainedScreens: [
          ...(row.gainedScreens ?? []),
          ...(row.gainedLinks ?? []),
        ],
        lostScreens: [...(row.lostScreens ?? []), ...(row.lostLinks ?? [])],
        gainedActions: row.gainedActions ?? [],
        lostActions: row.lostActions ?? [],
      });
    }
  }
  return out.slice(0, 50);
}

/**
 * Atrasos de parceiros (para o operador cobrar): etapa do pedido vencida com
 * pendência de parceiro e solicitação ao fornecedor com o SLA estourado.
 */
async function partnerDelays(
  now: Date,
): Promise<
  Array<
    Omit<SlaItem, "customerName" | "ownerId"> & { ownerUserId: string | null }
  >
> {
  const store = getStore();
  // Fase 5c: os marcos em andamento gravados (prazo de `order_milestones`).
  const rows = await openMilestoneRows();
  // Nomes só dos parceiros que aparecem (antes: a tabela inteira, ~32 mil).
  const partyNames = new Map<string, string>();
  const loadNames = async (ids: Array<string | null | undefined>) => {
    const missing = ids.filter((id) => id && !partyNames.has(id));
    for (const p of await listByIds(store, "parties", missing))
      partyNames.set(p.id, p.name);
  };
  const name = (id: string | null | undefined) =>
    (id && partyNames.get(id)) || null;
  const out: Array<
    Omit<SlaItem, "customerName" | "ownerId"> & { ownerUserId: string | null }
  > = [];
  const late = (dueAt: string | null) => {
    const daysLeft = daysUntil(dueAt, now);
    return { daysLeft, due: dueBucket(daysLeft) };
  };

  // Marcos vencidos esperando parceiro.
  const lateRows = rows.filter(
    (m) => !isOffFlowMilestone(m.key) && late(m.dueAt).due === "overdue",
  );
  if (lateRows.length) {
    const orderIds = [...new Set(lateRows.map((m) => m.orderId))];
    const [orders, pending] = await Promise.all([
      store.list("orders", { filter: { id: orderIds } }),
      pendingByMilestone(orderIds),
    ]);
    await loadNames(
      orders.flatMap((o) => [
        o.supplierId,
        o.agencyId,
        o.brokerId,
        o.shippingLineId,
        o.carrierId,
        o.comexId,
        o.logisticsId,
        o.ocpId,
        o.marketingAgencyId,
        o.customerId,
      ]),
    );
    const orderById = indexBy(orders, "id");
    for (const m of lateRows) {
      const order = orderById.get(m.orderId);
      if (!order || !isOrderOpen(order.status)) continue;
      const partnerReqs = (
        pending.get(milestonePendingKey(m.orderId, m.key)) ?? []
      ).filter((r) => !(WELLMIX_ROLES as readonly string[]).includes(r.role));
      const roles = [...new Set(partnerReqs.map((r) => r.role))];
      if (!roles.length) continue;
      const field: Partial<Record<Role, keyof typeof order>> = {
        supplier: "supplierId",
        agency: "agencyId",
        broker: "brokerId",
        shipping_line: "shippingLineId",
        carrier: "carrierId",
        comex: "comexId",
        logistics: "logisticsId",
        ocp: "ocpId",
        marketing_agency: "marketingAgencyId",
        customer: "customerId",
      };
      const parties = roles
        .map((r) => (field[r] ? name(order[field[r]!] as string | null) : null))
        .filter(Boolean);
      const { daysLeft, due } = late(m.dueAt);
      out.push({
        source: "partner",
        kind: "partner_stage",
        title: `Pedido #${order.number}`,
        detail: partnerReqs.map((r) => withoutPlaceholder(r.label)).join(", "),
        link: `/app/orders/${order.id}`,
        dueAt: m.dueAt,
        due,
        daysLeft,
        customerId: order.customerId,
        ownerUserId: order.ownerUserId ?? null,
        milestone: storedMilestone(m.key),
        waitingOn: roles,
        waitingParty: parties.length === 1 ? parties[0] : null,
      });
    }
  }

  // Solicitação ao fornecedor com o SLA da negociação estourado (minutos,
  // desde a abertura): esperando o fornecedor ou a decisão da Wellmix.
  const supplierRequests = await store
    .list("supplier_requests", { filter: { status: ["open", "answered"] } })
    .catch(() => []);
  if (supplierRequests.length) {
    const { getSettings } = await import("@/lib/settings");
    const { negotiationTurn, supplierRequestLate, supplierRequestSlaDue } =
      await import("@/lib/supplier-requests");
    const minutes = (await getSettings()).supplierRequestSlaMinutes;
    await loadNames(supplierRequests.map((r) => r.supplierId));
    for (const r of supplierRequests) {
      if (!supplierRequestLate(r, minutes, now)) continue;
      const dueAt = supplierRequestSlaDue(r, minutes);
      const waiting = negotiationTurn(r) === "supplier";
      // A vez da Wellmix já é pendência ("Decidir a resposta do
      // fornecedor", docs/TURNS.md) e entra pelas Pendências da equipe.
      if (!waiting) continue;
      out.push({
        source: waiting ? "partner" : "task",
        kind: "supplier_request",
        title:
          `Pre-order nº ${r.number}: ${r.item.description ?? r.item.productName ?? ""}`.trim(),
        detail: "",
        link: `/app/supplier-requests/${r.id}`,
        dueAt,
        due: "overdue",
        daysLeft: daysUntil(dueAt, now),
        customerId: null,
        ownerUserId: r.createdByUserId,
        milestone: null,
        ...(waiting
          ? {
              waitingOn: ["supplier" as Role],
              waitingParty: name(r.supplierId),
            }
          : {}),
      });
    }
  }

  // Venda aguardando o cliente confirmar, com o prazo vencido (dono,
  // 18/11/2026; docs/TURNS.md): a vez é do cliente; a Wellmix acompanha.
  const awaiting = (
    await store
      .list("requests", { filter: { status: "AWAITING_CUSTOMER" } })
      .catch(() => [])
  ).filter((r) => r.deadline && daysUntil(r.deadline, now)! < 0);
  if (awaiting.length) {
    await loadNames(awaiting.map((r) => r.customerId));
    const seen = new Set<string>();
    for (const r of awaiting) {
      // Uma linha por encomenda (o lote confirma junto).
      const key = r.groupId ?? r.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        source: "partner",
        kind: "customer_confirm",
        title: `Encomenda nº ${r.number ?? "—"}: confirmar pedido`,
        detail: r.productName,
        link: `/app/requests/${r.id}`,
        dueAt: r.deadline,
        due: "overdue",
        daysLeft: daysUntil(r.deadline, now),
        customerId: r.customerId,
        ownerUserId: r.ownerUserId ?? null,
        milestone: null,
        waitingOn: ["customer" as Role],
        waitingParty: name(r.customerId),
      });
    }
  }

  return out;
}

/* ------------------------------------------------------------------------ */
/* Indicador pronto: etapas concluídas no prazo (docs/RESUMOS.md)             */
/* ------------------------------------------------------------------------ */

const SLA_DONE_KEY = "sla.done";
/**
 * Formato do indicador. 2 (fase 5c): os marcos concluídos com prazo
 * (`order_milestones`), no lugar das etapas. 3 (fase 5g): a lista no campo
 * `done` (antes `stages`).
 */
const SLA_DONE_VERSION = 3;
const WINDOW_MS = 30 * 86_400_000;

/** Marco concluído com prazo (a chave é a do marco). */
type DoneRow = Pick<
  OrderMilestone,
  "id" | "orderId" | "key" | "dueAt" | "completedAt"
>;

/**
 * Marco fora do fluxo (o Sinal, que só tinha por trás a etapa antiga do
 * pagamento ao fornecedor, cobrado em Contas a pagar): não conta prazo, como
 * a etapa antes (fase 5g: a regra fica no marco).
 */
const OFF_FLOW_MILESTONES: readonly string[] = ["down-payment"];

export const isOffFlowMilestone = (key: string): boolean =>
  OFF_FLOW_MILESTONES.includes(key);

interface SlaDone {
  version: number;
  computedAt: string;
  validUntil: string | null;
  done: DoneRow[];
}

/**
 * Refaz o indicador: os marcos concluídos com prazo nos últimos 30 dias.
 * Vale até o primeiro deles sair da janela; um marco gravado com prazo
 * refaz antes (`noteMilestoneWrite`, src/lib/db/summary-dirty.ts).
 */
export async function rebuildSlaDone(now: Date = new Date()): Promise<SlaDone> {
  const store = getStore();
  const rows = await listColumns(
    store,
    "order_milestones",
    ["orderId", "key", "dueAt", "completedAt"],
    { filter: { status: "done" } },
  ).catch(() => [] as DoneRow[]);
  const since = new Date(now.getTime() - WINDOW_MS).toISOString();
  // O "no prazo" mede o trabalho de verdade (docs/CARGA_TESTE.md).
  const done = withoutTests(rows).filter(
    (s) =>
      !!s.completedAt &&
      !!s.dueAt &&
      s.completedAt >= since &&
      !isOffFlowMilestone(s.key),
  );
  const leaves = done.map((s) => Date.parse(s.completedAt!) + WINDOW_MS);
  const snapshot: SlaDone = {
    version: SLA_DONE_VERSION,
    computedAt: now.toISOString(),
    validUntil: leaves.length
      ? new Date(Math.min(...leaves)).toISOString()
      : null,
    done: done.map((s) => ({
      id: s.id,
      orderId: s.orderId,
      key: s.key,
      dueAt: s.dueAt,
      completedAt: s.completedAt,
    })),
  };
  const row = {
    id: SLA_DONE_KEY,
    key: SLA_DONE_KEY,
    version: SLA_DONE_VERSION,
    data: snapshot,
    validUntil: snapshot.validUntil,
    computedAt: snapshot.computedAt,
  };
  try {
    if (store.upsertMany) await store.upsertMany("kpi_snapshots", [row]);
    else {
      const { id, ...rest } = row;
      if (await store.get("kpi_snapshots", id))
        await store.update("kpi_snapshots", id, rest);
      else await store.create("kpi_snapshots", row);
    }
  } catch (error) {
    // Tabela ainda não publicada: o painel usa o que acabou de calcular.
    console.error("[sla] indicador não gravado", error);
  }
  return snapshot;
}

/** Os marcos concluídos com prazo dos últimos 30 dias (indicador pronto). */
async function readSlaDone(now: Date): Promise<DoneRow[]> {
  const { flushSummaryChanges } = await import("@/lib/db/summary-dirty");
  await flushSummaryChanges();
  const row = await getStore()
    .get("kpi_snapshots", SLA_DONE_KEY)
    .catch(() => null);
  const data = row?.data as SlaDone | undefined;
  if (
    data &&
    data.version === SLA_DONE_VERSION &&
    (!data.validUntil || Date.parse(data.validUntil) > now.getTime())
  )
    return data.done;
  return (await rebuildSlaDone(now)).done;
}
