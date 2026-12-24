"use client";

import { useMemo } from "react";
import { Button, cx, Select, Table, Td, Th } from "@/components/ui";
import { MAX_BOOKING_CONTAINERS } from "@/lib/freight-booking";
import {
  MAX_SPLIT_BOOKINGS,
  type LoadTake,
  type SplitResult,
} from "@/lib/freight-split";
import { fillText, type BuilderTexts } from "@/lib/freight-builder-texts";

/*
 * Dividir o plano em duas ou mais solicitações (dono, 23/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 8): a Wellmix escolhe só quantos containers
 * ficam em cada uma, e o portal mostra como os produtos se repartem, com o
 * mínimo de produtos cortados.
 */

/** O mesmo produto de inspeções diferentes, numa linha só. */
const byProduct = (takes: readonly LoadTake[]) => {
  const out = new Map<
    string,
    { name: string; cartons: number; cbm: number; orders: Set<string> }
  >();
  for (const t of takes) {
    const p = out.get(t.unit.productKey) ?? {
      name: t.unit.name,
      cartons: 0,
      cbm: 0,
      orders: new Set<string>(),
    };
    p.cartons += t.cartons;
    p.cbm += t.cartons * t.unit.cbmPerCarton;
    p.orders.add(t.unit.orderId);
    out.set(t.unit.productKey, p);
  }
  return out;
};

export function FreightSplitPanel({
  sizes,
  onSizes,
  possible,
  result,
  codeOf,
  maxWeightKg,
  texts,
  num,
}: {
  sizes: number[];
  onSizes: (sizes: number[]) => void;
  /** Containers cheios que os marcados dão. */
  possible: number;
  result: SplitResult | null;
  codeOf: (orderId: string) => string;
  maxWeightKg: number | null;
  texts: BuilderTexts;
  num: (n: number, digits?: number) => string;
}) {
  const sum = sizes.reduce((a, n) => a + n, 0);
  const places = useMemo(() => {
    if (!result) return [];
    const list = result.loads.map((l) => byProduct(l.takes));
    return result.rest.length ? [...list, byProduct(result.rest)] : list;
  }, [result]);
  const isCut = (key: string) => places.filter((p) => p.has(key)).length > 1;
  const resize = (i: number, n: number) =>
    onSizes(sizes.map((s, at) => (at === i ? n : s)));
  return (
    <div className="space-y-3" data-freight-split={result?.ok ? "ok" : "no"}>
      <p className="text-sm text-zinc-600">{texts.splitHint}</p>
      <div className="flex flex-wrap items-end gap-3">
        {sizes.map((n, i) => (
          <label key={i} className="block text-xs text-zinc-600">
            {fillText(texts.splitRequest, { n: i + 1 })}
            <Select
              name="splitContainers"
              value={String(n)}
              onChange={(e) => resize(i, Number(e.target.value))}
              data-freight-split-size={i + 1}
            >
              {Array.from({ length: MAX_BOOKING_CONTAINERS }, (_, k) => (
                <option key={k + 1} value={k + 1}>
                  {fillText(texts.planContainers, { n: k + 1 })}
                </option>
              ))}
            </Select>
          </label>
        ))}
        {sizes.length < MAX_SPLIT_BOOKINGS && sizes.length < possible ? (
          <Button
            type="button"
            variant="secondary"
            data-freight-split-add=""
            onClick={() => {
              // A nova sai do que sobra ou da solicitação com mais containers.
              const big = sizes.indexOf(Math.max(...sizes));
              onSizes([
                ...(sum < possible
                  ? sizes
                  : sizes.map((s, at) =>
                      at === big ? Math.max(1, s - 1) : s,
                    )),
                1,
              ]);
            }}
          >
            {texts.splitAdd}
          </Button>
        ) : null}
        {sizes.length > 1 ? (
          <Button
            type="button"
            variant="secondary"
            data-freight-split-remove=""
            onClick={() => onSizes(sizes.slice(0, -1))}
          >
            {texts.splitRemove}
          </Button>
        ) : null}
      </div>
      <p
        className={cx(
          "text-sm",
          sum > possible ? "text-red-700" : "text-zinc-700",
        )}
        data-freight-split-sum={sum}
      >
        {fillText(sum > possible ? texts.splitOver : texts.splitSum, {
          n: sum,
          max: possible,
        })}
      </p>
      {result && sum <= possible ? (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {places.map((products, i) => {
              const load = result.loads[i];
              return (
                <div
                  key={i}
                  className="rounded-xl border border-zinc-200 bg-white p-3"
                  data-freight-split-load={load ? i + 1 : "rest"}
                >
                  <div className="mb-1 text-sm font-semibold">
                    {load
                      ? `${fillText(texts.splitRequest, { n: i + 1 })} · ${fillText(texts.planContainers, { n: load.containers })}`
                      : texts.splitRest}
                  </div>
                  {load ? (
                    <p
                      className={cx(
                        "mb-2 text-xs",
                        load.plan.ok ? "text-emerald-800" : "text-red-700",
                      )}
                    >
                      {load.plan.shares
                        .map((s) => `${Math.round(s * 100)}%`)
                        .join(" · ")}
                      {" · "}
                      {num(load.plan.totalCbm, 2)} m³
                      {load.plan.grossPerContainerKg !== null && maxWeightKg
                        ? ` · ${fillText(texts.weight, {
                            kg: num(load.plan.grossPerContainerKg, 0),
                            max: num(maxWeightKg, 0),
                          })}`
                        : ""}
                    </p>
                  ) : (
                    <p className="mb-2 text-xs text-zinc-600">
                      {num(result.restCbm, 2)} m³
                    </p>
                  )}
                  <Table dense tools={false}>
                    <thead>
                      <tr>
                        <Th>{texts.colProducts}</Th>
                        <Th>{texts.colOrder}</Th>
                        <Th className="text-right">{texts.colCartons}</Th>
                        <Th className="text-right">{texts.colCbm}</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...products].map(([key, p]) => (
                        <tr key={key}>
                          <Td>
                            {p.name}
                            {isCut(key) ? (
                              <span className="block text-[11px] text-amber-700">
                                {texts.splitCut}
                              </span>
                            ) : null}
                          </Td>
                          <Td className="whitespace-nowrap">
                            {[...p.orders].map((id) => (
                              <div key={id}>#{codeOf(id)}</div>
                            ))}
                          </Td>
                          <Td className="text-right tabular-nums">
                            {num(p.cartons, 0)}
                          </Td>
                          <Td className="text-right tabular-nums">
                            {num(p.cbm, 2)}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              );
            })}
          </div>
          {!result.ok ? (
            <p className="text-sm text-red-700">{texts.splitImpossible}</p>
          ) : (
            <p className="text-sm text-zinc-600">{texts.splitInspections}</p>
          )}
        </>
      ) : null}
    </div>
  );
}
