import { ownsUser } from "@/lib/auth/profile-view";
import { NextResponse, after } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore, type User } from "@/lib/db";
import { canAccessDocument } from "@/lib/services/documents";
import { recordAck } from "@/lib/services/acknowledgements";
import { opensInline } from "@/lib/file-kinds";
import { parseByteRange } from "@/lib/http-range";
import {
  recordStepDownloadLater,
  stepContextOfDocument,
} from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/*
 * Quanto tempo o navegador guarda o arquivo. O arquivo nunca muda (versão
 * nova = documento novo). A foto fica 30 dias: quem está longe do servidor
 * (fornecedor na China) não busca de novo em São Paulo a mesma foto a cada
 * hora (dono, 08/12/2026). O resto (PDF, vídeo, planilha) segue com 1 h.
 * "private": só neste navegador, nunca numa CDN.
 */
const PHOTO_CACHE = "private, max-age=2592000, immutable";
const FILE_CACHE = "private, max-age=3600";

/** Foto do produto no trabalho da agência (dono, 23/12/2026). */
async function opensByWork(user: User, id: string, request: Request) {
  const token = new URL(request.url).searchParams.get("work");
  if (!token) return false;
  const { opensWorkFile } =
    await import("@/lib/services/product-work-material");
  return opensWorkFile(user, id, token);
}

/**
 * Download controlado: exige sessão e permissão sobre o documento. Aceita
 * pedido de um pedaço do arquivo ("Range"): o vídeo da conversa só toca no
 * Safari assim, e pular para o meio do vídeo também usa isso.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/files/[id]">,
) {
  const user = await getCurrentUser();
  const { id } = await context.params;
  if (!user) {
    // Link aberto de fora (ex.: o PDF do layout, pelo Sankhya; dono,
    // 02/12/2026): o navegador vai ao login e volta para o arquivo.
    if (
      (request.headers.get("accept") ?? "").includes("text/html") &&
      /^[A-Za-z0-9_-]{1,64}$/.test(id)
    ) {
      const h = request.headers;
      const host = h.get("x-forwarded-host") ?? h.get("host");
      const base = host
        ? `${h.get("x-forwarded-proto") ?? "https"}://${host}`
        : request.url;
      const login = new URL("/login", base);
      login.searchParams.set("next", `/api/files/${id}`);
      return NextResponse.redirect(login);
    }
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const store = getStore();
  const doc = await store.get("documents", id);
  if (
    !doc ||
    (!(await canAccessDocument(user, doc)) &&
      !(await opensByWork(user, doc.id, request)))
  ) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  // Miniatura (?thumb=1): as listas pedem a pequena; sem miniatura, o original.
  if (doc.thumbKey && new URL(request.url).searchParams.get("thumb") === "1") {
    const thumb = await store.streamFile(doc.thumbKey);
    if (thumb)
      return new NextResponse(thumb.body, {
        headers: {
          "Content-Type": thumb.mime || "image/jpeg",
          "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(thumb.name)}`,
          "Cache-Control": PHOTO_CACHE,
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy":
            "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
        },
      });
  }
  const range = parseByteRange(request.headers.get("range"), doc.size);
  if (range === "unsatisfiable")
    return new NextResponse(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${doc.size}` },
    });
  // Em fluxo: arquivos grandes (arte da embalagem) não passam inteiros pela memória.
  const file = await store.streamFile(doc.storageKey, range);
  if (!file) return NextResponse.json({ error: "missing" }, { status: 404 });
  // Trilha: quem abriu o documento e quando ("visualizou" nunca vale como "confirmou").
  // Só documentos do fluxo (pedido/solicitação) e nunca para quem os enviou:
  // miniaturas de sourcing e catálogo não geram ruído. Um vídeo pedido em
  // pedaços conta uma vez (o pedaço do começo).
  if (
    (doc.orderId || doc.requestId) &&
    !ownsUser(user, doc.uploadedByUserId) &&
    (!file.range || file.range.start === 0)
  ) {
    try {
      await recordAck(user, "document", id, "viewed");
    } catch (error) {
      console.error("recordAck(document.viewed) failed", error);
    }
  }
  // 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md): o clique
  // que abre ou baixa o arquivo (nunca a foto mostrada na tela nem o vídeo
  // que toca), de quem não o enviou, no passo da tela de onde veio o clique
  // ou, sem ela, no passo do próprio arquivo. Grava depois de responder.
  if (
    !ownsUser(user, doc.uploadedByUserId) &&
    (!file.range || file.range.start === 0)
  )
    recordStepDownloadLater({
      user,
      request,
      target: `file:${doc.id}`,
      label: doc.name,
      fallback: () => stepContextOfDocument(doc),
    });
  // Artwork pronto (dono, 17/12/2026): o download do Supplier conclui o item
  // "Artwork baixado pelo Supplier" do produto.
  if (
    doc.orderId &&
    doc.requirementId &&
    user.role === "supplier" &&
    (!file.range || file.range.start === 0)
  ) {
    const { noteArtworkDownload } = await import("@/lib/services/art-download");
    after(() => noteArtworkDownload(user, doc.id));
  }
  // Foto e PDF abrem na aba; o resto (SVG inclusive) baixa.
  const inline = opensInline(doc.mime);
  const pdf = doc.mime.toLowerCase().startsWith("application/pdf");
  return new NextResponse(file.body, {
    status: file.range ? 206 : 200,
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
      "Cache-Control": doc.mime.toLowerCase().startsWith("image/")
        ? PHOTO_CACHE
        : FILE_CACHE,
      // O navegador pode pedir só um pedaço (vídeo).
      "Accept-Ranges": "bytes",
      ...(file.range
        ? {
            "Content-Range": `bytes ${file.range.start}-${file.range.end}/${file.size}`,
            "Content-Length": String(file.range.end - file.range.start + 1),
          }
        : {}),
      // O navegador não "adivinha" outro tipo (um texto virar página).
      "X-Content-Type-Options": "nosniff",
      // Aberto na aba, o arquivo fica isolado: nenhum código dele roda como o
      // portal (arquivo enviado por fornecedor, cliente ou parceiro). O PDF
      // fica de fora porque o leitor de PDF do Chrome não abre isolado; o
      // código de um PDF já roda à parte, no próprio leitor.
      ...(pdf
        ? {}
        : {
            "Content-Security-Policy":
              "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox",
          }),
    },
  });
}
