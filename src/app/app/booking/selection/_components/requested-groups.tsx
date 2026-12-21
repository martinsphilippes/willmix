import Link from "next/link";
import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import type { BookingItem } from "@/lib/db";
import { otherGroupItems } from "@/lib/booking-selection";
import { priceInUsd } from "@/lib/supplier-requests";
import type { SelectionRow } from "@/lib/services/supplier-requests";
import type { SelectionGroupEntry } from "@/lib/services/selection-groups";
import { ExpandRow } from "@/components/expand-row";
import { RestoreBookingItemButton } from "@/components/booking-restore-item";
import { Badge, LinkButton, cx, linkClass } from "@/components/ui";

/*
 * Seleção de itens → "Com solicitação aberta" (docs/SUPPLIER_REQUESTS.md,
 * "Escolha por grupo"): lista compacta, uma linha de largura total por grupo
 * comparado. Na linha: o grupo, o link da solicitação, o resumo do item
 * escolhido (quantidade, programação de compra e preço) e "Rever a escolha".
 * A seta abre, embaixo da própria linha, os itens comparados que não foram
 * escolhidos, com os mesmos dados dos cartões (nome, fornecedor e preço).
 *
 * A unidade é o grupo: dois grupos na mesma solicitação são duas linhas.
 * Só a apresentação mudou: os vínculos com as solicitações e o endereço de
 * "Rever a escolha" são os mesmos dos cartões das outras seções. A linha
 * aberta mostra o grupo inteiro mesmo com busca ou filtro na tela (quem
 * chama passa em `rows` também os itens que o filtro deixou de fora), e o
 * item sem descrição aparece pelo código da fábrica.
 */

export interface RequestedGroupCard {
  key: string;
  label: string;
  /** Itens do bloco sugerido (ou do grupo montado à mão), como nos cartões. */
  ids: string[];
  /** Fornecedores do bloco sugerido; nulo no grupo montado à mão. */
  suppliers: number | null;
  entry: SelectionGroupEntry;
}

/*
 * As colunas, pela largura da lista (@container):
 * - estreita (celular): grupo e ação; embaixo a solicitação; embaixo o
 *   escolhido e o preço;
 * - média (a partir de 28rem, o iPad em pé): grupo, solicitação e ação;
 *   embaixo o escolhido e o preço;
 * - larga (a partir de 48rem, o iPad deitado): tudo numa linha só. As
 *   larguras são fixas ou em fração (nenhuma pelo conteúdo), para as colunas
 *   baterem entre as linhas e com os itens não escolhidos, embaixo: o preço
 *   deles fica sob o preço do escolhido.
 */
const WIDE_COLS = cx(
  "@3xl:grid-cols-[minmax(0,1fr)_10.5rem_minmax(0,1.8fr)_5.5rem_8.25rem]",
  // Bem larga (a partir de 72rem): os números da consulta somados na escolha
  // ganham colunas próprias, com o cabeçalho em cima (dono, 10/12/2026).
  "@6xl:grid-cols-[minmax(0,1fr)_9rem_minmax(0,1.6fr)_7rem_6.5rem_5rem_5.5rem_6rem_5.5rem_8.25rem]",
);
const ROW = cx(
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-3 py-1.5 text-[13px] text-zinc-800 transition",
  "hover:bg-brand-50/40 data-[expand-row=open]:bg-brand-50/40",
  "@md:grid-cols-[minmax(0,1fr)_auto_auto]",
  WIDE_COLS,
);
const OTHER_ROW = cx(
  "grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_5.5rem] items-baseline gap-x-3 py-1",
  WIDE_COLS,
);
/** Recuo para ficar sob o nome do grupo (a seta e o espaço dela). */
const UNDER_NAME = "pl-[1.375rem]";

/**
 * Parte do resumo do escolhido, separada da anterior por "·". O resumo
 * quebra entre as partes; o ponto de quem cai no começo de uma linha fica
 * para fora da caixa (recortado), e a linha não começa com ponto.
 */
function Part({
  first,
  className,
  children,
  ...data
}: {
  first?: boolean;
  className?: string;
  children: ReactNode;
} & { [key: `data-${string}`]: string | number | undefined }) {
  return (
    <span className={cx("relative pl-4", className)} {...data}>
      {first ? null : (
        <span aria-hidden className="absolute left-1.5">
          ·
        </span>
      )}
      {children}
    </span>
  );
}

/** Os números da consulta somados nos itens da escolha. */
export interface RequestedGroupStats {
  consultaNumber: number | null;
  firstDate: string | null;
  rounds: number;
  intervalDays: number | null;
  cartons: number | null;
  cbm: number | null;
  /** CBM ÷ a capacidade do container de referência. */
  containers: number | null;
}

/** As colunas dos números, na linha bem larga (6 a 9). */
const STAT_COLS = [
  "@6xl:col-start-4",
  "@6xl:col-start-5",
  "@6xl:col-start-6",
  "@6xl:col-start-7",
  "@6xl:col-start-8",
] as const;

const dateBr = (iso: string | null) =>
  iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—";

export function RequestedGroups({
  t,
  cards,
  stats,
  containerCode = null,
  rows,
  rmbPerUsd,
  hrefOf,
  canOpenOrders = false,
  canOpenStrategy = false,
  showPrice = true,
}: {
  t: Translate;
  cards: RequestedGroupCard[];
  /** Os números da consulta por escolha (id do grupo). */
  stats?: Map<string, RequestedGroupStats>;
  /** O container de referência (40HC), para o título da coluna. */
  containerCode?: string | null;
  /** Itens dos grupos, por id (os da tela e os que o filtro deixou de fora). */
  rows: Map<string, SelectionRow>;
  /** RMB por US$ (câmbio do dia), para o preço em dólar. */
  rmbPerUsd: number | null;
  /** Endereço de "Rever a escolha" (o grupo aberto para comparar). */
  hrefOf: (ids: string[]) => string;
  /**
   * Quem abre Pedidos vê o link do pedido de compra da solicitação (fase 4b),
   * com a área liberada na fase do go-live (D13a, `canOpenLink`).
   */
  canOpenOrders?: boolean;
  /** O mesmo para o link da Estratégia de compra (book do parceiro). */
  canOpenStrategy?: boolean;
  /** Preço do Book: só com "Ver preço de compra" (docs/LINHA_DE_VISAO.md). */
  showPrice?: boolean;
}) {
  const restoreLabels = {
    action: t("bookWork.restore"),
    pending: t("bookWork.restore.pending"),
    ask: t("bookWork.restore.ask"),
    offline: t("bookingLots.bulk.offline"),
  };
  const nameOf = (item: BookingItem | null) =>
    item?.description ?? item?.productName ?? item?.factoryItemCode ?? "—";
  const usdOf = (item: BookingItem | null) => {
    const usd =
      item && showPrice
        ? priceInUsd(item.price, item.currency, rmbPerUsd)
        : null;
    return usd === null
      ? "—"
      : `US$ ${usd.toLocaleString(t.intl, { maximumFractionDigits: 3 })}`;
  };
  const num = (n: number | null, digits = 0) =>
    n === null
      ? "—"
      : n.toLocaleString(t.intl, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        });
  const statCells = (st: RequestedGroupStats | undefined) => [
    {
      key: "firstDate",
      label: t("consultaDesk.col.firstDate"),
      value: dateBr(st?.firstDate ?? null),
    },
    {
      key: "rounds",
      label: t("consultaDesk.col.rounds"),
      value: st?.rounds
        ? st.intervalDays && st.rounds > 1
          ? `${st.rounds} × ${st.intervalDays} d`
          : String(st.rounds)
        : "—",
    },
    {
      key: "cartons",
      label: t("consultaDesk.col.cartons"),
      value: num(st?.cartons ?? null),
    },
    {
      key: "cbm",
      label: t("consultaDesk.col.cbm"),
      value: num(st?.cbm ?? null, 2),
    },
    {
      key: "containers",
      label: containerCode
        ? `${t("consultaDesk.col.containers")} (${containerCode})`
        : t("consultaDesk.col.containers"),
      value: num(st?.containers ?? null, 2),
    },
  ];
  const head = cx(
    "text-[11px] font-semibold tracking-wide text-zinc-500 uppercase",
  );
  return (
    <ul
      className="@container divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white"
      data-selection-requested-list={cards.length}
    >
      {/* Cabeçalho, só na linha bem larga (nas outras, cada número leva o
          nome ao lado). */}
      <li
        aria-hidden
        className={cx(
          "hidden px-3 py-1.5 @6xl:grid @6xl:items-end @6xl:gap-x-3",
          WIDE_COLS,
          head,
        )}
      >
        <span className="pl-[1.375rem]">{t("consultaDesk.col.group")}</span>
        <span>{t("consultaDesk.col.consulta")}</span>
        <span>{t("consultaDesk.col.chosen")}</span>
        {statCells(undefined).map((c, i) => (
          <span key={c.key} className={cx("text-right", STAT_COLS[i])}>
            {c.label}
          </span>
        ))}
        <span className="text-right @6xl:col-start-9">
          {t("consultaDesk.col.price")}
        </span>
      </li>
      {cards.map((card) => {
        const { group: g, request, order } = card.entry;
        const chosen = rows.get(g.chosenItemId)?.item ?? card.entry.chosen;
        const chosenName = nameOf(chosen);
        // O bloco como está hoje (a ordem dos cartões) e, depois, o que
        // foi comparado na escolha e o filtro da tela tirou do bloco.
        const ids = [...new Set([...card.ids, ...g.itemIds])];
        const others = otherGroupItems(ids, g.chosenItemId, (id) =>
          rows.get(id),
        );
        const rounds = g.schedule?.items.length ?? 0;
        const st = stats?.get(g.id);
        return (
          <li
            key={card.key}
            data-selection-block={card.ids.length}
            data-selection-resolved={g.status}
            data-selection-group-row={g.id}
          >
            <ExpandRow
              className={ROW}
              toggleClassName="col-start-1 row-start-1"
              title={
                <span
                  className="line-clamp-2 text-sm font-semibold break-words text-zinc-900 capitalize"
                  title={card.label}
                >
                  {card.label}
                </span>
              }
              detailClassName="border-t border-zinc-100 bg-zinc-50/70 px-3 py-2 text-[13px] text-zinc-700"
              detail={
                <div data-selection-group-others={others.rows.length}>
                  <div
                    className={cx(
                      "mb-1 flex flex-wrap items-center gap-2",
                      UNDER_NAME,
                    )}
                  >
                    <span className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                      {t("supplierRequests.selection.requestedRow.others")}
                    </span>
                    <Badge tone="info">
                      {card.suppliers === null || ids.length > card.ids.length
                        ? t("supplierRequests.selection.blocks.sizeManual", {
                            n: ids.length,
                          })
                        : t("supplierRequests.selection.blocks.size", {
                            n: card.ids.length,
                            suppliers: card.suppliers,
                          })}
                    </Badge>
                  </div>
                  {others.rows.length ? (
                    <ul className="divide-y divide-zinc-200/70">
                      {others.rows.map((row) => {
                        const name = nameOf(row.item);
                        return (
                          <li
                            key={row.item.id}
                            className={OTHER_ROW}
                            data-selection-other={row.item.id}
                          >
                            <span
                              className={cx(
                                "min-w-0 truncate @3xl:col-span-2",
                                UNDER_NAME,
                              )}
                              title={name}
                            >
                              {name}
                            </span>
                            <span className="min-w-0 truncate text-zinc-500 @3xl:col-start-3">
                              {row.supplierLabel || "—"}
                            </span>
                            <span className="text-right whitespace-nowrap tabular-nums @3xl:col-start-4 @6xl:col-start-9">
                              {usdOf(row.item)}
                            </span>
                            {/* Caminho de volta do recusado (dono,
                                08/12/2026): sai desta comparação e volta
                                para a aba Itens. */}
                            {row.item.workedAt || row.item.refusedAt ? (
                              <span className="col-span-3 justify-self-end @3xl:col-span-1 @3xl:col-start-5 @6xl:col-start-10">
                                <RestoreBookingItemButton
                                  itemId={row.item.id}
                                  lotId={row.item.lotId}
                                  labels={restoreLabels}
                                />
                              </span>
                            ) : (
                              <span className="col-span-3 justify-self-end text-xs text-zinc-500 @3xl:col-span-1 @3xl:col-start-5 @6xl:col-start-10">
                                {t("bookWork.worked.no")}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : others.missing ? null : (
                    <p className={cx("text-zinc-500", UNDER_NAME)}>
                      {t("supplierRequests.selection.requestedRow.none")}
                    </p>
                  )}
                  {others.missing ? (
                    <p
                      className={cx("mt-1 text-xs text-zinc-500", UNDER_NAME)}
                      data-selection-others-missing={others.missing}
                    >
                      {t("supplierRequests.selection.requestedRow.gone", {
                        n: others.missing,
                      })}
                    </p>
                  ) : null}
                </div>
              }
            >
              {/* Solicitação: o link fica fora do botão da seta. */}
              <div
                className={cx(
                  "col-span-2 col-start-1 row-start-2",
                  UNDER_NAME,
                  "@md:col-span-1 @md:col-start-2 @md:row-start-1 @md:pl-0",
                )}
              >
                {request ? (
                  <Link
                    href={`/app/supplier-requests/${request.id}`}
                    className={cx(linkClass, "whitespace-nowrap")}
                    data-selection-request-link
                  >
                    {t("supplierRequests.selection.requested", {
                      n: request.number,
                    })}
                  </Link>
                ) : g.demandIds?.length ? (
                  // Book do parceiro (dono, 26/11/2026): as demandas estão
                  // na Estratégia de compra (o link só com a área liberada).
                  canOpenStrategy ? (
                    <Link
                      href="/app/purchase-strategy"
                      className={cx(linkClass, "whitespace-nowrap")}
                      data-selection-strategy-link
                    >
                      {t("supplierRequests.selection.inStrategy")}
                    </Link>
                  ) : (
                    <Badge tone="success">
                      {t("supplierRequests.selection.inStrategy")}
                    </Badge>
                  )
                ) : (
                  <Badge tone="success">
                    {t("supplierRequests.selection.requestedNoLink")}
                  </Badge>
                )}
                {order && canOpenOrders ? (
                  <Link
                    href={`/app/orders/${order.id}`}
                    className={cx(linkClass, "block whitespace-nowrap text-xs")}
                    data-selection-order-link
                  >
                    {t("orders.number", { number: order.number })}
                  </Link>
                ) : null}
              </div>
              {/* Item escolhido: nome, quantidade e programação de compra. */}
              <div
                className={cx(
                  "col-start-1 row-start-3 min-w-0",
                  UNDER_NAME,
                  "@md:col-span-2 @md:row-start-2",
                  "@3xl:col-span-1 @3xl:col-start-3 @3xl:row-start-1 @3xl:pl-0",
                )}
              >
                <div
                  className="w-fit max-w-full overflow-hidden rounded-md bg-emerald-100 py-0.5 pr-1.5 text-emerald-900"
                  title={t("supplierRequests.selection.requestedRow.chosen")}
                  data-selection-winner
                >
                  <div className="-ml-2.5 flex flex-wrap items-baseline">
                    <Part
                      first
                      className="max-w-full min-w-0 truncate font-semibold"
                    >
                      <span className="sr-only">
                        {t("supplierRequests.selection.requestedRow.chosen")}
                        :{" "}
                      </span>
                      ✓ {chosenName}
                    </Part>
                    <Part className="whitespace-nowrap">
                      {t("supplierRequests.detail.pieces", {
                        n: g.quantity.toLocaleString(t.intl),
                      })}
                    </Part>
                    {rounds ? (
                      <Part
                        className="whitespace-nowrap"
                        data-selection-winner-schedule={rounds}
                      >
                        {t("purchaseRounds.summary.short", {
                          rounds,
                          days: g.schedule!.intervalDays,
                        })}
                      </Part>
                    ) : null}
                    {/* Variações de cor: as peças de cada cor incluída. */}
                    {g.colorPlan?.rows.length ? (
                      <Part
                        data-selection-winner-colors={g.colorPlan.rows.length}
                      >
                        {t("colors.byColor")}:{" "}
                        {g.colorPlan.rows
                          .map(
                            (r) =>
                              `${r.color} ${r.quantity.toLocaleString(t.intl)}`,
                          )
                          .join(" · ")}
                      </Part>
                    ) : null}
                  </div>
                </div>
              </div>
              {/* Preço do escolhido (US$), alinhado entre as linhas. */}
              <div
                className="col-start-2 row-start-3 text-right font-semibold whitespace-nowrap text-zinc-900 tabular-nums @md:col-start-3 @md:row-start-2 @3xl:col-start-4 @3xl:row-start-1 @6xl:col-start-9"
                data-selection-winner-price
              >
                {usdOf(chosen)}
              </div>
              {/* Os números da consulta somados na escolha: colunas próprias
                  na linha bem larga; nas outras, uma linha embaixo, cada
                  número com o nome. */}
              <div
                className={cx(
                  "col-span-2 col-start-1 row-start-4 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-zinc-600",
                  UNDER_NAME,
                  "@md:col-span-3 @md:row-start-3",
                  "@3xl:col-span-5 @3xl:row-start-2",
                  "@6xl:contents",
                )}
                data-selection-group-stats={g.id}
              >
                {statCells(st).map((c, i) => (
                  <span
                    key={c.key}
                    className={cx(
                      "whitespace-nowrap tabular-nums",
                      "@6xl:row-start-1 @6xl:text-right @6xl:text-[13px] @6xl:text-zinc-800",
                      STAT_COLS[i],
                    )}
                    data-selection-group-stat={c.key}
                  >
                    <span className="@6xl:sr-only">{c.label}: </span>
                    {c.value}
                  </span>
                ))}
              </div>
              <div className="col-start-2 row-start-1 justify-self-end @md:col-start-3 @3xl:col-start-5 @6xl:col-start-10">
                <LinkButton
                  href={hrefOf(card.ids)}
                  className="px-2.5 py-1 text-xs whitespace-nowrap"
                  data-selection-block-open
                >
                  {t("supplierRequests.selection.blocks.reopen")}
                </LinkButton>
              </div>
            </ExpandRow>
          </li>
        );
      })}
    </ul>
  );
}
