"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { HoverZoomPhoto } from "@/components/hover-zoom-photo";
import { Pager, usePageSize } from "@/components/pager";
import { Button, cx, Input, Select, Table, Td, Th } from "@/components/ui";
import {
  MIN_PAGED_ROWS,
  compareKeys,
  matchesQuery,
  sortKey,
} from "@/lib/table-tools";
import type { NcmDeskRow } from "@/lib/services/booking-ncm";
import { applyNcmDeskAction } from "../../actions/booking-ncm";
import { formatDate } from "@/lib/dates";

/*
 * Mesa do NCM do despachante (dono, 04/12/2026; docs/BOOKING.md, "Mesa do
 * NCM"): os itens de book numa tabela padrão, paginada, com a busca que filtra
 * ao digitar em todas as colunas, os filtros (situação, book, tipo de item,
 * família, material, embalagem, parecidos), as fotos e as sugestões de NCM. O
 * NCM a aplicar fica no alto, preso abaixo da barra vermelha: marca os itens,
 * digita (ou toca numa sugestão) e aplica, sem descer a tela.
 */

export type NcmDeskLabels = Record<
  | "howTitle"
  | "how1"
  | "how2"
  | "how3"
  | "search"
  | "status"
  | "statusPending"
  | "statusDone"
  | "statusAll"
  | "book"
  | "itemType"
  | "family"
  | "material"
  | "package"
  | "group"
  | "all"
  | "clear"
  | "selected"
  | "selectFiltered"
  | "unselect"
  | "ncm"
  | "apply"
  | "pending"
  | "done"
  | "needItems"
  | "needNcm"
  | "tooMany"
  | "empty"
  | "colPhoto"
  | "colBook"
  | "colItem"
  | "colCode"
  | "colProduct"
  | "colMaterial"
  | "colPackage"
  | "colBox"
  | "colInner"
  | "colCapacity"
  | "colSize"
  | "colWeight"
  | "colColor"
  | "colFunction"
  | "colGroup"
  | "colNcm"
  | "colSuggestions"
  | "colSince"
  | "useSuggestion"
  | "filterGroup"
  | "sourceBroker"
  | "sourceManual"
  | "sourceMatch"
  | "li"
  | "liKeep"
  | "priceKg"
  | "liNo"
  | "liPre"
  | "liPost"
  | "heldBy"
  | "startFirst",
  string
>;

/** Texto da LI (licença de importação) na linha e na escolha. */
const liText = (L: NcmDeskLabels, li: string | null) =>
  li === "no"
    ? L.liNo
    : li === "pre"
      ? L.liPre
      : li === "post"
        ? L.liPost
        : null;

type Status = "pending" | "done" | "all";
type ColKey =
  | "book"
  | "item"
  | "code"
  | "product"
  | "material"
  | "package"
  | "box"
  | "inner"
  | "capacity"
  | "size"
  | "weight"
  | "color"
  | "function"
  | "group"
  | "ncm"
  | "since";

const MAX_APPLY = 200;
const fmtNum = (n: number | null) =>
  n === null ? "" : String(n).replace(".", ",");
/** 70133700 → 7013.37.00 (como o despachante escreve). */
const fmtNcm = (ncm: string) =>
  /^\d{8}$/.test(ncm)
    ? `${ncm.slice(0, 4)}.${ncm.slice(4, 6)}.${ncm.slice(6)}`
    : ncm;
const fmtDate = (iso: string | null, intl: string) =>
  iso ? formatDate(iso, intl) : "";

function cellText(row: NcmDeskRow, col: ColKey, intl: string): string {
  switch (col) {
    case "book":
      return row.lotNumber === null ? "" : String(row.lotNumber);
    case "item":
      return row.itemNumber ?? "";
    case "code":
      return row.factoryItemCode ?? "";
    case "product":
      return [row.description, row.name].filter(Boolean).join(" · ");
    case "material":
      return row.material ?? "";
    case "package":
      return row.packageType ?? "";
    case "box":
      return fmtNum(row.masterCartonQty);
    case "inner":
      return fmtNum(row.innerQty);
    case "capacity":
      return fmtNum(row.capacityMl);
    case "size":
      return [row.size, row.sizeText].filter(Boolean).join(" · ");
    case "weight":
      return [row.netWeightPcKg, row.grossWeightPcKg]
        .map(fmtNum)
        .filter(Boolean)
        .join(" / ");
    case "color":
      return row.colorAssortment ?? "";
    case "function":
      return row.powerDetail ?? "";
    case "group":
      return row.group;
    case "ncm":
      return row.ncm ? `${fmtNcm(row.ncm)} ${row.ncm}` : "";
    case "since":
      return fmtDate(row.requestedAt, intl);
  }
}

const COLS: Array<{ key: ColKey; label: keyof NcmDeskLabels; cls?: string }> = [
  { key: "book", label: "colBook" },
  { key: "item", label: "colItem" },
  { key: "code", label: "colCode" },
  { key: "product", label: "colProduct", cls: "min-w-56" },
  { key: "material", label: "colMaterial" },
  { key: "package", label: "colPackage" },
  { key: "box", label: "colBox" },
  { key: "inner", label: "colInner" },
  { key: "capacity", label: "colCapacity" },
  { key: "size", label: "colSize" },
  { key: "weight", label: "colWeight" },
  { key: "color", label: "colColor" },
  { key: "function", label: "colFunction" },
  { key: "group", label: "colGroup" },
  { key: "ncm", label: "colNcm" },
  { key: "since", label: "colSince" },
];

const uniq = (values: Array<string | null>) =>
  [...new Set(values.filter((v): v is string => !!v))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ""));

export function NcmDesk({
  rows,
  labels: L,
  pager,
  initial,
  intl,
}: {
  rows: NcmDeskRow[];
  labels: NcmDeskLabels;
  /** Textos do rodapé de página, os mesmos de toda tabela (P2). */
  pager: { range: string; perPage: string; prev: string; next: string };
  initial: { group?: string; book?: string; q?: string };
  /** Tag do idioma para as datas (pt-BR, en-US, zh-CN). */
  intl: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initial.q ?? "");
  const [status, setStatus] = useState<Status>("pending");
  const [book, setBook] = useState(initial.book ?? "");
  const [itemType, setItemType] = useState("");
  const [family, setFamily] = useState("");
  const [material, setMaterial] = useState("");
  const [pkg, setPkg] = useState("");
  const [group, setGroup] = useState(initial.group ?? "");
  const [sort, setSort] = useState<{ key: ColKey; desc: boolean } | null>(null);
  const size = usePageSize();
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ncm, setNcm] = useState("");
  const [li, setLi] = useState("");
  const [price, setPrice] = useState("");
  const [message, setMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [saving, startSaving] = useTransition();

  const options = useMemo(
    () => ({
      book: uniq(
        rows.map((r) => (r.lotNumber === null ? null : String(r.lotNumber))),
      ),
      itemType: uniq(rows.map((r) => r.lotItemType)),
      family: uniq(rows.map((r) => r.family)),
      material: uniq(rows.map((r) => r.material)),
      package: uniq(rows.map((r) => r.packageType)),
      group: uniq(rows.map((r) => r.group)),
    }),
    [rows],
  );

  // Com mais de um despachante, só se marca o item do book que está com ele.
  const workable = useMemo(
    () => new Set(rows.filter((r) => r.workable).map((r) => r.id)),
    [rows],
  );

  const filtered = useMemo(() => {
    const list = rows.filter(
      (r) =>
        (status === "all" || (status === "pending") === !r.ncm) &&
        (!book || String(r.lotNumber) === book) &&
        (!itemType || r.lotItemType === itemType) &&
        (!family || r.family === family) &&
        (!material || r.material === material) &&
        (!pkg || r.packageType === pkg) &&
        (!group || r.group === group) &&
        matchesQuery(
          [
            ...COLS.map((c) => cellText(r, c.key, intl)),
            r.lotItemType,
            r.family,
            ...r.suggestions.map((s) => `${s.ncm} ${s.description ?? ""}`),
          ]
            .filter(Boolean)
            .join(" "),
          q,
        ),
    );
    if (!sort) return list;
    return [...list].sort((a, b) =>
      compareKeys(
        sortKey(cellText(a, sort.key, intl)),
        sortKey(cellText(b, sort.key, intl)),
        sort.desc,
      ),
    );
  }, [
    rows,
    status,
    book,
    itemType,
    family,
    material,
    pkg,
    group,
    q,
    sort,
    intl,
  ]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * size, current * size + size);
  const shownWorkable = shown.filter((r) => r.workable);
  const allShownPicked =
    shownWorkable.length > 0 && shownWorkable.every((r) => picked.has(r.id));
  const filteredWorkable = filtered.filter((r) => r.workable);

  const reset = () => setPage(0);
  const toggle = (id: string, on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on && workable.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });
  const sortBy = (key: ColKey) =>
    setSort((s) =>
      s?.key !== key
        ? { key, desc: false }
        : s.desc
          ? null
          : { key, desc: true },
    );
  const clearFilters = () => {
    setQ("");
    setStatus("pending");
    setBook("");
    setItemType("");
    setFamily("");
    setMaterial("");
    setPkg("");
    setGroup("");
    reset();
  };

  const apply = () => {
    setMessage(null);
    const ids = [...picked];
    if (!ids.length) return setMessage({ tone: "error", text: L.needItems });
    if (!ncm.trim()) return setMessage({ tone: "error", text: L.needNcm });
    if (ids.length > MAX_APPLY)
      return setMessage({
        tone: "error",
        text: fill(L.tooMany, { n: MAX_APPLY }),
      });
    startSaving(async () => {
      const result = await applyNcmDeskAction(ids, ncm, li, price);
      if (!result.ok) {
        setMessage({ tone: "error", text: result.message });
        return;
      }
      setMessage({ tone: "ok", text: fill(L.done, { n: result.updated }) });
      setPicked(new Set());
      setNcm("");
      setLi("");
      setPrice("");
      router.refresh();
    });
  };

  const filterSelect = (
    label: string,
    value: string,
    set: (v: string) => void,
    values: string[],
    marker: string,
    format: (v: string) => string = (v) => v,
  ) => (
    <label className="flex min-w-32 flex-col gap-0.5 text-xs text-zinc-600">
      {label}
      <Select
        search
        dense
        value={value}
        onChange={(e) => {
          set(e.target.value);
          reset();
        }}
        data-ncm-filter={marker}
      >
        <option value="">{L.all}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </Select>
    </label>
  );

  return (
    <div className="space-y-3" data-ncm-desk>
      {/* Como trabalhar: três passos, sempre à vista. */}
      <div
        className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900"
        data-ncm-how
      >
        <p className="font-medium">{L.howTitle}</p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          <li>{L.how1}</li>
          <li>{L.how2}</li>
          <li>{L.how3}</li>
        </ol>
      </div>

      {/* NCM a aplicar: preso no alto, abaixo da barra vermelha. */}
      <div
        className="sticky top-(--wm-header) z-30 -mx-4 flex flex-wrap items-end gap-2 border-y border-zinc-200 bg-white/95 px-4 py-2 shadow-sm backdrop-blur sm:mx-0 sm:rounded-xl sm:border"
        data-ncm-apply-bar
      >
        <span
          className={cx(
            "self-center rounded-full px-2.5 py-1 text-xs font-medium",
            picked.size
              ? "bg-brand-50 text-brand-700"
              : "bg-zinc-100 text-zinc-500",
          )}
          data-ncm-picked={picked.size}
        >
          {fill(L.selected, { n: picked.size })}
        </span>
        <label className="flex flex-col gap-0.5 text-xs text-zinc-600">
          {L.ncm}
          <Input
            value={ncm}
            onChange={(e) => setNcm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
            }}
            inputMode="numeric"
            maxLength={12}
            placeholder="0000.00.00"
            className="w-36"
            data-ncm-input
          />
        </label>
        {/* LI do NCM (licença de importação), junto com ele. */}
        <label className="flex flex-col gap-0.5 text-xs text-zinc-600">
          {L.li}
          <Select
            dense
            value={li}
            onChange={(e) => setLi(e.target.value)}
            data-ncm-li
          >
            <option value="">{L.liKeep}</option>
            <option value="no">{L.liNo}</option>
            <option value="pre">{L.liPre}</option>
            <option value="post">{L.liPost}</option>
          </Select>
        </label>
        {/* Preço/kg da mercadoria (dono, 24/12/2026): vai para o produto. */}
        <label className="flex flex-col gap-0.5 text-xs text-zinc-600">
          {L.priceKg}
          <Input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="decimal"
            maxLength={12}
            className="w-28"
            data-ncm-price-kg
          />
        </label>
        <Button type="button" onClick={apply} disabled={saving} data-ncm-apply>
          {saving ? L.pending : L.apply}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            setPicked((prev) => {
              const next = new Set(prev);
              for (const r of filteredWorkable) next.add(r.id);
              return next;
            })
          }
          disabled={!filteredWorkable.length}
          data-ncm-select-filtered
        >
          {fill(L.selectFiltered, { n: filteredWorkable.length })}
        </Button>
        {picked.size ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setPicked(new Set())}
            data-ncm-unselect
          >
            {L.unselect}
          </Button>
        ) : null}
        {message ? (
          <span
            role="status"
            className={cx(
              "self-center text-sm",
              message.tone === "ok" ? "text-emerald-700" : "text-red-700",
            )}
            data-ncm-message={message.tone}
          >
            {message.text}
          </span>
        ) : null}
      </div>

      {/* Busca em todas as colunas e filtros. */}
      <div className="flex flex-wrap items-end gap-2" data-ncm-filters>
        <label className="flex min-w-64 flex-1 flex-col gap-0.5 text-xs text-zinc-600">
          {L.search}
          <Input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              reset();
            }}
            data-ncm-search
          />
        </label>
        <label className="flex min-w-32 flex-col gap-0.5 text-xs text-zinc-600">
          {L.status}
          <Select
            dense
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as Status);
              reset();
            }}
            data-ncm-filter="status"
          >
            <option value="pending">{L.statusPending}</option>
            <option value="done">{L.statusDone}</option>
            <option value="all">{L.statusAll}</option>
          </Select>
        </label>
        {filterSelect(
          L.book,
          book,
          setBook,
          options.book,
          "book",
          (v) => `nº ${v}`,
        )}
        {filterSelect(
          L.itemType,
          itemType,
          setItemType,
          options.itemType,
          "itemType",
        )}
        {filterSelect(L.family, family, setFamily, options.family, "family")}
        {filterSelect(
          L.material,
          material,
          setMaterial,
          options.material,
          "material",
        )}
        {filterSelect(L.package, pkg, setPkg, options.package, "package")}
        {filterSelect(L.group, group, setGroup, options.group, "group")}
        <Button
          type="button"
          variant="ghost"
          onClick={clearFilters}
          data-ncm-clear
        >
          {L.clear}
        </Button>
      </div>

      <Table dense tableClassName="min-w-[80rem]" data-ncm-table>
        <thead>
          <tr>
            <Th className="w-8">
              <input
                type="checkbox"
                checked={allShownPicked}
                disabled={!shownWorkable.length}
                onChange={(e) =>
                  setPicked((prev) => {
                    const next = new Set(prev);
                    for (const r of shownWorkable)
                      if (e.target.checked) next.add(r.id);
                      else next.delete(r.id);
                    return next;
                  })
                }
                aria-label={L.selectFiltered}
                data-ncm-pick-page
              />
            </Th>
            <Th>{L.colPhoto}</Th>
            {COLS.map((c) => {
              const state =
                sort?.key === c.key ? (sort.desc ? "desc" : "asc") : "none";
              return (
                <Th
                  key={c.key}
                  className={c.cls}
                  data-table-sort={state}
                  aria-sort={
                    state === "asc"
                      ? "ascending"
                      : state === "desc"
                        ? "descending"
                        : "none"
                  }
                >
                  <button
                    type="button"
                    className="uppercase hover:text-zinc-800"
                    onClick={() => sortBy(c.key)}
                  >
                    {L[c.label]}
                  </button>
                </Th>
              );
            })}
            <Th className="min-w-64">{L.colSuggestions}</Th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const on = picked.has(r.id);
            return (
              <tr
                key={r.id}
                className={cx(
                  r.workable && "cursor-pointer hover:bg-zinc-50",
                  on && "bg-brand-50/60 hover:bg-brand-50",
                )}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest("button,a,input")) return;
                  toggle(r.id, !on);
                }}
                data-ncm-row={r.id}
              >
                <Td>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!r.workable}
                    title={r.workable ? undefined : L.startFirst}
                    onChange={(e) => toggle(r.id, e.target.checked)}
                    aria-label={r.description ?? r.id}
                    data-ncm-pick={r.id}
                  />
                </Td>
                <Td>
                  <div className="flex items-start gap-1">
                    {r.photoIds[0] ? (
                      <a
                        href={`/api/files/${r.photoIds[0]}`}
                        target="_blank"
                        rel="noopener"
                        data-ncm-photo
                      >
                        <HoverZoomPhoto
                          photoId={r.photoIds[0]}
                          size="h-14 w-14"
                        />
                      </a>
                    ) : (
                      <HoverZoomPhoto photoId={null} size="h-14 w-14" />
                    )}
                    {r.photoIds.length > 1 ? (
                      <div className="flex flex-col gap-1">
                        {r.photoIds.slice(1, 4).map((id) => (
                          <a
                            key={id}
                            href={`/api/files/${id}`}
                            target="_blank"
                            rel="noopener"
                          >
                            <HoverZoomPhoto photoId={id} size="h-4 w-4" />
                          </a>
                        ))}
                        {r.photoIds.length > 4 ? (
                          <span className="text-[10px] text-zinc-500">
                            +{r.photoIds.length - 4}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </Td>
                {COLS.map((c) => (
                  <Td key={c.key} className={c.cls}>
                    {c.key === "book" && r.holder ? (
                      <span>
                        {cellText(r, c.key, intl)}
                        <span
                          className="block text-[11px] text-zinc-500"
                          data-ncm-holder
                        >
                          {fill(L.heldBy, { name: r.holder })}
                        </span>
                      </span>
                    ) : c.key === "group" ? (
                      <button
                        type="button"
                        className="text-left text-brand-700 hover:underline"
                        title={L.filterGroup}
                        onClick={() => {
                          setGroup(r.group);
                          reset();
                        }}
                        data-ncm-group-filter={r.group}
                      >
                        {r.group}
                      </button>
                    ) : c.key === "ncm" ? (
                      r.ncm ? (
                        <span>
                          <span className="font-medium">{fmtNcm(r.ncm)}</span>
                          {r.ncmSource ? (
                            <span className="block text-[11px] text-zinc-500">
                              {r.ncmSource === "broker"
                                ? L.sourceBroker
                                : r.ncmSource === "match"
                                  ? L.sourceMatch
                                  : L.sourceManual}
                              {r.ncmAt ? ` · ${fmtDate(r.ncmAt, intl)}` : ""}
                            </span>
                          ) : null}
                          {liText(L, r.importLicense) ? (
                            <span
                              className="block text-[11px] text-zinc-600"
                              data-ncm-row-li={r.importLicense ?? ""}
                            >
                              {L.li}: {liText(L, r.importLicense)}
                            </span>
                          ) : null}
                          {r.pricePerKg ? (
                            <span className="block text-[11px] text-zinc-600">
                              {L.priceKg}:{" "}
                              {r.pricePerKg.toLocaleString(intl, {
                                maximumFractionDigits: 4,
                              })}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        "—"
                      )
                    ) : c.key === "product" ? (
                      <span>
                        <span className="font-medium">
                          {r.description ?? r.name ?? "—"}
                        </span>
                        {r.name && r.description && r.name !== r.description ? (
                          <span className="block text-xs text-zinc-500">
                            {r.name}
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      cellText(r, c.key, intl) || "—"
                    )}
                  </Td>
                ))}
                <Td>
                  {r.suggestions.length ? (
                    <div className="flex flex-col gap-1">
                      {r.suggestions.map((s) => (
                        <button
                          key={s.ncm}
                          type="button"
                          className="rounded-md border border-zinc-200 px-2 py-1 text-left text-xs hover:border-brand-300 hover:bg-brand-50"
                          title={r.workable ? L.useSuggestion : L.startFirst}
                          disabled={!r.workable}
                          onClick={() => {
                            setNcm(fmtNcm(s.ncm));
                            toggle(r.id, true);
                          }}
                          data-ncm-suggestion={s.ncm}
                        >
                          <span className="font-medium">{fmtNcm(s.ncm)}</span>{" "}
                          <span className="text-zinc-500">
                            {Math.round(s.score * 100)}%
                          </span>
                          {s.description ? (
                            <span className="block line-clamp-2 text-zinc-600">
                              {s.description}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  ) : (
                    "—"
                  )}
                </Td>
              </tr>
            );
          })}
          {!shown.length ? (
            <tr>
              <Td
                colSpan={COLS.length + 3}
                className="text-center text-zinc-500"
                data-ncm-empty
              >
                {L.empty}
              </Td>
            </tr>
          ) : null}
        </tbody>
      </Table>

      {filtered.length && rows.length >= MIN_PAGED_ROWS ? (
        <Pager
          kind="ncm"
          range={fill(pager.range, {
            from: current * size + 1,
            to: current * size + shown.length,
            total: filtered.length,
          })}
          size={size}
          onSize={reset}
          prev={current > 0 ? () => setPage(current - 1) : null}
          next={current < pages - 1 ? () => setPage(current + 1) : null}
          labels={pager}
        />
      ) : null}
    </div>
  );
}
