import Link from "next/link";
import type { Translate } from "@/i18n";
import type { PurchaseRound, RequestSchedule } from "@/lib/db/schema";
import { scheduleSummary } from "@/lib/purchase-rounds";
import {
  requestRoundLoads,
  type RequestBookSpecs,
} from "@/lib/supplier-request-specs";
import type { SupplierRequest } from "@/lib/db/schema";
import { formatDate, Table, Td, Th } from "./ui";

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
      <Table dense tableClassName="min-w-[18rem]">
        <thead>
          <tr>
            <Th>{t("purchaseRounds.col.round")}</Th>
            {/* Prazo de entrega: a data da programação (dono, 22/12/2026). */}
            <Th>{t("deliveryDates.due")}</Th>
            <Th className="text-right">{t("purchaseRounds.col.pieces")}</Th>
            {packing ? (
              <>
                <Th className="text-right">
                  {t("purchaseRounds.col.cartons")}
                </Th>
                <Th className="text-right">{t("purchaseRounds.col.cbm")}</Th>
                <Th className="text-right">
                  {t("purchaseRounds.col.grossWeight")}
                </Th>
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

                data-purchase-schedule-round={item.index}
              >
                <Td className="font-semibold">{item.index}</Td>
                <Td className="tabular-nums" data-purchase-schedule-etd>
                  {formatDate(item.expectedAt, t)}
                </Td>
                <Td className="text-right tabular-nums">
                  {item.quantity.toLocaleString(t.intl)}
                </Td>
                {packing ? (
                  <>
                    <Td className="text-right tabular-nums" data-round-cartons>
                      {num(load?.cartons, 0)}
                    </Td>
                    <Td className="text-right tabular-nums" data-round-cbm>
                      {load?.cbm != null && load.cbmFromMeasures ? "≈ " : ""}
                      {num(load?.cbm, 4)}
                    </Td>
                    <Td
                      className="text-right tabular-nums"
                      data-round-gross-weight
                    >
                      {num(load?.grossKg, 2)}
                    </Td>
                  </>
                ) : null}
              </tr>
            );
          })}
          <tr className="font-semibold">
            <Td>{t("purchaseRounds.col.total")}</Td>
            <Td />
            <Td className="text-right tabular-nums">
              {s.total.toLocaleString(t.intl)}
            </Td>
            {packing ? (
              <>
                <Td
                  className="text-right tabular-nums"
                  data-round-total-cartons
                >
                  {num(packing.totals.cartons, 0)}
                </Td>
                <Td className="text-right tabular-nums" data-round-total-cbm>
                  {packing.totals.cbm !== null && approx ? "≈ " : ""}
                  {num(packing.totals.cbm, 4)}
                </Td>
                <Td
                  className="text-right tabular-nums"
                  data-round-total-gross-weight
                >
                  {num(packing.totals.grossKg, 2)}
                </Td>
              </>
            ) : null}
          </tr>
        </tbody>
      </Table>
    </div>
  );
}

/** Rodadas do pedido pai, com o pedido filho de cada uma. */
export function OrderRoundsCard({
  rounds,
  childOrders,
  products,
  starts,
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
  /** O dia em que cada entrega começa, pelo número dela (`roundStarts`). */
  starts: ReadonlyMap<number, string>;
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
  const startOf = (r: PurchaseRound) => starts.get(r.index) ?? r.expectedAt;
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
      <Table dense tableClassName="min-w-[22rem]">
        <thead>
          <tr>
            <Th>{t("purchaseRounds.col.round")}</Th>
            <Th>{t("purchaseRounds.col.date")}</Th>
            {same ? null : (
              <Th className="text-right">{t("purchaseRounds.col.products")}</Th>
            )}
            <Th className="text-right">{t("purchaseRounds.col.pieces")}</Th>
            <Th>{t("purchaseRounds.col.order")}</Th>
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
                className="align-top"
                data-order-round={r.index}
              >
                <Td className="font-semibold">{r.index}</Td>
                <Td className="tabular-nums">{formatDate(r.expectedAt, t)}</Td>
                {same ? null : (
                  <Td
                    className="text-right tabular-nums"
                    title={names.join(", ")}
                  >
                    {new Set(r.items.map((i) => i.productId)).size}
                  </Td>
                )}
                <Td className="text-right tabular-nums">
                  {r.items
                    .reduce((sum, i) => sum + i.quantity, 0)
                    .toLocaleString(t.intl)}
                </Td>
                <Td className="whitespace-nowrap">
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
                          {startOf(r) <= today
                            ? t("purchaseRounds.order.childHeldPrep")
                            : t("purchaseRounds.order.childHeld", {
                                date: formatDate(startOf(r), t),
                              })}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-zinc-500">
                      {startOf(r) <= today && !preparationDone
                        ? t("purchaseRounds.order.waitingPrep")
                        : t("purchaseRounds.order.waiting", {
                            date: formatDate(startOf(r), t),
                          })}
                    </span>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
        {rounds.length > 1 ? (
          <tfoot>
            <tr className="font-semibold">
              <Td colSpan={same ? 2 : 3}>{t("purchaseRounds.col.total")}</Td>
              <Td className="text-right tabular-nums">
                {total.toLocaleString(t.intl)}
              </Td>
              <Td />
            </tr>
          </tfoot>
        ) : null}
      </Table>
      {action}
    </div>
  );
}
