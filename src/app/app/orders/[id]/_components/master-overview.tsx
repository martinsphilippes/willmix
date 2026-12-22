import Link from "next/link";
import type { Translate } from "@/i18n";
import type { Order, OrderItem } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { childKindLabel, childSortKey } from "@/lib/order-kind";
import { currentMilestone, milestoneTitle } from "@/lib/milestones";
import { Badge, Card, formatMoney } from "@/components/ui";
import { ChatOpenButton } from "@/components/chat-open-button";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

/*
 * Visão geral do Master control (dono, 18/12/2026): no pedido pai, para a
 * Wellmix e o fornecedor do pedido, o resumo de todos os pedidos filhos
 * juntos: cada produto com as peças de cada programação, das amostras e o
 * total, o preço e o valor (só quem vê o preço de compra), e a lista de todos
 * os filhos (entregas e amostras) com a data, o marco em que estão, as peças
 * e o valor.
 */
export async function MasterOverview({
  order,
  deliveries: children,
  samples,
  showPrice,
  t,
}: {
  order: Order;
  /** Os pedidos filhos das entregas que já nasceram. */
  deliveries: Order[];
  /** Os pedidos de amostra filhos. */
  samples: Order[];
  /** Preço de compra (`canSeeOrderPurchasePrice`). */
  showPrice: boolean;
  t: Translate;
}) {
  const store = getStore();
  const rounds = order.purchaseRounds ?? [];
  const all = [...children, ...samples];
  const ids = all.map((o) => o.id);
  const [items, parentItems, release] = await Promise.all([
    ids.length
      ? store.list("order_items", { filter: { orderId: ids } })
      : Promise.resolve([] as OrderItem[]),
    store.list("order_items", { filter: { orderId: order.id } }),
    ids.length
      ? import("@/lib/services/order-milestones")
          .then((m) => m.ordersRelease(ids))
          .catch(() => null)
      : Promise.resolve(null),
  ]);
  const productIds = [
    ...new Set(
      [
        ...rounds.flatMap((r) => r.items.map((i) => i.productId)),
        ...items.map((i) => i.productId),
        ...parentItems.map((i) => i.productId),
      ].filter((x): x is string => !!x),
    ),
  ];
  const products = productIds.length
    ? await store.list("products", { filter: { id: productIds } })
    : [];
  const productOf = new Map(products.map((p) => [p.id, p]));
  const currency = order.fobCurrency;
  const money = (v: number | null) => formatMoney(v, currency, t);
  const itemsOf = (orderId: string) =>
    items.filter((i) => i.orderId === orderId);
  const childOf = new Map(children.map((c) => [c.id, c]));

  // Peças de um produto numa programação: o filho, quando já nasceu; senão,
  // o combinado na programação.
  const roundQty = (r: (typeof rounds)[number], productId: string) => {
    const child = r.orderId ? childOf.get(r.orderId) : null;
    if (child)
      return itemsOf(child.id)
        .filter((i) => i.productId === productId)
        .reduce((s, i) => s + i.quantity, 0);
    return r.items
      .filter((i) => i.productId === productId)
      .reduce((s, i) => s + i.quantity, 0);
  };
  const priceOf = (productId: string): number | null =>
    [...parentItems, ...items].find(
      (i) => i.productId === productId && i.unitPrice != null,
    )?.unitPrice ?? null;
  const sampleQty = (productId: string) =>
    samples
      .flatMap((s) => itemsOf(s.id))
      .filter((i) => i.productId === productId)
      .reduce((s, i) => s + i.quantity, 0);

  const rows = productIds.map((productId) => {
    const perRound = rounds.map((r) => roundQty(r, productId));
    const deliveries = perRound.reduce((s, q) => s + q, 0);
    const sampled = sampleQty(productId);
    const price = priceOf(productId);
    return {
      productId,
      perRound,
      deliveries,
      sampled,
      total: deliveries + sampled,
      price,
      value: price == null ? null : price * deliveries,
    };
  });
  const sum = (f: (r: (typeof rows)[number]) => number) =>
    rows.reduce((s, r) => s + f(r), 0);
  const totalValue = rows.every((r) => r.value != null)
    ? sum((r) => r.value ?? 0)
    : null;

  // Os filhos: as programações (com o pedido ou ainda sem) e as amostras.
  const valueOf = (orderId: string) => {
    const list = itemsOf(orderId);
    if (!list.length || list.some((i) => i.unitPrice == null)) return null;
    return list.reduce((s, i) => s + i.quantity * (i.unitPrice ?? 0), 0);
  };
  const piecesOf = (orderId: string) =>
    itemsOf(orderId).reduce((s, i) => s + i.quantity, 0);
  const situation = (o: Order) => {
    const views = release?.get(o.id)?.views ?? [];
    const key = currentMilestone(views, o.status);
    return key ? milestoneTitle(t, key) : t(`stage.${o.status}` as never);
  };
  const childRows = [
    ...rounds.map((r) => ({
      key: `r${r.index}`,
      order: r.orderId ? (childOf.get(r.orderId) ?? null) : null,
      label: t("purchaseRounds.overview.round", { n: r.index }),
      date: r.expectedAt,
      pieces: r.items.reduce((s, i) => s + i.quantity, 0),
    })),
    ...[...samples]
      .sort((a, b) => childSortKey(a) - childSortKey(b))
      .map((s) => ({
        key: s.id,
        order: s,
        label: childKindLabel(t, s),
        date: s.sampleEtd ?? null,
        pieces: 0,
      })),
  ];

  const th =
    "border-b border-zinc-200 px-2 py-1.5 text-left text-xs font-medium text-zinc-500";
  const td = "border-b border-zinc-100 px-2 py-1.5";
  const num = "text-right tabular-nums whitespace-nowrap";
  return (
    <Card title={t("purchaseRounds.overview.title")}>
      <div data-master-overview="">
        <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            [t("purchaseRounds.overview.products"), rows.length],
            [t("purchaseRounds.overview.rounds"), rounds.length],
            [t("purchaseRounds.overview.samples"), samples.length],
            [
              t("purchaseRounds.overview.pieces"),
              sum((r) => r.deliveries).toLocaleString("pt-BR"),
            ],
            ...(showPrice
              ? [[t("purchaseRounds.overview.value"), money(totalValue)]]
              : []),
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded border border-zinc-200 px-3 py-2"
            >
              <dt className="text-xs text-zinc-500">{label}</dt>
              <dd
                className="text-base font-semibold text-zinc-900 tabular-nums"
                data-master-overview-stat={String(label)}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <h3 className="mb-1 text-sm font-semibold text-zinc-900">
          {t("purchaseRounds.overview.byProduct")}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-master-overview-products="">
            <thead>
              <tr>
                <th className={th}>{t("purchaseRounds.overview.product")}</th>
                {rounds.map((r) => (
                  <th key={r.index} className={`${th} ${num}`}>
                    {t("purchaseRounds.overview.roundShort", { n: r.index })}
                    <span className="block font-normal">{r.expectedAt}</span>
                  </th>
                ))}
                <th className={`${th} ${num}`}>
                  {t("purchaseRounds.overview.deliveries")}
                </th>
                {samples.length ? (
                  <th className={`${th} ${num}`}>
                    {t("purchaseRounds.overview.samples")}
                  </th>
                ) : null}
                {showPrice ? (
                  <>
                    <th className={th}>
                      {t("purchaseRounds.overview.currency")}
                    </th>
                    <th className={`${th} ${num}`}>
                      {t("purchaseRounds.overview.price")}
                    </th>
                    <th className={`${th} ${num}`}>
                      {t("purchaseRounds.overview.total")}
                    </th>
                  </>
                ) : null}
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const p = productOf.get(r.productId);
                // O item do produto no Master control (sem ele, o de um
                // filho), para a conversa da linha.
                const rowItem =
                  parentItems.find((i) => i.productId === r.productId) ??
                  items.find((i) => i.productId === r.productId);
                return (
                  <tr
                    key={r.productId}
                    data-master-overview-product={r.productId}
                  >
                    <td className={td}>
                      <span className="font-medium text-zinc-900">
                        {p?.name ?? "—"}
                      </span>
                      {p?.sku ? (
                        <span className="block text-xs text-zinc-500">
                          {p.sku}
                        </span>
                      ) : null}
                    </td>
                    {r.perRound.map((q, i) => (
                      <td key={i} className={`${td} ${num}`}>
                        {q ? q.toLocaleString("pt-BR") : "—"}
                      </td>
                    ))}
                    <td
                      className={`${td} ${num} font-medium`}
                      data-master-overview-qty=""
                    >
                      {r.deliveries.toLocaleString("pt-BR")}
                    </td>
                    {samples.length ? (
                      <td className={`${td} ${num}`}>
                        {r.sampled ? r.sampled.toLocaleString("pt-BR") : "—"}
                      </td>
                    ) : null}
                    {showPrice ? (
                      <>
                        <td className={td}>{currency ?? "—"}</td>
                        <td className={`${td} ${num}`}>
                          {r.price == null
                            ? "—"
                            : r.price.toLocaleString("pt-BR", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 4,
                              })}
                        </td>
                        <td
                          className={`${td} ${num} font-medium`}
                          data-master-overview-value=""
                        >
                          {money(r.value)}
                        </td>
                      </>
                    ) : null}
                    {/* P7: a conversa de cada produto na linha. */}
                    <ActionsTd>
                      {rowItem ? (
                        <ChatOpenButton
                          target={{
                            orderId: rowItem.orderId,
                            orderItemId: rowItem.id,
                          }}
                          label={`${t("chat.openItem")}: ${p?.name ?? rowItem.name}`}
                        />
                      ) : null}
                    </ActionsTd>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className={td}>{t("purchaseRounds.overview.totalRow")}</td>
                {rounds.map((r, i) => (
                  <td key={r.index} className={`${td} ${num}`}>
                    {rows
                      .reduce((s, row) => s + row.perRound[i], 0)
                      .toLocaleString("pt-BR")}
                  </td>
                ))}
                <td className={`${td} ${num}`}>
                  {sum((r) => r.deliveries).toLocaleString("pt-BR")}
                </td>
                {samples.length ? (
                  <td className={`${td} ${num}`}>
                    {sum((r) => r.sampled).toLocaleString("pt-BR")}
                  </td>
                ) : null}
                {showPrice ? (
                  <>
                    <td className={td} />
                    <td className={td} />
                    <td
                      className={`${td} ${num}`}
                      data-master-overview-total=""
                    >
                      {money(totalValue)}
                    </td>
                  </>
                ) : null}
                <ActionsTd>{null}</ActionsTd>
              </tr>
            </tfoot>
          </table>
        </div>

        <h3 className="mb-1 mt-5 text-sm font-semibold text-zinc-900">
          {t("purchaseRounds.overview.orders")}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-master-overview-orders="">
            <thead>
              <tr>
                <th className={th}>{t("purchaseRounds.overview.kind")}</th>
                <th className={th}>{t("purchaseRounds.overview.order")}</th>
                <th className={th}>{t("purchaseRounds.overview.date")}</th>
                <th className={th}>{t("purchaseRounds.overview.situation")}</th>
                <th className={`${th} ${num}`}>
                  {t("purchaseRounds.overview.pieces")}
                </th>
                {showPrice ? (
                  <th className={`${th} ${num}`}>
                    {t("purchaseRounds.overview.value")}
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {childRows.map((row) => {
                const o = row.order;
                const pieces = o ? piecesOf(o.id) : row.pieces;
                return (
                  <tr key={row.key} data-master-overview-order={o?.id ?? ""}>
                    <td className={td}>{row.label}</td>
                    <td className={td}>
                      {o ? (
                        <Link
                          href={`/app/orders/${o.id}`}
                          className="font-medium text-brand-700 underline underline-offset-2"
                        >
                          #{o.number}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      {row.date ?? "—"}
                    </td>
                    <td className={td}>
                      {o ? (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {situation(o)}
                          {o.held ? (
                            <Badge tone="neutral">{t("flow.all.held")}</Badge>
                          ) : null}
                        </span>
                      ) : (
                        t("purchaseRounds.overview.notBorn")
                      )}
                    </td>
                    <td className={`${td} ${num}`}>
                      {pieces ? pieces.toLocaleString("pt-BR") : "—"}
                    </td>
                    {showPrice ? (
                      <td className={`${td} ${num}`}>
                        {o ? money(valueOf(o.id)) : "—"}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
