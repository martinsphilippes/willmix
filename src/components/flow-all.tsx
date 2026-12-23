import Link from "next/link";
import type { Translate } from "@/i18n";
import { childKindLabel, childrenCountLabel } from "@/lib/order-kind";
import { laneTurnRole } from "@/lib/purchase-lanes";
import {
  MILESTONE_KEYS,
  orderMilestoneText,
  type MilestoneKey,
} from "@/lib/milestones";
import { getStore } from "@/lib/db";
import type { FlowEntity } from "@/lib/services/flow";
import { orderInStepHref, stepId, type FlowStep } from "@/lib/flow";
import { elsewhereOf, openSummary } from "@/lib/flow-open-summary";
import {
  Badge,
  Empty,
  OpenLink,
  Table,
  Td,
  Th,
  formatDate,
  rowClass,
} from "./ui";
import { ChildrenToggle } from "./children-toggle";
import { ActionsTd, ActionsTh } from "./table-parts";
import {
  preProductionCells,
  purchaseOrderCells,
} from "@/lib/services/pre-production-cells";
import {
  PreProductionHeads,
  PreProductionTds,
  purchaseValueText,
} from "./pre-production-cells";
import { loadOrderCells } from "@/lib/services/order-cells";
import {
  OrderStandardHeads,
  OrderTermsTds,
  OrderTotalsTds,
  orderHeadText,
} from "./order-standard-cells";
import { partyOfRole, turnTone, turnWaitingKey } from "@/lib/turn";
import { ClampText } from "./clamp-text";
import { StatusLink } from "./status-link";
import {
  ShippingPendingItem,
  SplitProgressNote,
  shippingParty,
} from "./step-pending";
import {
  shippingProgressOf,
  splitProgressOf,
} from "@/lib/services/shipping-progress";
import { StepTouchHeads, StepTouchTds } from "./step-touch-cells";
import { stepTouchCells } from "@/lib/services/step-touch";
import type { User } from "@/lib/db/schema";
import {
  currentMilestone,
  milestoneTitle,
  type MilestoneView,
} from "@/lib/milestones";
import {
  ContractHead,
  ContractTd,
  loadContractSignatures,
} from "./flow-contract-cell";

/*
 * Aba "Todos no passo" (dono, 14/11/2026; docs/FLOW_MENU.md): todos os
 * pedidos que estão no passo agora, de qualquer responsável, com o que está
 * aberto nele, a etapa do pedido, o fornecedor e há quantos dias; o link
 * abre o detalhe do pedido.
 */

const DAY = 86_400_000;

export async function FlowAll({
  user,
  step,
  entities,
  t,
  partner = false,
  seeValue = false,
  paged = false,
  pages,
  emptyText,
  back,
  now = new Date(),
}: {
  /** Endereço da tabela (a volta do envio do contrato assinado). */
  back?: string;
  /** Quem vê (as colunas do 1º acesso e do 1º download, pela regra dele). */
  user: User;
  step: FlowStep;
  /** Parceiro: os pedidos dele, sem a coluna do fornecedor. */
  partner?: boolean;
  /** Valor total do pedido: só com "Ver valores e margem". */
  seeValue?: boolean;
  /**
   * Uma página da lista (Wellmix, 50 por página): a busca e as páginas são
   * as da tela, em todos os pedidos do passo; a tabela fica sem a busca e as
   * páginas dela, que só olhavam esta página (dono, 17/11/2026).
   */
  paged?: boolean;
  /** Quantas páginas a lista do servidor tem. */
  pages?: number;
  /** Texto de "nada" no lugar do padrão (ex.: a busca não achou). */
  emptyText?: string;
  entities: FlowEntity[];
  t: Translate;
  now?: Date;
}) {
  const here = stepId(step);
  if (!entities.length)
    return <Empty>{emptyText ?? t("flow.all.empty")}</Empty>;
  /* Pai e filhos (dono, 17/12/2026): o pedido pai numa linha e, embaixo
     dele, só as entregas que estão no passo agora (as em espera, de data
     futura, e as que já passaram não entram na lista do passo); as entregas
     abrem pelo pai, como as programações na Consulta. O pai que não está no
     passo é lido só para a linha dele. */
  const inStep = new Set(entities.map((e) => e.order.id));
  const missingParents = [
    ...new Set(
      entities
        .map((e) => e.order.parentOrderId)
        .filter((x): x is string => !!x && !inStep.has(x)),
    ),
  ];
  const loadedParents = missingParents.length
    ? await getStore()
        .list("orders", { filter: { id: missingParents } })
        .catch(() => [])
    : [];
  const parentOrders = new Map(loadedParents.map((o) => [o.id, o]));
  type Order = FlowEntity["order"];
  type Group = {
    order: Order;
    entity: FlowEntity | null;
    children: FlowEntity[];
  };
  const groups: Group[] = [];
  const groupOf = new Map<string, Group>();
  const ensure = (order: Order, entity: FlowEntity | null) => {
    const found = groupOf.get(order.id);
    if (found) {
      if (entity) found.entity = entity;
      return found;
    }
    const g: Group = { order, entity, children: [] };
    groupOf.set(order.id, g);
    groups.push(g);
    return g;
  };
  for (const e of entities) {
    const parentId = e.order.parentOrderId;
    const parent = parentId
      ? (entities.find((x) => x.order.id === parentId)?.order ??
        parentOrders.get(parentId))
      : undefined;
    // O parceiro só vê o pai do mesmo fornecedor.
    if (parent && (!partner || parent.supplierId === e.order.supplierId)) {
      ensure(parent, null).children.push(e);
    } else ensure(e.order, e);
  }
  /* Pedidos e Contrato (dono, 17/12/2026): o Master control abre e fecha
     todos os pedidos filhos (entregas e amostras), também os em espera e os
     que não estão no passo agora, para baixar o contrato de qualquer um. */
  const manager = here === "order/orders";
  const contractColumn = manager || here === "order/contract";
  if (contractColumn && groups.length) {
    const children = await getStore()
      .list("orders", {
        filter: { parentOrderId: groups.map((g) => g.order.id) },
      })
      .catch(() => [] as Order[]);
    for (const child of children) {
      if (child.status === "CANCELLED") continue;
      const g = groupOf.get(child.parentOrderId ?? "");
      if (!g || g.children.some((c) => c.order.id === child.id)) continue;
      if (partner && child.supplierId !== g.order.supplierId) continue;
      // Já é uma linha da lista (no passo): fica embaixo do pai.
      const own = groupOf.get(child.id);
      if (own) {
        groups.splice(groups.indexOf(own), 1);
        groupOf.delete(child.id);
        g.children.push(own.entity ?? { order: child, items: [], since: null });
        continue;
      }
      g.children.push({ order: child, items: [], since: null });
    }
  }
  for (const g of groups) {
    if (!g.entity)
      g.entity = entities.find((x) => x.order.id === g.order.id) ?? null;
    g.children.sort(
      (a, b) =>
        (a.order.sampleOrder ? 1 : 0) - (b.order.sampleOrder ? 1 : 0) ||
        (a.order.roundIndex ?? 99) - (b.order.roundIndex ?? 99) ||
        (a.order.sampleIndex ?? 99) - (b.order.sampleIndex ?? 99) ||
        a.order.number - b.order.number,
    );
  }
  const grouped = groups.some((g) => g.children.length > 0);
  const allOrders = groups.flatMap((g) => [
    g.order,
    ...g.children.map((c) => c.order),
  ]);
  const supplierIds = [
    ...new Set(allOrders.map((o) => o.supplierId).filter(Boolean)),
  ];
  const parties =
    !partner && supplierIds.length
      ? await getStore().list("parties", { filter: { id: supplierIds } })
      : [];
  const nameOf = (id: string) => parties.find((p) => p.id === id)?.name ?? "—";
  /* Wellmix: a tabela padrão de pedidos (dono, 22 e 23/11/2026;
     docs/ORDER_TABLES.md), com as colunas do passo (o que está aberto e há
     quantos dias) no fim. As condições vêm da solicitação de cada pedido. O
     parceiro segue com a lista dele. */
  const cells = partner
    ? null
    : await loadOrderCells(
        allOrders.map((o) => ({
          key: o.id,
          requestIds: o.requestId ? [o.requestId] : [],
        })),
      ).catch(() => null);
  // 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md).
  const touches = await stepTouchCells({
    user,
    subject: "order",
    subjectIds: allOrders.map((o) => o.id),
    stepIds: [here],
  }).catch(() => null);
  // Visão gerencial (dono, 17/12/2026): a completude do marco atual, os
  // marcos concluídos, o prazo mais próximo e há quantos dias o pedido existe.
  const milestoneViews = manager
    ? await (async () => {
        const { ordersRelease } =
          await import("@/lib/services/order-milestones");
        return ordersRelease(allOrders.map((o) => o.id));
      })().catch(() => null)
    : null;
  const dueRows = manager
    ? await getStore()
        .list("order_milestones", {
          filter: { orderId: allOrders.map((o) => o.id) },
        })
        .catch(() => [])
    : [];
  const signatures = contractColumn
    ? await loadContractSignatures(allOrders.map((o) => o.id))
    : new Map();
  const tableBack = back ?? `/app/flow/${here}?tab=all`;
  // Pré-produção (dono, 18/12/2026): pagamento, início, ciência, ETD e
  // prazo da inspeção; itens e valor de compra do próprio pedido.
  const preProduction = here === "production/pre-production";
  // Amostra e Inspeção (dono, 22/12/2026): o que falta do pedido além dos
  // produtos (dados, caixas e validação) e o pedido desmembrado em inspeções.
  const packs =
    here === "production/sample" || here === "production/inspection";
  const viewer = partner ? partyOfRole(user.role) : "wellmix";
  const [pre, purchase, shipping, splits] = await Promise.all([
    preProduction
      ? preProductionCells(user, allOrders).catch(() => null)
      : Promise.resolve(null),
    partner
      ? Promise.resolve(null)
      : purchaseOrderCells(user, allOrders).catch(() => null),
    packs
      ? shippingProgressOf(entities.map((e) => e.order))
      : Promise.resolve(null),
    splitProgressOf(allOrders),
  ]);
  // Situação: o marco atual do pedido (o gravado; sem ele, pela situação).
  const situation = (order: Order) =>
    order.milestoneKey &&
    (MILESTONE_KEYS as readonly string[]).includes(order.milestoneKey)
      ? milestoneTitle(t, order.milestoneKey as MilestoneKey)
      : orderMilestoneText(t, order.status);
  const num = "whitespace-nowrap text-right tabular-nums";
  // Encerrado (dono, 08/12/2026): o pedido encerrado que segue no passo
  // (recebimento no CD em Retorno e Armazenagem, ou Vendas em aberto) leva o
  // selo, para não se confundir com os pedidos em andamento.
  const closedBadge = (status: string) =>
    status === "CLOSED" ? (
      <span
        className="ml-2"
        title={t("flow.all.closed.hint")}
        data-flow-all-closed=""
      >
        <Badge tone="neutral">{t("flow.all.closed")}</Badge>
      </span>
    ) : null;
  const numberCell = (
    order: Order,
    child: boolean,
    g: Group | null,
    href: string,
  ) => (
    <Td className="whitespace-nowrap font-medium text-zinc-900">
      {child ? (
        <span className="pl-5 text-zinc-500" aria-hidden>
          ↳{" "}
        </span>
      ) : null}
      {/* O nº abre o mesmo lugar do ícone da linha (P16). */}
      <Link
        href={href}
        className="hover:text-brand-700 hover:underline"
        data-flow-all-number=""
      >
        #{order.number}
      </Link>
      {child &&
      (order.roundIndex || order.sampleOrder || order.inspectionPart) ? (
        <span className="ml-1 text-xs font-normal text-zinc-500">
          {childKindLabel(t, order)}
        </span>
      ) : null}
      {closedBadge(order.status)}
      {order.held ? (
        <span
          className="ml-2"
          title={t("flow.all.held.hint")}
          data-flow-all-held=""
        >
          <Badge tone="neutral">{t("flow.all.held")}</Badge>
        </span>
      ) : null}
      {g && g.children.length ? (
        <ChildrenToggle
          id={order.id}
          label={childrenCountLabel(
            t,
            g.children.map((c) => c.order),
            "flow.all.children",
          )}
        />
      ) : null}
      <SplitProgressNote t={t} split={splits.get(order.id)} />
    </Td>
  );
  const renderRow = (
    order: Order,
    e: FlowEntity | null,
    child: boolean,
    g: Group | null,
  ) => {
    const since = e?.since ? Date.parse(e.since) : NaN;
    const days = Number.isFinite(since)
      ? Math.max(0, Math.floor((now.getTime() - since) / DAY))
      : null;
    // A retirada das amostras fecha sozinha com os dados e as caixas
    // aprovados: no lugar dela, a linha diz o que falta para isso.
    const extras = shipping?.get(order.id)?.pending ?? [];
    const all = e?.items ?? [];
    const rest = all.filter(
      (i) => !(i.kind === "import" && i.key === "samples_picked"),
    );
    const items = extras.length ? rest : all;
    const trading =
      parties.find((p) => p.id === order.supplierId)?.type === "trading";
    // Linha fina (dono, 24/11/2026): o aberto numa linha só, com o
    // "ver mais" (e os produtos ao abrir); o fornecedor também.
    const open = openSummary(items, t, here);
    const supplierName = nameOf(order.supplierId);
    const supplierCell =
      supplierName === "—" ? (
        "—"
      ) : (
        <ClampText
          text={supplierName}
          lines={1}
          more={t("requestSheet.more")}
          less={t("requestSheet.less")}
          className="max-w-[11rem]"
        />
      );
    // Tudo o que falta é de outro passo (o cadastro do Pedido novo), ou o
    // pai que só agrupa as entregas: abre o pedido.
    const elsewhere =
      items.length > 0 && items.every((i) => elsewhereOf(i, here) !== null);
    // O Master control abre sempre no pedido, com a visão geral de todos os
    // filhos (dono, 18/12/2026).
    const viewHref =
      !e ||
      elsewhere ||
      (here === "order/orders" && !!order.purchaseRounds?.length)
        ? `/app/orders/${encodeURIComponent(order.id)}`
        : orderInStepHref(step, order.id);
    // Uma informação por coluna (dono, 05/12/2026): quantos itens
    // abertos, o próximo deles e quantos produtos, cada um na sua.
    const first = items.length
      ? openSummary(items.slice(0, 1), t, here).text
      : "";
    const openCells = (
      <>
        <Td className={num} data-flow-all-open-count="">
          {items.length + extras.length || "—"}
        </Td>
        <Td
          className="min-w-[12rem] text-zinc-800"
          data-flow-all-elsewhere={elsewhere ? "" : undefined}
          data-flow-all-open=""
        >
          {first || (extras.length ? null : "—")}
          {extras.length ? (
            <ul className="mt-1 space-y-1 text-xs">
              {extras.map((p) => (
                <ShippingPendingItem
                  key={p.action}
                  t={t}
                  pending={p}
                  mine={p.party === viewer}
                  trading={trading}
                />
              ))}
            </ul>
          ) : null}
        </Td>
        <Td className={num} data-flow-all-open-products="">
          {open.products.length || "—"}
        </Td>
      </>
    );
    const views: MilestoneView[] = milestoneViews?.get(order.id)?.views ?? [];
    const currentKey = currentMilestone(views, order.status);
    const current = views.find((v) => v.key === currentKey) ?? null;
    const applicable = views.filter((v) => v.state !== "na");
    const doneCount = applicable.filter((v) => v.state === "done").length;
    const activeKeys = new Set(
      views.filter((v) => v.state === "active").map((v) => v.key),
    );
    const nextDue =
      dueRows
        .filter(
          (r) =>
            r.orderId === order.id &&
            activeKeys.has(r.key as MilestoneView["key"]) &&
            r.status !== "done" &&
            !!r.dueAt,
        )
        .map((r) => r.dueAt!)
        .sort()[0] ?? null;
    const late = !!nextDue && Date.parse(nextDue) < now.getTime();
    const ageDays = Math.max(
      0,
      Math.floor((now.getTime() - Date.parse(order.createdAt)) / DAY),
    );
    const managerCells = (
      <>
        <Td
          className="whitespace-nowrap"
          data-flow-all-completion={current?.percent ?? ""}
        >
          {current && current.total ? (
            <span
              className="inline-flex items-center gap-2"
              title={milestoneTitle(t, current.key)}
            >
              <span
                className="h-1.5 w-16 overflow-hidden rounded bg-zinc-200"
                aria-hidden
              >
                <span
                  className="block h-full bg-brand-600"
                  style={{ width: `${current.percent}%` }}
                />
              </span>
              <span className="tabular-nums">
                {current.percent}% ({current.done}/{current.total})
              </span>
            </span>
          ) : (
            "—"
          )}
        </Td>
        <Td className={num} data-flow-all-milestones="">
          {applicable.length ? `${doneCount}/${applicable.length}` : "—"}
        </Td>
        <Td
          className="whitespace-nowrap text-zinc-700"
          data-flow-all-parallel=""
        >
          {activeKeys.size || "—"}
        </Td>
        <Td
          className={`whitespace-nowrap tabular-nums ${late ? "font-semibold text-red-700" : ""}`}
          data-flow-all-due=""
        >
          {nextDue ? formatDate(nextDue, t) : "—"}
          {late ? ` · ${t("flow.all.late")}` : ""}
        </Td>
        <Td className="whitespace-nowrap" data-flow-all-age="">
          {t("flow.cases.days", { n: ageDays })}
        </Td>
      </>
    );
    const contractCell = contractColumn ? (
      <ContractTd
        t={t}
        user={user}
        order={order}
        signatures={signatures}
        back={tableBack}
      />
    ) : null;
    const viewCell = (
      <ActionsTd className={child ? "bg-zinc-50" : undefined}>
        {/* O ícone padrão de abrir (dono, 17/12/2026), na coluna presa à
            direita (P15). */}
        <OpenLink
          href={viewHref}
          label={t("flow.all.view")}
          data-flow-all-view=""
        />
      </ActionsTd>
    );
    const attrs = {
      key: order.id,
      className: `${rowClass}${child ? " bg-zinc-50/60" : ""}`,
      "data-flow-all-order": order.id,
      "data-flow-all-child": child ? "" : undefined,
      "data-child-row": child ? "" : undefined,
    };
    const daysCell = (
      <Td className="whitespace-nowrap">
        {days === null ? "—" : t("flow.cases.days", { n: days })}
      </Td>
    );
    if (!partner) {
      const cell = cells?.byKey.get(order.id);
      const requirements = items.flatMap((i) =>
        i.kind === "requirement" ? [i.requirement] : [],
      );
      // A arte e a arte final são da agência (dono, 17/12/2026).
      const turn =
        !requirements.length && extras.length
          ? shippingParty(extras[0], trading)
          : partyOfRole(laneTurnRole(requirements[0] ?? { key: "" }), {
              trading,
            });
      return (
        <tr {...attrs}>
          {numberCell(order, child, g, viewHref)}
          <OrderTermsTds
            t={t}
            cells={cell}
            createdAt={order.createdAt}
            compact
          />
          {/* Status: de quem é a vez no que está aberto no passo. */}
          <Td className="whitespace-nowrap">
            {turn ? (
              // O status leva ao lugar de agir (dono, 24/11/2026).
              <StatusLink tone={turnTone(turn)} href={viewHref}>
                {t(turnWaitingKey(turn))}
              </StatusLink>
            ) : (
              "—"
            )}
          </Td>
          {/* Situação: o marco atual do pedido (fora da visão gerencial de
              Pedidos, que mostra a completude; dono, 17/12/2026). */}
          {manager ? null : (
            <Td className="whitespace-nowrap">{situation(order)}</Td>
          )}
          {/* Prazo: o item do passo não guarda prazo próprio. */}
          <Td>—</Td>
          <Td className={num}>
            {purchase?.get(order.id)?.items ?? cell?.items ?? "—"}
          </Td>
          <Td className={num}>{cell?.deliveries ?? "—"}</Td>
          <OrderTotalsTds
            t={t}
            cells={cell}
            seeValue={seeValue}
            purchase={purchaseValueText(t, purchase?.get(order.id))}
          />
          <Td>{supplierCell}</Td>
          {manager ? managerCells : openCells}
          {contractCell}
          {preProduction ? (
            <PreProductionTds
              t={t}
              orderId={order.id}
              cell={pre?.get(order.id)}
              returnTo={`/app/flow/${here}`}
            />
          ) : null}
          <StepTouchTds t={t} cells={touches?.get(order.id)} />
          {manager ? null : daysCell}
          {viewCell}
        </tr>
      );
    }
    return (
      <tr {...attrs}>
        {numberCell(order, child, g, viewHref)}
        {manager ? null : (
          <Td className="whitespace-nowrap">{situation(order)}</Td>
        )}
        {manager ? managerCells : openCells}
        {contractCell}
        {preProduction ? (
          <PreProductionTds
            t={t}
            orderId={order.id}
            cell={pre?.get(order.id)}
            returnTo={`/app/flow/${here}`}
          />
        ) : null}
        <StepTouchTds t={t} cells={touches?.get(order.id)} />
        {manager ? null : daysCell}
        {viewCell}
      </tr>
    );
  };
  return (
    <>
      <p className="mb-2 text-sm text-zinc-600">
        {t(partner ? "flow.all.hint.partner" : "flow.all.hint")}
      </p>
      <Table
        searchable={!paged && !grouped}
        paginated={!paged && !grouped}
        // Em mais de uma página, ordenar só as linhas à vista enganaria.
        sortable={!grouped && (pages ?? 1) <= 1}
      >
        <thead>
          {partner ? (
            <tr>
              <Th>{t("flow.all.order")}</Th>
              {partner ? null : <Th>{t("flow.all.supplier")}</Th>}
              {manager ? null : <Th>{t("milestone.current")}</Th>}
              {manager ? (
                <>
                  <Th>{t("flow.all.completion")}</Th>
                  <Th className="text-right">{t("flow.all.milestonesDone")}</Th>
                  <Th>{t("flow.all.parallel")}</Th>
                  <Th>{t("flow.all.nextDue")}</Th>
                  <Th>{t("flow.all.age")}</Th>
                </>
              ) : (
                <>
                  <Th className="text-right">{t("flow.all.openCount")}</Th>
                  <Th>{t("flow.all.nextOpen")}</Th>
                  <Th className="text-right">{t("flow.all.openProducts")}</Th>
                </>
              )}
              {contractColumn ? <ContractHead t={t} /> : null}
              {preProduction ? <PreProductionHeads t={t} /> : null}
              <StepTouchHeads t={t} />
              {manager ? null : <Th>{t("flow.all.since")}</Th>}
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          ) : (
            <tr data-order-table="flow">
              <Th>{orderHeadText(t, "number")}</Th>
              <OrderStandardHeads
                t={t}
                seeValue={seeValue}
                omit={manager ? ["step"] : []}
              />
              {manager ? (
                <>
                  <Th>{t("flow.all.completion")}</Th>
                  <Th className="text-right">{t("flow.all.milestonesDone")}</Th>
                  <Th>{t("flow.all.parallel")}</Th>
                  <Th>{t("flow.all.nextDue")}</Th>
                  <Th>{t("flow.all.age")}</Th>
                </>
              ) : (
                <>
                  <Th className="text-right">{t("flow.all.openCount")}</Th>
                  <Th>{t("flow.all.nextOpen")}</Th>
                  <Th className="text-right">{t("flow.all.openProducts")}</Th>
                </>
              )}
              {contractColumn ? <ContractHead t={t} /> : null}
              {preProduction ? <PreProductionHeads t={t} /> : null}
              <StepTouchHeads t={t} />
              {manager ? null : <Th>{t("flow.all.since")}</Th>}
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          )}
        </thead>
        {/* Um <tbody> por pedido pai: as entregas abrem com o botão dele. */}
        {grouped ? (
          groups.map((g) => (
            <tbody key={g.order.id} data-flow-all-group={g.order.id}>
              {renderRow(g.order, g.entity, false, g)}
              {g.children.map((c) =>
                renderRow(
                  c.order,
                  inStep.has(c.order.id) ? c : null,
                  true,
                  null,
                ),
              )}
            </tbody>
          ))
        ) : (
          <tbody>
            {groups.map((g) => renderRow(g.order, g.entity, false, g))}
          </tbody>
        )}
      </Table>
    </>
  );
}
