import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import { inspectionSheetView } from "@/lib/services/inspection-sheet";
import { PageHeader, linkClass } from "@/components/ui";
import { InspectionSheetCard } from "@/components/inspection-sheet-card";

/*
 * Relatório de inspeção por produto do pedido (docs/INSPECTION_SHEET.md): a
 * tabela da planilha FOR-CI-0001 em tela cheia. A mesma tabela fica na tela
 * do passo Inspeção. Abrem a Wellmix e o fornecedor do pedido; o cliente
 * nunca.
 */
export default async function InspectionSheetPage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]/inspection-sheet">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const { id } = await params;
  const { error, sheetDone: done } = await searchParams;
  const view = await inspectionSheetView(user, id);
  if (!view) notFound();
  const t = await getT();
  return (
    <>
      <PageHeader
        t={t}
        title={t("inspectionSheet.title", { n: String(view.order.number) })}
        subtitle={t("inspectionSheet.subtitle")}
        actions={
          // O GP do book não abre o pedido (docs/GP_BOOK.md): volta aos books.
          view.gp ? (
            <Link href="/app/booking" className={linkClass}>
              {t("gpBook.backToBooks")}
            </Link>
          ) : (
            <Link href={`/app/orders/${view.order.id}`} className={linkClass}>
              {t("inspectionSheet.back")}
            </Link>
          )
        }
      />
      <InspectionSheetCard
        t={t}
        view={view}
        error={typeof error === "string" ? error : null}
        done={typeof done === "string" ? done : null}
      />
    </>
  );
}
