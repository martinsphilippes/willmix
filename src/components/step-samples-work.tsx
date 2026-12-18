import type { Translate } from "@/i18n";
import { getStore, type Order, type User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { brazilSendStep } from "@/lib/sample-order";
import { recordSalesOfferAction } from "@/app/app/actions/sales-offers";
import { scheduleSalesOrderAction } from "@/app/app/actions/sales-orders";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  productsCountText,
  salePriceSet,
  salesPendingText,
} from "@/lib/sales-pending";
import { ActionError } from "./action-error";
import { Alert, Card, Input, LinkButton, formatDate, formatMoney } from "./ui";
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
          key: ["samples_brazil", "samples_picked", "samples_brazil_received"],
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
  // No pedido de amostras, a retirada libera a conferência (dono, 18/12/2026).
  const sendKey = brazilSendStep(order);
  const sent = !!sendKey && stepDone(steps.find((s) => s.key === sendKey));
  // Quantos produtos a amostra traz (dono, 08/12/2026: "3 produtos").
  const products = new Set(
    (
      await store
        .list("order_items", { filter: { orderId: order.id } })
        .catch(() => [])
    ).map((i) => i.productId ?? i.id),
  ).size;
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
          // "3 amostras a oferecer" (dono, 08/12/2026).
          facts={products ? salesPendingText(t, "samples", products) : null}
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

/**
 * Vendas → Ofertas no pedido no passo (dono, 08/12/2026; docs/FLOW_MENU.md,
 * "Decisões do dono sobre os passos parados"): os produtos deste pedido com
 * a venda ativada (foto real aprovada) ainda não oferecidos neste pedido,
 * cada um com o registro de a quem foi oferecido, que grava a oferta ligada
 * ao pedido e ao produto (`sales_offers.orderId`), e no "Já feito" a quem
 * cada produto deste pedido foi oferecido (as do pedido e as antigas, sem
 * pedido, que valem para o produto). Só a Wellmix.
 */
export async function SalesOfferWork({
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
  const media = (
    await store
      .list("real_media", { filter: { orderId: order.id, status: "approved" } })
      .catch(() => [])
  ).filter((m) => !!m.productId);
  if (!media.length) return null;
  const productIds = [...new Set(media.map((m) => m.productId!))];
  const [items, all] = await Promise.all([
    store.list("order_items", { filter: { orderId: order.id } }),
    store
      .list("sales_offers", {
        filter: { kind: "product", productId: productIds },
      })
      .catch(() => []),
  ]);
  // As ofertas destes produtos: as deste pedido, as antigas, sem pedido, e
  // as feitas em outro pedido (dono, 09/12/2026, ponto 4: a pendência é do
  // produto, então o produto oferecido em outro pedido também está oferecido
  // aqui, com "no pedido #N" no "Já feito").
  const offers = all
    .filter((o) => !!o.productId && productIds.includes(o.productId))
    .sort((a, b) => a.offeredAt.localeCompare(b.offeredAt));
  const elsewhereIds = [
    ...new Set(
      offers
        .filter((o) => o.orderId && o.orderId !== order.id)
        .map((o) => o.orderId!),
    ),
  ];
  const elsewhere = new Map(
    (elsewhereIds.length
      ? await store.list("orders", { filter: { id: elsewhereIds } })
      : []
    ).map((o) => [o.id, o.number]),
  );
  const nameOf = (productId: string) =>
    items.find((i) => i.productId === productId)?.name ?? productId;
  const names = new Map(
    (offers.length
      ? await store.list("users", {
          filter: { id: [...new Set(offers.map((o) => o.offeredByUserId))] },
        })
      : []
    ).map((u) => [u.id, u.name]),
  );
  const open = productIds
    .filter((id) => !offers.some((o) => o.productId === id))
    .map((productId) => (
      <StepActionBlock
        key={productId}
        t={t}
        title={t("flow.sales.product.detail")}
        by={t("flow.sales.by.sales")}
        facts={nameOf(productId)}
        data={{ "data-flow-sales-case": productId }}
      >
        <form
          action={recordSalesOfferAction}
          className="flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="kind" value="product" />
          <input type="hidden" name="returnTo" value={returnTo} />
          {/* A oferta é do pedido e do produto (dono, 08/12/2026). */}
          <input type="hidden" name="orderId" value={order.id} />
          <input type="hidden" name="productId" value={productId} />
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
      </StepActionBlock>
    ));
  const done: StepDoneRow[] = offers.map((o) => ({
    key: o.id,
    action: t("flow.sales.product.offered"),
    info:
      `${nameOf(o.productId ?? "")} · ${o.offeredTo}` +
      (o.orderId && o.orderId !== order.id
        ? ` · ${t("flow.sales.product.offeredElsewhere", { n: String(elsewhere.get(o.orderId) ?? "—") })}`
        : ""),
    by: names.get(o.offeredByUserId) ?? "—",
    at: formatDate(o.offeredAt, t),
    data: {
      "data-flow-sales-done": "offer",
      // A oferta ligada a este pedido ("order") ou a antiga, sem pedido.
      "data-flow-sales-offer-link": !o.orderId
        ? "product"
        : o.orderId === order.id
          ? "order"
          : "other",
    },
  }));
  return (
    <Card title={t("stepActions.title")}>
      <StepActions
        t={t}
        open={open}
        done={<StepDoneTable t={t} rows={done} />}
        data={{ "data-flow-sales-work": "offer" }}
      />
    </Card>
  );
}

/**
 * Vendas → Venda no pedido no passo (mapa V7/V8; dono, 08/12/2026): as
 * ordens de venda abertas com a mercadoria deste pedido, cada uma com o
 * agendamento da entrega com o cliente (dia, janela e o preço que faltar),
 * que confirma a ordem e a põe na agenda de entregas; as já agendadas no
 * "Já feito". Só a Wellmix (o passo não é de quem é de fora).
 */
export async function SalesSaleWork({
  t,
  user,
  order,
  returnTo,
  error,
  scheduled,
}: {
  t: Translate;
  user: User;
  order: Order;
  returnTo: string;
  /** Código do erro da última ação (?error=). */
  error?: string | null;
  /** A entrega acabou de ser agendada (?scheduled=1). */
  scheduled?: boolean;
}) {
  if (!isWellmix(user)) return null;
  const store = getStore();
  const all = await store
    .list("sales_orders", { filter: { purchaseOrderId: order.id } })
    .catch(() => []);
  if (!all.length) return null;
  const customers = new Map(
    (
      await store.list("parties", {
        filter: { id: [...new Set(all.map((x) => x.customerId))] },
      })
    ).map((p) => [p.id, p.name]),
  );
  const customerOf = (id: string) => customers.get(id) ?? "—";
  const open = all
    .filter((x) => x.status === "draft")
    .sort((a, b) => a.number - b.number)
    .map((so) => (
      <StepActionBlock
        key={so.id}
        t={t}
        title={t("flow.sales.sale.action")}
        by={t("flow.sales.by.sales")}
        facts={t("flow.sales.sale.facts", {
          n: String(so.number),
          customer: customerOf(so.customerId),
          products: productsCountText(
            t,
            new Set(so.lines.map((l) => l.productId)).size,
          ),
        })}
        data={{ "data-flow-sales-sale": so.id }}
      >
        <form action={scheduleSalesOrderAction} className="space-y-2">
          <input type="hidden" name="id" value={so.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <ul className="space-y-1 text-sm">
            {so.lines.map((l) => (
              <li
                key={l.productId}
                className="flex flex-wrap items-center gap-2"
                data-flow-sales-sale-line={l.productId}
              >
                <input type="hidden" name="productId" value={l.productId} />
                <span className="min-w-48 text-zinc-800">{l.name}</span>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {l.quantity} {l.unit}
                </span>
                {/* Moeda antes do valor (docs/ARQUITETURA.md). O preço que
                    já está na ordem só se confere, sem campo (dono,
                    08/12/2026); o que falta se preenche aqui. */}
                {salePriceSet(l.unitPrice) ? (
                  <span
                    className="flex items-center gap-1 text-xs text-zinc-600"
                    data-flow-sales-sale-price-fixed
                  >
                    {t("flow.sales.sale.price")}
                    <span className="font-medium text-zinc-900 tabular-nums">
                      {formatMoney(l.unitPrice, so.currency, t)}
                    </span>
                  </span>
                ) : (
                  <label className="flex items-center gap-1 text-xs text-zinc-600">
                    {t("flow.sales.sale.price")}
                    <span className="font-medium">{so.currency}</span>
                    <Input
                      dense
                      name={`unitPrice_${l.productId}`}
                      inputMode="decimal"
                      required
                      className="w-28"
                      data-flow-sales-sale-price
                    />
                  </label>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs text-zinc-600">
              {t("salesOrder.deliveryDate")}
              <Input
                type="date"
                name="deliveryDate"
                required
                defaultValue={so.deliveryDate ?? ""}
                className="mt-0.5"
                data-flow-sales-sale-date
              />
            </label>
            <label className="text-xs text-zinc-600">
              {t("salesOrder.deliveryWindow")}
              <Input
                name="deliveryWindow"
                maxLength={60}
                defaultValue={so.deliveryWindow ?? ""}
                className="mt-0.5 w-40"
              />
            </label>
            <SubmitButton data-flow-sales-sale-submit>
              {t("flow.sales.sale.submit")}
            </SubmitButton>
            <LinkButton href={`/app/sales-orders/${so.id}`} variant="secondary">
              {t("flow.sales.sale.open")}
            </LinkButton>
          </div>
        </form>
      </StepActionBlock>
    ));
  const done: StepDoneRow[] = all
    .filter((x) => x.status !== "draft" && x.status !== "cancelled")
    .sort((a, b) => a.number - b.number)
    .map((so) => ({
      key: so.id,
      action: t("flow.sales.sale.done"),
      info: t("flow.sales.sale.doneInfo", {
        n: String(so.number),
        customer: customerOf(so.customerId),
        date: so.deliveryDate ? formatDate(so.deliveryDate, t) : "—",
      }),
      by: t("flow.sales.by.sales"),
      at: so.confirmedAt ? formatDate(so.confirmedAt, t) : "—",
      data: { "data-flow-sales-done": "sale" },
    }));
  if (!open.length && !done.length) return null;
  const errorKey = `salesOrder.error.${error ?? ""}` as DictionaryKey;
  const errorText =
    error && t(errorKey) !== errorKey ? t(errorKey) : error ? error : null;
  return (
    <Card title={t("stepActions.title")}>
      {scheduled ? (
        <div className="mb-3" data-flow-sales-sale-scheduled>
          <Alert tone="success">{t("flow.sales.sale.scheduled")}</Alert>
        </div>
      ) : null}
      <ActionError t={t} code={error} text={errorText} fields={null} />
      <StepActions
        t={t}
        open={open}
        done={<StepDoneTable t={t} rows={done} />}
        data={{ "data-flow-sales-work": "sale" }}
      />
    </Card>
  );
}
