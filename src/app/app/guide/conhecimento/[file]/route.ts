import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { canUseGuide, isGuideKnowledgeFile } from "@/lib/guide";

export const dynamic = "force-dynamic";

/**
 * Base de conhecimento do Guia (docs/GUIDE.md): a documentação do portal,
 * os cursos do Treinamento e o manual da Plataforma, guardados compactados
 * em src/lib/guide/knowledge (next.config.ts leva os arquivos para a
 * função). Só para quem usa o Guia.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/app/guide/conhecimento/[file]">,
) {
  const user = await getSessionUser();
  const { file } = await ctx.params;
  if (!user || !canUseGuide(user) || !isGuideKnowledgeFile(file))
    return new NextResponse("Not found", { status: 404 });
  const body = await readFile(
    join(process.cwd(), "src/lib/guide/knowledge", `${file}.gz`),
  ).catch(() => null);
  if (!body) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Encoding": "gzip",
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
