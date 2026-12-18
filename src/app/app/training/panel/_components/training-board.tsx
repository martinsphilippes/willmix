"use client";

import { useEffect, useMemo, useState } from "react";
import { cx } from "@/components/ui";

/*
 * Painel de acompanhamento do treinamento, interativo (dono, 16/12/2026;
 * docs/TRAINING.md, seção 7.11): o retrato geral num gráfico, os cursos em
 * cards, quem precisa de atenção, as pessoas com busca na hora e o detalhe de
 * cada curso num painel lateral com a linha do tempo dos módulos. Os dados
 * chegam prontos do servidor (textos, datas e tempos já formatados); aqui só
 * se filtra, ordena e mostra.
 */

export type BoardStatus = "not_started" | "in_progress" | "passed" | "failed";
const STATUSES: BoardStatus[] = [
  "passed",
  "in_progress",
  "not_started",
  "failed",
];

export interface BoardModule {
  id: string;
  title: string;
  final: boolean;
  watched: number | null;
  practicesDone: number;
  practices: number;
  quizBest: number | null;
  passedAt: string | null;
}

export interface BoardRow {
  key: string;
  userId: string;
  name: string;
  email: string;
  active: boolean;
  company: string;
  roleLabel: string;
  team: boolean;
  course: string;
  courseTitle: string;
  extra: boolean;
  originLabel: string;
  langLabel: string | null;
  status: BoardStatus;
  percent: number;
  modules: number;
  modulesPassed: number;
  modulesWatched: number;
  finalBest: number | null;
  finalAttempts: number;
  quizAverage: number | null;
  activeSeconds: number;
  time: string;
  started: string;
  last: string;
  passed: string;
  /** Para ordenar pela última atividade (ISO; vazio sem atividade). */
  lastAt: string;
  daysToPass: number | null;
  /** Dias sem atividade (só de quem começou). */
  idleDays: number | null;
  opened: boolean;
  moduleLines: BoardModule[];
  attempts: string[];
}

export interface BoardFilter {
  course: string;
  status: string;
  kind: string;
  q: string;
}

type Sort = "last" | "progress" | "name";

const STATUS_COLOR: Record<BoardStatus, string> = {
  passed: "#059669",
  in_progress: "#2563eb",
  not_started: "#d4d4d8",
  failed: "#dc2626",
};
const STATUS_DOT: Record<BoardStatus, string> = {
  passed: "bg-emerald-600",
  in_progress: "bg-blue-600",
  not_started: "bg-zinc-300",
  failed: "bg-red-600",
};
const STATUS_CHIP: Record<BoardStatus, string> = {
  passed: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  in_progress: "bg-blue-50 text-blue-800 ring-blue-200",
  not_started: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  failed: "bg-red-50 text-red-800 ring-red-200",
};

const PAGE = 40;

/** Dias sem atividade, sem limite (dono, 16/12/2026): "hoje", 1 dia, N dias. */
function idleText(L: Record<string, string>, days: number) {
  if (days <= 0) return L.idleToday;
  return days === 1 ? L.idleOne : fill(L.idleFor, { n: days });
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

function countBy(rows: readonly BoardRow[]) {
  const by: Record<BoardStatus, number> = {
    passed: 0,
    in_progress: 0,
    not_started: 0,
    failed: 0,
  };
  for (const r of rows) by[r.status] += 1;
  return by;
}

const avg = (list: number[]) =>
  list.length
    ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10
    : null;

export function TrainingBoard({
  rows,
  courses,
  labels: L,
  initial,
  exportPath,
  teamOnly = false,
}: {
  rows: BoardRow[];
  courses: { id: string; title: string }[];
  labels: Record<string, string>;
  initial: BoardFilter;
  exportPath: string;
  /** Painel do time de uma empresa (fornecedor): sem o filtro Equipe/Parceiros. */
  teamOnly?: boolean;
}) {
  const [filter, setFilter] = useState<BoardFilter>(initial);
  const [sort, setSort] = useState<Sort>("last");
  const [limit, setLimit] = useState(PAGE);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const query = useMemo(
    () =>
      new URLSearchParams(
        Object.entries(filter).filter(([, v]) => !!v) as [string, string][],
      ).toString(),
    [filter],
  );
  // O endereço acompanha os filtros (voltar, compartilhar e o CSV iguais).
  useEffect(() => {
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    window.history.replaceState(window.history.state, "", url);
  }, [query]);

  const set = (patch: Partial<BoardFilter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
  };
  const toggle = (k: "course" | "status" | "kind", v: string) =>
    set({ [k]: filter[k] === v ? "" : v });

  // Quem e a busca valem para tudo; o curso, para o retrato e a lista; a
  // situação, só para a lista.
  const base = useMemo(() => {
    const words = fold(filter.q).split(/\s+/).filter(Boolean);
    return rows.filter((r) => {
      if (filter.kind === "team" && !r.team) return false;
      if (filter.kind === "external" && r.team) return false;
      if (words.length) {
        const hay = fold(`${r.name} ${r.email} ${r.company} ${r.roleLabel}`);
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
  }, [rows, filter.kind, filter.q]);
  const scoped = useMemo(
    () =>
      filter.course ? base.filter((r) => r.course === filter.course) : base,
    [base, filter.course],
  );
  const listed = useMemo(
    () =>
      filter.status ? scoped.filter((r) => r.status === filter.status) : scoped,
    [scoped, filter.status],
  );

  const by = countBy(scoped);
  const total = scoped.length;
  const people = new Set(scoped.map((r) => r.userId)).size;
  const avgFinal = avg(
    scoped.map((r) => r.finalBest).filter((v): v is number => v != null),
  );
  const avgDays = avg(
    scoped.map((r) => r.daysToPass).filter((v): v is number => v != null),
  );
  const started = scoped.filter((r) => r.status !== "not_started");
  const avgMinutes = started.length
    ? Math.round(
        started.reduce((a, r) => a + r.activeSeconds, 0) / started.length / 60,
      )
    : null;

  // Uma linha por pessoa, com os cursos dela que passam nos filtros.
  const persons = useMemo(() => {
    const map = new Map<string, BoardRow[]>();
    for (const r of listed) {
      const list = map.get(r.userId);
      if (list) list.push(r);
      else map.set(r.userId, [r]);
    }
    const groups = [...map.values()];
    const lastOf = (g: BoardRow[]) =>
      g.reduce((m, r) => (r.lastAt > m ? r.lastAt : m), "");
    const pctOf = (g: BoardRow[]) =>
      g.reduce((a, r) => a + r.percent, 0) / g.length;
    groups.sort((a, b) => {
      if (sort === "name") return a[0]!.name.localeCompare(b[0]!.name);
      if (sort === "progress") return pctOf(b) - pctOf(a);
      return (
        lastOf(b).localeCompare(lastOf(a)) ||
        a[0]!.name.localeCompare(b[0]!.name)
      );
    });
    return groups;
  }, [listed, sort]);

  const failed = scoped.filter((r) => r.status === "failed");
  const idle = scoped
    .filter((r) => r.status === "in_progress" && r.idleDays != null)
    .sort((a, b) => (b.idleDays ?? 0) - (a.idleDays ?? 0));
  const notStarted = scoped.filter((r) => r.status === "not_started");

  const open = openKey ? (rows.find((r) => r.key === openKey) ?? null) : null;
  const filtered = !!(
    filter.course ||
    filter.status ||
    filter.kind ||
    filter.q
  );
  const statusLabel = (s: BoardStatus) => L[`status.${s}`] ?? s;

  return (
    <div className="space-y-5" data-training-board>
      {/* Retrato geral */}
      <section className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:p-6">
        <div className="flex items-center gap-5">
          <Donut by={by} total={total} label={L.doneShare} />
          <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
            {STATUSES.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className={cx("size-2.5 rounded-full", STATUS_DOT[s])} />
                <span className="truncate text-zinc-600">
                  {L[`stat.${s}`] ?? statusLabel(s)}
                </span>
                <span className="ml-auto font-semibold tabular-nums text-zinc-900">
                  {by[s]}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label={L.people} value={people} />
          {STATUSES.map((s) => (
            <Tile
              key={s}
              label={L[`stat.${s}`] ?? s}
              value={by[s]}
              dot={STATUS_DOT[s]}
              active={filter.status === s}
              onClick={() => toggle("status", s)}
              data={s}
            />
          ))}
          <Tile
            label={L.avgScore}
            value={avgFinal != null ? `${avgFinal}` : "—"}
          />
          <Tile label={L.avgDays} value={avgDays ?? "—"} />
          <Tile
            label={L.avgTime}
            value={avgMinutes != null ? `${avgMinutes} min` : "—"}
          />
        </div>
      </section>

      {/* Cursos */}
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-900">
          {L.byCourse}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {courses.map((c) => {
            const list = base.filter((r) => r.course === c.id);
            const cb = countBy(list);
            const pct = list.length
              ? Math.round((cb.passed / list.length) * 100)
              : 0;
            const score = avg(
              list
                .map((r) => r.finalBest)
                .filter((v): v is number => v != null),
            );
            const active = filter.course === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle("course", c.id)}
                aria-pressed={active}
                data-training-course-row={c.id}
                className={cx(
                  "group min-w-0 rounded-xl border bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand-600",
                  active
                    ? "border-brand-600 ring-2 ring-brand-600/20"
                    : "border-zinc-200",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold leading-snug text-zinc-900">
                    {c.title}
                  </span>
                  <span className="shrink-0 text-lg font-semibold tabular-nums text-zinc-900">
                    {pct}%
                  </span>
                </div>
                <StackBar by={cb} total={list.length} />
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-600">
                  <span>{fill(L.peopleN, { n: list.length })}</span>
                  <span>
                    {L.avgScoreShort}: {score ?? "—"}
                  </span>
                  {cb.failed ? (
                    <span className="font-medium text-red-700">
                      {cb.failed} {L["stat.failed"]?.toLowerCase()}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Precisa de atenção */}
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-900">
          {L.attention}
        </h2>
        <div className="grid items-start gap-3 md:grid-cols-3">
          <AttentionList
            title={L.attFailed}
            tone="red"
            rows={failed}
            empty={L.attNone}
            more={L.more}
            note={(r) =>
              fill(L.attempts, { n: r.finalAttempts, best: r.finalBest ?? "—" })
            }
            onOpen={setOpenKey}
          />
          <AttentionList
            title={L.attIdle}
            tone="amber"
            rows={idle}
            empty={L.attNone}
            more={L.more}
            note={(r) => idleText(L, r.idleDays ?? 0)}
            onOpen={setOpenKey}
          />
          <AttentionList
            title={L.attNotStarted}
            tone="zinc"
            rows={notStarted}
            empty={L.attNone}
            more={L.more}
            note={(r) => r.courseTitle}
            onOpen={setOpenKey}
          />
        </div>
      </section>

      {/* Pessoas */}
      <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 p-3">
          <h2 className="mr-auto text-sm font-semibold text-zinc-900">
            {L.peopleTitle}{" "}
            <span className="font-normal text-zinc-500">
              ·{" "}
              {fill(L.counts, { people: persons.length, rows: listed.length })}
            </span>
          </h2>
          <a
            href={`${exportPath}${query ? `?${query}` : ""}`}
            className="text-sm font-medium text-brand-700 hover:underline"
            data-training-csv
          >
            {L.csv}
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 p-3">
          <input
            type="search"
            value={filter.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder={L.search}
            aria-label={L.search}
            className="h-9 w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 sm:w-72"
            data-training-search
          />
          {teamOnly ? null : (
            <Chips
              options={[
                { v: "", label: L.all },
                { v: "team", label: L.team },
                { v: "external", label: L.external },
              ]}
              value={filter.kind}
              onChange={(v) => set({ kind: v })}
              name="kind"
            />
          )}
          <label className="ml-auto flex items-center gap-2 text-xs text-zinc-600">
            {L.sort}
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-9 rounded-lg border border-zinc-300 bg-white px-2 text-sm text-zinc-900"
            >
              <option value="last">{L.sortLast}</option>
              <option value="progress">{L.sortProgress}</option>
              <option value="name">{L.sortName}</option>
            </select>
          </label>
        </div>
        {filtered ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-3 py-2 text-xs">
            {filter.course ? (
              <FilterPill
                label={
                  courses.find((c) => c.id === filter.course)?.title ??
                  filter.course
                }
                onClear={() => set({ course: "" })}
              />
            ) : null}
            {filter.status ? (
              <FilterPill
                label={statusLabel(filter.status as BoardStatus)}
                onClear={() => set({ status: "" })}
              />
            ) : null}
            <button
              type="button"
              onClick={() => set({ course: "", status: "", kind: "", q: "" })}
              className="font-medium text-brand-700 hover:underline"
            >
              {L.clear}
            </button>
          </div>
        ) : null}
        {persons.length ? (
          <ul className="divide-y divide-zinc-100">
            {persons.slice(0, limit).map((g) => (
              <PersonRow
                key={g[0]!.userId}
                rows={g}
                L={L}
                statusLabel={statusLabel}
                onOpen={setOpenKey}
                openKey={openKey}
              />
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-zinc-500">{L.empty}</p>
        )}
        {persons.length > limit ? (
          <div className="border-t border-zinc-100 p-3 text-center">
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE)}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              {fill(L.showMore, { n: persons.length - limit })}
            </button>
          </div>
        ) : null}
      </section>

      {open ? (
        <Drawer
          row={open}
          L={L}
          statusLabel={statusLabel}
          onClose={() => setOpenKey(null)}
        />
      ) : null}
    </div>
  );
}

function Donut({
  by,
  total,
  label,
}: {
  by: Record<BoardStatus, number>;
  total: number;
  label: string;
}) {
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const pct = total ? Math.round((by.passed / total) * 100) : 0;
  return (
    <div className="relative size-36 shrink-0" data-training-donut={pct}>
      <svg viewBox="0 0 128 128" className="size-full -rotate-90">
        <circle
          cx="64"
          cy="64"
          r={R}
          fill="none"
          stroke="#f4f4f5"
          strokeWidth="14"
        />
        {total
          ? STATUSES.map((s) => {
              const len = (by[s] / total) * C;
              const el = (
                <circle
                  key={s}
                  cx="64"
                  cy="64"
                  r={R}
                  fill="none"
                  stroke={STATUS_COLOR[s]}
                  strokeWidth="14"
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })
          : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-semibold tabular-nums text-zinc-900">
          {pct}%
        </span>
        <span className="max-w-24 text-[11px] leading-tight text-zinc-500">
          {label}
        </span>
      </div>
    </div>
  );
}

function StackBar({
  by,
  total,
}: {
  by: Record<BoardStatus, number>;
  total: number;
}) {
  return (
    <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
      {total
        ? STATUSES.map((s) =>
            by[s] ? (
              <span
                key={s}
                className={STATUS_DOT[s]}
                style={{ width: `${(by[s] / total) * 100}%` }}
              />
            ) : null,
          )
        : null}
    </div>
  );
}

function Tile({
  label,
  value,
  dot,
  active,
  onClick,
  data,
}: {
  label: string;
  value: string | number;
  dot?: string;
  active?: boolean;
  onClick?: () => void;
  data?: string;
}) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-xs text-zinc-600">
        {dot ? <span className={cx("size-2 rounded-full", dot)} /> : null}
        <span className="truncate">{label}</span>
      </span>
      <span className="mt-1 block text-xl font-semibold tabular-nums text-zinc-900">
        {value}
      </span>
    </>
  );
  const cls = "min-w-0 rounded-xl border px-3 py-2.5 text-left transition";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-training-status-tile={data}
      className={cx(
        cls,
        "hover:border-zinc-400 hover:bg-zinc-50",
        active
          ? "border-brand-600 bg-brand-50/60 ring-2 ring-brand-600/20"
          : "border-zinc-200",
      )}
    >
      {body}
    </button>
  ) : (
    <div className={cx(cls, "border-zinc-200 bg-zinc-50/60")}>{body}</div>
  );
}

function Chips({
  options,
  value,
  onChange,
  name,
}: {
  options: { v: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  name: string;
}) {
  return (
    <div
      className="inline-flex rounded-lg bg-zinc-100 p-0.5"
      role="group"
      data-training-chips={name}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          aria-pressed={value === o.v}
          className={cx(
            "rounded-md px-3 py-1.5 text-xs font-medium transition",
            value === o.v
              ? "bg-white text-zinc-900 shadow-sm"
              : "text-zinc-600 hover:text-zinc-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function FilterPill({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-0.5 pl-2.5 pr-1 font-medium text-brand-800 ring-1 ring-inset ring-brand-200">
      {label}
      <button
        type="button"
        onClick={onClear}
        aria-label="×"
        className="grid size-5 place-items-center rounded-full hover:bg-brand-100"
      >
        ×
      </button>
    </span>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")
  ).toUpperCase();
}

function PersonRow({
  rows,
  L,
  statusLabel,
  onOpen,
  openKey,
}: {
  rows: BoardRow[];
  L: Record<string, string>;
  statusLabel: (s: BoardStatus) => string;
  onOpen: (k: string) => void;
  openKey: string | null;
}) {
  const p = rows[0]!;
  return (
    <li
      className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
      data-training-person={p.email}
    >
      <div className="flex min-w-0 items-center gap-3 sm:w-72 sm:shrink-0">
        <span
          className={cx(
            "grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold",
            p.team ? "bg-brand-100 text-brand-800" : "bg-sky-100 text-sky-800",
          )}
          aria-hidden
        >
          {initials(p.name)}
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-zinc-900">
            {p.name}
            {p.active ? null : (
              <span className="ml-1.5 text-xs font-normal text-zinc-500">
                · {L.inactive}
              </span>
            )}
          </div>
          <div className="truncate text-xs text-zinc-500">{p.email}</div>
          <div className="truncate text-xs text-zinc-500">
            {p.company} · {p.roleLabel}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap gap-2">
        {rows.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => onOpen(r.key)}
            data-training-row={r.key}
            aria-expanded={openKey === r.key}
            className={cx(
              "group w-full min-w-0 rounded-xl border bg-white px-3 py-2 text-left transition hover:border-zinc-400 hover:shadow-sm sm:w-56",
              openKey === r.key
                ? "border-brand-600 ring-2 ring-brand-600/20"
                : "border-zinc-200",
            )}
          >
            <span className="flex items-center gap-2">
              <span
                className={cx(
                  "size-2 shrink-0 rounded-full",
                  STATUS_DOT[r.status],
                )}
              />
              <span className="truncate text-xs font-semibold text-zinc-900">
                {r.courseTitle}
              </span>
              {r.extra ? (
                <span className="ml-auto shrink-0 rounded bg-sky-50 px-1.5 text-[10px] font-medium text-sky-800 ring-1 ring-inset ring-sky-200">
                  {L.extra}
                </span>
              ) : null}
            </span>
            <span className="mt-1.5 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                <span
                  className={cx(
                    "block h-full rounded-full",
                    STATUS_DOT[r.status],
                  )}
                  style={{
                    width: `${Math.max(r.percent, r.status === "not_started" ? 0 : 3)}%`,
                  }}
                />
              </span>
              <span className="text-xs tabular-nums text-zinc-700">
                {r.percent}%
              </span>
            </span>
            <span className="mt-1 flex justify-between gap-2 text-[11px] text-zinc-500">
              <span className="truncate">{statusLabel(r.status)}</span>
              <span className="shrink-0">
                {r.idleDays != null && r.status === "in_progress" ? (
                  <span className="font-medium text-amber-700">
                    {idleText(L, r.idleDays)}
                  </span>
                ) : (
                  r.last
                )}
              </span>
            </span>
          </button>
        ))}
      </div>
    </li>
  );
}

function AttentionList({
  title,
  tone,
  rows,
  empty,
  more,
  note,
  onOpen,
}: {
  title: string;
  tone: "red" | "amber" | "zinc";
  rows: BoardRow[];
  empty: string;
  more: string;
  note: (r: BoardRow) => string;
  onOpen: (k: string) => void;
}) {
  const head = {
    red: "bg-red-50 text-red-800",
    amber: "bg-amber-50 text-amber-800",
    zinc: "bg-zinc-100 text-zinc-700",
  }[tone];
  const shown = rows.slice(0, 5);
  return (
    <div
      className="min-w-0 overflow-hidden rounded-xl border border-zinc-200 bg-white"
      data-training-attention={tone}
    >
      <div
        className={cx(
          "flex items-center justify-between px-3 py-2 text-xs font-semibold",
          head,
        )}
      >
        <span>{title}</span>
        <span className="tabular-nums">{rows.length}</span>
      </div>
      {shown.length ? (
        <ul className="divide-y divide-zinc-100">
          {shown.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => onOpen(r.key)}
                className="flex w-full min-w-0 items-center gap-2 px-3 py-2 text-left hover:bg-zinc-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-zinc-900">
                    {r.name}
                  </span>
                  <span className="block truncate text-xs text-zinc-500">
                    {note(r)}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-zinc-400">›</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-3 py-4 text-sm text-zinc-500">{empty}</p>
      )}
      {rows.length > shown.length ? (
        <p className="border-t border-zinc-100 px-3 py-1.5 text-xs text-zinc-500">
          {fill(more, { n: rows.length - shown.length })}
        </p>
      ) : null}
    </div>
  );
}

function Drawer({
  row: r,
  L,
  statusLabel,
  onClose,
}: {
  row: BoardRow;
  L: Record<string, string>;
  statusLabel: (s: BoardStatus) => string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const facts: [string, string | number][] = [
    [L.colModules, `${r.modulesPassed}/${r.modules}`],
    [L.colWatched, `${r.modulesWatched}/${r.modules}`],
    [L.colFinal, r.finalBest != null ? `${r.finalBest}` : "—"],
    [L.colAttempts, r.finalAttempts],
    [L.colQuizAvg, r.quizAverage ?? "—"],
    [L.colTime, r.time],
    [L.colStarted, r.started],
    [L.colLast, r.last],
    [L.colPassed, r.passed],
    [L.colDays, r.daysToPass ?? "—"],
  ];
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={r.courseTitle}
    >
      <button
        type="button"
        aria-label={L.close}
        onClick={onClose}
        className="absolute inset-0 bg-zinc-900/30"
      />
      <aside
        className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl"
        data-training-detail={r.key}
      >
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-zinc-500">
                {r.name} · {r.email}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-zinc-900">
                {r.courseTitle}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={cx(
                    "rounded-full px-2 py-0.5 font-medium ring-1 ring-inset",
                    STATUS_CHIP[r.status],
                  )}
                >
                  {statusLabel(r.status)}
                </span>
                <span className="text-zinc-500">{r.originLabel}</span>
                {r.langLabel ? (
                  <span className="text-zinc-500">· {r.langLabel}</span>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {L.close}
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
              <span
                className={cx(
                  "block h-full rounded-full",
                  STATUS_DOT[r.status],
                )}
                style={{ width: `${r.percent}%` }}
              />
            </span>
            <span className="text-sm font-semibold tabular-nums text-zinc-900">
              {r.percent}%
            </span>
          </div>
        </header>
        <div className="space-y-6 px-5 py-5">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-lg bg-zinc-50 px-3 py-2">
                <dt className="truncate text-[11px] text-zinc-500">{k}</dt>
                <dd className="text-sm font-semibold tabular-nums text-zinc-900">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          {r.opened ? (
            <section>
              <h3 className="mb-3 text-sm font-semibold text-zinc-900">
                {L.timeline}
              </h3>
              <ol className="relative space-y-3 border-l-2 border-zinc-100 pl-5">
                {r.moduleLines.map((m) => {
                  const done = !!m.passedAt;
                  const lost = m.final && r.status === "failed";
                  const startedM =
                    (m.watched ?? 0) > 0 ||
                    m.practicesDone > 0 ||
                    m.quizBest != null;
                  return (
                    <li
                      key={m.id}
                      className="relative"
                      data-training-module={m.id}
                    >
                      <span
                        className={cx(
                          "absolute -left-[1.72rem] top-1 grid size-4 place-items-center rounded-full ring-4 ring-white",
                          done
                            ? "bg-emerald-600"
                            : lost
                              ? "bg-red-600"
                              : startedM
                                ? "bg-blue-600"
                                : "bg-zinc-300",
                        )}
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span
                          className={cx(
                            "text-sm",
                            m.final
                              ? "font-semibold text-zinc-900"
                              : "font-medium text-zinc-800",
                          )}
                        >
                          {m.title}
                        </span>
                        <span className="text-xs text-zinc-500">
                          {done
                            ? `${L.passedOn} ${m.passedAt}`
                            : lost
                              ? statusLabel("failed")
                              : startedM
                                ? L.moduleStarted
                                : L.moduleTodo}
                        </span>
                      </div>
                      {m.final ? null : (
                        <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px] text-zinc-600">
                          <span className="min-w-0">
                            {L.video}
                            <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-zinc-100">
                              <span
                                className={cx(
                                  "block h-full rounded-full",
                                  (m.watched ?? 0) >= 90
                                    ? "bg-emerald-600"
                                    : "bg-blue-500",
                                )}
                                style={{ width: `${m.watched ?? 0}%` }}
                              />
                            </span>
                            <span className="tabular-nums">
                              {m.watched != null ? `${m.watched}%` : "—"}
                            </span>
                          </span>
                          <span>
                            {L.practice}
                            <span className="block text-sm font-semibold tabular-nums text-zinc-900">
                              {m.practices
                                ? `${m.practicesDone}/${m.practices}`
                                : "—"}
                            </span>
                          </span>
                          <span>
                            {L.quiz}
                            <span className="block text-sm font-semibold tabular-nums text-zinc-900">
                              {m.quizBest ?? "—"}
                            </span>
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : (
            <p className="rounded-lg bg-zinc-50 px-3 py-4 text-sm text-zinc-600">
              {L.notOpened}
            </p>
          )}
          {r.attempts.length ? (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-zinc-900">
                {L.attemptsTitle}
              </h3>
              <ul className="space-y-1.5">
                {r.attempts.map((a, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-700"
                  >
                    {a}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
