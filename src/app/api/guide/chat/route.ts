import { z } from "zod";
import { getCurrentUser, getSessionUser } from "@/lib/auth/session";
import {
  canUseGuide,
  GUIDE_MODELS,
  GUIDE_COLLECTIONS,
  guideMessages,
  isGuideOwner,
  type GuideMessage,
} from "@/lib/guide";
import {
  ABOUT_MY_COURSE,
  courseCatalogId,
  GUIDE_CHAT_MAX_MESSAGES,
  GUIDE_CHAT_MAX_ROUNDS,
  GUIDE_CHAT_MAX_TEXT,
  GUIDE_CHAT_DEFAULT_MODEL,
  GUIDE_CHAT_RULES,
  shortGuideModel,
  guideCourseOf,
  splitSources,
  type GuideChatEvent,
  type GuideChatSource,
} from "@/lib/guide/chat";
import { searchGuide, snippetOf, type GuideChunk } from "@/lib/guide/search";
import {
  aiErrorCode,
  aiMessages,
  AnthropicAiAdapter,
  getAiAdapter,
} from "@/lib/integrations/ai";
import { guideExamLocked, guideGet, guideList } from "@/lib/services/guide";
import { guideKnowledge } from "@/lib/services/guide-knowledge";
import { guideContextFor } from "@/lib/services/guide-context";
import { getSettings } from "@/lib/settings";
import { dataMode } from "@/lib/env";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const NO_STORE = { "Cache-Control": "no-store" };

const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().min(1).max(GUIDE_CHAT_MAX_TEXT),
      }),
    )
    .min(1)
    .max(GUIDE_CHAT_MAX_MESSAGES),
  path: z.string().max(400).optional().default(""),
  title: z.string().max(300).optional().default(""),
  /** Modelo escolhido no chat (dono, 16/12/2026); sem ele, o padrão. */
  model: z.enum(GUIDE_MODELS).optional(),
});

const fail = (error: string, status: number) =>
  Response.json({ error }, { status, headers: NO_STORE });

/** Trechos achados para a pergunta, até um teto de texto. */
function contextChunks(chunks: GuideChunk[], ids: number[], max = 18_000) {
  const out: GuideChunk[] = [];
  let sum = 0;
  for (const i of ids) {
    const c = chunks[i];
    if (sum + c.texto.length > max && out.length) break;
    out.push(c);
    sum += c.texto.length;
  }
  return out;
}

const sourceOf = (c: GuideChunk, query: string): GuideChatSource => ({
  id: c.id,
  title: c.titulo || c.fonte,
  kind: c.tipo,
  url: c.url ?? null,
  excerpt: snippetOf(c, query, 260),
});

/** Lições do dono (correções), quando valem para quem pergunta. */
async function lessonsText(owner: boolean): Promise<string> {
  if (!owner) {
    const config = await guideGet(GUIDE_COLLECTIONS.config, "geral").catch(
      () => null,
    );
    if (!config?.licoesParaTodos) return "";
  }
  const rows = await guideList(GUIDE_COLLECTIONS.lessons).catch(() => []);
  const lines: string[] = [];
  let sum = 0;
  for (const r of rows
    .map((x) => x.data as Record<string, unknown>)
    .filter((d) => d.tipo === "correcao" && d.ativa !== false)
    .sort((a, b) =>
      String(b.criadaEm ?? "").localeCompare(String(a.criadaEm ?? "")),
    )) {
    const line = `- Sobre «${String(r.assunto ?? "")}»: ${String(r.licao ?? "")}`;
    if (sum + line.length > 10_000) break;
    lines.push(line);
    sum += line.length;
  }
  return lines.length
    ? `Lições do dono do portal (valem mais que a base):\n${lines.join("\n")}`
    : "";
}

/*
 * Chat do balão do Guia Wellmix (docs/GUIDE.md, "Chat do balão"): recebe a
 * conversa e a tela aberta, junta o contexto de quem pergunta (menu e
 * Pendências), os trechos da base e as lições do dono, e roda a IA com as
 * ferramentas `buscar` e `ler` aqui no servidor. Responde em linhas de JSON:
 * o andamento ("Procurando…") e, no fim, a resposta com as fontes. Só quem
 * usa o Guia, e nunca com a prova final do Treinamento aberta.
 */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return fail("session_expired", 401);
  if (!canUseGuide(session)) return fail("forbidden", 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("invalid_input", 400);
  const { messages, path, title } = parsed.data;
  const model = parsed.data.model ?? GUIDE_CHAT_DEFAULT_MODEL;
  if (messages[messages.length - 1].role !== "user")
    return fail("invalid_input", 400);
  if (await guideExamLocked(session.id)) return fail("exam_lock", 423);
  const user = (await getCurrentUser()) ?? session;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: GuideChatEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      try {
        const question = messages[messages.length - 1].text;
        const prevUser = [...messages]
          .slice(0, -1)
          .reverse()
          .find((m) => m.role === "user");
        // Pergunta curta de continuação ("e depois?"): busca com a anterior.
        const query =
          question.length < 40 && prevUser
            ? `${prevUser.text} ${question}`
            : question;

        const t = await getT();
        const [kb, ctx, lessons, settings] = await Promise.all([
          guideKnowledge(),
          guideContextFor(user, t, { path, title }),
          lessonsText(isGuideOwner(session)),
          getSettings(),
        ]);
        const { chunks } = kb.index;
        const course = guideCourseOf(user.role);
        const hits = searchGuide(kb.index, query, { k: 8, course });
        if (ABOUT_MY_COURSE.test(question)) {
          const cat =
            kb.index.byId.get(courseCatalogId(course)) ??
            kb.index.byId.get(courseCatalogId(null));
          if (cat != null && !hits.includes(cat)) hits.unshift(cat);
        }
        const found = contextChunks(chunks, hits);
        const used = new Map<string, GuideChunk>(found.map((c) => [c.id, c]));

        const adapter = getAiAdapter({
          ...settings,
          aiModel: model,
        });
        if (!(adapter instanceof AnthropicAiAdapter)) {
          if (adapter.mode === "mock" || dataMode() === "memory") {
            send({
              type: "answer",
              text: "Resposta de teste do Guia (IA em modo de teste).",
              sources: found.slice(0, 3).map((c) => sourceOf(c, query)),
              model,
            });
          } else send({ type: "error", code: "ai_off" });
          return;
        }

        const tools = [
          {
            name: "buscar",
            description:
              "Busca na base do Guia (documentação do portal, cursos do Treinamento, manual da Plataforma Wellmix). Recebe até 3 consultas curtas com as palavras que aparecem nos textos. Devolve, para cada consulta, os trechos com id, título e um resumo.",
            input_schema: {
              type: "object",
              properties: {
                consultas: {
                  type: "array",
                  items: { type: "string" },
                  maxItems: 3,
                },
              },
              required: ["consultas"],
            },
          },
          {
            name: "ler",
            description:
              "Lê o texto completo de até 4 trechos, pelos ids que `buscar` devolveu.",
            input_schema: {
              type: "object",
              properties: {
                ids: { type: "array", items: { type: "string" }, maxItems: 4 },
              },
              required: ["ids"],
            },
          },
        ];
        const runTool = (name: string, input: Record<string, unknown>) => {
          if (name === "buscar") {
            const qs = (
              Array.isArray(input.consultas)
                ? input.consultas
                : [input.consultas]
            )
              .map((q) => String(q ?? "").trim())
              .filter(Boolean)
              .slice(0, 3);
            send({ type: "status", text: qs.join(" · ") });
            const seen = new Set<number>();
            return qs.map((q) => ({
              consulta: q,
              trechos: searchGuide(kb.index, q, { k: 6, course })
                .filter((i) => !seen.has(i) && (seen.add(i), true))
                .map((i) => ({
                  id: chunks[i].id,
                  titulo: chunks[i].titulo,
                  tipo: chunks[i].tipo,
                  resumo: snippetOf(chunks[i], q),
                })),
            }));
          }
          if (name === "ler") {
            const ids = (Array.isArray(input.ids) ? input.ids : [input.ids])
              .map(String)
              .slice(0, 4);
            return ids.map((id) => {
              const i = kb.index.byId.get(id);
              if (i == null) return { id, erro: "id não encontrado" };
              used.set(id, chunks[i]);
              return { id, titulo: chunks[i].titulo, texto: chunks[i].texto };
            });
          }
          throw new Error(`ferramenta desconhecida: ${name}`);
        };

        const first = [
          { type: "text", text: GUIDE_CHAT_RULES },
          { type: "text", text: ctx.text },
          ...(lessons ? [{ type: "text", text: lessons }] : []),
        ];
        const history: GuideMessage[] = messages
          .slice(0, -1)
          .slice(-12)
          .map((m) => ({ role: m.role, content: m.text }));
        const last = `${question}\n\n${
          found.length
            ? `Trechos da base encontrados para esta pergunta:\n\n${found
                .map((c) => `### [${c.id}] ${c.titulo}\n${c.texto}`)
                .join("\n\n")}`
            : "Trechos da base: nenhum encontrado para esta pergunta."
        }`;
        const convo: GuideMessage[] = guideMessages([
          { role: "user", content: first },
          ...history,
          { role: "user", content: last },
        ]);

        let text = "";
        let usedModel: string = model;
        for (let round = 1; round <= GUIDE_CHAT_MAX_ROUNDS; round++) {
          const lastRound = round === GUIDE_CHAT_MAX_ROUNDS;
          const r = await aiMessages(
            adapter,
            {
              max_tokens: 2_500,
              messages: convo,
              ...(lastRound ? {} : { tools }),
            },
            100_000,
          );
          usedModel = shortGuideModel(r.model) ?? r.model;
          text = r.content
            .filter((b) => b.type === "text")
            .map((b) => String(b.text ?? ""))
            .join("");
          const uses = r.content.filter((b) => b.type === "tool_use");
          if (r.stop_reason !== "tool_use" || !uses.length) break;
          convo.push({ role: "assistant", content: r.content });
          convo.push({
            role: "user",
            content: uses.map((b) => {
              try {
                const out = runTool(
                  String(b.name),
                  (b.input ?? {}) as Record<string, unknown>,
                );
                return {
                  type: "tool_result",
                  tool_use_id: b.id,
                  content: JSON.stringify(out),
                };
              } catch (e) {
                return {
                  type: "tool_result",
                  tool_use_id: b.id,
                  content: String((e as Error).message ?? e),
                  is_error: true,
                };
              }
            }),
          });
        }
        if (!text.trim()) {
          send({ type: "error", code: "empty_completion" });
          return;
        }
        const split = splitSources(text);
        const cited = split.ids
          .map((id) => {
            if (used.has(id)) return used.get(id)!;
            const i = kb.index.byId.get(id);
            return i == null ? null : chunks[i];
          })
          .filter((c): c is GuideChunk => !!c);
        send({
          type: "answer",
          text: split.text,
          sources: cited.map((c) => sourceOf(c, query)),
          model: usedModel,
        });
      } catch (error) {
        console.error("guide chat failed", error);
        send({ type: "error", code: aiErrorCode(error) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      ...NO_STORE,
      "Content-Type": "application/x-ndjson; charset=utf-8",
    },
  });
}
