import Link from "next/link";
import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  decideAgencyExtensionAction,
  requestAgencyExtensionAction,
  startAgencyWorkAction,
} from "@/app/app/actions/agency-lock";
import { startPhotoRequestAction } from "@/app/app/actions/commercial-photo-request";
import { EXTENSION_MAX_DAYS } from "@/lib/agency-lock";
import { caseHref, findStep } from "@/lib/flow";
import { lockDueText } from "@/lib/booking-locks";
import type { AgencyPoolView, LockRow } from "@/lib/services/agency-lock";
import type { AgencyWork, AgencyWorkRow } from "@/lib/services/agency-work";
import type { StepTouchCells } from "@/lib/services/step-touch";
import { ActionError } from "./action-error";
import { caseDetail } from "./flow-cases";
import { StepTouchHeads, StepTouchTds } from "./step-touch-cells";
import { SubmitButton } from "./submit-button";
import { completion } from "@/lib/completion";
import { SituationHeads } from "./order-standard-cells";
import { CompletionTd, SlaTd } from "./situation-cells";
import { ActionsTd, ActionsTh, ItemName } from "./table-parts";
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  OpenLink,
  Table,
  Td,
  Th,
  rowClass,
} from "./ui";

/*
 * Os trabalhos da agência no passo Artwork (dono, 23/12/2026;
 * docs/AGENCY_POOL.md): uma tabela só com o que está com ela e o que espera
 * no bolsão, a origem (Pedido ou Atualização de produto), com quem está,
 * quanto falta e o prazo. O Iniciar trabalho e a postergação ficam na linha.
 */

const ART_STEP = findStep("order", "art")!;

const STATE_TONE = {
  mine: "success",
  review: "info",
  pool: "warning",
  other: "neutral",
} as const;

/** O que aconteceu com o Iniciar trabalho e a postergação. */
export function AgencyWorkNotice({
  t,
  done,
  error,
}: {
  t: Translate;
  done?: string | null;
  error?: string | null;
}) {
  const text = (prefix: string, code: string) => {
    const key = `${prefix}.${code}` as DictionaryKey;
    const value = t(key);
    return value === key ? null : value;
  };
  const doneText = done ? text("agencyPool.done", done) : null;
  if (!doneText && !error) return null;
  return (
    <div className="mb-3 space-y-2">
      {doneText ? <Alert tone="success">{doneText}</Alert> : null}
      {error ? (
        <ActionError t={t}>
          {text("agencyPool.error", error) ??
            text("photoRequest.error", error) ??
            t("agencyPool.error.unexpected")}
        </ActionError>
      ) : null}
    </div>
  );
}

function Progress({
  value,
}: {
  value: { done: number; total: number } | null;
}) {
  if (!value || !value.total) return <span className="text-zinc-400">—</span>;
  return (
    <Badge tone={value.done >= value.total ? "success" : "neutral"}>
      {value.done}/{value.total}
    </Badge>
  );
}

/** A postergação do prazo: pedir (quem trabalha) e decidir (a Wellmix). */
function Extension({
  t,
  view,
  row,
}: {
  t: Translate;
  view: AgencyPoolView;
  row: LockRow;
}) {
  const { lock } = row;
  const status = lock.extensionStatus;
  const pending = status === "pending";
  return (
    <>
      {status ? (
        <div className="text-xs" data-agency-extension={status}>
          <Badge
            tone={
              status === "approved"
                ? "success"
                : status === "denied"
                  ? "danger"
                  : "warning"
            }
          >
            {t(`agencyPool.extension.${status}` as DictionaryKey, {
              days: lock.extensionDays ?? 0,
            })}
          </Badge>
          {lock.extensionReason ? (
            <p className="mt-1 text-zinc-600">{lock.extensionReason}</p>
          ) : null}
        </div>
      ) : null}
      {/* A Wellmix decide; nunca quem pediu (D6b). */}
      {view.decides && pending && !row.mine ? (
        <form
          action={decideAgencyExtensionAction}
          className="mt-2 flex flex-wrap gap-2"
        >
          <input type="hidden" name="lockId" value={lock.id} />
          <Button name="decision" value="approve" data-agency-extension-approve>
            {t("agencyPool.approve")}
          </Button>
          <Button
            name="decision"
            value="deny"
            variant="secondary"
            data-agency-extension-deny
          >
            {t("agencyPool.deny")}
          </Button>
        </form>
      ) : null}
      {row.mine && !pending ? (
        row.canRequestExtension ? (
          <form
            action={requestAgencyExtensionAction}
            className="mt-2 flex flex-wrap items-end gap-2"
            data-agency-extension-form
          >
            <input type="hidden" name="lockId" value={lock.id} />
            <Field label={t("agencyPool.extension.days")}>
              <Input
                name="days"
                type="number"
                min={1}
                max={EXTENSION_MAX_DAYS}
                step="1"
                required
                className="w-24"
              />
            </Field>
            <Field label={t("agencyPool.extension.reason")}>
              <Input name="reason" maxLength={1000} />
            </Field>
            <Button>{t("agencyPool.extension.request")}</Button>
          </form>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">
            {t("agencyPool.extension.window")}
          </p>
        )
      ) : null}
    </>
  );
}

function Todo({ t, row }: { t: Translate; row: AgencyWorkRow }) {
  const lines: ReactNode[] = [];
  if (row.origin === "product") lines.push(row.brief);
  else if (row.state === "pool")
    lines.push(
      t("agencyWork.todo.pool", { ready: row.ready, n: row.products }),
    );
  else if (row.art && row.art.done < row.art.total)
    lines.push(t("agencyWork.todo.art", { n: row.art.total - row.art.done }));
  if (row.origin === "order" && row.state !== "pool") {
    const photos = row.photo.total - row.photo.done;
    if (photos > 0) lines.push(t("agencyWork.todo.photo", { n: photos }));
  }
  return (
    <ul className="space-y-1 text-xs text-zinc-700">
      {lines.map((line, i) => (
        <li key={i} className="line-clamp-3 whitespace-pre-line">
          {line}
        </li>
      ))}
      {row.toReview ? (
        <li className="font-semibold text-amber-800">
          {t("agencyWork.todo.review")}
        </li>
      ) : null}
      {row.fixes ? (
        <li className="font-semibold text-red-700">
          {t("agencyWork.todo.fix", { n: row.fixes })}
        </li>
      ) : null}
      {row.pending.map((c, i) => (
        <li key={`p${i}`} className="font-semibold text-amber-800">
          <Link
            href={caseHref(ART_STEP, c)}
            className="hover:underline"
            data-agency-work-pending={c.kind}
          >
            {caseDetail(c, ART_STEP, t)}
          </Link>
        </li>
      ))}
      {row.returned ? (
        <li className="font-semibold text-red-700">
          {t("photoRequest.page.returned", { note: row.returned })}
        </li>
      ) : null}
    </ul>
  );
}

export function AgencyWorkTable({
  t,
  work,
  touches,
}: {
  t: Translate;
  work: AgencyWork;
  touches: ReadonlyMap<string, StepTouchCells> | null;
}) {
  const { view, rows } = work;
  const nowrap = "whitespace-nowrap";
  return (
    <Card title={t("agencyWork.title", { n: rows.length })}>
      <p className="mb-3 max-w-4xl text-sm text-zinc-600">
        {t(
          !view.wellmix
            ? "agencyPool.intro"
            : view.worker
              ? "agencyPool.introDesigner"
              : "agencyPool.introWellmix",
          { days: view.slaDays },
        )}
      </p>
      {view.worker &&
      (view.busy || work.photoBusy) &&
      rows.some((r) => r.state === "pool") ? (
        <div className="mb-3">
          <Alert tone="info">{t("agencyPool.busy")}</Alert>
        </div>
      ) : null}
      {rows.length ? (
        <Table alwaysSearch>
          <thead>
            <tr>
              <Th>{t("agencyWork.col.work")}</Th>
              <Th className={nowrap}>{t("agencyWork.col.origin")}</Th>
              <Th className={nowrap}>{t("agencyWork.col.who")}</Th>
              <SituationHeads t={t} omit={["status", "step"]} />
              <Th>{t("agencyWork.col.todo")}</Th>
              <Th className={nowrap}>{t("agencyWork.col.art")}</Th>
              <Th className={nowrap}>{t("agencyWork.col.photo")}</Th>
              <Th>{t("agencyWork.col.extension")}</Th>
              <StepTouchHeads t={t} />
              <ActionsTh label={t("tableParts.actions")} />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const pool = row.state === "pool";
              const order = row.origin === "order";
              return (
                <tr
                  key={row.key}
                  className={rowClass}
                  data-agency-work={row.state}
                  data-agency-work-origin={row.origin}
                  data-agency-lock={order && row.lock ? row.id : undefined}
                  data-agency-pool-order={order && pool ? row.id : undefined}
                  data-photo-request-row={order ? undefined : row.id}
                >
                  <Td className="min-w-[12rem]">
                    <ItemName
                      name={row.label}
                      href={row.href}
                      code={order ? null : row.code}
                    >
                      {order && row.code ? (
                        <span className="block text-xs text-zinc-500">
                          {row.code}
                        </span>
                      ) : null}
                    </ItemName>
                  </Td>
                  <Td className={nowrap}>
                    <Badge tone={order ? "neutral" : "info"}>
                      {t(`agencyWork.origin.${row.origin}`)}
                    </Badge>
                  </Td>
                  <Td className={nowrap}>
                    <Badge tone={STATE_TONE[row.state]}>
                      {t(`agencyWork.state.${row.state}`)}
                    </Badge>
                    {row.who || row.lock?.wellmixLock ? (
                      <span className="mt-1 block text-xs text-zinc-500">
                        {[
                          row.who,
                          row.lock?.wellmixLock
                            ? t("agencyPool.wellmixDesigner")
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    ) : null}
                  </Td>
                  {/* No bolsão, o prazo é o de alguém iniciar o trabalho. */}
                  <SlaTd t={t} dueAt={row.dueAt} now={new Date(view.now)} />
                  <CompletionTd
                    t={t}
                    c={completion(
                      (row.art?.done ?? 0) + row.photo.done,
                      (row.art?.total ?? 0) + row.photo.total,
                    )}
                  />
                  <Td className="min-w-[14rem]">
                    <Todo t={t} row={row} />
                  </Td>
                  <Td className={nowrap}>
                    <Progress value={row.art} />
                  </Td>
                  <Td className={nowrap}>
                    <Progress value={row.photo} />
                  </Td>
                  <Td>
                    {row.lock ? (
                      <Extension t={t} view={view} row={row.lock} />
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </Td>
                  <StepTouchTds
                    t={t}
                    cells={order ? touches?.get(row.id) : null}
                  />
                  <ActionsTd>
                    {row.blockedUntil ? (
                      <span className="max-w-[12rem] whitespace-normal text-xs text-amber-700">
                        {t(
                          view.wellmix
                            ? "agencyPool.blockedUntilWellmix"
                            : "agencyPool.blockedUntil",
                          { d: lockDueText(row.blockedUntil, 0) },
                        )}
                      </span>
                    ) : pool && view.worker ? (
                      <form
                        action={
                          order
                            ? startAgencyWorkAction
                            : startPhotoRequestAction
                        }
                      >
                        <input
                          type="hidden"
                          name={order ? "orderId" : "id"}
                          value={row.id}
                        />
                        <SubmitButton
                          disabled={!row.canStart}
                          data-agency-start={order ? "" : undefined}
                          data-photo-request-start={order ? undefined : ""}
                        >
                          {t("agencyPool.start")}
                        </SubmitButton>
                      </form>
                    ) : null}
                    {row.href ? (
                      <OpenLink
                        href={row.href}
                        label={t("agencyWork.open")}
                        data-agency-work-open
                      />
                    ) : null}
                  </ActionsTd>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <Empty>{t("agencyWork.empty")}</Empty>
      )}
    </Card>
  );
}

/** As últimas travas fechadas ou vencidas, na aba "Todos no passo". */
export function AgencyWorkHistory({
  t,
  view,
}: {
  t: Translate;
  view: AgencyPoolView;
}) {
  if (!view.history.length) return null;
  return (
    <div className="mt-4">
      <Card title={t("agencyPool.history")}>
        <Table>
          <thead>
            <tr>
              <Th>{t("agencyPool.col.order")}</Th>
              {view.wellmix ? <Th>{t("agencyPool.col.agency")}</Th> : null}
              <Th>{t("agencyPool.col.user")}</Th>
              <Th>{t("agencyPool.col.since")}</Th>
              <Th>{t("agencyPool.col.ended")}</Th>
              <Th>{t("agencyPool.col.outcome")}</Th>
            </tr>
          </thead>
          <tbody>
            {view.history.map((row) => (
              <tr key={row.lock.id}>
                <Td>#{row.orderNumber}</Td>
                {view.wellmix ? (
                  <Td>
                    {row.wellmixLock
                      ? t("agencyPool.wellmixDesigner")
                      : (row.agencyName ?? "—")}
                  </Td>
                ) : null}
                <Td>{row.userName}</Td>
                <Td>{lockDueText(row.lock.lockedAt, 0)}</Td>
                <Td>
                  {row.lock.endedAt ? lockDueText(row.lock.endedAt, 0) : "—"}
                </Td>
                <Td>
                  <Badge
                    tone={row.lock.status === "done" ? "success" : "danger"}
                  >
                    {t(
                      row.wellmixLock && row.lock.status === "done"
                        ? "agencyPool.status.doneWellmix"
                        : (`agencyPool.status.${row.lock.status}` as DictionaryKey),
                    )}
                  </Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
