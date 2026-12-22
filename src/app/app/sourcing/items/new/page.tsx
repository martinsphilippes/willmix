import { ActionError } from "@/components/action-error";
import { isSankhyaSupplierType } from "@/lib/sankhya-supplier";
import { listByIds } from "@/lib/db/lookup";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import { PageHeader, TextLink, formatDate } from "@/components/ui";
import { ItemForm, type ItemPreset } from "../../_components/item-form";
import { errorMessage } from "../../_components/shared";

export default async function NewSourcingItemPage({
  searchParams,
}: PageProps<"/app/sourcing/items/new">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "sourcing");
  const { error, visitId } = await searchParams;
  const t = await getT();
  const store = getStore();
  const [lines, visit] = await Promise.all([
    store.list("product_lines", { orderBy: "name" }),
    typeof visitId === "string" && visitId
      ? store.get("supplier_visits", visitId)
      : Promise.resolve(null),
  ]);
  // Item nascido de uma visita herda fornecedor, cidade, local e data.
  const preset: ItemPreset | undefined = visit
    ? {
        visitId: visit.id,
        supplierId: visit.supplierId,
        supplierName: visit.supplierName,
        city: visit.city,
        location: visit.location,
        foundAt: visit.visitedAt,
      }
    : undefined;
  // Só o fornecedor da visita; o campo busca os demais pelo nome.
  const suppliers = (
    await listByIds(store, "parties", [visit?.supplierId])
  ).filter((p) => isSankhyaSupplierType(p.type));
  const errorText = errorMessage(t, error);
  return (
    <>
      <PageHeader
        help={{
          body: "help.sourcing.itemNew.body",
          steps: "help.sourcing.itemNew.steps",
        }}
        t={t}
        title={t("sourcing.newItem")}
        subtitle={
          visit ? (
            <span>
              {t("sourcing.item.visit")}:{" "}
              <TextLink href={`/app/sourcing/visits/${visit.id}`}>
                {visit.supplierName ?? visit.factoryName ?? visit.id}
              </TextLink>{" "}
              · {formatDate(visit.visitedAt, t)}
            </span>
          ) : undefined
        }
      />
      {errorText ? (
        <div className="mb-3">
          <ActionError t={t}>{errorText}</ActionError>
        </div>
      ) : null}
      {/* Largura toda: num espaço largo as seções do formulário ficam duas a duas. */}
      <div className="min-w-0">
        <ItemForm
          t={t}
          suppliers={suppliers}
          lines={lines}
          preset={preset}
          showPrice={canSeePurchasePrice(user)}
        />
      </div>
    </>
  );
}
