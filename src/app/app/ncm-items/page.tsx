import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import {
  canFillBookingNcm,
  ncmDeskRows,
  ncmLotRows,
} from "@/lib/services/booking-ncm";
import { getT } from "@/i18n/server";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import { Alert, Empty, PageHeader } from "@/components/ui";
import { NcmDesk, type NcmDeskLabels } from "./_components/ncm-desk";
import { NcmLots } from "./_components/ncm-lots";
import { PriceKg } from "./_components/price-kg";
import { productsWithoutPriceKg } from "@/lib/services/product-price-kg";
import { recordStepDeskAccess } from "@/lib/services/step-touch";

/*
 * NCM dos itens de book (docs/BOOKING.md, "NCM do item" e "Mesa do NCM"):
 * os itens que foram para o despachante numa tabela padrão, com busca,
 * filtros, fotos e sugestões, e o NCM a aplicar no alto (dono, 04/12/2026).
 * Só o produto: sem fornecedor, fábrica, preço nem cliente.
 */
const LABELS: Array<keyof NcmDeskLabels> = [
  "howTitle",
  "how1",
  "how2",
  "how3",
  "search",
  "status",
  "statusPending",
  "statusDone",
  "statusAll",
  "book",
  "itemType",
  "family",
  "material",
  "package",
  "group",
  "all",
  "clear",
  "selected",
  "selectFiltered",
  "unselect",
  "ncm",
  "apply",
  "pending",
  "done",
  "needItems",
  "needNcm",
  "tooMany",
  "empty",
  "colPhoto",
  "colBook",
  "colItem",
  "colCode",
  "colProduct",
  "colMaterial",
  "colPackage",
  "colBox",
  "colInner",
  "colCapacity",
  "colSize",
  "colWeight",
  "colColor",
  "colFunction",
  "colGroup",
  "colNcm",
  "colSuggestions",
  "colSince",
  "useSuggestion",
  "filterGroup",
  "sourceBroker",
  "sourceManual",
  "sourceMatch",
  "li",
  "liKeep",
  "priceKg",
  "liNo",
  "liPre",
  "liPost",
  "heldBy",
  "startFirst",
];

export default async function NcmItemsPage({
  searchParams,
}: PageProps<"/app/ncm-items">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/ncm-items");
  requireScreen(user, "tasks");
  if (!canFillBookingNcm(user)) notFound();
  const query = await searchParams;
  const one = (k: string) => {
    const v = query[k];
    return typeof v === "string" ? v : "";
  };
  const t = await getT();
  const [rows, lots, unpriced] = await Promise.all([
    ncmDeskRows(user),
    ncmLotRows(user),
    productsWithoutPriceKg(user),
  ]);
  // 1º acesso à Mesa do NCM (dono, 17/12/2026; docs/STEP_TOUCHES.md): o NCM
  // se faz na própria tabela, então a 1ª vez de quem vê conta em cada book
  // dos itens da mesa (passo Book), gravada depois de responder.
  recordStepDeskAccess(
    user,
    "ncmDesk",
    [...new Set(rows.map((r) => r.lotId))].map((lotId) => ({
      stepId: "new-product/books",
      subject: "booking_lot" as const,
      subjectId: lotId,
      itemId: null,
    })),
  );

  const error = one("error");
  const key = [
    `bookingNcm.error.${error}`,
    `bookingLots.error.${error}`,
    `common.${error}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  const errorText = !error ? null : key ? t(key) : fallbackError(t, error);
  const done = Number(one("done")) || 0;
  const priced = Number(one("priced")) || 0;
  // Os textos vão crus ({n}, {from}…): o componente troca as marcas.
  const labels = Object.fromEntries(
    LABELS.map((k) => {
      const dictKey = `bookingNcm.desk.${k}` as DictionaryKey;
      return [k, dictionaries[t.locale]?.[dictKey] ?? dictionaries.pt[dictKey]];
    }),
  ) as NcmDeskLabels;

  return (
    <>
      <PageHeader
        title={t("bookingNcm.page.title")}
        subtitle={t("bookingNcm.page.subtitle")}
      />
      <div className="mb-3 space-y-2">
        <ActionError t={t}>{errorText}</ActionError>
        {done ? (
          <Alert tone="success">{t("bookingNcm.page.done", { n: done })}</Alert>
        ) : null}
        {priced ? (
          <Alert tone="success">{t("priceKg.done", { n: priced })}</Alert>
        ) : null}
      </div>
      {lots?.length ? <NcmLots t={t} rows={lots} /> : null}
      {rows.length ? (
        <NcmDesk
          rows={rows}
          labels={labels}
          pager={{
            range: t("tableTools.range", {
              from: "{from}",
              to: "{to}",
              total: "{total}",
            }),
            perPage: t("tableTools.perPage"),
            prev: t("tableTools.prev"),
            next: t("tableTools.next"),
          }}
          intl={t.intl}
          initial={{ group: one("group"), book: one("book"), q: one("q") }}
        />
      ) : (
        <Empty>{t("bookingNcm.page.empty")}</Empty>
      )}
      {unpriced.length ? <PriceKg t={t} rows={unpriced} /> : null}
    </>
  );
}
