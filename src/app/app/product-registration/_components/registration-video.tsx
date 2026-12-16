"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  beatVideoWatchAction,
  closeVideoWatchAction,
  endVideoWatchAction,
  openVideoWatchAction,
} from "@/app/app/actions/video-watch";
import { cx } from "@/components/ui";
import { VIDEO_BEAT_MS } from "@/lib/video-watch";

/*
 * Vídeo do item no Cadastrar produto (dono, 11/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Vídeo do item"): ao lado da arte, abre num
 * modal com o player só de play e pausa (sem avançar, sem velocidade). O
 * servidor conta o tempo tocando (sinal de 5 em 5 segundos), volta ao início
 * depois de X segundos pausado, não deixa o login tocar dois vídeos ao mesmo
 * tempo e só dá o vídeo como assistido se a janela for fechada até X
 * segundos depois do fim.
 */

export interface RegistrationVideoLabels {
  title: string;
  watched: string;
  toWatch: string;
  optional: string;
  open: string;
  play: string;
  pause: string;
  close: string;
  again: string;
  loading: string;
  ended: string;
  done: string;
  expired: string;
  reset: string;
  busy: string;
  busyOther: string;
  hidden: string;
  failed: string;
}

type Phase =
  "loading" | "ready" | "playing" | "paused" | "ended" | "expired" | "error";

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function RegistrationVideo({
  requestId,
  documentId,
  watched: initialWatched,
  required,
  labels,
}: {
  requestId: string;
  documentId: string;
  watched: boolean;
  /** Quem cadastra (o GP só consultando assiste sem exigência). */
  required: boolean;
  labels: RegistrationVideoLabels;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [watchedHere, setWatched] = useState(false);
  const watched = initialWatched || watchedHere;
  return (
    <figure className="shrink-0" data-registration-video>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cx(
          "flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border bg-zinc-900 text-white hover:bg-zinc-800",
          required && !watched
            ? "border-amber-400 ring-2 ring-amber-300"
            : "border-zinc-300",
        )}
        aria-label={labels.open}
        data-registration-video-open
      >
        <span className="text-2xl" aria-hidden>
          ▶
        </span>
        <span className="text-[11px]">{labels.open}</span>
      </button>
      <figcaption className="mt-1 text-center text-xs text-zinc-600">
        {labels.title}
        <span
          className={cx(
            "mt-0.5 block text-[11px] font-medium",
            watched
              ? "text-emerald-700"
              : required
                ? "text-amber-700"
                : "text-zinc-500",
          )}
          data-registration-video-state={watched ? "watched" : "pending"}
        >
          {watched
            ? labels.watched
            : required
              ? labels.toWatch
              : labels.optional}
        </span>
      </figcaption>
      {open ? (
        <VideoModal
          requestId={requestId}
          documentId={documentId}
          labels={labels}
          onClose={(done) => {
            setOpen(false);
            if (done) {
              setWatched(true);
              router.refresh();
            }
          }}
        />
      ) : null}
    </figure>
  );
}

function VideoModal({
  requestId,
  documentId,
  labels,
  onClose,
}: {
  requestId: string;
  documentId: string;
  labels: RegistrationVideoLabels;
  onClose: (done: boolean) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const watchId = useRef<string | null>(null);
  const idle = useRef(30);
  const lastTime = useRef(0);
  const endTimer = useRef<number | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [time, setTime] = useState({ at: 0, total: 0 });

  const state = useCallback((): "playing" | "paused" => {
    const v = video.current;
    return v && !v.paused && !v.ended ? "playing" : "paused";
  }, []);

  const toStart = useCallback((text: string | null) => {
    const v = video.current;
    if (v) {
      v.pause();
      v.currentTime = 0;
    }
    lastTime.current = 0;
    setPhase("ready");
    setMessage(text);
  }, []);

  // A abertura devolvida pelo servidor: começa do início.
  const opened = useCallback(
    (res: Awaited<ReturnType<typeof openVideoWatchAction>>) => {
      if (!res.ok) {
        setPhase("error");
        setMessage(labels.failed);
        return;
      }
      watchId.current = res.watchId;
      idle.current = res.idleSeconds;
      toStart(null);
    },
    [labels.failed, toStart],
  );

  // "Assistir de novo": uma abertura nova.
  const start = async () => {
    setPhase("loading");
    setMessage(null);
    if (endTimer.current) window.clearTimeout(endTimer.current);
    opened(await openVideoWatchAction(requestId));
  };

  useEffect(() => {
    let alive = true;
    void openVideoWatchAction(requestId).then((res) => {
      if (alive) opened(res);
    });
    return () => {
      alive = false;
    };
  }, [requestId, opened]);

  const beat = useCallback(
    async (wanted: "playing" | "paused") => {
      const id = watchId.current;
      const v = video.current;
      if (!id || !v) return null;
      const res = await beatVideoWatchAction({
        watchId: id,
        state: wanted,
        position: v.currentTime || 0,
        duration: Number.isFinite(v.duration) ? v.duration : 0,
      });
      if (!res.ok) return null;
      const answer = res.answer;
      if (answer.status === "reset")
        toStart(fill(labels.reset, { s: idle.current }));
      else if (answer.status === "busy") {
        v.pause();
        setPhase("paused");
        setMessage(
          answer.subjectNumber
            ? fill(labels.busyOther, { n: answer.subjectNumber })
            : labels.busy,
        );
      }
      return answer.status;
    },
    [labels.reset, labels.busy, labels.busyOther, toStart],
  );

  // O sinal de 5 em 5 segundos, tocando ou pausado.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (phase === "playing" || phase === "paused") void beat(state());
    }, VIDEO_BEAT_MS);
    return () => window.clearInterval(timer);
  }, [phase, beat, state]);

  // Trocou de aba ou minimizou: pausa (dono, 11/12/2026).
  useEffect(() => {
    const onHide = () => {
      const v = video.current;
      if (document.hidden && v && !v.paused && !v.ended) {
        v.pause();
        setPhase("paused");
        setMessage(labels.hidden);
        void beat("paused");
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [beat, labels.hidden]);

  const play = async () => {
    const v = video.current;
    if (!v) return;
    setMessage(null);
    // Toca já no toque (o iPad só deixa tocar dentro do gesto) e confere
    // com o servidor logo em seguida: outro vídeo tocando pausa este.
    try {
      await v.play();
    } catch {
      setPhase("paused");
      return;
    }
    setPhase("playing");
    const answer = await beat("playing");
    if (answer !== "ok" && answer !== "reset" && answer !== "busy") {
      v.pause();
      setPhase("paused");
    }
  };

  const pause = () => {
    const v = video.current;
    if (!v) return;
    v.pause();
    setPhase("paused");
    void beat("paused");
  };

  const finish = async () => {
    const id = watchId.current;
    const v = video.current;
    if (!id || !v) return;
    const res = await endVideoWatchAction({
      watchId: id,
      position: v.currentTime || 0,
      duration: Number.isFinite(v.duration) ? v.duration : 0,
    });
    if (!res.ok || res.status !== "ended") {
      toStart(fill(labels.reset, { s: idle.current }));
      return;
    }
    setPhase("ended");
    setMessage(fill(labels.ended, { s: idle.current }));
    // Aberto mais do que o limite depois do fim: não conta.
    endTimer.current = window.setTimeout(async () => {
      if (watchId.current === id) {
        await closeVideoWatchAction(id);
        watchId.current = null;
      }
      setPhase("expired");
      setMessage(fill(labels.expired, { s: idle.current }));
    }, idle.current * 1000);
  };

  const close = async () => {
    if (endTimer.current) window.clearTimeout(endTimer.current);
    video.current?.pause();
    const id = watchId.current;
    watchId.current = null;
    let done = false;
    if (id) {
      const res = await closeVideoWatchAction(id);
      done = res.ok && res.status === "done";
    }
    onClose(done);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(
    () => () => {
      if (endTimer.current) window.clearTimeout(endTimer.current);
    },
    [],
  );

  const percent = time.total ? Math.min(100, (time.at / time.total) * 100) : 0;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
      data-registration-video-modal
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white p-4 shadow-xl">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-900">
            {labels.title}
          </h2>
          <button
            type="button"
            onClick={() => void close()}
            className="rounded-lg border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
            data-registration-video-close
          >
            {labels.close}
          </button>
        </div>
        <video
          ref={video}
          src={`/api/files/${documentId}`}
          preload="auto"
          playsInline
          disablePictureInPicture
          controlsList="nodownload noplaybackrate noremoteplayback nofullscreen"
          onContextMenu={(e) => e.preventDefault()}
          className="max-h-[65vh] w-full rounded-lg bg-black"
          onLoadedMetadata={(e) =>
            setTime({ at: 0, total: e.currentTarget.duration || 0 })
          }
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            lastTime.current = v.currentTime;
            setTime({ at: v.currentTime, total: v.duration || 0 });
          }}
          // Sem avançar nem mudar a velocidade (nem pelo teclado do aparelho).
          onSeeking={(e) => {
            const v = e.currentTarget;
            if (Math.abs(v.currentTime - lastTime.current) > 0.5)
              v.currentTime = lastTime.current;
          }}
          onRateChange={(e) => {
            if (e.currentTarget.playbackRate !== 1)
              e.currentTarget.playbackRate = 1;
          }}
          onPause={(e) => {
            // No fim o player pausa sozinho: quem conta é o "ended".
            if (e.currentTarget.ended) return;
            if (phase === "playing") {
              setPhase("paused");
              void beat("paused");
            }
          }}
          onEnded={() => void finish()}
          data-registration-video-player
        />
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded bg-zinc-200"
          aria-hidden
        >
          <div
            className="h-full bg-zinc-700"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {phase === "playing" ? (
            <button
              type="button"
              onClick={pause}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-sm text-white hover:bg-zinc-700"
              data-registration-video-pause
            >
              {labels.pause}
            </button>
          ) : phase === "ready" || phase === "paused" ? (
            <button
              type="button"
              onClick={() => void play()}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-sm text-white hover:bg-zinc-700"
              data-registration-video-play
            >
              {labels.play}
            </button>
          ) : phase === "expired" || phase === "error" ? (
            <button
              type="button"
              onClick={() => void start()}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50"
              data-registration-video-again
            >
              {labels.again}
            </button>
          ) : phase === "loading" ? (
            <span className="text-sm text-zinc-500">{labels.loading}</span>
          ) : null}
          <span className="text-xs tabular-nums text-zinc-600">
            {clock(time.at)} / {clock(time.total)}
          </span>
        </div>
        {message ? (
          <p
            className={cx(
              "mt-2 text-sm",
              phase === "ended" ? "text-emerald-700" : "text-amber-800",
            )}
            data-registration-video-message={phase}
          >
            {message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
