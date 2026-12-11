/*
 * Vídeo do item assistido no Cadastrar produto (dono, 11/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Vídeo do item"). As regras, sem banco:
 *
 * 1. O vídeo abre num player só com play e pausa (sem avançar).
 * 2. Conta como assistido só o vídeo tocado do começo ao fim: o servidor
 *    soma o tempo tocando entre os sinais do aparelho (`playedMs`) e confere
 *    com a duração no fim.
 * 3. Terminado, a janela precisa ser fechada em até X segundos (Configurações,
 *    `videoWatchIdleSeconds`); aberta por mais tempo, não conta (quem deu o
 *    play e saiu do computador). A pausa (e o silêncio do aparelho, como o
 *    computador dormindo) por mais de X segundos também volta ao início
 *    (dono, 11/12/2026).
 * 4. Um login não toca dois vídeos ao mesmo tempo, nem em outro computador:
 *    o novo não começa enquanto o outro mandar sinal (dono, 11/12/2026).
 */
import type { VideoWatch, VideoWatchStatus } from "@/lib/db/schema";

/** De quanto em quanto tempo o aparelho manda o sinal (ms). */
export const VIDEO_BEAT_MS = 5_000;
/** Sem sinal por este tempo, o outro vídeo do login já não trava (ms). */
export const VIDEO_LOCK_TTL_MS = 20_000;
/** O maior pedaço de tempo tocando contado de um sinal ao outro (ms). */
export const VIDEO_BEAT_MAX_MS = 15_000;

/** Ainda aberto (não terminou nem fechou). */
export const VIDEO_LIVE_STATUSES: readonly VideoWatchStatus[] = [
  "open",
  "playing",
  "paused",
];

export type VideoWatchPatch = Partial<
  Pick<
    VideoWatch,
    | "status"
    | "position"
    | "duration"
    | "playedMs"
    | "lastBeatAt"
    | "pausedAt"
    | "endedAt"
    | "closedAt"
  >
>;

export type VideoBeatResult =
  | { kind: "ok"; patch: VideoWatchPatch }
  | { kind: "reset"; patch: VideoWatchPatch }
  | { kind: "gone" };

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** Volta ao início: o que foi tocado deixa de contar. */
function resetPatch(now: string): VideoWatchPatch {
  return {
    status: "open",
    position: 0,
    playedMs: 0,
    pausedAt: null,
    lastBeatAt: now,
  };
}

/** Tempo tocando desde o último sinal, com o teto de um sinal perdido. */
function playedSince(row: VideoWatch, nowMs: number): number {
  if (row.status !== "playing") return 0;
  const last = ms(row.lastBeatAt);
  if (!Number.isFinite(last)) return 0;
  return Math.max(0, Math.min(nowMs - last, VIDEO_BEAT_MAX_MS));
}

/**
 * Pausado (ou sem sinal) por mais do que o limite: volta ao início.
 */
export function idleExpired(
  row: VideoWatch,
  nowMs: number,
  idleSeconds: number,
): boolean {
  const limit = idleSeconds * 1000;
  if (row.status === "paused") {
    const since = ms(row.pausedAt ?? row.lastBeatAt);
    return Number.isFinite(since) && nowMs - since > limit;
  }
  if (row.status === "playing") {
    const since = ms(row.lastBeatAt);
    return Number.isFinite(since) && nowMs - since > limit;
  }
  return false;
}

/** O sinal do aparelho: tocando ou pausado, onde está e a duração. */
export function videoBeat(
  row: VideoWatch,
  input: { state: "playing" | "paused"; position: number; duration: number },
  nowMs: number,
  idleSeconds: number,
): VideoBeatResult {
  if (!VIDEO_LIVE_STATUSES.includes(row.status)) return { kind: "gone" };
  const now = new Date(nowMs).toISOString();
  if (idleExpired(row, nowMs, idleSeconds))
    return { kind: "reset", patch: resetPatch(now) };
  const played = (row.playedMs ?? 0) + playedSince(row, nowMs);
  const duration =
    Number.isFinite(input.duration) && input.duration > 0
      ? input.duration
      : row.duration;
  if (input.state === "playing")
    return {
      kind: "ok",
      patch: {
        status: "playing",
        position: input.position,
        duration,
        playedMs: played,
        lastBeatAt: now,
        pausedAt: null,
      },
    };
  return {
    kind: "ok",
    patch: {
      status: "paused",
      position: input.position,
      duration,
      playedMs: played,
      lastBeatAt: now,
      pausedAt: row.status === "paused" ? (row.pausedAt ?? now) : now,
    },
  };
}

/**
 * Tempo tocando que basta para o fim valer: a duração inteira, menos a
 * folga de um sinal (o aparelho manda de 5 em 5 segundos) e 10% para o
 * relógio e a carga do vídeo.
 */
export function enoughPlayed(playedMs: number, durationSeconds: number) {
  const need = durationSeconds * 1000;
  return playedMs >= Math.min(need * 0.9, need - VIDEO_BEAT_MS);
}

/** O vídeo chegou ao fim no aparelho. */
export function videoEnd(
  row: VideoWatch,
  input: { position: number; duration: number },
  nowMs: number,
  idleSeconds: number,
): VideoBeatResult {
  // Pausado também: o player pausa sozinho no fim, às vezes antes do aviso.
  if (row.status !== "playing" && row.status !== "paused")
    return { kind: "gone" };
  const now = new Date(nowMs).toISOString();
  if (idleExpired(row, nowMs, idleSeconds))
    return { kind: "reset", patch: resetPatch(now) };
  const duration =
    Number.isFinite(input.duration) && input.duration > 0
      ? input.duration
      : (row.duration ?? 0);
  const played = (row.playedMs ?? 0) + playedSince(row, nowMs);
  const atEnd = duration > 0 && input.position >= duration - 1.5;
  if (!atEnd || !enoughPlayed(played, duration))
    return { kind: "reset", patch: resetPatch(now) };
  return {
    kind: "ok",
    patch: {
      status: "ended",
      position: duration,
      duration,
      playedMs: played,
      lastBeatAt: now,
      endedAt: now,
    },
  };
}

/**
 * A janela foi fechada: terminado e fechado a tempo, assistido (`done`);
 * terminado e aberto demais, não conta (`expired`); antes do fim, `closed`.
 */
export function videoClose(
  row: VideoWatch,
  nowMs: number,
  idleSeconds: number,
): VideoWatchPatch | null {
  const now = new Date(nowMs).toISOString();
  if (row.status === "ended") {
    const ended = ms(row.endedAt);
    const inTime =
      Number.isFinite(ended) && nowMs - ended <= idleSeconds * 1000;
    return { status: inTime ? "done" : "expired", closedAt: now };
  }
  if (VIDEO_LIVE_STATUSES.includes(row.status))
    return { status: "closed", closedAt: now };
  return null;
}

/** Outro vídeo do mesmo login tocando agora (sinal recente). */
export function playingElsewhere(
  rows: VideoWatch[],
  watchId: string,
  nowMs: number,
): VideoWatch | null {
  return (
    rows.find(
      (r) =>
        r.id !== watchId &&
        r.status === "playing" &&
        nowMs - ms(r.lastBeatAt) <= VIDEO_LOCK_TTL_MS,
    ) ?? null
  );
}
