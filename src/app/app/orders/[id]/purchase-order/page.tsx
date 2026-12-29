import Link from "next/link";
import { childKey, childKindLabel, childSortKey } from "@/lib/order-kind";
import { Fragment } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canOpen } from "@/lib/auth/screens";
import { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { isWellmix } from "@/lib/auth/permissions";
import {
  getOrderSignatureView,
  isOrderSupplier,
  releaseOrderBySignature,
  type OrderSignature,
} from "@/lib/services/order-signature";
import { contractProducts } from "@/lib/services/contract-products";
import {
  MIN_CONTAINER_SHARE,
  roundShare,
  sharePercent,
} from "@/lib/container-composition";
import { PhotoGallery } from "@/components/photo-gallery";
import { galleryProps } from "@/components/photo-gallery-props";
import { InfoTip } from "@/components/info-tip";
import { ChatOpenButton } from "@/components/chat-open-button";
import { ActionsTd, ActionsTh } from "@/components/table-parts";
import { getStore, type Order, type User } from "@/lib/db";
import { contractDocumentReady, isRoundsParent } from "@/lib/purchase-rounds";
import { describeTerms } from "@/components/supplier-terms-text";
import {
  Alert,
  Card,
  Badge,
  Field,
  Input,
  PageHeader,
  Table,
  Td,
  Textarea,
  Th,
  formatDate,
  linkClass,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ActionError } from "@/components/action-error";
import { FileAutoInput } from "@/components/file-auto-input";
import { pendingTasksFor } from "@/lib/services/tasks";
import {
  reopenSupplierSignatureAction,
  sendOrderForSignatureAction,
  signOrderDocumentAction,
} from "../../../actions/order-signature";
import { ItemLayout } from "@/components/item-layout";
import { orderItemSide } from "@/components/item-side";

/*
 * Documento do pedido com as duas assinaturas (docs/ORDER_SIGNATURE.md). Só a
 * Wellmix e o fornecedor do pedido abrem: tem o preço de compra.
 */
export default async function PurchaseOrderPage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]/purchase-order">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const { id } = await params;
  const { error, signed, reopened, sent } = await searchParams;
  let view = await getOrderSignatureView(user, id);
  if (!view) notFound();
  // Pedido que a Wellmix assinou sem marcar "conferido e liberado": a
  // assinatura dela libera o fornecedor (antes ele ficava sem onde assinar).
  if (view.supplierBlocked && (await releaseOrderBySignature(id)))
    view = (await getOrderSignatureView(user, id)) ?? view;
  const t = await getT();
  const { order, document: doc, hash } = view;
  // O Excel do documento ao lado do PDF (dono, 18/12/2026): para a Wellmix e
  // o fornecedor do pedido, a mesma regra da rota do Excel.
  const xlsxHref =
    isWellmix(user) || isOrderSupplier(user, order)
      ? `/api/orders/${order.id}/purchase-order/xlsx`
      : null;
  // O documento é só dos pedidos que vão para a produção (dono, 17/12/2026):
  // o pai e a entrega em espera mostram os documentos dos filhos.
  if (!contractDocumentReady(order))
    return <ChildrenDocuments order={order} user={user} />;
  const lines = await contractProducts(user, order, doc);
  const sameUnit =
    lines.rows.length > 0 &&
    lines.rows.every((r) => r.unit === lines.rows[0].unit);
  /* Fornecedor: entra no pedido por aqui. As pendências dele neste pedido
     aparecem no alto, cada uma com o atalho para a tela onde se resolve. */
  const isSupplier = user.role === "supplier";
  const myTasks =
    isSupplier && canOpen(user, "tasks")
      ? (await pendingTasksFor(user)).filter(
          (task) =>
            task.link.startsWith(`/app/orders/${order.id}`) &&
            !task.link.startsWith(`/app/orders/${order.id}/purchase-order`),
        )
      : [];
  const errorCode = typeof error === "string" ? error : "";
  const errorKey = `orderSign.error.${errorCode}` as DictionaryKey;
  const errorText = errorCode && t(errorKey) !== errorKey ? t(errorKey) : null;
  const money = (n: number | null, digits = 2) =>
    n === null
      ? "—"
      : `${doc.currency} ${n.toLocaleString(t.intl, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        })}`;
  // Número sem a moeda (a coluna Moeda vem antes; docs/ARQUITETURA.md).
  const num = (n: number | null, digits: number, min = digits) =>
    n === null
      ? "—"
      : n.toLocaleString(t.intl, {
          minimumFractionDigits: min,
          maximumFractionDigits: digits,
        });
  const signatureLine = (
    side: "wellmix" | "supplier",
    signature: OrderSignature | null,
  ) => (
    <div
      className="rounded-xl border border-zinc-200 p-3"
      data-order-signature={side}
      data-signed={signature ? "yes" : "no"}
    >
      <p className="text-sm font-semibold text-zinc-900">
        {t(`orderSign.side.${side}`)}
        {": "}
        <span className="font-normal">
          {side === "wellmix" ? doc.buyerName : doc.supplierName}
        </span>
      </p>
      {signature ? (
        <>
          <p className="mt-1 text-sm text-zinc-800">
            {signature.onBehalf
              ? t("orderSign.signed.onBehalf", {
                  name: signature.name,
                  date: formatDate(signature.at, t),
                  by: signature.userName,
                })
              : t("orderSign.signed", {
                  name: signature.name,
                  date: formatDate(signature.at, t),
                })}
          </p>
          <p className="mt-1 text-xs text-zinc-600" data-signature-method>
            {signature.method === "file"
              ? t("orderSign.signed.file")
              : t("orderSign.signed.accept")}
            {signature.documentId ? (
              <>
                {": "}
                <a
                  href={`/api/files/${signature.documentId}`}
                  target="_blank"
                  rel="noopener"
                  className={linkClass}
                  data-signed-file
                >
                  {t("orderSign.signed.file")}
                </a>
              </>
            ) : null}
          </p>
          {signature.hash !== hash ? (
            <p className="mt-1 text-xs text-amber-700" data-signature-old>
              {t("orderSign.signed.old")}
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-1 text-sm text-zinc-500">{t("orderSign.pending")}</p>
      )}
    </div>
  );
  // Fornecedor (ou o administrador registrando por ele): pode anexar o PDF
  // assinado; a Wellmix assina pelo aceite.
  // O fornecedor tem as duas opções lado a lado (portal ou arquivo); o
  // administrador, registrando por ele, anexa o arquivo no mesmo formulário.
  const supplierTurn = view.canSign === "supplier";
  // Pedido de compra (docs/PURCHASE_ORDER.md): as duas partes baixam o
  // contrato, assinam, carimbam e sobem o arquivo (sem o aceite no portal).
  const purchase = order.flow === "supplier_request";
  const signForm = (onBehalf: boolean) => (
    <form
      action={signOrderDocumentAction}
      className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/40 p-3 print:hidden"
      data-order-sign-form={onBehalf ? "on-behalf" : "own"}
    >
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="hash" value={hash} />
      {onBehalf ? <input type="hidden" name="onBehalf" value="1" /> : null}
      <p className="text-sm font-semibold text-zinc-900">
        {onBehalf
          ? t("orderSign.form.title.onBehalf")
          : supplierTurn
            ? t("orderSign.option.portal")
            : t("orderSign.form.title")}
      </p>
      {!onBehalf && supplierTurn ? (
        <p className="text-sm text-zinc-700">
          {t("orderSign.option.portal.hint")}
        </p>
      ) : null}
      <Field
        label={
          onBehalf
            ? t("orderSign.form.name.onBehalf")
            : t("orderSign.form.name")
        }
      >
        <Input
          name="name"
          required
          minLength={3}
          maxLength={120}
          autoComplete="name"
          defaultValue={onBehalf ? "" : user.name}
        />
      </Field>
      {onBehalf ? (
        <>
          <p className="text-sm text-zinc-700" data-sign-steps>
            <span className="font-medium">{t("orderSign.file.title")}: </span>
            {t("orderSign.file.steps")}
          </p>
          <Field label={t("orderSign.file.label.optional")}>
            <Input
              type="file"
              name="signedFile"
              accept="application/pdf,image/jpeg,image/png,image/webp"
            />
          </Field>
        </>
      ) : null}
      <label className="flex items-start gap-2 text-sm text-zinc-800">
        <input type="checkbox" name="agree" required className="mt-1" />
        <span>
          {onBehalf
            ? t("orderSign.form.agree.onBehalf")
            : t("orderSign.form.agree")}
        </span>
      </label>
      <SubmitButton>
        {onBehalf
          ? t("orderSign.form.submit.onBehalf")
          : t("orderSign.form.submit")}
      </SubmitButton>
      <p className="text-xs text-zinc-500">{t("orderSign.form.note")}</p>
    </form>
  );

  // Opção 2 do fornecedor: baixa o PDF, assina e envia o arquivo. Escolher o
  // arquivo já registra a assinatura; arquivo grande sobe direto ao
  // armazenamento (não passa pelo teto da requisição).
  const pdfHref = `/api/orders/${order.id}/purchase-order`;
  const fileForm = (
    <form
      action={signOrderDocumentAction}
      className="space-y-3 rounded-xl border border-brand-200 bg-white p-3"
      data-order-sign-file
      data-order-signed-upload
    >
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="hash" value={hash} />
      <input type="hidden" name="agree" value="on" />
      <p className="text-sm font-semibold text-zinc-900">
        {t("orderSign.option.file")}
      </p>
      <p className="text-sm text-zinc-700">{t("orderSign.option.file.hint")}</p>
      <span className="flex flex-wrap items-center gap-3">
        <a href={pdfHref} download className={linkClass} data-order-pdf-step>
          {t("orderSign.download")}
        </a>
        {xlsxHref ? (
          <a
            href={xlsxHref}
            download
            className={linkClass}
            data-order-xlsx-step
          >
            {t("orderSign.downloadXlsx")}
          </a>
        ) : null}
      </span>
      <Field label={t("orderSign.option.file.name")}>
        <Input
          name="name"
          required
          minLength={3}
          maxLength={120}
          autoComplete="name"
          defaultValue={user.name}
        />
      </Field>
      <FileAutoInput
        name="signedFile"
        label={t("orderSign.option.file.send")}
        pendingLabel={t("requirement.sending")}
        uploadingLabel={t("requirement.file.uploading")}
        tooBigLabel={t("requirement.file.tooBig")}
        serverOnlyLabel={t("requirement.file.serverOnly")}
        failedLabel={t("requirement.file.failed")}
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="w-full"
      />
      <p className="text-xs text-zinc-500">{t("orderSign.option.file.note")}</p>
    </form>
  );
  const signTurn = view.canSign ? (
    <Card title={t("orderSign.turn.title")} dense className="print:hidden">
      <div
        id="assinar"
        className="scroll-mt-24 space-y-3"
        data-order-sign-turn={view.canSign}
      >
        <p className="text-sm text-zinc-700">
          {purchase
            ? t("purchaseOrder.sign.hint")
            : supplierTurn
              ? t("orderSign.turn.hint.supplier")
              : t("orderSign.turn.hint.wellmix")}
        </p>
        {purchase ? (
          fileForm
        ) : (
          <div className={supplierTurn ? "grid gap-3 md:grid-cols-2" : ""}>
            {signForm(false)}
            {supplierTurn ? fileForm : null}
          </div>
        )}
      </div>
    </Card>
  ) : null;

  return (
    <div className="min-w-0 space-y-4">
      <PageHeader
        title={t("orderSign.title", { n: String(order.number) })}
        subtitle={t("orderSign.subtitle")}
        actions={
          <span className="flex flex-wrap items-center gap-3 print:hidden">
            {/* O fornecedor entra pelo documento do pedido (pipelineFor): o
                link leva às etapas e pendências dele no pedido. O "Voltar ao
                pedido" da Wellmix saiu (P4, dono, 21/12/2026: um Voltar só
                por tela, o do portal). */}
            {isSupplier ? (
              <Link href={`/app/orders/${order.id}`} className={linkClass}>
                {t("orderSign.back.supplier")}
              </Link>
            ) : null}
          </span>
        }
      />
      <ItemLayout
        name="contract"
        side={await orderItemSide({
          t,
          user,
          order: order,
          screen: "contract",
          stepId: "order/contract",
          stepLabel: t("orderSign.title", { n: String(order.number) }),
          returnTo: `/app/orders/${order.id}/purchase-order`,
        })}
      >
        <ActionError t={t}>{errorText}</ActionError>
        {purchase && view.document.finalArts ? (
          <Card title={t("purchaseOrder.contract.arts")} dense>
            {view.document.finalArts.length ? (
              <ul className="flex flex-wrap gap-3" data-contract-final-arts>
                {view.document.finalArts.map((a) => (
                  <li key={a.documentId} className="text-sm">
                    <a
                      href={`/api/files/${a.documentId}`}
                      target="_blank"
                      rel="noopener"
                      className={linkClass}
                    >
                      {productNameText(t, a.name)}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">
                {t("purchaseOrder.contract.artsPending")}
              </p>
            )}
          </Card>
        ) : null}
        {signed ? <Alert tone="success">{t("orderSign.done")}</Alert> : null}
        {sent ? <Alert tone="success">{t("orderSign.send.done")}</Alert> : null}
        {reopened ? (
          <Alert tone="success">{t("orderSign.reopened")}</Alert>
        ) : null}
        {view.applies ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 print:hidden"
            data-order-document-status={view.status}
          >
            <Badge
              tone={
                view.status === "in_erp"
                  ? "success"
                  : view.status === "signed"
                    ? "info"
                    : "warning"
              }
            >
              {t(`orderSign.status.${view.status}`, {
                n: order.erpNumber ?? "",
              })}
            </Badge>
            {/* Rota de arquivo (não é página): link comum, que baixa o PDF. */}
            <span className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/orders/${order.id}/purchase-order`}
                download
                className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50"
                data-order-pdf
              >
                {t("orderSign.download")}
              </a>
              {/* A mesma folha em Excel (seção 2f), para a Wellmix e o
                fornecedor do pedido (dono, 18/12/2026). */}
              {xlsxHref ? (
                <a
                  href={xlsxHref}
                  download
                  className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50"
                  data-order-xlsx
                >
                  {t("orderSign.downloadXlsx")}
                </a>
              ) : null}
            </span>
          </div>
        ) : null}
        {myTasks.length ? (
          <div
            className="space-y-1 rounded-xl border border-amber-300 bg-amber-50/60 p-3 text-sm print:hidden"
            data-order-my-tasks
          >
            <p className="font-semibold text-zinc-900">
              {t("orderSign.tasks.title")}
            </p>
            <ul className="list-disc space-y-0.5 pl-5">
              {myTasks.map((task, i) => (
                <li key={i}>
                  <Link href={task.link} className={linkClass}>
                    {task.text
                      ? t(task.text.title, task.text.values)
                      : task.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {!view.applies ? (
          <Alert tone="info">{t("orderSign.notApplicable")}</Alert>
        ) : view.awaitingSend ? (
          // Ordem nova: primeiro a arte e o selo, depois o envio para assinatura.
          <Alert tone={view.sendBlockers.length ? "warning" : "info"}>
            <div className="space-y-2" data-order-awaiting-send>
              {isWellmix(user) ? (
                <>
                  <p>
                    {view.sendBlockers.length
                      ? t(`orderSign.send.missing.${view.sendBlockers[0]}`)
                      : t("orderSign.send.ready")}
                  </p>
                  <p className="text-xs">{t("orderSign.send.who")}</p>
                  {view.canSend ? (
                    <form action={sendOrderForSignatureAction}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <SubmitButton>{t("orderSign.send.submit")}</SubmitButton>
                    </form>
                  ) : null}
                </>
              ) : (
                <p>{t("orderSign.awaitingSend.supplier")}</p>
              )}
            </div>
          </Alert>
        ) : view.samplesPending && isWellmix(user) ? (
          // Pedido de amostras (docs/SAMPLE_ORDER.md): a Wellmix decide antes de assinar.
          <Alert tone="warning">
            <span data-sign-wait-samples>
              {t("sampleOrder.signWait")}{" "}
              <Link
                href={`/app/orders/${order.id}/samples`}
                className={linkClass}
              >
                {t("sampleOrder.open")}
              </Link>
            </span>
          </Alert>
        ) : view.waitingWellmix ? (
          <Alert tone="warning">{t("orderSign.waitingWellmix")}</Alert>
        ) : view.supplierBlocked ? (
          // A liberação automática não conseguiu: diz a cada lado o que falta.
          <Alert tone="warning">
            <span data-order-sign-blocked>
              {isWellmix(user)
                ? t("orderSign.blocked.wellmix")
                : t("orderSign.blocked.supplier")}
            </span>
          </Alert>
        ) : null}
        {signTurn}
        <Card>
          <section className="space-y-4" data-order-document={hash}>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="font-semibold">{t("orderSign.buyer")}</p>
                <p>{doc.buyerName}</p>
              </div>
              <div>
                <p className="font-semibold">{t("orderSign.supplier")}</p>
                <p>{doc.supplierName || "—"}</p>
              </div>
              {doc.manufacturers?.length ? (
                <div className="sm:col-span-2" data-order-document-manufacturer>
                  <p className="font-semibold">{t("orderSign.manufacturer")}</p>
                  <p>{doc.manufacturers.join(", ")}</p>
                </div>
              ) : null}
            </div>
            {/* Produtos na tabela padrão das telas novas (dono, 18/12/2026;
          docs/ORDER_SIGNATURE.md, "Tela do contrato no padrão"): foto,
          código, caixas, M³ e o % do container de cada produto; preço,
          quantidade e total são os do documento assinado. */}
            <Table tools={false} sortable={false}>
              <thead>
                <tr data-contract-products>
                  <Th className="w-10 text-right">{t("orderSign.col.seq")}</Th>
                  <Th className="w-14">{t("orderSign.col.photo")}</Th>
                  <Th>{t("orderSign.col.code")}</Th>
                  <Th>{t("orderSign.item")}</Th>
                  <Th>{t("orderSign.col.incoterm")}</Th>
                  <Th>{t("orderSign.col.currency")}</Th>
                  <Th className="text-right">{t("orderSign.unitPrice")}</Th>
                  <Th className="text-right">{t("orderSign.col.perBox")}</Th>
                  <Th className="text-right">{t("orderSign.col.boxes")}</Th>
                  <Th className="text-right">{t("orderSign.qty")}</Th>
                  <Th className="text-right">{t("orderSign.col.cbm")}</Th>
                  <Th className="text-right">
                    {t("orderSign.col.share")}
                    {lines.container ? (
                      <InfoTip label={t("orderSign.col.share")}>
                        {t("orderSign.col.shareHint", {
                          code: lines.container.code,
                          cbm: String(lines.container.capacityCbm),
                        })}
                      </InfoTip>
                    ) : null}
                  </Th>
                  <Th className="text-right">{t("orderSign.total")}</Th>
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              <tbody>
                {lines.rows.map((row) => (
                  <Fragment key={row.itemId}>
                    <tr className={rowClass} data-contract-product={row.seq}>
                      <Td className="text-right tabular-nums">{row.seq}</Td>
                      <Td className="w-14">
                        <PhotoGallery
                          name={productNameText(t, row.name)}
                          {...galleryProps(
                            t,
                            row.photoId
                              ? [{ documentId: row.photoId, kind: null }]
                              : [],
                          )}
                        />
                      </Td>
                      <Td className="whitespace-nowrap font-mono text-xs text-zinc-700">
                        {row.code ?? "—"}
                      </Td>
                      <Td className="min-w-44 font-medium">
                        {productNameText(t, row.name)}
                        {row.variant ? (
                          <span className="block text-xs font-normal text-zinc-600">
                            {row.variant}
                          </span>
                        ) : null}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {doc.incoterm ?? "—"}
                      </Td>
                      <Td className="whitespace-nowrap">{doc.currency}</Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {num(row.unitPrice, 4)}
                      </Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {num(row.perBox, 0)}
                      </Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {num(row.boxes, 0)}
                      </Td>
                      <Td className="whitespace-nowrap text-right font-semibold tabular-nums">
                        {row.quantity.toLocaleString(t.intl)} {row.unit}
                      </Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {num(row.cbm, 3, 0)}
                      </Td>
                      <Td
                        className="whitespace-nowrap text-right tabular-nums"
                        data-contract-share
                      >
                        {row.share !== null
                          ? `${sharePercent(row.share)}%`
                          : "—"}
                      </Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {money(row.total)}
                      </Td>
                      {/* P7: a conversa de cada produto na linha. */}
                      <ActionsTd>
                        <ChatOpenButton
                          target={{
                            orderId: order.id,
                            orderItemId: row.itemId,
                          }}
                          label={`${t("chat.openItem")}: ${productNameText(t, row.name)}`}
                        />
                      </ActionsTd>
                    </tr>
                    {/* Variações de cor: cada cor na própria linha, do mesmo
                      produto (as peças somam a linha de cima). */}
                    {row.colors.map((c) => (
                      <tr
                        key={`${row.itemId}-${c.color}`}
                        className="text-zinc-600"
                        data-doc-color={c.color}
                      >
                        <Td />
                        <Td />
                        <Td />
                        <Td className="pl-6">
                          {productNameText(t, row.name)} · {c.color}
                        </Td>
                        <Td colSpan={5} />
                        <Td className="whitespace-nowrap text-right tabular-nums">
                          {c.quantity.toLocaleString(t.intl)} {row.unit}
                        </Td>
                        <Td colSpan={3} />
                        <ActionsTd>{null}</ActionsTd>
                      </tr>
                    ))}
                  </Fragment>
                ))}
                <tr className="font-semibold" data-contract-totals>
                  <Td colSpan={8}>
                    {t("orderSign.total")}
                    {doc.incoterm ? ` ${doc.incoterm}` : ""}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {num(lines.totals.boxes, 0)}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {sameUnit
                      ? `${lines.totals.quantity.toLocaleString(t.intl)} ${lines.rows[0].unit}`
                      : "—"}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {num(lines.totals.cbm, 3, 0)}
                  </Td>
                  <Td />
                  <Td
                    className="whitespace-nowrap text-right tabular-nums"
                    data-order-total
                  >
                    {money(doc.total)}
                  </Td>
                  <ActionsTd>{null}</ActionsTd>
                </tr>
              </tbody>
            </Table>
            {lines.container && lines.containers.length ? (
              <div
                className="flex flex-wrap items-center gap-2 text-sm"
                data-contract-containers={lines.containers.length}
              >
                <span className="font-semibold text-zinc-900">
                  {t("orderSign.containers", {
                    code: lines.container.code,
                    cbm: String(lines.container.capacityCbm),
                  })}
                </span>
                {lines.containers.map((c) => (
                  <Badge
                    key={c.n}
                    tone={
                      roundShare(c.share) >= MIN_CONTAINER_SHARE
                        ? "success"
                        : "warning"
                    }
                  >
                    {t("orderSign.containerN", {
                      n: String(c.n),
                      pct: sharePercent(c.share),
                    })}
                  </Badge>
                ))}
              </div>
            ) : null}
            {lines.missing.length ? (
              <p className="text-xs text-amber-700" data-contract-missing>
                {t("orderSign.containers.missing", {
                  names: lines.missing
                    .map((n) => productNameText(t, n))
                    .join(", "),
                })}
              </p>
            ) : null}
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold">{t("orderSign.moq")}</dt>
                <dd>
                  {doc.moq
                    ? t("orderSign.moq.value", {
                        n: doc.moq.toLocaleString(t.intl),
                      })
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">{t("orderSign.leadTime")}</dt>
                <dd>
                  {doc.leadTimeDays
                    ? t("orderSign.leadTime.days", { n: doc.leadTimeDays })
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">{t("orderSign.payment")}</dt>
                <dd>
                  {doc.paymentTerms.length
                    ? describeTerms(t, doc.paymentTerms)
                    : t("orderSign.payment.none")}
                </dd>
              </div>
            </dl>
            <p className="break-all text-xs text-zinc-500">
              {t("orderSign.version", { hash })}
            </p>
          </section>
        </Card>
        <Card title={t("orderSign.signatures")} dense>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {signatureLine("wellmix", view.wellmix)}
              {signatureLine("supplier", view.supplier)}
            </div>
            {view.canRegisterSupplier ? (
              <details className="print:hidden">
                <summary className={linkClass}>
                  {t("orderSign.form.title.onBehalf")}
                </summary>
                <div className="mt-2">{signForm(true)}</div>
              </details>
            ) : null}
            {view.canReopenSupplier ? (
              <details className="print:hidden">
                <summary className={linkClass}>
                  {t("orderSign.reopen.title")}
                </summary>
                <form
                  action={reopenSupplierSignatureAction}
                  className="mt-2 space-y-2"
                  data-order-sign-reopen
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  <Field label={t("orderSign.reopen.reason")}>
                    <Textarea name="reason" rows={2} maxLength={500} required />
                  </Field>
                  <SubmitButton variant="secondary">
                    {t("orderSign.reopen.submit")}
                  </SubmitButton>
                </form>
              </details>
            ) : null}
          </div>
        </Card>
      </ItemLayout>
    </div>
  );
}

/**
 * Pai da programação (ou entrega ainda em espera): sem documento próprio; a
 * lista dos pedidos filhos com o PDF e o Excel de cada um que já tem o
 * documento (dono, 17/12/2026; docs/SAMPLE_ORDER.md).
 */
async function ChildrenDocuments({
  order,
  user,
}: {
  order: Order;
  user: User;
}) {
  const t = await getT();
  const store = getStore();
  const parentId = isRoundsParent(order)
    ? order.id
    : (order.parentOrderId ?? order.id);
  const parent =
    parentId === order.id ? order : await store.get("orders", parentId);
  const children = (
    await store.list("orders", { filter: { parentOrderId: parentId } })
  )
    .filter((o) => o.status !== "CANCELLED")
    .sort((a, b) => childSortKey(a) - childSortKey(b));
  // O Excel é da Wellmix e do fornecedor do pedido (o despachante só lê).
  const excel = isWellmix(user) || user.role === "supplier";
  return (
    <div className="space-y-6" data-order-document-children>
      <PageHeader
        title={t("orderSign.title", { n: String(order.number) })}
        subtitle={t("orderSign.subtitle")}
      />
      <Alert tone="info">
        {t(
          isRoundsParent(order)
            ? "orderSign.children.parentHint"
            : "orderSign.children.heldHint",
        )}
      </Alert>
      {parent && parent.id !== order.id ? (
        <p className="text-sm">
          <Link href={`/app/orders/${parent.id}`} className={linkClass}>
            {t("orderSign.children.parent", { n: String(parent.number) })}
          </Link>
        </p>
      ) : null}
      <Card title={t("orderSign.children.title")}>
        {children.length ? (
          <ul className="divide-y divide-zinc-100">
            {children.map((child) => {
              const ready = contractDocumentReady(child);
              return (
                <li
                  key={child.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                  data-order-document-child={childKey(child)}
                  data-ready={ready ? "yes" : "no"}
                >
                  <span>
                    <span className="font-semibold text-zinc-900">
                      {childKindLabel(t, child)}
                    </span>
                    {" · "}
                    <Link
                      href={`/app/orders/${child.id}`}
                      className={linkClass}
                    >
                      {t("orderSign.children.order", {
                        n: String(child.number),
                      })}
                    </Link>
                  </span>
                  {ready ? (
                    <span className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/app/orders/${child.id}/purchase-order`}
                        className={linkClass}
                      >
                        {t("orderSign.children.open")}
                      </Link>
                      <a
                        href={`/api/orders/${child.id}/purchase-order`}
                        download
                        className={linkClass}
                        data-order-document-child-file="pdf"
                      >
                        {t("orderSign.download")}
                      </a>
                      {excel ? (
                        <a
                          href={`/api/orders/${child.id}/purchase-order/xlsx`}
                          download
                          className={linkClass}
                          data-order-document-child-file="xlsx"
                        >
                          {t("orderSign.downloadXlsx")}
                        </a>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-xs text-zinc-500">
                      {t("orderSign.children.waiting")}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-zinc-600">
            {t("orderSign.children.none")}
          </p>
        )}
      </Card>
    </div>
  );
}
