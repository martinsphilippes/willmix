import { ActionError } from "@/components/action-error";
import { realName } from "@/lib/placeholder-name";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { loadFinance } from "@/lib/services/finance";
import { milestoneTitle } from "@/lib/milestones";
import {
  approx,
  costEstimateNote,
  fxEffectText,
  fxRateLines,
  missingFxText,
} from "@/components/finance-fx-text";
import { FxInform } from "@/components/fx-inform";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import type { ReactNode } from "react";
import {
  Badge,
  cx,
  Empty,
  PageHeader,
  Stat,
  Table,
  Td,
  TextLink,
  Th,
  formatMoney,
  rowClass,
} from "@/components/ui";
import { ChatOpenButton } from "@/components/chat-open-button";
import { ActionsTd, ActionsTh, ItemName } from "@/components/table-parts";
import { orderProductCodes } from "@/lib/services/product-codes";
import { ServerPager, SortTh } from "@/components/server-table";
import {
  SERVER_TABLE_FROM,
  parseServerPage,
  parseServerSort,
  serverTable,
  type ServerColumn,
} from "@/lib/server-table";
import { currentPageSize } from "@/lib/page-size";

/** Valor no card: um pouco menor que o padrão do Stat, para caber seis cards numa linha. */
function Money({ children }: { children: ReactNode }) {
  return (
    // Valor inteiro numa linha (no celular a letra diminui em vez de quebrar o número).
    <span className="block whitespace-nowrap text-base leading-tight tabular-nums sm:text-xl">
      {children}
    </span>
  );
}

/** Financeiro: venda, recebimentos, custo, pagamentos e margem por pedido. Só Wellmix. */
export default async function FinancePage({
  searchParams,
}: PageProps<"/app/finance">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "finance");
  const t = await getT();
  const { rows, summary } = await loadFinance();
  // Volta do "Informar câmbio" da linha: ?row=<pedido>&fx=saved ou &error=<código>.
  const sp = await searchParams;
  const { row, fx: fxSaved, error } = sp;
  const rowId = typeof row === "string" ? row : null;
  const errorText =
    typeof error === "string" && error
      ? t(`orders.error.${error}` as DictionaryKey) !== `orders.error.${error}`
        ? t(`orders.error.${error}` as DictionaryKey)
        : fallbackError(t, error)
      : null;
  // Erro de uma linha que não está mais na lista: aviso no alto.
  const rowShown = rows.some(
    (r) => r.order.id === rowId && r.order.status !== "CANCELLED",
  );
  // Lista longa: ordem e página no servidor (auditoria de performance,
  // 14/11/2026: 129 MB de HTML com o histórico do Sankhya). Curta: como antes.
  // A linha que volta do "Informar câmbio" (?row=) abre na página dela.
  type Row = (typeof rows)[number];
  const live = (r: Row) => r.order.status !== "CANCELLED";
  // Marco atual do pedido (fase 4a, docs/MILESTONES.md) no lugar da etapa.
  const stageText = (r: Row) =>
    r.milestone
      ? milestoneTitle(t, r.milestone)
      : t(`stage.${r.order.status}` as DictionaryKey);
  const pctText = (r: Row) =>
    r.marginPct !== null
      ? approx(
          `${r.marginPct.toLocaleString(t.intl, { maximumFractionDigits: 1 })}%`,
          r.estimated,
        )
      : "—";
  const effectValue = (r: Row) => {
    if (!live(r) || r.margin === null) return null;
    const effect = fxEffectText(t, r);
    if (!effect || r.fxEffect === null) return null;
    const money = formatMoney(r.fxEffect, r.sellCurrency, t);
    return {
      ...effect,
      value: approx(r.fxEffect > 0 ? `+${money}` : money, r.estimated),
    };
  };
  // Padrão das tabelas (dono, 05/12/2026): uma informação por coluna, "—"
  // quando falta (docs/FLOW_MENU.md, "Tabelas dos passos").
  const financeColumns: ServerColumn<Row>[] = [
    { key: "number", text: (r) => `#${r.order.number}` },
    {
      key: "stage",
      text: (r) => (live(r) ? stageText(r) : t("stage.CANCELLED")),
    },
    { key: "customer", text: (r) => r.customerName },
    { key: "product", text: (r) => realName(r.productName) ?? "—" },
    { key: "sell", text: (r) => formatMoney(r.sell, r.sellCurrency, t) },
    {
      key: "received",
      text: (r) => formatMoney(r.received, r.sellCurrency, t),
    },
    {
      key: "receivable",
      text: (r) => formatMoney(r.receivable, r.sellCurrency, t),
    },
    { key: "fob", text: (r) => formatMoney(r.fob, r.fobCurrency, t) },
    { key: "paid", text: (r) => formatMoney(r.paid, r.fobCurrency, t) },
    {
      key: "paidOther",
      text: (r) =>
        Object.entries(r.paidOther)
          .map(([c, v]) => formatMoney(v, c, t))
          .join(" · ") || "—",
    },
    { key: "payable", text: (r) => formatMoney(r.payable, r.fobCurrency, t) },
    {
      key: "fx",
      text: (r) => (live(r) ? (fxRateLines(t, r)?.main ?? "—") : "—"),
    },
    {
      key: "fxNotes",
      text: (r) =>
        (live(r) ? fxRateLines(t, r)?.notes.join(" · ") : null) || "—",
    },
    {
      key: "fxMissing",
      text: (r) => (live(r) ? missingFxText(t, r) : null) ?? "—",
    },
    {
      key: "cost",
      text: (r) =>
        !live(r)
          ? "—"
          : r.cost !== null
            ? approx(formatMoney(r.cost, r.sellCurrency, t), r.estimated)
            : t("finance.fxMissing"),
    },
    {
      key: "margin",
      text: (r) =>
        r.margin !== null && live(r)
          ? approx(formatMoney(r.margin, r.sellCurrency, t), r.estimated)
          : "—",
    },
    {
      key: "marginPct",
      text: (r) => (r.margin !== null && live(r) ? pctText(r) : "—"),
    },
    { key: "fxEffect", text: (r) => effectValue(r)?.value ?? "—" },
  ];
  const serverMode = rows.length > SERVER_TABLE_FROM;
  const one = (v: string | string[] | undefined) =>
    typeof v === "string" ? v : undefined;
  const sort = serverMode
    ? parseServerSort(one(sp.sort), financeColumns)
    : null;
  const paged = serverTable(rows, financeColumns, {
    sort,
    page: parseServerPage(one(sp.page)),
    size: serverMode ? await currentPageSize() : Math.max(rows.length, 1),
    decimalComma: t.locale === "pt",
    reveal: rowId ? (r) => r.order.id === rowId : undefined,
  });
  // O código em cinza embaixo do nome (P17), só das linhas da página.
  const codes = await orderProductCodes(paged.rows.map((r) => r.order.id));
  const listHref = (patch: { sort?: string | null; page?: number }) => {
    const params = new URLSearchParams();
    const sortValue =
      patch.sort !== undefined
        ? patch.sort
        : sort
          ? `${sort.desc ? "-" : ""}${sort.key}`
          : null;
    if (sortValue) params.set("sort", sortValue);
    if (patch.page) params.set("page", String(patch.page + 1));
    const query = params.toString();
    return query ? `/app/finance?${query}` : "/app/finance";
  };
  const header = (label: string, column: string) =>
    serverMode ? (
      <SortTh
        label={label}
        column={column}
        sort={sort}
        href={(value) => listHref({ sort: value })}
        t={t}
      />
    ) : (
      <Th>{label}</Th>
    );
  const fmtBy = (map: Record<string, number>) =>
    Object.entries(map)
      .filter(([, v]) => v > 0.005)
      .map(([c, v]) => formatMoney(v, c, t))
      .join(" · ") || formatMoney(0, "USD", t);

  return (
    <>
      <PageHeader title={t("finance.title")} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Stat
          label={t("finance.sold")}
          value={
            <Money>{formatMoney(summary.sell, summary.currency, t)}</Money>
          }
        />
        <Stat
          label={t("finance.received")}
          value={
            <Money>{formatMoney(summary.received, summary.currency, t)}</Money>
          }
        />
        <Stat
          label={t("finance.receivable")}
          value={
            <Money>
              {formatMoney(summary.receivable, summary.currency, t)}
            </Money>
          }
          tone={summary.receivable > 0 ? "warning" : undefined}
        />
        <Stat
          label={t("finance.paid")}
          value={<Money>{fmtBy(summary.paidByCurrency)}</Money>}
        />
        <Stat
          label={t("finance.payable")}
          value={<Money>{fmtBy(summary.payableByCurrency)}</Money>}
          tone={
            Object.values(summary.payableByCurrency).some((v) => v > 0.005)
              ? "warning"
              : undefined
          }
        />
        <Stat
          label={[
            t("finance.margin"),
            summary.estimated > 0
              ? `(${t("finance.fx.estimatedCount", { n: String(summary.estimated) })})`
              : null,
            summary.missingFx > 0
              ? `(${t("finance.fxMissing")}: ${summary.missingFx})`
              : null,
          ]
            .filter(Boolean)
            .join(" ")}
          value={
            <>
              <Money>
                {summary.marginPct !== null
                  ? approx(
                      formatMoney(summary.margin, summary.currency, t),
                      summary.estimated > 0,
                    )
                  : "—"}
              </Money>
              {/* Percentual embaixo: com o "~" o valor e o % não cabem numa linha do card. */}
              {summary.marginPct !== null ? (
                <span className="mt-0.5 block text-xs font-medium text-zinc-600 tabular-nums">
                  {approx(
                    `${summary.marginPct.toLocaleString(t.intl, { maximumFractionDigits: 1 })}%`,
                    summary.estimated > 0,
                  )}
                </span>
              ) : null}
              {summary.fxEffect !== null &&
              Math.abs(summary.fxEffect) >= 0.01 ? (
                <span
                  className={cx(
                    "mt-1 block text-xs font-medium",
                    summary.fxEffect < 0 ? "text-red-700" : "text-emerald-700",
                  )}
                  data-fx-effect-total=""
                >
                  {t("finance.fx.effect", {
                    value: approx(
                      `${summary.fxEffect > 0 ? "+" : ""}${formatMoney(summary.fxEffect, summary.currency, t)}`,
                      summary.fxEffectEstimated,
                    ),
                  })}
                </span>
              ) : null}
            </>
          }
          tone={
            summary.margin < 0
              ? "danger"
              : summary.missingFx > 0
                ? "warning"
                : undefined
          }
        />
      </div>

      <div className="mt-4">
        {errorText && !rowShown ? (
          <div className="mb-3">
            <ActionError t={t}>{errorText}</ActionError>
          </div>
        ) : null}
        {rows.length === 0 ? (
          <Empty>{t("common.none")}</Empty>
        ) : (
          <Table tools={!serverMode}>
            <thead>
              <tr>
                {header(t("finance.col.number"), "number")}
                {header(t("finance.col.stage"), "stage")}
                {header(t("common.customer"), "customer")}
                {header(t("common.product"), "product")}
                {header(t("finance.sale"), "sell")}
                {header(t("finance.received"), "received")}
                {header(t("finance.receivable"), "receivable")}
                {header(t("orders.fob"), "fob")}
                {header(t("finance.paid"), "paid")}
                {header(t("finance.col.paidOther"), "paidOther")}
                {header(t("finance.payable"), "payable")}
                {header(t("finance.fx"), "fx")}
                {header(t("finance.col.fxNotes"), "fxNotes")}
                {header(t("finance.col.fxMissing"), "fxMissing")}
                {header(t("finance.cost"), "cost")}
                {header(t("finance.margin"), "margin")}
                {header(t("finance.col.marginPct"), "marginPct")}
                {header(t("finance.col.fxEffect"), "fxEffect")}
                <ActionsTh label={t("common.actions")} />
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((r) => (
                <tr
                  key={r.order.id}
                  // Âncora da volta do "Informar câmbio" (#fx-<pedido>).
                  id={`fx-${r.order.id}`}
                  className={cx(rowClass, "scroll-mt-24")}
                >
                  <Td className="whitespace-nowrap">
                    <TextLink href={`/app/orders/${r.order.id}`}>
                      #{r.order.number}
                    </TextLink>
                  </Td>
                  <Td>
                    {/* Cancelado fica no histórico, mas fora de vendido, custo e margem. */}
                    {r.order.status === "CANCELLED" ? (
                      <Badge tone="danger">{t("stage.CANCELLED")}</Badge>
                    ) : (
                      <span className="text-xs text-zinc-600">
                        {stageText(r)}
                      </span>
                    )}
                  </Td>
                  <Td>{r.customerName}</Td>
                  <Td>
                    <ItemName
                      name={realName(r.productName) ?? "—"}
                      code={codes.get(r.order.id)}
                    />
                  </Td>
                  <Td
                    className={cx(
                      "whitespace-nowrap font-semibold",
                      r.order.status === "CANCELLED"
                        ? "text-zinc-400 line-through"
                        : "text-zinc-900",
                    )}
                  >
                    {formatMoney(r.sell, r.sellCurrency, t)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {formatMoney(r.received, r.sellCurrency, t)}
                  </Td>
                  <Td className="whitespace-nowrap font-medium">
                    <span
                      className={
                        r.receivable > 0 ? "text-amber-700" : "text-emerald-700"
                      }
                    >
                      {formatMoney(r.receivable, r.sellCurrency, t)}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {formatMoney(r.fob, r.fobCurrency, t)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {formatMoney(r.paid, r.fobCurrency, t)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {/* Pago em outra moeda: coluna própria, na moeda dele. */}
                    {Object.keys(r.paidOther).length > 0
                      ? Object.entries(r.paidOther).map(([c, v]) => (
                          <div key={c} data-paid-other={c}>
                            {formatMoney(v, c, t)}
                          </div>
                        ))
                      : "—"}
                  </Td>
                  <Td className="whitespace-nowrap font-medium">
                    <span
                      className={
                        r.payable > 0 ? "text-amber-700" : "text-emerald-700"
                      }
                    >
                      {formatMoney(r.payable, r.fobCurrency, t)}
                    </span>
                  </Td>
                  {(() => {
                    // Cancelado: fora de custo e margem, sem câmbio a mostrar.
                    const fx = live(r) ? fxRateLines(t, r) : null;
                    // Pagamento feito sem o câmbio do banco: aviso aqui, o
                    // "Informar câmbio" na coluna Ações.
                    const missing = live(r) ? missingFxText(t, r) : null;
                    return (
                      <>
                        <Td className="whitespace-nowrap">
                          {fx ? (
                            <span
                              className="tabular-nums"
                              data-fx-basis={r.fxBasis ?? "none"}
                            >
                              {fx.main}
                            </span>
                          ) : (
                            "—"
                          )}
                        </Td>
                        <Td>
                          {fx && fx.notes.length > 0 ? (
                            <div
                              className="max-w-52 space-y-0.5 text-xs text-zinc-600"
                              data-fx-notes=""
                            >
                              {fx.notes.map((note, i) => (
                                <div key={i}>{note}</div>
                              ))}
                            </div>
                          ) : (
                            "—"
                          )}
                        </Td>
                        <Td>
                          {missing ? (
                            <p
                              className="max-w-52 text-xs font-semibold leading-snug text-amber-800"
                              data-fx-missing={r.missingFx.length}
                            >
                              {missing}
                            </p>
                          ) : (
                            "—"
                          )}
                        </Td>
                      </>
                    );
                  })()}
                  <Td className="whitespace-nowrap">
                    {r.order.status === "CANCELLED" ? (
                      "—"
                    ) : r.cost !== null ? (
                      <span title={costEstimateNote(t, r) ?? undefined}>
                        {approx(
                          formatMoney(r.cost, r.sellCurrency, t),
                          r.estimated,
                        )}
                      </span>
                    ) : (
                      <Badge tone="warning">{t("finance.fxMissing")}</Badge>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap font-semibold text-zinc-900">
                    {r.margin !== null && live(r) ? (
                      <span className={cx(r.margin < 0 && "text-red-700")}>
                        {approx(
                          formatMoney(r.margin, r.sellCurrency, t),
                          r.estimated,
                        )}
                      </span>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td className="whitespace-nowrap tabular-nums">
                    {r.margin !== null && live(r) ? pctText(r) : "—"}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {(() => {
                      const effect = effectValue(r);
                      return effect ? (
                        <span
                          title={effect.title}
                          className={cx(
                            "font-medium",
                            effect.negative
                              ? "text-red-700"
                              : "text-emerald-700",
                          )}
                          data-fx-effect=""
                        >
                          {effect.value}
                        </span>
                      ) : (
                        "—"
                      );
                    })()}
                  </Td>
                  <ActionsTd>
                    {(() => {
                      const here = rowId === r.order.id && live(r);
                      return (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {live(r) && r.missingFx.length > 0 ? (
                            <FxInform
                              t={t}
                              orderId={r.order.id}
                              payments={r.missingFx}
                              open={here && !!errorText}
                            />
                          ) : null}
                          <ChatOpenButton
                            target={{ orderId: r.order.id }}
                            label={t("chat.open")}
                          />
                          {here && fxSaved === "saved" ? (
                            <p
                              className="w-full max-w-44 whitespace-normal text-left text-xs font-medium text-emerald-700"
                              data-fx-saved=""
                            >
                              {t("finance.fx.savedShort")}
                            </p>
                          ) : null}
                          {here && errorText ? (
                            <p
                              className="w-full max-w-44 whitespace-normal text-left text-xs font-medium text-red-700"
                              role="alert"
                              data-fx-error=""
                            >
                              {errorText}
                            </p>
                          ) : null}
                        </div>
                      );
                    })()}
                  </ActionsTd>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {serverMode ? (
          <ServerPager page={paged} href={(page) => listHref({ page })} t={t} />
        ) : null}
        {/* Legenda do "~" sempre que alguma linha mostra estimativa (inclusive
            pedidos vendidos em outra moeda, fora do total). */}
        {rows.some((r) => r.estimated && r.order.status !== "CANCELLED") ? (
          <p className="mt-2 text-xs text-zinc-500">
            {t("finance.fx.estimateNote")}
          </p>
        ) : null}
      </div>
    </>
  );
}
