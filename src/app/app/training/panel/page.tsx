import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Button,
  Card,
  Empty,
  Field,
  formatDate,
  PageHeader,
  Select,
} from "@/components/ui";
import { functionLabel } from "@/lib/auth/function-access";
import { ROLES } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import {
  trainingAccessOf,
  trainingGrantOptions,
  trainingPanelRows,
  type TrainingPanelRow,
} from "@/lib/services/training";
import {
  TRAINING_COURSE_IDS,
  TRAINING_GRANT_COURSES,
  TRAINING_PATH,
  trainingPanelScope,
  type TrainingCourseId,
} from "@/lib/training";
import { trainingModuleLines } from "@/lib/training-panel";
import { formatTrainingTime } from "@/lib/training-progress";
import { saveTrainingGrantAction } from "@/app/app/actions/training";
import { TrainingBoard, type BoardRow } from "./_components/training-board";

/**
 * Painel de acompanhamento do treinamento (dono, 15/12/2026;
 * docs/TRAINING.md, seção 7.2): quem tem cada curso, quem concluiu, notas,
 * tempo e o detalhe por módulo, com filtros e CSV; e a liberação de cursos a
 * mais para uma pessoa ou um perfil (seção 7.3). Só os administradores e o
 * Well (fora da visão por perfil).
 */

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

export default async function TrainingPanelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${TRAINING_PATH}/panel`);
  const access = await trainingAccessOf(user);
  if (!access.panel) notFound();
  // O fornecedor vê só o time da empresa dele, sem liberar cursos (dono, 18/12/2026).
  const team = access.panelParty ?? null;
  const t = await getT();
  const params = await searchParams;
  const filter = {
    course: one(params.course) ?? null,
    status: one(params.status) ?? null,
    kind: one(params.kind) ?? null,
    q: one(params.q) ?? null,
  };
  const [everyone, options, settings] = await Promise.all([
    trainingPanelRows(),
    team ? null : trainingGrantOptions(),
    getSettings(),
  ]);
  const all = trainingPanelScope(everyone, access);
  const teamCompany = team
    ? (all.find((r) => r.company)?.company ?? null)
    : null;
  const courseTitle = (c: string) =>
    t(`training.course.${c}.title` as DictionaryKey);
  const boardRows = boardRowsOf(all, t);

  return (
    <>
      <PageHeader
        title={team ? t("training.panel.teamTitle") : t("training.panel.title")}
        subtitle={
          team
            ? t("training.panel.teamHint", { company: teamCompany ?? "" })
            : undefined
        }
        actions={
          <Link
            href={TRAINING_PATH}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            ← {t("training.title")}
          </Link>
        }
      />
      <div className="space-y-4" data-training-panel>
        {team ? null : (
          <p
            className={
              settings.trainingReleased
                ? "rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200"
                : "rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-inset ring-amber-200"
            }
            data-training-released={String(settings.trainingReleased)}
          >
            {settings.trainingReleased
              ? t("training.panel.releasedOn")
              : t("training.panel.releasedOff")}
          </p>
        )}

        <TrainingBoard
          rows={boardRows}
          courses={TRAINING_COURSE_IDS.filter(
            (c) => !team || all.some((r) => r.course === c),
          ).map((c) => ({
            id: c,
            title: courseTitle(c),
          }))}
          labels={boardLabels(t)}
          initial={{
            course: filter.course ?? "",
            status: filter.status ?? "",
            kind: filter.kind ?? "",
            q: filter.q ?? "",
          }}
          exportPath={`${TRAINING_PATH}/panel/export`}
          teamOnly={!!team}
        />

        {options ? (
          <GrantsCard
            options={options}
            t={t}
            saved={params.saved === "1"}
            error={one(params.error)}
          />
        ) : null}
      </div>
    </>
  );
}

type T = Awaited<ReturnType<typeof getT>>;

const DAY = 86_400_000;

function boardRowsOf(rows: readonly TrainingPanelRow[], t: T): BoardRow[] {
  const now = Date.now();
  return rows.map((r) => toBoardRow(r, t, now));
}

/** A linha do painel pronta para a tela (textos, datas e tempos formatados). */
function toBoardRow(r: TrainingPanelRow, t: T, now: number): BoardRow {
  const s = r.summary;
  const lastMs = s.lastAt ? new Date(s.lastAt).getTime() : NaN;
  return {
    key: `${r.email}:${r.course}`,
    userId: r.userId,
    name: r.name,
    email: r.email,
    active: r.active,
    company: r.company ?? t("training.panel.filter.team"),
    roleLabel: t(`role.${r.role}` as DictionaryKey),
    team: r.role === "admin" || r.role === "operator",
    course: r.course,
    courseTitle: t(`training.course.${r.course}.title` as DictionaryKey),
    extra: r.origin === "grant",
    originLabel: t(`training.panel.origin.${r.origin}` as DictionaryKey),
    langLabel: r.lang ? t(`training.hub.lang.${r.lang}`) : null,
    status: s.status,
    percent: s.percent,
    modules: s.modules,
    modulesPassed: s.modulesPassed,
    modulesWatched: s.modulesWatched,
    finalBest: s.finalBest,
    finalAttempts: s.finalAttempts,
    quizAverage: s.quizAverage,
    activeSeconds: s.activeSeconds,
    time: s.activeSeconds ? formatTrainingTime(s.activeSeconds) : "—",
    started: formatDate(s.startedAt, t),
    last: formatDate(s.lastAt, t),
    passed: formatDate(s.passedAt, t),
    lastAt: s.lastAt ?? "",
    daysToPass: s.daysToPass,
    idleDays:
      s.status !== "not_started" && Number.isFinite(lastMs)
        ? Math.floor((now - lastMs) / DAY)
        : null,
    opened: !!r.progress,
    moduleLines: trainingModuleLines(r.progress).map((m) => ({
      id: m.id,
      title: m.title,
      final: m.final,
      watched: m.watched,
      practicesDone: m.practicesDone,
      practices: m.practices,
      quizBest: m.quizBest,
      passedAt: m.passedAt ? formatDate(m.passedAt, t) : null,
    })),
    attempts: (r.progress?.finalAttempts ?? []).map((a) =>
      t("training.panel.detail.attempt", {
        n: a.n,
        score: a.score,
        correct: a.correct,
        total: a.total,
        date: formatDate(a.finishedAt, t),
      }),
    ),
  };
}

/** Os textos do painel interativo, no idioma de quem vê. */
function boardLabels(t: T): Record<string, string> {
  const k = (key: string) => t(key as DictionaryKey);
  return {
    "status.not_started": k("training.status.not_started"),
    "status.in_progress": k("training.status.in_progress"),
    "status.passed": k("training.status.passed"),
    "status.failed": k("training.status.failed"),
    "stat.passed": k("training.panel.stat.done"),
    "stat.in_progress": k("training.panel.stat.progress"),
    "stat.not_started": k("training.panel.stat.notStarted"),
    "stat.failed": k("training.panel.stat.failed"),
    people: k("training.panel.stat.people"),
    avgScore: k("training.panel.stat.avgScore"),
    avgDays: k("training.panel.stat.avgDays"),
    avgTime: k("training.panel.stat.avgTime"),
    byCourse: k("training.panel.byCourse"),
    csv: k("training.panel.csv"),
    empty: k("training.panel.empty"),
    all: k("training.panel.filter.all"),
    team: k("training.panel.filter.team"),
    external: k("training.panel.filter.external"),
    inactive: k("training.panel.inactive"),
    extra: k("training.card.extra"),
    colModules: k("training.panel.col.modules"),
    colWatched: k("training.panel.col.watched"),
    colFinal: k("training.panel.col.final"),
    colAttempts: k("training.panel.col.attempts"),
    colQuizAvg: k("training.panel.col.quizAvg"),
    colTime: k("training.panel.col.time"),
    colStarted: k("training.panel.col.started"),
    colLast: k("training.panel.col.last"),
    colPassed: k("training.panel.col.passed"),
    colDays: k("training.panel.col.days"),
    video: k("training.panel.detail.video"),
    practice: k("training.panel.detail.practice"),
    quiz: k("training.panel.detail.quiz"),
    notOpened: k("training.panel.detail.none"),
    doneShare: k("training.board.doneShare"),
    peopleN: k("training.board.peopleN"),
    avgScoreShort: k("training.board.avgScoreShort"),
    attention: k("training.board.attention"),
    attFailed: k("training.board.attFailed"),
    attIdle: k("training.board.attIdle"),
    attNotStarted: k("training.board.attNotStarted"),
    attNone: k("training.board.attNone"),
    attempts: k("training.board.attempts"),
    idleFor: k("training.board.idleFor"),
    idleOne: k("training.board.idleOne"),
    idleToday: k("training.board.idleToday"),
    more: k("training.board.more"),
    peopleTitle: k("training.panel.people"),
    counts: k("training.board.counts"),
    search: k("training.board.search"),
    sort: k("training.board.sort"),
    sortLast: k("training.board.sortLast"),
    sortProgress: k("training.board.sortProgress"),
    sortName: k("training.board.sortName"),
    clear: k("training.board.clear"),
    showMore: k("training.board.showMore"),
    close: k("training.board.close"),
    timeline: k("training.board.timeline"),
    passedOn: k("training.board.passedOn"),
    moduleStarted: k("training.board.moduleStarted"),
    moduleTodo: k("training.board.moduleTodo"),
    attemptsTitle: k("training.board.attemptsTitle"),
  };
}

function GrantsCard({
  options,
  t,
  saved,
  error,
}: {
  options: Awaited<ReturnType<typeof trainingGrantOptions>>;
  t: T;
  saved: boolean;
  error?: string;
}) {
  const courseTitle = (c: string) =>
    t(`training.course.${c}.title` as DictionaryKey);
  const profileOptions = [
    ...ROLES.filter((r) => r !== "admin").map((r) => ({
      key: `role:${r}`,
      label: t("training.grants.role", {
        name: t(`role.${r}` as DictionaryKey),
      }),
    })),
    ...options.functions.map((f) => ({
      key: `fn:${f.key}`,
      label: t("training.grants.function", {
        name: functionLabel(f.key, options.functions, (k) =>
          t(k as DictionaryKey),
        ),
      }),
    })),
  ];
  const userById = new Map(options.users.map((u) => [u.id, u]));
  const profileLabel = new Map(profileOptions.map((p) => [p.key, p.label]));
  const current = [
    ...Object.entries(options.grants.users).map(([key, courses]) => {
      const u = userById.get(key);
      return {
        target: "user" as const,
        key,
        label: u ? `${u.name} (${u.email})` : key,
        courses,
      };
    }),
    ...Object.entries(options.grants.profiles).map(([key, courses]) => ({
      target: "profile" as const,
      key,
      label: profileLabel.get(key) ?? key,
      courses,
    })),
  ];
  const courseBoxes = (checked: readonly TrainingCourseId[] = []) => (
    <div className="flex flex-wrap gap-3">
      {TRAINING_GRANT_COURSES.map((c) => (
        <label key={c} className="inline-flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            name="course"
            value={c}
            defaultChecked={checked.includes(c)}
          />
          {courseTitle(c)}
        </label>
      ))}
    </div>
  );
  return (
    <Card title={t("training.grants.title")}>
      <div id="grants" className="space-y-4" data-training-grants>
        <p className="text-sm text-zinc-600">{t("training.grants.hint")}</p>
        {saved ? (
          <p className="text-sm font-medium text-emerald-700">
            {t("training.grants.saved")}
          </p>
        ) : null}
        {error ? (
          <p className="text-sm font-medium text-red-700">
            {t("training.grants.invalid")}
          </p>
        ) : null}
        <div className="grid gap-4 lg:grid-cols-2">
          <form
            action={saveTrainingGrantAction}
            className="space-y-2 rounded-xl border border-zinc-200 p-3"
            data-training-grant-form="user"
          >
            <input type="hidden" name="target" value="user" />
            <Field label={t("training.grants.person")}>
              <Select name="key" search required defaultValue="">
                <option value="">{t("training.grants.choose")}</option>
                {options.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {u.email} ·{" "}
                    {t(`role.${u.role}` as DictionaryKey)}
                  </option>
                ))}
              </Select>
            </Field>
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-zinc-600">
                {t("training.grants.courses")}
              </legend>
              {courseBoxes()}
            </fieldset>
            <Button type="submit">{t("training.grants.save")}</Button>
          </form>
          <form
            action={saveTrainingGrantAction}
            className="space-y-2 rounded-xl border border-zinc-200 p-3"
            data-training-grant-form="profile"
          >
            <input type="hidden" name="target" value="profile" />
            <Field label={t("training.grants.profile")}>
              <Select name="key" search required defaultValue="">
                <option value="">{t("training.grants.choose")}</option>
                {profileOptions.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-zinc-600">
                {t("training.grants.courses")}
              </legend>
              {courseBoxes()}
            </fieldset>
            <Button type="submit">{t("training.grants.save")}</Button>
          </form>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-zinc-900">
            {t("training.grants.current")}
          </h3>
          {current.length ? (
            <ul className="space-y-2">
              {current.map((g) => (
                <li
                  key={`${g.target}:${g.key}`}
                  className="rounded-xl border border-zinc-200 p-3"
                  data-training-grant={g.key}
                >
                  <form action={saveTrainingGrantAction} className="space-y-2">
                    <input type="hidden" name="target" value={g.target} />
                    <input type="hidden" name="key" value={g.key} />
                    <div className="text-sm font-medium text-zinc-900">
                      {g.label}
                    </div>
                    {courseBoxes(g.courses)}
                    <Button type="submit" variant="secondary">
                      {t("training.grants.save")}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{t("training.grants.none")}</Empty>
          )}
        </div>
      </div>
    </Card>
  );
}
