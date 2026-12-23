import type { User } from "@/lib/db/schema";
import { PROJECT_MANAGEMENT_EMAILS } from "@/lib/project-management";

/*
 * Guia Wellmix dentro do portal (dono, 15/12/2026; docs/GUIDE.md): o
 * assistente que responde dúvidas do portal, do Treinamento e da Plataforma
 * Wellmix (feito como artifact do claude.ai), no balão do canto da tela e na
 * página do Treinamento. Fica fechado enquanto a prova final de um curso
 * está aberta (na tela e no servidor). Regra pura, sem banco.
 */

export const GUIDE_PATH = "/app/guide";
/** A página do Guia (com a ponte) que o balão e o Treinamento abrem. */
export const GUIDE_FRAME_PATH = `${GUIDE_PATH}/frame`;
/** Base de conhecimento (docs, cursos e manual da Plataforma). */
export const GUIDE_KNOWLEDGE_FILES = [
  "docs.json",
  "treinamentos.json",
  "plataforma.json",
] as const;
export type GuideKnowledgeFile = (typeof GUIDE_KNOWLEDGE_FILES)[number];
export const isGuideKnowledgeFile = (v: unknown): v is GuideKnowledgeFile =>
  (GUIDE_KNOWLEDGE_FILES as readonly unknown[]).includes(v);

/**
 * Quem usa (dono, 15/12/2026: "pro usuário do Well e dos admins e também da
 * Maria Luiza"; 23/12/2026: também o Cesar): todo administrador, os logins do Well (os mesmos da Gestão
 * do projeto) e os e-mails desta lista. Para abrir a mais gente, acrescente
 * aqui (o teste confere a lista).
 */
export const GUIDE_EMAILS: readonly string[] = [
  ...PROJECT_MANAGEMENT_EMAILS,
  "marialuiza.wensel@wellmix.com.br",
  // Cesar Antonello (dono, 23/12/2026: "liberar ele também para o usuário do cesar").
  "cesar.antonello@wellmix.com.br",
];

type GuideUser = Partial<Pick<User, "email" | "role">> | null | undefined;

export function canUseGuide(user: GuideUser): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  const email = user.email?.trim().toLowerCase();
  return !!email && GUIDE_EMAILS.includes(email);
}

/**
 * Quem ensina o Guia (o "dono" do artifact): corrige e confirma respostas,
 * e as lições valem para todos quando ele liga a opção. Os administradores
 * e os logins do Well.
 */
export function isGuideOwner(user: GuideUser): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  const email = user.email?.trim().toLowerCase();
  return !!email && PROJECT_MANAGEMENT_EMAILS.includes(email);
}

/** Perfil sugerido no Guia (os botões "Qual é o seu papel?"). */
export function guideProfileOf(user: GuideUser): string | null {
  if (!user) return null;
  if (user.role === "admin") return "admin";
  if (user.role === "supplier") return "fornecedor";
  if (user.role === "broker") return "despachante";
  if (user.role === "operator") return "equipe";
  return "outro";
}

/* ----------------------------- gravação ----------------------------- */

/** Coleções do Guia na tabela `project_docs` (a mesma da Gestão do projeto). */
export const GUIDE_COLLECTIONS = {
  lessons: "guia-licoes",
  config: "guia-config",
  conversations: "guia-conv",
  lock: "guia-prova",
} as const;

export interface GuideDocRef {
  collection: string;
  docId: string;
  /** "shared": lições e configuração (escreve só quem ensina); "own": do login. */
  scope: "shared" | "own";
}

const PART = /^[A-Za-z0-9_-]{1,60}$/;

/**
 * Caminho do banco do artifact → documento no portal:
 * `licoes/<id>`, `config/<id>` (compartilhados) e
 * `data/users/<login>/<doc>` (só o próprio login).
 */
export function guideDocRef(path: string, userId: string): GuideDocRef | null {
  const parts = path.split("/");
  if (parts.length === 2 && PART.test(parts[1])) {
    if (parts[0] === "licoes")
      return {
        collection: GUIDE_COLLECTIONS.lessons,
        docId: parts[1],
        scope: "shared",
      };
    if (parts[0] === "config")
      return {
        collection: GUIDE_COLLECTIONS.config,
        docId: parts[1],
        scope: "shared",
      };
  }
  if (
    parts.length === 4 &&
    parts[0] === "data" &&
    parts[1] === "users" &&
    parts[2] === userId &&
    PART.test(parts[3])
  )
    return {
      collection: GUIDE_COLLECTIONS.conversations,
      docId: `${userId}.${parts[3]}`,
      scope: "own",
    };
  return null;
}

/** Coleção que o Guia lista ou acrescenta (só as lições). */
export const guideCollectionOf = (name: string) =>
  name === "licoes" ? GUIDE_COLLECTIONS.lessons : null;

/* ------------------------- prova final aberta ------------------------- */

/**
 * O player do curso avisa a cada 30 s que a prova final está aberta; a trava
 * vale por este tempo depois do último aviso (fechar a aba no meio da prova
 * solta o Guia sozinho).
 */
export const GUIDE_EXAM_LOCK_SECONDS = 75;

export const examLockActive = (
  until: unknown,
  now: number = Date.now(),
): boolean => typeof until === "string" && Date.parse(until) > now;

/* ------------------------------ a IA ------------------------------ */

/** Modelos que o Guia escolhe (o seletor "Modelo das respostas"). */
export const GUIDE_MODELS = [
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
] as const;
export type GuideModel = (typeof GUIDE_MODELS)[number];

type Block = Record<string, unknown>;
export interface GuideMessage {
  role: "user" | "assistant";
  content: string | Block[];
}

const asBlocks = (content: string | Block[]): Block[] =>
  typeof content === "string" ? [{ type: "text", text: content }] : content;

/**
 * Junta mensagens seguidas do mesmo lado (o Guia manda as regras e a
 * pergunta como duas mensagens do usuário) e marca o começo da conversa
 * (as regras, iguais a cada rodada) para o cache da IA.
 */
export function guideMessages(messages: GuideMessage[]): GuideMessage[] {
  const out: GuideMessage[] = [];
  for (const m of messages) {
    const last = out[out.length - 1];
    if (last && last.role === m.role) {
      if (typeof last.content === "string" && typeof m.content === "string")
        last.content = `${last.content}\n\n${m.content}`;
      else last.content = [...asBlocks(last.content), ...asBlocks(m.content)];
    } else out.push({ role: m.role, content: m.content });
  }
  const first = out[0];
  if (first && first.role === "user") {
    const blocks = asBlocks(first.content).map((b) => ({ ...b }));
    if (blocks.length) blocks[0].cache_control = { type: "ephemeral" };
    out[0] = { role: "user", content: blocks };
  }
  return out;
}

/** Endereço do curso no Treinamento do Portal ("fornecedor-zh" → fornecedor em chinês). */
export function guideCourseHref(slug: string): string | null {
  const zh = slug.endsWith("-zh");
  const course = zh ? slug.slice(0, -3) : slug;
  if (!/^[a-z-]{2,40}$/.test(course)) return null;
  return `/app/training?course=${course}${zh ? "&lang=zh" : ""}`;
}
