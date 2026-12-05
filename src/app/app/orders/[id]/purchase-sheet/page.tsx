import { orderRequest } from "@/lib/services/order-request";
import { notFound, redirect } from "next/navigation";
import { fallbackError } from "@/i18n/error-text";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canOpen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeeOrderPurchasePrice } from "@/lib/auth/function-access";
import { SheetBoardReader } from "@/components/sheet-board-reader";
import { sheetReadingView } from "@/lib/services/sheet-reading";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { Alert, Badge, LinkButton, PageHeader, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { PurchaseSheetFields } from "@/components/purchase-sheet-fields";
import {
  ADDABLE_SHEET_PHOTO_KINDS,
  QUANTITY_FOLLOWS_SHEET,
  SHEET_PHOTO_KINDS,
  getSheetForUser,
  isSheetCertifier,
  supplierPaymentRegistered,
} from "@/lib/services/purchase-sheet";
import {
  ncmChipsView,
  ncmRatesText,
  ncmSuggestionsFor,
} from "@/lib/services/ncm-suggestions";
import { SheetPhotosCard } from "@/components/sheet-photos";
import { SheetSafety } from "@/components/sheet-safety";
import { ActionError } from "@/components/action-error";
import { scheduleNcmSuggestion } from "@/lib/services/request-ncm";
import {
  isPiecesUnit,
  sheetTotalPieces,
} from "@/lib/services/purchase-sheet-calc";
import { MissingFields } from "@/components/missing-fields";
import { missingFieldsView } from "@/components/missing-fields-view";
import {
  addPurchaseSheetPhotosAction,
  adoptSheetIntoProductAction,
  applySheetQuantityAction,
  registerProductFromSheetAction,
  removePurchaseSheetPhotoAction,
  savePurchaseSheetAction,
} from "../../../actions/purchase-sheet";

/*
 * Ficha de compra (planilha COMPRAS) da Preparação. Pensada para o celular do
 * comprador/fornecedor em Yiwu: campos grandes, teclado numérico, salvar a
 * qualquer momento. Peças, CBM, containers e datas são calculados no servidor.
 */
export default async function PurchaseSheetPage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]/purchase-sheet">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const { id } = await params;
  const {
    saved,
    error,
    photos: photosSent,
    photoRemoved,
    adopted,
    at: saveToken,
    fields: invalidFields,
    quantityApplied,
    board,
  } = await searchParams;
  const view = await getSheetForUser(user, id);
  if (!view) notFound();
  const t = await getT();
  const request = await orderRequest(view.order);
  const [item] = await getStore().list("order_items", {
    filter: { orderId: id },
    limit: 1,
  });
  const { sheet, access, plan, missing } = view;
  // Certificadora do pedido: a ficha inteira para ler (gerar o selo), sem
  // preço e sem os avisos de quem preenche.
  const certifier = isSheetCertifier(user, view.order);
  // Quantidade acompanha as caixas até a embalagem; com pagamento ao
  // fornecedor registrado, a Wellmix aplica à mão (botão abaixo).
  const quantityFollows =
    !!item &&
    isPiecesUnit(item.unit) &&
    QUANTITY_FOLLOWS_SHEET.includes(view.order.status);
  const supplierPaid =
    quantityFollows && isWellmix(user)
      ? await supplierPaymentRegistered(id)
      : false;
  const savedPieces = view.saved
    ? sheetTotalPieces({
        lots: sheet.lots ?? null,
        masterCartonQty: sheet.masterCartonQty ?? null,
      })
    : null;
  const applyQuantity =
    supplierPaid &&
    item &&
    savedPieces !== null &&
    savedPieces !== item.quantity
      ? { from: item.quantity, to: savedPieces, unit: item.unit }
      : null;
  // Wellmix sem NCM na ficha nem na solicitação: a IA sugere (uma vez).
  if (
    isWellmix(user) &&
    request &&
    !sheet.ncm &&
    !request.ncm &&
    request.ncmSuggestions == null
  )
    scheduleNcmSuggestion(request.id);
  const productLines =
    view.saved && canOpen(user, "products") && !view.sheet.productId
      ? (await getStore().list("product_lines", { orderBy: "name" })).filter(
          (l) => l.active !== false,
        )
      : [];
  // Quem pode editar vê o que falta em vermelho e o aviso leva até cada campo.
  // O que falta é da parte do fornecedor (o despachante só edita NCM e tributos).
  const canFill = access.editSupplier;
  const shownMissing = canFill ? missing : [];
  const errorKey = `sheet.error.${typeof error === "string" ? error : ""}`;
  const errorText =
    typeof error === "string"
      ? t(errorKey as DictionaryKey) !== errorKey
        ? t(errorKey as DictionaryKey)
        : fallbackError(t, String(error))
      : null;

  return (
    <>
      <PageHeader
        t={t}
        title={t("sheet.title")}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {t("sheet.subtitle", {
              number: String(view.order.number),
              product: item ? productNameText(t, item.name) : "—",
            })}
            {missing.length === 0 && !certifier ? (
              <Badge tone="success">{t("sheet.complete")}</Badge>
            ) : null}
          </span>
        }
        actions={
          <LinkButton href={`/app/orders/${id}`}>{t("sheet.back")}</LinkButton>
        }
      />
      <p className="mb-3 max-w-3xl text-sm leading-relaxed text-zinc-600">
        {t(certifier ? "certFlow.sheet.intro" : "sheet.intro")}
      </p>
      <div className="mb-3 space-y-2">
        {saved === "complete" ? (
          <Alert tone="success">{t("sheet.saved.complete")}</Alert>
        ) : missing.length && !certifier ? (
          <MissingFields
            // Cada salvamento com pendência remonta o aviso e leva de novo ao campo.
            key={typeof saveToken === "string" ? saveToken : "idle"}
            {...missingFieldsView(
              t,
              saved === "partial" ? "sheet.saved.partial" : "sheet.missing",
              missing,
            )}
            tone={saved === "partial" ? "warning" : "info"}
            autoFocus={saved === "partial" && canFill}
          />
        ) : null}
        {quantityApplied === "1" ? (
          <Alert tone="success">{t("sheet.qty.applied")}</Alert>
        ) : null}
        {applyQuantity ? (
          <form
            action={applySheetQuantityAction}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm"
            data-apply-quantity
          >
            <input type="hidden" name="orderId" value={id} />
            <span className="min-w-0 flex-1 text-amber-900">
              {t("sheet.qty.apply.hint", {
                from: applyQuantity.from.toLocaleString(t.intl),
                to: applyQuantity.to.toLocaleString(t.intl),
                unit: applyQuantity.unit,
              })}
            </span>
            <SubmitButton variant="secondary">
              {t("sheet.qty.apply.submit")}
            </SubmitButton>
          </form>
        ) : null}
        {photoRemoved === "1" ? (
          <Alert tone="success">{t("sheet.photos.removed")}</Alert>
        ) : null}
        {typeof adopted === "string" && adopted ? (
          <Alert tone="success">
            {t("productSheet.adopted")}{" "}
            <LinkButton href={`/app/products/${adopted}#product-sheet`}>
              {t("common.product")}
            </LinkButton>
          </Alert>
        ) : null}
        {typeof photosSent === "string" ? (
          <Alert tone="success">{t("sheet.photos.sent")}</Alert>
        ) : null}
        <ActionError
          t={t}
          code={error}
          text={errorText}
          fields={invalidFields}
          token={saveToken}
        />
        {!view.saved && access.editSupplier ? (
          <Alert tone={view.prefillSource === "catalog" ? "neutral" : "info"}>
            {view.prefillSource === "previous" ||
            view.prefillSource === "master" ||
            view.prefillSource === "supplier"
              ? t(`sheet.prefilledNotice.${view.prefillSource}`)
              : t("sheet.prefilled")}
          </Alert>
        ) : null}
        {/* Revalidação de quem já vendeu, uma vez só (dono, 20/11/2026). */}
        {view.revalidate && access.editSupplier ? (
          <div data-sheet-revalidate>
            <Alert tone="brand">
              <p className="font-semibold">
                {t("supplierSheet.disclaimer.title")}
              </p>
              <p className="mt-1">{t("supplierSheet.disclaimer.body")}</p>
              <p className="mt-1 text-xs">
                {t("supplierSheet.purchaseSheet.hint")}
              </p>
            </Alert>
          </div>
        ) : null}
        {!access.editSupplier && !access.editCustoms ? (
          <Alert tone="neutral">{t("sheet.readOnly")}</Alert>
        ) : (
          <SheetSafety
            t={t}
            formId="purchase-sheet"
            storageKey={`order:${id}`}
            userId={user.id}
            error={error}
            fields={invalidFields}
            saved={typeof saved === "string" && !!saved}
            token={saveToken}
          />
        )}
      </div>

      {/* Ordem da ficha: campos, fotos e, por último, Salvar. O card de fotos tem
          formulários próprios (cada foto sobe na hora, no lugar), por isso o botão
          fica fora do <form> e aponta para ele pelo atributo `form`.
          Grade de 2 colunas: Fornecedor | Produto, Caixa | Preço, Programação | Fotos;
          o <form> é display: contents para os cards entrarem na grade. */}
      <div className="grid gap-4 lg:grid-cols-2" data-sheet-sections-root>
        {view.access.editSupplier ? (
          <SheetBoardReader
            showPrice={canSeeOrderPurchasePrice(user, view.order)}
            t={t}
            scope="order"
            sheetKey={id}
            view={await sheetReadingView(id, view.sheet)}
            canRead
            canResolve={isWellmix(user)}
            error={error}
            board={board}
            className="lg:col-span-2"
          />
        ) : null}
        <form
          id="purchase-sheet"
          action={savePurchaseSheetAction}
          className="contents"
        >
          <input type="hidden" name="orderId" value={id} />

          <PurchaseSheetFields
            t={t}
            sheet={sheet}
            plan={plan}
            containerType={view.containerType}
            containerTypes={view.containerTypes}
            productionStart={view.productionStart}
            editSupplier={access.editSupplier}
            editCustoms={access.editCustoms}
            showPrice={canSeeOrderPurchasePrice(user, view.order)}
            requestSchedule={request?.schedule ?? null}
            requestUnit={request?.unit ?? "un"}
            targetQuantity={
              item ? { quantity: item.quantity, unit: item.unit } : null
            }
            orderQuantity={
              // Até a embalagem a quantidade do pedido acompanha as caixas
              // (quando a Wellmix salva); depois disso, só a programação muda.
              item && quantityFollows
                ? {
                    current: item.quantity,
                    unit: item.unit,
                    mode: !isWellmix(user)
                      ? "readonly"
                      : supplierPaid
                        ? "paid"
                        : "order",
                  }
                : null
            }
            records={certifier ? null : view.records}
            ncmRates={await ncmRatesText(t, view.sheet.ncm)}
            ncmHelpLink={
              access.editCustoms && request
                ? `/app/requests/${request.id}#ncm`
                : null
            }
            missing={shownMissing}
            sectionsMissing={missing}
            audience={
              certifier
                ? "certifier"
                : user.role === "supplier"
                  ? "supplier"
                  : "wellmix"
            }
            ncmSuggestions={
              access.editCustoms
                ? ncmChipsView(
                    t,
                    await ncmSuggestionsFor(
                      view.sheet.productId ?? request?.productId ?? null,
                      request,
                    ),
                  )
                : []
            }
          />
        </form>

        <SheetPhotosCard
          t={t}
          photos={view.photos}
          canEdit={view.access.addPhotos}
          ownerField="orderId"
          ownerId={id}
          addAction={addPurchaseSheetPhotosAction}
          removeAction={removePurchaseSheetPhotoAction}
          coveredKinds={
            view.ownScalePhotoDocumentId
              ? [...view.catalogPhotoKinds, "weight_scale"]
              : view.catalogPhotoKinds
          }
          given={
            view.ownScalePhotoDocumentId
              ? [
                  {
                    // A foto na balança que ele mandou na cotação (vale como enviada).
                    id: `quote-${view.ownScalePhotoDocumentId}`,
                    createdAt: view.order.createdAt,
                    updatedAt: view.order.createdAt,
                    productId: null,
                    sourcingItemId: null,
                    orderId: null,
                    documentId: view.ownScalePhotoDocumentId,
                    kind: "weight_scale",
                    caption: null,
                    takenAt: null,
                    takenByUserId: null,
                    derivedFromPhotoId: null,
                    isPrimary: false,
                  },
                ]
              : []
          }
          givenTitle={t("supplierSheet.purchaseSheet.givenTitle")}
          givenNote={t("supplierSheet.purchaseSheet.givenNote")}
          className="lg:order-4"
          open={certifier}
          hint={
            certifier
              ? t("certFlow.sheet.photosHint")
              : view.scaleOwnRequired
                ? `${t("sheet.photos.hint")} ${t("supplierSheet.purchaseSheet.scaleOwn")}`
                : undefined
          }
          missing={shownMissing}
          kinds={
            user.role === "supplier"
              ? SHEET_PHOTO_KINDS
              : ADDABLE_SHEET_PHOTO_KINDS
          }
        />

        {/* Wellmix: a ficha deste pedido vira a ficha mestre do produto (cadastro). */}
        {view.saved && canOpen(user, "products") && view.sheet.productId ? (
          <form
            action={adoptSheetIntoProductAction}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2 text-sm lg:order-7 lg:col-span-2"
            data-adopt-sheet
          >
            <input type="hidden" name="ownerId" value={id} />
            <input
              type="hidden"
              name="back"
              value={`/app/orders/${id}/purchase-sheet`}
            />
            <span className="min-w-0 flex-1 text-xs text-zinc-600">
              {t("productSheet.adoptHint")}
            </span>
            <SubmitButton variant="secondary">
              {t("productSheet.adopt")}
            </SubmitButton>
          </form>
        ) : null}

        {/* Wellmix: produto digitado pelo nome (fora do catálogo) vira cadastro
            com esta ficha, para a próxima venda já vir preenchida. */}
        {view.saved && canOpen(user, "products") && !view.sheet.productId ? (
          <form
            action={registerProductFromSheetAction}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-brand-200 bg-brand-50/60 px-3 py-2 text-sm lg:order-7 lg:col-span-2"
            data-register-product
          >
            <input type="hidden" name="orderId" value={id} />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-zinc-900">
                {t("productSheet.register.title")}
              </p>
              <p className="text-xs text-zinc-600">
                {t("productSheet.register.hint")}
              </p>
            </div>
            <label className="text-xs font-medium text-zinc-700">
              {t("productSheet.register.line")}
              <Select search name="lineId" required defaultValue="" dense>
                <option value="" disabled>
                  —
                </option>
                {productLines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </label>
            <SubmitButton>{t("productSheet.register.submit")}</SubmitButton>
          </form>
        ) : null}

        {/* Rodapé (fixo no celular): Salvar, para quem edita, e Voltar ao pedido. */}
        <div className="sticky bottom-0 z-10 -mx-4 mt-1 flex gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 lg:order-8 lg:col-span-2">
          {access.editSupplier || access.editCustoms ? (
            <SubmitButton
              form="purchase-sheet"
              className="flex-1 py-3 text-base sm:flex-none sm:py-1.5 sm:text-sm"
            >
              {t("sheet.save")}
            </SubmitButton>
          ) : null}
          <LinkButton
            href={`/app/orders/${id}`}
            className="flex-1 py-3 text-base sm:flex-none sm:py-1.5 sm:text-sm"
          >
            {t("sheet.back")}
          </LinkButton>
        </div>
      </div>
    </>
  );
}
