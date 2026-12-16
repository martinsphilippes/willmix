"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CompositionSourceProvider } from "./composition-source";
import {
  ContainerComposition,
  type ContainerCompositionLabels,
} from "./container-composition";
import type { RowLoad } from "./request-customer-context";
import { alignRoundsByDate } from "@/lib/consulta-rounds";
import type { SelectionLoad } from "./selection-quantity";
import { cx, linkClass } from "./ui";
import { CellText } from "@/components/cell-text";

/*
 * Consulta conjunta na Seleção de itens (dono, 07/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Consulta conjunta por Supplier e família"): a
 * consulta (que depois vira o pedido) é do Supplier e da família do book.
 * Escolhido um item, os produtos já na consulta aberta do Supplier e da
 * família dele aparecem numa tabela abaixo, e a Composição de containers
 * soma o item em escolha (a Programação de compra) com eles.
 */

export interface JointConsultaRowView {
  id: string;
  /** O item do book desta linha. */
  itemId: string;
  number: number;
  status: string;
  /** O texto da situação, no idioma da tela. */
  statusText: string;
  name: string;
  photoId: string | null;
  variant: string | null;
  quantity: number;
  pieces: number[];
  /** Data de cada programação (vazia na entrega única). */
  dates: string[];
  masterCartonQty: number | null;
  cbmPerCarton: number | null;
}

export interface JointConsultaView {
  id: string;
  number: number;
  rows: JointConsultaRowView[];
}

export interface JointConsultaLabels {
  /** "Consulta conjunta nº {n}" */
  title: string;
  /** Explicação: Supplier e família; o item entra nesta consulta. */
  hint: string;
  /** Sem consulta aberta: o item abre uma nova. */
  none: string;
  open: string;
  product: string;
  situation: string;
  pieces: string;
  cartons: string;
  cbm: string;
  intl: string;
}

/** O item marcado em "Escolher" no formulário da Seleção. */
function useChosenItem(formId: string) {
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    const read = () =>
      setChosen(
        document.querySelector<HTMLInputElement>(
          `#${CSS.escape(formId)} input[name="chosen"]:checked`,
        )?.value ?? null,
      );
    read();
    const onChange = (event: Event) => {
      const input = event.target as HTMLInputElement | null;
      if (input?.name === "chosen" && input.form?.id === formId) read();
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, [formId]);
  return chosen;
}

const cartonsOf = (row: Pick<RowLoad, "masterCartonQty" | "pieces">) =>
  row.masterCartonQty && row.masterCartonQty > 0
    ? row.pieces.reduce(
        (sum, q) => sum + Math.ceil(q / row.masterCartonQty! - 1e-9),
        0,
      )
    : null;

/**
 * Fonte da Composição da Seleção: o item em escolha (o que a Programação de
 * compra manda) na frente e os produtos da consulta conjunta dele atrás, no
 * container do item em escolha. Envolve o formulário inteiro.
 */
export function SelectionJointProvider({
  formId,
  names,
  consultas,
  children,
}: {
  formId: string;
  /** Nome de cada item escolhível (pelo id). */
  names: Record<string, string>;
  consultas: Record<string, JointConsultaView>;
  children: ReactNode;
}) {
  const chosenId = useChosenItem(formId);
  const [load, setLoad] = useState<SelectionLoad | null>(null);
  const value = useMemo(() => {
    // O item já na consulta (a escolha revista) é o que está em escolha: a
    // linha dele na consulta não entra de novo (dono, 10/12/2026: a
    // Composição da Seleção tem de bater com a da Consulta).
    const joint = chosenId
      ? (consultas[chosenId]?.rows ?? []).filter((r) => !(r.itemId in names))
      : [];
    const own = load && chosenId ? [load] : [];
    // As programações pela data, como no modal da Consulta.
    const aligned = alignRoundsByDate([
      ...own.map((l) => ({ pieces: l.pieces, dates: l.dates ?? [] })),
      ...joint.map((r) => ({ pieces: r.pieces, dates: r.dates })),
    ]);
    const containerCode = load?.containerCode ?? null;
    const capacityCbm = load?.capacityCbm ?? null;
    return {
      loads: [
        ...own.map((l, i): RowLoad => ({
          key: "chosen",
          name: names[chosenId!] ?? "",
          masterCartonQty: l.masterCartonQty,
          cbmPerCarton: l.cbmPerCarton,
          pieces: aligned.pieces[i],
          containerCode: l.containerCode,
          capacityCbm: l.capacityCbm,
        })),
        ...joint.map((r, i): RowLoad => ({
          key: r.id,
          name: r.name,
          masterCartonQty: r.masterCartonQty,
          cbmPerCarton: r.cbmPerCarton,
          pieces: aligned.pieces[own.length + i],
          containerCode,
          capacityCbm,
        })),
      ],
      dates: aligned.dates,
      setLoad,
    };
  }, [chosenId, consultas, load, names]);
  return (
    <CompositionSourceProvider value={value}>
      {children}
    </CompositionSourceProvider>
  );
}

/** A tabela da consulta conjunta do item em escolha e a Composição. */
export function JointConsultaPanel({
  formId,
  consultas,
  labels,
  composition,
}: {
  formId: string;
  consultas: Record<string, JointConsultaView>;
  labels: JointConsultaLabels;
  composition: ContainerCompositionLabels;
}) {
  const chosenId = useChosenItem(formId);
  if (!chosenId) return null;
  const consulta = consultas[chosenId] ?? null;
  const num = (n: number | null, digits = 0) =>
    n === null
      ? "—"
      : n.toLocaleString(labels.intl, { maximumFractionDigits: digits });
  const th =
    "px-2.5 py-2 text-left text-xs font-semibold text-zinc-600 whitespace-nowrap";
  const td = "border-t border-zinc-100 px-2.5 py-2 align-middle text-sm";
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]"
      data-joint-consulta={consulta ? consulta.number : "none"}
    >
      <section className="min-w-0 rounded-xl border border-zinc-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-zinc-900">
          {consulta
            ? labels.title.replace("{n}", String(consulta.number))
            : labels.none}
        </h3>
        <p className="mt-1 text-xs text-zinc-500">{labels.hint}</p>
        {consulta ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-max border-collapse">
              <thead>
                <tr>
                  <th className={th}>
                    <CellText max="">{labels.product}</CellText>
                  </th>
                  <th className={th}>
                    <CellText max="">{labels.situation}</CellText>
                  </th>
                  <th className={cx(th, "text-right")}>
                    <CellText max="">{labels.pieces}</CellText>
                  </th>
                  <th className={cx(th, "text-right")}>
                    <CellText max="">{labels.cartons}</CellText>
                  </th>
                  <th className={cx(th, "text-right")}>
                    <CellText max="">{labels.cbm}</CellText>
                  </th>
                  <th className={th}>
                    <span className="sr-only">{labels.open}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {consulta.rows.map((r) => {
                  const cartons = cartonsOf(r);
                  return (
                    <tr key={r.id} data-joint-consulta-row={r.id}>
                      <td className={td}>
                        <span className="flex items-center gap-2">
                          {r.photoId ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/api/files/${r.photoId}?thumb=1`}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-md object-cover ring-1 ring-zinc-200"
                            />
                          ) : null}
                          <span className="block max-w-72 whitespace-normal">
                            {r.name}
                            {r.variant ? (
                              <span className="block text-xs text-zinc-500">
                                {r.variant}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td className={cx(td, "whitespace-nowrap")}>
                        <CellText>{r.statusText}</CellText>
                      </td>
                      <td
                        className={cx(td, "text-right tabular-nums")}
                        data-joint-consulta-pieces={r.id}
                      >
                        <CellText>{num(r.quantity)}</CellText>
                      </td>
                      <td className={cx(td, "text-right tabular-nums")}>
                        <CellText>{num(cartons)}</CellText>
                      </td>
                      <td className={cx(td, "text-right tabular-nums")}>
                        <CellText>
                          {num(
                            cartons !== null && r.cbmPerCarton
                              ? cartons * r.cbmPerCarton
                              : null,
                            3,
                          )}
                        </CellText>
                      </td>
                      <td className={td}>
                        <Link
                          href={`/app/supplier-requests/${r.id}`}
                          className={linkClass}
                        >
                          {labels.open}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      <div className="min-w-0" data-joint-consulta-composition>
        <ContainerComposition labels={composition} />
      </div>
    </div>
  );
}
