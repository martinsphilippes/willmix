import { ActionError } from "@/components/action-error";
import { SANKHYA_SUPPLIER_TYPES } from "@/lib/sankhya-supplier";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui";
import { VisitForm } from "../../_components/visit-form";
import { errorMessage } from "../../_components/shared";

export default async function NewVisitPage({
  searchParams,
}: PageProps<"/app/sourcing/visits/new">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "sourcing");
  const { error } = await searchParams;
  const t = await getT();
  const suppliers = await getStore().list("parties", {
    filter: { type: [...SANKHYA_SUPPLIER_TYPES] },
    orderBy: "name",
  });
  const errorText = errorMessage(t, error);
  return (
    <>
      <PageHeader
        help={{
          body: "help.sourcing.visit.body",
          steps: "help.sourcing.visit.steps",
        }}
        t={t}
        title={t("sourcing.newVisit")}
      />
      {errorText ? (
        <div className="mb-3">
          <ActionError t={t}>{errorText}</ActionError>
        </div>
      ) : null}
      {/* Largura toda: num espaço largo as seções do formulário ficam duas a duas. */}
      <div className="min-w-0">
        <VisitForm t={t} suppliers={suppliers} />
      </div>
    </>
  );
}
