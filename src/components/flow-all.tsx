import type { Translate } from "@/i18n";
import { laneTurnRole } from "@/lib/purchase-lanes";
import { orderMilestoneText } from "@/lib/milestones";
import { getStore } from "@/lib/db";
import type { FlowEntity } from "@/lib/services/flow";
import { orderInStepHref, stepId, type FlowStep } from "@/lib/flow";
import { elsewhereOf, openSummary } from "@/lib/flow-open-summary";
import { Badge, Empty, OpenLink, Table, Td, Th, rowClass } from "./ui";
import { ChildrenToggle } from "./children-toggle";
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
import { StepTouchHeads, StepTouchTds } from "./step-touch-cells";
import { stepTouchCells } from "@/lib/services/step-touch";
import type { User } from "@/lib/db/schema";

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
  emptyText,
  now = new Date(),
}: {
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
  for (const g of groups) {
    if (!g.entity)
      g.entity = entities.find((x) => x.order.id === g.order.id) ?? null;
    g.children.sort(
      (a, b) =>
        (a.order.roundIndex ?? 99) - (b.order.roundIndex ?? 99) ||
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
  const numberCell = (order: Order, child: boolean, g: Group | null) => (
    <Td className="whitespace-nowrap font-medium text-zinc-900">
      {child ? (
        <span className="pl-5 text-zinc-500" aria-hidden>
          ↳{" "}
        </span>
      ) : null}
      <span data-flow-all-number="">#{order.number}</span>
      {child && (order.roundIndex || order.sampleOrder) ? (
        <span className="ml-1 text-xs font-normal text-zinc-500">
          {order.roundIndex
            ? t("flow.list.child", { n: order.roundIndex })
            : t("flow.list.sample")}
        </span>
      ) : null}
      {closedBadge(order.status)}
      {g && g.children.length ? (
        <ChildrenToggle
          id={order.id}
          label={t("flow.all.children", { n: g.children.length })}
        />
      ) : null}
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
    const items = e?.items ?? [];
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
    const viewHref =
      !e || elsewhere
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
          {items.length || "—"}
        </Td>
        <Td
          className="min-w-[12rem] text-zinc-800"
          data-flow-all-elsewhere={elsewhere ? "" : undefined}
          data-flow-all-open=""
        >
          {first || "—"}
        </Td>
        <Td className={num} data-flow-all-open-products="">
          {open.products.length || "—"}
        </Td>
      </>
    );
    const viewCell = (
      <Td className="whitespace-nowrap text-right">
        {/* O ícone padrão de abrir (dono, 17/12/2026). */}
        <OpenLink
          href={viewHref}
          label={t("flow.all.view")}
          data-flow-all-view=""
        />
      </Td>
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
      const turn = partyOfRole(laneTurnRole(requirements[0] ?? { key: "" }), {
        trading:
          parties.find((p) => p.id === order.supplierId)?.type === "trading",
      });
      return (
        <tr {...attrs}>
          {numberCell(order, child, g)}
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
          {/* Situação: o marco atual do pedido. */}
          <Td className="whitespace-nowrap">
            {orderMilestoneText(t, order.status)}
          </Td>
          {/* Prazo: o item do passo não guarda prazo próprio. */}
          <Td>—</Td>
          <Td className={num}>{cell?.items ?? "—"}</Td>
          <Td className={num}>{cell?.deliveries ?? "—"}</Td>
          <OrderTotalsTds t={t} cells={cell} seeValue={seeValue} />
          <Td>{supplierCell}</Td>
          {openCells}
          <StepTouchTds t={t} cells={touches?.get(order.id)} />
          {daysCell}
          {viewCell}
        </tr>
      );
    }
    return (
      <tr {...attrs}>
        {numberCell(order, child, g)}
        <Td className="whitespace-nowrap">
          {orderMilestoneText(t, order.status)}
        </Td>
        {openCells}
        <StepTouchTds t={t} cells={touches?.get(order.id)} />
        {daysCell}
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
        sortable={!grouped}
      >
        <thead>
          {partner ? (
            <tr>
              <Th>{t("flow.all.order")}</Th>
              {partner ? null : <Th>{t("flow.all.supplier")}</Th>}
              <Th>{t("milestone.current")}</Th>
              <Th className="text-right">{t("flow.all.openCount")}</Th>
              <Th>{t("flow.all.nextOpen")}</Th>
              <Th className="text-right">{t("flow.all.openProducts")}</Th>
              <StepTouchHeads t={t} />
              <Th>{t("flow.all.since")}</Th>
              <Th>
                <span className="sr-only">{t("common.actions")}</span>
              </Th>
            </tr>
          ) : (
            <tr data-order-table="flow">
              <Th>{orderHeadText(t, "number")}</Th>
              <OrderStandardHeads t={t} seeValue={seeValue} />
              <Th className="text-right">{t("flow.all.openCount")}</Th>
              <Th>{t("flow.all.nextOpen")}</Th>
              <Th className="text-right">{t("flow.all.openProducts")}</Th>
              <StepTouchHeads t={t} />
              <Th>{t("flow.all.since")}</Th>
              <Th>
                <span className="sr-only">{t("common.actions")}</span>
              </Th>
            </tr>
          )}
        </thead>
        {/* Um <tbody> por pedido pai: as entregas abrem com o botão dele. */}
        {grouped ? (
          groups.map((g) => (
            <tbody key={g.order.id} data-flow-all-group={g.order.id}>
              {renderRow(g.order, g.entity, false, g)}
              {g.children.map((c) => renderRow(c.order, c, true, null))}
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
