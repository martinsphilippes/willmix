import { stepDue } from "@/lib/request-responsible";
import { dueText } from "@/components/request-responsible-tip";
import { canEditSentRequest } from "@/lib/services/request-edit";
import { reopenSentRequestAction } from "../../../actions/request-drafts";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import {
  canViewOrder,
  canViewRequest,
  isWellmix,
} from "@/lib/auth/permissions";
import { canAddProducts, canDeleteRequest } from "@/lib/services/requests";
import {
  canConfirmAs,
  requestStepsWithContext,
} from "@/lib/services/request-turns";
import { nextStepText, type NextStep } from "@/lib/services/request-list";
import { turnTone, turnWaitingKey } from "@/lib/turn";
import {
  cancelledOrderIds,
  requestDisplayStatus,
  requestStatusTone,
} from "@/lib/services/order-status";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import {
  Alert,
  Badge,
  LinkButton,
  TextLink,
  formatDate,
} from "@/components/ui";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { ChatOpenButton } from "@/components/chat-open-button";
import { productPhotoList } from "@/lib/services/product-list";
import { getSettings } from "@/lib/settings";
import { canSeeMoney, canSeePurchasePrice } from "@/lib/auth/function-access";
import { purchaseNumber } from "@/lib/order-table";
import {
  loadRequestPacking,
  packingRounds,
  packingTotalsLine,
} from "@/lib/services/request-packing";
import { encomendaTotals } from "@/lib/request-totals";
import { productNameText } from "@/i18n";
import { SubmitButton } from "@/components/submit-button";
import { deleteRequestsAction } from "../../../actions/requests";
import { sendToStrategyAction } from "../../../actions/purchase-demand";
import { awaitingStrategySend } from "@/lib/services/purchase-strategy";
import { AUTO_ACTOR_ID } from "@/lib/purchase-demand";
import { canOpen } from "@/lib/auth/screens";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  responsibleKey,
  responsibleOf,
  stepOwner,
  stepPartners,
  withFix,
  type Responsible,
} from "@/lib/request-responsible";
import { peopleDirectory } from "@/lib/services/request-responsible";
import { fixDirectory } from "@/lib/services/request-fix";
import { ResponsibleTip } from "@/components/request-responsible-tip";
import { ListReturnLink } from "@/components/list-return";
import {
  RequestDetailsScreen,
  type DetailsProduct,
} from "../../_details/details-view";
import { loadDraftDetails } from "../../_details/draft-details";
import { draftScreenProps } from "../../_details/draft-screen";
import { headers } from "next/headers";
import { REQUEST_PATH_HEADER } from "@/lib/auth/session";
import { isReplenishmentRequest } from "@/lib/services/replenishment-suppliers";
import {
  REPLENISHMENT_PATH,
  replenishmentBatchPath,
  replenishmentProductPath,
  underReplenishment,
  withSearch,
} from "@/lib/replenishment-paths";
import {
  ReplenishmentNextStep,
  ReplenishmentPreOrderCard,
} from "@/components/replenishment-panels";
import { stepTouchHistory } from "@/lib/services/step-touch";
import { StepTouchHistoryCard } from "@/components/step-touch-history";

/*
 * Lote de solicitações: os produtos pedidos juntos (mesmo groupId) numa
 * página só. Cada produto segue com o próprio pedido; daqui se abre cada
 * um. É o nível do pedido (dono, 18/11/2026): a solicitação de um produto
 * só (sem lote) também abre aqui, pelo id dela. Cada produto tem foto,
 * peças por caixa, caixas e a conversa dele neste pedido. Mesmo isolamento da lista: só aparece o que o usuário pode ver
 * (canViewRequest); nada visível = 404.
 *
 * Uma tela só (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 7): o
 * número do rascunho na lista também abre aqui, pelo id do rascunho, na
 * mesma tela (`RequestDetailsScreen`, ../../_details/details-view.tsx), com
 * os dados do rascunho e só para consulta (../../_details/draft-screen.tsx).
 */
export default async function RequestBatchPage({
  params,
  searchParams,
}: PageProps<"/app/requests/batch/[groupId]">) {
  const { groupId } = await params;
  const search = await searchParams;
  const {
    created,
    deleted,
    skipped,
    error,
    fromCart,
    added,
    sale,
    strategySent,
    strategySkipped,
    item,
  } = search;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "requests");
  const t = await getT();
  const store = getStore();
  let rows = (
    await store.list("requests", {
      filter: { groupId },
      orderBy: "createdAt",
    })
  ).filter((r) => canViewRequest(user, r));
  /* Abrir é sempre no nível do pedido (dono, 18/11/2026): a solicitação
     criada sozinha (sem lote) abre aqui pelo id dela, como pedido de um
     produto só; a de um lote vai para a página do lote. */
  if (!rows.length) {
    const own = await store.get("requests", groupId).catch(() => null);
    if (!own) {
      /* Rascunho (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 7): o
         número do rascunho na lista abre esta mesma tela, pelo id dele, com
         os dados dele (draft-details.ts), só para consulta e só para quem o
         salvou (a regra de "Continuar"; os outros, 404). Abrir não grava. */
      const draft = await loadDraftDetails(user, groupId);
      if (!draft) notFound();
      return (
        <RequestDetailsScreen
          {...await draftScreenProps(user, t, draft, {
            base: `/app/requests/batch/${encodeURIComponent(groupId)}`,
            item: typeof item === "string" ? item : null,
          })}
        />
      );
    }
    if (!canViewRequest(user, own)) notFound();
    if (own.groupId && own.groupId !== groupId)
      redirect(`/app/requests/batch/${encodeURIComponent(own.groupId)}`);
    rows = [own];
  }
  /* Reposição (dono, 11/12/2026; src/lib/replenishment-paths.ts): abre no
     endereço da Reposição, para o menu acender nela; título, volta e
     produtos na mesma área, com o próximo passo e a Pre-order do Sankhya. */
  const replenishment =
    isWellmix(user) && rows.every((r) => isReplenishmentRequest(r));
  if (replenishment) {
    const path = (await headers()).get(REQUEST_PATH_HEADER);
    if (path && !underReplenishment(path))
      redirect(withSearch(replenishmentBatchPath(groupId), search));
  }

  const orderIds = rows
    .map((r) => r.orderId)
    .filter((id): id is string => !!id);
  const productIds = [
    ...new Set(rows.map((r) => r.productId).filter((id): id is string => !!id)),
  ];
  const [cancelled, orders, customer, products, photos, settings] =
    await Promise.all([
      cancelledOrderIds(orderIds),
      orderIds.length
        ? store.list("orders", { filter: { id: orderIds } })
        : Promise.resolve([]),
      isWellmix(user)
        ? store.get("parties", rows[0].customerId)
        : Promise.resolve(null),
      productIds.length
        ? store.list("products", { filter: { id: productIds } })
        : Promise.resolve([]),
      productIds.length
        ? store.list("product_photos", { filter: { productId: productIds } })
        : Promise.resolve([]),
      getSettings(),
    ]);
  const productById = new Map(products.map((p) => [p.id, p]));
  const productOf = (r: (typeof rows)[number]) =>
    r.productId ? (productById.get(r.productId) ?? null) : null;
  /* Embalagem de cada produto: a mesma regra da lista de Encomendas e da
     ficha completa (peças, caixas e inner por programação, CBM, mínimo;
     src/lib/services/request-packing.ts), para os totais baterem com a
     lista (dono, 18/11/2026). Programações e containers do pedido pela
     mesma embalagem, no maior container das Configurações. */
  const packing = await loadRequestPacking(rows);
  const reference =
    [...settings.containerTypes].sort(
      (a, b) => b.capacityCbm - a.capacityCbm,
    )[0] ?? null;
  const rounds = packingRounds(rows, packing, reference?.capacityCbm ?? null);
  const wellmix = isWellmix(user);
  // Venda prevista: só com "Ver valores e margem" (o cliente não vê).
  const seeSale = wellmix && canSeeMoney(user);
  // Compra (dono, 09/12/2026): Incoterm, moeda e preço do item do pedido
  // ligado, só com "Ver preço de compra" (nunca o cliente).
  const seePurchase = wellmix && canSeePurchasePrice(user);
  const orderItems =
    seePurchase && orderIds.length
      ? await store
          .list("order_items", { filter: { orderId: orderIds } })
          .catch(() => [])
      : [];
  const lineOf = new Map(
    rows.map((r) => [
      r.id,
      packingTotalsLine(
        r,
        packing.get(r.id),
        productNameText(t, r.productName),
      ),
    ]),
  );
  const totals = encomendaTotals([...lineOf.values()]);
  const distinctProducts = new Set(
    rows.map((r) => r.productId ?? `n:${r.productName}`),
  ).size;
  const deletable = rows.filter((r) => canDeleteRequest(user, r));
  // Enviar para cotação (dono, 18/11/2026): os produtos Solicitado ainda não
  // enviados entram na Estratégia de Compra, todos juntos (a estratégia é da
  // solicitação inteira).
  const sendable = isWellmix(user)
    ? rows.filter((r) => awaitingStrategySend(r))
    : [];
  const number = rows.find((r) => r.number)?.number ?? null;
  // De quem é a vez (dono, 18/11/2026; docs/TURNS.md): a mesma regra da
  // lista, por produto; o cabeçalho junta as diferentes.
  const { steps, ctx } = await requestStepsWithContext(user, rows, orders);
  /* Quem age em cada passo (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md,
     seção 7): a mesma regra das Pendências e da lista de Encomendas; o
     login (e-mail) só para o administrador. Só a Wellmix vê. */
  const partnerIds = rows.flatMap((r) => {
    const step = steps.get(r.id)!;
    return stepOwner(step.key)?.kind === "partners"
      ? stepPartners(step.key, ctx?.purchaseOf(r)).map((x) => x.supplierId)
      : [];
  });
  const users = wellmix ? await store.list("users") : [];
  const directory = wellmix
    ? await peopleDirectory(user, {
        users,
        requests: rows,
        ctx,
        partnerIds,
        customerName: (id) =>
          customer && customer.id === id ? customer.name : null,
        translate: (key) => t(key as DictionaryKey),
      })
    : null;
  /* Resolver pelo balão (dono, 20/11/2026; seção 10): o botão que resolve
     a falta, para quem pode resolver. */
  const fixDir = directory
    ? await fixDirectory(user, {
        users,
        customerIds: rows
          .filter((r) => r.status === "AWAITING_CUSTOMER")
          .map((r) => r.customerId),
        people: directory,
      })
    : null;
  const turns = [
    ...rows
      .reduce((groups, r) => {
        const n = steps.get(r.id)!;
        if (!n.who || n.key === "none") return groups;
        const key = `${n.who}|${n.key}`;
        const group = groups.get(key) ?? {
          step: n,
          people: new Map<string, Responsible>(),
        };
        const purchase = ctx?.purchaseOf(r);
        const resp = directory
          ? withFix(
              responsibleOf(n, r, purchase, directory),
              n,
              r,
              purchase,
              fixDir,
            )
          : null;
        if (resp) group.people.set(responsibleKey(resp), resp);
        return groups.set(key, group);
      }, new Map<string, { step: NextStep; people: Map<string, Responsible> }>())
      .values(),
  ];
  // O cliente que confirma a venda: o cartão de confirmação fica na página
  // da encomenda (a pendência "Confirmar pedido" leva até ele).
  const confirmable = rows.find((r) => canConfirmAs(user, r)) ?? null;

  const count = (v: string | string[] | undefined) =>
    typeof v === "string" && /^\d+$/.test(v) ? Number(v) : 0;
  const createdCount = count(created);
  // Base para "Adicionar produto": um produto do lote que ainda aceita.
  const addBase = rows.find((r) => canAddProducts(user, r)) ?? null;
  // Mesmas mensagens de erro da lista (lote criado com falha depois, exclusão).
  const errorText = (code: string) => {
    for (const prefix of ["reqBatch.error.", "reqDelete.error."]) {
      const key = `${prefix}${code}` as DictionaryKey;
      if (t(key) !== key) return t(key);
    }
    return t("common.error");
  };
  // Editar a encomenda enquanto o cliente não confirmou (dono, 19/11/2026):
  // reabre a tela de onde ela saiu, com os dados como foram enviados. E o
  // histórico do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md): a 1ª vez
  // de cada login na solicitação, nos produtos dela e nos arquivos.
  const [editable, touchEntries] = await Promise.all([
    canEditSentRequest(user, rows[0]),
    stepTouchHistory({
      user,
      stepId: ["new-product/demands", "new-product/replenishment"],
      subject: "request",
      subjectIds: [rows[0].groupId ?? rows[0].id],
      itemId: null,
    }).catch(() => []),
  ]);
  const productNameById = new Map(
    rows.map((r) => [r.id, productNameText(t, r.productName)]),
  );

  return (
    <RequestDetailsScreen
      t={t}
      state="sent"
      title={
        replenishment && number
          ? rows.length > 1
            ? t("repSnk.batch.title", { number, n: rows.length })
            : t("repSnk.batch.titleOne", { number })
          : number
            ? t("reqBatch.titleNumbered", { number, n: rows.length })
            : t("reqBatch.title", { n: rows.length })
      }
      customerName={customer?.name ?? null}
      date={formatDate(rows[0].createdAt, t)}
      status={
        <>
          {turns.map(({ step: n, people }) => (
            <span
              key={`${n.who}|${n.key}`}
              className="inline-flex flex-wrap items-center gap-2"
              data-request-turn={n.who!}
            >
              <Badge tone={turnTone(n.who!)}>
                {user.role === "customer" && n.who === "customer"
                  ? t("turn.waiting.you")
                  : t(turnWaitingKey(n.who!))}
              </Badge>
              <span className="text-sm text-zinc-700" data-request-next={n.key}>
                {t("reqList.col.next")}:{" "}
                <span className="font-medium text-zinc-900">
                  {nextStepText(t, n)}
                </span>
                {/* Quem age (a mesma regra da lista e das Pendências). */}
                {[...people.values()].map((r) => (
                  <ResponsibleTip
                    key={responsibleKey(r)}
                    r={r}
                    t={t}
                    className="ml-1.5 inline-block max-w-full align-baseline"
                  />
                ))}
              </span>
            </span>
          ))}
          {/* Lembretes da confirmação do cliente (dono, 22/11/2026). */}
          {isWellmix(user) &&
          rows[0].status === "AWAITING_CUSTOMER" &&
          rows[0].orderTerms?.confirmReminders?.count ? (
            <span
              className="text-xs text-zinc-500"
              data-batch-confirm-reminders={
                rows[0].orderTerms.confirmReminders.count
              }
            >
              {t("confirmReminder.status", {
                count: rows[0].orderTerms.confirmReminders.count,
                date: formatDate(rows[0].orderTerms.confirmReminders.lastAt, t),
              })}
            </span>
          ) : null}
        </>
      }
      actions={
        <>
          {editable ? (
            <form action={reopenSentRequestAction}>
              <input type="hidden" name="requestId" value={rows[0].id} />
              <SubmitButton
                variant="secondary"
                pendingText="..."
                data-request-edit
              >
                {t("requestEdit.button")}
              </SubmitButton>
            </form>
          ) : null}
          {/* Wellmix: mais produtos no mesmo lote enquanto há um que ainda
                não virou pedido (o novo entra com o mesmo número). */}
          {addBase ? (
            <LinkButton
              href={`/app/requests/new?addTo=${addBase.id}`}
              variant="secondary"
              data-add-product
            >
              {t("reqAdd.button")}
            </LinkButton>
          ) : null}
          {/* A conversa do pedido inteiro (o lote), não a de um produto
                (dono, 06/12/2026; docs/ORDER_LEVEL_LISTS.md, seção 12): as
                mesmas partes da conversa da solicitação. Os produtos seguem
                com a conversa deles na tabela. */}
          <span data-batch-chat="">
            <ChatOpenButton
              target={{ requestId: rows[0].id, batch: true }}
              label={t("chat.openBatch")}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              {t("chat.openBatch.text")}
            </ChatOpenButton>
          </span>
          {/* Volta para a lista como estava (busca, filtros, página e
                rolagem; src/lib/list-return.ts). */}
          {replenishment ? (
            <TextLink href={REPLENISHMENT_PATH} data-details-back="">
              {t("repSnk.back")}
            </TextLink>
          ) : (
            <ListReturnLink list="requests" data-details-back="">
              {t("reqDelete.backToList")}
            </ListReturnLink>
          )}
        </>
      }
      notices={
        <>
          {replenishment ? (
            <>
              <ReplenishmentNextStep
                rows={rows}
                t={t}
                canOpenStrategy={canOpen(user, "purchaseStrategy")}
              />
              {rows[0].preOrder ? (
                <div className="mb-3">
                  <ReplenishmentPreOrderCard
                    pre={rows[0].preOrder}
                    t={t}
                    seePrice={seePurchase}
                    showItem={false}
                    supplierHref={
                      rows[0].preOrder.supplierId && canOpen(user, "parties")
                        ? `/app/parties/${rows[0].preOrder.supplierId}`
                        : null
                    }
                  />
                </div>
              ) : null}
            </>
          ) : null}
          {typeof error === "string" && error ? (
            <div className="mb-3">
              <Alert tone="danger">{errorText(error)}</Alert>
            </div>
          ) : null}
          {confirmable ? (
            <div className="mb-3" data-batch-confirm>
              <Alert tone="warning">
                {t("turn.batch.confirm")}{" "}
                <TextLink href={`/app/requests/${confirmable.id}`}>
                  {t("reqList.next.confirm")} →
                </TextLink>
              </Alert>
            </div>
          ) : null}
          {count(deleted) > 0 ? (
            <div className="mb-3">
              <Alert tone="success">
                {t("reqDelete.done", { n: count(deleted) })}
                {count(skipped) > 0
                  ? ` ${t("reqDelete.skipped", { n: count(skipped) })}`
                  : ""}
              </Alert>
            </div>
          ) : null}
          {count(strategySent) > 0 ? (
            <div
              className="mb-3"
              role="status"
              data-strategy-sent={count(strategySent)}
            >
              <Alert tone="success">
                {t("reqSend.done", { n: count(strategySent) })}
                {count(strategySkipped) > 0
                  ? ` ${t("reqSend.skipped", { n: count(strategySkipped) })}`
                  : ""}{" "}
                {canOpen(user, "purchaseStrategy") ? (
                  <TextLink href="/app/purchase-strategy">
                    {t("reqSend.open")}
                  </TextLink>
                ) : null}
              </Alert>
            </div>
          ) : null}
          {sendable.length > 0 ? (
            <form action={sendToStrategyAction} className="mb-3">
              {sendable.map((r) => (
                <input key={r.id} type="hidden" name="ids" value={r.id} />
              ))}
              <input type="hidden" name="groupId" value={groupId} />
              <SubmitButton
                confirmText={t("reqSend.confirm").replace(
                  "{n}",
                  String(sendable.length),
                )}
                data-batch-send-all
              >
                {t("reqSend.all", { n: sendable.length })}
              </SubmitButton>
            </form>
          ) : null}
          {count(added) > 0 ? (
            <div className="mb-3" data-batch-added>
              <Alert tone="success">
                {t("reqAdd.done", { n: count(added) })}
              </Alert>
            </div>
          ) : null}
          {createdCount > 0 ? (
            <div
              className="mb-3"
              role="status"
              data-batch-created
              data-cart-sent={fromCart === "1" ? "" : undefined}
            >
              <Alert tone="success">
                {fromCart === "1"
                  ? `${t("explore.sent")} ${createdCount > 1 ? t("reqBatch.created", { n: createdCount }) : ""}`.trim() +
                    `${
                      typeof sale === "string" && /^\d{1,9}$/.test(sale)
                        ? ` ${t("demand.cart.saleSent", { n: sale })}`
                        : ""
                    }`
                  : createdCount > 1
                    ? t("reqBatch.created", { n: createdCount })
                    : t("reqBatch.createdOne")}
              </Alert>
            </div>
          ) : null}
        </>
      }
      hint={t("reqBatch.pageHint")}
      products={distinctProducts}
      rounds={rounds}
      totals={totals}
      wellmix={wellmix}
      seeSale={seeSale}
      seePurchase={seePurchase}
      items={rows.map((r): DetailsProduct => {
        const status = requestDisplayStatus(r, cancelled);
        const itemStep = steps.get(r.id) ?? null;
        const itemDue = itemStep
          ? stepDue(itemStep, r, ctx?.purchaseOf(r) ?? null)
          : null;
        const order = r.orderId ? orders.find((o) => o.id === r.orderId) : null;
        const product = productOf(r);
        const name = productNameText(t, r.productName);
        const href = replenishment
          ? replenishmentProductPath(r.id)
          : `/app/requests/${r.id}`;
        return {
          key: r.id,
          itemId: r.id,
          name,
          href,
          openLabel: t("reqBatch.openProduct"),
          sku: product?.sku ?? null,
          variantName: r.variant?.name ?? null,
          photos: product
            ? productPhotoList(product, photos, { forCustomer: !wellmix })
            : [],
          packing: packing.get(r.id),
          line: lineOf.get(r.id)!,
          quantity: r.quantity,
          unit: r.unit,
          forecast: r.priceForecast ?? null,
          purchase:
            seePurchase && order
              ? (() => {
                  const it = orderItems.find(
                    (x) =>
                      x.orderId === order.id && x.productId === r.productId,
                  );
                  return {
                    incoterm:
                      order.incoterm ?? order.importTerms?.incoterm ?? null,
                    currency: order.fobCurrency ?? null,
                    price:
                      it?.unitPrice != null
                        ? purchaseNumber(it.unitPrice, t.intl)
                        : null,
                  };
                })()
              : null,
          rounds: Math.max(1, r.schedule?.items?.length ?? 0),
          // Situação: o momento do passo; Status: o que o produto espera
          // (de quem é a vez); Prazo: o da ação esperada (dono,
          // 22/11/2026; docs/ORDER_TABLES.md).
          status: (
            <Badge tone={requestStatusTone(status)}>
              {t(`reqStatusLabel.${status}`)}
            </Badge>
          ),
          turn: itemStep?.who ? (
            <Badge tone={turnTone(itemStep.who)}>
              {user.role === "customer" && itemStep.who === "customer"
                ? t("turn.waiting.you")
                : t(turnWaitingKey(itemStep.who))}
            </Badge>
          ) : null,
          deadline: itemDue ? dueText(t, itemDue) : formatDate(r.deadline, t),
          description: r.specification ?? r.description ?? null,
          order:
            order && canViewOrder(user, order) ? (
              <TextLink href={`/app/orders/${order.id}`}>
                {t("reqBatch.order", { n: order.number })}
              </TextLink>
            ) : (
              "—"
            ),
          actions: (
            <>
              {!sendable.includes(r) && r.strategySentAt && isWellmix(user) ? (
                <span className="text-xs text-zinc-500" data-batch-sent={r.id}>
                  {t(
                    r.strategySentByUserId === AUTO_ACTOR_ID
                      ? "reqSend.sentAuto"
                      : "reqSend.sentAt",
                    { date: formatDate(r.strategySentAt, t) },
                  )}
                </span>
              ) : null}
              {canDeleteRequest(user, r) ? (
                <form action={deleteRequestsAction}>
                  <input type="hidden" name="ids" value={r.id} />
                  <input type="hidden" name="groupId" value={groupId} />
                  <ConfirmDeleteButton
                    label={t("reqDelete.delete")}
                    confirmText={t("reqDelete.confirmOne")}
                  />
                </form>
              ) : null}
              {/* A conversa deste produto neste pedido. */}
              <ChatOpenButton
                target={{ requestId: r.id }}
                label={`${t("reqBatch.chatProduct")}: ${name}`}
              />
            </>
          ),
        };
      })}
      footer={
        <>
          {deletable.length > 1 ? (
            <form action={deleteRequestsAction} className="mt-3">
              {deletable.map((r) => (
                <input key={r.id} type="hidden" name="ids" value={r.id} />
              ))}
              <SubmitButton
                variant="secondary"
                className="text-red-700"
                confirmText={t("reqBatch.deleteAllConfirm")}
                data-batch-delete-all
              >
                {t("reqBatch.deleteAll")}
              </SubmitButton>
            </form>
          ) : null}
          <div className="mt-4 max-w-3xl">
            <StepTouchHistoryCard
              t={t}
              entries={touchEntries}
              nameOf={(e) =>
                e.itemId ? productNameById.get(e.itemId) : undefined
              }
            />
          </div>
        </>
      }
    />
  );
}
