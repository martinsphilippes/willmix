"use client";

import { useMemo, useState } from "react";
import { saveFreightBookingAction } from "@/app/app/actions/freight-booking";
import { Button, cx, Select, Table, Td, Textarea, Th } from "@/components/ui";
import { bookingPlan, MAX_BOOKING_CONTAINERS } from "@/lib/freight-booking";
import {
  defaultSizes,
  manualOf,
  moveCartons,
  splitBooking,
  splitFromManual,
  type ManualSplit,
  splittableContainers,
  type SplittableCandidate,
} from "@/lib/freight-split";
import { fillText, type BuilderTexts } from "@/lib/freight-builder-texts";
import { FreightSplitPanel } from "@/components/freight-split-panel";
import { roundShare } from "@/lib/container-composition";
import { formatDate } from "@/lib/dates";

/*
 * Montagem da Solicitação de Container de um grupo (dono, 21/12/2026;
 * docs/FREIGHT_BOOKING.md): os pedidos da fila com a caixa de marcar e, ao
 * marcar, os containers na hora (a mesma conta do servidor, `bookingPlan`):
 * quantos, a ocupação de cada um e o que falta. "Gravar o rascunho" só sai
 * com o plano válido (1 a 5 containers, todos com 98% ou mais). O plano que
 * não fecha assim, ou que a Wellmix quer separar, se divide em duas ou mais
 * solicitações (`FreightSplitPanel`, seção 8).
 */

export interface BuilderRow extends SplittableCandidate {
  cbm: number;
  cartons: number;
  complete: boolean;
  etd: string;
  /** Prazo de entrega. */
  dueAt: string;
  /** Soma dos produtos inspecionados, em USD; nulo sem preço. */
  valueUsd: number | null;
  sampleOrder: boolean;
}

export function FreightBookingBuilder({
  groupKey,
  rows,
  capacityCbm,
  maxWeightKg,
  containerCode,
  suggestion,
  agents,
  defaultAgentId,
  texts,
  intl,
  seeValue,
}: {
  groupKey: string;
  rows: BuilderRow[];
  capacityCbm: number;
  maxWeightKg: number | null;
  containerCode: string;
  suggestion: string[];
  agents: Array<{ id: string; name: string }>;
  defaultAgentId: string | null;
  texts: BuilderTexts;
  intl: string;
  /** Vê o preço de compra (`canSeePurchasePrice`). */
  seeValue: boolean;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const chosen = useMemo(
    () => rows.filter((r) => picked.has(r.orderId)),
    [rows, picked],
  );
  const plan = useMemo(
    () => bookingPlan(chosen, capacityCbm, maxWeightKg),
    [chosen, capacityCbm, maxWeightKg],
  );
  // Os containers de cada solicitação: aberta sozinha quando os marcados não
  // fecham inteiros numa só. O que não enche container fica na fila.
  const possible = splittableContainers(chosen, capacityCbm);
  const canSplit =
    possible >= (plan.ok ? 2 : 1) && chosen.every((r) => r.units.length > 0);
  const [wantSplit, setWantSplit] = useState<boolean | null>(null);
  const splitting = canSplit && (wantSplit ?? !plan.ok);
  const proposed = useMemo(
    () =>
      splitting
        ? defaultSizes(chosen, capacityCbm, maxWeightKg, plan.ok ? 2 : 1)
        : [],
    [splitting, chosen, capacityCbm, maxWeightKg, plan.ok],
  );
  const [typedSizes, setTypedSizes] = useState<number[] | null>(null);
  const sizes = typedSizes ?? proposed;
  const portalSplit = useMemo(
    () =>
      splitting ? splitBooking(chosen, sizes, capacityCbm, maxWeightKg) : null,
    [splitting, chosen, sizes, capacityCbm, maxWeightKg],
  );
  // Os produtos que a Wellmix mudou de container (dono, 28/12/2026).
  const [manual, setManual] = useState<ManualSplit | null>(null);
  const manualSplit = useMemo(
    () =>
      splitting && manual
        ? splitFromManual(chosen, sizes, manual, capacityCbm, maxWeightKg)
        : null,
    [splitting, manual, chosen, sizes, capacityCbm, maxWeightKg],
  );
  const split = manualSplit ?? portalSplit;
  const splitReady =
    !!split?.ok && sizes.reduce((a, n) => a + n, 0) <= possible;
  const num = (n: number, digits = 2) =>
    n.toLocaleString(intl, { maximumFractionDigits: digits });
  const usd = (n: number | null | undefined) =>
    typeof n === "number"
      ? `USD ${n.toLocaleString(intl, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : "—";
  const date = (iso: string | null) => formatDate(iso, intl);
  // Outros marcados, outro plano: a divisão volta à que o portal propõe.
  const choose = (next: Set<string>) => {
    setPicked(next);
    setTypedSizes(null);
    setWantSplit(null);
    setManual(null);
  };
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    choose(next);
  };
  const pickedCount = picked.size;
  return (
    <form
      action={saveFreightBookingAction}
      className="space-y-3"
      data-freight-builder={groupKey}
    >
      {suggestion.length ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Button
            type="button"
            variant="secondary"
            onClick={() => choose(new Set(suggestion))}
            data-freight-use-suggestion=""
          >
            {texts.useSuggestion}
          </Button>
        </div>
      ) : null}
      <Table dense tableClassName="min-w-[44rem]">
        <thead>
          <tr>
            <Th>{texts.colPick}</Th>
            <Th>{texts.colOrder}</Th>
            <Th>{texts.colKind}</Th>
            <Th>{texts.colProducts}</Th>
            <Th className="text-right">{texts.colCartons}</Th>
            <Th className="text-right">{texts.colCbm}</Th>
            <Th className="text-right">{texts.colShare}</Th>
            {seeValue ? <Th className="text-right">{texts.colValue}</Th> : null}
            <Th>{texts.colInspected}</Th>
            <Th>{texts.colEtd}</Th>
            <Th>{texts.colDue}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const on = picked.has(r.orderId);
            return (
              <tr
                key={r.orderId}
                className={cx(on && "bg-brand-50/50")}
                data-freight-row={r.orderNumber}
              >
                <Td>
                  <input
                    type="checkbox"
                    name="orderId"
                    value={r.orderId}
                    checked={on}
                    disabled={!r.complete}
                    onChange={() => toggle(r.orderId)}
                    aria-label={`#${r.orderCode ?? r.orderNumber}`}
                  />
                </Td>
                <Td className="font-medium">
                  <a
                    href={`/app/flow/production/booking/${r.orderId}`}
                    className="underline-offset-2 hover:underline"
                    rel="noopener"
                  >
                    #{r.orderCode ?? r.orderNumber}
                  </a>
                </Td>
                <Td>{r.sampleOrder ? texts.kindSample : texts.kindDelivery}</Td>
                <Td
                  className="max-w-[18rem] truncate"
                  title={r.lines.map((l) => l.name).join(", ")}
                >
                  {r.lines.map((l) => l.name).join(", ")}
                </Td>
                <Td className="text-right tabular-nums">
                  {r.cartons ? num(r.cartons, 0) : "—"}
                </Td>
                <Td className="text-right tabular-nums">
                  {r.complete ? (
                    num(r.cbm, 3)
                  ) : (
                    <span className="text-amber-700">
                      {texts.missingPacking}
                    </span>
                  )}
                </Td>
                <Td className="text-right tabular-nums">
                  {r.complete && capacityCbm
                    ? `${Math.round((r.cbm / capacityCbm) * 100)}%`
                    : "—"}
                </Td>
                {seeValue ? (
                  <Td
                    className="whitespace-nowrap text-right tabular-nums"
                    data-freight-row-value={r.orderNumber}
                  >
                    {usd(r.valueUsd)}
                  </Td>
                ) : null}
                <Td>{date(r.inspectedAt)}</Td>
                <Td>{date(r.etd)}</Td>
                <Td>{date(r.dueAt)}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <div
        className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm"
        data-freight-plan={plan.ok ? "ok" : "no"}
      >
        <div className="mb-1 font-semibold">
          {texts.planTitle} ({containerCode})
        </div>
        {!pickedCount ? (
          <p className="text-zinc-600">{texts.planNone}</p>
        ) : (
          <>
            <p className={plan.ok ? "text-emerald-800" : "text-zinc-800"}>
              {fillText(plan.ok ? texts.planOk : texts.planContainers, {
                n: plan.containers,
              })}{" "}
              · {num(plan.totalCbm, 3)} m³ · {num(plan.cartons, 0)}{" "}
              {texts.colCartons.toLowerCase()}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {plan.shares.map((s, i) => {
                const pct = Math.round(s * 100);
                const ok = roundShare(s) >= 0.98;
                return (
                  <div
                    key={i}
                    className="w-24 rounded-md border border-zinc-200 bg-white p-1.5"
                    data-freight-container={pct}
                  >
                    <div className="text-xs text-zinc-500">#{i + 1}</div>
                    <div className="h-2 overflow-hidden rounded bg-zinc-100">
                      <div
                        className={cx(
                          "h-full",
                          ok ? "bg-emerald-500" : "bg-amber-500",
                        )}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div
                      className={cx(
                        "text-xs font-semibold tabular-nums",
                        ok ? "text-emerald-700" : "text-amber-700",
                      )}
                    >
                      {pct}%
                    </div>
                  </div>
                );
              })}
            </div>
            {plan.grossPerContainerKg !== null && maxWeightKg ? (
              <p className="mt-2 text-zinc-600">
                {fillText(texts.weight, {
                  kg: num(plan.grossPerContainerKg, 0),
                  max: num(maxWeightKg, 0),
                })}
              </p>
            ) : null}
            {plan.problems.includes("under_min") ? (
              <p className="mt-2 text-amber-800">
                {fillText(texts.planMissing, {
                  cbm: num(plan.missingCbm, 2),
                  free: num(
                    capacityCbm * (plan.shares[plan.shares.length - 1] ?? 0),
                    2,
                  ),
                })}
              </p>
            ) : null}
            {plan.problems
              .filter((p) => p !== "under_min")
              .map((p) => (
                <p key={p} className="mt-1 text-red-700">
                  {fillText(texts[`problem_${p}`] ?? p, {
                    max: MAX_BOOKING_CONTAINERS,
                    kg: maxWeightKg ? num(maxWeightKg, 0) : "—",
                  })}
                </p>
              ))}
          </>
        )}
      </div>
      {canSplit ? (
        <div className="space-y-3 rounded-xl border border-zinc-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">{texts.splitTitle}</span>
            {plan.ok ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setWantSplit(!splitting);
                  setManual(null);
                }}
                data-freight-split-toggle=""
              >
                {splitting ? texts.splitClose : texts.splitOpen}
              </Button>
            ) : null}
          </div>
          {splitting && manualSplit && manual ? (
            <input
              type="hidden"
              name="splitManual"
              value={JSON.stringify(manual)}
            />
          ) : null}
          {splitting ? (
            <FreightSplitPanel
              sizes={sizes}
              onSizes={(next) => {
                setTypedSizes(next);
                setManual(null);
              }}
              onMove={(units, from, to, cartons) =>
                split &&
                setManual(
                  moveCartons(manualOf(split), units, from, to, cartons),
                )
              }
              onReset={manualSplit ? () => setManual(null) : null}
              usd={seeValue ? usd : null}
              possible={possible}
              result={split}
              codeOf={(id) => {
                const row = rows.find((r) => r.orderId === id);
                return row?.orderCode ?? String(row?.orderNumber ?? "");
              }}
              maxWeightKg={maxWeightKg}
              texts={texts}
              num={num}
            />
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-zinc-700">
            {texts.agent}
          </span>
          <Select search name="logisticsId" defaultValue={defaultAgentId ?? ""}>
            <option value="">{texts.agentChoose}</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-zinc-700">
            {texts.notes}
          </span>
          <Textarea name="notes" rows={2} maxLength={2000} />
        </label>
      </div>
      <div>
        <Button
          type="submit"
          disabled={splitting ? !splitReady : !plan.ok}
          data-freight-save=""
        >
          {splitting && sizes.length > 1
            ? fillText(texts.splitSave, { n: sizes.length })
            : texts.save}
        </Button>
      </div>
    </form>
  );
}
