"use client";

import { useMemo, useState, type ReactNode } from "react";
import { cartonsForShare } from "@/lib/consulta-rounds";
import { CompositionSourceProvider } from "@/components/composition-source";
import {
  ContainerComposition,
  type ContainerCompositionLabels,
} from "@/components/container-composition";
import type { RowLoad } from "@/components/request-customer-context";
import { SubmitButton } from "@/components/submit-button";
import { cx } from "@/components/ui";
import { editConsultaQuantitiesAction } from "@/app/app/actions/supplier-requests";
import { CellText } from "@/components/cell-text";
import { formatDate } from "@/lib/dates";

/*
 * Containers e programações da Consulta (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Variação, cancelados e containers na
 * Consulta"): o modal aberto pelo botão da Consulta mostra o preenchimento
 * de cada container em cada programação com os produtos vivos da consulta
 * (a mesma Composição de containers do pedido da consulta) e, para a
 * Wellmix que decide a cotação, a quantidade de cada produto em cada
 * programação, em caixas master (em peças quando o item não tem a caixa).
 * A Composição acompanha o que é digitado; "Gravar" muda só os itens
 * mexidos, e cada um volta para o fornecedor responder.
 */

export interface ConsultaContainerRow {
  id: string;
  label: string;
  name: string;
  variant: string | null;
  photoId: string | null;
  /** Unidades (peças ou embalagens) por caixa master. */
  masterQty: number | null;
  cbmPerCarton: number | null;
  /**
   * Quantidade em cada programação da consulta (alinhadas pela data; a
   * entrega única na primeira); 0 onde o item não tem entrega.
   */
  rounds: number[];
  /** O item tem entrega nesta programação. */
  present: boolean[];
  /** Não muda aqui (cores por programação, pedido, sem permissão). */
  locked: boolean;
}

export interface ConsultaContainersLabels {
  product: string;
  roundN: string;
  single: string;
  cartons: string;
  pieces: string;
  total: string;
  cbm: string;
  containers: string;
  locked: string;
  hint: string;
  hintEdit: string;
  save: string;
  saving: string;
  unchanged: string;
  /** "% do container" (o ajuste fino linha a linha). */
  share: string;
  /** "{product}: % do container em cada programação" (leitor de tela). */
  shareOf: string;
  /** "varia" (o % não é o mesmo em todas as programações). */
  varies: string;
  intl: string;
}

const digits = (raw: string) => Number(raw.replace(/\D/g, "")) || 0;

export function ConsultaContainers({
  anchorId,
  rows,
  dates,
  container,
  canEdit,
  labels,
  composition,
  tools,
}: {
  /**
   * Os auxiliares acima da tabela (data da 1ª programação e intervalo de
   * todos os itens), com formulários próprios: ficam fora deste.
   */
  tools?: ReactNode;
  anchorId: string;
  rows: ConsultaContainerRow[];
  /** Data de cada programação da consulta (vazia na entrega única). */
  dates: string[];
  container: { code: string; capacityCbm: number } | null;
  canEdit: boolean;
  labels: ConsultaContainersLabels;
  composition: ContainerCompositionLabels;
}) {
  // Quantidades na unidade do item, por linha e programação.
  const [qty, setQty] = useState<Record<string, number[]>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, r.rounds])),
  );
  const rounds = Math.max(1, dates.length, ...rows.map((r) => r.rounds.length));
  const dateOf = (i: number) => dates[i] || null;
  const num = (n: number | null, max = 0) =>
    n === null
      ? "—"
      : n.toLocaleString(labels.intl, { maximumFractionDigits: max });
  const fmtDate = (iso: string) => formatDate(iso, labels.intl);
  const cartonsOf = (r: ConsultaContainerRow, q: number) =>
    r.masterQty && r.masterQty > 0 ? Math.ceil(q / r.masterQty - 1e-9) : null;
  const loads: RowLoad[] = useMemo(
    () =>
      rows.map((r) => ({
        key: r.id,
        name: [r.label, r.name, r.variant].filter(Boolean).join(" · "),
        masterCartonQty: r.masterQty,
        cbmPerCarton: r.cbmPerCarton,
        pieces: qty[r.id] ?? r.rounds,
        containerCode: container?.code ?? null,
        capacityCbm: container?.capacityCbm ?? null,
      })),
    [rows, qty, container],
  );
  const changed = rows.filter(
    (r) => !r.locked && (qty[r.id] ?? []).join(",") !== r.rounds.join(","),
  );
  const cbmOfRound = (i: number) =>
    rows.reduce((sum, r) => {
      const c = cartonsOf(r, qty[r.id]?.[i] ?? 0);
      return sum + (c !== null && r.cbmPerCarton ? c * r.cbmPerCarton : 0);
    }, 0);
  // O percentual digitado vale enquanto o campo está em uso (a conta em
  // caixas inteiras arredonda; o campo não pula enquanto se digita).
  const [shareEdit, setShareEdit] = useState<Record<string, string>>({});
  const shareOf = (r: ConsultaContainerRow, q: number) => {
    const c = cartonsOf(r, q);
    return container && c !== null && r.cbmPerCarton
      ? ((c * r.cbmPerCarton) / container.capacityCbm) * 100
      : null;
  };
  // Ajuste fino por produto (dono, 10/12/2026): um % por linha, que vale
  // igual para todas as programações em que o produto tem entrega.
  const setShare = (r: ConsultaContainerRow, raw: string) => {
    setShareEdit((prev) => ({ ...prev, [r.id]: raw }));
    if (!container || !r.masterQty) return;
    const percent = Number(raw.replace(",", ".").replace(/[^\d.]/g, ""));
    const cartons = cartonsForShare(
      percent,
      container.capacityCbm,
      r.cbmPerCarton,
    );
    if (cartons === null) return;
    const units = cartons * r.masterQty;
    setQty((prev) => ({
      ...prev,
      [r.id]: (prev[r.id] ?? r.rounds).map((q, i) =>
        r.present[i] ? units : q,
      ),
    }));
  };
  /** O % da linha: o mesmo em todas as entregas; nulo se varia ou sem CBM. */
  const rowShare = (r: ConsultaContainerRow, values: number[]) => {
    const shares = values
      .filter((_, i) => r.present[i])
      .map((q) => shareOf(r, q));
    if (!shares.length || shares.some((x) => x === null)) return null;
    const first = Math.round(shares[0]! * 10);
    return shares.every((x) => Math.round(x! * 10) === first) ? shares[0] : NaN;
  };
  const setCell = (r: ConsultaContainerRow, i: number, raw: string) => {
    const n = digits(raw);
    setUnits(r, i, r.masterQty && r.masterQty > 0 ? n * r.masterQty : n);
  };
  const setUnits = (r: ConsultaContainerRow, i: number, units: number) => {
    setQty((prev) => {
      const next = [...(prev[r.id] ?? r.rounds)];
      next[i] = units;
      return { ...prev, [r.id]: next };
    });
  };
  const th =
    "px-2 py-1.5 text-left text-xs font-semibold whitespace-nowrap text-zinc-600";
  const td = "border-t border-zinc-100 px-2 py-1.5 align-middle text-sm";
  return (
    <div className="space-y-4">
      {tools}
      <form
        action={editConsultaQuantitiesAction}
        className="space-y-4"
        data-consulta-containers
      >
        <input type="hidden" name="id" value={anchorId} />
        <input
          type="hidden"
          name="lines"
          value={JSON.stringify(
            changed.map((r) => ({
              id: r.id,
              rounds: (qty[r.id] ?? r.rounds).filter((_, i) => r.present[i]),
            })),
          )}
        />
        <p className="text-xs text-zinc-600">
          {canEdit ? labels.hintEdit : labels.hint}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse">
            <thead>
              <tr>
                <th className={th}>
                  <CellText max="">{labels.product}</CellText>
                </th>
                <th className={cx(th, "text-right")}>
                  <CellText max="">{labels.share}</CellText>
                </th>
                {Array.from({ length: rounds }, (_, i) => {
                  const d = dateOf(i);
                  return (
                    <th key={i} className={cx(th, "text-right")}>
                      {rounds === 1 && !d
                        ? labels.single
                        : labels.roundN.replace("{n}", String(i + 1))}
                      {d ? (
                        <span className="block font-normal text-zinc-500">
                          {fmtDate(d)}
                        </span>
                      ) : null}
                    </th>
                  );
                })}
                <th className={cx(th, "text-right")}>
                  <CellText max="">{labels.total}</CellText>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const values = qty[r.id] ?? r.rounds;
                const total = values.reduce((s, q) => s + q, 0);
                const boxes = r.masterQty && r.masterQty > 0;
                return (
                  <tr key={r.id} data-consulta-containers-row={r.id}>
                    <td className={td}>
                      <span className="flex items-center gap-2">
                        {r.photoId ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/files/${r.photoId}?thumb=1`}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded object-cover ring-1 ring-zinc-200"
                          />
                        ) : null}
                        <span className="block max-w-64 whitespace-normal">
                          <span className="text-xs text-zinc-500">
                            {r.label}{" "}
                          </span>
                          {r.name}
                          {r.variant ? (
                            <span className="block text-xs text-zinc-500">
                              {r.variant}
                            </span>
                          ) : null}
                          {r.locked && canEdit ? (
                            <span className="block text-xs text-amber-700">
                              {labels.locked}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </td>
                    {/* % do container da linha: digitado, vale igual para
                        todas as programações do produto (dono, 10/12/2026). */}
                    <td className={cx(td, "text-right whitespace-nowrap")}>
                      {(() => {
                        const share = rowShare(r, values);
                        if (share === null) return "—";
                        const shown = Number.isNaN(share) ? "" : num(share, 1);
                        return canEdit && !r.locked ? (
                          <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={shareEdit[r.id] ?? shown}
                              placeholder={labels.varies}
                              onChange={(e) => setShare(r, e.target.value)}
                              onBlur={() =>
                                setShareEdit((prev) => {
                                  const next = { ...prev };
                                  delete next[r.id];
                                  return next;
                                })
                              }
                              aria-label={labels.shareOf.replace(
                                "{product}",
                                r.label,
                              )}
                              className="w-16 rounded-md border border-zinc-300 px-1.5 py-1 text-right text-sm tabular-nums"
                              data-consulta-containers-share={r.id}
                            />
                            %
                          </span>
                        ) : (
                          <span className="text-sm tabular-nums">
                            {shown ? `${shown}%` : labels.varies}
                          </span>
                        );
                      })()}
                    </td>
                    {Array.from({ length: rounds }, (_, i) => {
                      if (!r.present[i])
                        return (
                          <td key={i} className={cx(td, "text-right")}>
                            <CellText>—</CellText>
                          </td>
                        );
                      const q = values[i] ?? 0;
                      const c = cartonsOf(r, q);
                      return (
                        <td key={i} className={cx(td, "text-right")}>
                          {canEdit && !r.locked ? (
                            <input
                              type="text"
                              inputMode="numeric"
                              value={String(boxes ? (c ?? 0) : q)}
                              onChange={(e) => setCell(r, i, e.target.value)}
                              aria-label={`${r.label} ${labels.roundN.replace("{n}", String(i + 1))}`}
                              className="w-20 rounded-md border border-zinc-300 px-2 py-1 text-right text-sm tabular-nums"
                              data-consulta-containers-cell={`${r.id}:${i}`}
                            />
                          ) : (
                            <span className="tabular-nums">
                              {num(boxes ? c : q)}
                            </span>
                          )}
                          <span className="block text-xs text-zinc-500 tabular-nums">
                            {boxes
                              ? `${num(q)} ${labels.pieces}`
                              : labels.pieces}
                          </span>
                          {(() => {
                            const share = shareOf(r, q);
                            return share === null ? null : (
                              <span
                                className="block text-xs text-zinc-500 tabular-nums"
                                title={labels.share}
                              >
                                {num(share, 1)}%
                              </span>
                            );
                          })()}
                        </td>
                      );
                    })}
                    <td className={cx(td, "text-right tabular-nums")}>
                      {num(total)}
                      <span className="block text-xs text-zinc-500">
                        {boxes
                          ? `${num(values.reduce((s, x) => s + (cartonsOf(r, x) ?? 0), 0))} ${labels.cartons}`
                          : null}
                      </span>
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-zinc-50 font-medium">
                <td className={td}>
                  <CellText>{labels.cbm}</CellText>
                </td>
                <td className={td} />
                {Array.from({ length: rounds }, (_, i) => {
                  const cbm = cbmOfRound(i);
                  return (
                    <td
                      key={i}
                      className={cx(td, "text-right tabular-nums")}
                      data-consulta-containers-cbm={i}
                    >
                      {num(cbm, 2)}
                      {container ? (
                        <span className="block text-xs font-normal text-zinc-500">
                          {labels.containers
                            .replace("{n}", num(cbm / container.capacityCbm, 2))
                            .replace("{code}", container.code)}
                        </span>
                      ) : null}
                    </td>
                  );
                })}
                <td className={td} />
              </tr>
            </tbody>
          </table>
        </div>
        <CompositionSourceProvider value={{ loads, dates }}>
          <ContainerComposition labels={composition} />
        </CompositionSourceProvider>
        {canEdit ? (
          <div className="flex items-center justify-end gap-3">
            {!changed.length ? (
              <span className="text-xs text-zinc-500">{labels.unchanged}</span>
            ) : null}
            <SubmitButton
              pendingText={labels.saving}
              disabled={!changed.length}
              data-consulta-containers-save
            >
              {labels.save}
            </SubmitButton>
          </div>
        ) : null}
      </form>
    </div>
  );
}
