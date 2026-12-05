import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Table,
  Td,
  Th,
  formatDate,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { DirectFileInput } from "@/components/sheet-file-input";
import { createBookingBatchAction } from "../../actions/booking-batch";
import { listBookingBatches } from "@/lib/services/booking-batch";
import { batchProgress } from "@/lib/booking-batch";
import { BatchRulesFields } from "./_components/batch-rules";
import { bookingPartnerOptions } from "@/lib/services/booking-lots";
import { batchErrorText } from "./_components/batch-errors";
import { BATCH_STATUS_TONE } from "./_components/batch-status";

/*
 * Importar vários books (dono, 05/12/2026; docs/BOOKING.md, "Importar vários
 * books"): a origem (pasta do Drive ou .zip) e as regras da carga; ler a
 * origem monta o plano, que abre na tela da carga antes de importar.
 */
export const maxDuration = 300;

export default async function BookingBatchPage({
  searchParams,
}: PageProps<"/app/booking/batch">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/booking/batch");
  requireScreen(user, "booking");
  if (!isWellmix(user)) redirect("/app/booking");
  const { error } = await searchParams;
  const t = await getT();
  const [batches, settings, suppliers] = await Promise.all([
    listBookingBatches(user),
    getSettings(),
    bookingPartnerOptions(),
  ]);
  const errorText = batchErrorText(
    t,
    typeof error === "string" ? error : null,
    settings.bookingMaxItems,
  );
  return (
    <>
      <PageHeader
        t={t}
        title={t("bookingBatch.title")}
        subtitle={t("bookingBatch.subtitle")}
        actions={
          <LinkButton href="/app/booking/import">
            {t("bookingBatch.back")}
          </LinkButton>
        }
      />
      {errorText ? (
        <div className="mb-3">
          <Alert tone="danger">{errorText}</Alert>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
        <Card title={t("bookingBatch.new")} className="lg:col-span-2">
          <form
            action={createBookingBatchAction}
            className="space-y-4"
            data-booking-batch-form
          >
            <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-semibold text-zinc-900">
                {t("bookingBatch.source")}
              </legend>
              <Field
                label={t("bookingBatch.driveUrl")}
                hint={
                  <span className="text-zinc-600">
                    {t("bookingBatch.driveHint")}
                  </span>
                }
              >
                <Input
                  name="driveUrl"
                  type="url"
                  inputMode="url"
                  maxLength={600}
                  placeholder="https://drive.google.com/drive/folders/…"
                  data-batch-drive-url
                />
              </Field>
              <Field
                label={t("bookingBatch.zip")}
                hint={
                  <span className="text-zinc-600">
                    {t("bookingBatch.zipHint")}
                  </span>
                }
              >
                <DirectFileInput
                  label={t("bookingBatch.zip")}
                  uploadingLabel={t("sheetImport.uploading")}
                  failedLabel={t("sheetImport.uploadFailed")}
                  staleLabel={t("sheetImport.staleVersion")}
                  reloadLabel={t("sheetImport.reload")}
                  chosenLabel={t("sheetImport.uploaded")}
                  required={false}
                  accept=".zip,application/zip,application/x-zip-compressed"
                  marker="batch-zip"
                />
              </Field>
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-semibold text-zinc-900">
                {t("bookingBatch.rules")}
              </legend>
              <BatchRulesFields t={t} suppliers={suppliers} />
            </fieldset>
            <SubmitButton
              pendingText={t("bookingBatch.submitting")}
              data-booking-batch-submit
            >
              {t("bookingBatch.submit")}
            </SubmitButton>
          </form>
        </Card>
        <Card title={t("bookingBatch.list")}>
          {batches.length ? (
            <Table tools={false}>
              <thead>
                <tr>
                  <Th>{t("bookingBatch.col.created")}</Th>
                  <Th>{t("bookingBatch.col.books")}</Th>
                  <Th>{t("bookingBatch.col.status")}</Th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const p = batchProgress(b.books);
                  return (
                    <tr key={b.id} className={rowClass} data-batch-row={b.id}>
                      <Td>
                        <a
                          href={`/app/booking/batch/${b.id}`}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          {formatDate(b.createdAt, t)}
                        </a>
                        <div className="max-w-[14rem] truncate text-xs text-zinc-500">
                          {b.source === "zip"
                            ? (b.zipName ?? ".zip")
                            : "Google Drive"}
                        </div>
                      </Td>
                      <Td>
                        {t("bookingBatch.progress", {
                          done: p.done,
                          total: p.total,
                        })}
                      </Td>
                      <Td>
                        <Badge tone={BATCH_STATUS_TONE[b.status]}>
                          {t(`bookingBatch.status.${b.status}`)}
                        </Badge>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <Empty>{t("bookingBatch.empty")}</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
