import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import {
  Alert,
  Badge,
  Card,
  FoldCard,
  LinkButton,
  PageHeader,
  Stat,
  Table,
  Td,
  Th,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { batchProgress } from "@/lib/booking-batch";
import { getBatch } from "@/lib/services/booking-batch";
import { bookingPartnerOptions } from "@/lib/services/booking-lots";
import {
  cancelBookingBatchAction,
  replanBookingBatchAction,
  retryBookingBatchAction,
} from "../../../actions/booking-batch";
import { BatchRulesFields, rulesSummary } from "../_components/batch-rules";
import { batchErrorText } from "../_components/batch-errors";
import {
  BATCH_BOOK_TONE,
  BATCH_STATUS_TONE,
} from "../_components/batch-status";
import { BatchRunner } from "../_components/batch-runner";

/*
 * Uma carga de vários books (docs/BOOKING.md, "Importar vários books"): o
 * plano (um book por grupo de planilhas), as regras, os arquivos fora do
 * plano e o andamento. Começar, pausar, continuar, tentar de novo e parar.
 */
// Cada passo da carga importa um book inteiro (fotos e itens) nesta tela.
export const maxDuration = 300;

export default async function BookingBatchDetailPage({
  params,
  searchParams,
}: PageProps<"/app/booking/batch/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/app/booking/batch/${id}`);
  requireScreen(user, "booking");
  if (!isWellmix(user)) redirect("/app/booking");
  const { error } = await searchParams;
  const t = await getT();
  const batch = await getBatch(user, id).catch(() => null);
  if (!batch) notFound();
  const [settings, suppliers] = await Promise.all([
    getSettings(),
    batch.status === "ready" ? bookingPartnerOptions() : Promise.resolve([]),
  ]);
  const p = batchProgress(batch.books);
  const errorText = batchErrorText(
    t,
    typeof error === "string" ? error : null,
    settings.bookingMaxItems,
  );
  const open = batch.status === "ready" || batch.status === "running";
  const queued = p.pending + p.running > 0;
  return (
    <>
      <PageHeader
        t={t}
        title={t("bookingBatch.title")}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={BATCH_STATUS_TONE[batch.status]}>
              {t(`bookingBatch.status.${batch.status}`)}
            </Badge>
            <span className="text-zinc-600" data-batch-rules-summary>
              {rulesSummary(t, batch.rules)}
            </span>
          </span>
        }
        actions={
          <LinkButton href="/app/booking/batch">
            {t("bookingBatch.backToBatches")}
          </LinkButton>
        }
      />
      {errorText ? (
        <div className="mb-3">
          <Alert tone="danger">{errorText}</Alert>
        </div>
      ) : null}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label={t("bookingBatch.stat.files")} value={batch.files.length} />
        <Stat label={t("bookingBatch.stat.books")} value={p.total} />
        <Stat
          label={t("bookingBatch.stat.done")}
          value={p.done}
          tone="success"
        />
        <Stat label={t("bookingBatch.stat.items")} value={p.items} />
        <Stat
          label={t("bookingBatch.stat.errors")}
          value={p.error}
          tone={p.error ? "danger" : "neutral"}
        />
      </div>
      <Card className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <BatchRunner
            batchId={batch.id}
            running={batch.status === "running" && queued}
            canStart={batch.status === "ready" && queued}
            labels={{
              start: t("bookingBatch.start"),
              starting: t("bookingBatch.starting"),
              running: t("bookingBatch.serverRunning"),
              note: t("bookingBatch.serverNote"),
            }}
          />
          <div className="flex flex-wrap gap-2">
            {p.error && batch.status !== "cancelled" ? (
              <form action={retryBookingBatchAction}>
                <input type="hidden" name="batchId" value={batch.id} />
                <SubmitButton data-batch-retry>
                  {t("bookingBatch.retry")}
                </SubmitButton>
              </form>
            ) : null}
            {open ? (
              <form action={cancelBookingBatchAction}>
                <input type="hidden" name="batchId" value={batch.id} />
                <SubmitButton
                  variant="secondary"
                  confirmText={t("bookingBatch.cancelConfirm")}
                  data-batch-cancel
                >
                  {t("bookingBatch.cancel")}
                </SubmitButton>
              </form>
            ) : null}
          </div>
        </div>
      </Card>
      {batch.status === "ready" ? (
        <div className="mb-4">
          <FoldCard title={t("bookingBatch.editRules")} fold="batch-rules">
            <form action={replanBookingBatchAction} className="space-y-3.5">
              <input type="hidden" name="batchId" value={batch.id} />
              <BatchRulesFields
                t={t}
                rules={batch.rules}
                suppliers={suppliers}
              />
              <SubmitButton variant="secondary" data-batch-replan>
                {t("bookingBatch.replan")}
              </SubmitButton>
            </form>
          </FoldCard>
        </div>
      ) : null}
      <Card>
        <Table>
          <thead>
            <tr>
              <Th>#</Th>
              <Th>{t("bookingBatch.col.store")}</Th>
              <Th>{t("bookingBatch.col.day")}</Th>
              <Th>{t("bookingBatch.col.type")}</Th>
              <Th>{t("bookingBatch.col.files")}</Th>
              <Th>{t("bookingBatch.col.status")}</Th>
              <Th>{t("bookingBatch.col.book")}</Th>
              <Th>{t("bookingBatch.col.items")}</Th>
            </tr>
          </thead>
          <tbody>
            {batch.books.map((b, i) => (
              <tr key={b.key} className={rowClass} data-batch-book={b.status}>
                <Td>{i + 1}</Td>
                <Td className="whitespace-nowrap font-medium">
                  {b.store ?? "—"}
                </Td>
                <Td>{b.day ?? "—"}</Td>
                <Td>
                  {b.bookItemType ?? b.itemType ?? "—"}
                  {b.bookItemType &&
                  b.itemType &&
                  b.bookItemType !== b.itemType ? (
                    <div className="text-xs text-zinc-500" data-no-translate>
                      {b.itemType}
                    </div>
                  ) : null}
                </Td>
                <Td>
                  <ul className="space-y-0.5 text-xs text-zinc-600">
                    {b.files.map((f) => (
                      <li key={f.ref} className="break-all">
                        {f.name}
                      </li>
                    ))}
                  </ul>
                </Td>
                <Td>
                  <Badge tone={BATCH_BOOK_TONE[b.status]}>
                    {t(`bookingBatch.book.${b.status}`)}
                  </Badge>
                  {b.reused ? (
                    <div
                      className="mt-1 max-w-[16rem] text-xs text-zinc-600"
                      data-batch-reused
                    >
                      {t("bookingBatch.book.reused")}
                    </div>
                  ) : null}
                  {b.error ? (
                    <div className="mt-1 max-w-[16rem] text-xs text-red-700">
                      {batchErrorText(t, b.error, settings.bookingMaxItems)}
                    </div>
                  ) : null}
                </Td>
                <Td>
                  {b.lotId ? (
                    <a
                      href={`/app/booking/lots/${b.lotId}`}
                      className="font-medium text-brand-700 hover:underline"
                      data-batch-lot
                    >
                      #{b.lotNumber}
                    </a>
                  ) : (
                    "—"
                  )}
                </Td>
                <Td>{b.items ?? "—"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {batch.ignored.length ? (
        <div className="mt-4">
          <FoldCard
            title={`${t("bookingBatch.ignored")} (${batch.ignored.length})`}
            fold="batch-ignored"
          >
            <ul className="space-y-1 text-sm text-zinc-700" data-batch-ignored>
              {batch.ignored.map((f) => (
                <li key={f.name} className="break-all">
                  {f.name} ·{" "}
                  <span className="text-zinc-500">
                    {t(`bookingBatch.ignored.${f.reason}`)}
                  </span>
                </li>
              ))}
            </ul>
          </FoldCard>
        </div>
      ) : null}
    </>
  );
}
