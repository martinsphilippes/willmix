import type { User } from "@/lib/db/schema";
import { isProfileView } from "@/lib/auth/profile-view";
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
  "boas-vindas",
  "usuarios-empresa",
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

/*
 * Cada login com o curso dele (dono, 15/12/2026; docs/TRAINING.md, seção 7):
 * o curso vem do papel e das telas que o login abre, a mesma regra do menu.
 * Até o dono liberar (Configurações → Acesso e manutenção, "Treinamento
 * liberado para os usuários", `trainingReleased`), só os administradores e
 * os logins do Well veem os cursos (todos) e o painel; a visão por perfil do
 * administrador mostra o curso do perfil escolhido, sem gravar nada.
 */

/**
 * Os cursos de verdade (sem a página de entrada). As boas-vindas ao portal
 * (dono, 15/12/2026: o sistema, os objetivos e os benefícios, sem nada
 * interno) vêm primeiro e são de todo login.
 */
export const TRAINING_COURSE_IDS = [
  "boas-vindas",
  "usuarios-empresa",
  "equipe",
  "cadastro",
  "fornecedor",
  "despachante",
] as const;
export type TrainingCourseId = (typeof TRAINING_COURSE_IDS)[number];

export const isTrainingCourseId = (v: unknown): v is TrainingCourseId =>
  (TRAINING_COURSE_IDS as readonly unknown[]).includes(v);

/**
 * Curso só do usuário master de cada empresa parceira (dono, 19/12/2026;
 * docs/TRAINING.md, 7.13, e docs/EQUIPE_ACESSOS.md, seção 15): como criar e
 * cuidar dos acessos do time. Os outros logins da empresa não o veem, e ele
 * não entra na liberação de cursos a mais (só o master precisa dele).
 */
export const TRAINING_MASTER_COURSE: TrainingCourseId = "usuarios-empresa";

/** Os cursos que os administradores e o Well liberam a mais no painel. */
export const TRAINING_GRANT_COURSES: readonly TrainingCourseId[] =
  TRAINING_COURSE_IDS.filter((c) => c !== TRAINING_MASTER_COURSE);

export interface TrainingCourseInfo {
  id: TrainingCourseId;
  langs: readonly TrainingLang[];
  /** Módulos com vídeo (o quiz final é à parte). */
  modules: number;
  /** Duração dos vídeos, em minutos, por língua. */
  minutes: Partial<Record<TrainingLang, number>>;
}

/**
 * Os cursos publicados (o mesmo catálogo de treinamentos/_config/portal.json
 * no ramo dos treinamentos; mudar os dois juntos). O número de módulos e a
 * duração aparecem nos cards; o andamento vem do player (`outline`).
 */
export const TRAINING_CATALOG: readonly TrainingCourseInfo[] = [
  {
    id: "boas-vindas",
    langs: ["pt", "zh"],
    modules: 1,
    minutes: { pt: 4, zh: 4 },
  },
  {
    id: "usuarios-empresa",
    langs: ["pt", "zh"],
    modules: 1,
    minutes: { pt: 3, zh: 3 },
  },
  { id: "equipe", langs: ["pt"], modules: 10, minutes: { pt: 32 } },
  { id: "cadastro", langs: ["pt"], modules: 5, minutes: { pt: 15 } },
  {
    id: "fornecedor",
    langs: ["pt", "zh"],
    modules: 17,
    minutes: { pt: 64, zh: 68 },
  },
  { id: "despachante", langs: ["pt"], modules: 4, minutes: { pt: 11 } },
];

export const trainingCourseInfo = (id: TrainingCourseId) =>
  TRAINING_CATALOG.find((c) => c.id === id)!;

/**
 * Cursos liberados a mais pelos administradores e pelo Well (dono,
 * 15/12/2026), além da regra do papel: para uma pessoa (`users`, pelo id do
 * login) ou para um perfil inteiro (`profiles`: `role:<papel>`, como
 * `role:customer`, ou `fn:<função>`, como `fn:planner`). Guardado em
 * `settings` (chave `training.grants`) e mudado no painel do treinamento.
 */
export interface TrainingGrants {
  users: Record<string, TrainingCourseId[]>;
  profiles: Record<string, TrainingCourseId[]>;
}

export const TRAINING_GRANTS_KEY = "training.grants";
export const EMPTY_TRAINING_GRANTS: TrainingGrants = {
  users: {},
  profiles: {},
};

const courseList = (v: unknown): TrainingCourseId[] =>
  Array.isArray(v)
    ? [
        ...new Set(
          v
            .filter(isTrainingCourseId)
            .filter((c) => c !== TRAINING_MASTER_COURSE),
        ),
      ]
    : [];

/** Lê o que está gravado, só com chaves e cursos válidos. */
export function parseTrainingGrants(value: unknown): TrainingGrants {
  const out: TrainingGrants = { users: {}, profiles: {} };
  if (!value || typeof value !== "object") return out;
  for (const part of ["users", "profiles"] as const) {
    const map = (value as Record<string, unknown>)[part];
    if (!map || typeof map !== "object" || Array.isArray(map)) continue;
    for (const [key, list] of Object.entries(map)) {
      const courses = courseList(list);
      if (key && courses.length) out[part][key] = courses;
    }
  }
  return out;
}

/** Chaves de perfil do login: o papel e cada função. */
export const trainingProfileKeys = (
  user: Pick<User, "role"> & { functions?: readonly string[] | null },
) => [`role:${user.role}`, ...(user.functions ?? []).map((f) => `fn:${f}`)];

/**
 * Os cursos de um login pelo papel e pelas telas que ele abre:
 * - Equipe (Book à Consulta): equipe Wellmix que abre o Book ou a Consulta
 *   (GP, Comprador e quem mais trabalha o book);
 * - Cadastrar produto: equipe Wellmix que abre o Cadastrar produto;
 * - Fornecedor: login de fornecedor (Fornecedor, Trading, Supplier, Factory);
 * - Despachante: login de despachante (Mesa do NCM);
 * - Boas-vindas ao portal: todo login (também o cliente e os demais parceiros);
 * - Usuários da empresa: só o usuário master da empresa parceira (`master`).
 * O administrador tem todos. Por cima, o que foi liberado a mais para a
 * pessoa ou para o perfil dela (`grants`).
 */
export function trainingCoursesFor(
  user: Pick<User, "role"> & {
    id?: string;
    functions?: readonly string[] | null;
  },
  screens: ReadonlySet<string>,
  grants: TrainingGrants = EMPTY_TRAINING_GRANTS,
  /** O login é o usuário master da empresa dele (`isCompanyMaster`). */
  master = false,
): TrainingCourseId[] {
  if (user.role === "admin") return [...TRAINING_COURSE_IDS];
  const set = new Set<TrainingCourseId>(
    trainingRoleCourses(user, screens, master),
  );
  for (const c of (user.id && grants.users[user.id]) || []) set.add(c);
  for (const key of trainingProfileKeys(user))
    for (const c of grants.profiles[key] ?? []) set.add(c);
  return TRAINING_COURSE_IDS.filter((c) => set.has(c));
}

/** Só a regra do papel (sem o liberado a mais). */
export function trainingRoleCourses(
  user: Pick<User, "role">,
  screens: ReadonlySet<string>,
  master = false,
): TrainingCourseId[] {
  if (user.role === "admin") return [...TRAINING_COURSE_IDS];
  const out: TrainingCourseId[] = ["boas-vindas"];
  if (master) out.push(TRAINING_MASTER_COURSE);
  if (user.role === "operator") {
    if (screens.has("booking") || screens.has("quotes")) out.push("equipe");
    if (screens.has("productRegistration")) out.push("cadastro");
    return out;
  }
  if (user.role === "supplier") out.push("fornecedor");
  if (user.role === "broker") out.push("despachante");
  return out;
}

export interface TrainingAccess {
  /** Cursos que o login vê e abre. */
  courses: TrainingCourseId[];
  /** Vê tudo em prévia (administradores e o Well, antes ou depois da liberação). */
  preview: boolean;
  /** Abre o painel de acompanhamento. */
  panel: boolean;
  /**
   * Painel só do time de uma empresa (dono, 18/12/2026): o fornecedor vê o
   * andamento dos logins da empresa dele, sem liberar cursos. Nulo = todos
   * (administradores e o Well).
   */
  panelParty?: string | null;
  /** O andamento do login é gravado (nunca na visão por perfil). */
  records: boolean;
  /**
   * Cursos liberados a mais, fora do papel (dono, 15/12/2026): o card mostra
   * a etiqueta "Extra".
   */
  extra: TrainingCourseId[];
}

/**
 * O que o login vê no treinamento. A visão por perfil do administrador vê o
 * curso do perfil como se estivesse liberado, para conferir antes de soltar.
 */
export function trainingAccessFor(
  user:
    | (Pick<User, "role" | "email"> & {
        id: string;
        functions?: readonly string[] | null;
        partyId?: string | null;
      })
    | null
    | undefined,
  screens: ReadonlySet<string>,
  released: boolean,
  grants: TrainingGrants = EMPTY_TRAINING_GRANTS,
  /** O login é o usuário master da empresa dele (`isCompanyMaster`). */
  master = false,
): TrainingAccess {
  const none = {
    courses: [],
    preview: false,
    panel: false,
    records: false,
    extra: [],
  };
  if (!user) return none;
  const extraOf = (courses: TrainingCourseId[]) => {
    const byRole = new Set(trainingRoleCourses(user, screens, master));
    return courses.filter((c) => !byRole.has(c));
  };
  if (isProfileView(user)) {
    const courses = trainingCoursesFor(user, screens, grants);
    return { ...none, courses, extra: extraOf(courses) };
  }
  if (canSeeTrainingPreview(user))
    return {
      courses: [...TRAINING_COURSE_IDS],
      preview: true,
      panel: true,
      records: true,
      extra: [],
    };
  if (!released) return none;
  const courses = trainingCoursesFor(user, screens, grants, master);
  // O fornecedor (Supplier, Trading, Factory e GP entram como fornecedor) acompanha o
  // time da própria empresa (dono, 18/12/2026).
  const team = user.role === "supplier" && user.partyId ? user.partyId : null;
  return {
    courses,
    preview: false,
    panel: !!team,
    ...(team ? { panelParty: team } : {}),
    records: true,
    extra: extraOf(courses),
  };
}

/** As linhas do painel que o login pode ver: todas, ou só as do time da empresa dele. */
export function trainingPanelScope<R extends { partyId: string | null }>(
  rows: readonly R[],
  access: Pick<TrainingAccess, "panel" | "panelParty">,
): R[] {
  if (!access.panel) return [];
  return access.panelParty
    ? rows.filter((r) => r.partyId === access.panelParty)
    : [...rows];
}

/** Língua padrão do curso para o login (chinês para quem usa o portal em chinês). */
export function trainingLangFor(
  course: TrainingCourseId,
  locale: string | null | undefined,
  asked?: unknown,
): TrainingLang {
  const langs = trainingCourseInfo(course).langs;
  if (isTrainingLang(asked) && langs.includes(asked)) return asked;
  return locale === "zh" && langs.includes("zh") ? "zh" : langs[0];
}

/** O login abre os arquivos deste curso (a entrada `inicio`, só na prévia)? */
export function canOpenTrainingFiles(access: TrainingAccess, course: string) {
  if (course === "inicio") return access.preview;
  return isTrainingCourseId(course) && access.courses.includes(course);
}
