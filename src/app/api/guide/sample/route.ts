import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import {
  canUseGuide,
  GUIDE_MODELS,
  guideMessages,
  type GuideMessage,
} from "@/lib/guide";
import {
  aiErrorCode,
  aiMessages,
  AnthropicAiAdapter,
  getAiAdapter,
} from "@/lib/integrations/ai";
import { guideExamLocked } from "@/lib/services/guide";
import { dataMode } from "@/lib/env";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const NO_STORE = { "Cache-Control": "no-store" };

/** Teto do corpo (as regras, o histórico e os trechos lidos nas rodadas). */
const MAX_BODY_CHARS = 1_500_000;

const block = z.record(z.string(), z.unknown());
const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.union([z.string().max(600_000), z.array(block).max(40)]),
      }),
    )
    .min(1)
    .max(80),
  tools: z
    .array(
      z.object({
        name: z.string().regex(/^[a-z_]{1,40}$/),
        description: z.string().max(4000),
        input_schema: block,
      }),
    )
    .max(6)
    .optional()
    .default([]),
  model: z.enum(GUIDE_MODELS).optional(),
  deep: z.boolean().optional().default(false),
});

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: NO_STORE });

/*
 * Uma rodada da IA do Guia Wellmix (docs/GUIDE.md). O Guia é uma página
 * estática (dentro do portal, mesmo endereço) e chama esta rota pela ponte
 * (src/lib/guide/shim.ts): manda a conversa e as ferramentas, recebe a
 * resposta da IA; quando a IA pede uma ferramenta (buscar, ler), a página
 * roda a ferramenta e chama de novo. Só quem usa o Guia, e nunca com a prova
 * final do Treinamento aberta para esse login.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("session_expired", 401);
  if (!canUseGuide(user)) return fail("forbidden", 403);
  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_CHARS) return fail("prompt_too_large", 413);
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("invalid_input", 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return fail("invalid_input", 400);
  if (await guideExamLocked(user.id)) return fail("exam_lock", 423);

  const { messages, tools, model, deep } = parsed.data;
  const settings = await getSettings();
  const adapter = getAiAdapter({
    ...settings,
    aiModel: model ?? (deep ? "claude-opus-5-5" : "claude-sonnet-5-5"),
  });
  if (!(adapter instanceof AnthropicAiAdapter)) {
    // Modo de teste (memória) ou IA desligada nas Configurações.
    if (adapter.mode === "mock" || dataMode() === "memory")
      return NextResponse.json(
        {
          content: [
            {
              type: "text",
              text: "Resposta de teste do Guia (IA em modo de teste).",
            },
          ],
          stop_reason: "end_turn",
          model: model ?? "mock",
        },
        { headers: NO_STORE },
      );
    return fail("ai_off", 503);
  }
  try {
    const r = await aiMessages(adapter, {
      max_tokens: deep ? 16_000 : 6_000,
      messages: guideMessages(messages as GuideMessage[]),
      ...(tools.length ? { tools } : {}),
    });
    // O Guia conhece os modelos pelo nome curto ("claude-opus-5-5").
    const short = GUIDE_MODELS.find(
      (m) =>
        r.model === m || r.model.endsWith(m.replace(/-(\d+)-(\d+)$/, "-$1.$2")),
    );
    return NextResponse.json(
      {
        content: r.content,
        stop_reason: r.stop_reason,
        model: short ?? r.model,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    const code = aiErrorCode(error);
    const map: Record<string, [string, number]> = {
      rate_limited: ["rate_limited", 429],
      unauthorized: ["unauthorized", 502],
      timeout: ["timeout", 504],
    };
    const [out, status] = map[code] ?? ["upstream_error", 502];
    return fail(out, status);
  }
}
