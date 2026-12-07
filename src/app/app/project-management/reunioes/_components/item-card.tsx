"use client";

import { useState, type ReactNode } from "react";
import type { PmMeetingItem } from "@/lib/db/schema";
import {
  BOARD_STATUS_LABEL,
  clock,
  FRENTES,
  ITEM_KINDS,
  PRIORITIES,
  type BoardStory,
  type Decision,
} from "@/lib/meetings";
import { Button, Input, Select, Textarea, cx } from "@/components/ui";
import { fmt, type LabelKey, type MeetingLabels } from "./labels";

/** Cor de cada tipo de item (faixa à esquerda e selo). */
export const KIND_STYLE: Record<string, { bar: string; chip: string }> = {
  story: { bar: "border-l-brand-600", chip: "bg-brand-50 text-brand-700 ring-brand-200" },
  checklist: { bar: "border-l-sky-500", chip: "bg-sky-50 text-sky-800 ring-sky-200" },
  decision: { bar: "border-l-emerald-500", chip: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  risk: { bar: "border-l-amber-500", chip: "bg-amber-50 text-amber-800 ring-amber-200" },
  question: { bar: "border-l-violet-500", chip: "bg-violet-50 text-violet-800 ring-violet-200" },
};

const chip =
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset";

export type ItemPatch = Partial<
  Pick<
    PmMeetingItem,
    | "kind"
    | "title"
    | "detail"
    | "frente"
    | "priority"
    | "dueDate"
    | "targetActivityId"
    | "answer"
  >
>;

export function ItemForm({
  item,
  stories,
  L,
  onSave,
  onCancel,
}: {
  item: Partial<PmMeetingItem>;
  stories: BoardStory[];
  L: MeetingLabels;
  onSave: (patch: ItemPatch) => Promise<void> | void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState(item.kind ?? "story");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-2"
      data-meeting-item-form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "").trim();
        setBusy(true);
        try {
          await onSave({
            kind,
            title: s("title"),
            detail: s("detail") || null,
            frente: s("frente") || null,
            priority: s("priority") || null,
            dueDate: s("dueDate") || null,
            targetActivityId: kind === "checklist" ? s("target") || null : null,
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
        <label className="text-xs font-medium text-zinc-600">
          {L["mt.form.kind"]}
          <Select
            dense
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            name="kind"
          >
            {ITEM_KINDS.map((k) => (
              <option key={k} value={k}>
                {L[`mt.kind.${k}` as LabelKey]}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-xs font-medium text-zinc-600">
          {L["mt.form.title"]}
          <Input dense name="title" required maxLength={300} defaultValue={item.title ?? ""} autoFocus />
        </label>
      </div>
      {kind === "checklist" ? (
        <label className="block text-xs font-medium text-zinc-600">
          {L["mt.form.story"]}
          <Select
            dense
            search
            name="target"
            required
            defaultValue={item.targetActivityId ?? ""}
          >
            <option value="">{L["mt.form.choose"]}</option>
            {stories.map((s) => (
              <option key={s.id} value={s.id}>
                {`${s.id} · ${s.titulo}`}
              </option>
            ))}
          </Select>
        </label>
      ) : null}
      <label className="block text-xs font-medium text-zinc-600">
        {L["mt.form.detail"]}
        <Textarea dense name="detail" rows={3} maxLength={4000} defaultValue={item.detail ?? ""} />
      </label>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs font-medium text-zinc-600">
          {L["mt.form.frente"]}
          <Select dense name="frente" defaultValue={item.frente ?? ""}>
            <option value="">—</option>
            {FRENTES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-xs font-medium text-zinc-600">
          {L["mt.form.priority"]}
          <Select dense name="priority" defaultValue={item.priority ?? "media"}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {L[`mt.priority.${p}` as LabelKey]}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-xs font-medium text-zinc-600">
          {L["mt.form.due"]}
          <Input dense type="date" name="dueDate" defaultValue={item.dueDate ?? ""} />
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {L["mt.form.cancel"]}
        </Button>
        <Button type="submit" disabled={busy} data-meeting-item-save>
          {L["mt.form.save"]}
        </Button>
      </div>
    </form>
  );
}

function boardRefLabel(ref: string | null) {
  if (!ref) return "";
  const [, rest] = ref.split(":");
  return (rest ?? "").split("#")[0] ?? "";
}

export function ItemCard({
  item,
  mode,
  story,
  stories,
  L,
  names,
  intl,
  fresh,
  onEdit,
  onDiscard,
  onDecide,
}: {
  item: PmMeetingItem;
  /** live = durante a call; review = revisão e depois. */
  mode: "live" | "review";
  story: BoardStory | null;
  stories: BoardStory[];
  L: MeetingLabels;
  names: Record<string, string>;
  intl: string;
  /** Acabou de aparecer ou mudar: realce por alguns segundos. */
  fresh: boolean;
  onEdit: (patch: ItemPatch) => Promise<void>;
  onDiscard: (undo?: boolean) => Promise<void>;
  onDecide: (decision: Decision, reason?: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const style = KIND_STYLE[item.kind] ?? KIND_STYLE.story!;
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };
  const decidedLine =
    item.decidedBy && item.decidedAt
      ? fmt(L["mt.decided.by"], {
          name: names[item.decidedBy] ?? "—",
          time: new Date(item.decidedAt).toLocaleTimeString(intl, {
            hour: "2-digit",
            minute: "2-digit",
          }),
        })
      : null;

  let footer: ReactNode = null;
  if (item.status === "included") {
    footer = (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800">
        <span>✓ {fmt(L["mt.decided.included"], { ref: boardRefLabel(item.boardRef) })}</span>
        {decidedLine ? <span className="font-normal text-emerald-700">{decidedLine}</span> : null}
      </div>
    );
  } else if (mode === "live") {
    footer = (
      <div className="flex justify-end gap-1">
        <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(true)}>
          {L["mt.item.edit"]}
        </Button>
        <Button
          variant="ghost"
          className="px-2 py-1 text-xs text-zinc-500"
          disabled={!!busy}
          onClick={() => run("discard", () => onDiscard())}
          data-meeting-discard
        >
          {L["mt.item.discard"]}
        </Button>
      </div>
    );
  } else {
    footer = (
      <div className="space-y-2">
        {item.status === "rejected" || item.status === "later" ? (
          <div
            className={cx(
              "flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs",
              item.status === "rejected" ? "bg-zinc-100 text-zinc-700" : "bg-amber-50 text-amber-800",
            )}
          >
            <span className="font-semibold">
              {item.status === "rejected" ? L["mt.decided.rejected"] : L["mt.decided.later"]}
              {item.status === "rejected" && item.rejectReason ? (
                <span className="font-normal"> · {item.rejectReason}</span>
              ) : null}
            </span>
            {decidedLine ? <span>{decidedLine}</span> : null}
          </div>
        ) : null}
        {rejecting ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const reason = String(new FormData(e.currentTarget).get("reason") ?? "");
              void run("reject", async () => {
                await onDecide("rejected", reason);
                setRejecting(false);
              });
            }}
          >
            <Input dense name="reason" placeholder={L["mt.decide.reason"]} autoFocus maxLength={500} />
            <Button type="submit" variant="danger" disabled={!!busy} data-meeting-reject-confirm>
              {L["mt.decide.confirmReject"]}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>
              {L["mt.form.cancel"]}
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {item.kind !== "question" ? (
              <Button
                className="px-2.5 py-1 text-xs"
                disabled={!!busy}
                onClick={() => run("include", () => onDecide("included"))}
                data-meeting-include
              >
                {busy === "include" ? "…" : `✓ ${L["mt.decide.include"]}`}
              </Button>
            ) : null}
            {item.status !== "rejected" ? (
              <Button
                variant="secondary"
                className="px-2.5 py-1 text-xs"
                disabled={!!busy}
                onClick={() => setRejecting(true)}
                data-meeting-reject
              >
                ✕ {L["mt.decide.reject"]}
              </Button>
            ) : null}
            {item.status !== "later" ? (
              <Button
                variant="secondary"
                className="px-2.5 py-1 text-xs"
                disabled={!!busy}
                onClick={() => run("later", () => onDecide("later"))}
                data-meeting-later
              >
                ⏸ {L["mt.decide.later"]}
              </Button>
            ) : null}
            {item.status !== "suggested" ? (
              <Button
                variant="ghost"
                className="px-2 py-1 text-xs"
                disabled={!!busy}
                onClick={() => run("undo", () => onDecide("suggested"))}
              >
                {L["mt.decide.undo"]}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              className="ml-auto px-2 py-1 text-xs"
              onClick={() => setEditing(true)}
            >
              {L["mt.item.edit"]}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <article
      data-meeting-item={item.id}
      data-meeting-item-status={item.status}
      className={cx(
        "rounded-xl border border-l-4 border-zinc-200/80 bg-white p-3 shadow-sm transition-colors duration-1000",
        style.bar,
        fresh && "bg-amber-50/70 ring-2 ring-amber-200",
        item.status === "rejected" && "opacity-70",
      )}
    >
      {editing ? (
        <ItemForm
          item={item}
          stories={stories}
          L={L}
          onCancel={() => setEditing(false)}
          onSave={async (patch) => {
            await onEdit(patch);
            setEditing(false);
          }}
        />
      ) : (
        <>
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className={cx(chip, style.chip)}>{L[`mt.kind.${item.kind}` as LabelKey]}</span>
            {item.priority === "alta" ? (
              <span className={cx(chip, "bg-red-50 text-red-700 ring-red-200")}>
                ▲ {L["mt.priority.alta"]}
              </span>
            ) : null}
            {item.frente ? (
              <span className={cx(chip, "bg-zinc-50 text-zinc-600 ring-zinc-200")}>{item.frente}</span>
            ) : null}
            {item.dueDate ? (
              <span className={cx(chip, "bg-zinc-50 text-zinc-700 ring-zinc-200")}>
                {L["mt.item.due"]} {item.dueDate.split("-").reverse().join("/")}
              </span>
            ) : null}
            {item.editedBy ? (
              <span className="text-[11px] text-zinc-400">· {L["mt.item.edited"]}</span>
            ) : null}
            {item.atSec != null ? (
              <span className="ml-auto font-mono text-[11px] text-zinc-400">{clock(item.atSec)}</span>
            ) : null}
          </div>
          <h3 className="text-sm font-semibold leading-snug text-zinc-900">{item.title}</h3>
          {item.kind === "checklist" && item.targetActivityId ? (
            <p className="mt-1 text-xs text-sky-800">
              ↳ {L["mt.item.target"]}:{" "}
              <b>
                {item.targetActivityId}
                {story ? ` · ${story.titulo}` : ""}
              </b>
              {story ? (
                <span className="text-sky-600"> ({BOARD_STATUS_LABEL[story.status] ?? story.status})</span>
              ) : null}
            </p>
          ) : null}
          {item.detail ? (
            <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-zinc-700">{item.detail}</p>
          ) : null}
          {item.quote ? (
            <blockquote className="mt-2 border-l-2 border-zinc-200 pl-2 text-xs italic text-zinc-500">
              “{item.quote}”
            </blockquote>
          ) : null}
          {item.kind === "question" && item.answer ? (
            <p className="mt-2 rounded-md bg-violet-50 px-2 py-1 text-xs text-violet-900">
              → {item.answer}
            </p>
          ) : null}
          {footer ? <div className="mt-2.5">{footer}</div> : null}
        </>
      )}
    </article>
  );
}

/** Dúvida: responder ali mesmo, virar pedido ou descartar. */
export function QuestionCard({
  item,
  L,
  fresh,
  onEdit,
  onDiscard,
}: {
  item: PmMeetingItem;
  L: MeetingLabels;
  fresh: boolean;
  onEdit: (patch: ItemPatch) => Promise<void>;
  onDiscard: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <article
      data-meeting-question={item.id}
      className={cx(
        "rounded-xl border border-l-4 border-zinc-200/80 border-l-violet-500 bg-white p-3 shadow-sm transition-colors duration-1000",
        fresh && "bg-amber-50/70 ring-2 ring-amber-200",
      )}
    >
      <h3 className="text-sm font-semibold leading-snug text-zinc-900">{item.title}</h3>
      {item.detail ? <p className="mt-1 text-xs text-zinc-600">{item.detail}</p> : null}
      <form
        className="mt-2 space-y-1.5"
        onSubmit={async (e) => {
          e.preventDefault();
          const answer = String(new FormData(e.currentTarget).get("answer") ?? "").trim();
          setBusy(true);
          try {
            await onEdit({ answer: answer || null });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Textarea
          dense
          name="answer"
          rows={2}
          placeholder={L["mt.questions.answer"]}
          defaultValue={item.answer ?? ""}
          key={item.answer ?? ""}
        />
        <div className="flex flex-wrap gap-1">
          <Button type="submit" variant="secondary" className="px-2 py-1 text-xs" disabled={busy}>
            {L["mt.questions.save"]}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="px-2 py-1 text-xs"
            disabled={busy}
            onClick={() => void onEdit({ kind: "story" })}
          >
            {L["mt.questions.toRequest"]}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="ml-auto px-2 py-1 text-xs text-zinc-500"
            disabled={busy}
            onClick={() => void onDiscard()}
          >
            {L["mt.item.discard"]}
          </Button>
        </div>
      </form>
    </article>
  );
}
