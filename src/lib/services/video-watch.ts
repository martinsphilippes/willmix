import "server-only";
import { getStore } from "@/lib/db";
import type { SupplierRequest, User, VideoWatch } from "@/lib/db/schema";
import { assertWellmix } from "@/lib/auth/permissions";
import { getSettings } from "@/lib/settings";
import {
  VIDEO_LIVE_STATUSES,
  playingElsewhere,
  videoBeat,
  videoClose,
  videoEnd,
} from "@/lib/video-watch";

/*
 * Vídeo do item assistido no Cadastrar produto (dono, 11/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Vídeo do item"; regras em
 * src/lib/video-watch.ts). Cada abertura do vídeo é uma linha de
 * `video_watches`; o "Cadastrar produto" só sai para quem tem uma em `done`
 * com o vídeo atual do item.
 */

export class VideoWatchError extends Error {}

/** O vídeo do item do book da solicitação (Cadastrar produto), se houver. */
export async function requestVideoDocumentId(
  request: Pick<SupplierRequest, "bookingItemId">,
): Promise<string | null> {
  if (!request.bookingItemId) return null;
  const item = await getStore().get("booking_items", request.bookingItemId);
  return item?.videoDocumentId ?? null;
}

async function idleSeconds(): Promise<number> {
  const s = await getSettings();
  const n = Number(s.videoWatchIdleSeconds);
  return Number.isFinite(n) && n >= 5 ? n : 30;
}

async function ownWatch(user: User, watchId: string): Promise<VideoWatch> {
  const row = await getStore().get("video_watches", watchId);
  if (!row || row.userId !== user.id)
    throw new VideoWatchError("video_watch_not_found");
  return row;
}

/** Já assistiu este vídeo (do começo ao fim, fechado a tempo). */
export async function hasWatchedVideo(
  userId: string,
  documentId: string,
): Promise<boolean> {
  const rows = await getStore().list("video_watches", {
    filter: { userId, documentId, status: "done" },
    limit: 1,
  });
  return rows.length > 0;
}

/** Abre o vídeo do item no Cadastrar produto (ainda sem tocar). */
export async function openVideoWatch(
  user: User,
  requestId: string,
): Promise<{ watchId: string; documentId: string; idleSeconds: number }> {
  assertWellmix(user);
  const store = getStore();
  const request = await store.get("supplier_requests", requestId);
  if (!request) throw new VideoWatchError("video_watch_not_found");
  const documentId = await requestVideoDocumentId(request);
  if (!documentId) throw new VideoWatchError("video_watch_no_video");
  // As aberturas antigas deste login com o mesmo vídeo que ficaram sem
  // fechar (aba fechada) deixam de valer.
  const old = await store.list("video_watches", {
    filter: { userId: user.id, documentId },
  });
  const now = new Date().toISOString();
  for (const row of old)
    if (VIDEO_LIVE_STATUSES.includes(row.status) || row.status === "ended")
      await store.update("video_watches", row.id, {
        status: row.status === "ended" ? "expired" : "closed",
        closedAt: now,
      });
  const row = await store.create("video_watches", {
    userId: user.id,
    documentId,
    subjectId: request.id,
    status: "open",
    position: 0,
    duration: null,
    playedMs: 0,
    lastBeatAt: now,
    pausedAt: null,
    endedAt: null,
    closedAt: null,
  });
  return { watchId: row.id, documentId, idleSeconds: await idleSeconds() };
}

export type VideoBeatAnswer =
  | { status: "ok" }
  | { status: "reset" }
  | { status: "gone" }
  | { status: "busy"; subjectNumber: number | null };

/** O sinal do aparelho (de 5 em 5 segundos e a cada play ou pausa). */
export async function beatVideoWatch(
  user: User,
  watchId: string,
  input: { state: "playing" | "paused"; position: number; duration: number },
): Promise<VideoBeatAnswer> {
  const store = getStore();
  const row = await ownWatch(user, watchId);
  const now = Date.now();
  if (input.state === "playing") {
    // Um vídeo por vez para o login, em qualquer aparelho.
    const mine = await store.list("video_watches", {
      filter: { userId: user.id, status: "playing" },
    });
    const other = playingElsewhere(mine, row.id, now);
    if (other) {
      const subject = other.subjectId
        ? await store.get("supplier_requests", other.subjectId)
        : null;
      return { status: "busy", subjectNumber: subject?.number ?? null };
    }
  }
  const result = videoBeat(row, input, now, await idleSeconds());
  if (result.kind === "gone") return { status: "gone" };
  await store.update("video_watches", row.id, result.patch);
  return { status: result.kind };
}

/** O vídeo chegou ao fim no aparelho. */
export async function endVideoWatch(
  user: User,
  watchId: string,
  input: { position: number; duration: number },
): Promise<{ status: "ended" | "reset" | "gone" }> {
  const row = await ownWatch(user, watchId);
  const result = videoEnd(row, input, Date.now(), await idleSeconds());
  if (result.kind === "gone") return { status: "gone" };
  await getStore().update("video_watches", row.id, result.patch);
  return { status: result.kind === "ok" ? "ended" : "reset" };
}

/** A janela foi fechada (ou o tempo depois do fim acabou). */
export async function closeVideoWatch(
  user: User,
  watchId: string,
): Promise<{ status: "done" | "expired" | "closed" | "gone" }> {
  const row = await ownWatch(user, watchId);
  const patch = videoClose(row, Date.now(), await idleSeconds());
  if (!patch) return { status: "gone" };
  await getStore().update("video_watches", row.id, patch);
  return { status: patch.status as "done" | "expired" | "closed" };
}
