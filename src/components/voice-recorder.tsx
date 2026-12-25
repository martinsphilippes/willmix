"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/db/schema";
import { Button } from "./ui";

/*
 * Gravação de voz do Modo Sugestão (docs/SUGESTOES.md): grava o áudio e, onde
 * o navegador sabe (Chrome, Edge, Safari), escreve no campo o que foi falado.
 */

interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Speech {
  lang: string;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  start(): void;
  stop(): void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Speech;
  webkitSpeechRecognition?: new () => Speech;
};

const SPEECH_LANG: Record<Locale, string> = {
  pt: "pt-BR",
  en: "en-US",
  zh: "zh-CN",
};
const MAX_SECONDS = 180;
const FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];

export interface VoiceLabels {
  start: string;
  stop: string;
  remove: string;
  /** Com {time}. */
  recording: string;
  hint: string;
  denied: string;
  unsupported: string;
}

export function VoiceRecorder({
  locale,
  labels,
  onAudio,
  onText,
  onRecording,
}: {
  locale: Locale;
  labels: VoiceLabels;
  onAudio: (audio: Blob | null) => void;
  /** Mais um trecho falado, já escrito. */
  onText: (text: string) => void;
  onRecording: (recording: boolean) => void;
}) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const finish = useRef<(() => void) | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      finish.current?.();
    };
  }, []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function start() {
    setProblem(null);
    const mime =
      typeof MediaRecorder === "undefined"
        ? undefined
        : FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    if (!mime || !navigator.mediaDevices) {
      setProblem(labels.unsupported);
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (alive.current) setProblem(labels.denied);
      return;
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    // A caixa fechou enquanto o navegador pedia o microfone.
    if (!alive.current) return release();

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      audioBitsPerSecond: 32_000,
    });
    const Recognition =
      (window as SpeechWindow).SpeechRecognition ??
      (window as SpeechWindow).webkitSpeechRecognition;
    let speech: Speech | null = null;
    if (Recognition) {
      try {
        speech = new Recognition();
        speech.lang = SPEECH_LANG[locale];
        speech.continuous = true;
        speech.onresult = (event) => {
          if (!alive.current) return;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal) onText(result[0].transcript.trim());
          }
        };
        speech.start();
      } catch {
        // Sem transcrição: o áudio vale do mesmo jeito.
        speech = null;
      }
    }
    const started = Date.now();
    const tick = window.setInterval(() => {
      const passed = Math.floor((Date.now() - started) / 1000);
      setSeconds(passed);
      if (passed >= MAX_SECONDS) finish.current?.();
    }, 250);
    finish.current = () => {
      finish.current = null;
      window.clearInterval(tick);
      speech?.stop();
      recorder.stop();
    };
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      release();
      if (!alive.current) return;
      const audio = new Blob(chunks, { type: mime.split(";")[0] });
      setSeconds(null);
      onRecording(false);
      onAudio(audio.size ? audio : null);
      setUrl(audio.size ? URL.createObjectURL(audio) : null);
    };
    recorder.start();
    setSeconds(0);
    onRecording(true);
  }

  const time =
    seconds === null
      ? ""
      : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div className="space-y-1.5" data-voice-recorder>
      <div className="flex flex-wrap items-center gap-2">
        {seconds !== null ? (
          <>
            <Button
              variant="danger"
              type="button"
              onClick={() => finish.current?.()}
              data-voice-stop
            >
              {labels.stop}
            </Button>
            <span
              role="status"
              className="flex items-center gap-1.5 text-sm tabular-nums text-red-700"
            >
              <span
                aria-hidden
                className="h-2 w-2 animate-pulse rounded-full bg-red-600"
              />
              {labels.recording.replace("{time}", time)}
            </span>
          </>
        ) : url ? (
          <>
            <audio controls src={url} className="h-9 max-w-full" />
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setUrl(null);
                onAudio(null);
              }}
            >
              {labels.remove}
            </Button>
          </>
        ) : (
          <Button
            variant="secondary"
            type="button"
            onClick={() => void start()}
            data-voice-start
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden
              className="h-4 w-4"
            >
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
            </svg>
            {labels.start}
          </Button>
        )}
      </div>
      <p className={problem ? "text-xs text-red-700" : "text-xs text-zinc-500"}>
        {problem ?? labels.hint}
      </p>
    </div>
  );
}
