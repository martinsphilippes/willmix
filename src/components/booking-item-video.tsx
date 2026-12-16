"use client";

import { useRef, useState, useTransition } from "react";
import { setBookingItemVideoAction } from "@/app/app/actions/booking-lots";
import { cx } from "@/components/ui";
import { DIRECT_MAX_BYTES, uploadDirect } from "./direct-upload";
import { isVideoFile, prepareVideo } from "./video-shrink";

/*
 * Vídeo do item do book (dono, 10/12/2026; docs/BOOKING.md, "Vídeo do
 * item"): na célula Vídeo, "+ Vídeo" escolhe o arquivo, que é reduzido no
 * aparelho quando passa do teto (720p, como no chat), sobe direto ao
 * armazenamento e fica no item. Com vídeo: abrir, trocar e tirar. Na tela da
 * Wellmix e na do parceiro (`side`).
 */

export interface BookingItemVideoLabels {
  add: string;
  open: string;
  replace: string;
  remove: string;
  /** Com {percent}. */
  preparing: string;
  /** Com {percent}. */
  uploading: string;
  notVideo: string;
  tooBig: string;
  /** Com {minutes}. */
  tooLong: string;
  failed: string;
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (all, key: string) =>
    key in values ? String(values[key]) : all,
  );

export function BookingItemVideoCell({
  lotId,
  itemId,
  side,
  videoDocumentId,
  canEdit,
  required,
  labels,
}: {
  lotId: string;
  itemId: string;
  side: "wellmix" | "partner";
  videoDocumentId: string | null;
  canEdit: boolean;
  /** O book exige o vídeo: sem ele, a célula fica destacada. */
  required: boolean;
  labels: BookingItemVideoLabels;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const busy = pending || progress !== null;

  const send = (fields: Record<string, string | File>) =>
    start(async () => {
      const form = new FormData();
      form.set("lotId", lotId);
      form.set("itemId", itemId);
      form.set("side", side);
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      try {
        const result = await setBookingItemVideoAction(form);
        if (!result.ok) setError(result.message);
      } catch {
        setError(labels.failed);
      }
    });

  async function pick(file: File) {
    setError(null);
    if (!isVideoFile(file)) return setError(labels.notVideo);
    let ready = file;
    try {
      setProgress(fill(labels.preparing, { percent: 0 }));
      const prepared = await prepareVideo(file, {
        maxBytes: DIRECT_MAX_BYTES,
        photoButton: false,
        onProgress: (percent) =>
          setProgress(fill(labels.preparing, { percent })),
      });
      if (prepared.status === "reduced") ready = prepared.file;
      else if (prepared.status === "too_long") {
        setProgress(null);
        return setError(
          fill(labels.tooLong, {
            minutes: Math.max(1, Math.floor(prepared.maxDurationSec / 60)),
          }),
        );
      }
      if (ready.size > DIRECT_MAX_BYTES) {
        setProgress(null);
        return setError(labels.tooBig);
      }
      setProgress(fill(labels.uploading, { percent: 0 }));
      const keys = await uploadDirect([ready], (percent) =>
        setProgress(fill(labels.uploading, { percent })),
      );
      setProgress(null);
      send(keys ? { fileKey: keys[0] } : { video: ready });
    } catch {
      setProgress(null);
      setError(labels.failed);
    }
  }

  const chooser = canEdit ? (
    <>
      <input
        ref={input}
        type="file"
        accept="video/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void pick(file);
        }}
        data-booking-item-video-input={itemId}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className={cx(
          "rounded-md border px-2 py-1 text-[11px] font-semibold disabled:opacity-50",
          videoDocumentId
            ? "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
            : "border-brand-300 bg-brand-50 text-brand-800 hover:bg-brand-100",
        )}
        data-booking-item-video-add={itemId}
      >
        {videoDocumentId ? labels.replace : labels.add}
      </button>
    </>
  ) : null;

  return (
    <span
      className={cx(
        "flex w-28 flex-col items-start gap-1",
        required &&
          !videoDocumentId &&
          "rounded-md p-0.5 ring-2 ring-amber-300 ring-offset-1",
      )}
      data-booking-item-video={itemId}
      data-booking-item-video-doc={videoDocumentId ?? ""}
    >
      {videoDocumentId ? (
        <a
          href={`/api/files/${videoDocumentId}`}
          target="_blank"
          rel="noreferrer"
          className="text-[12px] font-semibold text-brand-700 underline"
          data-booking-item-video-open={videoDocumentId}
        >
          ▶ {labels.open}
        </a>
      ) : !canEdit ? (
        <span className="text-zinc-400">—</span>
      ) : null}
      {canEdit ? (
        <span className="flex flex-wrap items-center gap-1">
          {chooser}
          {videoDocumentId ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                send({ remove: "1" });
              }}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
              data-booking-item-video-remove={itemId}
            >
              {labels.remove}
            </button>
          ) : null}
        </span>
      ) : null}
      {progress ? (
        <span
          role="status"
          className="text-[11px] leading-tight text-zinc-500"
          data-booking-item-video-progress
        >
          {progress}
        </span>
      ) : null}
      {error ? (
        <span
          role="alert"
          className="text-[11px] leading-tight text-red-700"
          data-booking-item-video-error
        >
          {error}
        </span>
      ) : null}
    </span>
  );
}
