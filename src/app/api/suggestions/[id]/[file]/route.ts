import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { parseByteRange } from "@/lib/http-range";

export const dynamic = "force-dynamic";

/**
 * As fotos e a voz de uma sugestão (docs/SUGESTOES.md): só o administrador,
 * porque a foto mostra a tela como quem sugeriu a via. A voz aceita pedido de
 * um pedaço ("Range"), sem o que o Safari não toca.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/suggestions/[id]/[file]">,
) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, file: kind } = await context.params;
  const store = getStore();
  const row = isAdmin(user) ? await store.get("suggestions", id) : null;
  const key =
    kind === "element"
      ? row?.elementPhotoKey
      : kind === "page"
        ? row?.pagePhotoKey
        : kind === "audio"
          ? row?.audioKey
          : null;
  const stat = key ? await store.statFile(key) : null;
  if (!row || !key || !stat)
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const range = parseByteRange(request.headers.get("range"), stat.size);
  if (range === "unsatisfiable")
    return new NextResponse(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${stat.size}` },
    });
  const file = await store.streamFile(key, range);
  if (!file) return NextResponse.json({ error: "missing" }, { status: 404 });
  return new NextResponse(file.body, {
    status: file.range ? 206 : 200,
    headers: {
      "Content-Type":
        kind === "audio" ? (row.audioMime ?? "audio/webm") : "image/jpeg",
      "Cache-Control": "private, max-age=2592000, immutable",
      "Accept-Ranges": "bytes",
      ...(file.range
        ? {
            "Content-Range": `bytes ${file.range.start}-${file.range.end}/${file.size}`,
            "Content-Length": String(file.range.end - file.range.start + 1),
          }
        : {}),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
