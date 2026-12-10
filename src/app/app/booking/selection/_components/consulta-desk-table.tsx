"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ConsultaScheduleTools,
  type ConsultaScheduleLabels,
} from "@/components/consulta-schedule-tools";
import {
  OpenLink,
  Select,
  Table,
  Td,
  Th,
  cx,
  linkClass,
  rowClass,
} from "@/components/ui";
import { mostCommon } from "@/lib/consulta-rounds";
import {
  DESK_COLUMNS,
  type ConsultaDeskLabels,
  type DeskColumn,
} from "./consulta-desk-columns";

/*
 * Gestão da consulta na aba "Com Solicitação Aberta" da Seleção de itens
 * (dono, 10/12/2026; docs/SUPPLIER_REQUESTS.md, "Gestão da consulta e ajuste
 * dos containers"): um produto da consulta por linha, com o filtro da
 * consulta, a escolha das colunas (guardada no aparelho) e os campos para
 * ajustar a consulta (1ª programação, intervalo, caixas, CBM e containers).
 * Com uma consulta escolhida, o resumo dos containers por data e os ajustes
 * de data e intervalo de todos os itens dela.
 */

export interface ConsultaDeskRowView {
  id: string;
  consultaKey: string;
  consultaNumber: number;
  anchorId: string;
  supplierName: string | null;
  code: string | null;
  name: string;
  variant: string | null;
  photoId: string | null;
  statusText: string;
  quantity: number;
  rounds: number;
  firstDate: string | null;
  lastDate: string | null;
  intervalDays: number | null;
  cartons: number | null;
  cbm: number | null;
  cbmByDate: Record<string, number>;
  /** Só com "Ver preço de compra" (nulo sem ela). */
  priceUsd: number | null;
  totalUsd: number | null;
  orderNumber: number | null;
  orderHref: string | null;
  reviewHref: string | null;
  editable: boolean;
}

const STORAGE_KEY = "wellmix.consultaDesk.hidden";
const EVENT = "wellmix:consulta-desk-cols";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
const readHidden = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};

export function ConsultaDeskTable({
  rows,
  container,
  initialConsulta,
  canAdjust,
  showPrice,
  labels,
  scheduleLabels,
}: {
  rows: ConsultaDeskRowView[];
  container: { code: string; capacityCbm: number } | null;
  initialConsulta: string | null;
  canAdjust: boolean;
  showPrice: boolean;
  labels: ConsultaDeskLabels;
  scheduleLabels: ConsultaScheduleLabels;
}) {
  const consultas = useMemo(() => {
    const seen = new Map<string, { key: string; label: string }>();
    for (const r of rows)
      if (!seen.has(r.consultaKey))
        seen.set(r.consultaKey, {
          key: r.consultaKey,
          label: [
            labels.consultaN.replace("{n}", String(r.consultaNumber)),
            r.supplierName,
          ]
            .filter(Boolean)
            .join(" · "),
        });
    return [...seen.values()];
  }, [rows, labels.consultaN]);
  const [consulta, setConsulta] = useState<string>(
    initialConsulta && consultas.some((c) => c.key === initialConsulta)
      ? initialConsulta
      : "",
  );
  const pick = (key: string) => {
    setConsulta(key);
    // O filtro fica no endereço: os ajustes voltam para a mesma consulta.
    const url = new URL(window.location.href);
    if (key) url.searchParams.set("consulta", key);
    else url.searchParams.delete("consulta");
    window.history.replaceState(null, "", url);
  };
  const hiddenRaw = useSyncExternalStore(subscribe, readHidden, () => "");
  const hidden = new Set(hiddenRaw.split(",").filter(Boolean));
  const toggle = (col: DeskColumn) => {
    const next = new Set(hidden);
    if (next.has(col)) next.delete(col);
    else next.add(col);
    try {
      window.localStorage.setItem(STORAGE_KEY, [...next].join(","));
    } catch {
      // Sem armazenamento: a escolha vale só agora.
    }
    window.dispatchEvent(new Event(EVENT));
  };
  const available = DESK_COLUMNS.filter(
    (c) => showPrice || (c !== "price" && c !== "total"),
  );
  const shown = available.filter((c) => !hidden.has(c));
  const visible = consulta
    ? rows.filter((r) => r.consultaKey === consulta)
    : rows;

  const num = (n: number | null, max = 0) =>
    n === null
      ? "—"
      : n.toLocaleString(labels.intl, { maximumFractionDigits: max });
  const fmtDate = (iso: string | null) =>
    iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(labels.intl) : "—";
  const usd = (n: number | null) =>
    n === null
      ? "—"
      : `US$ ${n.toLocaleString(labels.intl, { maximumFractionDigits: 2 })}`;
  const containersOf = (cbm: number | null) =>
    cbm !== null && container
      ? labels.containersOf
          .replace("{n}", num(cbm / container.capacityCbm, 2))
          .replace("{code}", container.code)
      : "—";

  // Resumo das linhas na tela: itens, caixas, CBM e containers por data.
  const totalCartons = visible.reduce((s, r) => s + (r.cartons ?? 0), 0);
  const totalCbm = visible.reduce((s, r) => s + (r.cbm ?? 0), 0);
  const byDate = new Map<string, number>();
  for (const r of visible)
    for (const [d, cbm] of Object.entries(r.cbmByDate))
      byDate.set(d, (byDate.get(d) ?? 0) + cbm);
  const dates = [...byDate.keys()].sort((a, b) =>
    !a ? -1 : !b ? 1 : a.localeCompare(b),
  );
  const chosen = consulta
    ? (visible.find((r) => r.editable) ?? visible[0] ?? null)
    : null;
  const scheduled = visible.filter((r) => r.rounds > 0);
  const back = `/app/booking/selection?tab=requested${consulta ? `&consulta=${encodeURIComponent(consulta)}` : ""}`;

  const cell = (r: ConsultaDeskRowView, c: DeskColumn) => {
    switch (c) {
      case "consulta":
        return (
          <Link
            href={`/app/supplier-requests/${r.anchorId}`}
            className={cx(linkClass, "whitespace-nowrap")}
            data-consulta-desk-link
          >
            {labels.consultaN.replace("{n}", String(r.consultaNumber))}
          </Link>
        );
      case "supplier":
        return r.supplierName ?? "—";
      case "product":
        return (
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
              {r.code ? (
                <span className="text-xs text-zinc-500">{r.code} </span>
              ) : null}
              {r.name}
              {r.variant ? (
                <span className="block text-xs text-zinc-500">{r.variant}</span>
              ) : null}
            </span>
          </span>
        );
      case "status":
        return r.statusText;
      case "quantity":
        return num(r.quantity);
      case "cartons":
        return num(r.cartons);
      case "cbm":
        return num(r.cbm, 3);
      case "containers":
        return containersOf(r.cbm);
      case "rounds":
        return r.rounds ? num(r.rounds) : labels.single;
      case "firstDate":
        return fmtDate(r.firstDate);
      case "interval":
        return r.intervalDays === null
          ? "—"
          : `${num(r.intervalDays)} ${labels.days}`;
      case "lastDate":
        return fmtDate(r.lastDate);
      case "price":
        return usd(r.priceUsd);
      case "total":
        return usd(r.totalUsd);
      case "order":
        return r.orderHref && r.orderNumber !== null ? (
          <Link href={r.orderHref} className={linkClass}>
            {r.orderNumber}
          </Link>
        ) : (
          "—"
        );
    }
  };
  const numeric = new Set<DeskColumn>([
    "quantity",
    "cartons",
    "cbm",
    "containers",
    "rounds",
    "interval",
    "price",
    "total",
  ]);

  return (
    <section className="space-y-3" data-consulta-desk={rows.length}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-zinc-700">
          <span className="mb-1 block">{labels.filter}</span>
          <Select
            search
            dense
            value={consulta}
            onChange={(e) => pick(e.target.value)}
            className="min-w-64"
            data-consulta-desk-filter
          >
            <option value="">{labels.all}</option>
            {consultas.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </Select>
        </label>
        <details className="relative" data-consulta-desk-columns>
          <summary className="cursor-pointer list-none rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50">
            {labels.columns} ({shown.length}/{available.length})
          </summary>
          <div className="absolute z-20 mt-1 grid w-56 gap-1 rounded-lg border border-zinc-200 bg-white p-2 shadow-lg">
            {available.map((c) => (
              <label
                key={c}
                className="flex items-center gap-2 text-sm text-zinc-700"
              >
                <input
                  type="checkbox"
                  checked={!hidden.has(c)}
                  onChange={() => toggle(c)}
                  data-consulta-desk-column={c}
                />
                {labels.col[c]}
              </label>
            ))}
          </div>
        </details>
        <p className="text-sm text-zinc-700" data-consulta-desk-summary>
          {labels.summary
            .replace("{n}", num(visible.length))
            .replace("{cartons}", num(totalCartons))
            .replace("{cbm}", num(totalCbm, 2))}
        </p>
      </div>
      {consulta && dates.length ? (
        <div
          className="flex flex-wrap gap-2 text-xs"
          data-consulta-desk-dates={dates.length}
        >
          <span className="font-semibold text-zinc-600">{labels.byDate}:</span>
          {dates.map((d) => (
            <span
              key={d || "single"}
              className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-700 tabular-nums"
            >
              {d ? fmtDate(d) : labels.single}: {containersOf(byDate.get(d)!)}
            </span>
          ))}
        </div>
      ) : null}
      {canAdjust ? (
        chosen && scheduled.length ? (
          <ConsultaScheduleTools
            key={consulta}
            anchorId={chosen.anchorId}
            back={back}
            firstDate={mostCommon(
              scheduled.map((r) => r.firstDate).filter((d): d is string => !!d),
            )}
            intervalDays={mostCommon(
              scheduled
                .map((r) => r.intervalDays)
                .filter((n): n is number => n !== null),
            )}
            labels={scheduleLabels}
          />
        ) : (
          <p className="text-xs text-zinc-500">{labels.pickToAdjust}</p>
        )
      ) : null}
      {visible.length ? (
        <Table alwaysSearch>
          <thead>
            <tr>
              {shown.map((c) => (
                <Th
                  key={c}
                  className={cx(
                    "whitespace-nowrap",
                    numeric.has(c) && "text-right",
                  )}
                >
                  {labels.col[c]}
                </Th>
              ))}
              <Th>
                <span className="sr-only">{labels.open}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id} className={rowClass} data-consulta-desk-row={r.id}>
                {shown.map((c) => (
                  <Td
                    key={c}
                    className={cx(
                      numeric.has(c) &&
                        "text-right whitespace-nowrap tabular-nums",
                      (c === "firstDate" || c === "lastDate") &&
                        "whitespace-nowrap tabular-nums",
                    )}
                    data-consulta-desk-cell={c}
                  >
                    {cell(r, c)}
                  </Td>
                ))}
                <Td className="whitespace-nowrap">
                  <span className="flex items-center justify-end gap-2">
                    {r.reviewHref ? (
                      <Link
                        href={r.reviewHref}
                        className={cx(linkClass, "text-xs")}
                      >
                        {labels.review}
                      </Link>
                    ) : null}
                    <OpenLink
                      href={`/app/supplier-requests/${r.anchorId}`}
                      label={labels.open}
                    />
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="text-sm text-zinc-500">{labels.empty}</p>
      )}
    </section>
  );
}
