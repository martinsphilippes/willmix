import type { Translate } from "@/i18n";
import { getStore, type Order, type User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { recordSalesOfferAction } from "@/app/app/actions/sales-offers";
import { Card, Input, LinkButton, formatDate } from "./ui";
import { SubmitButton } from "./submit-button";
import {
  StepActionBlock,
  StepActions,
  StepDoneTable,
  type StepDoneRow,
} from "./step-actions";

/*
 * Pedido no passo Vendas → Amostras e as fotos reais de Produção → Amostra
 * (conferência dos passos estacionados, 07/12/2026; docs/FLOW_MENU.md,
 * "Tabelas dos passos" e "Regras de consistência"): a linha do pedido na
 * lista abre o pedido no passo, e é aqui que a ação aparece, na ordem do
 * Mapa, com "Quem faz" e o "Já feito". Antes, o pedido aberto pela linha
 * dizia "Nada deste passo para este pedido" e a ação só existia embaixo da
 * lista (Amostras) ou no detalhe do pedido (show room, fotos reais).
 */

const stepDone = (s: { status: string } | undefined) =>
  !!s && (s.status === "submitted" || s.status === "validated");

/**
 * Vendas → Amostras (mapa E23, V2): 1. a Wellmix confere as amostras que
 * chegaram ao show room (tela do pedido, o atalho); 2. o Comercial oferece a
 * amostra a um cliente e registra a quem. O que já foi feito vai para o
 * "Já feito". Só a Wellmix (o passo não é de quem é de fora).
 */
export async function SalesSampleWork({
  t,
  user,
  order,
  returnTo,
}: {
  t: Translate;
  user: User;
  order: Order;
  returnTo: string;
}) {
  if (!isWellmix(user)) return null;
  const store = getStore();
  const [steps, receipts, offers] = await Promise.all([
    store
      .list("import_steps", {
        filter: {
          orderId: order.id,
          key: ["samples_brazil", "samples_brazil_received"],
        },
      })
      .catch(() => []),
    store
      .list("showroom_receipts", { filter: { orderId: order.id } })
      .catch(() => []),
    store
      .list("sales_offers", { filter: { orderId: order.id, kind: "sample" } })
      .catch(() => []),
  ]);
  const sent = stepDone(steps.find((s) => s.key === "samples_brazil"));
  const arrived = stepDone(
    steps.find((s) => s.key === "samples_brazil_received"),
  );
  const receipt = receipts[0] ?? null;
  if (!sent && !arrived && !receipt && !offers.length) return null;
  const userIds = [
    ...new Set([
      ...offers.map((o) => o.offeredByUserId),
      ...(receipt ? [receipt.receivedByUserId] : []),
    ]),
  ].filter(Boolean);
  const names = new Map(
    (userIds.length
      ? await store.list("users", { filter: { id: userIds } })
      : []
    ).map((u) => [u.id, u.name]),
  );
  const nameOf = (id: string | null | undefined) =>
    (id && names.get(id)) || "—";

  const open = [];
  let later = 0;
  // 1. Conferência no show room: tela do pedido (o atalho).
  if (sent && !receipt)
    open.push(
      <StepActionBlock
        key="showroom"
        t={t}
        title={t("flow.sales.showroom.action")}
        by={t("role.operator")}
        data={{ "data-flow-sales-showroom": order.id }}
      >
        <LinkButton
          href={`/app/orders/${order.id}#samples`}
          variant="secondary"
        >
          {t("flow.sales.showroom.open")}
        </LinkButton>
      </StepActionBlock>,
    );
  // 2. Oferecer a amostra: depois da conferência no show room.
  if (!offers.length) {
    if (arrived)
      open.push(
        <StepActionBlock
          key="offer"
          t={t}
          title={t("flow.sales.sample.detail")}
          by={t("flow.sales.by.sales")}
          data={{ "data-flow-sales-case": order.id }}
        >
          <form
            action={recordSalesOfferAction}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="kind" value="sample" />
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="orderId" value={order.id} />
            <label className="text-xs text-zinc-600">
              {t("flow.sales.offeredTo")}
              <Input
                name="offeredTo"
                required
                minLength={2}
                maxLength={200}
                className="mt-0.5 w-56"
                data-flow-sales-to
              />
            </label>
            <label className="text-xs text-zinc-600">
              {t("flow.sales.note")}
              <Input name="note" maxLength={1000} className="mt-0.5 w-64" />
            </label>
            <SubmitButton data-flow-sales-submit>
              {t("flow.sales.submit")}
            </SubmitButton>
          </form>
        </StepActionBlock>,
      );
    else later += 1;
  }
  const done: StepDoneRow[] = [];
  if (receipt)
    done.push({
      key: "showroom",
      action: t("flow.sales.showroom.done"),
      info: t(receipt.divergent ? "showroom.divergent" : "showroom.ok"),
      by: nameOf(receipt.receivedByUserId),
      at: formatDate(receipt.receivedAt, t),
      data: { "data-flow-sales-done": "showroom" },
    });
  for (const o of offers)
    done.push({
      key: o.id,
      action: t("flow.sales.sample.offered"),
      info: o.offeredTo,
      by: nameOf(o.offeredByUserId),
      at: formatDate(o.offeredAt, t),
      data: { "data-flow-sales-done": "offer" },
    });
  return (
    <Card title={t("stepActions.title")}>
      <StepActions
        t={t}
        open={open}
        later={later}
        done={<StepDoneTable t={t} rows={done} />}
        data={{ "data-flow-sales-work": "sample" }}
      />
    </Card>
  );
}

/**
 * Produção → Amostra (mapa R15): as fotos e vídeos reais de cada produto
 * ficam na tela própria (`/app/orders/<id>/real-media`, uma linha por
 * produto); no pedido no passo, a ação com quem faz e o atalho para ela,
 * como as outras ações com tela própria (`ownScreenOf`). Para a Wellmix e a
 * agência de marketing do pedido.
 */
export async function RealMediaStepAction({
  t,
  user,
  order,
}: {
  t: Translate;
  user: User;
  order: Order;
}) {
  const { realMediaView } = await import("@/lib/services/sample-flow");
  const view = await realMediaView(user, order.id).catch(() => null);
  if (!view || !view.lines.length) return null;
  const total = view.lines.length;
  const approved = view.lines.filter((l) => l.status === "approved").length;
  if (!view.open && !approved) return null;
  const href = `/app/orders/${order.id}/real-media`;
  const counts = t("flow.sample.realMedia.count", {
    n: String(approved),
    total: String(total),
  });
  // A agência envia o que falta (ou o que voltou); com tudo enviado, o
  // marketing aprova (Mapa R15: agmkt:R, mkt:A).
  const waitingApproval = !view.lines.some(
    (l) => l.status === "missing" || l.status === "rejected",
  );
  return (
    <Card title={t("realMedia.open")}>
      {view.complete ? (
        <StepActions
          t={t}
          open={[]}
          done={
            <StepDoneTable
              t={t}
              rows={[
                {
                  key: "real-media",
                  action: t("realMedia.open"),
                  info: counts,
                  by: t("role.marketing_agency"),
                  at: "—",
                  data: { "data-flow-real-media": "done" },
                },
              ]}
            />
          }
        />
      ) : (
        <StepActions
          t={t}
          open={[
            <StepActionBlock
              key="real-media"
              t={t}
              title={t(
                waitingApproval
                  ? "flow.sample.realMedia.approve"
                  : "flow.sample.realMedia.send",
              )}
              by={
                waitingApproval
                  ? t("flow.sample.realMedia.marketing")
                  : t("role.marketing_agency")
              }
              facts={counts}
              waitingFor={
                waitingApproval
                  ? t("flow.sample.realMedia.marketing")
                  : t("role.marketing_agency")
              }
              data={{ "data-flow-real-media": "open" }}
            >
              {(waitingApproval ? view.canApprove : view.canSend) ? (
                <LinkButton href={href} variant="secondary">
                  {t("realMedia.open")}
                </LinkButton>
              ) : undefined}
            </StepActionBlock>,
          ]}
        />
      )}
    </Card>
  );
}
