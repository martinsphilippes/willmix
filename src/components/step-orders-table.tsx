import Link from "next/link";
import { Fragment } from "react";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getStore, type Order, type Requirement, type User } from "@/lib/db";
import type { FlowCase as Task } from "@/lib/services/flow";
import {
  itemsInStep,
  orderInStepHref,
  stepId,
  type FlowStep,
} from "@/lib/flow";
import {
  MILESTONE_KEYS,
  milestoneTitle,
  orderMilestoneText,
  type MilestoneKey,
} from "@/lib/milestones";
import {
  preProductionCells,
  purchaseOrderCells,
} from "@/lib/services/pre-production-cells";
import { ChildrenToggle } from "./children-toggle";
import {
  PreProductionHeads,
  PreProductionTds,
  purchaseValueText,
} from "./pre-production-cells";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import { childKindLabel, childSortKey } from "@/lib/order-kind";
import { baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";
import {
  laneProgress,
  laneRequirements,
  productNow,
  stepProductLanes,
  summarizeNow,
} from "@/lib/step-products";
import { loadOrderCells } from "@/lib/services/order-cells";
import { salesSummaryText, type SalesStepKey } from "@/lib/sales-pending";
import { turnTone, turnWaitingKey, type TurnParty } from "@/lib/turn";
import { FlowCases, caseDetail, caseTitle } from "./flow-cases";
import { productPhotoList } from "@/lib/services/product-list";
import {
  OrderRequestHeads,
  OrderStandardHeads,
  REQUEST_COLUMNS,
  OrderTermsTds,
  OrderTotalsTds,
  SituationHeads,
  orderHeadText,
} from "./order-standard-cells";
import { pinnedColumns } from "./pinned-columns";
import { ActionsTd, ActionsTh } from "./table-parts";
import { CompletionTd, SlaTd, TurnTd } from "./situation-cells";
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
import { stepSituations } from "@/lib/services/step-situation";
import {
  Badge,
  Card,
  Empty,
  OpenLink,
  Table,
  Td,
  Th,
  cx,
  rowClass,
} from "./ui";

/*
 * Pedido, depois produto (dono, 05/12/2026; docs/FLOW_MENU.md, seção de
 * mesmo nome): nos passos Material de arte, Arte e Certificação, a aba
 * Pendências lista uma linha por pedido, como a Consulta (Nº e Fornecedor
 * fixos, as colunas padrão de pedido e as do passo no fim: produtos com algo
 * para quem vê, o andamento de cada item do passo e o que falta). O pedido
 * abre a tabela dos produtos dele, e cada produto a tela só dele.
 */

const DAY = 86_400_000;

interface OrderRow {
  order: Order;
  tasks: Task[];
  /** Produtos com algo para quem vê. */
  mineProducts: Set<string>;
  /** O que falta para quem vê, por item do passo (quantos produtos). */
  missing: Map<string, number>;
  /** O que espera quem vê, item a item (passos sem itens por produto). */
  labels: string[];
  dueAt: string | null;
  overdue: boolean;
  sinceAt: string | null;
}

export async function StepOrdersTable({
  user,
  step,
  tasks,
  t,
  wellmix,
  viewer,
  seeValue = false,
  now = new Date(),
}: {
  /** Quem vê (as colunas do 1º acesso e do 1º download, pela regra dele). */
  user: User;
  step: FlowStep;
  tasks: Task[];
  t: Translate;
  wellmix: boolean;
  /** Quem vê, como parte da vez (Wellmix, fornecedor, agência...). */
  viewer: TurnParty | null;
  /** Valor total: só com "Ver valores e margem". */
  seeValue?: boolean;
  now?: Date;
}) {
  if (!tasks.length) return <Empty>{t("flow.cases.empty")}</Empty>;
  const lanes = stepProductLanes(stepId(step)) ?? [];
  // Passos sem itens por produto (Embarque, Inspeção, Entrega...): a mesma
  // linha por pedido, com o que espera quem vê em colunas próprias.
  const byProduct = lanes.length > 0;
  const withOrder = tasks.filter((x) => !!x.orderId);
  const ids = [...new Set(withOrder.map((x) => x.orderId as string))];
  const store = getStore();
  const [orders, requirements] = ids.length
    ? await Promise.all([
        store.list("orders", { filter: { id: ids } }),
        store
          .list("requirements", { filter: { orderId: ids } })
          .catch(() => [] as Requirement[]),
      ])
    : [[] as Order[], [] as Requirement[]];
  const orderById = new Map(orders.map((o) => [o.id, o]));
  // Sem pedido (ou pedido que não se acha): a lista de sempre, embaixo.
  const others = tasks.filter((x) => !x.orderId || !orderById.has(x.orderId));
  const rows = new Map<string, OrderRow>();
  for (const task of withOrder) {
    const order = orderById.get(task.orderId as string);
    if (!order) continue;
    const row = rows.get(order.id) ?? {
      order,
      tasks: [],
      mineProducts: new Set<string>(),
      missing: new Map<string, number>(),
      labels: [],
      dueAt: null,
      overdue: false,
      sinceAt: null,
    };
    row.tasks.push(task);
    const items = task.kind === "requirement" ? itemsInStep(step, task) : [];
    if (items.length) row.labels.push(...items.map((i) => i.label));
    else row.labels.push(caseDetail(task, step, t) || caseTitle(task, t));
    for (const item of items) {
      const product = itemIdOf(item.key);
      if (product) row.mineProducts.add(product);
      const base = baseKeyOf(item.key);
      if (lanes.includes(base))
        row.missing.set(base, (row.missing.get(base) ?? 0) + 1);
    }
    if (task.dueAt && (!row.dueAt || task.dueAt < row.dueAt))
      row.dueAt = task.dueAt;
    row.overdue ||= !!task.overdue;
    if (task.sinceAt && (!row.sinceAt || task.sinceAt < row.sinceAt))
      row.sinceAt = task.sinceAt;
    rows.set(order.id, row);
  }
  // Atrasados primeiro, depois pelo prazo mais próximo.
  const sorted = [...rows.values()].sort(
    (a, b) =>
      Number(b.overdue) - Number(a.overdue) ||
      (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"),
  );
  /* Pai e filhos (dono, 18/12/2026): como no "Todos no passo", as entregas e
     as amostras ficam embaixo do Master control delas, numa linha só dele
     (o pai não tem nada a fazer do contrato em diante). O grupo fica no
     lugar do filho mais urgente; dentro dele, entregas e depois amostras.
     O parceiro só vê o pai do mesmo fornecedor. */
  const parentIds = [
    ...new Set(
      sorted.map((r) => r.order.parentOrderId).filter((x): x is string => !!x),
    ),
  ];
  const missingParents = parentIds.filter((x) => !orderById.has(x));
  const loadedParents = missingParents.length
    ? await store
        .list("orders", { filter: { id: missingParents } })
        .catch(() => [] as Order[])
    : [];
  const parentById = new Map(
    [...orders, ...loadedParents]
      .filter((o) => parentIds.includes(o.id))
      .map((o) => [o.id, o]),
  );
  const parentOf = (order: Order): Order | null => {
    const parent = order.parentOrderId
      ? parentById.get(order.parentOrderId)
      : undefined;
    return parent && (wellmix || parent.supplierId === order.supplierId)
      ? parent
      : null;
  };
  const groupKeyOf = (row: OrderRow) => parentOf(row.order)?.id ?? row.order.id;
  const groupRank = new Map<string, number>();
  for (const row of sorted) {
    const key = groupKeyOf(row);
    if (!groupRank.has(key)) groupRank.set(key, groupRank.size);
  }
  const list = [...sorted].sort(
    (a, b) =>
      groupRank.get(groupKeyOf(a))! - groupRank.get(groupKeyOf(b))! ||
      // O próprio pai (com algo dele no passo) antes dos filhos.
      Number(!!parentOf(a.order)) - Number(!!parentOf(b.order)) ||
      childSortKey(a.order) - childSortKey(b.order),
  );
  const childCount = new Map<string, number>();
  for (const row of list) {
    const parent = parentOf(row.order);
    if (parent) childCount.set(parent.id, (childCount.get(parent.id) ?? 0) + 1);
  }
  const reqsByOrder = new Map<string, Requirement[]>();
  for (const r of requirements)
    reqsByOrder.set(r.orderId, [...(reqsByOrder.get(r.orderId) ?? []), r]);
  const supplierIds = [
    ...new Set(list.map((r) => r.order.supplierId).filter(Boolean)),
  ];
  // Pré-produção (dono, 18/12/2026): pagamento, início, ciência, ETD e
  // prazo da inspeção na linha; o Supplier dá ciência ali mesmo.
  const preProduction = stepId(step) === "production/pre-production";
  const listOrders = list.map((r) => r.order);
  // Amostra (dono, 22/12/2026): os dados do pedido, as caixas e a validação
  // contam na lista; com os produtos aprovados e isto por fazer, o pedido
  // não está concluído. E o pedido desmembrado em inspeções.
  const sampleStep = stepId(step) === "production/sample";
  const [pre, purchase, shipping, splits, situations] = await Promise.all([
    preProduction
      ? preProductionCells(user, listOrders).catch(() => null)
      : Promise.resolve(null),
    purchaseOrderCells(user, listOrders).catch(() => null),
    sampleStep ? shippingProgressOf(listOrders) : Promise.resolve(null),
    splitProgressOf(listOrders),
    // Completude, com quem está e prazo (dono, 24/12/2026).
    stepSituations(
      stepId(step),
      listOrders.map((o) => o.id),
      viewer,
    ),
  ]);
  // Situação: o marco atual do pedido (o gravado; sem ele, pela situação).
  const situation = (order: Order) =>
    order.milestoneKey &&
    (MILESTONE_KEYS as readonly string[]).includes(order.milestoneKey)
      ? milestoneTitle(t, order.milestoneKey as MilestoneKey)
      : orderMilestoneText(t, order.status);
  const [parties, cells, touches] = await Promise.all([
    supplierIds.length
      ? store.list("parties", { filter: { id: supplierIds } })
      : Promise.resolve([]),
    wellmix
      ? loadOrderCells(
          list.map((r) => ({
            key: r.order.id,
            requestIds: r.order.requestId ? [r.order.requestId] : [],
          })),
        ).catch(() => null)
      : Promise.resolve(null),
    // 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md).
    stepTouchCells({
      user,
      subject: "order",
      subjectIds: list.map((r) => r.order.id),
      stepIds: [stepId(step)],
    }).catch(() => null),
  ]);
  const partyOf = (id: string) => parties.find((p) => p.id === id) ?? null;
  const pin = pinnedColumns(wellmix ? ["5rem", "12rem"] : ["5rem"]);
  const nowrap = "whitespace-nowrap";
  const num = "whitespace-nowrap text-right tabular-nums";
  const totalProducts = list.reduce((n, r) => n + r.mineProducts.size, 0);
  const salesStep =
    step.block === "sales" &&
    (step.key === "samples" || step.key === "offers" || step.key === "sale")
      ? (step.key as SalesStepKey)
      : null;
  const actionName = (base: string) =>
    t(`stepProducts.action.${base}` as DictionaryKey);
  const laneName = (lane: string) =>
    t(`stepProducts.lane.${lane}` as DictionaryKey);

  // Um <tbody> por pedido pai: os filhos abrem e fecham com o botão dele,
  // como no "Todos no passo" (dono, 18/12/2026). Aberto de saída: nas
  // Pendências, o que há para fazer está nos filhos.
  const groups: { key: string; rows: { row: OrderRow; index: number }[] }[] =
    [];
  list.forEach((row, index) => {
    const key = groupKeyOf(row);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.rows.push({ row, index });
    else groups.push({ key, rows: [{ row, index }] });
  });
  const grouped = childCount.size > 0;
  const toggleOf = (parentId: string) => (
    <ChildrenToggle
      id={parentId}
      open
      label={t("stepOrders.children", { n: childCount.get(parentId) ?? 0 })}
    />
  );
  const renderRow = (row: OrderRow, index: number) => {
    const { order } = row;
    const parent = parentOf(order);
    // Linha do Master control: antes do primeiro filho, quando
    // o pai não tem linha própria no passo.
    const parentHead =
      parent &&
      !rows.has(parent.id) &&
      (index === 0 || parentOf(list[index - 1].order)?.id !== parent.id)
        ? parent
        : null;
    const href = orderInStepHref(step, order.id);
    const reqs = reqsByOrder.get(order.id) ?? [];
    const progress = laneProgress(stepId(step), reqs);
    const productTotal = new Set(
      reqs
        .filter((r) => lanes.includes(baseKeyOf(r.key)))
        .map((r) => itemIdOf(r.key))
        .filter(Boolean),
    ).size;
    const since = row.sinceAt ? Date.parse(row.sinceAt) : NaN;
    const days = Number.isFinite(since)
      ? Math.max(0, Math.floor((now.getTime() - since) / DAY))
      : null;
    const supplier = partyOf(order.supplierId);
    const trading = supplier?.type === "trading";
    // O que cada produto espera agora e de quem (dono,
    // 05/12/2026), resumido por pedido: "Aprovar ou devolver a
    // arte (2)", "Fazer e enviar a arte (1)" com a agência...
    // Na Arte (dono, 17/12/2026), o briefing da Wellmix entra
    // na ordem de cada produto, entre o material do fornecedor
    // e a arte da agência; o pedido está com quem faz a parte
    // do produto mais atrasado (a primeira linha).
    // O briefing saiu daqui para a Seleção (dono, 17/12/2026).
    const briefWritten = null;
    const nows = [...laneRequirements(stepId(step), reqs).values()].map(
      (byLane) =>
        productNow(lanes, byLane, reqs, {
          viewer,
          trading,
          briefWritten,
        }),
    );
    const next = summarizeNow(nows);
    const head = next[0] ?? null;
    // O que falta do pedido, depois do que falta dos produtos.
    const packing = shipping?.get(order.id) ?? null;
    const extras = packing?.pending ?? [];
    const extraHead = head ? null : (extras[0] ?? null);
    // A arte é da agência (dono, 17/12/2026): com produto na
    // arte e o pedido no bolsão (sem agência nem o Designer da
    // Wellmix que travou, D6b), a Wellmix vê o bolsão.
    const agencyMissing =
      wellmix &&
      stepId(step) === "order/art" &&
      !order.agencyId &&
      !order.designerUserId &&
      next.some((n) => n.party === "agency");
    // Sem itens por produto, a lista são as pendências de quem
    // vê: a vez é dele.
    const turn: TurnParty | null = !byProduct
      ? viewer
      : (head?.party ?? (extraHead ? shippingParty(extraHead, trading) : null));
    const turnIsMine =
      !byProduct ||
      head?.state === "todo" ||
      (!!extraHead && extraHead.party === viewer);
    // Completude do passo e o prazo da atividade: o da pendência de quem vê
    // ou, sem um, o da atividade do pedido no passo.
    const situationCells = (
      <>
        <TurnTd
          t={t}
          party={turn}
          viewer={turnIsMine ? turn : null}
          href={href}
        />
        <Td className={nowrap} data-step-order-situation>
          {situation(order)}
          <SplitProgressNote t={t} split={splits.get(order.id)} />
        </Td>
        <SlaTd
          t={t}
          dueAt={row.dueAt ?? situations.get(order.id)?.dueAt}
          pending={!!turn}
          now={now}
        />
        <CompletionTd t={t} c={situations.get(order.id)?.completion} />
      </>
    );
    const cell = cells?.byKey.get(order.id);
    const kind = parent
      ? childKindLabel(t, order)
      : (childCount.get(order.id) ?? 0) > 0
        ? t("orderKind.master")
        : null;
    return (
      <Fragment key={order.id}>
        {parentHead ? (
          <tr className={pin.row} data-step-order-parent={parentHead.id}>
            <Td
              className={cx(pin.cell(0), "font-medium text-zinc-900")}
              style={pin.style(0)}
            >
              <div style={pin.box(0)}>#{parentHead.number}</div>
            </Td>
            <Td colSpan={99} className="text-xs text-zinc-600">
              <a
                href={`/app/orders/${parentHead.id}`}
                className="font-medium text-brand-700 hover:underline"
              >
                {t("orderKind.master")}
              </a>
              {toggleOf(parentHead.id)}
            </Td>
          </tr>
        ) : null}
        <tr
          className={cx(rowClass, pin.row)}
          data-step-order={order.id}
          data-step-order-overdue={row.overdue ? "1" : "0"}
          data-step-order-child={parent ? parent.id : undefined}
          data-child-row={parent ? "" : undefined}
        >
          <Td
            className={cx(pin.cell(0), "font-medium text-zinc-900")}
            style={pin.style(0)}
          >
            <div style={pin.box(0)}>
              {parent ? (
                <span className="text-zinc-500" aria-hidden>
                  ↳{" "}
                </span>
              ) : null}
              {/* O nº abre o pedido no passo, como o ícone da linha (P16). */}
              <Link
                href={href}
                className="hover:text-brand-700 hover:underline"
                data-step-order-number
              >
                #{order.number}
              </Link>
              {kind ? (
                <span
                  className="block text-xs font-normal text-zinc-500"
                  data-step-order-kind
                >
                  {kind}
                </span>
              ) : null}
              {!parent && (childCount.get(order.id) ?? 0) > 0
                ? toggleOf(order.id)
                : null}
            </div>
          </Td>
          {wellmix ? (
            <>
              <Td className={pin.cell(1)} style={pin.style(1)}>
                <div
                  style={pin.box(1)}
                  className="truncate"
                  title={supplier?.name ?? undefined}
                >
                  {supplier?.name ?? "—"}
                </div>
              </Td>
              <OrderTermsTds
                t={t}
                cells={cell}
                createdAt={order.createdAt}
                part="own"
              />
              {situationCells}
              <Td className={num} data-step-order-items>
                {purchase?.get(order.id)?.items ?? cell?.items ?? "—"}
              </Td>
              <Td className={num}>{cell?.deliveries ?? "—"}</Td>
              <OrderTotalsTds
                t={t}
                cells={cell}
                seeValue={seeValue}
                purchase={purchaseValueText(t, purchase?.get(order.id))}
              />
            </>
          ) : (
            situationCells
          )}
          {byProduct ? (
            <>
              <Td className={num} data-step-order-products>
                {row.mineProducts.size} / {productTotal || "—"}
              </Td>
              {lanes.map((lane) => {
                const p = progress.find((x) => x.lane === lane);
                return (
                  <Td key={lane} className={num} data-step-order-lane={lane}>
                    {p ? (
                      <Badge tone={p.done === p.total ? "success" : "neutral"}>
                        {p.done}/{p.total}
                      </Badge>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </Td>
                );
              })}
              {sampleStep ? (
                <Td className={num} data-step-order-boxes>
                  {packing ? (
                    <Badge
                      tone={
                        packing.facts.closed ||
                        packing.facts.status === "approved"
                          ? "success"
                          : "neutral"
                      }
                    >
                      {packing.facts.pieces.boxed}/
                      {packing.facts.pieces.ordered}
                    </Badge>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </Td>
              ) : null}
              <Td className="min-w-[16rem] text-xs" data-step-order-next>
                {next.length || extras.length ? (
                  <ul className="space-y-1">
                    {next.map((n) => (
                      <li
                        key={`${n.state}|${n.party}|${n.action}`}
                        className="flex flex-wrap items-center gap-1"
                        data-step-order-next-item={`${n.state}:${n.action}`}
                      >
                        {n.party ? (
                          <Badge tone={turnTone(n.party)}>
                            {n.state === "todo"
                              ? t("turn.waiting.you")
                              : t(turnWaitingKey(n.party))}
                          </Badge>
                        ) : null}
                        <span
                          className={
                            n.state === "todo"
                              ? "font-semibold text-zinc-900"
                              : "text-zinc-700"
                          }
                        >
                          {n.state === "waiting"
                            ? t("stepProducts.now.waitingFor", {
                                action: actionName(n.action),
                              })
                            : actionName(n.action)}{" "}
                          ({n.count})
                        </span>
                      </li>
                    ))}
                    {extras.map((p) => (
                      <ShippingPendingItem
                        key={p.action}
                        t={t}
                        pending={p}
                        mine={p.party === viewer}
                        trading={trading}
                      />
                    ))}
                    {agencyMissing ? (
                      <li data-step-order-next-item="agency-missing">
                        <a
                          href={AGENCY_POOL_HREF}
                          className="text-red-700 underline"
                        >
                          {t("stepOrders.noAgency")}
                        </a>
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  "—"
                )}
              </Td>
            </>
          ) : (
            <>
              <Td className={num} data-step-order-mine>
                {row.labels.length}
              </Td>
              <Td
                className="min-w-[14rem] font-medium text-zinc-900"
                data-step-order-next-action
              >
                {row.labels[0] ?? "—"}
              </Td>
            </>
          )}
          {preProduction ? (
            <PreProductionTds
              t={t}
              orderId={order.id}
              cell={pre?.get(order.id)}
              returnTo={`/app/flow/${stepId(step)}`}
            />
          ) : null}
          <StepTouchTds t={t} cells={touches?.get(order.id)} />
          <Td className={nowrap}>
            {days === null ? "—" : t("flow.cases.days", { n: days })}
          </Td>
          {wellmix ? (
            <OrderTermsTds
              t={t}
              cells={cell}
              createdAt={order.createdAt}
              part="request"
            />
          ) : null}
          <ActionsTd>
            <OpenLink
              href={href}
              label={t("stepOrders.open")}
              data-step-order-open
            />
          </ActionsTd>
        </tr>
      </Fragment>
    );
  };
  return (
    <div className="space-y-4">
      {list.length ? (
        <>
          <p className="text-sm text-zinc-600" data-step-orders-count>
            {/* Vendas (dono, 08/12/2026): o que espera na unidade do passo,
                no singular ou no plural ("1 pedido · 3 amostras a
                oferecer"); a pendência de Vendas não traz itens por produto. */}
            {salesStep
              ? salesSummaryText(
                  t,
                  salesStep,
                  list.length,
                  list.flatMap((r) => r.tasks),
                )
              : t("stepOrders.count", {
                  n: String(list.length),
                  products: String(totalProducts),
                })}
          </p>
          <div data-step-orders>
            <Table
              alwaysSearch={!grouped}
              searchable={!grouped}
              paginated={!grouped}
              sortable={!grouped}
            >
              <thead>
                <tr data-order-table="step">
                  <Th className={pin.cell(0, true)} style={pin.style(0)}>
                    {orderHeadText(t, "number")}
                  </Th>
                  {wellmix ? (
                    <>
                      <Th className={pin.cell(1, true)} style={pin.style(1)}>
                        {orderHeadText(t, "supplier")}
                      </Th>
                      <OrderStandardHeads
                        t={t}
                        seeValue={seeValue}
                        omit={["supplier", ...REQUEST_COLUMNS]}
                      />
                    </>
                  ) : (
                    <SituationHeads t={t} />
                  )}
                  {byProduct ? (
                    <>
                      <Th className={nowrap}>
                        <span title={t("stepOrders.col.products.hint")}>
                          {t("stepOrders.col.products")}
                        </span>
                      </Th>
                      {lanes.map((lane) => (
                        <Th key={lane} className={nowrap}>
                          {laneName(lane)}
                        </Th>
                      ))}
                      {sampleStep ? (
                        <Th className={nowrap}>
                          <span title={t("stepOrders.col.boxes.hint")}>
                            {t("stepOrders.col.boxes")}
                          </span>
                        </Th>
                      ) : null}
                      <Th>{t("stepOrders.col.next")}</Th>
                    </>
                  ) : (
                    <>
                      <Th className={nowrap}>
                        <span title={t("stepOrders.col.mine.hint")}>
                          {t("stepOrders.col.mine")}
                        </span>
                      </Th>
                      <Th>{t("stepOrders.col.nextAction")}</Th>
                    </>
                  )}
                  {preProduction ? <PreProductionHeads t={t} /> : null}
                  <StepTouchHeads t={t} />
                  <Th className={nowrap}>{t("stepOrders.col.since")}</Th>
                  {wellmix ? <OrderRequestHeads t={t} /> : null}
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.key} data-step-order-group={g.key}>
                  {g.rows.map(({ row, index }) => renderRow(row, index))}
                </tbody>
              ))}
            </Table>
          </div>
        </>
      ) : null}
      {others.length ? (
        <Card title={t("stepOrders.others")}>
          <FlowCases
            step={step}
            tasks={others}
            t={t}
            now={now}
            viewer={viewer}
            photos={await casePhotos(others)}
          />
        </Card>
      ) : null}
    </div>
  );
}

/**
 * Foto de cada produto dos casos por produto (Vendas → Ofertas), para a
 * primeira coluna da tabela; nada quando nenhum caso é de produto.
 */
async function casePhotos(
  tasks: Task[],
): Promise<Map<string, string> | undefined> {
  const ids = [
    ...new Set(tasks.map((x) => x.productId).filter((x): x is string => !!x)),
  ];
  if (!ids.length) return undefined;
  const store = getStore();
  const [products, photos] = await Promise.all([
    store.list("products", { filter: { id: ids } }).catch(() => []),
    store
      .list("product_photos", { filter: { productId: ids } })
      .catch(() => []),
  ]);
  const out = new Map<string, string>();
  for (const p of products) {
    const first = productPhotoList(p, photos)[0]?.documentId;
    if (first) out.set(p.id, first);
  }
  return out;
}
