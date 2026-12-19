import { EntityTimelineCard } from "@/components/entity-timeline-card";
import { StepTouchHistoryCard } from "@/components/step-touch-history";
import { stepTouchHistory } from "@/lib/services/step-touch";
import { bookTimeline } from "@/lib/services/entity-timeline";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { PartnerBookingLotView } from "../../_components/partner-booking";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import {
  bookingCapacityShown,
  bookingLotEditable,
  bookingLotLockable,
  bookManufacturer,
  manufacturerMismatch,
  bookingLotMoves,
  bookingLotPending,
  bookVideoRequiredFor,
  bookingLotReady,
  incompleteBookingItems,
  isRequiredItemField,
  NO_POWER_DETAIL,
  missingItemFields,
  type BookingItemField,
} from "@/lib/booking-lots";
import {
  SHEET_CURRENCIES,
  SHEET_INCOTERMS,
  type BookingItem,
  type BookingLotStatus,
} from "@/lib/db/schema";
import {
  BOOKING_ITEM_PHOTOS_MAX,
  bookingItemPhotos,
  bookingItemTypes,
  chosenBookingItemIds,
  getBookingLot,
} from "@/lib/services/booking-lots";
import { durationText, lockLate, workedShare } from "@/lib/booking-locks";
import { GROUP_MAX } from "@/lib/booking-selection";
import { getSettings } from "@/lib/settings";
import { bookIncotermLabels } from "../../_components/book-meta-fields";
import { BookingItemForecast } from "@/components/booking-item-forecast";
import {
  ManufacturerAlert,
  ManufacturerCell,
} from "../../_components/manufacturer";
import { BookIncotermFields } from "@/components/book-incoterm-fields";
import { getT } from "@/i18n/server";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import {
  Alert,
  Badge,
  Card,
  DescriptionList,
  Empty,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Select,
  cx,
  formatDate,
  linkClass,
  type Tone,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { LookupField } from "../../../product-registration/_components/lookup-fields";
import { registryLabels } from "@/lib/registry-labels";
import { RestoreBookingItemButton } from "@/components/booking-restore-item";
import { SupplierNoLoginAlert } from "@/components/supplier-no-login";
import { SuggestInput } from "@/components/suggest-input";
import { FactoryAuthorizationCard } from "@/components/factory-authorization";
import { GpBookPanelCard } from "../../_components/gp-book";
import {
  BookingItemInput,
  BookingItemNcmInput,
  BookingItemSelect,
  BookingLotDateInput,
  BookingLotPartnerSelect,
  BookingLotSupplierSelect,
} from "@/components/booking-lot-fields";
import {
  closeBookingLotAction,
  setBookingLotFamilyAction,
  lockBookingLotAction,
  moveBookingLotAction,
  registerBookingLotPartnerAction,
  setBookingLotMetaAction,
  unlockBookingAction,
  registerBookingLotSupplierAction,
  setBookingLotNoteAction,
} from "../../../actions/booking-lots";
import { reclassifyBookingNcmAction } from "../../../actions/booking-ncm";
import { reloadBookingLotPhotosAction } from "../../../actions/booking-lots";
import { BookingItemPhotosCell } from "../../_components/item-photos";
import { BookingItemVideoCell } from "@/components/booking-item-video";
import { bookingVideoLabels } from "../../_components/video-labels";
import {
  entityLinkAccess,
  linksForLot,
  linksOfItem,
} from "@/lib/services/entity-links";
import { ItemLineage } from "@/components/entity-links";
import type { NcmSuggestion } from "@/lib/ncm-match";
import { TableTools } from "@/components/table-tools";
import {
  BookingBulkProvider,
  BulkClearNcmButton,
  BulkFieldInput,
  BulkLoadButton,
  BulkRowCheck,
  BulkRefuseButton,
  BulkSelectAll,
  BulkSelectionLink,
  BulkStatus,
} from "@/components/booking-bulk-fill";
import {
  bulkFillLabels,
  colRem,
  FIRST_COL_REM,
  STICKY_FIRST_PLAIN,
  STICKY_PHOTO,
} from "@/lib/booking-bulk-ui";
import {
  BookingPendingList,
  type PendingItemView,
} from "@/components/booking-pending-list";
import { CellText } from "@/components/cell-text";

/*
 * Detalhamento de um booking (docs/BOOKING.md, "Booking por planilha"):
 * dados do booking (status, origem, fornecedor, data), a sugestão de
 * cadastro do fornecedor da planilha, os itens com todos os campos
 * (editáveis no rascunho, cada um grava sozinho), o fechamento com a análise
 * da previsão de preço e o status.
 */

const STATUS_TONE: Record<BookingLotStatus, Tone> = {
  // Em preenchimento pelo parceiro: a Wellmix não lista (só por completude).
  preparing: "neutral",
  draft: "warning",
  closed: "info",
  in_progress: "brand",
  done: "success",
  cancelled: "neutral",
};

/**
 * Colunas dos itens, na ordem da planilha do booking. Sem o Nome, o Nº do
 * item, a programação de compra, o intervalo de saída, a quantidade de
 * compra e o TT PCS, que saíram da importação (dono, 23 e 24/11/2026); o que
 * a planilha trouxer continua gravado.
 */
const COLUMNS: Array<{
  field: BookingItemField;
  kind: "text" | "number" | "incoterm" | "currency";
  width: string;
}> = [
  { field: "factoryItemCode", kind: "text", width: "w-28" },
  { field: "description", kind: "text", width: "w-48" },
  { field: "incoterm", kind: "incoterm", width: "w-20" },
  { field: "currency", kind: "currency", width: "w-20" },
  { field: "price", kind: "number", width: "w-20" },
  { field: "masterCartonQty", kind: "number", width: "w-20" },
  { field: "innerQty", kind: "number", width: "w-20" },
  { field: "netWeightPcKg", kind: "number", width: "w-20" },
  { field: "grossWeightPcKg", kind: "number", width: "w-20" },
  { field: "cbmPerCarton", kind: "number", width: "w-20" },
  { field: "lengthCm", kind: "number", width: "w-20" },
  { field: "widthCm", kind: "number", width: "w-20" },
  { field: "heightCm", kind: "number", width: "w-20" },
  { field: "capacityMl", kind: "number", width: "w-20" },
  { field: "packageType", kind: "text", width: "w-32" },
  { field: "material", kind: "text", width: "w-32" },
  { field: "moq", kind: "number", width: "w-20" },
  { field: "colorAssortment", kind: "text", width: "w-36" },
  { field: "powerDetail", kind: "text", width: "w-40" },
];

/** A previsão de preço do book roda depois de fechar, item a item (Sankhya). */
export const maxDuration = 300;

export default async function BookingLotPage({
  params,
  searchParams,
}: PageProps<"/app/booking/lots/[id]">) {
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/app/booking/lots/${id}`);
  requireScreen(user, "booking");
  // Login externo (Trading): o booking dele, só para ler, sem a análise.
  if (!isWellmix(user)) {
    return (
      <PartnerBookingLotView
        user={user}
        lotId={id}
        t={await getT()}
        created={(await searchParams).created === "1"}
        sent={(await searchParams).sent === "1"}
        indicationSaved={(await searchParams).indication === "saved"}
        error={
          typeof (await searchParams).error === "string"
            ? String((await searchParams).error)
            : ""
        }
      />
    );
  }
  const query = await searchParams;
  const one = (key: string) => {
    const v = query[key];
    return typeof v === "string" ? v : "";
  };
  const t = await getT();
  const detail = await getBookingLot(user, id).catch((error: unknown) => {
    if (error instanceof Error && error.message === "schema_outdated")
      return "schema" as const;
    throw error;
  });
  if (detail === "schema")
    return <Alert tone="warning">{t("bookingLots.schemaMissing")}</Alert>;
  if (!detail) notFound();
  const { lot, items, supplier, suppliers, owner, partner, partners, held } =
    detail;
  // Itens trabalhados na Seleção de itens e com quem está o book (dono,
  // 23/11/2026; docs/BOOKING.md, "Itens trabalhados" e "Travar books").
  const worked = workedShare(items);
  // Selecionado × recusado (dono, 24/11/2026): selecionado é só o escolhido
  // para virar produto; o resto que passou pela seleção foi recusado.
  const chosen = await chosenBookingItemIds(
    items.filter((i) => i.workedAt).map((i) => i.id),
  );
  const refusedOf = (i: (typeof items)[number]) =>
    !!i.refusedAt || (!!i.workedAt && !chosen.has(i.id));
  const restoreLabels = {
    action: t("bookWork.restore"),
    pending: t("bookWork.restore.pending"),
    ask: t("bookWork.restore.ask"),
    offline: t("bookingLots.bulk.offline"),
  };
  // Fabricante: a Fábrica do book × o que a planilha traz em cada linha
  // (dono, 24/11/2026). Diferente, o book não fecha.
  const manufacturer = bookManufacturer(lot);
  const mixed = items.filter((i) => manufacturerMismatch(i, manufacturer));
  const [itemTypes, settings, families, lineOptions, lineCreatable] =
    await Promise.all([
      bookingItemTypes(),
      getSettings(),
      // Família do produto na capa do book (dono, 26/11/2026).
      import("@/lib/services/product-families")
        .then((m) => m.listProductFamilies())
        .catch(() => []),
      // Linha de produto ao lado (dono, 17/12/2026): a lista do Cód. Linha
      // do Sankhya e o "Criar novo…" do Cadastrar produto.
      import("@/lib/services/sankhya-lookups")
        .then((m) => m.registrationLookups())
        .then((l) => l.lists.line?.options ?? [])
        .catch(() => [] as { code: string; name: string }[]),
      import("@/lib/services/sankhya-registry")
        .then((m) => (m.canCreateLine(user) ? m.registryWritable() : false))
        .catch(() => false),
    ]);
  const family = lot.familyCode
    ? (families.find((f) => f.code === lot.familyCode) ?? null)
    : null;
  const heldLate = held
    ? lockLate(held.minutes, settings.bookingLockSlaHours)
    : false;
  // Quem age do lado do fornecedor é o Supplier (dono, 04/12/2026;
  // docs/SUPPLIER_PRIMACY.md): o aviso de "sem acesso" olha para ele, não
  // para a Factory. Sem login, o book não fecha e a consulta não sai.
  const primacy = await import("@/lib/services/supplier-primacy");
  const supplierState = await primacy.bookSupplierState(lot);
  const noLogin =
    supplierState.gap === "no_login" && supplierState.partner
      ? [{ id: supplierState.partner.id, name: supplierState.partner.name }]
      : [];
  // As Factories do book (a fábrica e o responsável do tipo Factory): só
  // agem com a autorização da Wellmix neste book.
  const { isFactoryParty } = await import("@/lib/supplier-primacy");
  const factories = [partner, supplier].filter(
    (p, i, all): p is NonNullable<typeof p> =>
      !!p && isFactoryParty(p) && all.findIndex((q) => q?.id === p.id) === i,
  );
  const factoryRows = await Promise.all(
    factories.map(async (f) => ({
      partyId: f.id,
      label: t("supplierPrimacy.factory.book", { name: f.name }),
      scope: "book" as const,
      refId: lot.id,
      on: !!(await primacy.currentAuthorization(f.id, "book", lot.id)),
    })),
  );
  const canAuthorize = factories.length
    ? await primacy.canAuthorizeFactory(user, "book", lot.id)
    : false;
  const editable = bookingLotEditable(lot.status);
  // NCM: editável em qualquer situação menos Cancelado (docs/BOOKING.md, "NCM do item").
  const ncmEditable = lot.status !== "cancelled";
  // Fotos do item: como o NCM, em qualquer situação menos Cancelado (a foto
  // não entra na previsão de preço; dono, 26/11/2026).
  const photosEditable = lot.status !== "cancelled";
  const noPhoto = items.filter((i) => !i.photoDocumentId).length;
  const ncmWithBroker = items.filter(
    (i) => !i.ncm && !!i.ncmRequestedAt,
  ).length;
  const { hasBroker, bookingNcmSuggestions } =
    await import("@/lib/services/booking-ncm");
  const brokerExists = ncmWithBroker ? await hasBroker() : true;
  const ncmMissing = items.filter((i) => !i.ncm).length;
  // Sugestões de NCM (até 3 por item, um clique grava) para os itens sem NCM.
  const ncmSuggestions = ncmEditable
    ? await bookingNcmSuggestions(items).catch((error: unknown) => {
        console.error("[booking-ncm] sugestões", error);
        return new Map();
      })
    : new Map();
  // Vídeo de cada item (dono, 10/12/2026): só nos books que subiram com a
  // chave das Configurações ligada.
  const videoRequired = bookVideoRequiredFor(lot, settings);
  const videoLabels = bookingVideoLabels(t);
  const pending = bookingLotPending(lot, items, { video: videoRequired });
  // Sem a Família do produto o book não fecha (dono, 26/11/2026).
  const ready =
    bookingLotReady(pending) && !!lot.familyCode && !!lot.productLineCode;
  // Ligações de cada item (fase 4b): solicitações, produto e pedidos.
  const linkAccess = entityLinkAccess(user);
  const lotLinks = await linksForLot(lot.id);
  // Histórico do passo Book (dono, 17/12/2026; docs/STEP_TOUCHES.md): a 1ª
  // vez de cada login (Wellmix e de fora) na tela do book e nos arquivos.
  const touchHistory = await stepTouchHistory({
    user,
    stepId: "new-product/books",
    subject: "booking_lot",
    subjectIds: [lot.id],
  }).catch(() => []);

  const intl = t.intl;
  const decimal = intl.startsWith("pt") ? "," : ".";
  const raw = (n: number | null) =>
    n === null ? "" : String(n).replace(".", decimal);
  const shownNumber = (n: number | null) =>
    n === null ? null : n.toLocaleString(intl, { maximumFractionDigits: 4 });
  const colLabel = (f: string) =>
    t(`bookingLots.item.col.${f}` as DictionaryKey);
  const statusLabel = (s: string) =>
    t(`bookingLots.status.${s}` as DictionaryKey);
  const cellLabels = (field: string) => ({
    field,
    saving: t("booking.row.saving"),
    saved: t("booking.row.saved"),
    failed: t("booking.row.failed"),
  });

  /* Avisos da última ação. */
  const errorCode = one("error");
  const errorKey = [
    `bookingLots.error.${errorCode}`,
    `bookWork.error.${errorCode}`,
    `sheetImport.error.${errorCode}`,
    `common.${errorCode}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  const errorText = !errorCode
    ? null
    : errorKey
      ? t(errorKey)
      : fallbackError(t, errorCode);
  const notices: Array<[Tone, string]> = [];
  if (one("created"))
    notices.push([
      "success",
      t("bookingLots.detail.created", { n: items.length }),
    ]);
  if (one("ncmMatched"))
    notices.push([
      "info",
      t("bookingNcm.reclassified", {
        n: Number(one("ncmMatched")) || 0,
        left: Number(one("ncmLeft")) || 0,
      }),
    ]);
  if (one("closed")) notices.push(["success", t("bookingLots.detail.closed")]);
  if (one("moved")) notices.push(["success", t("bookingLots.detail.moved")]);
  if (one("saved")) notices.push(["success", t("bookingLots.detail.saved")]);
  if (one("family")) notices.push(["success", t("bookFamily.saved")]);
  if (one("locked")) notices.push(["success", t("bookWork.lock.done")]);
  if (one("unlocked")) notices.push(["success", t("bookWork.unlock.done")]);
  if (one("manufacturer"))
    notices.push(["success", t("bookWork.manufacturer.confirmed")]);
  if (one("removed"))
    notices.push(["success", t("bookWork.manufacturer.removed")]);
  if (one("factory") === "saved")
    notices.push(["success", t("supplierPrimacy.factory.saved")]);
  if (one("supplier") === "created")
    notices.push(["success", t("bookingLots.detail.supplierCreated")]);
  if (one("photosMissing")) {
    const filled = Number(one("photosFilled")) || 0;
    const photos = Number(one("photosAdded")) || 0;
    const failed = Number(one("photosFailed")) || 0;
    notices.push([
      filled ? "success" : "info",
      (filled
        ? t("bookingLots.photos.reloaded", { filled, photos })
        : t("bookingLots.photos.reloadedNone")) +
        (failed
          ? ` ${t("bookingLots.photos.reloadedFailed", { n: failed })}`
          : ""),
    ]);
  }

  const hint = lot.supplierHint;
  const sheetSupplier = hint?.name ?? null;
  // Na caixa "Dados do booking" este campo se chama Fábrica (dono,
  // 13/11/2026); a lista de bookings continua com "Sem fornecedor".
  const supplierOptions = [
    { value: "", label: t("bookingLots.detail.supplierNone") },
    ...suppliers.map((s) => ({
      value: s.id,
      label: [s.name, s.storeNumber, s.city].filter(Boolean).join(" · "),
    })),
  ];
  // Responsável pelo booking: para quem vão as solicitações (vazio = o fornecedor).
  const partnerOptions = [
    { value: "", label: t("bookingLots.partner.supplier") },
    ...partners.map((p) => ({
      value: p.id,
      label: [p.name, t(`party.${p.type}` as DictionaryKey), p.city]
        .filter(Boolean)
        .join(" · "),
    })),
  ];
  const day = lot.bookingDate ? lot.bookingDate.slice(0, 10) : "";

  /* "Fechar e analisar" parou por campos obrigatórios vazios (dono,
     14/11/2026): a lista dos itens incompletos, cada um com os campos que
     faltam, sai da mesma validação do fechamento (e do "Falta para fechar").
     A tela se atualiza a cada campo gravado, e a lista junto. */
  const itemsBlocked = errorCode === "booking_items_incomplete";
  const incomplete: PendingItemView[] = itemsBlocked
    ? incompleteBookingItems(items, pending).map((it) => {
        const label =
          [it.name, it.code].filter(Boolean).join(" · ") ||
          t("bookingLots.incomplete.line", { n: it.line });
        return {
          itemId: it.itemId,
          label,
          fields: it.fields.map((field) => ({
            field,
            label: colLabel(field),
            title: t("bookingLots.incomplete.go", {
              field: colLabel(field),
              item: label,
            }),
          })),
        };
      })
    : [];

  const pendingList = [
    pending.supplier ? t("bookingLots.pending.supplier") : null,
    pending.date ? t("bookingLots.pending.date") : null,
    pending.noItems ? t("bookingLots.pending.noItems") : null,
    pending.items.size
      ? t("bookingLots.pending.items", { n: pending.items.size })
      : null,
    lot.familyCode ? null : t("bookFamily.pending"),
    lot.productLineCode ? null : t("bookLine.pending"),
    mixed.length
      ? t("bookingLots.pending.manufacturer", { n: mixed.length })
      : null,
    supplierState.gap === "no_supplier"
      ? t("bookingLots.pending.bookSupplier")
      : null,
    supplierState.gap === "factory_unauthorized"
      ? t("bookingLots.pending.factoryAuth")
      : null,
    supplierState.gap === "no_login" && !settings.autoSupplierLogin
      ? t("bookingLots.pending.supplierLogin")
      : null,
  ].filter(Boolean) as string[];
  // "Fechar e analisar" só habilitado quando o book pode fechar (dono,
  // 04/12/2026): as mesmas travas do fechamento (closeBookingLot). Sem login
  // do Supplier e com a chave de criar sozinho ligada, o fechamento cria.
  const closeBlocked = !ready || pendingList.length > 0;
  // Os itens incompletos ficam à vista no card do fechamento, cada um com o
  // link para o campo (antes, só depois de tentar fechar).
  const incompleteNow: PendingItemView[] = itemsBlocked
    ? incomplete
    : pending.items.size
      ? incompleteBookingItems(items, pending).map((it) => {
          const label =
            [it.name, it.code].filter(Boolean).join(" · ") ||
            t("bookingLots.incomplete.line", { n: it.line });
          return {
            itemId: it.itemId,
            label,
            fields: it.fields.map((field) => ({
              field,
              label: colLabel(field),
              title: t("bookingLots.incomplete.go", {
                field: colLabel(field),
                item: label,
              }),
            })),
          };
        })
      : [];

  // Preço e moeda do Book: só com "Ver preço de compra" (dono, 15/11/2026;
  // docs/LINHA_DE_VISAO.md); sem ela as colunas não vão à tela. A previsão de
  // preço do Sankhya (sinal, venda prevista, lucro e o cartão "Previsão de preço")
  // segue a mesma permissão: o custo sai do preço.
  const seesPrice = canSeePurchasePrice(user);
  const columns = seesPrice
    ? COLUMNS
    : COLUMNS.filter((c) => c.field !== "price" && c.field !== "currency");
  const muted = <span className="text-zinc-400">—</span>;
  const itemCell = (item: BookingItem, col: (typeof COLUMNS)[number]) => {
    // Capacidade: os mililitros ou, sem volume, o tamanho que veio na planilha
    // ("8X10", "A4"); por isso a coluna aceita letras.
    const capacity = col.field === "capacityMl";
    const value = capacity ? bookingCapacityShown(item) : item[col.field];
    const required = isRequiredItemField(col.field);
    const labels = cellLabels(
      t("bookingLots.item.edit", {
        field: colLabel(col.field),
        n: item.itemNumber ?? String(item.position + 1),
      }),
    );
    if (editable) {
      if (col.kind === "incoterm" || col.kind === "currency") {
        const list =
          col.kind === "incoterm" ? SHEET_INCOTERMS : SHEET_CURRENCIES;
        return (
          <BookingItemSelect
            lotId={lot.id}
            itemId={item.id}
            field={col.field}
            current={typeof value === "string" ? value : ""}
            required={required}
            options={[
              { value: "", label: "—" },
              ...list.map((v) => ({ value: v, label: v })),
            ]}
            labels={labels}
          />
        );
      }
      return (
        <BookingItemInput
          lotId={lot.id}
          itemId={item.id}
          field={col.field}
          saved={
            typeof value === "number"
              ? raw(value)
              : typeof value === "string"
                ? value
                : ""
          }
          numeric={col.kind === "number" && !capacity}
          width={col.width}
          required={required}
          labels={labels}
          quick={
            col.field === "powerDetail"
              ? {
                  value: NO_POWER_DETAIL,
                  label: NO_POWER_DETAIL,
                  title: t("bookingLots.item.noPower"),
                }
              : undefined
          }
        />
      );
    }
    if (value === null || value === undefined || value === "") return muted;
    if (typeof value === "number")
      return col.field === "price" ? (
        <span className="whitespace-nowrap tabular-nums">
          {item.currency ?? ""} {shownNumber(value)}
        </span>
      ) : (
        <span className="tabular-nums">{shownNumber(value)}</span>
      );
    return (
      <span className={cx("block truncate", col.width)} title={String(value)}>
        {String(value)}
      </span>
    );
  };

  const analysisCell = (item: BookingItem): ReactNode => (
    <BookingItemForecast analysis={item.analysis} t={t} />
  );

  /* Itens: cabeçalho congelado (TableTools stickyHead) e, com algo para
     editar, o preenchimento em massa (dono, 16/11/2026): a caixa de cada
     linha, a do cabeçalho (todas) e, abaixo dos títulos, um campo vazio por
     coluna editável e "Carregar". Rascunho: as colunas do item (preço e
     moeda só com "Ver preço de compra") e o NCM; fechado ou em andamento,
     só o NCM; cancelado, nada. Larguras fixas: as duas partes alinham. */
  const bulkColumns = editable ? columns : [];
  const bulkOn = bulkColumns.length > 0 || ncmEditable;
  // Vassoura do NCM (dono, 18/12/2026): só no rascunho, onde o NCM pode
  // ficar vazio (o book fechado exige NCM em todos os itens).
  const ncmClearable = bulkOn && lot.status === "draft";
  const th =
    "border-b border-zinc-200 bg-zinc-50 px-2 py-2 align-bottom text-[11px] font-semibold uppercase tracking-wide break-words text-zinc-500";
  const bulkTh =
    "border-b border-zinc-200 bg-white px-2 py-1.5 align-top text-left font-normal normal-case tracking-normal";
  const itemsTable = (
    <TableTools
      stickyHead
      stickyBar={bulkOn ? <BulkStatus /> : undefined}
      className=""
      tableClassName="min-w-0"
      data-booking-items=""
    >
      <colgroup>
        <col style={{ width: `${FIRST_COL_REM}rem` }} />
        <col style={{ width: "6.5rem" }} />
        <col style={{ width: "8rem" }} />
        <col style={{ width: "8rem" }} />
        <col style={{ width: "13rem" }} />
        <col style={{ width: "11.5rem" }} />
        {columns.map((c) => (
          <col key={c.field} style={{ width: `${colRem(c.width)}rem` }} />
        ))}
        <col style={{ width: "12rem" }} />
        {seesPrice ? <col style={{ width: "11rem" }} /> : null}
        <col style={{ width: "13rem" }} />
      </colgroup>
      <thead>
        <tr data-table-sort-row="">
          <th className={cx(th, STICKY_FIRST_PLAIN, "bg-zinc-50")}>
            {bulkOn ? (
              <span className="flex items-center gap-2">
                <BulkSelectAll />
                {colLabel("position")}
              </span>
            ) : (
              colLabel("position")
            )}
          </th>
          <th className={cx(th, STICKY_PHOTO, "bg-zinc-50")}>
            <CellText max="">{colLabel("photo")}</CellText>
          </th>
          <th className={th}>
            {colLabel("video")}
            {videoRequired ? <span className="text-brand-700"> *</span> : null}
          </th>
          <th className={th}>
            <CellText max="">{t("bookWork.col.worked")}</CellText>
          </th>
          <th className={th}>
            <CellText max="">{t("bookWork.manufacturer")}</CellText>
          </th>
          <th className={th}>
            {t("bookingNcm.col")}
            <span className="text-brand-700"> *</span>
            {ncmClearable ? (
              <BulkClearNcmButton
                filledIds={items.filter((i) => !!i.ncm).map((i) => i.id)}
              />
            ) : null}
          </th>
          {columns.map((c) => (
            <th key={c.field} className={th}>
              {colLabel(c.field)}
              {isRequiredItemField(c.field) ? (
                <span className="text-brand-700"> *</span>
              ) : null}
              {c.field === "grossWeightPcKg" && bulkOn ? (
                // Fórmula do peso bruto (dono, 25/11/2026): "=*1,07".
                <span
                  className="block font-normal normal-case tracking-normal text-zinc-400"
                  title={t("bookingLots.item.grossFormulaHint")}
                  data-gross-formula-hint=""
                >
                  =*1,07
                </span>
              ) : null}
            </th>
          ))}
          {(seesPrice ? ["check", "analysis"] : ["check"]).map((k) => (
            <th key={k} className={th}>
              <CellText max="">{colLabel(k)}</CellText>
            </th>
          ))}
          <th className={th}>
            <CellText max="">{t("entityLinks.col")}</CellText>
          </th>
        </tr>
        {bulkOn ? (
          <tr data-bulk-fill-row="">
            <th className={cx(bulkTh, STICKY_FIRST_PLAIN, "bg-white")}>
              <BulkLoadButton />
            </th>
            <th className={cx(bulkTh, STICKY_PHOTO, "bg-white")} />
            <th className={bulkTh} />
            <th className={bulkTh} />
            <th className={bulkTh} />
            <th className={bulkTh}>
              {ncmEditable ? (
                <BulkFieldInput
                  field="ncm"
                  kind="number"
                  label={t("bookingNcm.col")}
                />
              ) : null}
            </th>
            {columns.map((c) => (
              <th key={c.field} className={bulkTh}>
                {bulkColumns.includes(c) ? (
                  <BulkFieldInput
                    field={c.field}
                    kind={
                      c.kind === "incoterm" || c.kind === "currency"
                        ? "select"
                        : c.kind === "number" && c.field !== "capacityMl"
                          ? "number"
                          : "text"
                    }
                    label={colLabel(c.field)}
                    quick={
                      c.field === "powerDetail"
                        ? {
                            value: NO_POWER_DETAIL,
                            label: NO_POWER_DETAIL,
                            title: t("bookingLots.item.noPower"),
                          }
                        : undefined
                    }
                    options={
                      c.kind === "incoterm"
                        ? SHEET_INCOTERMS
                        : c.kind === "currency"
                          ? SHEET_CURRENCIES
                          : undefined
                    }
                  />
                ) : null}
              </th>
            ))}
            <th className={bulkTh} />
            {seesPrice ? <th className={bulkTh} /> : null}
            <th className={bulkTh} />
          </tr>
        ) : null}
      </thead>
      <tbody>
        {items.map((item) => {
          const missing = missingItemFields(item, { video: videoRequired });
          // Linha do item trabalhado: fundo verde claro (também nas colunas
          // presas), para ver de longe o que já passou pela Seleção.
          const done = !!item.workedAt;
          const refused = refusedOf(item);
          const stuckBg = done
            ? "bg-emerald-50"
            : "bg-white group-hover:bg-[color-mix(in_oklab,var(--color-brand-50)_40%,white)]";
          return (
            <tr
              key={item.id}
              className={cx(
                "group transition",
                done ? "bg-emerald-50" : "hover:bg-brand-50/40",
              )}
              data-booking-item={item.id}
              data-booking-item-worked={
                refused ? "refused" : done ? "yes" : "no"
              }
              data-bulk-row={bulkOn ? item.id : undefined}
            >
              <td
                className={cx(
                  "border-b border-zinc-100 px-2 py-2 align-top text-xs text-zinc-500",
                  STICKY_FIRST_PLAIN,
                  stuckBg,
                )}
              >
                <label className="flex cursor-pointer items-start gap-2">
                  {bulkOn ? (
                    <BulkRowCheck
                      itemId={item.id}
                      n={String(item.position + 1)}
                    />
                  ) : null}
                  <span>
                    {item.position + 1}
                    {item.sourceRows ? (
                      <span className="block text-[10px]">
                        L{item.sourceRows}
                      </span>
                    ) : null}
                  </span>
                </label>
              </td>
              <td
                className={cx(
                  "border-b border-zinc-100 px-2 py-2 align-top",
                  STICKY_PHOTO,
                  stuckBg,
                )}
                data-booking-item-photo=""
              >
                {/* Fotos do item (dono, 26/11/2026): a principal, o
                    cartão, o "+" e a galeria com as adicionais. */}
                <BookingItemPhotosCell
                  t={t}
                  lotId={lot.id}
                  itemId={item.id}
                  label={item.itemNumber ?? String(item.position + 1)}
                  photos={bookingItemPhotos(item)}
                  cardDocumentId={item.cardDocumentId}
                  canEdit={photosEditable}
                  max={BOOKING_ITEM_PHOTOS_MAX}
                />
              </td>
              <td className="border-b border-zinc-100 px-2 py-2 align-top">
                <BookingItemVideoCell
                  lotId={lot.id}
                  itemId={item.id}
                  side="wellmix"
                  videoDocumentId={item.videoDocumentId ?? null}
                  canEdit={photosEditable}
                  required={videoRequired}
                  labels={videoLabels}
                />
              </td>
              <td className="border-b border-zinc-100 px-2 py-2 align-top text-xs">
                <Badge tone={refused ? "danger" : done ? "success" : "neutral"}>
                  {t(
                    refused
                      ? "bookWork.worked.refused"
                      : done
                        ? "bookWork.worked.selected"
                        : "bookWork.worked.no",
                  )}
                </Badge>
                {item.workedAt ? (
                  <span className="mt-0.5 block text-zinc-500">
                    {formatDate(item.workedAt, t)}
                  </span>
                ) : null}
                {/* Caminho de volta do recusado (dono, 08/12/2026). */}
                {refused && bookingLotLockable(lot.status) ? (
                  <span className="mt-1 block">
                    <RestoreBookingItemButton
                      itemId={item.id}
                      lotId={lot.id}
                      labels={restoreLabels}
                    />
                  </span>
                ) : null}
              </td>
              <td
                className={cx(
                  "border-b border-zinc-100 px-2 py-2 align-top",
                  manufacturerMismatch(item, manufacturer) && "bg-red-50",
                )}
              >
                <ManufacturerCell
                  t={t}
                  lotId={lot.id}
                  itemId={item.id}
                  manufacturer={manufacturer}
                  sheetStore={item.sheetStore ?? null}
                  mismatch={manufacturerMismatch(item, manufacturer)}
                  canEdit={editable}
                />
              </td>
              <td
                className="border-b border-zinc-100 px-2 py-2 align-top text-[13px] text-zinc-800"
                data-booking-item-ncm-cell={
                  item.ncmSource ??
                  (item.ncmRequestedAt ? "broker_pending" : "none")
                }
              >
                {ncmEditable ? (
                  <BookingItemNcmInput
                    lotId={lot.id}
                    itemId={item.id}
                    saved={item.ncm ?? ""}
                    labels={cellLabels(
                      t("bookingNcm.edit", {
                        n: item.itemNumber ?? String(item.position + 1),
                      }),
                    )}
                    suggestions={
                      item.ncm
                        ? []
                        : (ncmSuggestions.get(item.id) ?? []).map(
                            (sg: NcmSuggestion) => ({
                              ncm: sg.ncm,
                              pct: Math.round(sg.score * 100),
                              title: t("bookingNcm.suggestion", {
                                pct: Math.round(sg.score * 100),
                                n: sg.products,
                                example: sg.example,
                              }),
                            }),
                          )
                    }
                    suggestLabel={t("bookingNcm.suggestions")}
                    recommendedLabel={t("bookingNcm.recommended")}
                    fillLabel={t("bookingNcm.fillRecommended")}
                    othersLabel={t("bookingNcm.otherSuggestions")}
                  />
                ) : (
                  <span className="tabular-nums">{item.ncm ?? "—"}</span>
                )}
                <span className="mt-0.5 block">
                  {item.ncm && item.ncmSource ? (
                    <Badge
                      tone={item.ncmSource === "match" ? "info" : "neutral"}
                    >
                      {t(
                        `bookingNcm.source.${item.ncmSource}` as DictionaryKey,
                        {
                          pct: Math.round((item.ncmScore ?? 0) * 100),
                        },
                      )}
                    </Badge>
                  ) : !item.ncm && item.ncmRequestedAt ? (
                    <Badge tone="warning">{t("bookingNcm.pending")}</Badge>
                  ) : null}
                </span>
              </td>
              {columns.map((c) => (
                <td
                  key={c.field}
                  className="border-b border-zinc-100 px-2 py-2 align-top text-[13px] text-zinc-800"
                >
                  <CellText>{itemCell(item, c)}</CellText>
                </td>
              ))}
              <td className="border-b border-zinc-100 px-2 py-2 align-top text-xs">
                {missing.length ? (
                  <span
                    className="block max-w-44 whitespace-normal text-amber-800"
                    data-booking-item-missing={missing.join(",")}
                  >
                    {t("bookingLots.item.missing", {
                      list: missing.map(colLabel).join(", "),
                    })}
                  </span>
                ) : (
                  <Badge tone="success">{t("bookingLots.item.complete")}</Badge>
                )}
              </td>
              {seesPrice ? (
                <td className="border-b border-zinc-100 px-2 py-2 align-top">
                  <CellText>{analysisCell(item)}</CellText>
                </td>
              ) : null}
              <td
                className="border-b border-zinc-100 px-2 py-2 align-top text-xs"
                data-booking-item-links=""
              >
                {/* A linhagem numa linha, um elo por passo (dono,
                    17/12/2026, como a "Origem do pedido"). */}
                <ItemLineage
                  t={t}
                  links={linksOfItem(lotLinks, item.id)}
                  access={linkAccess}
                  empty={muted}
                />
              </td>
            </tr>
          );
        })}
      </tbody>
    </TableTools>
  );

  return (
    <>
      <PageHeader
        t={t}
        title={t("bookingLots.detail.title", { n: lot.number })}
        subtitle={
          // Dono e fábrica vêm do registro (partnerId e supplierId), nunca do
          // nome do arquivo, que continua no campo "Planilha".
          <span
            className="flex flex-col items-start gap-1"
            data-booking-lot-heading
          >
            <Badge tone={STATUS_TONE[lot.status]}>
              {statusLabel(lot.status)}
            </Badge>
            <span>
              {partner || lot.supplierName
                ? t("bookingLots.detail.headingSupplier", {
                    name: partner?.name ?? lot.supplierName ?? "",
                  })
                : t("bookingLots.detail.headingSupplierNone")}
            </span>
            <span>
              {supplier
                ? t("bookingLots.detail.headingFactory", {
                    name: supplier.name,
                  })
                : t("bookingLots.detail.headingFactoryNone")}
            </span>
          </span>
        }
        actions={
          <LinkButton href="/app/booking">
            {t("bookingLots.backToList")}
          </LinkButton>
        }
      />
      {/* Linha do tempo do book entre os blocos (docs/FLOW_MENU.md). */}
      <EntityTimelineCard timeline={await bookTimeline(lot)} t={t} />

      <div className="mb-3 space-y-2" data-booking-lot-notices>
        <SupplierNoLoginAlert
          suppliers={noLogin}
          canCreate={isAdmin(user)}
          t={t}
          title="supplierPrimacy.alert.noLogin"
        />
        {lot.status !== "cancelled" &&
        supplierState.gap === "no_supplier" &&
        !lot.supplierName ? (
          <Alert tone="warning">
            <span data-book-supplier-gap="no_supplier">
              {t("supplierPrimacy.alert.noSupplier")}
            </span>
          </Alert>
        ) : null}
        {lot.status !== "cancelled" &&
        supplierState.gap === "factory_unauthorized" ? (
          <Alert tone="warning">
            <span data-book-supplier-gap="factory_unauthorized">
              {t("supplierPrimacy.alert.factoryPartner")}
            </span>
          </Alert>
        ) : null}
        {/* Book do GP (dono, 18/12/2026; docs/GP_BOOK.md). */}
        <GpBookPanelCard
          user={user}
          lot={lot}
          t={t}
          invited={one("gp") === "invited"}
        />
        <FactoryAuthorizationCard
          rows={factoryRows}
          canEdit={canAuthorize && lot.status !== "cancelled"}
          back={`/app/booking/lots/${lot.id}`}
          t={t}
        />
        {itemsBlocked && editable ? (
          incomplete.length ? (
            <Alert tone="danger">
              <span className="block">{errorText}</span>
              <span
                className="mt-1 block font-medium"
                data-booking-lot-incomplete={incomplete.length}
              >
                {t("bookingLots.incomplete.count", { n: incomplete.length })}
              </span>
              <BookingPendingList items={incomplete} />
            </Alert>
          ) : (
            // Tudo completo depois do aviso: é só fechar de novo.
            <Alert tone="success">
              <span data-booking-lot-incomplete-done>
                {t("bookingLots.incomplete.done", {
                  action: t("bookingLots.detail.close.submit"),
                })}
              </span>
            </Alert>
          )
        ) : errorText ? (
          <Alert tone="danger">{errorText}</Alert>
        ) : null}
        {notices.map(([tone, text]) => (
          <Alert key={text} tone={tone}>
            {text}
          </Alert>
        ))}
        {photosEditable && (lot.fileDocumentId || lot.sheetFiles?.length) ? (
          // Sempre que há planilha guardada (dono, 26/11/2026): acrescenta
          // as fotos que cada item ainda não tem, também as adicionais.
          <form
            action={reloadBookingLotPhotosAction}
            className="flex flex-wrap items-center gap-2 text-sm text-zinc-600"
            data-booking-lot-photos-reload={noPhoto}
          >
            <input type="hidden" name="lotId" value={lot.id} />
            <span>
              {noPhoto
                ? t("bookingLots.photos.reloadHint", { n: noPhoto })
                : t("bookingLots.photos.reloadHintAll")}
            </span>
            <SubmitButton
              variant="secondary"
              pendingText={t("bookingLots.photos.reloadPending")}
            >
              {t("bookingLots.photos.reload")}
            </SubmitButton>
          </form>
        ) : null}
        {ncmEditable && ncmMissing ? (
          <form
            action={reclassifyBookingNcmAction}
            className="flex flex-wrap items-center gap-2 text-sm text-zinc-600"
            data-booking-lot-ncm-reclassify
          >
            <input type="hidden" name="lotId" value={lot.id} />
            <span>{t("bookingNcm.reclassifyHint", { n: ncmMissing })}</span>
            <SubmitButton
              variant="secondary"
              pendingText={t("bookingNcm.reclassifyPending")}
            >
              {t("bookingNcm.reclassify")}
            </SubmitButton>
          </form>
        ) : null}
        {ncmWithBroker ? (
          <Alert tone="warning">
            <span data-booking-lot-ncm-pending={ncmWithBroker}>
              {t("bookingNcm.lotPending", { n: ncmWithBroker })}{" "}
              <a href="/app/ncm-items" className={linkClass}>
                {t("bookingNcm.lotPendingLink")}
              </a>
              {!brokerExists ? (
                <span className="mt-1 block text-xs">
                  {t("bookingNcm.noBroker")}
                </span>
              ) : null}
            </span>
          </Alert>
        ) : null}
      </div>

      <ManufacturerAlert
        t={t}
        count={mixed.length}
        manufacturer={manufacturer}
        cancel={
          // A outra saída: cancelar esta importação e refazer.
          editable ? (
            <form action={moveBookingLotAction}>
              <input type="hidden" name="lotId" value={lot.id} />
              <input type="hidden" name="status" value="cancelled" />
              <SubmitButton
                variant="secondary"
                confirmText={t("bookWork.manufacturer.cancelAsk")}
                data-book-manufacturer-cancel
              >
                {t("bookWork.manufacturer.cancel")}
              </SubmitButton>
            </form>
          ) : null
        }
      />
      <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
        <Card title={t("bookingLots.detail.header")} className="lg:col-span-2">
          <DescriptionList
            items={[
              // Primeira linha (dono, 13/11/2026): à esquerda o Fornecedor (dono do
              // book, para quem vão as solicitações) e à direita a Fábrica.
              [
                t("bookingLots.partner.title"),
                <span key="p" className="flex flex-col gap-1">
                  {lot.status !== "cancelled" ? (
                    <BookingLotPartnerSelect
                      lotId={lot.id}
                      current={lot.partnerId ?? ""}
                      options={partnerOptions}
                      labels={cellLabels(t("bookingLots.partner.title"))}
                      placeholder={t("bookingLots.partner.search")}
                      noMatch={t("bookingLots.partner.noMatch")}
                    />
                  ) : (
                    (partner?.name ?? t("bookingLots.partner.supplier"))
                  )}
                  <span className="text-xs text-zinc-500">
                    {t("bookingLots.partner.hint")}
                  </span>
                  {/* Supplier digitado na importação e ainda sem cadastro:
                      cadastrar aqui o põe como Fornecedor do book. */}
                  {!lot.partnerId &&
                  lot.supplierName &&
                  lot.status !== "cancelled" ? (
                    <form
                      action={registerBookingLotPartnerAction}
                      className="flex flex-wrap items-center gap-2 text-sm"
                      data-booking-lot-supplier-pending
                    >
                      <input type="hidden" name="lotId" value={lot.id} />
                      <span className="text-amber-800">
                        {t("bookWork.supplier.pending", {
                          name: lot.supplierName,
                        })}
                      </span>
                      <SubmitButton variant="secondary">
                        {t("bookWork.supplier.register")}
                      </SubmitButton>
                    </form>
                  ) : null}
                </span>,
              ],
              [
                t("bookingLots.detail.supplier"),
                <span key="s" className="flex flex-col gap-1">
                  {editable ? (
                    <BookingLotSupplierSelect
                      lotId={lot.id}
                      current={lot.supplierId ?? ""}
                      options={supplierOptions}
                      labels={cellLabels(t("bookingLots.detail.supplierField"))}
                      placeholder={t("bookingLots.detail.supplierSearch")}
                      noMatch={t("bookingLots.detail.supplierNoMatch")}
                    />
                  ) : (
                    (supplier?.name ?? t("bookingLots.detail.supplierNone"))
                  )}
                  {sheetSupplier ? (
                    <span className="text-xs text-zinc-500">
                      {t("bookingLots.supplierSheet", {
                        name: [sheetSupplier, hint?.store, hint?.phone]
                          .filter(Boolean)
                          .join(" · "),
                      })}
                    </span>
                  ) : null}
                </span>,
              ],
              [
                t("bookingLots.detail.origin"),
                <span key="o" className="flex flex-col gap-1">
                  {lot.origin ?? "—"}
                  <span className="text-xs text-zinc-500">
                    {t("bookingLots.detail.originHint")}
                  </span>
                </span>,
              ],
              [
                t("bookingLots.detail.date"),
                <span key="d" className="flex flex-col gap-1">
                  {editable ? (
                    <BookingLotDateInput
                      lotId={lot.id}
                      saved={day}
                      labels={cellLabels(t("bookingLots.detail.dateField"))}
                    />
                  ) : (
                    formatDate(lot.bookingDate, t)
                  )}
                  {lot.sheetDate ? (
                    <span className="text-xs text-zinc-500">
                      {t("bookingLots.detail.dateSheet", {
                        date: /^\d{4}-\d{2}-\d{2}T/.test(lot.sheetDate)
                          ? formatDate(lot.sheetDate, t)
                          : lot.sheetDate,
                      })}
                    </span>
                  ) : null}
                </span>,
              ],
              [
                t("bookingLots.detail.status"),
                <Badge key="st" tone={STATUS_TONE[lot.status]}>
                  {statusLabel(lot.status)}
                </Badge>,
              ],
              [
                t("bookingLots.detail.file"),
                lot.sheetFiles?.length ? (
                  <span
                    key="fs"
                    className="flex flex-col gap-0.5"
                    data-booking-lot-sheets={lot.sheetFiles.length}
                  >
                    {lot.sheetFiles.map((f, i) => (
                      <span key={`${i}:${f.name}`}>
                        {f.documentId ? (
                          <a
                            href={`/api/files/${f.documentId}`}
                            className={linkClass}
                          >
                            {f.name}
                          </a>
                        ) : (
                          f.name
                        )}{" "}
                        <span className="text-xs text-zinc-500">
                          {t("bookWork.sheetItems", { n: f.items })}
                        </span>
                      </span>
                    ))}
                  </span>
                ) : lot.fileDocumentId ? (
                  <a
                    key="f"
                    href={`/api/files/${lot.fileDocumentId}`}
                    className={linkClass}
                  >
                    {lot.fileName}
                  </a>
                ) : (
                  lot.fileName
                ),
              ],
              [t("bookingLots.detail.owner"), owner?.name ?? "—"],
              [t("bookingLots.detail.items"), String(items.length)],
              [
                t("bookWork.incoterm"),
                <span key="inc" data-booking-lot-incoterm={lot.incoterm ?? ""}>
                  {lot.incoterm
                    ? lot.incoterm === "EXW" && typeof lot.exwValue === "number"
                      ? t("bookWork.exwShown", {
                          value: lot.exwValue.toLocaleString(intl, {
                            maximumFractionDigits: 4,
                          }),
                        })
                      : lot.incoterm
                    : "—"}
                </span>,
              ],
              [
                t("bookWork.worked.title"),
                <span key="w" data-booking-lot-worked={worked.pct}>
                  {t("bookWork.worked.share", {
                    worked: worked.worked,
                    total: worked.total,
                    pct: worked.pct,
                  })}
                </span>,
              ],
              [t("bookingLots.col.createdAt"), formatDate(lot.createdAt, t)],
            ]}
          />
          {/* Família do produto (dono, 26/11/2026): a Wellmix escolhe na capa
              do book; sem ela o book não fecha. Na cotação, sugere os
              fornecedores da família. */}
          {lot.status !== "cancelled" ? (
            <form
              action={setBookingLotFamilyAction}
              // O botão na altura do campo, não da dica abaixo dele (dono,
              // 04/12/2026): o rótulo ocupa 24 px (mt-6).
              className="mt-4 flex flex-wrap items-start gap-2"
              data-book-family-form
            >
              <input type="hidden" name="lotId" value={lot.id} />
              <div className="min-w-60 flex-1">
                <Field
                  label={t("bookFamily.label")}
                  hint={t("bookFamily.hint")}
                >
                  <Select
                    search
                    name="familyCode"
                    defaultValue={lot.familyCode ?? ""}
                    data-book-family={lot.familyCode ?? ""}
                  >
                    <option value="">{t("bookFamily.choose")}</option>
                    {families.map((f) => (
                      <option key={f.code} value={f.code}>
                        {t("bookFamily.option", { name: f.name, code: f.code })}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              {/* Linha de produto (dono, 17/12/2026): escolhida ou criada
                  como no Cadastrar produto, que passa a levá-la do book. */}
              <div className="min-w-60 flex-1" data-book-line>
                <input type="hidden" name="lineField" value="1" />
                <Field label={t("bookLine.label")} hint={t("bookLine.hint")}>
                  {lineOptions.length || lineCreatable ? (
                    <LookupField
                      fieldId="productLine"
                      options={lineOptions}
                      initial={
                        lot.productLineCode
                          ? {
                              code: lot.productLineCode,
                              name: lot.productLineName ?? lot.productLineCode,
                            }
                          : null
                      }
                      labels={{
                        placeholder: t(
                          "productRegistration.picker.placeholder",
                        ),
                        typeMore: t("productRegistration.picker.typeMore"),
                        none: t("productRegistration.picker.none"),
                        loading: t("productRegistration.picker.loading"),
                        pick: t("productRegistration.picker.pick"),
                        clear: t("productRegistration.picker.clear"),
                      }}
                      ariaLabel={t("bookLine.label")}
                      create={
                        lineCreatable
                          ? {
                              kind: "line",
                              labels: registryLabels(t),
                              data: {},
                            }
                          : null
                      }
                    />
                  ) : (
                    // Sem a lista do Sankhya: o código e o nome digitados,
                    // como no Cadastrar produto.
                    <div className="flex gap-1.5">
                      <Input
                        name="f.productLine"
                        defaultValue={lot.productLineCode ?? ""}
                        inputMode="numeric"
                        pattern="\d{1,12}"
                        maxLength={12}
                        className="w-28"
                        aria-label={t("bookLine.code")}
                        placeholder={t("bookLine.code")}
                        data-book-line-code
                      />
                      <Input
                        name="f.productLine:name"
                        defaultValue={lot.productLineName ?? ""}
                        maxLength={160}
                        aria-label={t("bookLine.name")}
                        placeholder={t("bookLine.name")}
                        data-book-line-name
                      />
                    </div>
                  )}
                </Field>
              </div>
              <SubmitButton
                variant="secondary"
                className="sm:mt-6"
                data-book-family-save
              >
                {t("bookFamily.save")}
              </SubmitButton>
            </form>
          ) : family || lot.productLineCode ? (
            <p className="mt-4 text-sm text-zinc-600" data-book-family-shown>
              {family ? (
                <>
                  {t("bookFamily.label")}:{" "}
                  {t("bookFamily.option", {
                    name: family.name,
                    code: family.code,
                  })}
                </>
              ) : null}
              {lot.productLineCode ? (
                <>
                  {family ? " · " : ""}
                  {t("bookLine.label")}:{" "}
                  {t("bookFamily.option", {
                    name: lot.productLineName ?? lot.productLineCode,
                    code: lot.productLineCode,
                  })}
                </>
              ) : null}
            </p>
          ) : null}
          {/* Loja/Fábrica e Tipo de item: vêm da importação; a Wellmix
              ajusta (e completa nos books antigos). */}
          {lot.status !== "cancelled" ? (
            <form
              action={setBookingLotMetaAction}
              className="mt-4 flex flex-wrap items-start gap-2"
              data-booking-lot-meta
            >
              <input type="hidden" name="lotId" value={lot.id} />
              <div className="min-w-60 flex-1">
                {/* FOB ou EXW e, ao lado, o Tipo de item (dono, 24/11/2026:
                    sem a linha do nº da loja e do Supplier, que são os da
                    importação). */}
                <div className="flex flex-wrap items-start gap-3">
                  {editable ? (
                    <div className="min-w-60 flex-[2]">
                      <BookIncotermFields
                        incoterm={lot.incoterm ?? ""}
                        exwValue={
                          typeof lot.exwValue === "number"
                            ? String(lot.exwValue).replace(".", decimal)
                            : ""
                        }
                        required={false}
                        labels={bookIncotermLabels(t)}
                      />
                    </div>
                  ) : null}
                  <div className="min-w-48 flex-1">
                    <Field label={t("bookWork.itemType")}>
                      <SuggestInput
                        name="itemType"
                        maxLength={80}
                        defaultValue={lot.itemType ?? ""}
                        options={itemTypes}
                        data-book-item-type
                      />
                    </Field>
                  </div>
                </div>
              </div>
              <SubmitButton variant="secondary" className="sm:mt-6">
                {t("bookWork.meta.save")}
              </SubmitButton>
            </form>
          ) : (
            <p className="mt-4 text-sm text-zinc-600">
              {[lot.storeNumber, lot.supplierName, lot.itemType]
                .filter(Boolean)
                .join(" · ") || "—"}
            </p>
          )}
          <form
            action={setBookingLotNoteAction}
            className="mt-4 flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="lotId" value={lot.id} />
            <div className="min-w-60 flex-1">
              <Field label={t("bookingLots.detail.note")}>
                <Input
                  name="note"
                  defaultValue={lot.note ?? ""}
                  maxLength={500}
                />
              </Field>
            </div>
            <SubmitButton variant="secondary">
              {t("bookingLots.detail.noteSave")}
            </SubmitButton>
          </form>
        </Card>

        <div className="space-y-4">
          {/* Com quem está o book (trava): o analista pega para si e libera;
              quem supervisiona vê há quanto tempo e libera de qualquer um. */}
          <Card title={t("bookWork.lock.title")} dense>
            {held ? (
              <div className="space-y-2" data-booking-lot-held={held.lock.id}>
                <p className="text-sm text-zinc-700">
                  {t("bookWork.lock.heldBy", {
                    name: held.user?.name ?? "—",
                    time: durationText(held.minutes),
                  })}{" "}
                  <Badge tone={heldLate ? "danger" : "success"}>
                    {t(heldLate ? "bookWork.sla.late" : "bookWork.sla.ok", {
                      h: settings.bookingLockSlaHours,
                    })}
                  </Badge>
                </p>
                {held.lock.scope === "type" ? (
                  <p className="text-xs text-zinc-500">
                    {t("bookWork.lock.byType", {
                      type: held.lock.itemType ?? "",
                    })}
                  </p>
                ) : null}
                {held.canRelease ? (
                  <form action={unlockBookingAction}>
                    <input type="hidden" name="lockId" value={held.lock.id} />
                    <input type="hidden" name="from" value={lot.id} />
                    <SubmitButton variant="secondary" data-booking-unlock>
                      {t(
                        held.lock.scope === "type"
                          ? "bookWork.unlock.type"
                          : "bookWork.unlock",
                      )}
                    </SubmitButton>
                  </form>
                ) : (
                  // Quem travou não libera: só o gestor, ou sozinha quando
                  // o book inteiro fica trabalhado.
                  <p className="text-xs text-zinc-500" data-booking-no-unlock>
                    {t("bookWork.unlock.rule")}
                  </p>
                )}
              </div>
            ) : bookingLotLockable(lot.status) ? (
              <form
                action={lockBookingLotAction}
                className="space-y-2"
                data-booking-lot-free
              >
                <p className="text-sm text-zinc-600">
                  {t("bookWork.lock.body", { h: settings.bookingLockSlaHours })}
                </p>
                <input type="hidden" name="lotId" value={lot.id} />
                <input type="hidden" name="from" value={lot.id} />
                <SubmitButton variant="secondary" data-booking-lock>
                  {t("bookWork.lock")}
                </SubmitButton>
              </form>
            ) : (
              // Rascunho (ou cancelado): ainda não é trabalhado na seleção.
              <p className="text-sm text-zinc-600" data-booking-lot-no-lock>
                {t("bookWork.lock.afterDraft")}
              </p>
            )}
          </Card>
          {editable && !lot.supplierId && hint?.name ? (
            <Card title={t("bookingLots.detail.suggest.title")} dense>
              <p className="mb-2 text-sm text-zinc-600">
                {t("bookingLots.detail.suggest.body")}
              </p>
              <form
                action={registerBookingLotSupplierAction}
                className="space-y-2"
                data-booking-lot-suggest
              >
                <input type="hidden" name="lotId" value={lot.id} />
                <Field label={t("bookingLots.detail.suggest.name")}>
                  <Input
                    name="name"
                    defaultValue={hint.name}
                    required
                    maxLength={160}
                  />
                </Field>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field label={t("bookingLots.detail.suggest.store")}>
                    <Input
                      name="storeNumber"
                      // O nº da loja digitado na importação é o da Fábrica.
                      defaultValue={lot.storeNumber ?? hint.store ?? ""}
                      maxLength={60}
                    />
                  </Field>
                  <Field label={t("bookingLots.detail.suggest.phone")}>
                    <Input
                      name="phone"
                      defaultValue={hint.phone ?? ""}
                      maxLength={40}
                    />
                  </Field>
                  <Field label={t("bookingLots.detail.suggest.city")}>
                    <Input
                      name="city"
                      defaultValue={hint.city ?? ""}
                      maxLength={80}
                    />
                  </Field>
                  <Field label={t("bookingLots.detail.suggest.country")}>
                    <Input name="country" defaultValue="China" maxLength={60} />
                  </Field>
                </div>
                <SubmitButton
                  pendingText={t("bookingLots.detail.suggest.pending")}
                >
                  {t("bookingLots.detail.suggest.submit")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}

          {editable ? (
            <Card title={t("bookingLots.detail.close.title")} dense>
              <div className="mb-2">
                {!closeBlocked ? (
                  <Alert tone="success">{t("bookingLots.detail.ready")}</Alert>
                ) : (
                  <Alert tone="warning">
                    <span data-booking-lot-close-pending>
                      {t("bookingLots.detail.pending", {
                        list: pendingList.join(", "),
                      })}
                    </span>
                    {/* Na lista de cima (depois de tentar fechar) ela já
                        aparece; aqui, antes disso. */}
                    {!itemsBlocked && incompleteNow.length ? (
                      <span
                        className="mt-1 block"
                        data-booking-lot-incomplete={incompleteNow.length}
                      >
                        <BookingPendingList items={incompleteNow} narrow />
                      </span>
                    ) : null}
                  </Alert>
                )}
              </div>
              <p className="mb-2 text-sm text-zinc-600">
                {t("bookingLots.detail.close.body")}
              </p>
              <form
                action={closeBookingLotAction}
                className="space-y-2"
                data-booking-lot-close
              >
                <input type="hidden" name="lotId" value={lot.id} />
                <SubmitButton
                  pendingText={t("bookingLots.detail.close.pending")}
                  disabled={closeBlocked}
                  title={
                    closeBlocked
                      ? t("bookingLots.detail.pending", {
                          list: pendingList.join(", "),
                        })
                      : undefined
                  }
                  data-booking-lot-close-submit
                >
                  {t("bookingLots.detail.close.submit")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}

          {seesPrice && lot.status !== "draft" && lot.status !== "cancelled" ? (
            <Card title={t("bookingForecast.title")} dense>
              {lot.analyzedAt ? (
                <p className="mb-2 text-sm text-zinc-600">
                  {t("bookingForecast.lot.at", {
                    date: formatDate(lot.analyzedAt, t),
                  })}
                </p>
              ) : null}
              {/* Sem botão de refazer (dono, 24/11/2026): o job de hora em
                  hora completa os itens que ficaram sem a previsão. */}
              <p
                className="text-xs text-zinc-500"
                data-booking-lot-forecast-auto
              >
                {t("bookingForecast.lot.auto")}
              </p>
            </Card>
          ) : null}

          {bookingLotMoves(lot.status).length ? (
            <Card title={t("bookingLots.detail.move")} dense>
              <form
                action={moveBookingLotAction}
                className="flex flex-wrap items-end gap-2"
                data-booking-lot-move
              >
                <input type="hidden" name="lotId" value={lot.id} />
                <div className="min-w-40 flex-1">
                  <Field label={t("bookingLots.detail.moveTo")}>
                    <Select name="status" required defaultValue="">
                      <option value="" disabled>
                        {t("common.select")}
                      </option>
                      {bookingLotMoves(lot.status).map((s) => (
                        <option key={s} value={s}>
                          {statusLabel(s)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <SubmitButton variant="secondary">
                  {t("bookingLots.detail.moveSubmit")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}

          {/* Histórico do passo: 1º acesso e 1º download de cada login
              (dono, 17/12/2026; docs/STEP_TOUCHES.md). */}
          <StepTouchHistoryCard t={t} entries={touchHistory} />
        </div>
      </div>

      <section className="mt-4">
        <Card
          title={`${t("bookingLots.detail.itemsTitle", { n: items.length })} · ${t(
            "bookWork.worked.share",
            { worked: worked.worked, total: worked.total, pct: worked.pct },
          )}`}
        >
          <p className="mb-2 text-xs text-zinc-500">
            {editable
              ? t("bookingLots.detail.itemsHint")
              : t("bookingLots.detail.itemsLocked", {
                  status: statusLabel(lot.status).toLowerCase(),
                }) + (ncmEditable ? ` ${t("bookingNcm.closedHint")}` : "")}
            {bulkOn && items.length ? (
              <span className="block" data-bulk-hint>
                {t("bookingLots.bulk.hint")}
              </span>
            ) : null}
          </p>
          {items.length ? (
            bulkOn ? (
              <BookingBulkProvider
                lotId={lot.id}
                mode="wellmix"
                itemIds={items.map((i) => i.id)}
                rowLabels={Object.fromEntries(
                  items.map((i) => [i.id, String(i.position + 1)]),
                )}
                fieldLabels={{
                  ncm: t("bookingNcm.col"),
                  ...Object.fromEntries(
                    columns.map((c) => [c.field, colLabel(c.field)]),
                  ),
                }}
                labels={bulkFillLabels(t)}
              >
                {/* Seleção direto do book (dono, 23/11/2026): os itens
                    marcados vão para a Seleção de itens como um grupo, ou
                    são recusados (ficam trabalhados; 24/11/2026). Só com o
                    book fora do rascunho: antes disso ele ainda não é
                    trabalhado. */}
                {bookingLotLockable(lot.status) && settings.bookingWorkOnLot ? (
                  <div
                    className="mb-2 flex flex-wrap items-center gap-2"
                    data-booking-to-selection
                  >
                    <BulkSelectionLink max={GROUP_MAX} />
                    <BulkRefuseButton />
                    <span className="text-xs text-zinc-500">
                      {t("bookWork.toSelection.hint")}
                    </span>
                  </div>
                ) : null}
                {itemsTable}
              </BookingBulkProvider>
            ) : (
              itemsTable
            )
          ) : (
            <Empty>{t("bookingLots.empty")}</Empty>
          )}
          {lot.extraHeaders?.length ? (
            <p className="mt-2 text-xs text-zinc-500">
              {t("bookingLots.detail.extra", {
                list: lot.extraHeaders.join(", "),
              })}
            </p>
          ) : null}
        </Card>
      </section>
    </>
  );
}
