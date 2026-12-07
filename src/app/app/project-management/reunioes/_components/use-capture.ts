"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { transcribeChunkAction } from "@/app/app/actions/meetings";
import type { PmMeetingSegment } from "@/lib/db/schema";
import { CHUNK_SECONDS } from "@/lib/meetings";

/*
 * Captura da reunião no navegador (docs/MEETINGS.md, "Captura"): o áudio da
 * aba do Meet (getDisplayMedia, "Compartilhar áudio da guia") e, se quiser, o
 * microfone de quem conduz, cada um gravado em pedaços de ~12 s. Pedaço em
 * silêncio não sai do navegador; os outros vão para a transcrição no
 * servidor, um por vez por fonte.
 */

export type CaptureSource = "wellmix" | "belgos";
export type CaptureStatus = "idle" | "starting" | "on" | "paused";

/** Volume (RMS) abaixo do qual o pedaço inteiro é silêncio. */
const SILENCE = 0.012;

function pickMime(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  for (const m of options)
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m))
      return m;
  return "";
}

interface Track {
  source: CaptureSource;
  stream: MediaStream;
  analyser: AnalyserNode;
  buffer: Float32Array<ArrayBuffer>;
  peak: number;
  recorder: MediaRecorder | null;
  timer: ReturnType<typeof setTimeout> | null;
  queue: Promise<void>;
}

interface EngineHooks {
  meetingId: string;
  startedAtMs: number;
  onSegment: (segment: PmMeetingSegment | null) => void;
  onError: (code: string) => void;
  onLevels: (levels: Record<CaptureSource, number>) => void;
  onInFlight: (delta: number) => void;
  onEnded: () => void;
}

/** A parte imperativa (gravadores, medidor, fila), fora do React. */
class CaptureEngine {
  tracks: Track[] = [];
  streams: MediaStream[] = [];
  ctx: AudioContext | null = null;
  running = false;
  meterTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(public hooks: EngineHooks) {}

  upload(track: Track, blob: Blob, atSec: number) {
    this.hooks.onInFlight(1);
    track.queue = track.queue.then(async () => {
      try {
        const form = new FormData();
        form.set("id", this.hooks.meetingId);
        form.set("speaker", track.source);
        form.set("atSec", String(Math.max(0, Math.round(atSec))));
        form.set("audio", blob, `chunk.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
        const result = await transcribeChunkAction(form);
        if (result.ok) this.hooks.onSegment(result.value.segment);
        else this.hooks.onError(result.error);
      } catch (error) {
        this.hooks.onError(error instanceof Error ? error.message : "failed");
      } finally {
        this.hooks.onInFlight(-1);
      }
    });
  }

  /** Um pedaço: grava ~12 s, para (o arquivo fica completo) e começa outro. */
  cycle(track: Track) {
    if (!this.running) return;
    const mime = pickMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(
        track.stream,
        mime ? { mimeType: mime, audioBitsPerSecond: 32_000 } : undefined,
      );
    } catch {
      this.hooks.onError("recorder");
      return;
    }
    const parts: Blob[] = [];
    const atSec = (Date.now() - this.hooks.startedAtMs) / 1000;
    track.peak = 0;
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(parts, { type: recorder.mimeType || mime });
      if (track.peak > SILENCE && blob.size > 1500) this.upload(track, blob, atSec);
      track.recorder = null;
      this.cycle(track);
    };
    track.recorder = recorder;
    recorder.start();
    track.timer = setTimeout(() => {
      if (recorder.state !== "inactive") recorder.stop();
    }, CHUNK_SECONDS * 1000);
  }

  meter() {
    const next: Record<CaptureSource, number> = { wellmix: 0, belgos: 0 };
    for (const t of this.tracks) {
      t.analyser.getFloatTimeDomainData(t.buffer);
      let sum = 0;
      for (const v of t.buffer) sum += v * v;
      const rms = Math.sqrt(sum / t.buffer.length);
      if (this.running) t.peak = Math.max(t.peak, rms);
      next[t.source] = Math.min(1, rms * 6);
    }
    this.hooks.onLevels(next);
    this.meterTimer = setTimeout(() => this.meter(), 100);
  }

  stopRecorders() {
    for (const t of this.tracks) {
      if (t.timer) clearTimeout(t.timer);
      t.timer = null;
      if (t.recorder && t.recorder.state !== "inactive") t.recorder.stop();
    }
  }

  addTrack(source: CaptureSource, audio: MediaStreamTrack) {
    const audioCtx = this.ctx ?? new AudioContext();
    this.ctx = audioCtx;
    const stream = new MediaStream([audio]);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    audioCtx.createMediaStreamSource(stream).connect(analyser);
    const track: Track = {
      source,
      stream,
      analyser,
      buffer: new Float32Array(analyser.fftSize),
      peak: 0,
      recorder: null,
      timer: null,
      queue: Promise.resolve(),
    };
    this.tracks.push(track);
    audio.addEventListener("ended", () => {
      if (source === "wellmix") this.hooks.onEnded();
    });
    return track;
  }

  async start(withMic: boolean): Promise<string | null> {
    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 1 },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        // Dicas do Chrome: mostrar as abas primeiro e não oferecer esta.
        preferCurrentTab: false,
        selfBrowserSurface: "exclude",
        surfaceSwitching: "include",
        systemAudio: "include",
      } as DisplayMediaStreamOptions);
    } catch (error) {
      return `denied:${error instanceof Error ? error.message : "?"}`;
    }
    const audio = display.getAudioTracks()[0];
    if (!audio) {
      for (const tr of display.getTracks()) tr.stop();
      return "noAudio";
    }
    this.streams.push(display);
    // Parar o compartilhamento pela barra do Chrome para a captura.
    display.getVideoTracks()[0]?.addEventListener("ended", () => this.hooks.onEnded());
    this.addTrack("wellmix", audio);
    if (withMic) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        this.streams.push(micStream);
        const micTrack = micStream.getAudioTracks()[0];
        if (micTrack) this.addTrack("belgos", micTrack);
      } catch {
        // Sem microfone: segue só com a aba.
      }
    }
    this.running = true;
    for (const t of this.tracks) this.cycle(t);
    this.meter();
    return null;
  }

  get hasMic() {
    return this.tracks.some((t) => t.source === "belgos");
  }

  pause() {
    this.running = false;
    this.stopRecorders();
  }

  resume() {
    if (!this.tracks.length) return false;
    this.running = true;
    for (const t of this.tracks) this.cycle(t);
    return true;
  }

  async drain(ms: number) {
    const all = Promise.all(this.tracks.map((t) => t.queue));
    await Promise.race([all, new Promise((r) => setTimeout(r, ms))]);
  }

  stop() {
    this.running = false;
    this.stopRecorders();
    if (this.meterTimer) clearTimeout(this.meterTimer);
    this.meterTimer = null;
    // Deixa o último pedaço terminar de gravar antes de soltar o áudio.
    const all = this.streams;
    const ctx = this.ctx;
    setTimeout(() => {
      for (const s of all) for (const tr of s.getTracks()) tr.stop();
      void ctx?.close().catch(() => null);
    }, 400);
    this.tracks = [];
    this.streams = [];
    this.ctx = null;
  }
}

export function useMeetingCapture(options: {
  meetingId: string;
  startedAtMs: number;
  onSegment: (segment: PmMeetingSegment | null) => void;
  onError: (code: string) => void;
}) {
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [levels, setLevels] = useState<Record<CaptureSource, number>>({
    wellmix: 0,
    belgos: 0,
  });
  const [inFlight, setInFlight] = useState(0);
  const [hasMic, setHasMic] = useState(false);
  const opts = useRef(options);
  useEffect(() => {
    opts.current = options;
  });
  const engine = useRef<CaptureEngine | null>(null);

  const stop = useCallback(() => {
    engine.current?.stop();
    engine.current = null;
    setLevels({ wellmix: 0, belgos: 0 });
    setStatus("idle");
  }, []);

  const start = useCallback(
    async (withMic: boolean): Promise<string | null> => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getDisplayMedia ||
        typeof MediaRecorder === "undefined"
      )
        return "unsupported";
      setStatus("starting");
      const e = new CaptureEngine({
        meetingId: opts.current.meetingId,
        startedAtMs: opts.current.startedAtMs,
        onSegment: (s) => opts.current.onSegment(s),
        onError: (c) => opts.current.onError(c),
        onLevels: setLevels,
        onInFlight: (d) => setInFlight((n) => Math.max(0, n + d)),
        onEnded: () => stop(),
      });
      const error = await e.start(withMic);
      if (error) {
        setStatus("idle");
        return error;
      }
      engine.current = e;
      setHasMic(e.hasMic);
      setStatus("on");
      return null;
    },
    [stop],
  );

  const pause = useCallback(() => {
    engine.current?.pause();
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (engine.current?.resume()) setStatus("on");
  }, []);

  /** Espera os pedaços que estão indo para a transcrição (no máximo `ms`). */
  const drain = useCallback(async (ms = 15_000) => {
    await engine.current?.drain(ms);
  }, []);

  useEffect(
    () => () => {
      engine.current?.stop();
    },
    [],
  );

  return { status, levels, inFlight, hasMic, start, pause, resume, stop, drain };
}
