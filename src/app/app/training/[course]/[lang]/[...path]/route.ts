import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { fetchTrainingFile } from "@/lib/services/training-files";
import {
  canSeeTrainingPreview,
  trainingMime,
  trainingObjectPath,
} from "@/lib/training";

export const dynamic = "force-dynamic";

/**
 * Arquivos do player de treinamento (docs/TRAINING.md, seção 5): a página,
 * os dados, os quadros da prática e os vídeos, lidos do bucket privado
 * `training`. Em prévia, só para os administradores e os logins do Well; os
 * outros veem "não encontrado", como se o arquivo não existisse.
 */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/app/training/[course]/[lang]/[...path]">,
) {
  const user = await getCurrentUser();
  if (!canSeeTrainingPreview(user))
    return new NextResponse("Not found", { status: 404 });
  const { course, lang, path } = await ctx.params;
  const key = trainingObjectPath(course, lang, path);
  if (!key) return new NextResponse("Not found", { status: 404 });
  const file = await fetchTrainingFile(key, request.headers.get("range"));
  if (!file) return new NextResponse("Not found", { status: 404 });
  const isPage = key.endsWith(".html");
  return new NextResponse(file.body, {
    status: file.status,
    headers: {
      ...file.headers,
      "Content-Type": trainingMime(key),
      "Cache-Control": isPage ? "private, no-cache" : "private, max-age=3600",
      "Content-Security-Policy": "frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
