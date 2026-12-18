"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useCompositionSource } from "./composition-source";
import { useRequestCustomer } from "./request-customer-context";
import { Button, Card } from "./ui";
import {
  containerComposition,
  MIN_CONTAINER_SHARE,
  occupancyCheck,
  roundShare,
  sharePercent,
  type OccupancyCheck,
  type OccupancyShort,
} from "@/lib/container-composition";
import { CellText } from "@/components/cell-text";

export interface ContainerCompositionLabels {
  title: string;
  hint: string;
  empty: string;
  container: string;
  /** "Container {n}" */
  containerN: string;
  /** "Programação {n}" */
  roundN: string;
  /**
   * "Recebimento previsto: {date}" embaixo de cada programação (telas TS e
   * Venda; docs/REQUEST_SCREENS.md, seção 6). Sem ele, só a data.
   */
  roundDate?: string;
  expand: string;
  collapse: string;
  unused: string;
  /** "Container de referência: {code} ({cbm} m³)" */
  reference: string;
  mixed: string;
  /** "Sem caixa master ou CBM no cadastro: {names}" */
  missing: string;
  /** "A caixa não cabe no container: {names}" */
  tooBig: string;
  /** "{cartons} cx" */
  cartons: string;
  intl: string;
  /** "Ir para o produto no pedido" (dica do nome clicável). */
  goTo?: string;
}

/** Leva a página até a linha do produto no formulário (chave "row-<n>"). */
function goToRow(key: string) {
  const index = key.replace(/^row-/, "");
  const row = document.querySelector<HTMLElement>(
    `[data-request-item="${CSS.escape(index)}"]`,
  );
  if (!row) return;
  row.scrollIntoView({ behavior: "smooth", block: "start" });
  // Um destaque rápido, para o olho achar a linha.
  row.classList.add("ring-2", "ring-brand-400");
  window.setTimeout(
    () => row.classList.remove("ring-2", "ring-brand-400"),
    1600,
  );
}

/**
 * A composição calculada do formulário ao lado: as programações e a carga de
 * cada produto (a mesma conta da tabela e da trava de ocupação).
 */
function useRequestComposition() {
  const shared = useRequestCustomer();
  // Fora da Nova solicitação (Seleção de itens, pedido da consulta): a fonte
  // própria da tela.
  const source = useCompositionSource();
  const dates = useMemo(
    () => source?.dates ?? shared?.planDates ?? [],
    [source?.dates, shared?.planDates],
  );
  const loads = useMemo(
    () => source?.loads ?? Object.values(shared?.loads ?? {}),
    [source?.loads, shared?.loads],
  );
  // O container de referência: o escolhido na 1ª linha de produto com um.
  const reference = loads.find((l) => l.capacityCbm && l.containerCode);
  const mixed = loads.some(
    (l) =>
      l.containerCode &&
      reference &&
      l.containerCode !== reference.containerCode,
  );
  const rounds = Math.max(
    dates.length,
    ...loads.map((l) => l.pieces.length),
    0,
  );
  const capacity = reference?.capacityCbm ?? null;
  const composition = useMemo(
    () =>
      capacity && rounds ? containerComposition(loads, rounds, capacity) : null,
    [loads, rounds, capacity],
  );
  return { dates, loads, reference, mixed, composition };
}

/**
 * Composição de containers da Nova solicitação (dono, 15/11/2026;
 * docs/ORDER_TERMS.md seção 8): linhas = containers, colunas =
 * programações. Cada célula é a ocupação do container naquela programação
 * (a soma das caixas dos produtos do pedido dentro dele); cada linha nasce
 * fechada e abre para mostrar a ocupação de cada produto. Lê as
 * programações e a carga de cada produto do formulário ao lado.
 */
export function ContainerComposition({
  labels,
  className,
}: {
  labels: ContainerCompositionLabels;
  className?: string;
}) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const { dates, reference, mixed, composition } = useRequestComposition();
  const fmtDate = (iso: string | undefined) =>
    iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(labels.intl) : "";
  const pct = (share: number) => `${sharePercent(share, labels.intl)}%`;
  const tone = (share: number) =>
    roundShare(share) >= 0.95
      ? "bg-emerald-50 text-emerald-800"
      : share >= 0.6
        ? "bg-amber-50 text-amber-800"
        : "bg-zinc-50 text-zinc-700";

  return (
    <Card title={labels.title} className={className}>
      <div
        data-container-composition={
          composition?.rows.length ? "ready" : "empty"
        }
      >
        <p className="mb-2 text-xs text-zinc-500">{labels.hint}</p>
        {!composition || !composition.rows.length ? (
          <p className="text-sm text-zinc-500">{labels.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-xs">
              <thead>
                <tr className="text-left text-zinc-500">
                  <th className="sticky left-0 bg-white px-2 py-1.5 font-semibold">
                    <CellText max="">{labels.container}</CellText>
                  </th>
                  {Array.from({ length: composition.rounds }, (_, r) => (
                    <th
                      key={r}
                      className="px-2 py-1.5 text-right font-semibold"
                      data-composition-round={r + 1}
                    >
                      <span className="block">
                        {labels.roundN.replace("{n}", String(r + 1))}
                      </span>
                      <span
                        className="block font-normal"
                        data-composition-round-date
                      >
                        {labels.roundDate && dates[r]
                          ? (() => {
                              // "Recebimento previsto:" em cima da data, com
                              // largura limitada (quebra em "Recebimento" /
                              // "previsto:"): a coluna fica com a largura de
                              // "Programação N" e as programações cabem lado
                              // a lado na lateral, como antes.
                              const [before, after = ""] =
                                labels.roundDate.split("{date}");
                              return (
                                <>
                                  <span className="ml-auto block max-w-[6rem]">
                                    {`${before.trimEnd()} `}
                                  </span>
                                  <span className="block">
                                    {fmtDate(dates[r])}
                                    {after}
                                  </span>
                                </>
                              );
                            })()
                          : fmtDate(dates[r])}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {composition.rows.map((row) => {
                  const expanded = !!open[row.n];
                  // Os produtos que entram neste container em alguma programação.
                  const products = [
                    ...new Map(
                      row.cells
                        .flatMap((c) => c?.products ?? [])
                        .map((p) => [p.key, p.name]),
                    ).entries(),
                  ];
                  return (
                    <Fragment key={row.n}>
                      <tr
                        className="border-t border-zinc-100"
                        data-composition-container={row.n}
                      >
                        <th className="sticky left-0 bg-white px-2 py-1.5 text-left font-medium text-zinc-800">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-label={`${expanded ? labels.collapse : labels.expand}: ${labels.containerN.replace("{n}", String(row.n))}`}
                            onClick={() =>
                              setOpen((o) => ({ ...o, [row.n]: !expanded }))
                            }
                            className="flex items-center gap-1.5"
                            data-composition-toggle={row.n}
                          >
                            <span
                              aria-hidden
                              className={`inline-block transition-transform ${expanded ? "rotate-90" : ""}`}
                            >
                              ▸
                            </span>
                            {labels.containerN.replace("{n}", String(row.n))}
                          </button>
                        </th>
                        {row.cells.map((cell, r) => (
                          <td
                            key={r}
                            className="px-2 py-1.5 text-right"
                            data-composition-cell={`${row.n}-${r + 1}`}
                          >
                            {cell ? (
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 font-semibold ${tone(cell.share)}`}
                              >
                                {pct(cell.share)}
                              </span>
                            ) : (
                              <span className="text-zinc-400">
                                {labels.unused}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                      {expanded
                        ? products.map(([key, name]) => (
                            <tr
                              key={`${row.n}-${key}`}
                              className="bg-zinc-50/60"
                              data-composition-product={`${row.n}-${key}`}
                            >
                              <td className="sticky left-0 max-w-40 truncate bg-zinc-50 py-1 pl-6 pr-2 text-zinc-600">
                                {/* Clique: a página corre até a linha do
                                    produto no pedido (dono, 15/11/2026). */}
                                <button
                                  type="button"
                                  title={labels.goTo}
                                  onClick={() => goToRow(key)}
                                  className="max-w-full truncate text-left underline decoration-dotted underline-offset-2 hover:text-brand-700"
                                  data-composition-goto={key}
                                >
                                  {name}
                                </button>
                              </td>
                              {row.cells.map((cell, r) => {
                                const share = cell?.products.find(
                                  (p) => p.key === key,
                                );
                                return (
                                  <td
                                    key={r}
                                    className="px-2 py-1 text-right text-zinc-600"
                                  >
                                    {share ? (
                                      <>
                                        <span className="font-medium">
                                          {pct(share.share)}
                                        </span>
                                        <span className="ml-1 text-zinc-400">
                                          {labels.cartons.replace(
                                            "{cartons}",
                                            share.cartons.toLocaleString(
                                              labels.intl,
                                            ),
                                          )}
                                        </span>
                                      </>
                                    ) : (
                                      <span className="text-zinc-300">—</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))
                        : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {reference?.containerCode && reference.capacityCbm ? (
          <p className="mt-2 text-xs text-zinc-500" data-composition-reference>
            {labels.reference
              .replace("{code}", reference.containerCode)
              .replace(
                "{cbm}",
                reference.capacityCbm.toLocaleString(labels.intl),
              )}
            {mixed ? ` ${labels.mixed}` : ""}
          </p>
        ) : null}
        {composition?.missing.length ? (
          <p className="mt-1 text-xs text-amber-700">
            {labels.missing.replace("{names}", composition.missing.join(", "))}
          </p>
        ) : null}
        {composition?.tooBig.length ? (
          <p className="mt-1 text-xs text-amber-700">
            {labels.tooBig.replace("{names}", composition.tooBig.join(", "))}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

export interface OccupancyGateLabels {
  blockedTitle: string;
  /** "… no mínimo {min}% …" */
  blockedText: string;
  partialTitle: string;
  partialText: string;
  /** "Programação {round} · Container {n}: {pct}% ocupado ({cbm} m³ livres)" */
  line: string;
  /** "Cabem mais: {list}" */
  fits: string;
  /** "{cartons} cx de {name}" */
  fit: string;
  /** Separador da lista de produtos que cabem (" ou "). */
  or: string;
  noFit: string;
  back: string;
  sendAnyway: string;
  close: string;
  intl: string;
}

/**
 * Ocupação mínima dos containers (dono, 07/12/2026): ao clicar em "Enviar"
 * nas telas TS e Venda (encomenda e reposição), cada container de cada
 * programação da Composição de containers precisa ter no mínimo 98%. Abaixo
 * disso, um modal diz quais containers faltam e a solicitação não é criada;
 * de 98% a 100%, o modal diz onde ainda cabem itens e deixa "Enviar assim
 * mesmo". Só o botão marcado com `data-occupancy-gate` passa por aqui (o
 * rascunho grava como está). Formulário com campos inválidos segue para a
 * validação do navegador; sem composição (sem container ou programação),
 * não há o que conferir.
 */
export function ContainerOccupancyGate({
  formId,
  labels,
}: {
  formId: string;
  labels: OccupancyGateLabels;
}) {
  const { loads, composition } = useRequestComposition();
  const dialog = useRef<HTMLDialogElement>(null);
  const [check, setCheck] = useState<OccupancyCheck | null>(null);
  const submitter = useRef<HTMLButtonElement | null>(null);
  // O clique lê a conta de agora (o efeito do clique não é refeito a cada
  // mudança do formulário).
  const current = useMemo(
    () =>
      composition?.rows.length ? occupancyCheck(composition, loads) : null,
    [composition, loads],
  );
  const latest = useRef<OccupancyCheck | null>(null);
  useEffect(() => {
    latest.current = current;
  }, [current]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // Teclado (Enter/espaço) não envia: o KeyboardSubmitGuard segura.
      if (event.detail === 0) return;
      const button = (event.target as HTMLElement | null)?.closest?.(
        "button[data-occupancy-gate]",
      ) as HTMLButtonElement | null;
      if (!button || button.form?.id !== formId || button.disabled) return;
      // Campos inválidos: o navegador mostra o que falta primeiro.
      if (!button.form.checkValidity()) return;
      const result = latest.current;
      if (!result || (!result.blocked.length && !result.partial.length)) return;
      event.preventDefault();
      event.stopPropagation();
      submitter.current = button;
      setCheck(result);
      dialog.current?.showModal();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [formId]);

  const blocked = !!check?.blocked.length;
  const list = blocked ? check!.blocked : (check?.partial ?? []);
  const min = String(Math.round(MIN_CONTAINER_SHARE * 100));
  // Duas casas, arredondadas (dono, 16/12/2026), como a Composição.
  const pct = (share: number) => sharePercent(share, labels.intl);
  const line = (c: OccupancyShort) =>
    labels.line
      .replace("{round}", String(c.round))
      .replace("{n}", String(c.n))
      .replace("{pct}", pct(c.share))
      .replace(
        "{cbm}",
        c.freeCbm.toLocaleString(labels.intl, { maximumFractionDigits: 2 }),
      );
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-zinc-200 bg-white p-0 text-left shadow-2xl backdrop:bg-zinc-900/40"
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      aria-labelledby={`${formId}-occupancy-title`}
      data-occupancy-gate-dialog={blocked ? "blocked" : "partial"}
    >
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-2.5">
        <h2
          id={`${formId}-occupancy-title`}
          className="text-sm font-semibold text-zinc-900"
        >
          {blocked ? labels.blockedTitle : labels.partialTitle}
        </h2>
        <button
          type="button"
          onClick={close}
          aria-label={labels.close}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
        >
          ×
        </button>
      </div>
      <div className="space-y-3 p-4 text-sm">
        <p className={blocked ? "text-red-800" : "text-amber-900"}>
          {(blocked ? labels.blockedText : labels.partialText).replace(
            "{min}",
            min,
          )}
        </p>
        <ul className="space-y-2">
          {list.map((c) => (
            <li
              key={`${c.round}-${c.n}`}
              className={`rounded-lg px-3 py-2 ring-1 ${blocked ? "bg-red-50 ring-red-200" : "bg-amber-50 ring-amber-200"}`}
              data-occupancy-container={`${c.n}-${c.round}`}
            >
              <p className="font-medium text-zinc-900">{line(c)}</p>
              <p className="mt-0.5 text-xs text-zinc-600">
                {c.fits.length
                  ? labels.fits.replace(
                      "{list}",
                      c.fits
                        .map((f) =>
                          labels.fit
                            .replace(
                              "{cartons}",
                              f.cartons.toLocaleString(labels.intl),
                            )
                            .replace("{name}", f.name),
                        )
                        .join(labels.or),
                    )
                  : labels.noFit}
              </p>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            onClick={close}
            data-occupancy-back
          >
            {labels.back}
          </Button>
          {blocked ? null : (
            <Button
              type="button"
              onClick={() => {
                close();
                const button = submitter.current;
                // Envia pelo mesmo botão (o nome e o valor dele vão junto);
                // sem clique, a trava não roda de novo.
                button?.form?.requestSubmit(button);
              }}
              data-occupancy-send-anyway
            >
              {labels.sendAnyway}
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
