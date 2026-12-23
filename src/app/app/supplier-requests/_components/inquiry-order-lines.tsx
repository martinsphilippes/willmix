"use client";

import Link from "next/link";
import { useState } from "react";
import { Input, Table, Td, Th, cx, linkClass } from "@/components/ui";
import { CompositionSourceProvider } from "@/components/composition-source";
import { alignRoundsByDate } from "@/lib/consulta-rounds";
import {
  ContainerComposition,
  ContainerOccupancyGate,
  type ContainerCompositionLabels,
  type OccupancyGateLabels,
} from "@/components/container-composition";
import type { RowLoad } from "@/components/request-customer-context";

/*
 * Itens do pedido da consulta (docs/INQUIRY_ORDER.md): a tabela da
 * conferência, com a quantidade de cada item (ou de cada entrega da
 * programação) para o último ajuste. Caixas, cubagem e valor acompanham o
 * que é digitado; o servidor confere tudo de novo ao criar o pedido.
 */

export interface InquiryOrderLine {
  id: string;
  label: string;
  name: string;
  productHref: string | null;
  /** SKU e CODPROD do produto cadastrado. */
  sku: string | null;
  code: string | null;
  photoId: string | null;
  variant: string | null;
  price: number | null;
  currency: string | null;
  moq: number | null;
  leadTimeDays: number | null;
  incoterm: string | null;
  masterQty: number | null;
  cbmPerCarton: number | null;
  quantity: number;
  /** Entregas da programação (nulo: entrega única). */
  rounds: Array<{
    index: number;
    /** Data para mostrar (já formatada). */
    date: string;
    /** A data da entrega (AAAA-MM-DD), para a Composição somar e mostrar. */
    expectedAt: string;
    quantity: number;
  }> | null;
  /** Com variações de cor, a divisão por entrega não muda aqui. */
  roundsLocked: boolean;
  scheduleKey: string;
  checked: boolean;
}

export interface InquiryOrderLabels {
  include: string;
  number: string;
  product: string;
  price: string;
  moq: string;
  leadTime: string;
  incoterm: string;
  perCarton: string;
  quantity: string;
  cartons: string;
  cbm: string;
  total: string;
  totals: string;
  picked: string;
  delivery: string;
  roundsLocked: string;
  belowMoq: string;
  mixedSchedule: string;
  tooMany: string;
}

const digits = (raw: string) => Number(raw.replace(/\D/g, "")) || 0;

export function InquiryOrderLines({
  lines,
  labels,
  intl,
  showPrice,
  max,
  initialTyped = {},
  occupancy,
}: {
  /**
   * Composição de containers dos itens marcados e a trava do "Criar pedido"
   * (dono, 07/12/2026): cada container com pelo menos 98%.
   */
  occupancy?: {
    formId: string;
    container: { code: string; capacityCbm: number } | null;
    composition: ContainerCompositionLabels;
    gate: OccupancyGateLabels;
    /** Reposição: o container incompleto passa, confirmado. */
    confirmShort?: { text: string; send: string } | null;
  };
  /** O que o rascunho guardou (pelo nome do campo). */
  initialTyped?: Record<string, string>;
  lines: InquiryOrderLine[];
  labels: InquiryOrderLabels;
  intl: string;
  showPrice: boolean;
  max: number;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(lines.map((l) => [l.id, l.checked])),
  );
  const [typed, setTyped] = useState<Record<string, string>>(initialTyped);
  const num = (n: number | null, max = 4) =>
    n === null ? "—" : n.toLocaleString(intl, { maximumFractionDigits: max });
  const value = (key: string, fallback: number) =>
    key in typed ? typed[key] : String(fallback);
  /** Peças de cada entrega (ou a única) do item, com o que foi digitado. */
  const quantities = (l: InquiryOrderLine) =>
    l.rounds
      ? l.rounds.map((r) =>
          l.roundsLocked
            ? r.quantity
            : digits(value(`round_${l.id}_${r.index}`, r.quantity)),
        )
      : [digits(value(`qty_${l.id}`, l.quantity))];
  const load = (l: InquiryOrderLine) => {
    const parts = quantities(l);
    const pieces = parts.reduce((s, q) => s + q, 0);
    // Cada entrega fecha as suas caixas inteiras.
    const cartons =
      l.masterQty && l.masterQty > 0
        ? parts.reduce((s, q) => s + Math.ceil(q / l.masterQty! - 1e-9), 0)
        : null;
    return {
      pieces,
      cartons,
      cbm: cartons !== null && l.cbmPerCarton ? cartons * l.cbmPerCarton : null,
      total: l.price !== null ? l.price * pieces : null,
    };
  };
  const picked = lines.filter((l) => checked[l.id]);
  const sum = (pick: (x: ReturnType<typeof load>) => number | null) =>
    picked.some((l) => pick(load(l)) === null)
      ? null
      : picked.reduce((s, l) => s + (pick(load(l)) ?? 0), 0);
  // A carga dos marcados para a Composição de containers: as entregas somam
  // pela data, como na Seleção e na Consulta (dono, 10/12/2026); a única, na
  // primeira.
  const container = occupancy?.container ?? null;
  const aligned = alignRoundsByDate(
    picked.map((l) => ({
      pieces: quantities(l),
      dates: l.rounds?.map((r) => r.expectedAt) ?? [],
    })),
  );
  const loads: RowLoad[] = picked.map((l, i) => ({
    key: l.id,
    name: `${l.label} · ${l.name}`,
    masterCartonQty: l.masterQty,
    cbmPerCarton: l.cbmPerCarton,
    pieces: aligned.pieces[i],
    containerCode: container?.code ?? null,
    capacityCbm: container?.capacityCbm ?? null,
  }));
  const source = { loads, dates: aligned.dates };
  const mixed = new Set(picked.map((l) => l.scheduleKey)).size > 1;
  const currencies = [...new Set(picked.map((l) => l.currency ?? ""))];
  const warnings = [
    mixed ? labels.mixedSchedule : null,
    picked.length > max ? labels.tooMany : null,
  ].filter((w): w is string => !!w);
  return (
    <div className="space-y-2" data-inquiry-order-lines>
      {lines.map((l) => (
        <input key={l.id} type="hidden" name="lineIds" value={l.id} />
      ))}
      {warnings.map((w) => (
        <p
          key={w}
          role="alert"
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200"
          data-inquiry-order-warning
        >
          {w}
        </p>
      ))}
      <Table tools={false}>
        <thead>
          <tr>
            <Th>{labels.include}</Th>
            <Th>{labels.number}</Th>
            <Th>{labels.product}</Th>
            <Th>{labels.incoterm}</Th>
            {showPrice ? <Th>{labels.price}</Th> : null}
            <Th>{labels.moq}</Th>
            <Th>{labels.leadTime}</Th>
            <Th>{labels.perCarton}</Th>
            <Th>{labels.quantity}</Th>
            <Th>{labels.cartons}</Th>
            <Th>{labels.cbm}</Th>
            {showPrice ? <Th>{labels.total}</Th> : null}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const on = !!checked[l.id];
            const x = load(l);
            const below = on && l.moq !== null && x.pieces < l.moq;
            return (
              <tr
                key={l.id}
                className={cx(!on && "opacity-60")}
                data-inquiry-order-line={l.id}
              >
                <Td>
                  <input
                    type="checkbox"
                    name="requestIds"
                    value={l.id}
                    checked={on}
                    onChange={(e) =>
                      setChecked((c) => ({ ...c, [l.id]: e.target.checked }))
                    }
                    aria-label={`${labels.include}: ${l.name}`}
                  />
                </Td>
                <Td className="whitespace-nowrap tabular-nums font-medium">
                  {l.label}
                </Td>
                <Td>
                  <span className="flex min-w-56 items-center gap-2">
                    {l.photoId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/files/${l.photoId}?thumb=1`}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-md object-cover ring-1 ring-zinc-200"
                      />
                    ) : null}
                    <span className="block max-w-72 whitespace-normal">
                      {l.productHref ? (
                        <Link href={l.productHref} className={linkClass}>
                          {l.name}
                        </Link>
                      ) : (
                        l.name
                      )}
                      <span className="block text-xs text-zinc-500">
                        {[l.sku, l.code ? `CODPROD ${l.code}` : null, l.variant]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </span>
                </Td>
                <Td className="whitespace-nowrap">{l.incoterm ?? "—"}</Td>
                {showPrice ? (
                  <Td className="whitespace-nowrap tabular-nums">
                    {l.currency ?? ""} {num(l.price)}
                  </Td>
                ) : null}
                <Td className="whitespace-nowrap tabular-nums">
                  {num(l.moq, 0)}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {num(l.leadTimeDays, 0)}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {num(l.masterQty, 0)}
                </Td>
                <Td>
                  {l.rounds ? (
                    <span className="block space-y-1">
                      <input
                        type="hidden"
                        name={`rounds_${l.id}`}
                        value={l.roundsLocked ? 0 : l.rounds.length}
                      />
                      {l.rounds.map((r) => (
                        <span
                          key={r.index}
                          className="flex items-center gap-2 whitespace-nowrap text-xs text-zinc-600"
                        >
                          <span className="w-28">
                            {labels.delivery.replace("{n}", String(r.index))} ·{" "}
                            {r.date}
                          </span>
                          {l.roundsLocked ? (
                            <strong className="tabular-nums text-zinc-900">
                              {num(r.quantity, 0)}
                            </strong>
                          ) : (
                            <Input
                              name={`round_${l.id}_${r.index}`}
                              inputMode="numeric"
                              value={value(
                                `round_${l.id}_${r.index}`,
                                r.quantity,
                              )}
                              onChange={(e) =>
                                setTyped((v) => ({
                                  ...v,
                                  [`round_${l.id}_${r.index}`]: e.target.value,
                                }))
                              }
                              className="w-24"
                              aria-label={`${labels.quantity}: ${l.name}, ${labels.delivery.replace("{n}", String(r.index))}`}
                              data-inquiry-order-round={`${l.id}:${r.index}`}
                            />
                          )}
                        </span>
                      ))}
                      <strong className="block text-sm tabular-nums">
                        {num(x.pieces, 0)}
                      </strong>
                      {l.roundsLocked ? (
                        <span className="block max-w-56 whitespace-normal text-xs text-zinc-500">
                          {labels.roundsLocked}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <Input
                      name={`qty_${l.id}`}
                      inputMode="numeric"
                      value={value(`qty_${l.id}`, l.quantity)}
                      onChange={(e) =>
                        setTyped((v) => ({
                          ...v,
                          [`qty_${l.id}`]: e.target.value,
                        }))
                      }
                      className="w-28"
                      aria-label={`${labels.quantity}: ${l.name}`}
                      data-inquiry-order-qty={l.id}
                    />
                  )}
                  {below ? (
                    <span
                      className="mt-1 block max-w-56 whitespace-normal text-xs text-amber-700"
                      data-inquiry-order-below-moq={l.id}
                    >
                      {labels.belowMoq}
                    </span>
                  ) : null}
                </Td>
                <Td
                  className="whitespace-nowrap tabular-nums"
                  data-inquiry-order-cartons={l.id}
                >
                  {num(x.cartons, 0)}
                </Td>
                <Td
                  className="whitespace-nowrap tabular-nums"
                  data-inquiry-order-cbm={l.id}
                >
                  {num(x.cbm)}
                </Td>
                {showPrice ? (
                  <Td
                    className="whitespace-nowrap tabular-nums"
                    data-inquiry-order-line-total={l.id}
                  >
                    {x.total === null ? "" : l.currency} {num(x.total, 2)}
                  </Td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold" data-inquiry-order-totals>
            <Td colSpan={showPrice ? 8 : 7}>
              {labels.totals} ·{" "}
              {labels.picked.replace("{n}", String(picked.length))}
            </Td>
            <Td className="whitespace-nowrap tabular-nums">
              {num(
                sum((x) => x.pieces),
                0,
              )}
            </Td>
            <Td className="whitespace-nowrap tabular-nums">
              {num(
                sum((x) => x.cartons),
                0,
              )}
            </Td>
            <Td className="whitespace-nowrap tabular-nums">
              {num(sum((x) => x.cbm))}
            </Td>
            {showPrice ? (
              <Td
                className="whitespace-nowrap tabular-nums"
                data-inquiry-order-total
              >
                {currencies.length === 1
                  ? `${currencies[0]} ${num(
                      sum((x) => x.total),
                      2,
                    )}`
                  : "—"}
              </Td>
            ) : null}
          </tr>
        </tfoot>
      </Table>
      {occupancy ? (
        <CompositionSourceProvider value={source}>
          <div data-inquiry-order-composition>
            <ContainerComposition labels={occupancy.composition} />
          </div>
          <ContainerOccupancyGate
            formId={occupancy.formId}
            labels={occupancy.gate}
            confirmShort={occupancy.confirmShort}
          />
        </CompositionSourceProvider>
      ) : null}
    </div>
  );
}
