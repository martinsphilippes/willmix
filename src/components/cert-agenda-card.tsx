import type { Translate } from "@/i18n";
import type { CertAppointment } from "@/lib/db";
import { CERT_APPOINTMENT_KINDS } from "@/lib/db/schema";
import {
  addCertAppointmentAction,
  setCertAppointmentStatusAction,
} from "@/app/app/actions/cert-agenda";
import { SubmitButton } from "./submit-button";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  Select,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
} from "./ui";

/*
 * Agenda da certificação no passo Certificação (dono, 04/12/2026, card H05;
 * docs/CERTIFICATION.md, "Agenda da certificação"): os compromissos do
 * pedido numa tabela e o formulário para marcar mais um.
 */

export function CertAgendaCard({
  t,
  orderId,
  rows,
  returnTo,
  today,
  saved,
}: {
  t: Translate;
  orderId: string;
  rows: CertAppointment[];
  returnTo: string;
  /** AAAA-MM-DD de hoje (atrasado = marcado com o dia já passado). */
  today: string;
  saved: boolean;
}) {
  const statusForm = (row: CertAppointment, status: string, label: string) => (
    <form action={setCertAppointmentStatusAction} className="inline">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="appointmentId" value={row.id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant="secondary" data-cert-agenda-status={status}>
        {label}
      </SubmitButton>
    </form>
  );
  return (
    <div id="cert-agenda" className="scroll-mt-24" data-cert-agenda>
      <Card
        title={t("certAgenda.title")}
        actions={
          <TextLink
            href={`/app/orders/calendar?k=cert${rows[0] ? `&m=${rows[0].date.slice(0, 7)}` : ""}`}
          >
            {t("certAgenda.calendar")}
          </TextLink>
        }
      >
        <p className="mb-3 text-sm text-zinc-600">{t("certAgenda.hint")}</p>
        {saved ? (
          <div className="mb-3">
            <Alert tone="success">{t("certAgenda.saved")}</Alert>
          </div>
        ) : null}
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("certAgenda.col.when")}</Th>
                <Th>{t("certAgenda.col.kind")}</Th>
                <Th>{t("certAgenda.col.place")}</Th>
                <Th>{t("certAgenda.col.notes")}</Th>
                <Th>{t("certAgenda.col.status")}</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const late = r.status === "scheduled" && r.date < today;
                return (
                  <tr key={r.id} data-cert-agenda-row={r.status}>
                    <Td className="whitespace-nowrap">
                      {formatDate(`${r.date}T12:00:00Z`, t)}
                      {r.time ? ` ${r.time}` : ""}
                    </Td>
                    <Td>{t(`certAgenda.kind.${r.kind}`)}</Td>
                    <Td>{r.place ?? "—"}</Td>
                    <Td className="whitespace-pre-wrap text-xs">
                      {r.notes ?? "—"}
                    </Td>
                    <Td>
                      <Badge
                        tone={
                          late
                            ? "danger"
                            : r.status === "done"
                              ? "success"
                              : r.status === "cancelled"
                                ? "neutral"
                                : "info"
                        }
                      >
                        {t(
                          late
                            ? "certAgenda.status.late"
                            : `certAgenda.status.${r.status}`,
                        )}
                      </Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-right">
                      <span className="inline-flex gap-2">
                        {r.status === "scheduled" ? (
                          <>
                            {statusForm(r, "done", t("certAgenda.markDone"))}
                            {statusForm(r, "cancelled", t("certAgenda.cancel"))}
                          </>
                        ) : (
                          statusForm(r, "scheduled", t("certAgenda.reopen"))
                        )}
                      </span>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-zinc-500">{t("certAgenda.empty")}</p>
        )}
        <form
          action={addCertAppointmentAction}
          className="mt-4 grid gap-3 rounded-xl border border-zinc-200 p-3 sm:grid-cols-2 lg:grid-cols-5"
          data-cert-agenda-form
        >
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <Field label={t("certAgenda.field.kind")}>
            <Select name="kind" defaultValue="lab_test">
              {CERT_APPOINTMENT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`certAgenda.kind.${k}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("certAgenda.field.date")}>
            <Input type="date" name="date" required />
          </Field>
          <Field label={t("certAgenda.field.time")}>
            <Input type="time" name="time" />
          </Field>
          <Field label={t("certAgenda.field.place")}>
            <Input name="place" maxLength={160} />
          </Field>
          <Field label={t("certAgenda.field.notes")}>
            <Input name="notes" maxLength={2000} />
          </Field>
          <div className="sm:col-span-2 lg:col-span-5">
            <SubmitButton>{t("certAgenda.add")}</SubmitButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
