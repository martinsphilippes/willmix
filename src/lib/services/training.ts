import "server-only";

import { companyMasterIds } from "@/lib/company-team";
import { getStore, type User } from "@/lib/db";
import { ROLES, type TrainingProgress } from "@/lib/db/schema";
import { accessFromFunctions } from "@/lib/auth/function-access";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { isProfileView } from "@/lib/auth/profile-view";
import { screensFor } from "@/lib/auth/screens";
import { setRawSetting } from "@/lib/settings";
import { PROJECT_MANAGEMENT_EMAILS } from "@/lib/project-management";
import { notify } from "./notifications";
import { loadFunctionDefs } from "./team-functions";
import {
  canSeeTrainingPreview,
  EMPTY_TRAINING_GRANTS,
  parseTrainingGrants,
  TRAINING_COURSE_IDS,
  TRAINING_GRANTS_KEY,
  TRAINING_PATH,
  trainingAccessFor,
  trainingCourseInfo,
  trainingCoursesFor,
  trainingRoleCourses,
  type TrainingAccess,
  type TrainingCourseId,
  type TrainingGrants,
  type TrainingLang,
} from "@/lib/training";
import {
  applyTrainingEvent,
  emptyTrainingProgress,
  summarizeTraining,
  TRAINING_FINAL_ATTEMPTS,
  trainingJustFailed,
  type TrainingEvent,
  type TrainingProgressData,
  type TrainingSummary,
} from "@/lib/training-progress";
import { TRAINING_GATE_KEY, trainingGateApplies } from "@/lib/training-gate";

/*
 * Treinamento por login (dono, 15/12/2026; docs/TRAINING.md, seção 7): quem
 * vê qual curso, o andamento gravado pelo player e o painel do Well.
 */

/** O liberado a mais pelos administradores (pessoa ou perfil). */
export async function loadTrainingGrants(): Promise<TrainingGrants> {
  const [row] = await getStore().list("settings", {
    filter: { key: TRAINING_GRANTS_KEY },
    limit: 1,
  });
  return row ? parseTrainingGrants(row.value) : EMPTY_TRAINING_GRANTS;
}

export async function saveTrainingGrants(grants: TrainingGrants) {
  await setRawSetting(TRAINING_GRANTS_KEY, parseTrainingGrants(grants));
}

/** O que o login da requisição vê no treinamento. */
export async function trainingAccessOf(
  user: User | null,
): Promise<TrainingAccess> {
  if (!user) return trainingAccessFor(null, new Set(), false);
  const screens = screensFor(user);
  // Administradores e o Well veem tudo: sem ir ao banco (os arquivos do
  // player passam por aqui um a um).
  if (canSeeTrainingPreview(user) && !isProfileView(user))
    return trainingAccessFor(user, screens, false);
  const rows = await getStore().list("settings", {
    filter: { key: ["trainingReleased", TRAINING_GRANTS_KEY] },
  });
  const value = (key: string) => rows.find((r) => r.key === key)?.value;
  // O curso "Usuários da empresa" é só do master da empresa (seção 7.13).
  const { isCompanyMaster } = await import("./company-team");
  return trainingAccessFor(
    user,
    screens,
    value("trainingReleased") === true,
    parseTrainingGrants(value(TRAINING_GRANTS_KEY)),
    await isCompanyMaster(user),
  );
}

const asData = (row: TrainingProgress): TrainingProgressData => ({
  lang: (row.lang === "zh" ? "zh" : "pt") as TrainingLang,
  startedAt: row.startedAt,
  lastAt: row.lastAt,
  activeSeconds: row.activeSeconds ?? 0,
  outline: (row.outline ?? []) as TrainingProgressData["outline"],
  modules: (row.modules ?? {}) as TrainingProgressData["modules"],
  finalAttempts: (row.finalAttempts ??
    []) as TrainingProgressData["finalAttempts"],
  finalBest: row.finalBest ?? null,
  passedAt: row.passedAt ?? null,
});

async function findRow(userId: string, course: TrainingCourseId) {
  const [row] = await getStore().list("training_progress", {
    filter: { userId, course },
    limit: 1,
  });
  return row ?? null;
}

/** O andamento do login num curso (nulo se nunca abriu). */
export async function loadTrainingProgress(
  userId: string,
  course: TrainingCourseId,
): Promise<TrainingProgressData | null> {
  const row = await findRow(userId, course);
  return row ? asData(row) : null;
}

/** Os resumos dos cursos do login (cards da página). */
export async function trainingSummariesOf(
  userId: string,
  courses: readonly TrainingCourseId[],
): Promise<Record<string, TrainingSummary>> {
  if (!courses.length) return {};
  const rows = await getStore().list("training_progress", {
    filter: { userId, course: [...courses] },
  });
  return Object.fromEntries(
    courses.map((c) => {
      const row = rows.find((r) => r.course === c);
      return [
        c,
        summarizeTraining(
          row ? asData(row) : null,
          trainingCourseInfo(c).modules,
        ),
      ];
    }),
  );
}

/** Grava um evento do player (cria a linha no primeiro). */
export async function recordTrainingEvent(
  userId: string,
  event: TrainingEvent,
): Promise<TrainingProgressData> {
  const store = getStore();
  const now = new Date().toISOString();
  const course = event.course as TrainingCourseId;
  for (let attempt = 0; attempt < 2; attempt++) {
    const row = await findRow(userId, course);
    const next = applyTrainingEvent(
      row ? asData(row) : emptyTrainingProgress(event.lang, now),
      event,
      now,
    );
    const patch = { ...next };
    const before = row ? asData(row) : null;
    if (row) {
      await store.update("training_progress", row.id, patch);
      await warnIfFailed(userId, course, before, next);
      return next;
    }
    try {
      await store.create("training_progress", { userId, course, ...patch });
      await warnIfFailed(userId, course, before, next);
      return next;
    } catch (error) {
      // Dois eventos ao mesmo tempo no primeiro acesso: o outro criou a
      // linha (índice único); a segunda volta atualiza.
      if (attempt === 1) throw error;
    }
  }
  throw new Error("training_progress");
}

/**
 * Reprovou nas 3 tentativas da prova final: o Well é avisado (dono,
 * 15/12/2026), no sino e pelos canais do aviso. Sem login do Well ativo, os
 * administradores. Falha no aviso não desfaz a tentativa gravada.
 */
async function warnIfFailed(
  userId: string,
  course: TrainingCourseId,
  before: TrainingProgressData | null,
  after: TrainingProgressData,
) {
  if (!trainingJustFailed(before, after)) return;
  try {
    const store = getStore();
    const [trainee, well] = await Promise.all([
      store.get("users", userId).catch(() => null),
      store.list("users", {
        filter: { email: [...PROJECT_MANAGEMENT_EMAILS], active: true },
      }),
    ]);
    const name = trainee?.name || trainee?.email || userId;
    const target = well.length
      ? { userIds: well.map((u) => u.id) }
      : { role: "admin" as const };
    await notify(target, {
      kind: "alert",
      actor: null,
      link: `${TRAINING_PATH}/panel?course=${course}&status=failed`,
      text: (t) => ({
        subject: t("training.notify.failed.subject", { name }),
        body: t("training.notify.failed.body", {
          name,
          course: t(`training.course.${course}.title`),
          max: TRAINING_FINAL_ATTEMPTS,
          best: after.finalBest ?? 0,
        }),
      }),
    });
  } catch (error) {
    console.error("training: aviso de reprovação", error);
  }
}

export interface TrainingPanelRow {
  userId: string;
  name: string;
  email: string;
  role: string;
  /** Equipe Wellmix ou o nome da empresa do parceiro. */
  company: string | null;
  /** A empresa do login (o painel do fornecedor só mostra a dele). */
  partyId: string | null;
  partyType: string | null;
  active: boolean;
  course: TrainingCourseId;
  /** Pelo papel, liberado a mais, ou só com andamento (sem o curso hoje). */
  origin: "role" | "grant" | "history";
  lang: TrainingLang | null;
  summary: TrainingSummary;
  progress: TrainingProgressData | null;
}

/**
 * Uma linha por login e curso: todo login com curso (pelo papel ou liberado
 * a mais) e todo andamento gravado, também de quem não tem mais o curso.
 */
export async function trainingPanelRows(): Promise<TrainingPanelRow[]> {
  const store = getStore();
  const [users, progress, grants] = await Promise.all([
    store.list("users", {}),
    store.list("training_progress", {}),
    loadTrainingGrants(),
  ]);
  const defs = await loadFunctionDefs();
  const partyIds = [
    ...new Set(users.map((u) => u.partyId).filter((v): v is string => !!v)),
  ];
  const parties = partyIds.length
    ? await store.list("parties", { filter: { id: partyIds } })
    : [];
  const partyById = new Map(parties.map((p) => [p.id, p]));
  const progressByKey = new Map(
    progress.map((p) => [`${p.userId}|${p.course}`, p]),
  );
  const masters = companyMasterIds(
    users.filter((u) => !isWellmix(u)),
    new Set(parties.filter((p) => p.type !== "customer").map((p) => p.id)),
  );
  const rows: TrainingPanelRow[] = [];
  for (const u of users) {
    const screens = isWellmix(u)
      ? screensFor(u, accessFromFunctions(u.functions, defs))
      : screensFor(u);
    const master = masters.has(u.id);
    const all = new Set(trainingCoursesFor(u, screens, grants, master));
    const byRole = new Set(trainingRoleCourses(u, screens, master));
    const party = u.partyId ? partyById.get(u.partyId) : undefined;
    for (const course of TRAINING_COURSE_IDS) {
      const row = progressByKey.get(`${u.id}|${course}`);
      if (!all.has(course) && !row) continue;
      // Administradores só entram com andamento (têm todos os cursos).
      if (isAdmin(u) && !row) continue;
      const data = row ? asData(row) : null;
      rows.push({
        userId: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        company: party?.name ?? null,
        partyId: u.partyId ?? null,
        partyType: party?.type ?? null,
        active: u.active !== false && !u.loginSuspended,
        course,
        origin: byRole.has(course)
          ? "role"
          : all.has(course)
            ? "grant"
            : "history",
        lang: data?.lang ?? null,
        summary: summarizeTraining(data, trainingCourseInfo(course).modules),
        progress: data,
      });
    }
  }
  return rows.sort(
    (a, b) =>
      a.course.localeCompare(b.course) || a.name.localeCompare(b.name, "pt"),
  );
}

/** Opções do quadro "Liberar cursos a mais": pessoas ativas e perfis. */
export async function trainingGrantOptions() {
  const [users, defs, grants] = await Promise.all([
    getStore().list("users", { filter: { active: true } }),
    loadFunctionDefs(),
    loadTrainingGrants(),
  ]);
  return {
    users: users
      .filter((u) => !isAdmin(u) && !isProfileView(u))
      .map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt")),
    functions: defs.filter((d) => !d.archived),
    grants,
  };
}

/**
 * "Ver como" da página do treinamento (dono, 15/12/2026; docs/TRAINING.md,
 * seção 7.10): o Well e os administradores escolhem um tipo de usuário
 * (`role:x`, `fn:y`) ou uma pessoa (`user:<id>`) e veem só os cursos dele,
 * com a etiqueta "Extra" no liberado a mais e, na pessoa, o andamento dela.
 * Sem escolha (ou valor desconhecido), `null`: a visão geral, com todos.
 */
export async function trainingViewAs(key: string | null | undefined) {
  if (!key) return null;
  const [defs, grants] = await Promise.all([
    loadFunctionDefs(),
    loadTrainingGrants(),
  ]);
  let who: User | null = null;
  if (key.startsWith("user:")) {
    who = await getStore()
      .get("users", key.slice(5))
      .catch(() => null);
    if (!who) return null;
  } else if (key.startsWith("role:")) {
    const role = key.slice(5);
    if (!(ROLES as readonly string[]).includes(role) || role === "admin")
      return null;
    who = { id: "", role, functions: [] } as unknown as User;
  } else if (key.startsWith("fn:")) {
    const fn = key.slice(3);
    if (!defs.some((d) => d.key === fn)) return null;
    who = { id: "", role: "operator", functions: [fn] } as unknown as User;
  } else return null;
  const screens = isWellmix(who)
    ? screensFor(who, accessFromFunctions(who.functions, defs))
    : screensFor(who);
  const { isCompanyMaster } = await import("./company-team");
  const master = who.id ? await isCompanyMaster(who) : false;
  const courses = isAdmin(who)
    ? [...TRAINING_COURSE_IDS]
    : trainingCoursesFor(who, screens, grants, master);
  const byRole = new Set(trainingRoleCourses(who, screens, master));
  return {
    key,
    courses,
    extra: isAdmin(who) ? [] : courses.filter((c) => !byRole.has(c)),
    summaries: who.id ? await trainingSummariesOf(who.id, courses) : {},
    person: who.id ? { id: who.id, name: who.name } : null,
  };
}

/*
 * Telas liberadas pelo treinamento (dono, 20/12/2026; docs/TRAINING.md,
 * seção 8): a chave e os cursos concluídos do login, para a lente das telas
 * (src/lib/training-gate.ts). Nulo = nada travado: chave desligada,
 * treinamento não liberado, administrador, o Well (que conduz o
 * treinamento), visão por perfil ou banco fora do ar.
 */
export async function trainingGateLensOf(
  user: User,
): Promise<{ courses: TrainingCourseId[]; done: Set<string> } | null> {
  if (isAdmin(user) || isProfileView(user) || canSeeTrainingPreview(user))
    return null;
  try {
    const rows = await getStore().list("settings", {
      filter: { key: ["trainingReleased", TRAINING_GATE_KEY] },
    });
    const on = (key: string) => rows.find((r) => r.key === key)?.value === true;
    if (
      !trainingGateApplies(user, on("trainingReleased"), on(TRAINING_GATE_KEY))
    )
      return null;
    const { isCompanyMaster } = await import("./company-team");
    const courses = trainingRoleCourses(
      user,
      screensFor(user),
      await isCompanyMaster(user),
    );
    const summaries = await trainingSummariesOf(user.id, courses);
    const done = new Set(
      courses.filter((c) => summaries[c]?.status === "passed"),
    );
    return { courses, done };
  } catch (error) {
    console.error("trainingGateLensOf", error);
    return null;
  }
}
