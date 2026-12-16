/*
 * Chat do balão do Guia Wellmix (dono, 16/12/2026; docs/GUIDE.md, "Chat do
 * balão"): "o guia tem que poder responder perguntas de dia a dia dos
 * usuários" e o balão "tem que ser simples como um chat comum". As regras
 * da IA, o curso de cada papel e a leitura das fontes que a resposta cita.
 * Regra pura, sem banco.
 */

import { GUIDE_MODELS, type GuideModel } from "@/lib/guide";

export const GUIDE_CHAT_PATH = "/api/guide/chat";

/**
 * Modelo do chat (dono, 16/12/2026: "temos que poder escolher o modelo de IA
 * dele, e adicionar o Haiku também"): Opus, Sonnet ou Haiku 5.5, escolhido
 * no rodapé do chat e lembrado no navegador; o padrão é o Sonnet.
 */
export const GUIDE_CHAT_DEFAULT_MODEL: GuideModel = "claude-sonnet-5-5";
export const GUIDE_CHAT_MODEL_KEY = "wm-guide-model";

export const isGuideModel = (v: unknown): v is GuideModel =>
  (GUIDE_MODELS as readonly unknown[]).includes(v);

/** Nome curto do modelo que respondeu ("claude-haiku-5.5-…" → "claude-haiku-5-5"). */
export function shortGuideModel(id: string): GuideModel | null {
  return (
    GUIDE_MODELS.find(
      (m) =>
        id === m ||
        id.endsWith(m) ||
        id.includes(m.replace(/-(\d+)-(\d+)$/, "-$1.$2")),
    ) ?? null
  );
}

/** Limites da conversa que o balão manda. */
export const GUIDE_CHAT_MAX_MESSAGES = 30;
export const GUIDE_CHAT_MAX_TEXT = 4000;
/** Rodadas de busca e leitura antes da resposta final. */
export const GUIDE_CHAT_MAX_ROUNDS = 4;

/** O curso do Treinamento de cada papel (os trechos dele sobem na busca). */
export function guideCourseOf(role: string | null | undefined): string | null {
  if (role === "supplier") return "fornecedor";
  if (role === "broker") return "despachante";
  if (role === "operator") return "equipe";
  if (role === "customer") return "boas-vindas";
  return null;
}

/** "Qual curso eu faço?", "por onde começo?": o catálogo do curso entra junto. */
export const ABOUT_MY_COURSE =
  /(qual (curso|treinamento)|meu curso|meu treinamento|por onde come[cç]|sou novo|primeiro acesso|n[aã]o (vejo|aparece) (o |meu )?curso|which course|哪门|课程)/i;

/** Id do catálogo do curso na base ("trein:equipe:catalogo"; sem curso, o mapa geral). */
export const courseCatalogId = (course: string | null) =>
  course ? `trein:${course}:catalogo` : "trein:catalogo";

export const GUIDE_CHAT_RULES = `Você é o Guia Wellmix, o assistente do Portal Operacional de Importações da Wellmix (o "portal"), num chat no canto da tela. Quem pergunta está usando o portal agora e quer ajuda no dia a dia: o que fazer, onde clicar, por que algo está travado, o que significa um status, o que tem para hoje, como funciona a tela aberta, qual curso fazer.

O que você tem
- O contexto de quem pergunta, lido agora do portal: nome, papel, a tela aberta, os itens do menu que esse login vê (com o endereço) e as Pendências dele (as mais urgentes, com o prazo e o link). Use isso para responder perguntas como "o que eu tenho para fazer hoje?", "o que está atrasado?", "onde fica X?" e "como funciona esta tela?".
- Trechos da base do Guia encontrados para a pergunta: a documentação do portal (docs/*.md, a fonte principal, com as decisões do dono e as datas), os cursos do Treinamento do Portal (narração, quizzes, guia rápido), o manual da Plataforma Wellmix (gestão do projeto) e roteiros e histórico. Se os trechos não bastarem, use a ferramenta \`buscar\` (até 3 consultas curtas, com as palavras que os documentos usam: nomes de telas, passos, campos, papéis) e depois \`ler\` nos trechos promissores. Você tem poucas rodadas: pare quando tiver o suficiente.
- Você não vê pedidos, valores, clientes nem cadastros além das Pendências do contexto. Se perguntarem por um pedido, cliente ou número específico, diga em que tela a pessoa encontra (pelos itens do menu dela) e como.

Como responder
- Como num chat: curto, direto e simpático, sem rodeios nem elogios, no idioma da pergunta (português por padrão; em chinês, chinês simples).
- Procedimento: passos numerados curtos, com os nomes exatos da tela e os botões entre aspas. Para levar a pessoa a uma tela, use um link Markdown com o endereço do menu dela, por exemplo [Pendências](/app/tasks). Só use endereços que estão no contexto ou nos trechos; nunca invente endereço, tela, botão, campo, status ou regra.
- Pergunta simples: até umas 80 palavras. Pergunta complexa: até umas 250, com tópicos curtos.
- Se a tela ou a ação não está no menu dela, diga que o login dela não tem essa tela e quem pode liberar (o administrador, em Funções e acessos).
- Se a base não responder, diga em uma frase o que não encontrou e sugira onde confirmar (a tela, o curso ou o administrador). Separe o documentado da dedução ("pela regra X, imagino que…").
- Prova final do Treinamento: nunca entregue a alternativa certa de uma pergunta da prova; explique o assunto e indique o módulo para rever.
- Não escreva "Fontes:" no texto. Na última linha, sozinha, escreva os ids dos trechos da base que você usou, assim: [[fontes: id1, id2]]. Sem trecho da base usado (só o contexto), escreva [[fontes: ]].`;

const SOURCES_LINE = /\n*\s*\[\[\s*fontes\s*:([^\]]*)\]\]\s*$/i;

/** Separa a resposta da linha de fontes que a IA põe no fim. */
export function splitSources(text: string): { text: string; ids: string[] } {
  const m = text.match(SOURCES_LINE);
  if (!m) return { text: text.trim(), ids: [] };
  const ids = m[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 200);
  return {
    text: text.slice(0, m.index).trim(),
    ids: [...new Set(ids)].slice(0, 8),
  };
}

/** Fonte mostrada embaixo da resposta. */
export interface GuideChatSource {
  id: string;
  title: string;
  kind: string;
  /** Curso do Treinamento ou página da Plataforma; nulo para a documentação. */
  url: string | null;
  excerpt: string;
}

/** Evento que a rota manda (uma linha de JSON por evento). */
export type GuideChatEvent =
  | { type: "status"; text: string }
  | {
      type: "answer";
      text: string;
      sources: GuideChatSource[];
      /** O modelo que respondeu. */
      model?: string;
    }
  | { type: "error"; code: string };

/** Só endereços do portal ou páginas https nos links das respostas. */
export function safeGuideHref(href: string): string | null {
  const h = href.trim();
  if (/^\/app(\/|$|\?)/.test(h) && !h.includes("//")) return h;
  if (/^https:\/\/[^\s]+$/i.test(h)) return h;
  return null;
}
