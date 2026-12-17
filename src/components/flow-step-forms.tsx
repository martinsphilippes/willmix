import type { FlowCase as Task } from "@/lib/services/flow";
import type { Translate } from "@/i18n";
import { getStore } from "@/lib/db";
import {
  LANE_KEYS,
  baseKeyOf,
  isSampleOrderKey,
  itemIdOf,
} from "@/lib/purchase-lanes";
import { isOrderDocumentKey } from "@/lib/workflow/templates";
import { dieCutHref } from "@/lib/die-cut-step";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { FlowStep } from "@/lib/flow";
import { taskTextValues } from "@/lib/task-text";
import {
  Card,
  Empty,
  Input,
  Select,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  rowClass,
} from "./ui";
import { SubmitButton } from "./submit-button";
import { StepActionBlock, StepActions } from "./step-actions";
import { recordSalesOfferAction } from "@/app/app/actions/sales-offers";
import { decideOfferAction } from "@/app/app/actions/sales-orders";
import { PartyPicker } from "./party-picker";
import { partyPickerLabels } from "./party-picker-labels";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { productPhotoList } from "@/lib/services/product-list";

/*
 * Tela própria de cada item (`ownScreenOf`) e o registro das Amostras e
 * Ofertas de Vendas. Os cartões por pedido embaixo da lista do passo saíram
 * (dono, 05/12/2026: todos os lados só com a lista; o trabalho fica no
 * pedido no passo, docs/FLOW_MENU.md).
 */

const pathOf = (step: FlowStep) => `/app/flow/${step.block}/${step.key}`;

/**
 * Itens que têm tela e ação próprias (o envio comum recusa): o documento do
 * pedido e as assinaturas, o pedido de amostras, o pedido mínimo e o prazo
 * (quadro Die Cut) e a ficha de compra. Na tela do passo, o atalho para ela.
 */
export function ownScreenOf(
  key: string,
  orderId: string,
): { href: string; label: DictionaryKey } | null {
  if (isOrderDocumentKey(key))
    return {
      href: `/app/orders/${orderId}/purchase-order`,
      label: "flow.work.openContract",
    };
  if (isSampleOrderKey(key))
    return {
      href: `/app/orders/${orderId}/samples`,
      label: "flow.work.openSamples",
    };
  const base = baseKeyOf(key);
  // Memorial de certificação (dono, 06/12/2026): pelo quadro dele, no produto.
  if (base === LANE_KEYS.memorial) {
    const item = key.slice(base.length + 2);
    return {
      href: `/app/flow/order/certification/${orderId}?item=${item}#cert-memorial`,
      label: "flow.work.openMemorial",
    };
  }
  if (base === LANE_KEYS.moq || base === LANE_KEYS.leadTime)
    return {
      // O produto do item, na tela só dele (dono, 17/12/2026).
      href: dieCutHref(orderId, itemIdOf(key)),
      label: "flow.work.openDieCut",
    };
  if (key === "purchase_sheet")
    return {
      href: `/app/orders/${orderId}/purchase-sheet`,
      label: "flow.work.openSheet",
    };
  return null;
}

/**
 * Vendas (dono, 14/11/2026): cada amostra no Brasil (Amostras) ou produto
 * com a venda ativada (Ofertas) ainda não oferecido, com o registro de a
 * quem foi oferecido; embaixo, as ofertas já registradas no passo.
 */
export async function FlowSalesWork({
  step,
  tasks,
  t,
}: {
  step: FlowStep;
  tasks: Task[];
  t: Translate;
}) {
  const sample = step.key === "samples";
  const kind = sample ? "sample" : "product";
  // Amostras (dono, 08/12/2026): o "oferecer a amostra" saiu de baixo da
  // lista; fica só no pedido no passo (SalesSampleWork), aberto pela linha.
  // A lista segue com o que espera e, aqui, o histórico das ofertas.
  const cases = sample ? [] : tasks.filter((x) => x.kind === "sales_product");
  const offers = (
    await getStore().list("sales_offers", {
      filter: { kind },
      orderBy: "offeredAt",
      direction: "desc",
      limit: 30,
    })
  ).filter(Boolean);
  const [users, orders, products] = await Promise.all([
    offers.length
      ? getStore().list("users", {
          filter: { id: [...new Set(offers.map((o) => o.offeredByUserId))] },
        })
      : Promise.resolve([]),
    offers.some((o) => o.orderId)
      ? getStore().list("orders", {
          filter: {
            id: [
              ...new Set(
                offers.map((o) => o.orderId).filter((x): x is string => !!x),
              ),
            ],
          },
        })
      : Promise.resolve([]),
    offers.some((o) => o.productId)
      ? getStore().list("products", {
          filter: {
            id: [
              ...new Set(
                offers.map((o) => o.productId).filter((x): x is string => !!x),
              ),
            ],
          },
        })
      : Promise.resolve([]),
  ]);
  // Foto do produto na primeira coluna do histórico das Ofertas (regra 4
  // das tabelas dos passos, docs/FLOW_MENU.md).
  const productPhotos = new Map<string, string>();
  if (!sample && products.length) {
    const photos = await getStore()
      .list("product_photos", {
        filter: { productId: products.map((p) => p.id) },
      })
      .catch(() => []);
    for (const p of products) {
      const first = productPhotoList(p, photos)[0]?.documentId;
      if (first) productPhotos.set(p.id, first);
    }
  }
  // Ofertas pela lista (dono, 09/12/2026, ponto 5): o campo "Pedido" com os
  // pedidos que têm o produto com a venda ativada (foto real aprovada), já
  // escolhido quando é um só; "Qualquer pedido" grava a oferta sem pedido,
  // que vale para o produto em todos (como antes).
  const caseProducts = cases
    .map((c) => c.productId)
    .filter((x): x is string => !!x);
  const caseMedia = caseProducts.length
    ? await getStore()
        .list("real_media", {
          filter: { productId: caseProducts, status: "approved" },
        })
        .catch(() => [])
    : [];
  const caseOrderIds = [
    ...new Set(caseMedia.map((m) => m.orderId).filter((x): x is string => !!x)),
  ];
  const caseOrders = caseOrderIds.length
    ? await getStore().list("orders", { filter: { id: caseOrderIds } })
    : [];
  const ordersOfProduct = (productId: string) =>
    caseOrders
      .filter((o) =>
        caseMedia.some((m) => m.productId === productId && m.orderId === o.id),
      )
      .sort((a, b) => a.number - b.number);
  const returnTo = pathOf(step);
  const orderNo = (id: string) =>
    `#${orders.find((x) => x.id === id)?.number ?? "—"}`;
  // Amostra: o pedido. Produto: o nome e, na oferta gravada no pedido no
  // passo (dono, 08/12/2026), o pedido junto ("Copo · #123").
  const what = (o: { orderId: string | null; productId: string | null }) => {
    if (sample) return o.orderId ? orderNo(o.orderId) : "—";
    const name = products.find((x) => x.id === o.productId)?.name ?? "—";
    return o.orderId ? `${name} · ${orderNo(o.orderId)}` : name;
  };
  return (
    <section className="mt-6 space-y-4" data-flow-sales={kind}>
      {cases.length ? (
        <Card title={t("flow.work.title")}>
          {/* Uma ação por caso, no padrão das telas de passo (dono,
          05/12/2026): o que fazer, quem faz e o formulário. */}
          <StepActions
            t={t}
            open={cases.map((c) => (
              <StepActionBlock
                key={c.orderId ?? c.productId ?? c.title}
                t={t}
                // Amostra: "Amostras do pedido #n no Brasil"; produto: o nome
                // do produto (o caso traz a ação no título).
                title={
                  c.text && sample
                    ? t(c.text.title, taskTextValues(t, c.text))
                    : c.title
                }
                by={t("flow.sales.by.sales")}
                data={{
                  "data-flow-sales-case": c.orderId ?? c.productId ?? "",
                }}
              >
                <form
                  action={recordSalesOfferAction}
                  className="flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="kind" value={kind} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  {c.orderId ? (
                    <input type="hidden" name="orderId" value={c.orderId} />
                  ) : null}
                  {c.productId ? (
                    <input type="hidden" name="productId" value={c.productId} />
                  ) : null}
                  {!c.orderId && c.productId
                    ? (() => {
                        const choices = ordersOfProduct(c.productId);
                        return (
                          <label className="text-xs text-zinc-600">
                            {t("flow.sales.order")}
                            <Select
                              search
                              name="orderId"
                              defaultValue={
                                choices.length === 1 ? choices[0].id : ""
                              }
                              className="mt-0.5 w-44"
                              data-flow-sales-order
                            >
                              <option value="">
                                {t("flow.sales.anyOrder")}
                              </option>
                              {choices.map((o) => (
                                <option key={o.id} value={o.id}>
                                  #{o.number}
                                </option>
                              ))}
                            </Select>
                          </label>
                        );
                      })()
                    : null}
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
                    <Input
                      name="note"
                      maxLength={1000}
                      className="mt-0.5 w-64"
                    />
                  </label>
                  <SubmitButton data-flow-sales-submit>
                    {t("flow.sales.submit")}
                  </SubmitButton>
                </form>
              </StepActionBlock>
            ))}
          />
        </Card>
      ) : null}
      <p className="text-sm">
        <TextLink href="/app/sales-orders">
          {t("salesOrder.list.title")}
        </TextLink>
      </p>
      <Card title={t("flow.sales.history")}>
        {offers.length ? (
          <Table tools={false}>
            <thead>
              <tr>
                {sample ? null : (
                  <Th className="w-14">{t("stepProducts.col.photo")}</Th>
                )}
                <Th>{t("flow.sales.when")}</Th>
                <Th>
                  {sample ? t("flow.all.order") : t("flow.order.product")}
                </Th>
                <Th>{t("flow.sales.offeredTo")}</Th>
                <Th>{t("flow.sales.note")}</Th>
                <Th>{t("flow.sales.by")}</Th>
                <Th>{t("salesOrder.decision")}</Th>
              </tr>
            </thead>
            <tbody>
              {offers.map((o) => (
                <tr key={o.id} className={rowClass} data-flow-sales-offer>
                  {sample ? null : (
                    <Td className="w-14" data-flow-sales-offer-photo>
                      <PhotoGallery
                        name={what(o)}
                        className="h-10 w-10"
                        {...galleryProps(
                          t,
                          o.productId && productPhotos.get(o.productId)
                            ? [
                                {
                                  documentId: productPhotos.get(o.productId)!,
                                  kind: null,
                                },
                              ]
                            : [],
                        )}
                      />
                    </Td>
                  )}
                  <Td className="whitespace-nowrap">
                    {formatDate(o.offeredAt, t)}
                  </Td>
                  <Td>{what(o)}</Td>
                  <Td>{o.offeredTo}</Td>
                  <Td className="text-xs text-zinc-600">{o.note ?? "—"}</Td>
                  <Td className="text-xs">
                    {users.find((u) => u.id === o.offeredByUserId)?.name ?? "—"}
                  </Td>
                  <Td className="min-w-72 text-xs">
                    {/* V3: a decisão do cliente (vendas registra). */}
                    {o.decision === "closed" && o.salesOrderId ? (
                      <TextLink href={`/app/sales-orders/${o.salesOrderId}`}>
                        {t("salesOrder.decision.closed")}
                      </TextLink>
                    ) : o.decision === "declined" ? (
                      <span className="text-zinc-600">
                        {t("salesOrder.decision.declined")}
                        {o.decisionNote ? ` · ${o.decisionNote}` : ""}
                      </span>
                    ) : (
                      <form
                        action={decideOfferAction}
                        className="flex flex-wrap items-end gap-1"
                        data-offer-decide={o.id}
                      >
                        <input type="hidden" name="offerId" value={o.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <PartyPicker
                          name="customerId"
                          type="customer"
                          activeOnly
                          dense
                          labels={partyPickerLabels(t)}
                          ariaLabel={t("salesOrder.customer")}
                        />
                        <Input
                          dense
                          name="quantity"
                          inputMode="decimal"
                          placeholder={t("salesOrder.quantity")}
                          className="w-20"
                        />
                        <Input
                          dense
                          name="decisionNote"
                          maxLength={1000}
                          placeholder={t("salesOrder.decisionNote")}
                          className="w-36"
                        />
                        <SubmitButton
                          name="decision"
                          value="closed"
                          className="px-2 py-1 text-xs"
                          data-offer-closed
                        >
                          {t("salesOrder.decision.close")}
                        </SubmitButton>
                        <SubmitButton
                          name="decision"
                          value="declined"
                          variant="secondary"
                          className="px-2 py-1 text-xs"
                        >
                          {t("salesOrder.decision.decline")}
                        </SubmitButton>
                      </form>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>{t("flow.sales.historyEmpty")}</Empty>
        )}
      </Card>
    </section>
  );
}
