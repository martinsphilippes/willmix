import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  loadTrainingProgress,
  recordTrainingEvent,
  trainingAccessOf,
} from "@/lib/services/training";
import { isTrainingCourseId } from "@/lib/training";
import {
  trainingEventSchema,
  trainingPlayerState,
} from "@/lib/training-progress";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/*
 * Andamento do treinamento (dono, 15/12/2026; docs/TRAINING.md, seção 7).
 * O player é uma página estática (HTML do bucket, dentro do iframe), sem
 * Server Action: ele chama esta rota no mesmo endereço do portal, com o
 * login da sessão. Só grava o curso que o login abre e nunca na visão por
 * perfil; o corpo passa pelo zod e o servidor limita tempo e tentativas.
 */

/** O que o servidor já tem (tentativas da prova final, notas dos quizzes). */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const course = request.nextUrl.searchParams.get("course");
  if (!isTrainingCourseId(course))
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const access = await trainingAccessOf(user);
  if (!access.courses.includes(course))
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const data = access.records
    ? await loadTrainingProgress(user.id, course)
    : null;
  return NextResponse.json(
    { records: access.records, ...trainingPlayerState(data) },
    { headers: NO_STORE },
  );
}

/** Um evento do player: abriu, assistiu, praticou, quiz ou prova final. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = trainingEventSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const access = await trainingAccessOf(user);
  if (!access.courses.includes(parsed.data.course))
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!access.records)
    return NextResponse.json(
      { ok: true, recorded: false },
      { headers: NO_STORE },
    );
  const data = await recordTrainingEvent(user.id, parsed.data);
  return NextResponse.json(
    { ok: true, recorded: true, ...trainingPlayerState(data) },
    { headers: NO_STORE },
  );
}
