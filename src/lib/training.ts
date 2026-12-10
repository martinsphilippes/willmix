import type { User } from "@/lib/db/schema";
import { canSeeProjectManagement } from "@/lib/project-management";

/**
 * Treinamento do Portal (pedido do dono, 16/11/2026; docs/TRAINING.md).
 *
 * A área de treinamento de cada login: mais adiante, vídeos, quizzes e
 * provas, que cada pessoa faz com o próprio login. Nesta etapa, só a página
 * com o título e o acesso pelo capelo na barra vermelha do alto.
 *
 * Aberta a todo login (equipe Wellmix, clientes, fornecedores e demais
 * parceiros): a página só exige estar logado, como a troca de senha, e não
 * entra no controle de telas (src/lib/auth/screens.ts). Por isso não há caixa
 * para tirar o acesso em Funções e acessos nem em Acessos externos.
 */
export const TRAINING_PATH = "/app/training";

/*
 * Treinamento do Fornecedor em prévia (dono, 07/12/2026; docs/TRAINING.md,
 * seção 5): os 12 módulos em vídeo, com prática e quiz, em português e em
 * chinês (legenda em português), dentro desta página. Até o dono liberar
 * para os usuários, só os administradores e os logins do Well (a mesma regra
 * da Gestão do projeto, `canSeeProjectManagement`) veem e abrem os arquivos.
 * Os arquivos (página do player, quadros da prática e vídeos) ficam no
 * Supabase Storage, no bucket privado `training`, e passam pela rota
 * `/app/training/<curso>/<língua>/<arquivo>`, que confere o login.
 */

/** Bucket privado dos treinamentos no Supabase Storage. */
export const TRAINING_BUCKET = "training";

export const TRAINING_LANGS = ["pt", "zh"] as const;
export type TrainingLang = (typeof TRAINING_LANGS)[number];

/*
 * Portal de treinamento (dono, 10/12/2026; docs/TRAINING.md, seção 6): a
 * página de entrada (`inicio`) com o mapa das trilhas e um card por curso;
 * cada curso abre pelo link da entrada, na mesma rota. A pasta é gerada no
 * ramo dos treinamentos (`treinamentos/_pipeline/portal_treinamento.py`) e
 * sobe inteira por `scripts/training-upload.mjs --tree`.
 */
/** Cursos publicados (o id é a pasta no bucket); `inicio` é a página de entrada. */
export const TRAINING_COURSES = [
  "inicio",
  "fornecedor",
  "equipe",
  "cadastro",
  "despachante",
] as const;
export type TrainingCourse = (typeof TRAINING_COURSES)[number];

/** Quem vê o treinamento em prévia: administradores e os logins do Well. */
export function canSeeTrainingPreview(
  user: Partial<Pick<User, "email" | "role">> | null | undefined,
): boolean {
  return canSeeProjectManagement(user);
}

export const isTrainingLang = (v: unknown): v is TrainingLang =>
  (TRAINING_LANGS as readonly unknown[]).includes(v);

export const isTrainingCourse = (v: unknown): v is TrainingCourse =>
  (TRAINING_COURSES as readonly unknown[]).includes(v);

/** Endereço do player de um curso numa língua (o iframe da página abre a entrada, `inicio`). */
export const trainingPlayerSrc = (course: TrainingCourse, lang: TrainingLang) =>
  `${TRAINING_PATH}/${course}/${lang}/index.html`;

const SAFE_PART = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Caminho do arquivo no bucket (`<curso>/<língua>/<arquivo>`), ou null para
 * curso, língua ou nome fora do esperado (sem "..", sem caminho absoluto).
 */
export function trainingObjectPath(
  course: string,
  lang: string,
  parts: readonly string[],
): string | null {
  if (!isTrainingCourse(course) || !isTrainingLang(lang)) return null;
  if (parts.length === 0 || parts.length > 4) return null;
  if (!parts.every((p) => SAFE_PART.test(p) && !p.includes(".."))) return null;
  return [course, lang, ...parts].join("/");
}

const MIME: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  mp4: "video/mp4",
  vtt: "text/vtt; charset=utf-8",
  woff2: "font/woff2",
};

/** Tipo do arquivo pela extensão (os do player). */
export function trainingMime(path: string): string {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return MIME[ext] ?? "application/octet-stream";
}
