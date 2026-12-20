import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getSessionUser } from "@/lib/auth/session";
import { GuideOpenButton, GuideTrainingPanel } from "@/components/guide-bubble";
import { canUseGuide } from "@/lib/guide";
import { getLocale, getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Badge,
  Button,
  Card,
  cx,
  Empty,
  PageHeader,
  Progress,
  Select,
} from "@/components/ui";
import { ROLES } from "@/lib/db/schema";
import { functionLabel } from "@/lib/auth/function-access";
import {
  trainingAccessOf,
  trainingGrantOptions,
  trainingSummariesOf,
  trainingViewAs,
} from "@/lib/services/training";
import {
  isTrainingCourseId,
  isTrainingLang,
  TRAINING_LANGS,
  TRAINING_PATH,
  trainingCourseInfo,
  trainingLangFor,
  trainingPlayerSrc,
  type TrainingCourseId,
  type TrainingLang,
} from "@/lib/training";
import type { TrainingSummary } from "@/lib/training-progress";
import { TRAINING_STATUS_TONE } from "./_components/status";
import { trainingGateOf } from "@/lib/auth/access-cache";

/**
 * Treinamento do Portal (docs/TRAINING.md): todo login abre, pelo capelo da
 * barra vermelha ou pelo endereço. Desde 15/12/2026 (seção 7), cada login vê
 * só os cursos dele (pelo papel e pelas telas, mais o liberado a mais pelos
 * administradores e pelo Well), com o andamento gravado; antes da liberação
 * (Configurações, `trainingReleased`), só os administradores e o Well veem os
 * cursos, o painel de acompanhamento e a entrada com todos (prévia, seção 6).
 */

const courseHref = (course: TrainingCourseId, lang?: TrainingLang) =>
  `${TRAINING_PATH}?course=${course}${lang ? `&lang=${lang}` : ""}`;

export default async function TrainingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${TRAINING_PATH}`);
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const access = await trainingAccessOf(user);
  // Guia Wellmix no Treinamento (dono, 15/12/2026; docs/GUIDE.md): quem usa
  // o Guia o tem aqui também, fechado durante a prova final.
  const guide = canUseGuide((await getSessionUser()) ?? user);
  const summaries = access.records
    ? await trainingSummariesOf(user.id, access.courses)
    : {};
  // "Ver como" (dono, 15/12/2026): o Well e os administradores veem os
  // cursos de um tipo de usuário ou de uma pessoa; sem escolha, a visão geral.
  const viewKey =
    access.preview && typeof params.como === "string" ? params.como : null;
  const [view, viewOptions] = access.preview
    ? await Promise.all([trainingViewAs(viewKey), trainingGrantOptions()])
    : [null, null];
  const shown = view
    ? { courses: view.courses, extra: view.extra, summaries: view.summaries }
    : { courses: access.courses, extra: access.extra, summaries };
  const asked = params.course;
  const course =
    isTrainingCourseId(asked) && access.courses.includes(asked) ? asked : null;
  const hubLang: TrainingLang = isTrainingLang(params.lang)
    ? params.lang
    : locale === "zh"
      ? "zh"
      : "pt";
  // Telas liberadas pelo treinamento (docs/TRAINING.md, seção 8): quem veio
  // de uma tela travada (`?locked=<curso>`) lê o porquê e abre o curso; com
  // algum curso por concluir, o aviso dos cadeados do menu.
  const gate = trainingGateOf(user);
  const lockedCourse =
    gate && isTrainingCourseId(params.locked) && !gate.done.has(params.locked)
      ? params.locked
      : null;
  const gatePending = !!gate && gate.courses.some((c) => !gate.done.has(c));
  const panelLink = access.panel ? (
    <Link
      href={`${TRAINING_PATH}/panel`}
      className="text-sm font-medium text-brand-700 hover:underline"
      data-training-panel-link
    >
      {access.panelParty
        ? t("training.panel.teamLink")
        : t("training.panel.link")}
    </Link>
  ) : null;

  return (
    <>
      <PageHeader title={t("training.title")} actions={panelLink} />
      {/* Área de conteúdo do treinamento: os cursos do login (em branco
          para quem ainda não tem curso, antes da liberação). */}
      <div data-training-content className="space-y-4">
        {access.preview ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="warning">{t("training.preview.badge")}</Badge>
          </div>
        ) : null}
        {lockedCourse && !course ? (
          <div
            className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200"
            data-training-locked={lockedCourse}
          >
            <p className="font-semibold">{t("training.gate.lockedTitle")}</p>
            <p className="mt-1">
              {t("training.gate.lockedBody", {
                course: t(
                  `training.course.${lockedCourse}.title` as DictionaryKey,
                ),
              })}
            </p>
            {access.courses.includes(lockedCourse) ? (
              <Link
                href={courseHref(lockedCourse)}
                className="mt-2 inline-block font-medium text-brand-700 hover:underline"
              >
                {t("training.gate.start")}
              </Link>
            ) : null}
          </div>
        ) : gatePending && !course ? (
          <p
            className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-700 ring-1 ring-inset ring-zinc-200"
            data-training-gate-notice
          >
            {t("training.gate.notice")}
          </p>
        ) : null}
        {viewOptions && !course ? (
          <ViewAsForm current={view?.key ?? ""} options={viewOptions} t={t} />
        ) : null}
        {!access.records && access.courses.length ? (
          <p
            className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-inset ring-amber-200"
            data-training-view-only
          >
            {t("training.viewOnly")}
          </p>
        ) : null}
        {course ? (
          <CoursePlayer
            course={course}
            lang={trainingLangFor(course, locale, params.lang)}
            guide={guide}
            t={t}
          />
        ) : shown.courses.length ? (
          <section data-training-courses data-training-view={view?.key ?? ""}>
            <h2 className="mb-3 text-base font-semibold tracking-tight text-zinc-900">
              {view
                ? view.person
                  ? t("training.viewAs.personTitle", { name: view.person.name })
                  : t("training.viewAs.profileTitle")
                : t("training.my.title")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {shown.courses.map((c) => (
                <CourseCard
                  key={c}
                  course={c}
                  summary={shown.summaries[c] ?? null}
                  extra={shown.extra.includes(c)}
                  t={t}
                />
              ))}
            </div>
          </section>
        ) : access.records ? (
          <Empty>{t("training.my.empty")}</Empty>
        ) : null}
      </div>
      {guide && !course ? (
        <GuideTrainingPanel
          title={t("guide.training.title")}
          about={t("guide.training.about")}
        />
      ) : null}
      {access.preview && !course && !view ? (
        <HubPreview lang={hubLang} t={t} />
      ) : null}
    </>
  );
}

type T = Awaited<ReturnType<typeof getT>>;

/** "Ver como": geral, um tipo de usuário (papel ou função) ou uma pessoa. */
function ViewAsForm({
  current,
  options,
  t,
}: {
  current: string;
  options: Awaited<ReturnType<typeof trainingGrantOptions>>;
  t: T;
}) {
  return (
    <form
      method="get"
      action={TRAINING_PATH}
      className="flex flex-wrap items-end gap-2"
      data-training-view-as
    >
      <label className="flex w-full min-w-0 flex-col gap-1 text-sm sm:w-80">
        <span className="text-xs font-medium text-zinc-600">
          {t("training.viewAs.label")}
        </span>
        <Select name="como" defaultValue={current} search className="w-full">
          <option value="">{t("training.viewAs.all")}</option>
          <optgroup label={t("training.viewAs.profiles")}>
            {ROLES.filter((r) => r !== "admin").map((r) => (
              <option key={r} value={`role:${r}`}>
                {t("training.grants.role", {
                  name: t(`role.${r}` as DictionaryKey),
                })}
              </option>
            ))}
            {options.functions.map((f) => (
              <option key={f.key} value={`fn:${f.key}`}>
                {t("training.grants.function", {
                  name: functionLabel(f.key, options.functions, (k) =>
                    t(k as DictionaryKey),
                  ),
                })}
              </option>
            ))}
          </optgroup>
          <optgroup label={t("training.viewAs.people")}>
            {options.users.map((u) => (
              <option key={u.id} value={`user:${u.id}`}>
                {u.name} · {u.email}
              </option>
            ))}
          </optgroup>
        </Select>
      </label>
      <Button type="submit" variant="secondary">
        {t("training.viewAs.submit")}
      </Button>
    </form>
  );
}

function CourseCard({
  course,
  summary,
  extra,
  t,
}: {
  course: TrainingCourseId;
  summary: TrainingSummary | null;
  extra: boolean;
  t: T;
}) {
  const info = trainingCourseInfo(course);
  const status = summary?.status ?? "not_started";
  const minutes = info.minutes.pt ?? Object.values(info.minutes)[0] ?? 0;
  const action =
    status === "not_started"
      ? "training.card.start"
      : status === "in_progress"
        ? "training.card.continue"
        : "training.card.review";
  return (
    <Card className="flex flex-col" dense>
      <div data-training-course={course} className="flex h-full flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-900">
            {t(`training.course.${course}.title` as DictionaryKey)}
            {extra ? (
              <span
                className="ml-2 align-middle"
                title={t("training.card.extra.tip")}
                data-training-extra
              >
                <Badge tone="info">{t("training.card.extra")}</Badge>
              </span>
            ) : null}
          </h3>
          {summary ? (
            <Badge tone={TRAINING_STATUS_TONE[status]}>
              {t(`training.status.${status}` as DictionaryKey)}
            </Badge>
          ) : null}
        </div>
        <p className="text-xs leading-relaxed text-zinc-600">
          {t(`training.course.${course}.about` as DictionaryKey)}
        </p>
        <p className="text-xs text-zinc-500">
          {info.modules === 1
            ? t("training.card.meta.one", { min: minutes })
            : t("training.card.meta", { n: info.modules, min: minutes })}
          {info.langs.length > 1
            ? ` · ${info.langs.map((l) => t(`training.hub.lang.${l}`)).join(" / ")}`
            : ""}
        </p>
        {summary ? (
          <div className="space-y-1" data-training-progress={summary.percent}>
            <Progress percent={summary.percent} />
            <p className="text-xs text-zinc-600">
              {summary.modules === 1
                ? t("training.card.progress.one", {
                    passed: summary.modulesPassed,
                  })
                : t("training.card.progress", {
                    passed: summary.modulesPassed,
                    total: summary.modules,
                  })}
              {summary.finalBest != null
                ? ` · ${t("training.card.final", { score: summary.finalBest })}`
                : ""}
            </p>
          </div>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {info.langs.map((l) => (
            <Link
              key={l}
              href={courseHref(course, info.langs.length > 1 ? l : undefined)}
              data-training-open={`${course}:${l}`}
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              {t(action)}
              {info.langs.length > 1 ? ` · ${t(`training.hub.lang.${l}`)}` : ""}
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}

function CoursePlayer({
  course,
  lang,
  guide,
  t,
}: {
  course: TrainingCourseId;
  lang: TrainingLang;
  guide: boolean;
  t: T;
}) {
  const info = trainingCourseInfo(course);
  const src = trainingPlayerSrc(course, lang);
  const title = t(`training.course.${course}.title` as DictionaryKey);
  return (
    <Card
      title={title}
      actions={
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={TRAINING_PATH}
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            data-training-back
          >
            ← {t("training.back")}
          </Link>
          {guide ? <GuideOpenButton label={t("guide.training.ask")} /> : null}
          <a
            href={src}
            target="_blank"
            rel="noopener"
            className="text-sm font-medium text-brand-700 hover:underline"
            data-training-open-full
          >
            {t("training.openFull")}
          </a>
        </div>
      }
    >
      <div className="space-y-3">
        {info.langs.length > 1 ? (
          <LangSwitch
            current={lang}
            langs={info.langs}
            href={(l) => courseHref(course, l)}
            t={t}
          />
        ) : null}
        <iframe
          key={`${course}-${lang}`}
          src={src}
          title={title}
          data-training-player={lang}
          data-training-player-course={course}
          className="block h-[calc(100dvh-15rem)] min-h-[640px] w-full rounded-xl border border-zinc-200 bg-white"
          allow="fullscreen"
          allowFullScreen
        />
      </div>
    </Card>
  );
}

function LangSwitch({
  current,
  langs,
  href,
  t,
}: {
  current: TrainingLang;
  langs: readonly TrainingLang[];
  href: (l: TrainingLang) => string;
  t: T;
}) {
  return (
    <nav
      className="inline-flex rounded-xl bg-zinc-100 p-1"
      aria-label={t("training.lang.label")}
    >
      {langs.map((l) => (
        <Link
          key={l}
          href={href(l)}
          aria-current={l === current ? "page" : undefined}
          data-training-lang={l}
          className={cx(
            "rounded-lg px-3 py-1.5 text-sm font-medium transition",
            l === current
              ? "bg-white text-zinc-900 shadow-sm"
              : "text-zinc-600 hover:text-zinc-900",
          )}
        >
          {t(`training.hub.lang.${l}`)}
        </Link>
      ))}
    </nav>
  );
}

/** A entrada com todos os cursos (prévia dos administradores e do Well). */
function HubPreview({ lang, t }: { lang: TrainingLang; t: T }) {
  const src = trainingPlayerSrc("inicio", lang);
  return (
    <Card
      className="mt-4"
      title={t("training.hub.title")}
      actions={
        <a
          href={src}
          target="_blank"
          rel="noopener"
          className="text-sm font-medium text-brand-700 hover:underline"
          data-training-open-full
        >
          {t("training.openFull")}
        </a>
      }
    >
      <div data-training-preview="inicio" className="space-y-3">
        <p className="text-sm text-zinc-600">{t("training.hub.about")}</p>
        <LangSwitch
          current={lang}
          langs={TRAINING_LANGS}
          href={(l) => `${TRAINING_PATH}?lang=${l}`}
          t={t}
        />
        <iframe
          key={lang}
          src={src}
          title={t("training.hub.title")}
          data-training-player={lang}
          className="block h-[calc(100dvh-15rem)] min-h-[640px] w-full rounded-xl border border-zinc-200 bg-white"
          allow="fullscreen"
          allowFullScreen
        />
      </div>
    </Card>
  );
}
