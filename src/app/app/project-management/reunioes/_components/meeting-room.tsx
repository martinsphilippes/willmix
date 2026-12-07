"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addItemAction,
  addNoteAction,
  closeMeetingAction,
  decideItemAction,
  discardItemAction,
  editItemAction,
  endMeetingAction,
  extractAction,
  meetingStateAction,
  reopenMeetingAction,
} from "@/app/app/actions/meetings";
import type {
  PmMeeting,
  PmMeetingItem,
  PmMeetingSegment,
} from "@/lib/db/schema";
import {
  clock,
  EXTRACT_EVERY_SECONDS,
  type BoardStory,
  type Decision,
} from "@/lib/meetings";
import { PROJECT_MANAGEMENT_PATH } from "@/lib/project-management";
import { Alert, Button, Input, cx } from "@/components/ui";
import { ItemCard, ItemForm, QuestionCard, type ItemPatch } from "./item-card";
import { fmt, type LabelKey, type MeetingLabels } from "./labels";
import { useMeetingCapture } from "./use-capture";

/*
 * Sala da reunião (docs/MEETINGS.md): captura (só no computador que ouve o
 * Meet), conversa, lista organizada pela IA e dúvidas; depois, a revisão item
 * a item e o resumo. Quem só acompanha (o Well em outro computador) vê tudo
 * se atualizar sozinho a cada poucos segundos.
 */

interface State {
  meeting: PmMeeting;
  items: PmMeetingItem[];
  segments: PmMeetingSegment[];
}

type Filter = "open" | "included" | "rejected" | "later" | "all";

const SECTIONS = ["story", "checklist", "decision", "risk"] as const;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Relógio que anda sozinho (não redesenha a sala inteira a cada segundo). */
function Ticker({ render }: { render: (now: number) => string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <>{render(now)}</>;
}

function LivePill({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-red-700 ring-1 ring-red-200">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
      </span>
      {label}
    </span>
  );
}

function Meter({ level, label }: { level: number; label: string }) {
  const bars = 10;
  const lit = Math.round(level * bars);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600">
      {label}
      <span className="flex h-4 items-end gap-[2px]" aria-hidden>
        {Array.from({ length: bars }, (_, i) => (
          <span
            key={i}
            className={cx(
              "w-[3px] rounded-sm transition-all duration-100",
              i < lit ? (i > 7 ? "bg-red-500" : "bg-emerald-500") : "bg-zinc-200",
            )}
            style={{ height: `${30 + i * 7}%` }}
          />
        ))}
      </span>
    </span>
  );
}

const SPEAKER_STYLE: Record<string, string> = {
  wellmix: "bg-brand-50 text-brand-700",
  belgos: "bg-zinc-100 text-zinc-700",
  text: "bg-sky-50 text-sky-800",
};

export function MeetingRoom({
  initial,
  stories,
  labels: L,
  me,
  names: initialNames,
  canTranscribe,
  aiOff,
  intl,
}: {
  initial: State;
  stories: BoardStory[];
  labels: MeetingLabels;
  me: { id: string; name: string };
  names: Record<string, string>;
  canTranscribe: boolean;
  aiOff: boolean;
  intl: string;
}) {
  const [state, setState] = useState<State>(initial);
  const [names, setNames] = useState(initialNames);
  const [filter, setFilter] = useState<Filter>("open");
  const [adding, setAdding] = useState(false);
  const [withMic, setWithMic] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [organizing, setOrganizing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fresh, setFresh] = useState<Record<string, number>>({});
  const seen = useRef<Map<string, string>>(
    new Map(initial.items.map((i) => [i.id, i.updatedAt])),
  );
  const lastSeq = useRef(
    initial.segments.reduce((m, s) => Math.max(m, s.seq), -1),
  );
  const lastExtract = useRef(0);
  const extracting = useRef(false);
  const feed = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const { meeting, items, segments } = state;
  const startedAtMs = Date.parse(meeting.startedAt ?? meeting.createdAt);
  const storyById = useMemo(
    () => new Map(stories.map((s) => [s.id, s])),
    [stories],
  );

  /** Junta a releitura: trechos novos, itens e a reunião. */
  const merge = useCallback(
    (next: State & { names?: Record<string, string> }) => {
      const now = Date.now();
      const changed: Record<string, number> = {};
      for (const i of next.items) {
        const before = seen.current.get(i.id);
        if (before !== i.updatedAt) {
          if (before !== undefined || seen.current.size) changed[i.id] = now;
          seen.current.set(i.id, i.updatedAt);
        }
      }
      if (Object.keys(changed).length)
        setFresh((f) => ({ ...f, ...changed }));
      if (next.names) setNames((n) => ({ ...n, ...next.names }));
      for (const s of next.segments)
        lastSeq.current = Math.max(lastSeq.current, s.seq);
      setState((prev) => {
        const known = new Set(prev.segments.map((s) => s.id));
        const add = next.segments.filter((s) => !known.has(s.id));
        return {
          meeting: next.meeting,
          items: next.items,
          segments: add.length
            ? [...prev.segments, ...add].sort((a, b) => a.seq - b.seq)
            : prev.segments,
        };
      });
    },
    [],
  );

  const refresh = useCallback(async () => {
    const r = await meetingStateAction({
      id: meeting.id,
      afterSeq: lastSeq.current,
    });
    if (r.ok) merge(r.value);
  }, [meeting.id, merge]);

  // Realce some depois de alguns segundos.
  useEffect(() => {
    const keys = Object.keys(fresh);
    if (!keys.length) return;
    const id = setTimeout(() => {
      const cut = Date.now() - 4000;
      setFresh((f) =>
        Object.fromEntries(Object.entries(f).filter(([, t]) => t > cut)),
      );
    }, 4200);
    return () => clearTimeout(id);
  }, [fresh]);

  const organize = useCallback(
    async (final = false) => {
      if (extracting.current) return;
      extracting.current = true;
      lastExtract.current = Date.now();
      setOrganizing(true);
      try {
        for (let i = 0; i < (final ? 6 : 1); i++) {
          const r = await extractAction({ id: meeting.id, final });
          if (!r.ok || !r.value.ran || r.value.pending === 0) break;
        }
      } finally {
        extracting.current = false;
        setOrganizing(false);
        void refresh();
      }
    },
    [meeting.id, refresh],
  );

  const capture = useMeetingCapture({
    meetingId: meeting.id,
    startedAtMs,
    onSegment: (segment) => {
      if (segment) {
        // A releitura é quem anda o lastSeq (outro trecho pode ter entrado antes).
        setState((prev) =>
          prev.segments.some((s) => s.id === segment.id)
            ? prev
            : {
                ...prev,
                segments: [...prev.segments, segment].sort((a, b) => a.seq - b.seq),
              },
        );
      }
      if (Date.now() - lastExtract.current > EXTRACT_EVERY_SECONDS * 1000)
        void organize();
    },
    onError: (code) => {
      if (code === "transcription_off") setNotice(L["mt.capture.off"]);
      else setNotice(fmt(L["mt.capture.failed"], { error: code }));
    },
  });
  const capturing = capture.status === "on" || capture.status === "paused";

  // Releitura: rápida ao vivo, mais calma depois.
  useEffect(() => {
    const every = meeting.status === "live" ? 3000 : 8000;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, every);
    return () => clearInterval(id);
  }, [meeting.status, refresh]);

  // Ao vivo sem áudio (anotações) ou com trechos parados: a IA passa sozinha.
  useEffect(() => {
    if (meeting.status !== "live") return;
    const id = setInterval(() => {
      const pending = state.segments.some(
        (s) => s.seq > (state.meeting.extractedSeq ?? -1),
      );
      if (
        pending &&
        (capturing || segments.length) &&
        Date.now() - lastExtract.current > EXTRACT_EVERY_SECONDS * 1000
      )
        void organize();
    }, 5000);
    return () => clearInterval(id);
  }, [meeting.status, organize, capturing, segments.length, state]);

  // A transcrição colada que não terminou de organizar termina ao abrir.
  useEffect(() => {
    if (
      meeting.source === "paste" &&
      segments.some((s) => s.seq > (meeting.extractedSeq ?? -1))
    )
      void organize(true);
    // Só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A conversa rola sozinha, a não ser que alguém tenha subido para ler.
  useEffect(() => {
    const el = feed.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [segments.length]);

  const act = useCallback(
    async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
      const r = await fn();
      if (!r.ok) setNotice(fmt(L["mt.error.action"], { error: r.error ?? "?" }));
      await refresh();
    },
    [L, refresh],
  );

  const onEdit = (id: string) => (patch: ItemPatch) =>
    act(() => editItemAction({ id, patch }));
  const onDiscard = (id: string) => (undo?: boolean) =>
    act(() => discardItemAction({ id, undo }));
  const onDecide = (id: string) => (decision: Decision, reason?: string) =>
    act(() => decideItemAction({ id, decision, reason }));

  async function startCapture() {
    setNotice(null);
    const error = await capture.start(withMic);
    if (!error) return;
    if (error === "unsupported") setNotice(L["mt.capture.unsupported"]);
    else if (error === "noAudio") setNotice(L["mt.capture.noAudio"]);
    else
      setNotice(
        fmt(L["mt.capture.denied"], { error: error.replace(/^denied:/, "") }),
      );
  }

  async function endCall() {
    if (!window.confirm(L["mt.endConfirm"])) return;
    if (capturing) {
      capture.pause();
      await sleep(700);
      await capture.drain();
      capture.stop();
    }
    await organize(true);
    await act(() => endMeetingAction({ id: meeting.id }));
    setFilter("open");
  }

  async function closeMeeting() {
    if (!window.confirm(L["mt.closeConfirm"])) return;
    await act(() => closeMeetingAction({ id: meeting.id }));
  }

  const live = items.filter((i) => i.status !== "discarded");
  const discarded = items.filter((i) => i.status === "discarded");
  const questions = live.filter((i) => i.kind === "question");
  const work = live.filter((i) => i.kind !== "question");
  const decided = work.filter((i) => i.status !== "suggested").length;
  const counts: Record<Filter, number> = {
    open: work.filter((i) => i.status === "suggested").length,
    included: work.filter((i) => i.status === "included").length,
    rejected: work.filter((i) => i.status === "rejected").length,
    later: work.filter((i) => i.status === "later").length,
    all: work.length,
  };
  const mode = meeting.status === "live" ? "live" : "review";
  const shown =
    mode === "live" || filter === "all"
      ? work
      : filter === "open"
        ? work.filter((i) => i.status === "suggested")
        : work.filter((i) => i.status === filter);

  const errorText = meeting.lastError
    ? meeting.lastError === "ai_manual" || aiOff
      ? L["mt.error.ai_manual"]
      : fmt(L["mt.error.generic"], { error: meeting.lastError })
    : null;

  return (
    <div className="space-y-3" data-meeting-room={meeting.id} data-meeting-status={meeting.status}>
      {/* Cabeçalho */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 border-l-4 border-brand-600 pl-3">
            <h1 className="truncate text-xl font-bold tracking-tight text-zinc-900">{meeting.title}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              {meeting.status === "live" ? (
                <LivePill label={L["mt.status.live"]} />
              ) : (
                <span
                  className={cx(
                    "rounded-full px-2.5 py-1 font-semibold ring-1 ring-inset",
                    meeting.status === "review"
                      ? "bg-amber-50 text-amber-800 ring-amber-200"
                      : "bg-emerald-50 text-emerald-800 ring-emerald-200",
                  )}
                >
                  {L[`mt.status.${meeting.status}` as LabelKey]}
                </span>
              )}
              {meeting.status === "live" ? (
                <span className="font-mono tabular-nums">
                  <Ticker render={(now) => clock((now - startedAtMs) / 1000)} />
                </span>
              ) : null}
              {organizing ? (
                <span className="font-medium text-brand-700">{L["mt.capture.organizing"]}</span>
              ) : meeting.lastExtractAt ? (
                <Ticker
                  render={(now) =>
                    fmt(L["mt.capture.updated"], {
                      s: Math.max(0, Math.round((now - Date.parse(meeting.lastExtractAt!)) / 1000)),
                    })
                  }
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {meeting.status === "live" ? (
              <>
                <Button variant="secondary" disabled={organizing} onClick={() => void organize()}>
                  {L["mt.organizeNow"]}
                </Button>
                <Button onClick={() => void endCall()} data-meeting-end>
                  {L["mt.end"]}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  onClick={() => void act(() => reopenMeetingAction({ id: meeting.id }))}
                >
                  {L["mt.reopen"]}
                </Button>
                <Link
                  href={`${PROJECT_MANAGEMENT_PATH}/projeto`}
                  className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50"
                >
                  {L["mt.board.open"]}
                </Link>
                <Button onClick={() => void closeMeeting()} data-meeting-close>
                  {L["mt.close"]}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Captura (ao vivo) */}
        {meeting.status === "live" ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-zinc-50 px-3 py-2.5">
            {!canTranscribe ? (
              <span className="text-xs text-zinc-600">{L["mt.capture.off"]}</span>
            ) : !capturing ? (
              <>
                <Button
                  onClick={() => void startCapture()}
                  disabled={capture.status === "starting"}
                  className="bg-red-600 hover:bg-red-700"
                  data-meeting-capture
                >
                  <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-white" />
                  {L["mt.capture.start"]}
                </Button>
                <label className="inline-flex items-center gap-1.5 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    checked={withMic}
                    onChange={(e) => setWithMic(e.target.checked)}
                    className="accent-brand-600"
                  />
                  {L["mt.capture.mic"]}
                </label>
                <span className="text-xs text-zinc-500">
                  {withMic ? L["mt.capture.micHint"] : L["mt.new.liveHint"]}
                </span>
                <span className="basis-full text-xs text-zinc-500">{L["mt.viewer"]}</span>
              </>
            ) : (
              <>
                <span className="text-xs font-semibold text-emerald-700">
                  ● {capture.status === "paused" ? L["mt.capture.pause"] : L["mt.capture.listening"]}
                </span>
                <Meter level={capture.levels.wellmix} label={L["mt.capture.meet"]} />
                {capture.hasMic ? (
                  <Meter level={capture.levels.belgos} label={L["mt.capture.you"]} />
                ) : null}
                {capture.inFlight ? (
                  <span className="text-xs text-zinc-500">{L["mt.capture.transcribing"]}</span>
                ) : null}
                <span className="ml-auto flex gap-2">
                  {capture.status === "paused" ? (
                    <Button variant="secondary" onClick={capture.resume}>
                      {L["mt.capture.resume"]}
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={capture.pause}>
                      {L["mt.capture.pause"]}
                    </Button>
                  )}
                </span>
              </>
            )}
          </div>
        ) : null}

        {/* Revisão: progresso e filtros */}
        {meeting.status !== "live" ? (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${work.length ? (decided / work.length) * 100 : 0}%` }}
                />
              </div>
              <span className="text-xs font-semibold tabular-nums text-zinc-700" data-meeting-progress>
                {fmt(L["mt.review.progress"], { done: decided, total: work.length })}
              </span>
            </div>
            {meeting.status === "review" ? (
              <p className="text-xs text-zinc-500">{L["mt.review.hint"]}</p>
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              {(["open", "included", "rejected", "later", "all"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cx(
                    "rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition",
                    filter === f
                      ? "bg-brand-600 text-white ring-brand-600"
                      : "bg-white text-zinc-700 ring-zinc-200 hover:bg-zinc-50",
                  )}
                  data-meeting-filter={f}
                >
                  {L[`mt.filter.${f}` as LabelKey]} ({counts[f]})
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {notice ? (
        <div className="relative">
          <Alert tone="warning">{notice}</Alert>
          <button
            type="button"
            className="absolute right-2 top-2 text-zinc-500 hover:text-zinc-800"
            onClick={() => setNotice(null)}
            aria-label="×"
          >
            ×
          </button>
        </div>
      ) : null}
      {errorText ? <Alert tone="warning">{errorText}</Alert> : null}

      {/* Resumo (concluída) */}
      {meeting.status === "done" && meeting.summary ? (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm" data-meeting-summary>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-900">{L["mt.summary"]}</h2>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => void act(() => closeMeetingAction({ id: meeting.id }))}
              >
                {L["mt.summary.refresh"]}
              </Button>
              <Button
                onClick={async () => {
                  await navigator.clipboard.writeText(meeting.summary ?? "");
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? `✓ ${L["mt.summary.copied"]}` : L["mt.summary.copy"]}
              </Button>
            </div>
          </div>
          <pre className="whitespace-pre-wrap rounded-lg bg-white p-3 font-sans text-sm leading-relaxed text-zinc-800 ring-1 ring-emerald-100">
            {meeting.summary}
          </pre>
          <p className="mt-2 text-xs text-zinc-500">{L["mt.summary.hint"]}</p>
        </section>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-12">
        {/* Conversa */}
        <section className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm lg:col-span-4">
          <h2 className="border-b border-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-900">
            {L["mt.transcript"]}
          </h2>
          <div
            ref={feed}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
            className="max-h-[32rem] space-y-2 overflow-y-auto px-4 py-3 lg:max-h-[calc(100dvh-16rem)]"
            data-meeting-transcript
          >
            {segments.length ? (
              segments.map((s) => (
                <div key={s.id} className="text-[13px] leading-relaxed text-zinc-800">
                  <span className={cx("mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase", SPEAKER_STYLE[s.speaker])}>
                    {L[`mt.speaker.${s.speaker}` as LabelKey] ?? s.speaker}
                  </span>
                  {s.atSec != null ? (
                    <span className="mr-1 font-mono text-[10px] text-zinc-400">{clock(s.atSec)}</span>
                  ) : null}
                  <span className={cx(s.seq > (meeting.extractedSeq ?? -1) && "text-zinc-500")}>{s.text}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-zinc-400">{L["mt.transcript.empty"]}</p>
            )}
          </div>
          {meeting.status === "live" ? (
            <form
              className="flex gap-2 border-t border-zinc-100 p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const text = String(new FormData(form).get("note") ?? "").trim();
                if (!text) return;
                form.reset();
                await act(() => addNoteAction({ id: meeting.id, text }));
              }}
            >
              <Input dense name="note" placeholder={L["mt.note.placeholder"]} data-meeting-note />
              <Button type="submit" variant="secondary" className="shrink-0">
                {L["mt.note.add"]}
              </Button>
            </form>
          ) : null}
        </section>

        {/* Itens */}
        <section className="space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">{L["mt.items"]}</h2>
            <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setAdding(true)} data-meeting-add>
              {L["mt.item.add"]}
            </Button>
          </div>
          {adding ? (
            <div className="rounded-xl border border-brand-200 bg-white p-3 shadow-sm">
              <ItemForm
                item={{}}
                stories={stories}
                L={L}
                onCancel={() => setAdding(false)}
                onSave={async (fields) => {
                  await act(() => addItemAction({ id: meeting.id, fields }));
                  setAdding(false);
                }}
              />
            </div>
          ) : null}
          {shown.length ? (
            SECTIONS.map((kind) => {
              const list = shown.filter((i) => i.kind === kind);
              if (!list.length) return null;
              return (
                <div key={kind} className="space-y-2" data-meeting-section={kind}>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
                    {L[`mt.section.${kind}` as LabelKey]} · {list.length}
                  </h3>
                  {list.map((item) => (
                    <ItemCard
                      key={`${item.id}:${item.updatedAt}`}
                      item={item}
                      mode={mode}
                      story={item.targetActivityId ? (storyById.get(item.targetActivityId) ?? null) : null}
                      stories={stories}
                      L={L}
                      names={{ ...names, [me.id]: me.name }}
                      intl={intl}
                      fresh={!!fresh[item.id]}
                      onEdit={onEdit(item.id)}
                      onDiscard={onDiscard(item.id)}
                      onDecide={onDecide(item.id)}
                    />
                  ))}
                </div>
              );
            })
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white/60 px-4 py-8 text-center text-sm text-zinc-500">
              {organizing ? L["mt.capture.organizing"] : L["mt.items.empty"]}
            </div>
          )}
          {discarded.length ? (
            <details className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
              <summary className="cursor-pointer font-semibold">
                {fmt(L["mt.discarded"], { n: discarded.length })}
              </summary>
              <ul className="mt-2 space-y-1">
                {discarded.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2">
                    <span className="truncate line-through">{i.title}</span>
                    <button
                      type="button"
                      className="shrink-0 font-semibold text-brand-700 hover:underline"
                      onClick={() => void onDiscard(i.id)(true)}
                    >
                      {L["mt.item.restore"]}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        {/* Dúvidas */}
        <section className="space-y-2 lg:col-span-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            {L["mt.questions"]}
            {questions.filter((q) => !q.answer).length ? (
              <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {questions.filter((q) => !q.answer).length}
              </span>
            ) : null}
          </h2>
          {questions.length ? (
            questions
              .slice()
              .sort((a, b) => Number(!!a.answer) - Number(!!b.answer))
              .map((q) => (
                <QuestionCard
                  key={`${q.id}:${q.updatedAt}`}
                  item={q}
                  L={L}
                  fresh={!!fresh[q.id]}
                  onEdit={onEdit(q.id)}
                  onDiscard={() => onDiscard(q.id)()}
                />
              ))
          ) : (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white/60 px-3 py-4 text-center text-xs text-zinc-500">
              {L["mt.questions.empty"]}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

