import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getLocale, getT } from "@/i18n/server";
import { Badge, Card, cx, PageHeader } from "@/components/ui";
import {
  canSeeTrainingPreview,
  isTrainingLang,
  TRAINING_LANGS,
  TRAINING_PATH,
  trainingPlayerSrc,
  type TrainingLang,
} from "@/lib/training";

/**
 * Treinamento do Portal (docs/TRAINING.md): todo login abre, pelo capelo da
 * barra vermelha ou pelo endereço. Só exige estar logado (sem controle de
 * telas). A área de conteúdo segue em branco para todos; o Treinamento do
 * Fornecedor aparece em prévia (seção 5, dono, 07/12/2026) só para os
 * administradores e os logins do Well, até o dono liberar. Desde 10/12/2026
 * (seção 6), o quadro abre o portal de treinamento: a entrada com todos os
 * cursos (Fornecedor, Equipe, Cadastrar produto, Despachante).
 */
export default async function TrainingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${TRAINING_PATH}`);
  const t = await getT();
  const preview = canSeeTrainingPreview(user);
  let lang: TrainingLang = "pt";
  if (preview) {
    const asked = (await searchParams).lang;
    lang = isTrainingLang(asked)
      ? asked
      : (await getLocale()) === "zh"
        ? "zh"
        : "pt";
  }
  const src = trainingPlayerSrc("inicio", lang);
  return (
    <>
      <PageHeader title={t("training.title")} />
      {/* Área de conteúdo do treinamento: em branco até a liberação. */}
      <div data-training-content />
      {preview ? (
        <Card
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
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warning">{t("training.preview.badge")}</Badge>
              <p className="text-sm text-zinc-600">
                {t("training.hub.about")}
              </p>
            </div>
            <nav
              className="inline-flex rounded-xl bg-zinc-100 p-1"
              aria-label={t("training.lang.label")}
            >
              {TRAINING_LANGS.map((l) => (
                <Link
                  key={l}
                  href={`${TRAINING_PATH}?lang=${l}`}
                  aria-current={l === lang ? "page" : undefined}
                  data-training-lang={l}
                  className={cx(
                    "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                    l === lang
                      ? "bg-white text-zinc-900 shadow-sm"
                      : "text-zinc-600 hover:text-zinc-900",
                  )}
                >
                  {t(`training.hub.lang.${l}`)}
                </Link>
              ))}
            </nav>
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
      ) : null}
    </>
  );
}
