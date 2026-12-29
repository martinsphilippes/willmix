import Link from "next/link";
import type { Translate } from "@/i18n";
import {
  childKindLabel,
  childrenCountLabel,
  childSortKey,
} from "@/lib/order-kind";
import type { User } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeeMoney } from "@/lib/auth/function-access";
import { pipelineFor, type PipelineRow } from "@/lib/services/pipeline";
import { loadOrderCells } from "@/lib/services/order-cells";
import { MILESTONES, milestoneTitle } from "@/lib/milestones";
import { blockLabelKey } from "@/lib/flow";
import { ordersPhaseFilter } from "@/lib/orders-filter";
import { stepSituations } from "@/lib/services/step-situation";
import { partyOfRole, turnCounts, turnNameKey } from "@/lib/turn";
import {
  Badge,
  Button,
  Empty,
  Input,
  Select,
  Table,
  Td,
  TextLink,
  Th,
  OpenLink,
  rowClass,
} from "./ui";
import { ChildrenToggle } from "./children-toggle";
import { ActionsTd, ActionsTh } from "./table-parts";
import {
  OrderRequestHeads,
  OrderStandardHeads,
  REQUEST_COLUMNS,
  OrderTermsTds,
  OrderTotalsTds,
  SituationHeads,
  orderHeadText,
} from "./order-standard-cells";
import { CompletionTd, SlaTd, TurnTd } from "./situation-cells";
import { ServerPager } from "./server-table";
import { currentPageSize } from "@/lib/page-size";
import { ClampText } from "./clamp-text";
import { LiveSearch } from "./live-search";

/*
 * Aba "Todos os pedidos" de Pedido → Pedidos (dono, 17/12/2026; no lugar da
 * lista antiga de /app/orders): a mesma tabela de "Todos no passo" (a tabela
 * padrão de pedidos para a Wellmix, a lista curta para o fornecedor), com
 * todos os pedidos de compra (em andamento, concluídos e cancelados), os
 * pedidos filhos (as entregas) embaixo do pedido pai, e só pedidos: as
 * reposições e encomendas que ainda não viraram pedido ficam nas telas
 * delas. Filtros no endereço (GET): busca, marco, com quem está e situação.
 * O pedido abre na página dele.
 */

const STATES = ["blocked", "active", "done", "cancelled"] as const;

type Node = {
  row: PipelineRow;
  id: string;
  held: boolean;
  roundIndex: number | null;
  sample: boolean;
  sampleIndex: number | null;
  sampleUrgent: boolean;
  inspectionPart: number | null;
  inspectionLabel: string | null;
  status: string;
};

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v.trim().slice(0, 120) : "";

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export async function AllOrders({
  user,
  params,
  t,
  base,
}: {
  user: User;
  params: Record<string, string | string[] | undefined>;
  t: Translate;
  /** Endereço da tela (o passo Pedidos), para os filtros e as páginas. */
  base: string;
}) {
  const wellmix = isWellmix(user);
  const seeValue = wellmix && canSeeMoney(user);
  const q = one(params.q);
  // Também o link antigo pela etapa (?ph=stage:PREPARATION).
  const ph = ordersPhaseFilter(one(params.ph)).replace(/^milestone:/, "");
  const w = one(params.w);
  const st = one(params.st);
  const pageParam = one(params.page);
  const pageNumber = /^\d{1,5}$/.test(pageParam) ? Number(pageParam) : 1;

  // Só pedidos (a solicitação que ainda não virou pedido fica na tela dela).
  const rows = (await pipelineFor(user, { lazyItems: true })).filter(
    (r) => r.kind === "order",
  );
  const idOf = (r: PipelineRow) => r.key.replace(/^order:/, "");
  const ids = rows.map(idOf);
  const facts = ids.length
    ? await listColumns(
        getStore(),
        "orders",
        [
          "parentOrderId",
          "roundIndex",
          "held",
          "status",
          "sampleOrder",
          "sampleIndex",
          "sampleUrgent",
          "inspectionPart",
          "inspectionLabel",
        ],
        { filter: { id: ids } },
      )
    : [];
  const factOf = new Map(facts.map((f) => [f.id, f]));
  const nodes: Node[] = rows.map((row) => {
    const f = factOf.get(idOf(row));
    return {
      row,
      id: idOf(row),
      held: !!f?.held,
      roundIndex: f?.roundIndex ?? null,
      sample: !!f?.sampleOrder,
      sampleIndex: f?.sampleIndex ?? null,
      sampleUrgent: !!f?.sampleUrgent,
      inspectionPart: f?.inspectionPart ?? null,
      inspectionLabel: f?.inspectionLabel ?? null,
      status: f?.status ?? "",
    };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  // Pai e filhos: o filho entra embaixo do pai (o pai que quem vê não
  // enxerga deixa o filho como linha própria).
  const childrenOf = new Map<string, Node[]>();
  const parents: Node[] = [];
  for (const n of nodes) {
    const parentId = factOf.get(n.id)?.parentOrderId ?? null;
    if (parentId && byId.has(parentId)) {
      childrenOf.set(parentId, [...(childrenOf.get(parentId) ?? []), n]);
    } else parents.push(n);
  }
  const kindSort = (n: Node) =>
    childSortKey({
      roundIndex: n.roundIndex,
      sampleOrder: n.sample,
      sampleIndex: n.sampleIndex,
      inspectionPart: n.inspectionPart,
      inspectionLabel: n.inspectionLabel,
    });
  for (const list of childrenOf.values())
    list.sort(
      (a, b) =>
        // As entregas pela ordem; o pedido de amostras por último.
        kindSort(a) - kindSort(b) || (a.row.number ?? 0) - (b.row.number ?? 0),
    );
  parents.sort((a, b) => (b.row.number ?? 0) - (a.row.number ?? 0));

  const words = norm(q).split(/\s+/).filter(Boolean);
  const matches = (n: Node) => {
    const r = n.row;
    if (ph && r.milestone !== ph) return false;
    if (w && (r.turn ?? "") !== w) return false;
    if (st && r.state !== st) return false;
    if (words.length) {
      const text = norm(
        [`#${r.number ?? ""}`, r.product, r.customer, r.supplier, r.track]
          .filter(Boolean)
          .join(" "),
      );
      if (!words.every((x) => text.includes(x))) return false;
    }
    return true;
  };
  const groups = parents
    .map((p) => ({ parent: p, children: childrenOf.get(p.id) ?? [] }))
    .filter((g) => matches(g.parent) || g.children.some(matches));
  const pageSize = await currentPageSize();
  const pages = Math.max(1, Math.ceil(groups.length / pageSize));
  const page = Math.min(Math.max(1, pageNumber), pages);
  const shown = groups.slice((page - 1) * pageSize, page * pageSize);
  const shownNodes = shown.flatMap((g) => [g.parent, ...g.children]);
  const cells = wellmix
    ? await loadOrderCells(
        shownNodes.map((n) => ({
          key: n.id,
          requestIds: n.row.requestId ? [n.row.requestId] : [],
        })),
      ).catch(() => null)
    : null;

  // Completude e prazo do marco atual (dono, 24/12/2026).
  const situations = await stepSituations(
    "order/orders",
    shownNodes.map((n) => n.id),
    partyOfRole(user.role),
  );
  // O fornecedor trading vê a vez dele também como "Aguardando você".
  const viewerOf = (n: Node) =>
    user.role === "supplier" && n.row.turn === "trading"
      ? "trading"
      : wellmix
        ? null
        : partyOfRole(user.role);
  const situationTds = (n: Node) => {
    const now = situations.get(n.id);
    return (
      <>
        <SlaTd t={t} dueAt={n.row.dueAt ?? now?.dueAt} pending={!!n.row.turn} />
        <CompletionTd t={t} c={now?.completion} />
      </>
    );
  };
  const milestoneText = (n: Node) =>
    n.row.milestone ? milestoneTitle(t, n.row.milestone) : "—";
  const stateText = (n: Node) => t(`orders.panel.state.${n.row.state}`);
  const turnOptions = turnCounts(nodes.map((n) => n.row.turn)).map(
    ({ party }) => party,
  );
  const num = "whitespace-nowrap text-right tabular-nums";
  const filtered = !!(q || ph || w || st);

  const numberCell = (n: Node, child: boolean) => (
    <Td className="whitespace-nowrap font-medium text-zinc-900">
      {child ? (
        <span className="pl-5 text-zinc-500" aria-hidden>
          ↳{" "}
        </span>
      ) : null}
      {/* O nº abre o pedido no passo, como o ícone da linha (P16). */}
      <Link
        href={n.row.href}
        className="hover:text-brand-700 hover:underline"
        data-all-orders-number
      >
        #{n.row.number ?? "—"}
      </Link>
      {child && (n.roundIndex || n.sample || n.inspectionPart) ? (
        <span className="ml-1 text-xs font-normal text-zinc-500">
          {childKindLabel(t, {
            roundIndex: n.roundIndex,
            sampleOrder: n.sample,
            sampleIndex: n.sampleIndex,
            sampleUrgent: n.sampleUrgent,
            inspectionPart: n.inspectionPart,
            inspectionLabel: n.inspectionLabel,
          })}
        </span>
      ) : null}
      {n.held ? (
        <span className="ml-2" data-all-orders-held="">
          <Badge tone="neutral">{t("flow.list.held")}</Badge>
        </span>
      ) : null}
      {/* Os filhos abrem pelo pai (dono, 17/12/2026), como as programações
          na Consulta; abertos de saída quando a busca achou um deles. */}
      {!child && (childrenOf.get(n.id)?.length ?? 0) > 0 ? (
        <ChildrenToggle
          id={n.id}
          label={childrenCountLabel(
            t,
            childrenOf.get(n.id)!,
            "flow.list.children",
          )}
          open={
            filtered && (childrenOf.get(n.id) ?? []).some((c) => matches(c))
          }
        />
      ) : null}
    </Td>
  );
  const statusCell = (n: Node) =>
    n.row.turn ? (
      <TurnTd t={t} party={n.row.turn} viewer={viewerOf(n)} href={n.row.href} />
    ) : (
      <Td className="whitespace-nowrap" data-row-turn="none">
        {stateText(n)}
      </Td>
    );
  const viewCell = (n: Node, child: boolean) => (
    <ActionsTd className={child ? "bg-zinc-50" : undefined}>
      <OpenLink
        href={n.row.href}
        label={t("flow.all.view")}
        data-all-orders-view=""
      />
    </ActionsTd>
  );
  const renderRow = (n: Node, child: boolean) => {
    const attrs = {
      key: n.id,
      className: `${rowClass}${child ? " bg-zinc-50/60" : ""}`,
      "data-all-orders-row": n.id,
      "data-all-orders-child": child ? "" : undefined,
      "data-child-row": child ? "" : undefined,
    };
    if (!wellmix)
      return (
        <tr {...attrs}>
          {numberCell(n, child)}
          {statusCell(n)}
          <Td className="whitespace-nowrap">{milestoneText(n)}</Td>
          {situationTds(n)}
          {viewCell(n, child)}
        </tr>
      );
    const cell = cells?.byKey.get(n.id);
    return (
      <tr {...attrs}>
        {numberCell(n, child)}
        <OrderTermsTds
          t={t}
          cells={cell}
          createdAt={n.row.createdAt ?? null}
          part="own"
        />
        {statusCell(n)}
        <Td className="whitespace-nowrap">{milestoneText(n)}</Td>
        {situationTds(n)}
        <Td className={num}>{cell?.items ?? (n.row.itemCount || "—")}</Td>
        <Td className={num}>{cell?.deliveries ?? "—"}</Td>
        <OrderTotalsTds t={t} cells={cell} seeValue={seeValue} />
        <Td>
          {n.row.supplier ? (
            <ClampText
              text={n.row.supplier}
              lines={1}
              more={t("requestSheet.more")}
              less={t("requestSheet.less")}
              className="max-w-[11rem]"
            />
          ) : (
            "—"
          )}
        </Td>
        <OrderTermsTds
          t={t}
          cells={cell}
          createdAt={n.row.createdAt ?? null}
          part="request"
        />
        {viewCell(n, child)}
      </tr>
    );
  };

  const pageHref = (n: number) => {
    const query = new URLSearchParams({ tab: "list" });
    if (q) query.set("q", q);
    if (ph) query.set("ph", ph);
    if (w) query.set("w", w);
    if (st) query.set("st", st);
    if (n) query.set("page", String(n + 1));
    return `${base}?${query.toString()}`;
  };
  return (
    <>
      <p className="mb-2 text-sm text-zinc-600">{t("flow.list.hint")}</p>
      <form
        method="get"
        action={base}
        className="mb-3 flex flex-wrap items-center gap-2"
        data-all-orders-filters
      >
        <input type="hidden" name="tab" value="list" />
        <Input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("flow.list.search")}
          aria-label={t("flow.list.search")}
          className="w-full max-w-sm"
        />
        <LiveSearch />
        <Select
          name="ph"
          defaultValue={ph}
          aria-label={t("milestone.current")}
          className="w-auto"
          search
          data-all-orders-filter="ph"
        >
          <option value="">
            {t("milestone.current")}: {t("orders.panel.all")}
          </option>
          {MILESTONES.map((m) => (
            <option key={m.key} value={m.key}>
              {milestoneTitle(t, m.key)} ({t(blockLabelKey(m.block))})
            </option>
          ))}
        </Select>
        <Select
          name="w"
          defaultValue={w}
          aria-label={t("turn.filter.title")}
          className="w-auto"
          search
          data-all-orders-filter="w"
        >
          <option value="">
            {t("turn.filter.title")}: {t("orders.panel.all")}
          </option>
          {turnOptions.map((party) => (
            <option key={party} value={party}>
              {t(turnNameKey(party))}
            </option>
          ))}
        </Select>
        <Select
          name="st"
          defaultValue={st}
          aria-label={t("flow.list.state")}
          className="w-auto"
          data-all-orders-filter="st"
        >
          <option value="">
            {t("flow.list.state")}: {t("orders.panel.all")}
          </option>
          {STATES.map((s) => (
            <option key={s} value={s}>
              {t(`orders.panel.state.${s}`)}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="primary">
          {t("flow.all.searchButton")}
        </Button>
        {filtered ? (
          <>
            <TextLink href={`${base}?tab=list`}>{t("flow.all.clear")}</TextLink>
            <span className="text-sm text-zinc-500" data-all-orders-found>
              {t("flow.list.found", {
                n: groups.length,
                total: parents.length,
              })}
            </span>
          </>
        ) : null}
      </form>
      {!shown.length ? (
        <Empty>{filtered ? t("flow.list.empty") : t("common.none")}</Empty>
      ) : (
        <Table searchable={false} paginated={false}>
          <thead>
            {wellmix ? (
              <tr data-order-table="all-orders">
                <Th>{orderHeadText(t, "number")}</Th>
                <OrderStandardHeads
                  t={t}
                  seeValue={seeValue}
                  omit={REQUEST_COLUMNS}
                />
                <OrderRequestHeads t={t} />
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            ) : (
              <tr>
                <Th>{t("flow.all.order")}</Th>
                <SituationHeads t={t} />
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            )}
          </thead>
          {/* Um <tbody> por pedido pai: os filhos abrem com o botão dele. */}
          {shown.map((g) => (
            <tbody key={g.parent.id} data-all-orders-group={g.parent.id}>
              {renderRow(g.parent, false)}
              {g.children.map((c) => renderRow(c, true))}
            </tbody>
          ))}
        </Table>
      )}
      <ServerPager
        page={{
          page: page - 1,
          pages,
          from: (page - 1) * pageSize + 1,
          to: Math.min(groups.length, page * pageSize),
          matched: groups.length,
          size: pageSize,
        }}
        href={pageHref}
        t={t}
      />
    </>
  );
}
