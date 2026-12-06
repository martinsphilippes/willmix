import type { Translate } from "@/i18n";
import type { CertAppointment } from "@/lib/db";
import { CERT_APPOINTMENT_KINDS } from "@/lib/db/schema";
import {
  addCertAppointmentAction,
  setCertAppointmentStatusAction,
} from "@/app/app/actions/cert-agenda";
import { SubmitButton } from "./submit-button";
import { StepActionBlock, StepActions } from "./step-actions";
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
  rowClass,
} from "./ui";

/*
 * Agenda da certificação no passo Certificação (dono, 04/12/2026, card H05;
 * docs/CERTIFICATION.md, "Agenda da certificação"), no padrão das telas de
 * passo (dono, 05/12/2026; docs/FLOW_MENU.md, "Tabelas dos passos"): as
 * ações na ordem do Mapa (P15, certificação com o OCP): marcar o compromisso
 * e, depois de marcado, dizer se foi feito ou cancelado; o que já foi feito
 * ou cancelado vai para a tabela embaixo, uma informação por coluna.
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
  const day = (r: CertAppointment) => formatDate(`${r.date}T12:00:00Z`, t);
  // Quem marca: a certificadora, o despachante do pedido e a Wellmix (o
  // cartão só aparece para eles, docs/CERTIFICATION.md).
  const by = t("certAgenda.by");
  const scheduled = rows.filter((r) => r.status === "scheduled");
  const history = rows.filter((r) => r.status !== "scheduled");

  const scheduleBlock = (
    <StepActionBlock
      key="schedule"
      t={t}
      title={t("certAgenda.action.schedule")}
      by={by}
      optional={rows.length > 0}
      data={{ "data-cert-agenda-action": "schedule" }}
    >
      <form
        action={addCertAppointmentAction}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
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
    </StepActionBlock>
  );

  // Cada compromisso marcado: feito ou cancelado (só depois de marcado).
  const confirmBlocks = scheduled.map((r) => {
    const late = r.date < today;
    return (
      <StepActionBlock
        key={r.id}
        t={t}
        title={t("certAgenda.action.confirm", {
          kind: t(`certAgenda.kind.${r.kind}`),
          date: day(r),
        })}
        by={by}
        facts={
          <dl className="grid gap-x-4 gap-y-0.5 sm:grid-cols-[auto_1fr]">
            <dt className="text-zinc-500">{t("certAgenda.col.time")}</dt>
            <dd>{r.time ?? "—"}</dd>
            <dt className="text-zinc-500">{t("certAgenda.col.place")}</dt>
            <dd>{r.place ?? "—"}</dd>
            <dt className="text-zinc-500">{t("certAgenda.col.notes")}</dt>
            <dd className="whitespace-pre-wrap">{r.notes ?? "—"}</dd>
            <dt className="text-zinc-500">{t("certAgenda.col.status")}</dt>
            <dd>
              <Badge tone={late ? "danger" : "info"}>
                {t(
                  late
                    ? "certAgenda.status.late"
                    : "certAgenda.status.scheduled",
                )}
              </Badge>
            </dd>
          </dl>
        }
        data={{ "data-cert-agenda-row": r.status }}
      >
        <span className="inline-flex flex-wrap gap-2">
          {statusForm(r, "done", t("certAgenda.markDone"))}
          {statusForm(r, "cancelled", t("certAgenda.cancel"))}
        </span>
      </StepActionBlock>
    );
  });

  const historyTable = history.length ? (
    <div data-cert-agenda-history>
      <h3 className="mb-1 text-sm font-semibold text-zinc-700">
        {t("certAgenda.history")}
      </h3>
      <Table tools={false}>
        <thead>
          <tr>
            <Th>{t("certAgenda.col.day")}</Th>
            <Th>{t("certAgenda.col.time")}</Th>
            <Th>{t("certAgenda.col.kind")}</Th>
            <Th>{t("certAgenda.col.place")}</Th>
            <Th>{t("certAgenda.col.notes")}</Th>
            <Th>{t("certAgenda.col.status")}</Th>
            <Th>{t("certAgenda.col.updatedAt")}</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {history.map((r) => (
            <tr key={r.id} className={rowClass} data-cert-agenda-row={r.status}>
              <Td className="whitespace-nowrap">{day(r)}</Td>
              <Td className="whitespace-nowrap">{r.time ?? "—"}</Td>
              <Td>{t(`certAgenda.kind.${r.kind}`)}</Td>
              <Td>{r.place ?? "—"}</Td>
              <Td className="whitespace-pre-wrap text-xs">{r.notes ?? "—"}</Td>
              <Td>
                <Badge tone={r.status === "done" ? "success" : "neutral"}>
                  {t(`certAgenda.status.${r.status}`)}
                </Badge>
              </Td>
              <Td className="whitespace-nowrap">
                {r.updatedAt ? formatDate(r.updatedAt, t) : "—"}
              </Td>
              <Td className="whitespace-nowrap text-right">
                {statusForm(r, "scheduled", t("certAgenda.reopen"))}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  ) : null;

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
        <StepActions
          t={t}
          open={[scheduleBlock, ...confirmBlocks]}
          // "Feito ou cancelado" só aparece depois do primeiro compromisso.
          later={rows.length ? 0 : 1}
          done={historyTable}
        />
      </Card>
    </div>
  );
}
