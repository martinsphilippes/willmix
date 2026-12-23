import { ActionError } from "@/components/action-error";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { EXTENSION_MAX_DAYS } from "@/lib/agency-lock";
import { bookClock, bookClockText, lockDueText } from "@/lib/booking-locks";
import { agencyPoolView, type LockRow } from "@/lib/services/agency-lock";
import { photoPoolRows } from "@/lib/services/commercial-photo-request";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui";
import {
  decideAgencyExtensionAction,
  requestAgencyExtensionAction,
  startAgencyWorkAction,
} from "../../actions/agency-lock";
import { startPhotoRequestAction } from "../../actions/commercial-photo-request";
import { PHOTO_STATUS_TONE } from "../../products/_components/commercial-photo-request-card";

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): os pedidos
 * com arte por fazer e sem agência, para qualquer agência (ou o Designer da
 * Wellmix, D6b) iniciar o trabalho; o pedido que está com cada login, com o
 * prazo; o pedido de postergação (últimas 24 h) e a decisão da Wellmix.
 */

export const dynamic = "force-dynamic";

/** O erro do pedido travado ou da foto comercial sem pedido. */
function errorText(t: Translate, code: string) {
  for (const prefix of ["agencyPool.error", "photoRequest.error"]) {
    const key = `${prefix}.${code}` as DictionaryKey;
    const text = t(key);
    if (text !== key) return text;
  }
  return t("agencyPool.error.unexpected");
}

const HOUR = 3_600_000;

export default async function AgencyPoolPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  if (!isWellmix(user) && user.role !== "agency") redirect("/app");
  const t = await getT();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const done = one(sp.done);
  const error = one(sp.error);
  const view = await agencyPoolView(user);
  const now = view.now;
  const photos = await photoPoolRows(user);
  // Hora do fim do prazo em Brasília ("24/11 19:52").
  const at = (iso: string | null | undefined) =>
    iso ? lockDueText(iso, 0) : "—";

  const clockOf = (row: LockRow) => {
    const hours =
      (Date.parse(row.lock.dueAt) - Date.parse(row.lock.lockedAt)) / HOUR;
    const clock = bookClock({ since: row.lock.lockedAt }, hours, now);
    if (!clock) return null;
    const text = bookClockText(clock, {
      left: t("bookWork.clock.left"),
      late: t("bookWork.clock.late"),
      done: t("bookWork.clock.done"),
      doneNow: t("bookWork.clock.doneNow"),
      until: t("bookWork.clock.until"),
      due: t("bookWork.clock.due"),
      doneAt: t("bookWork.clock.doneAt"),
    });
    return { clock, text };
  };

  // Agência da trava: o Designer da Wellmix trava como uma agência (D6b).
  const agencyOf = (row: LockRow) =>
    row.wellmixLock ? t("agencyPool.wellmixDesigner") : (row.agencyName ?? "—");

  const extensionCell = (row: LockRow) => {
    const { lock } = row;
    if (!lock.extensionStatus) return null;
    return (
      <div className="text-xs" data-agency-extension={lock.extensionStatus}>
        <Badge
          tone={
            lock.extensionStatus === "approved"
              ? "success"
              : lock.extensionStatus === "denied"
                ? "danger"
                : "warning"
          }
        >
          {t(`agencyPool.extension.${lock.extensionStatus}` as DictionaryKey, {
            days: lock.extensionDays ?? 0,
          })}
        </Badge>
        {lock.extensionReason ? (
          <p className="mt-1 text-zinc-600">{lock.extensionReason}</p>
        ) : null}
      </div>
    );
  };

  return (
    <>
      <PageHeader title={t("agencyPool.title")} />
      <p className="mb-3 text-sm text-zinc-600">
        {t(view.wellmix ? "agencyPool.introWellmix" : "agencyPool.intro", {
          days: view.slaDays,
        })}
      </p>
      {/* Designer da Wellmix (D6b): trabalha no bolsão como uma agência. */}
      {view.wellmix && view.worker ? (
        <p className="mb-3 text-sm text-zinc-600" data-agency-pool-designer>
          {t("agencyPool.introDesigner", { days: view.slaDays })}
        </p>
      ) : null}
      {done ? (
        <Alert tone="success">
          {t(`agencyPool.done.${done}` as DictionaryKey)}
        </Alert>
      ) : null}
      {error ? <ActionError t={t}>{errorText(t, error)}</ActionError> : null}

      <Card
        title={t(view.wellmix ? "agencyPool.locksWellmix" : "agencyPool.mine")}
      >
        {view.locks.length ? (
          <Table searchable={view.wellmix} paginated={view.wellmix}>
            <thead>
              <tr>
                <Th>{t("agencyPool.col.order")}</Th>
                {view.wellmix ? <Th>{t("agencyPool.col.agency")}</Th> : null}
                <Th>{t("agencyPool.col.user")}</Th>
                <Th>{t("agencyPool.col.since")}</Th>
                <Th>{t("agencyPool.col.deadline")}</Th>
                <Th>{t("agencyPool.col.progress")}</Th>
                <Th>{t("agencyPool.col.extension")}</Th>
              </tr>
            </thead>
            <tbody>
              {view.locks.map((row) => {
                const c = clockOf(row);
                const pending = row.lock.extensionStatus === "pending";
                return (
                  <tr key={row.lock.id} data-agency-lock={row.lock.orderId}>
                    <Td>
                      <Link
                        href={`/app/orders/${row.lock.orderId}`}
                        className="font-medium text-brand-700 underline"
                      >
                        #{row.orderNumber}
                      </Link>
                    </Td>
                    {view.wellmix ? <Td>{agencyOf(row)}</Td> : null}
                    <Td>{row.userName}</Td>
                    <Td>{at(row.lock.lockedAt)}</Td>
                    <Td>
                      {c ? (
                        <span
                          className={
                            c.clock.stage === "late"
                              ? "text-red-700"
                              : c.clock.stage === "soon"
                                ? "text-amber-700"
                                : "text-emerald-700"
                          }
                        >
                          {c.text.main} · {c.text.at}
                        </span>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td>
                      {t("agencyPool.progress", {
                        done: row.total - row.open,
                        total: row.total,
                      })}
                    </Td>
                    <Td>
                      {extensionCell(row)}
                      {/* A Wellmix decide; nunca quem pediu (D6b). */}
                      {view.decides && pending && !row.mine ? (
                        <form
                          action={decideAgencyExtensionAction}
                          className="mt-2 flex flex-wrap gap-2"
                        >
                          <input
                            type="hidden"
                            name="lockId"
                            value={row.lock.id}
                          />
                          <Button
                            name="decision"
                            value="approve"
                            data-agency-extension-approve
                          >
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
                      {(view.wellmix ? row.mine : true) && !pending ? (
                        row.canRequestExtension ? (
                          <form
                            action={requestAgencyExtensionAction}
                            className="mt-2 flex flex-wrap items-end gap-2"
                            data-agency-extension-form
                          >
                            <input
                              type="hidden"
                              name="lockId"
                              value={row.lock.id}
                            />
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
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-zinc-500">
            {t(view.wellmix ? "agencyPool.noLocks" : "agencyPool.noMine")}
          </p>
        )}
      </Card>

      <Card title={t("agencyPool.pool", { n: view.pool.length })}>
        {view.worker && view.busy ? (
          <Alert tone="info">{t("agencyPool.busy")}</Alert>
        ) : null}
        {view.pool.length ? (
          <Table alwaysSearch>
            <thead>
              <tr>
                <Th>{t("agencyPool.col.order")}</Th>
                <Th>{t("agencyPool.col.group")}</Th>
                <Th className="text-right">{t("agencyPool.col.products")}</Th>
                <Th className="text-right">{t("agencyPool.col.ready")}</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {view.pool.map((row) => (
                <tr key={row.orderId} data-agency-pool-order={row.orderId}>
                  <Td>
                    {view.wellmix ? (
                      <Link
                        href={`/app/orders/${row.orderId}`}
                        className="font-medium text-brand-700 underline"
                      >
                        #{row.number}
                      </Link>
                    ) : (
                      <span className="font-medium">#{row.number}</span>
                    )}
                  </Td>
                  <Td>{row.group ?? "—"}</Td>
                  <Td className="text-right">{row.products}</Td>
                  <Td className="text-right">{row.ready}</Td>
                  <Td>
                    {!view.worker ? null : row.blockedUntil ? (
                      <span className="text-xs text-amber-700">
                        {t(
                          view.wellmix
                            ? "agencyPool.blockedUntilWellmix"
                            : "agencyPool.blockedUntil",
                          { d: at(row.blockedUntil) },
                        )}
                      </span>
                    ) : (
                      <form action={startAgencyWorkAction}>
                        <input
                          type="hidden"
                          name="orderId"
                          value={row.orderId}
                        />
                        <Button disabled={view.busy} data-agency-start>
                          {t("agencyPool.start")}
                        </Button>
                      </form>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-zinc-500">{t("agencyPool.empty")}</p>
        )}
      </Card>

      {/* Foto comercial pedida na ficha do produto, sem pedido (22/12/2026). */}
      <Card title={t("photoRequest.pool.title", { n: photos.length })}>
        <p className="mb-2 text-xs text-zinc-500">
          {t("photoRequest.pool.hint", { days: view.slaDays })}
        </p>
        {photos.length ? (
          <Table searchable={false}>
            <thead>
              <tr>
                <Th>{t("photoRequest.pool.product")}</Th>
                <Th>{t("photoRequest.pool.brief")}</Th>
                <Th>{t("photoRequest.pool.status")}</Th>
                <Th>{t("photoRequest.pool.who")}</Th>
                <Th>{t("photoRequest.pool.deadline")}</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {photos.map((row) => (
                <tr
                  key={row.request.id}
                  data-photo-request-row={row.request.id}
                >
                  <Td>
                    <Link
                      href={`/app/orders/agency-pool/photo/${row.request.id}`}
                      className="font-medium text-brand-700 underline"
                    >
                      {row.product.name}
                    </Link>
                  </Td>
                  <Td>{row.request.brief}</Td>
                  <Td>
                    <Badge tone={PHOTO_STATUS_TONE[row.request.status]}>
                      {t(
                        `photoRequest.status.${row.request.status}` as DictionaryKey,
                      )}
                    </Badge>
                  </Td>
                  <Td>
                    {[row.workerName, row.agencyName]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </Td>
                  <Td>
                    {row.request.status === "in_progress"
                      ? at(row.request.dueAt)
                      : "—"}
                  </Td>
                  <Td>
                    {view.worker && row.request.status === "pool" ? (
                      <form action={startPhotoRequestAction}>
                        <input type="hidden" name="id" value={row.request.id} />
                        <Button data-photo-request-start>
                          {t("photoRequest.start")}
                        </Button>
                      </form>
                    ) : null}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-zinc-500">
            {t("photoRequest.pool.empty")}
          </p>
        )}
      </Card>

      {view.history.length ? (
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
                  {view.wellmix ? <Td>{agencyOf(row)}</Td> : null}
                  <Td>{row.userName}</Td>
                  <Td>{at(row.lock.lockedAt)}</Td>
                  <Td>{at(row.lock.endedAt)}</Td>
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
      ) : null}
    </>
  );
}
