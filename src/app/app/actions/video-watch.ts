"use server";

import { z } from "zod";
import { requireUser } from "./helpers";

/*
 * Vídeo do item assistido no Cadastrar produto (dono, 11/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Vídeo do item"): abrir, o sinal do player
 * (tocando ou pausado), o fim e o fechar. As regras ficam em
 * src/lib/video-watch.ts e o banco em src/lib/services/video-watch.ts.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const SECONDS = z
  .number()
  .finite()
  .min(0)
  .max(24 * 3600);

export type VideoWatchActionResult<T> =
  ({ ok: true } & T) | { ok: false; code: string };

async function guarded<T>(
  work: () => Promise<T>,
): Promise<VideoWatchActionResult<T>> {
  try {
    return { ok: true, ...(await work()) };
  } catch (error) {
    const code =
      error instanceof z.ZodError
        ? "invalid_input"
        : error instanceof Error && /^[a-z0-9_]{3,64}$/.test(error.message)
          ? error.message
          : "video_watch_failed";
    if (code === "video_watch_failed") console.error("[video-watch]", error);
    return { ok: false, code };
  }
}

export async function openVideoWatchAction(requestId: string) {
  const user = await requireUser({ consult: true });
  return guarded(async () => {
    const svc = await import("@/lib/services/video-watch");
    return svc.openVideoWatch(user, ID.parse(requestId));
  });
}

export async function beatVideoWatchAction(input: {
  watchId: string;
  state: "playing" | "paused";
  position: number;
  duration: number;
}) {
  const user = await requireUser({ consult: true });
  return guarded(async () => {
    const data = z
      .object({
        watchId: ID,
        state: z.enum(["playing", "paused"]),
        position: SECONDS,
        duration: SECONDS,
      })
      .parse(input);
    const svc = await import("@/lib/services/video-watch");
    return {
      answer: await svc.beatVideoWatch(user, data.watchId, {
        state: data.state,
        position: data.position,
        duration: data.duration,
      }),
    };
  });
}

export async function endVideoWatchAction(input: {
  watchId: string;
  position: number;
  duration: number;
}) {
  const user = await requireUser({ consult: true });
  return guarded(async () => {
    const data = z
      .object({ watchId: ID, position: SECONDS, duration: SECONDS })
      .parse(input);
    const svc = await import("@/lib/services/video-watch");
    return svc.endVideoWatch(user, data.watchId, {
      position: data.position,
      duration: data.duration,
    });
  });
}

export async function closeVideoWatchAction(watchId: string) {
  const user = await requireUser({ consult: true });
  return guarded(async () => {
    const svc = await import("@/lib/services/video-watch");
    return svc.closeVideoWatch(user, ID.parse(watchId));
  });
}
