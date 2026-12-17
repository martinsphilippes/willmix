import { NextResponse } from "next/server";
import { getStore } from "@/lib/db";
import {
  productGalleryFiles,
  readGalleryToken,
} from "@/lib/services/product-gallery";

export const dynamic = "force-dynamic";

/**
 * Um arquivo das imagens do produto pelo link público (dono, 17/12/2026;
 * src/lib/services/product-gallery.ts): só os arquivos daquele produto
 * naquele pedido, sem login.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/imagens/[token]/[doc]">,
) {
  const { token: raw, doc: docId } = await context.params;
  let token = "";
  try {
    token = decodeURIComponent(raw);
  } catch {
    token = "";
  }
  const found = readGalleryToken(token);
  if (!found) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const gallery = await productGalleryFiles(found.orderId, found.productId);
  const doc = gallery.files.find((f) => f.document.id === docId)?.document;
  if (!doc) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const file = await getStore().streamFile(doc.storageKey);
  if (!file) return NextResponse.json({ error: "missing" }, { status: 404 });
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new NextResponse(file.body, {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      // Isolado como no /api/files; o PDF fica de fora (o leitor do Chrome
      // não abre isolado).
      ...(doc.mime.toLowerCase().startsWith("application/pdf")
        ? {}
        : {
            "Content-Security-Policy":
              "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox",
          }),
      "X-Robots-Tag": "noindex",
    },
  });
}
