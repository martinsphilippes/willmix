import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import { listSupplierSheets } from "@/lib/services/supplier-sheets";
import {
  Badge,
  Card,
  OpenLink,
  PageHeader,
  Table,
  Td,
  Th,
  formatDate,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SituationHeads } from "@/components/order-standard-cells";
import { CompletionTd, SlaTd, TurnTd } from "@/components/situation-cells";
import { activityDueAt } from "@/lib/activity-due";
import { activityDays } from "@/lib/services/activity-due";
import { completion } from "@/lib/completion";
import { LinkTabs } from "@/components/link-tabs";
import { ActionsTd, ActionsTh, ItemName } from "@/components/table-parts";

/*
 * Fichas técnicas dos fornecedores (dono, 20/11/2026; docs/PURCHASE_DEMAND.md,
 * "Ficha técnica na cotação"): o que cada fornecedor informou, confirmou ou
 * corrigiu, com as correções esperando a revisão do Cadastro primeiro. Fora
 * do menu: chega-se pelas Pendências e pelo comparativo da cotação.
 */
export default async function SupplierSheetsPage({
  searchParams,
}: PageProps<"/app/supplier-sheets">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "products");
  if (!isWellmix(user)) notFound();
  const sp = await searchParams;
  const t = await getT();
  const days = await activityDays();
  const filter = sp.review === "all" ? "all" : "pending";
  const rows = await listSupplierSheets(user, { review: filter });
  return (
    <div data-supplier-sheets>
      <PageHeader
        title={t("supplierSheet.list.title")}
        subtitle={t("supplierSheet.list.subtitle")}
      />
      <LinkTabs
        label={t("supplierSheet.list.title")}
        tabs={(["pending", "all"] as const).map((key) => ({
          id: key,
          href: `/app/supplier-sheets?review=${key}`,
          active: filter === key,
          label: t(`supplierSheet.list.${key}`),
          data: { "data-supplier-sheets-filter": key },
        }))}
      />
      <Card>
        {rows.length ? (
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("common.product")}</Th>
                <Th>{t("quote.supplier")}</Th>
                <Th>{t("supplierSheet.board.col.kind")}</Th>
                <Th>{t("supplierSheet.list.col.review")}</Th>
                <SituationHeads t={t} omit={["step"]} />
                <Th>{t("supplierSheet.list.col.date")}</Th>
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ sheet, product, supplier }) => (
                <tr
                  key={sheet.id}
                  className={rowClass}
                  data-supplier-sheet-row={sheet.id}
                >
                  <Td>
                    {/* O nome abre a ficha, como o ícone (P16); o código
                        Wellmix embaixo (P17). */}
                    <ItemName
                      name={
                        product
                          ? productNameText(t, product.name)
                          : sheet.productId
                      }
                      href={`/app/supplier-sheets/${sheet.id}`}
                      code={product?.sku}
                    />
                  </Td>
                  <Td>{supplier?.name ?? sheet.supplierId}</Td>
                  <Td>
                    <Badge
                      tone={sheet.kind === "corrected" ? "warning" : "neutral"}
                    >
                      {t(`supplierSheet.kind.${sheet.kind}`)}
                    </Badge>
                  </Td>
                  <Td>
                    {sheet.review ? (
                      <Badge
                        tone={
                          sheet.review === "pending"
                            ? "warning"
                            : sheet.review === "accepted"
                              ? "success"
                              : "neutral"
                        }
                      >
                        {t(`supplierSheet.review.${sheet.review}`)}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </Td>
                  {/* A ficha que diverge do cadastro espera a Wellmix
                      conferir; as outras já estão prontas. */}
                  <TurnTd
                    t={t}
                    party={sheet.review === "pending" ? "wellmix" : null}
                    href={`/app/supplier-sheets/${sheet.id}`}
                  />
                  <SlaTd
                    t={t}
                    dueAt={
                      sheet.review === "pending"
                        ? activityDueAt(
                            "supplier_sheet_review",
                            sheet.confirmedAt ?? sheet.updatedAt,
                            days,
                          )
                        : null
                    }
                    pending={sheet.review === "pending"}
                  />
                  <CompletionTd
                    t={t}
                    c={completion(sheet.review === "pending" ? 0 : 1, 1)}
                  />
                  <Td className="tabular-nums">
                    {formatDate(sheet.confirmedAt, t)}
                  </Td>
                  <ActionsTd>
                    <OpenLink
                      href={`/app/supplier-sheets/${sheet.id}`}
                      label={t("supplierSheet.open")}
                    />
                  </ActionsTd>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-zinc-600" data-supplier-sheets-empty>
            {t("supplierSheet.list.empty")}
          </p>
        )}
      </Card>
      <p className="mt-3 text-xs text-zinc-500">
        <Link href="/app/products" className={linkClass}>
          {t("nav.products")}
        </Link>
      </p>
    </div>
  );
}
