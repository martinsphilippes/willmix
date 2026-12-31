import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canViewOrder, isWellmix } from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { orderHasStep } from "@/lib/milestone-release";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  findStep,
  retiredStepHref,
  isPerProductStep,
  partnerStepsOf,
  stepHelpKey,
  stepId,
  stepLabelKey,
} from "@/lib/flow";
import { stepProductLanes } from "@/lib/step-products";
import { MasterStepCard } from "@/components/master-step-card";
import { FlowOrderInStep } from "@/components/flow-order-step";
import { DownPaymentStep } from "@/components/down-payment-step";
import { Alert, PageHeader } from "@/components/ui";
import { errorTextFor } from "@/i18n/error-text";

/*
 * O pedido na tela do passo (dono, 14/11/2026; docs/FLOW_MENU.md): tudo o
 * que o passo tem para este pedido, feito e aberto, com o formulário onde
 * ainda dá para agir; as ações voltam para cá. A Wellmix vê tudo do passo;
 * o parceiro, só os passos dele e só o que é dele (dono, 14/11/2026).
 * Nos passos por produto (Certificação), ?item=<item do pedido> abre só o
 * produto da linha em que se clicou "Resolver".
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export default async function FlowOrderStepPage({
  params,
  searchParams,
}: PageProps<"/app/flow/[block]/[step]/[order]">) {
  const { block, step: key, order: orderId } = await params;
  const retired = retiredStepHref(block, key);
  if (retired && ID.test(orderId)) redirect(`${retired}/${orderId}`);
  const step = findStep(block, key);
  if (!step || step.badgeOnly || !ID.test(orderId)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/app/flow/${block}/${key}/${orderId}`);
  // Parceiro (dono, 14/11/2026): só os passos dele e os pedidos dele (a
  // checagem do pedido, canViewOrder, fica no componente).
  const wellmix = isWellmix(user);
  if (
    !wellmix &&
    !partnerStepsOf(user.role).some(
      (x) => x.block === step.block && x.key === step.key,
    )
  )
    notFound();
  requireScreen(user, wellmix ? step.screen : "orders");
  // Passo com tela própria: o pedido não abre numa segunda tela do passo
  // (dono, 24/12/2026). A Solicitação de Container acha a solicitação do pedido
  // (abaixo).
  const bookingSelection = stepId(step) === "production/booking-selection";
  if (step.href && !bookingSelection) redirect(step.href);
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? String(sp[k]) : null);
  const t = await getT();
  const oneOf = (v: string | null, list: string[], prefix: string) =>
    v && list.includes(v) ? t(`${prefix}.${v}` as DictionaryKey) : null;
  const done = str("importStep") ?? str("certStep");
  const item = str("item");
  const decided =
    str("decided") === "approved" || str("decided") === "rejected"
      ? (str("decided") as "approved" | "rejected")
      : null;
  // Passo que não é do Master control (dono, 23/12/2026): leva às Entregas.
  const target = await getStore().get("orders", orderId);
  if (target && !orderHasStep(target, stepId(step))) {
    if (!canViewOrder(user, target)) notFound();
    return (
      <div data-flow-order-step={`${block}/${key}`}>
        <PageHeader
          title={t(stepLabelKey(step))}
          subtitle={t(stepHelpKey(step))}
        />
        <MasterStepCard user={user} order={target} step={step} t={t} />
      </div>
    );
  }
  // Solicitação de Container (dono, 23/12/2026): a solicitação do pedido, ou a fila.
  if (bookingSelection) {
    if (!target || !canViewOrder(user, target)) notFound();
    const { bookingSelectionHref } =
      await import("@/lib/services/freight-booking");
    redirect(await bookingSelectionHref(user, target));
  }
  // Um processo só para a arte (dono, 05/12/2026): a arte por produto.
  if (
    block === "order" &&
    (step.key === "art" || step.key === "art-material")
  ) {
    const { adoptArtLanesFor } = await import("@/lib/services/art-lanes");
    await adoptArtLanesFor([orderId]);
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026): o item aberto
    // do pedido antigo fecha com o combinado ou com o do Book.
    if (step.key === "art-material") {
      const { refreshPurchaseGates } =
        await import("@/lib/services/purchase-gates");
      await refreshPurchaseGates(orderId, null);
    }
  }
  // Memorial de certificação por produto (dono, 06/12/2026): o pedido aberto
  // com o certificado por fazer ganha o memorial antes dele.
  if (block === "order" && step.key === "certification") {
    const { adoptMemorialLanesFor } =
      await import("@/lib/services/cert-memorial");
    await adoptMemorialLanesFor([orderId]);
  }
  // Retirada das amostras por produto (dono, 18/12/2026): o pedido de
  // amostras já aberto ganha a data da retirada de cada produto.
  if (block === "production" && step.key === "sample") {
    const { adoptSamplePickupLanesFor } =
      await import("@/lib/services/sample-pickup");
    await adoptSamplePickupLanesFor([orderId]);
  }
  const view = await FlowOrderInStep({
    user,
    step,
    orderId,
    t,
    tariffOrigin: str("tariffOrigin"),
    focus:
      item &&
      // Inspeção: o produto é a linha do relatório (dono, 19/12/2026).
      (isPerProductStep(step) ||
        stepProductLanes(stepId(step)) ||
        stepId(step) === "production/inspection") &&
      ID.test(item)
        ? item
        : null,
    notices: {
      import: oneOf(
        done,
        ["submitted", "validated", "rejected"],
        "importFlow.done",
      ),
      production: oneOf(
        str("production"),
        ["saved", "followup", "scheduled", "inspected", "fixed"],
        "production.done",
      ),
      receiving: oneOf(
        str("receiving"),
        ["saved", "counted", "ric", "returned", "closed"],
        "receiving.done",
      ),
      artwork: oneOf(
        str("artwork"),
        ["designer", "reported", "fixed", "accepted", "reopened"],
        "artwork.done",
      ),
      freight: str("freight"),
      freightN: /^\d{1,3}$/.test(str("freightN") ?? "")
        ? Number(str("freightN"))
        : 0,
      sheetError: str("error"),
      sheetDone: str("sheetDone"),
      shippingDone: str("shippingDone"),
      shippingAt: str("shippingAt"),
      certAgendaSaved: str("certAgenda") === "saved",
      certMemorialDone: str("certMemorial"),
      certMemorialError: str("error"),
      salesScheduled: str("scheduled") === "1",
      bulk: str("bulk"),
      bulkError: str("bulkError"),
    },
  });
  if (!view) notFound();
  // Passo Financeiro (dono, 18/12/2026): o pagamento do sinal, os
  // comprovantes e a confirmação do fornecedor, com a volta para cá.
  const downPayment =
    block === "order" && step.key === "down-payment"
      ? await DownPaymentStep({
          user,
          orderId,
          t,
          returnTo: `/app/flow/order/down-payment/${orderId}`,
          notice:
            str("paid") ?? (str("terms") === "applied" ? "applied" : null),
        })
      : null;
  return (
    <div data-flow-order-step={`${block}/${key}`}>
      <PageHeader
        title={t(stepLabelKey(step))}
        subtitle={t(stepHelpKey(step))}
      />
      {/* Aprovar ou reprovar um item do passo: o que aconteceu, à vista
          (dono, 05/12/2026). */}
      {decided ? (
        <div className="mb-3" data-requirement-decided={decided}>
          <Alert tone={decided === "approved" ? "success" : "warning"}>
            {t(`requirement.decided.${decided}`)}
          </Alert>
        </div>
      ) : null}
      {str("error") === "reject_note_short" ? (
        <div className="mb-3" data-requirement-error>
          <ActionError t={t}>{t("orders.error.reject_note_short")}</ActionError>
        </div>
      ) : null}
      {str("saved") === "1" ? (
        <div className="mb-3">
          <Alert tone="success">{t("flow.work.saved")}</Alert>
        </div>
      ) : null}
      {/* Linha do "Já feito" limpa (dono, 17/12/2026). */}
      {str("cleared") === "1" ? (
        <div className="mb-3" data-step-done-cleared>
          <Alert tone="success">{t("stepActions.cleared")}</Alert>
        </div>
      ) : null}
      {/* A recusa das ações da tela (enviar, editar, limpar), dita; o
          relatório de inspeção, o memorial e a Venda mostram a deles no
          quadro. */}
      {str("error") &&
      str("error") !== "reject_note_short" &&
      !(block === "production" && step.key === "inspection") &&
      // Dados do pedido e Montagem de caixas da amostra: o erro vai no bloco.
      !str("shippingAt") &&
      !(block === "order" && step.key === "certification") &&
      !(block === "sales" && step.key === "sale") ? (
        <div className="mb-3" data-flow-order-error={str("error")}>
          <ActionError t={t}>
            {errorTextFor(t, str("error")!.slice(0, 60), [
              "orders.error",
              "dieCut.error",
              "agencyReview.error",
            ])}
          </ActionError>
        </div>
      ) : null}
      {downPayment}
      {view}
    </div>
  );
}
