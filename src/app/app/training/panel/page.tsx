import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  formatDate,
  Input,
  PageHeader,
  Progress,
  rowClass,
  Select,
  Stat,
  Table,
  Td,
  Th,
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
  TRAINING_PATH,
  type TrainingCourseId,
} from "@/lib/training";
import {
  filterTrainingPanel,
  trainingModuleLines,
  trainingPanelStats,
  TRAINING_WATCHED_PERCENT,
} from "@/lib/training-panel";
import { formatTrainingTime } from "@/lib/training-progress";
import { saveTrainingGrantAction } from "@/app/app/actions/training";
import { TRAINING_STATUS_TONE } from "../_components/status";

/**
 * Painel de acompanhamento do treinamento (dono, 15/12/2026;
 * docs/TRAINING.md, seção 7.2): quem tem cada curso, quem concluiu, notas,
 * tempo e o detalhe por módulo, com filtros e CSV; e a liberação de cursos a
 * mais para uma pessoa ou um perfil (seção 7.3). Só os administradores e o
 * Well (fora da visão por perfil).
 */

const STATUSES = ["not_started", "in_progress", "passed", "failed"] as const;
const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

export default async function TrainingPanelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${TRAINING_PATH}/panel`);
  if (!(await trainingAccessOf(user)).panel) notFound();
  const t = await getT();
  const params = await searchParams;
  const filter = {
    course: one(params.course) ?? null,
    status: one(params.status) ?? null,
    kind: one(params.kind) ?? null,
    q: one(params.q) ?? null,
  };
  const [all, options, settings] = await Promise.all([
    trainingPanelRows(),
    trainingGrantOptions(),
    getSettings(),
  ]);
  const rows = filterTrainingPanel(all, filter);
  const stats = trainingPanelStats(rows);
  const query = new URLSearchParams(
    Object.entries(filter).filter((e): e is [string, string] => !!e[1]),
  ).toString();
  const courseTitle = (c: string) =>
    t(`training.course.${c}.title` as DictionaryKey);

  return (
    <>
      <PageHeader
        title={t("training.panel.title")}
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          <Stat
            compact
            label={t("training.panel.stat.people")}
            value={stats.people}
          />
          <Stat
            compact
            label={t("training.panel.stat.done")}
            value={stats.byStatus.passed}
          />
          <Stat
            compact
            label={t("training.panel.stat.progress")}
            value={stats.byStatus.in_progress}
          />
          <Stat
            compact
            label={t("training.panel.stat.notStarted")}
            value={stats.byStatus.not_started}
          />
          <Stat
            compact
            tone={stats.byStatus.failed ? "danger" : "neutral"}
            label={t("training.panel.stat.failed")}
            value={stats.byStatus.failed}
          />
          <Stat
            compact
            label={t("training.panel.stat.avgScore")}
            value={stats.avgFinal ?? "—"}
          />
          <Stat
            compact
            label={t("training.panel.stat.avgDays")}
            value={stats.avgDays ?? "—"}
          />
          <Stat
            compact
            label={t("training.panel.stat.avgTime")}
            value={
              stats.avgSeconds != null
                ? formatTrainingTime(stats.avgSeconds)
                : "—"
            }
          />
        </div>

        <Card title={t("training.panel.byCourse")}>
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("training.panel.col.course")}</Th>
                <Th>{t("training.panel.stat.people")}</Th>
                <Th>{t("training.panel.stat.done")}</Th>
                <Th>{t("training.panel.stat.progress")}</Th>
                <Th>{t("training.panel.stat.notStarted")}</Th>
                <Th>{t("training.panel.stat.failed")}</Th>
                <Th>{t("training.panel.stat.avgScore")}</Th>
              </tr>
            </thead>
            <tbody>
              {TRAINING_COURSE_IDS.map((c) => {
                const s = trainingPanelStats(
                  filterTrainingPanel(all, { ...filter, course: c }),
                );
                return (
                  <tr key={c} className={rowClass} data-training-course-row={c}>
                    <Td>
                      <Link
                        href={`?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(query)), course: c })}`}
                        className="font-medium text-brand-700 hover:underline"
                      >
                        {courseTitle(c)}
                      </Link>
                    </Td>
                    <Td>{s.rows}</Td>
                    <Td>{s.byStatus.passed}</Td>
                    <Td>{s.byStatus.in_progress}</Td>
                    <Td>{s.byStatus.not_started}</Td>
                    <Td>{s.byStatus.failed}</Td>
                    <Td>{s.avgFinal ?? "—"}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>

        <Card
          title={t("training.panel.people")}
          actions={
            <a
              href={`${TRAINING_PATH}/panel/export${query ? `?${query}` : ""}`}
              className="text-sm font-medium text-brand-700 hover:underline"
              data-training-csv
            >
              {t("training.panel.csv")}
            </a>
          }
        >
          <form className="mb-3 flex flex-wrap items-end gap-2" method="get">
            <Field label={t("training.panel.filter.course")}>
              <Select name="course" defaultValue={filter.course ?? ""}>
                <option value="">{t("training.panel.filter.all")}</option>
                {TRAINING_COURSE_IDS.map((c) => (
                  <option key={c} value={c}>
                    {courseTitle(c)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("training.panel.filter.status")}>
              <Select name="status" defaultValue={filter.status ?? ""}>
                <option value="">{t("training.panel.filter.all")}</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`training.status.${s}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("training.panel.filter.kind")}>
              <Select name="kind" defaultValue={filter.kind ?? ""}>
                <option value="">{t("training.panel.filter.all")}</option>
                <option value="team">{t("training.panel.filter.team")}</option>
                <option value="external">
                  {t("training.panel.filter.external")}
                </option>
              </Select>
            </Field>
            <Field label={t("training.panel.col.person")}>
              <Input name="q" defaultValue={filter.q ?? ""} />
            </Field>
            <Button type="submit">{t("training.panel.filter.apply")}</Button>
          </form>
          {rows.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>{t("training.panel.col.person")}</Th>
                  <Th>{t("training.panel.col.company")}</Th>
                  <Th>{t("training.panel.col.course")}</Th>
                  <Th>{t("training.panel.col.lang")}</Th>
                  <Th>{t("training.panel.col.status")}</Th>
                  <Th>{t("training.panel.col.percent")}</Th>
                  <Th>{t("training.panel.col.modules")}</Th>
                  <Th>{t("training.panel.col.watched")}</Th>
                  <Th>{t("training.panel.col.final")}</Th>
                  <Th>{t("training.panel.col.quizAvg")}</Th>
                  <Th>{t("training.panel.col.time")}</Th>
                  <Th>{t("training.panel.col.started")}</Th>
                  <Th>{t("training.panel.col.last")}</Th>
                  <Th>{t("training.panel.col.passed")}</Th>
                  <Th>{t("training.panel.col.days")}</Th>
                  <Th>{t("training.panel.detail")}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <PanelRow key={`${r.userId}-${r.course}`} row={r} t={t} />
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty>{t("training.panel.empty")}</Empty>
          )}
        </Card>

        <GrantsCard
          options={options}
          t={t}
          saved={params.saved === "1"}
          error={one(params.error)}
        />
      </div>
    </>
  );
}

type T = Awaited<ReturnType<typeof getT>>;

function PanelRow({ row: r, t }: { row: TrainingPanelRow; t: T }) {
  const s = r.summary;
  const lines = trainingModuleLines(r.progress);
  return (
    <tr className={rowClass} data-training-row={`${r.email}:${r.course}`}>
      <Td>
        <div className="font-medium text-zinc-900">{r.name}</div>
        <div className="text-xs text-zinc-500">
          {r.email}
          {r.active ? "" : ` · ${t("training.panel.inactive")}`}
        </div>
      </Td>
      <Td>
        {r.company ?? t("training.panel.filter.team")}
        <div className="text-xs text-zinc-500">
          {t(`role.${r.role}` as DictionaryKey)}
        </div>
      </Td>
      <Td>
        {t(`training.course.${r.course}.title` as DictionaryKey)}
        <div className="text-xs text-zinc-500">
          {r.origin === "grant" ? (
            <Badge tone="info">{t("training.card.extra")}</Badge>
          ) : null}{" "}
          {t(`training.panel.origin.${r.origin}` as DictionaryKey)}
        </div>
      </Td>
      <Td>{r.lang ? t(`training.hub.lang.${r.lang}`) : "—"}</Td>
      <Td>
        <Badge tone={TRAINING_STATUS_TONE[s.status]}>
          {t(`training.status.${s.status}` as DictionaryKey)}
        </Badge>
      </Td>
      <Td>
        <div className="w-24 space-y-1">
          <Progress percent={s.percent} />
          <span className="text-xs text-zinc-600">{s.percent}%</span>
        </div>
      </Td>
      <Td>
        {s.modulesPassed}/{s.modules}
      </Td>
      <Td>
        {s.modulesWatched}/{s.modules}
      </Td>
      <Td>
        {s.finalBest ?? "—"}
        {s.finalAttempts ? (
          <div className="text-xs text-zinc-500">
            {t("training.panel.col.attempts")}: {s.finalAttempts}
          </div>
        ) : null}
      </Td>
      <Td>{s.quizAverage ?? "—"}</Td>
      <Td>{s.activeSeconds ? formatTrainingTime(s.activeSeconds) : "—"}</Td>
      <Td>{formatDate(s.startedAt, t)}</Td>
      <Td>{formatDate(s.lastAt, t)}</Td>
      <Td>{formatDate(s.passedAt, t)}</Td>
      <Td>{s.daysToPass ?? "—"}</Td>
      <Td>
        {r.progress ? (
          <details className="min-w-64" data-training-detail>
            <summary className="cursor-pointer text-sm font-medium text-brand-700">
              {t("training.panel.detail")}
            </summary>
            <table className="mt-2 w-full text-xs">
              <thead>
                <tr className="text-left text-zinc-500">
                  <th className="pr-2">{t("training.panel.detail.module")}</th>
                  <th className="pr-2" title={`≥ ${TRAINING_WATCHED_PERCENT}%`}>
                    {t("training.panel.detail.video")}
                  </th>
                  <th className="pr-2">
                    {t("training.panel.detail.practice")}
                  </th>
                  <th className="pr-2">{t("training.panel.detail.quiz")}</th>
                  <th>{t("training.panel.detail.passedAt")}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((m) => (
                  <tr key={m.id} className="border-t border-zinc-100">
                    <td className="py-1 pr-2">{m.title}</td>
                    <td className="pr-2">
                      {m.watched != null ? `${m.watched}%` : "—"}
                    </td>
                    <td className="pr-2">
                      {m.practices ? `${m.practicesDone}/${m.practices}` : "—"}
                    </td>
                    <td className="pr-2">{m.quizBest ?? "—"}</td>
                    <td>{formatDate(m.passedAt, t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {r.progress.finalAttempts.length ? (
              <ul className="mt-2 space-y-0.5 text-xs text-zinc-600">
                {r.progress.finalAttempts.map((a) => (
                  <li key={a.n}>
                    {t("training.panel.detail.attempt", {
                      n: a.n,
                      score: a.score,
                      correct: a.correct,
                      total: a.total,
                      date: formatDate(a.finishedAt, t),
                    })}
                  </li>
                ))}
              </ul>
            ) : null}
          </details>
        ) : (
          <span className="text-xs text-zinc-500">
            {t("training.panel.detail.none")}
          </span>
        )}
      </Td>
    </tr>
  );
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
      {TRAINING_COURSE_IDS.map((c) => (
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
