import Link from "next/link";
import type { Translate } from "@/i18n";
import type { PurchaseRound, RequestSchedule } from "@/lib/db/schema";
import { scheduleSummary } from "@/lib/purchase-rounds";
import {
  requestRoundLoads,
  type RequestBookSpecs,
} from "@/lib/supplier-request-specs";
import type { SupplierRequest } from "@/lib/db/schema";
import { formatDate } from "./ui";
import { CellText } from "@/components/cell-text";

/*
 * Programação de compra (docs/PURCHASE_SCHEDULE.md) mostrada ao responsável
 * pelo booking e à Wellmix: rodadas, peças por rodada e total, com as datas.
 */

/** "3 rodadas de 1.000 peças · total 3.000 peças" (ou a lista, se diferentes). */
export function roundsLine(
  schedule: RequestSchedule | null | undefined,
  t: Translate,
): string | null {
  const s = scheduleSummary(schedule);
  if (!s) return null;
  const n = (v: number) => v.toLocaleString(t.intl);
  return s.sameQuantity !== null
    ? t("purchaseRounds.summary.same", {
        rounds: s.rounds,
        perRound: n(s.sameQuantity),
        total: n(s.total),
      })
    : t("purchaseRounds.summary.mixed", {
        rounds: s.rounds,
        list: s.perRound.map(n).join(" / "),
        total: n(s.total),
      });
}

/** "A cada 45 dias, de 01/12/2026 a 14/03/2027". */
export function roundsDates(
  schedule: RequestSchedule | null | undefined,
  t: Translate,
): string | null {
  const s = scheduleSummary(schedule);
  if (!s) return null;
  return t("purchaseRounds.summary.dates", {
    days: s.intervalDays,
    first: formatDate(s.firstDate, t),
    last: formatDate(s.lastDate, t),
  });
}

/**
 * Bloco com o resumo e a tabela das rodadas (solicitação ao fornecedor). Com
 * a solicitação (`request`), cada programação ganha as caixas master, a
 * cubagem e o peso bruto (dono, 07/12/2026; `requestRoundLoads`).
 */
export function PurchaseScheduleTable({
  schedule,
  request,
  book,
  t,
}: {
  schedule: RequestSchedule | null | undefined;
  request?: Pick<SupplierRequest, "variant" | "item" | "quantity" | "schedule">;
  book?: Partial<RequestBookSpecs> | null;
  t: Translate;
}) {
  const s = scheduleSummary(schedule);
  if (!s || !schedule) return null;
  const packing = request ? requestRoundLoads(request, book) : null;
  const loads = new Map(packing?.rounds.map((l) => [l.index, l]) ?? []);
  const num = (v: number | null | undefined, max: number) =>
    v === null || v === undefined
      ? "—"
      : v.toLocaleString(t.intl, { maximumFractionDigits: max });
  const approx = packing?.rounds.some((l) => l.cbmFromMeasures) ?? false;
  return (
    <div
      className="mt-3 space-y-1.5 rounded-lg border border-brand-100 bg-brand-50/40 p-3"
      data-purchase-schedule
    >
      <p className="text-sm font-semibold text-zinc-900">
        {t("purchaseRounds.summary.title")}
      </p>
      <p className="text-sm text-zinc-800" data-purchase-schedule-line>
        {roundsLine(schedule, t)}
      </p>
      <p className="text-xs text-zinc-500">{roundsDates(schedule, t)}</p>
      <div className="overflow-x-auto">
        <table className="min-w-[18rem] text-[13px]">
          <thead>
            <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              <th className="py-1 pr-4 font-medium">
                <CellText max="">{t("purchaseRounds.col.round")}</CellText>
              </th>
              {/* "ETD": a data da programação (dono, 07/12/2026). */}
              <th className="py-1 pr-4 font-medium">
                <CellText max="">{t("purchaseRounds.col.etd")}</CellText>
              </th>
              <th className="py-1 pr-4 text-right font-medium">
                <CellText max="">{t("purchaseRounds.col.pieces")}</CellText>
              </th>
              {packing ? (
                <>
                  <th className="py-1 pr-4 text-right font-medium">
                    <CellText max="">
                      {t("purchaseRounds.col.cartons")}
                    </CellText>
                  </th>
                  <th className="py-1 pr-4 text-right font-medium">
                    <CellText max="">{t("purchaseRounds.col.cbm")}</CellText>
                  </th>
                  <th className="py-1 text-right font-medium">
                    <CellText max="">
                      {t("purchaseRounds.col.grossWeight")}
                    </CellText>
                  </th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {schedule.items.map((item) => {
              const load = loads.get(item.index);
              return (
                <tr
                  key={item.index}
                  className="border-t border-zinc-100"
                  data-purchase-schedule-round={item.index}
                >
                  <td className="py-1 pr-4 font-semibold text-zinc-800">
                    <CellText>{item.index}</CellText>
                  </td>
                  <td
                    className="py-1 pr-4 tabular-nums"
                    data-purchase-schedule-etd
                  >
                    <CellText>{formatDate(item.expectedAt, t)}</CellText>
                  </td>
                  <td className="py-1 pr-4 text-right tabular-nums">
                    <CellText>{item.quantity.toLocaleString(t.intl)}</CellText>
                  </td>
                  {packing ? (
                    <>
                      <td
                        className="py-1 pr-4 text-right tabular-nums"
                        data-round-cartons
                      >
                        <CellText>{num(load?.cartons, 0)}</CellText>
                      </td>
                      <td
                        className="py-1 pr-4 text-right tabular-nums"
                        data-round-cbm
                      >
                        <CellText>
                          {load?.cbm != null && load.cbmFromMeasures
                            ? "≈ "
                            : ""}
                          {num(load?.cbm, 4)}
                        </CellText>
                      </td>
                      <td
                        className="py-1 text-right tabular-nums"
                        data-round-gross-weight
                      >
                        <CellText>{num(load?.grossKg, 2)}</CellText>
                      </td>
                    </>
                  ) : null}
                </tr>
              );
            })}
            <tr className="border-t border-zinc-200 font-semibold">
              <td className="py-1 pr-4">
                <CellText>{t("purchaseRounds.col.total")}</CellText>
              </td>
              <td />
              <td className="py-1 pr-4 text-right tabular-nums">
                <CellText>{s.total.toLocaleString(t.intl)}</CellText>
              </td>
              {packing ? (
                <>
                  <td
                    className="py-1 pr-4 text-right tabular-nums"
                    data-round-total-cartons
                  >
                    <CellText>{num(packing.totals.cartons, 0)}</CellText>
                  </td>
                  <td
                    className="py-1 pr-4 text-right tabular-nums"
                    data-round-total-cbm
                  >
                    <CellText>
                      {packing.totals.cbm !== null && approx ? "≈ " : ""}
                      {num(packing.totals.cbm, 4)}
                    </CellText>
                  </td>
                  <td
                    className="py-1 text-right tabular-nums"
                    data-round-total-gross-weight
                  >
                    <CellText>{num(packing.totals.grossKg, 2)}</CellText>
                  </td>
                </>
              ) : null}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Rodadas do pedido pai, com o pedido filho de cada uma. */
export function OrderRoundsCard({
  rounds,
  childOrders,
  products,
  today,
  preparationDone,
  t,
  action,
}: {
  rounds: PurchaseRound[];
  /** Pedidos filhos (id → número e se está em espera). */
  childOrders: Map<string, { number: number; held: boolean }>;
  /** Produto (id → nome). */
  products: Map<string, string>;
  /** AAAA-MM-DD de hoje (Brasília). */
  today: string;
  preparationDone: boolean;
  t: Translate;
  /** Botão "Gerar as rodadas do dia" (só a Wellmix). */
  action?: React.ReactNode;
}) {
  /* Mais enxuta (dono, 17/12/2026): os produtos e as cores de cada
     programação estão na aba Produtos; aqui, uma linha por programação, com
     a data, as peças e o pedido filho. Quando as programações não levam os
     mesmos produtos, a coluna Produtos diz quantos vão em cada uma. */
  const keyOf = (r: PurchaseRound) =>
    [...new Set(r.items.map((i) => i.productId))].sort().join(",");
  const same = new Set(rounds.map(keyOf)).size <= 1;
  const productCount = new Set(
    rounds.flatMap((r) => r.items.map((i) => i.productId)),
  ).size;
  const total = rounds.reduce(
    (sum, r) => sum + r.items.reduce((s, i) => s + i.quantity, 0),
    0,
  );
  return (
    <div className="space-y-2" data-order-rounds>
      <p className="text-sm text-zinc-600">
        {t("purchaseRounds.order.parentHint")}{" "}
        {same && productCount ? (
          <span data-order-rounds-same={productCount}>
            {t("purchaseRounds.order.sameProducts", { n: productCount })}
          </span>
        ) : null}
      </p>
      <div className="overflow-x-auto">
        <table className="min-w-[22rem] text-[13px]">
          <thead>
            <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              <th className="py-1 pr-4 font-medium">
                <CellText max="">{t("purchaseRounds.col.round")}</CellText>
              </th>
              <th className="py-1 pr-4 font-medium">
                <CellText max="">{t("purchaseRounds.col.date")}</CellText>
              </th>
              {same ? null : (
                <th className="py-1 pr-4 text-right font-medium">
                  <CellText max="">{t("purchaseRounds.col.products")}</CellText>
                </th>
              )}
              <th className="py-1 pr-4 text-right font-medium">
                <CellText max="">{t("purchaseRounds.col.pieces")}</CellText>
              </th>
              <th className="py-1 font-medium">
                <CellText max="">{t("purchaseRounds.col.order")}</CellText>
              </th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((r) => {
              const child = r.orderId ? childOrders.get(r.orderId) : undefined;
              const names = [
                ...new Set(r.items.map((i) => products.get(i.productId))),
              ].filter(Boolean);
              return (
                <tr
                  key={r.index}
                  className="border-t border-zinc-100 align-top"
                  data-order-round={r.index}
                >
                  <td className="py-1 pr-4 font-semibold text-zinc-800">
                    <CellText>{r.index}</CellText>
                  </td>
                  <td className="py-1 pr-4 tabular-nums">
                    <CellText>{formatDate(r.expectedAt, t)}</CellText>
                  </td>
                  {same ? null : (
                    <td
                      className="py-1 pr-4 text-right tabular-nums"
                      title={names.join(", ")}
                    >
                      {new Set(r.items.map((i) => i.productId)).size}
                    </td>
                  )}
                  <td className="py-1 pr-4 text-right tabular-nums">
                    {r.items
                      .reduce((sum, i) => sum + i.quantity, 0)
                      .toLocaleString(t.intl)}
                  </td>
                  <td className="whitespace-nowrap py-1">
                    {r.orderId ? (
                      <>
                        <Link
                          href={`/app/orders/${r.orderId}`}
                          className="font-medium text-brand-700 underline underline-offset-2"
                          data-order-round-child={r.index}
                        >
                          {t("purchaseRounds.order.child", {
                            n: child?.number ?? "—",
                          })}
                        </Link>
                        {child?.held ? (
                          <span className="ml-2 text-xs text-zinc-500">
                            {t("purchaseRounds.order.childHeld")}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-zinc-500">
                        {r.expectedAt <= today && !preparationDone
                          ? t("purchaseRounds.order.waitingPrep")
                          : t("purchaseRounds.order.waiting", {
                              date: formatDate(r.expectedAt, t),
                            })}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {rounds.length > 1 ? (
            <tfoot>
              <tr className="border-t border-zinc-200 font-semibold text-zinc-800">
                <td className="py-1 pr-4" colSpan={same ? 2 : 3}>
                  {t("purchaseRounds.col.total")}
                </td>
                <td className="py-1 pr-4 text-right tabular-nums">
                  {total.toLocaleString(t.intl)}
                </td>
                <td />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {action}
    </div>
  );
}
