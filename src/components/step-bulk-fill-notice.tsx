import type { Translate } from "@/i18n";
import { errorTextFor } from "@/i18n/error-text";
import { Alert } from "./ui";

/*
 * O resultado do preenchimento em massa (dono, 17/12/2026, passo Embalagem):
 * quantos produtos foram preenchidos, quantos já estavam feitos e, com
 * falha, quantos e por quê. Vem da volta da ação
 * (`?bulk=<gravados>.<já feitos>.<falhas>` e `bulkError`).
 */
export function BulkFillNotice({
  t,
  bulk,
  error,
}: {
  t: Translate;
  bulk: string | null;
  error: string | null;
}) {
  const m = bulk ? /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(bulk) : null;
  const code = error && /^[a-z][a-z0-9_]{1,59}$/.test(error) ? error : null;
  if (!m && !code) return null;
  const reason = code
    ? errorTextFor(t, code, ["bulkFill.error", "dieCut.error", "orders.error"])
    : "";
  if (!m)
    return (
      <div data-bulk-fill-error={code}>
        <Alert tone="danger">{reason}</Alert>
      </div>
    );
  const [filled, skipped, failed] = [m[1], m[2], m[3]].map(Number);
  const parts = [
    t("bulkFill.done", { n: String(filled) }),
    skipped ? t("bulkFill.doneSkipped", { n: String(skipped) }) : "",
    failed ? t("bulkFill.doneFailed", { n: String(failed), reason }) : "",
  ].filter(Boolean);
  return (
    <div data-bulk-fill-done={`${filled}.${skipped}.${failed}`}>
      <Alert tone={failed ? "warning" : "success"}>{parts.join(" ")}</Alert>
    </div>
  );
}
