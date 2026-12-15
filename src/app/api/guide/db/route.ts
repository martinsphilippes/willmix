import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import {
  canUseGuide,
  guideCollectionOf,
  guideDocRef,
  isGuideOwner,
} from "@/lib/guide";
import {
  guideGet,
  guideList,
  guideRemove,
  guideSet,
  guideUpdate,
} from "@/lib/services/guide";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

const data = z.record(z.string(), z.unknown());
const bodySchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("get"), path: z.string().max(200) }),
  z.object({ op: z.literal("set"), path: z.string().max(200), data }),
  z.object({ op: z.literal("update"), path: z.string().max(200), data }),
  z.object({ op: z.literal("delete"), path: z.string().max(200) }),
  z.object({ op: z.literal("list"), collection: z.string().max(40) }),
  z.object({ op: z.literal("add"), collection: z.string().max(40), data }),
]);

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: NO_STORE });
const ok = (value: Record<string, unknown>) =>
  NextResponse.json(value, { headers: NO_STORE });

/*
 * Banco do Guia Wellmix (docs/GUIDE.md), pela ponte da página do Guia
 * (src/lib/guide/shim.ts), como a rota do andamento do Treinamento: a página
 * é estática e não tem Server Action. As lições e a configuração são de
 * todos que usam o Guia (só quem ensina grava); as conversas, de cada login
 * (ninguém lê as de outro).
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("session_expired", 401);
  if (!canUseGuide(user)) return fail("forbidden", 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("invalid_input", 400);
  const body = parsed.data;
  const owner = isGuideOwner(user);
  try {
    if (body.op === "list" || body.op === "add") {
      const collection = guideCollectionOf(body.collection);
      if (!collection) return fail("invalid_input", 400);
      if (body.op === "list") return ok({ rows: await guideList(collection) });
      if (!owner) return fail("forbidden", 403);
      const id =
        Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      await guideSet(collection, id, body.data);
      return ok({ id });
    }
    const ref = guideDocRef(body.path, user.id);
    if (!ref) return fail("invalid_input", 400);
    if (body.op === "get") {
      const value = await guideGet(ref.collection, ref.docId);
      return ok({ exists: value != null, data: value ?? {} });
    }
    if (ref.scope === "shared" && !owner) return fail("forbidden", 403);
    if (body.op === "set") await guideSet(ref.collection, ref.docId, body.data);
    else if (body.op === "update")
      await guideUpdate(ref.collection, ref.docId, body.data);
    else await guideRemove(ref.collection, ref.docId);
    return ok({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    if (message === "too_large") return fail("too_large", 413);
    if (message === "not_found") return fail("not_found", 404);
    console.error("guide db failed", error);
    return fail("upstream_error", 500);
  }
}
