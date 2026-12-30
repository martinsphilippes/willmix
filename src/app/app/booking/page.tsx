import { ActionError } from "@/components/action-error";
import { ownsUser } from "@/lib/auth/profile-view";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { PartnerBookingList } from "./_components/partner-booking";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { bookingLotLockable, type BookingLotRow } from "@/lib/booking-lots";
import { activityDaysOf, bookDueAt } from "@/lib/activity-due";
import { bookDue } from "./_components/book-due";
import {
  canSuperviseBooks,
  listBookingLots,
  myBookingLocks,
} from "@/lib/services/booking-lots";
import { durationText, itemTypeKey } from "@/lib/booking-locks";
import { getSettings } from "@/lib/settings";
import { dictionaries } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import { BookingLocksBar } from "./_components/booking-locks-bar";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Card,
  Empty,
  LinkButton,
  PageHeader,
  formatDate,
} from "@/components/ui";
import { completion } from "@/lib/completion";
import { BookingLotsTable } from "./_components/booking-lots-table";
import { stepTouchCells } from "@/lib/services/step-touch";
import { stepTouchPlain } from "@/components/step-touch-cells";
import { bookingLotsTableLabels } from "./_components/booking-lots-labels";

/*
 * Booking (docs/BOOKING.md, "Booking por planilha"): os bookings já
 * carregados (planilhas de fornecedor), em pastas por Supplier, com busca e ordenação em qualquer
 * coluna, e o botão "Importar booking".
 */

export default async function BookingLotsPage({
  searchParams,
}: PageProps<"/app/booking">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/booking");
  requireScreen(user, "booking");
  const t = await getT();
  // Login externo (Trading…): só os bookings da empresa dele, sem a análise.
  if (!isWellmix(user))
    return (
      <PartnerBookingList
        user={user}
        t={t}
        discarded={(await searchParams).discarded === "1"}
      />
    );
  const query = await searchParams;
  const [entries, supervisor, mine, settings] = await Promise.all([
    listBookingLots(user),
    canSuperviseBooks(user),
    myBookingLocks(user),
    getSettings(),
  ]);
  const slaHours = settings.bookingLockSlaHours;
  const days = activityDaysOf(settings);
  // A hora da leitura (uma por pedido da página): a primeira pintura do
  // prazo ("Faltam…") sai igual no servidor e no navegador; depois o
  // relógio anda na tela.
  const renderedAt = new Date().getTime();
  const errorCode = typeof query.error === "string" ? query.error : "";
  const errorKey = [
    `bookWork.error.${errorCode}`,
    `bookingLots.error.${errorCode}`,
    `common.${errorCode}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  const errorText = !errorCode
    ? null
    : errorKey
      ? t(errorKey)
      : fallbackError(t, errorCode);
  // Sinais da previsão de preço: só com "Ver preço de compra" (dono, 15/11/2026);
  // sem ela as contagens nem vão ao navegador.
  const seesPrice = canSeePurchasePrice(user);
  const statusLabel = (s: string) =>
    t(`bookingLots.status.${s}` as DictionaryKey);
  // 1º acesso e 1º download do passo Book (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): a Wellmix vê a 1ª vez de quem é de fora.
  const touches = entries?.length
    ? await stepTouchCells({
        user,
        subject: "booking_lot",
        subjectIds: entries.map((e) => e.lot.id),
        stepIds: ["new-product/books"],
      }).catch(() => null)
    : null;
  const rows: BookingLotRow[] = (entries ?? []).map((e) => {
    const touch = stepTouchPlain(t, touches?.get(e.lot.id));
    return {
      itemType: e.lot.itemType ?? "",
      factory: e.supplier?.name ?? "",
      factoryStore: e.lot.storeNumber ?? "",
      completion:
        e.lot.status === "cancelled"
          ? null
          : completion(e.worked.worked, e.worked.total),
      workedPct: e.worked.pct,
      workedText: t("bookWork.worked.count", {
        worked: e.worked.worked,
        total: e.worked.total,
      }),
      // Uma informação por coluna (dono, 07/12/2026).
      workedCount: e.worked.worked,
      incoterm: e.lot.incoterm ?? "",
      lockScope: e.held
        ? t(
            e.held.lock.scope === "type"
              ? "bookingLots.lockScope.type"
              : "bookingLots.lockScope.book",
          )
        : "",
      holder: e.held ? (e.held.user?.name ?? "—") : "",
      lockId: e.held?.lock.id ?? null,
      lockMine: ownsUser(user, e.held?.lock.userId),
      lockCanRelease: !!e.held?.canRelease,
      lockByType: e.held?.lock.scope === "type",
      heldMinutes: e.held ? e.held.minutes : null,
      heldText: e.held ? durationText(e.held.minutes) : "",
      heldSince: e.held?.since ?? null,
      workDoneAt: e.lot.workDoneAt ?? null,
      id: e.lot.id,
      number: e.lot.number,
      status: e.lot.status,
      statusLabel: statusLabel(e.lot.status),
      origin: e.lot.origin ?? "",
      supplier: e.lot.supplierName || e.partner?.name || "",
      date: e.lot.bookingDate,
      dateText: e.lot.bookingDate ? formatDate(e.lot.bookingDate, t) : "",
      fileName: e.lot.fileName,
      itemCount: e.lot.itemCount,
      pendingItems: e.pendingItems,
      viable: seesPrice ? e.signals.viable : 0,
      below: seesPrice ? e.signals.below : 0,
      loss: seesPrice ? e.signals.loss : 0,
      missing: seesPrice ? e.signals.missing : 0,
      owner: e.owner?.name ?? "",
      createdAt: e.lot.createdAt,
      createdText: formatDate(e.lot.createdAt, t),
      due: bookDue(t, bookDueAt(e.lot, days)),
      firstAccess: touch.access?.at ?? null,
      firstDownload: touch.download?.at ?? null,
      touch,
    };
  });
  // Tipos de item que dá para travar: os dos books livres à vista.
  const freeTypes = new Map<string, string>();
  for (const e of entries ?? [])
    if (
      !e.held &&
      // Só os books que já saíram do rascunho entram na trava.
      bookingLotLockable(e.lot.status) &&
      e.lot.itemType &&
      !freeTypes.has(itemTypeKey(e.lot.itemType))
    )
      freeTypes.set(itemTypeKey(e.lot.itemType), e.lot.itemType);
  return (
    <>
      <PageHeader
        title={t("bookingLots.title")}
        subtitle={t("bookingLots.subtitle")}
        actions={
          <>
            {/* "Importar vários books" no lugar do atalho da Seleção de itens
                (dono, 05/12/2026; a Seleção segue no menu). */}
            {entries && isWellmix(user) ? (
              <LinkButton
                href="/app/booking/batch"
                variant="secondary"
                data-booking-batch-link
              >
                {t("bookingBatch.open")}
              </LinkButton>
            ) : null}
            {entries ? (
              <LinkButton
                href="/app/booking/import"
                variant="primary"
                data-booking-import-link
              >
                {t("bookingLots.import")}
              </LinkButton>
            ) : null}
          </>
        }
      />
      {entries === null ? (
        <div className="mb-3">
          <Alert tone="warning">{t("bookingLots.schemaMissing")}</Alert>
        </div>
      ) : null}
      {errorText ? (
        <div className="mb-3">
          <ActionError t={t}>{errorText}</ActionError>
        </div>
      ) : null}
      {query.locked === "1" || query.unlocked === "1" ? (
        <div className="mb-3">
          <Alert tone="success">
            {t(
              query.locked === "1"
                ? "bookWork.lock.done"
                : "bookWork.unlock.done",
            )}
          </Alert>
        </div>
      ) : null}
      {entries ? (
        <BookingLocksBar
          t={t}
          supervisor={supervisor}
          slaHours={slaHours}
          freeTypes={[...freeTypes.values()].sort((a, b) =>
            a.localeCompare(b, "pt"),
          )}
          mine={mine.map(({ lock, lotNumber, minutes, canRelease }) => ({
            canRelease,
            id: lock.id,
            scope: lock.scope,
            itemType: lock.itemType,
            lotNumber,
            time: durationText(minutes),
          }))}
        />
      ) : null}
      <Card>
        {rows.length ? (
          <BookingLotsTable
            rows={rows}
            showSignals={seesPrice}
            slaHours={slaHours}
            renderedAt={renderedAt}
            labels={bookingLotsTableLabels(t, slaHours)}
            // Em pastas por Supplier, como num drive (dono, 30/12/2026).
            folder={
              typeof query.folder === "string" && query.folder
                ? query.folder
                : null
            }
          />
        ) : (
          <Empty>{t("bookingLots.empty")}</Empty>
        )}
      </Card>
    </>
  );
}
