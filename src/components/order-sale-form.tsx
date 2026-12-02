"use client";

import { useRef, useState } from "react";
import { recordOrderSaleAction } from "@/app/app/actions/order-sale";
import { CURRENCIES } from "@/lib/currencies";
import { formatAmount } from "@/lib/workflow/money";
import { MoneyInput } from "./money-input";
import { SubmitButton } from "./submit-button";
import { Select, cx } from "./ui";
import { useVisibleRows } from "./visible-rows";

/** Um produto do pedido no card "Venda ao cliente". */
export interface OrderSaleLine {
  itemId: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
}

/** Textos do card (no idioma de quem vê). */
export interface OrderSaleLabels {
  colProduct: string;
  colQty: string;
  colUnit: string;
  colSubtotal: string;
  currency: string;
  total: string;
  /** "Soma parcial: {sum} · faltam preços em {n} de {total} produtos…" */
  partial: string;
  /** "Total gravado antes, sem preço por produto: {total}…" */
  legacy: string;
  empty: string;
  save: string;
  saving: string;
  /** "Preço de venda de {name}" (rótulo do campo, para leitores de tela). */
  priceOf: string;
  /** Nome de cada moeda (BRL → "Real (BRL)"…). */
  currencyNames: Record<string, string>;
  /** "Mais {n} produtos: role a lista." (lista com rolagem). */
  more?: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);

/**
 * Venda ao cliente por pedido e por produto (dono, 14/11/2026;
 * docs/ORDER_SALE.md): preço por produto, subtotal e o total do pedido (a
 * soma), recalculados enquanto se digita. Quem não grava vê a mesma tabela
 * só para leitura. O servidor confere a permissão e refaz a conta.
 */
export function OrderSaleForm({
  orderId,
  lines,
  currency,
  recordedTotal,
  editable,
  locale,
  labels,
  visibleRows,
}: {
  orderId: string;
  lines: OrderSaleLine[];
  currency: string;
  recordedTotal: number | null;
  editable: boolean;
  locale: string;
  labels: OrderSaleLabels;
  /**
   * Lateral do pedido (dono, 28/11/2026): no máximo tantos produtos à vista,
   * os outros pela rolagem; o total fica sempre fora dela.
   */
  visibleRows?: number;
}) {
  const [code, setCode] = useState(currency);
  const listRef = useRef<HTMLDivElement>(null);
  const scroll = useVisibleRows(listRef, lines.length, visibleRows);
  const limited = scroll.limited;
  const [raw, setRaw] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      lines.map((l) => [
        l.itemId,
        l.unitPrice === null ? "" : String(l.unitPrice),
      ]),
    ),
  );
  const unitOf = (itemId: string) => {
    const value = raw[itemId];
    if (value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const subtotals = lines.map((l) => {
    const unit = unitOf(l.itemId);
    return unit === null ? null : round2(unit * l.quantity);
  });
  const priced = subtotals.filter((s) => s !== null).length;
  const sum = round2(subtotals.reduce<number>((a, s) => a + (s ?? 0), 0));
  const complete = lines.length > 0 && priced === lines.length;
  const money = (v: number) => formatAmount(v, code, locale);
  const state = complete
    ? "complete"
    : priced > 0
      ? "partial"
      : recordedTotal !== null
        ? "legacy"
        : "empty";

  // Quadro largo: uma linha por produto em quatro colunas. Estreito (celular
  // ou a lateral direita do pedido, dono, 27/11/2026): o produto em cima,
  // quantidade e subtotal lado a lado e o preço na largura toda (nada fica
  // escondido numa rolagem de lado). Pela largura do quadro (@container),
  // não da tela.
  const columns =
    "grid grid-cols-2 gap-x-3 gap-y-1.5 @2xl:grid-cols-[minmax(0,1fr)_7.5rem_11rem_8.5rem] @2xl:items-center";
  const table = (
    <div className="@container text-sm" role="table">
      <div
        className={cx(
          columns,
          "hidden border-b border-zinc-200 pb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 @2xl:grid",
        )}
        role="row"
      >
        <span role="columnheader">{labels.colProduct}</span>
        <span role="columnheader" className="text-right">
          {labels.colQty}
        </span>
        <span role="columnheader" className="text-right">
          {labels.colUnit}
        </span>
        <span role="columnheader" className="text-right">
          {labels.colSubtotal}
        </span>
      </div>
      <div
        ref={listRef}
        className={cx("divide-y divide-zinc-100", scroll.className)}
        style={scroll.style}
        data-order-sale-scroll={limited ? visibleRows : undefined}
      >
        {lines.map((l, i) => {
          const unit = unitOf(l.itemId);
          const subtotal = subtotals[i];
          return (
            <div
              key={l.itemId}
              className={cx(columns, "py-2.5")}
              role="row"
              data-order-sale-line={l.itemId}
            >
              <span
                role="cell"
                className="col-span-2 min-w-0 break-words font-medium text-zinc-900 @2xl:col-span-1"
              >
                {l.name}
              </span>
              <span
                role="cell"
                className="whitespace-nowrap tabular-nums text-zinc-700 @2xl:text-right"
              >
                <span className="mr-1 text-xs text-zinc-500 @2xl:hidden">
                  {labels.colQty}:
                </span>
                {l.quantity.toLocaleString(locale)} {l.unit}
              </span>
              <span
                role="cell"
                className="col-span-2 row-start-3 tabular-nums @2xl:col-span-1 @2xl:row-start-auto @2xl:text-right"
              >
                {editable ? (
                  <>
                    <label
                      htmlFor={`sale-price-${l.itemId}`}
                      className="mb-0.5 block text-xs text-zinc-500 @2xl:sr-only"
                    >
                      {fill(labels.priceOf, { name: l.name })}
                    </label>
                    <MoneyInput
                      id={`sale-price-${l.itemId}`}
                      name={`price.${l.itemId}`}
                      watchField="currency"
                      defaultAmount={l.unitPrice}
                      locale={locale}
                      className="w-full @2xl:w-40"
                      onValueChange={(v) =>
                        setRaw((prev) => ({ ...prev, [l.itemId]: v }))
                      }
                    />
                  </>
                ) : (
                  <>
                    <span className="mr-1 text-xs text-zinc-500 @2xl:hidden">
                      {labels.colUnit}:
                    </span>
                    {unit !== null ? money(unit) : "—"}
                  </>
                )}
              </span>
              <span
                role="cell"
                className="whitespace-nowrap text-right tabular-nums text-zinc-900"
                data-order-sale-subtotal
              >
                <span className="mr-1 text-xs text-zinc-500 @2xl:hidden">
                  {labels.colSubtotal}:
                </span>
                {subtotal !== null ? money(subtotal) : "—"}
              </span>
            </div>
          );
        })}
      </div>
      {limited && labels.more ? (
        <p
          className="mt-1.5 text-[11px] text-zinc-500"
          data-order-sale-more={lines.length - visibleRows!}
        >
          {fill(labels.more, { n: String(lines.length - visibleRows!) })}
        </p>
      ) : null}
    </div>
  );

  const summary = (
    <div
      className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-zinc-200 pt-3"
      data-order-sale-state={state}
    >
      {state === "complete" ? (
        <p className="text-sm font-semibold text-zinc-900">
          {labels.total}:{" "}
          <span className="tabular-nums" data-order-sale-total>
            {money(sum)}
          </span>
        </p>
      ) : state === "partial" ? (
        <p className="text-sm text-amber-800" data-order-sale-partial>
          {fill(labels.partial, {
            sum: money(sum),
            n: String(lines.length - priced),
            total: String(lines.length),
          })}
        </p>
      ) : state === "legacy" ? (
        <p className="text-sm text-zinc-700" data-order-sale-legacy>
          {fill(labels.legacy, { total: money(recordedTotal!) })}
        </p>
      ) : (
        <p className="text-sm text-zinc-500">{labels.empty}</p>
      )}
    </div>
  );

  if (!editable)
    return (
      <div data-order-sale-form="read">
        {table}
        {summary}
      </div>
    );

  return (
    <form action={recordOrderSaleAction} data-order-sale-form="edit">
      <input type="hidden" name="orderId" value={orderId} />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-xs font-medium text-zinc-600">
            {labels.currency}
          </span>
          <Select
            name="currency"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            dense
            data-order-sale-currency
          >
            {!(CURRENCIES as readonly string[]).includes(code) ? (
              <option value={code}>{code}</option>
            ) : null}
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {labels.currencyNames[c] ?? c}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {table}
      <div className={cx("flex flex-wrap items-center justify-between gap-3")}>
        <div className="min-w-0 flex-1">{summary}</div>
        <SubmitButton pendingText={labels.saving} data-order-sale-save>
          {labels.save}
        </SubmitButton>
      </div>
    </form>
  );
}
