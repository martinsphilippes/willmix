"use client";

import { useMemo, useState } from "react";
import { Button, cx, Input, Select, Table, Td, Th } from "@/components/ui";
import { MAX_BOOKING_CONTAINERS } from "@/lib/freight-booking";
import {
  MAX_SPLIT_BOOKINGS,
  type LoadTake,
  type LoadUnit,
  type SplitResult,
} from "@/lib/freight-split";
import { ActionsTd, ActionsTh } from "@/components/table-parts";
import { fillText, type BuilderTexts } from "@/lib/freight-builder-texts";

/*
 * Dividir o plano em duas ou mais solicitações (dono, 23/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 8): a Wellmix escolhe só quantos containers
 * ficam em cada uma, e o portal mostra como os produtos se repartem, com o
 * mínimo de produtos cortados. Cada produto mostra o valor unitário e o total,
 * e pode mudar de solicitação (ou voltar à fila), inteiro ou em parte (dono,
 * 28/12/2026).
 */

/** O mesmo produto de inspeções diferentes, numa linha só. */
const byProduct = (takes: readonly LoadTake[]) => {
  const out = new Map<
    string,
    {
      name: string;
      cartons: number;
      cbm: number;
      orders: Set<string>;
      units: LoadUnit[];
      /** Valor em USD e peças das caixas daqui; nulos sem preço. */
      value: number | null;
      pieces: number;
    }
  >();
  for (const t of takes) {
    const p = out.get(t.unit.productKey) ?? {
      name: t.unit.name,
      cartons: 0,
      cbm: 0,
      orders: new Set<string>(),
      units: [],
      value: 0,
      pieces: 0,
    };
    p.cartons += t.cartons;
    p.cbm += t.cartons * t.unit.cbmPerCarton;
    p.orders.add(t.unit.orderId);
    p.units.push(t.unit);
    const share = t.cartons / t.unit.cartons;
    p.pieces += (t.unit.pieces ?? 0) * share;
    p.value =
      p.value === null || typeof t.unit.valueUsd !== "number"
        ? null
        : p.value + t.unit.valueUsd * share;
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
  onMove,
  onReset,
  usd,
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
  /** Passa caixas de um produto para outra solicitação (a última é a fila). */
  onMove: (
    units: readonly LoadUnit[],
    from: number,
    to: number,
    cartons: number,
  ) => void;
  /** Volta à divisão do portal; nulo quando nada foi mudado. */
  onReset: (() => void) | null;
  /** O valor em USD; nulo para quem não vê o preço de compra. */
  usd: ((n: number | null) => string) | null;
}) {
  const [moving, setMoving] = useState<string | null>(null);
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
                  {usd ? (
                    <p
                      className="mb-2 text-xs font-medium text-zinc-700"
                      data-freight-split-value={load ? i + 1 : "rest"}
                    >
                      {texts.colValue}:{" "}
                      {usd(
                        [...products.values()].reduce<number | null>(
                          (a, p) =>
                            a === null || p.value === null ? null : a + p.value,
                          0,
                        ),
                      )}
                    </p>
                  ) : null}
                  <Table dense tools={false}>
                    <thead>
                      <tr>
                        <Th>{texts.colProducts}</Th>
                        <Th>{texts.colOrder}</Th>
                        <Th className="text-right">{texts.colCartons}</Th>
                        <Th className="text-right">{texts.colCbm}</Th>
                        {usd ? (
                          <>
                            <Th className="text-right">{texts.colUnitValue}</Th>
                            <Th className="text-right">{texts.colValue}</Th>
                          </>
                        ) : null}
                        <ActionsTh label={texts.colActions} />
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
                          {usd ? (
                            <>
                              <Td className="whitespace-nowrap text-right tabular-nums">
                                {usd(
                                  p.value !== null && p.pieces
                                    ? p.value / p.pieces
                                    : null,
                                )}
                              </Td>
                              <Td className="whitespace-nowrap text-right tabular-nums">
                                {usd(p.value)}
                              </Td>
                            </>
                          ) : null}
                          <ActionsTd>
                            {moving === `${i}|${key}` ? (
                              <MoveProduct
                                cartons={p.cartons}
                                whole={p.units.every((u) => u.lineKey === null)}
                                targets={[
                                  ...sizes.map((_, at) => ({
                                    at,
                                    label: fillText(texts.splitRequest, {
                                      n: at + 1,
                                    }),
                                  })),
                                  { at: sizes.length, label: texts.splitQueue },
                                ].filter((x) => x.at !== i)}
                                texts={texts}
                                onCancel={() => setMoving(null)}
                                onMove={(to, cartons) => {
                                  onMove(p.units, i, to, cartons);
                                  setMoving(null);
                                }}
                              />
                            ) : (
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setMoving(`${i}|${key}`)}
                                data-freight-move={p.name}
                              >
                                {texts.splitMove}
                              </Button>
                            )}
                          </ActionsTd>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              );
            })}
          </div>
          {onReset ? (
            <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-700">
              {texts.splitManual}
              <Button
                type="button"
                variant="secondary"
                onClick={onReset}
                data-freight-split-reset=""
              >
                {texts.splitReset}
              </Button>
            </div>
          ) : null}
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

/** Quantas caixas e para onde: todas, ou só uma parte. */
function MoveProduct({
  cartons,
  whole,
  targets,
  texts,
  onMove,
  onCancel,
}: {
  cartons: number;
  /** A inspeção não se divide: vai com todas as caixas. */
  whole: boolean;
  targets: Array<{ at: number; label: string }>;
  texts: BuilderTexts;
  onMove: (to: number, cartons: number) => void;
  onCancel: () => void;
}) {
  const [to, setTo] = useState(targets[0]?.at ?? 0);
  const [count, setCount] = useState(String(cartons));
  const n = Number(count);
  const valid = Number.isInteger(n) && n >= 1 && n <= cartons;
  return (
    <div className="flex min-w-44 flex-col gap-1.5" data-freight-move-form="">
      <label className="block text-xs text-zinc-600">
        {fillText(texts.splitMoveCartons, { max: cartons })}
        <Input
          dense
          inputMode="numeric"
          value={count}
          readOnly={whole}
          maxLength={7}
          aria-invalid={!valid || undefined}
          onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))}
          data-freight-move-cartons=""
        />
      </label>
      <label className="block text-xs text-zinc-600">
        {texts.splitMoveTo}
        <Select
          search
          value={String(to)}
          onChange={(e) => setTo(Number(e.target.value))}
          data-freight-move-to=""
        >
          {targets.map((x) => (
            <option key={x.at} value={x.at}>
              {x.label}
            </option>
          ))}
        </Select>
      </label>
      <span className="flex gap-1.5">
        <Button
          type="button"
          disabled={!valid}
          onClick={() => onMove(to, n)}
          data-freight-move-send=""
        >
          {texts.splitMove}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {texts.splitMoveCancel}
        </Button>
      </span>
    </div>
  );
}
