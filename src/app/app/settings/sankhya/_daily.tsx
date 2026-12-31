import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { Alert, Badge, Card, TextLink } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { getServerLoad } from "@/lib/integrations/sankhya-load-queue";
import { getFullLoadProgress } from "@/lib/integrations/sankhya-full-load";
import {
  DAILY_REGISTRY_ENTITIES,
  dailyRunning,
  getSankhyaDaily,
} from "@/lib/services/sankhya-daily";
import { readSupplierLots } from "@/lib/services/supplier-lot";
import { sankhyaDailyStartAction } from "../../actions/sankhya-integration";
import { one } from "./_shared";
import { formatDateTime } from "@/lib/dates";

/*
 * Rodada diária do Sankhya (aba Carga do Sankhya; docs/SANKHYA.md, "Rodada
 * diária"): a situação da rodada que recarrega os cadastros e, em seguida, os
 * pedidos, sozinha, todo dia; os cadastros que ficaram de fora, com o erro; e
 * o "Rodar agora". O andamento de cada cadastro está na tabela da Carga
 * completa, logo abaixo.
 */

type Params = Record<string, string | string[] | undefined>;

const START_REASONS = ["started", "mode", "running", "busy", "no_user"];

export async function DailyCard({ t, q }: { t: Translate; q: Params }) {
  const [daily, server, images, lots] = await Promise.all([
    getSankhyaDaily(),
    getServerLoad(),
    getFullLoadProgress("productImages"),
    readSupplierLots(),
  ]);
  const running = dailyRunning(daily);
  const fmt = (iso: string | null | undefined) => formatDateTime(iso, t);
  const entity = (e: string) =>
    t(`sankhyaLoad.full.entity.${e}` as DictionaryKey);
  const started = one(q.daily);
  const failed = daily.registry?.failed ?? [];

  return (
    <Card title={t("sankhyaLoad.daily.title")}>
      <div id="daily" className="scroll-mt-4" />
      <p className="mb-3 text-sm text-zinc-600">
        {t("sankhyaLoad.daily.hint", {
          // Só o nome do cadastro (sem a view entre parênteses).
          list: DAILY_REGISTRY_ENTITIES.map((e) =>
            entity(e).replace(/\s*\(.*\)\s*$/, ""),
          ).join(", "),
        })}
      </p>
      {started && START_REASONS.includes(started) ? (
        <div className="mb-3">
          <Alert tone={started === "started" ? "success" : "warning"}>
            {t(`sankhyaLoad.daily.start.${started}` as DictionaryKey)}
          </Alert>
        </div>
      ) : null}
      <div
        className="flex flex-wrap items-start gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-sm"
        data-sankhya-daily={daily.phase}
      >
        <div className="grid flex-1 gap-1">
          <p className="font-medium text-zinc-800">
            {running ? (
              <>
                <Badge tone="info">{t("sankhyaLoad.daily.running")}</Badge>{" "}
              </>
            ) : null}
            {daily.phase === "failed"
              ? t("sankhyaOrders.daily.failed", {
                  phase: t(
                    `sankhyaOrders.daily.phase.${daily.failedAt ?? "copy"}` as DictionaryKey,
                  ),
                  error: daily.error ?? "—",
                })
              : t(`sankhyaOrders.daily.phase.${daily.phase}` as DictionaryKey)}
          </p>
          {daily.startedAt ? (
            <p className="text-xs text-zinc-600">
              {t("sankhyaLoad.daily.started", { date: fmt(daily.startedAt) })}
              {daily.finishedAt
                ? ` ${t("sankhyaLoad.daily.finished", { date: fmt(daily.finishedAt) })}`
                : ""}
            </p>
          ) : null}
          <p className="text-xs text-zinc-600">
            {t("sankhyaLoad.daily.registry", {
              date: fmt(daily.lastRegistryAt),
            })}
          </p>
          {failed.length ? (
            <div className="text-xs text-red-700" data-sankhya-daily-failed>
              <p className="font-medium">
                {t("sankhyaLoad.daily.failed", {
                  date: fmt(daily.registry?.finishedAt ?? daily.startedAt),
                })}
              </p>
              <ul className="ml-4 list-disc">
                {failed.map((f) => (
                  <li key={f.entity}>
                    {entity(f.entity)}: {f.error}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-xs text-zinc-600">
            {t("sankhyaLoad.daily.orders", { date: fmt(daily.lastSuccessAt) })}{" "}
            <TextLink href="/app/settings/sankhya?tab=load#orders-load">
              {t("sankhyaLoad.daily.ordersLink")}
            </TextLink>
          </p>
          <p className="text-xs text-zinc-600">
            {t(
              images.done
                ? "sankhyaLoad.daily.images.done"
                : images.startedAt
                  ? "sankhyaLoad.daily.images.running"
                  : "sankhyaLoad.daily.images.never",
              { date: fmt(images.updatedAt) },
            )}
          </p>
          <p className="text-xs text-zinc-600" data-supplier-lots>
            {lots.field
              ? t("serviceOrder.lots.found", {
                  field: lots.field,
                  matched: String(lots.matched),
                  total: String(lots.total),
                  date: fmt(lots.checkedAt),
                })
              : lots.checkedAt
                ? t("serviceOrder.lots.missing", { date: fmt(lots.checkedAt) })
                : t("serviceOrder.lots.never")}
          </p>
        </div>
        {!running && !server.active ? (
          <form action={sankhyaDailyStartAction}>
            <SubmitButton
              variant="secondary"
              pendingText="…"
              confirmText={t("sankhyaLoad.daily.runConfirm")}
            >
              {t("sankhyaLoad.daily.run")}
            </SubmitButton>
          </form>
        ) : null}
      </div>
    </Card>
  );
}
