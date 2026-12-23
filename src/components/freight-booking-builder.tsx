"use client";

import { useMemo, useState } from "react";
import { saveFreightBookingAction } from "@/app/app/actions/freight-booking";
import { Button, cx, Select, Table, Td, Textarea, Th } from "@/components/ui";
import {
  bookingPlan,
  MAX_BOOKING_CONTAINERS,
  type BookingCandidate,
} from "@/lib/freight-booking";
import { roundShare } from "@/lib/container-composition";
import { formatDate } from "@/lib/dates";

/*
 * Montagem da Solicitação de Booking de um grupo (dono, 21/12/2026;
 * docs/FREIGHT_BOOKING.md): os pedidos da fila com a caixa de marcar e, ao
 * marcar, os containers na hora (a mesma conta do servidor, `bookingPlan`):
 * quantos, a ocupação de cada um e o que falta. "Gravar o rascunho" só sai
 * com o plano válido (1 a 5 containers, todos com 98% ou mais).
 */

export interface BuilderRow extends BookingCandidate {
  cbm: number;
  cartons: number;
  complete: boolean;
  etd: string;
  /** Prazo de entrega. */
  dueAt: string;
  sampleOrder: boolean;
}

export interface BuilderTexts {
  [key: string]: string;
}

const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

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
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const plan = useMemo(
    () =>
      bookingPlan(
        rows.filter((r) => picked.has(r.orderId)),
        capacityCbm,
        maxWeightKg,
      ),
    [rows, picked, capacityCbm, maxWeightKg],
  );
  const num = (n: number, digits = 2) =>
    n.toLocaleString(intl, { maximumFractionDigits: digits });
  const date = (iso: string | null) => formatDate(iso, intl);
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
            onClick={() => setPicked(new Set(suggestion))}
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
              {fill(plan.ok ? texts.planOk : texts.planContainers, {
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
                {fill(texts.weight, {
                  kg: num(plan.grossPerContainerKg, 0),
                  max: num(maxWeightKg, 0),
                })}
              </p>
            ) : null}
            {plan.problems.includes("under_min") ? (
              <p className="mt-2 text-amber-800">
                {fill(texts.planMissing, {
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
                  {fill(texts[`problem_${p}`] ?? p, {
                    max: MAX_BOOKING_CONTAINERS,
                    kg: maxWeightKg ? num(maxWeightKg, 0) : "—",
                  })}
                </p>
              ))}
          </>
        )}
      </div>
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
        <Button type="submit" disabled={!plan.ok} data-freight-save="">
          {texts.save}
        </Button>
      </div>
    </form>
  );
}
