import { SaveBar } from "@/components/save-bar";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { productNameText } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { SheetBoardReader } from "@/components/sheet-board-reader";
import { ProductManufacturerCards } from "@/components/manufacturer-cards";
import { productCards } from "@/lib/services/manufacturer-cards";
import { sheetReadingView } from "@/lib/services/sheet-reading";
import {
  getStore,
  MEASUREMENT_KINDS,
  PHOTO_KINDS,
  type ProductPhoto,
} from "@/lib/db";
import { cbmFromDimensions } from "@/lib/logistics/cbm";
import { loadProductSheet } from "@/lib/services/sourcing";
import {
  catalogPhotoKinds,
  getProductSheet,
  productSheetDraft,
  withProductColumns,
  autoProductSpec,
  productSheetMissing,
} from "@/lib/services/product-sheet";
import { planSheet } from "@/lib/services/purchase-sheet-calc";
import { PurchaseSheetFields } from "@/components/purchase-sheet-fields";
import { SheetSafety } from "@/components/sheet-safety";
import { ClearDraft, FormDraftGuard } from "@/components/form-draft-guard";
import { ActionError } from "@/components/action-error";
import {
  ncmChipsView,
  ncmSuggestionsFor,
} from "@/lib/services/ncm-suggestions";
import { saveProductSheetAction } from "../../actions/purchase-sheet";
import { listTaxClassifications } from "@/lib/services/taxes";
import {
  checkProductCompliance,
  listCertifications,
} from "@/lib/services/compliance";
import {
  boxesForQuantity,
  containerFillOpportunities,
  formatPriceTiers,
  sortTiers,
  tierOpportunity,
} from "@/lib/services/opportunities";
import { getSettings } from "@/lib/settings";
import { checkRequiredAttributes } from "@/lib/ai/prompts";
import { loadProductCycle } from "@/lib/services/product-cycle";
import { cancelledOrderIds } from "@/lib/services/order-status";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  DescriptionList,
  Empty,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Table,
  Td,
  OpenLink,
  TextLink,
  Textarea,
  Th,
  cx,
  formatDate,
  formatMoney,
  linkClass,
  rowClass,
} from "@/components/ui";
import { PhotoInput } from "@/components/photo-input";
import { SubmitButton, SubmitTextButton } from "@/components/submit-button";
import {
  addProductMeasurementAction,
  saveProductPriceTiersAction,
  setPrimaryPhotoAction,
  updateProductSheetAction,
} from "../../actions/catalog";
import { CertificationsSection } from "../_components/certifications-section";
import { TaxSection } from "../_components/tax-section";
import { catalogError } from "../_components/shared";
import { visionError } from "../_components/ai-section";
import { CycleCard } from "../_components/cycle-card";
import { ApprovalCard } from "../_components/approval-card";
import {
  NEW_PRODUCT_DRAFT_KEY,
  NumberInput,
  ProductFormCards,
} from "../_components/product-form-cards";
import { productApprovalView } from "@/lib/services/product-approval";
import { entityLinkAccess } from "@/lib/services/entity-links";
import { SuppliersCard } from "../_components/suppliers-card";
import {
  ProductFeaturesCard,
  ProductFeaturesLoading,
} from "../_components/features-card";
import { VariantsCard } from "../_components/variants-card";
import { listProductVariants } from "@/lib/services/product-variants";
import { CommercialPhotoRequestCard } from "../_components/commercial-photo-request-card";
import { SheetPhotoChecklist } from "../_components/sheet-photo-checklist";
import { MissingFields } from "@/components/missing-fields";
import { FoldSection } from "@/components/fold-section";
import { FoldMemory } from "@/components/fold-memory";
import { TabBar } from "@/components/tab-panels";
import { ProductFactoryAuthorization } from "@/components/factory-authorization";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { SankhyaRegistration } from "../_components/sankhya-registration";
import { missingFieldsView } from "@/components/missing-fields-view";
import { hasFeatureCode } from "@/lib/services/product-features";
import { SHEET_PHOTO_KINDS } from "@/lib/services/purchase-sheet";
import { productSuppliersView } from "@/lib/services/product-suppliers";
import { unifiedProductNotes } from "@/lib/sheet-registration";
import { SANKHYA_SUPPLIER_TYPES } from "@/lib/sankhya-supplier";

const sourceTone = {
  manual: "neutral",
  sourcing: "brand",
  import: "info",
} as const;

/** Miniatura de foto do produto (download controlado por /api/files). */
function Thumb({ photo, alt }: { photo: ProductPhoto; alt: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- arquivo servido pela API com controle de acesso
    <img
      src={`/api/files/${photo.documentId}`}
      alt={alt}
      loading="lazy"
      className="aspect-square w-full rounded-lg border border-zinc-200 bg-zinc-50 object-cover"
    />
  );
}

export default async function ProductSheetPage({
  params,
  searchParams,
}: PageProps<"/app/products/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "products");
  // Preço de compra (preço, moeda, faixas, preço de cada fornecedor e das
  // variações): só com "Ver preço de compra" (dono, 15/11/2026;
  // docs/LINHA_DE_VISAO.md). O servidor também recusa a gravação.
  const seesPrice = canSeePurchasePrice(user);
  const { id } = await params;
  // O cadastro feito na tela Cadastrar produto (o que foi ao Sankhya): só a
  // Wellmix vê, na aba "Cadastro no Sankhya".
  const registrationRequest = isWellmix(user)
    ? ((
        await getStore().list("supplier_requests", {
          filter: { productId: id },
          limit: 5,
        })
      ).find((r) => !!r.registration) ?? null)
    : null;
  const {
    error,
    saved,
    qty,
    sheet: sheetSaved,
    suppliers: suppliersDone,
    variants: variantsDone,
    at: saveToken,
    from: errorFrom,
    fields: invalidFields,
    board,
    created,
    approval: approvalDone,
  } = await searchParams;
  const sheet = await loadProductSheet(id);
  if (!sheet) notFound();
  const { product, photos, measurements, schedules, supplier, line, sourcing } =
    sheet;
  const t = await getT();
  const store = getStore();
  // Autorização da Factory no produto (só a Wellmix vê e autoriza).
  const factoryAuth = isWellmix(user)
    ? await (async () => {
        const primacy = await import("@/lib/services/supplier-primacy");
        const [ids, factories] = await Promise.all([
          primacy.productFactoryIds(product.id),
          store.list("parties", { filter: { type: "factory" } }),
        ]);
        const named = (id: string) => ({
          id,
          name: factories.find((f) => f.id === id)?.name ?? id,
        });
        return {
          authorized: ids.map(named),
          factories: factories
            .filter((f) => f.active)
            .map((f) => ({ id: f.id, name: f.name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
          canEdit: await primacy.canAuthorizeFactory(
            user,
            "product",
            product.id,
          ),
        };
      })()
    : null;
  const [lines, suppliers, users] = await Promise.all([
    store.list("product_lines", { orderBy: "name" }),
    // Trading, Supplier e Factory também: o fornecedor de um desses tipos não
    // some do seletor (e não é apagado ao salvar; src/lib/sankhya-supplier.ts).
    store.list("parties", {
      filter: { type: [...SANKHYA_SUPPLIER_TYPES] },
      orderBy: "name",
    }),
    store.list("users"),
  ]);
  // Produto com o código do Sankhya: material, cor e Pantone só em
  // Características (dono, 22/12/2026). Sem o código, o quadro não tem o que
  // ler, e os campos continuam no quadro Produto.
  // A foto veio do Sankhya? A da carga tem a legenda; a que o portal enviou
  // para lá (docs/AGENCY_POOL.md) continua sendo do portal.
  const fromSankhya = (photo: ProductPhoto) =>
    !!photo.caption?.startsWith("Sankhya: ");
  const looksInFeatures =
    isWellmix(user) && !product.portalOnly && hasFeatureCode(product);
  const userName = (uid: string | null) =>
    uid ? (users.find((u) => u.id === uid)?.name ?? "—") : "—";
  const cbmComputed = cbmFromDimensions(
    product.boxLengthCm,
    product.boxWidthCm,
    product.boxHeightCm,
  );
  const cbmShown = cbmComputed ?? product.cbm;
  const photosByKind = PHOTO_KINDS.map((kind) => ({
    kind,
    items: photos
      .filter((p) => p.kind === kind)
      .sort((a, b) => (a.takenAt ?? "").localeCompare(b.takenAt ?? "")),
  })).filter((g) => g.items.length > 0);

  /* Segunda Onda: NCM, certificações/compliance e oportunidade de compra. */
  const [
    taxRows,
    certs,
    compliance,
    settings,
    fillOpportunities,
    cycle,
    scheduleCancelledOrders,
  ] = await Promise.all([
    listTaxClassifications(id),
    listCertifications("product", id),
    checkProductCompliance(id),
    getSettings(),
    containerFillOpportunities(user),
    // Ciclo contínuo do produto.
    loadProductCycle(id),
    cancelledOrderIds(schedules.map((s) => s.orderId)),
  ]);
  // Ficha mestre (ou rascunho a partir das colunas do produto) e o que falta nela.
  const [masterSheet, masterSupplier] = await Promise.all([
    getProductSheet(product.id),
    product.supplierId ? getStore().get("parties", product.supplierId) : null,
  ]);
  const masterDraft = productSheetDraft(product, masterSupplier);
  // Campo em branco na ficha mestre mostra o que as colunas do produto têm
  // (ficha criada só com parte dos campos não esconde o cadastro).
  // Versão dos dados no servidor: os formulários são refeitos quando muda.
  const productFormKey = `${product.updatedAt}|${masterSheet?.updatedAt ?? ""}`;
  const masterFormKey = `sheet|${masterSheet?.updatedAt ?? ""}|${product.updatedAt}`;
  const masterView = masterSheet
    ? withProductColumns(masterSheet, masterDraft)
    : masterDraft;
  // Especificação montada com os dados do produto e da ficha mestre.
  const autoSpec = autoProductSpec(product, masterView);
  // Fornecedores deste produto (principal primeiro) e o seletor da ficha mestre.
  const supplierRows = await productSuppliersView(product);
  // Variações do produto (ativas e desativadas; vazio antes do esquema publicado).
  const variants = await listProductVariants(product.id, {
    includeInactive: true,
  });
  const masterMissing = await productSheetMissing(product.id, masterView);
  // Campo do cadastro que também é da ficha mestre (src/lib/sheet-registration.ts):
  // a caixa fica só aqui; o aviso "faltam" da ficha leva até ele.
  const sheetField = (...keys: string[]) => ({ anchor: keys.join(" ") });
  // Os que a ficha mestre exige para ficar completa: asterisco e vermelho
  // enquanto estão vazios, como eram na ficha.
  const sheetRequired = (...keys: string[]) => ({
    anchor: keys.join(" "),
    required: true,
    requiredTitle: t("sheet.required"),
    missing: keys.some((k) => (masterMissing as readonly string[]).includes(k)),
    missingText: t("sheet.fillThis"),
  });
  // Observações: um texto só (cadastro, ficha mestre e e-commerce).
  const notesView = unifiedProductNotes(product, masterSheet);
  const masterPhotoKinds = await catalogPhotoKinds(product.id);
  const masterContainer =
    settings.containerTypes.find(
      (c) => c.code === (masterSheet?.containerType ?? "40HC"),
    ) ??
    [...settings.containerTypes].sort(
      (a, b) => b.capacityCbm - a.capacityCbm,
    )[0];
  const masterPlan = planSheet(
    {
      lots: masterSheet?.lots ?? null,
      masterCartonQty: masterView.masterCartonQty ?? null,
      cbmPerCarton: masterView.cbmPerCarton ?? null,
      productionStartAt: masterSheet?.productionStartAt ?? null,
      heightCm: masterView.heightCm ?? null,
      widthCm: masterView.widthCm ?? null,
      lengthCm: masterView.lengthCm ?? null,
    },
    masterContainer?.capacityCbm ?? null,
  );
  const attributeCheck = checkRequiredAttributes(product, line);
  const containerFits = fillOpportunities.flatMap((c) => {
    const fit = c.suggestions.find((s) => s.productId === product.id);
    return fit ? [{ ...c, fit }] : [];
  });
  const tiers = sortTiers(product.priceTiers);
  // Programação de pedido cancelado antes de o cancelamento marcá-la
  // "cancelled" aparece cancelada (o vínculo com o pedido fica).
  const scheduleStatus = (s: (typeof schedules)[number]) =>
    s.orderId && scheduleCancelledOrders.has(s.orderId)
      ? "cancelled"
      : s.status;
  // Quantidade analisada: ?qty= informado; senão a última programação; senão o MOQ.
  const lastSchedule = [...schedules]
    .filter((s) => scheduleStatus(s) !== "cancelled")
    .sort((a, b) => b.sequence - a.sequence)[0];
  const qtyParam = typeof qty === "string" ? Number(qty) : NaN;
  const analysis =
    Number.isFinite(qtyParam) && qtyParam > 0
      ? { quantity: qtyParam, source: "param" as const }
      : lastSchedule
        ? { quantity: lastSchedule.quantity, source: "schedule" as const }
        : product.moq
          ? { quantity: product.moq, source: "moq" as const }
          : null;
  const opportunity = analysis
    ? tierOpportunity(tiers, analysis.quantity, product.price)
    : null;
  const currency = product.currency ?? "USD";
  const money = (n: number) => formatMoney(n, currency, t);
  // Erros da ficha mestre (schema_outdated, pantone_too_many, not_found…) têm texto próprio.
  const sheetErrorText = (() => {
    if (typeof error !== "string" || !error) return null;
    for (const key of [`sheet.error.${error}`, `productSheet.error.${error}`]) {
      const text = t(key as Parameters<typeof t>[0]);
      if (text !== key) return text;
    }
    return null;
  })();
  const errorText =
    visionError(t, error) ?? sheetErrorText ?? catalogError(t, error);
  // Produto novo aguardando a aprovação, ou recusado (docs/NEW_PRODUCT.md):
  // o quadro da aprovação no alto e a caixa "Produto ativo" travada.
  const approval = await productApprovalView(user, product);
  const approvalNotice =
    approvalDone === "approved" ||
    approvalDone === "rejected" ||
    approvalDone === "resubmitted"
      ? approvalDone
      : null;

  return (
    <>
      <PageHeader
        title={productNameText(t, product.name)}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {product.sku ? (
              <span className="font-mono text-xs text-zinc-700">
                {product.sku}
              </span>
            ) : null}
            {line ? <Badge>{line.name}</Badge> : null}
            {/* Código do produto no Sankhya (gravado na solicitação ao
                fornecedor aprovada; docs/SUPPLIER_REQUESTS.md). */}
            <span data-product-erp-code={product.sankhyaCode ?? ""}>
              <Badge tone={product.sankhyaCode ? "info" : "neutral"}>
                {t("srProduct.erp.code")} {product.sankhyaCode ?? "—"}
              </Badge>
            </span>
            {product.source ? (
              <Badge tone={sourceTone[product.source]}>
                {t("catalog.source")}:{" "}
                {t(`catalog.source.${product.source}` as DictionaryKey)}
              </Badge>
            ) : null}
            {!product.active ? (
              <Badge tone="warning">{t("common.no")}</Badge>
            ) : null}
            {approval ? (
              <span data-product-approval-badge={approval.status}>
                <Badge
                  tone={approval.status === "pending" ? "warning" : "danger"}
                >
                  {t(
                    approval.status === "pending"
                      ? "productApproval.badge.pending"
                      : "productApproval.badge.rejected",
                  )}
                </Badge>
              </span>
            ) : null}
          </span>
        }
        actions={
          // Aguardando a aprovação: o produto ainda não está no catálogo
          // (docs/NEW_PRODUCT.md), então não há solicitação dele.
          approval ? null : (
            <LinkButton
              href={`/app/requests/new?productId=${product.id}`}
              variant="primary"
            >
              + {t("requests.new")}
            </LinkButton>
          )
        }
      />
      {saved ? <Alert tone="success">{t("catalog.saved")}</Alert> : null}
      {/* Criado pela tela Novo produto: o rascunho de lá não volta mais. */}
      {created === "1" ? (
        <>
          <ClearDraft
            userId={user.id}
            storageKey={NEW_PRODUCT_DRAFT_KEY}
            token={product.id}
          />
          <div data-product-created={approval ? "pending" : "active"}>
            <Alert tone="success">
              {/* Criado pelo administrador: já ativo, sem aprovação (D2); o
                  aviso de sempre do produto criado. */}
              {t(approval ? "newProduct.created" : "catalog.created")}
            </Alert>
          </div>
        </>
      ) : null}
      {approvalNotice ? (
        <div data-product-approval-done={approvalNotice}>
          <Alert tone={approvalNotice === "rejected" ? "warning" : "success"}>
            {t(`productApproval.done.${approvalNotice}`)}
          </Alert>
        </div>
      ) : null}
      <ActionError t={t}>{errorText}</ActionError>

      {approval ? (
        <ApprovalCard t={t} productId={product.id} approval={approval} />
      ) : null}

      {/* Abas por tema (dono, 29/11/2026): a ficha deixou de ser uma página
          só, comprida; os quadros vêm abertos. */}
      <TabBar
        ariaLabel={t("productTabs.label")}
        storageKey={`product:${product.id}`}
        tabs={[
          { id: "cadastro", label: t("productTabs.registration") },
          { id: "compra", label: t("productTabs.purchase") },
          { id: "fotos", label: t("productTabs.photos") },
          { id: "fiscal", label: t("productTabs.tax") },
          { id: "atributos", label: t("productTabs.attributes") },
          ...(registrationRequest
            ? [{ id: "sankhya", label: t("productTabs.sankhya") }]
            : []),
        ]}
      />
      <FoldMemory storageKey={`product:${product.id}`} />

      <div data-tab-panel="cadastro">
        {/* ---- Ficha (um formulário, seções em cards) ---- */}
        <div id="sheet" className="scroll-mt-4" />
        {/* Refeito quando o produto ou a ficha mudam no servidor (ex.: sugestão
          da IA aplicada, ficha mestre salva): sem isto os campos continuavam
          com o valor antigo até recarregar, e salvar desfazia o que mudou. O
          que foi digitado e não salvo volta pelo rascunho (guarda abaixo). */}
        <FormDraftGuard
          key={`guard|${productFormKey}`}
          formId="product-form"
          storageKey={`product-form:${id}`}
          userId={user.id}
          failed={typeof error === "string" && !!error}
          saved={saved === "1"}
          token={productFormKey}
          message={t("sheet.draftRestored")}
          discardLabel={t("sheet.draftDiscard")}
        />
        <form
          key={productFormKey}
          id="product-form"
          action={updateProductSheetAction}
          className="mt-4 space-y-4"
        >
          <input type="hidden" name="id" value={product.id} />
          {/* Cadastro em quadros recolhidos (linha fina; um toque abre ou fecha),
            com letra menor. Identificação e produto são um quadro só. */}
          <ProductFormCards
            t={t}
            product={product}
            lines={lines}
            seesPrice={seesPrice}
            autoSpec={autoSpec}
            specExtras={{
              capacityMl: masterView.capacityMl ?? null,
              packageType: masterView.packageType ?? null,
              powerSource: masterView.powerSource ?? null,
              powerDetail: masterView.powerDetail ?? null,
              material: product.material ?? null,
              color: product.color ?? null,
              colorPantones: product.colorPantones ?? null,
            }}
            showsLook={!looksInFeatures}
            pantones={product.colorPantones ?? masterSheet?.colorPantones ?? []}
            notesView={notesView}
            cbmComputed={cbmComputed}
            cbmShown={cbmShown}
            sheetField={sheetField}
            sheetRequired={sheetRequired}
            supplier={supplier}
            supplierControl={
              <Select
                search
                name="supplierId"
                defaultValue={product.supplierId ?? ""}
                dense
              >
                <option value="">{t("catalog.noSupplier")}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            }
            status={
              approval ? (
                // Aguardando a aprovação (ou recusado): só a aprovação ativa
                // o produto (docs/NEW_PRODUCT.md); a caixa fica travada.
                <label
                  className="inline-flex min-h-8 cursor-not-allowed items-center gap-2 text-[13px] font-medium text-zinc-500"
                  data-product-active-locked
                >
                  <input type="hidden" name="active" value="off" />
                  <input
                    type="checkbox"
                    disabled
                    defaultChecked={false}
                    className="h-4 w-4 accent-brand-600"
                  />
                  {t("catalog.active")} · {t("productApproval.activeLocked")}
                </label>
              ) : (
                <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-800">
                  <input type="hidden" name="active" value="off" />
                  <input
                    type="checkbox"
                    name="active"
                    value="on"
                    defaultChecked={product.active}
                    className="h-4 w-4 cursor-pointer accent-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  />
                  {t("catalog.active")}
                </label>
              )
            }
            sourcing={sourcing}
            features={
              // Características do Sankhya (dono, 18/12/2026): lidas na hora,
              // sem segurar o resto da ficha enquanto o Sankhya responde.
              isWellmix(user) ? (
                // Material, cor e Pantone só aqui: o "faltam" leva ao quadro.
                <div
                  className="scroll-mt-24"
                  data-field-anchor={
                    looksInFeatures
                      ? "material colorAssortment colorPantones"
                      : undefined
                  }
                >
                  <Suspense fallback={<ProductFeaturesLoading t={t} />}>
                    <ProductFeaturesCard
                      user={user}
                      product={product}
                      failed={typeof error === "string" && !!error}
                      t={t}
                    />
                  </Suspense>
                </div>
              ) : null
            }
          />

          {/* Salvar sempre à vista, numa barra fixa no pé da tela (dono,
            29/11/2026: ficava solto no meio da página). */}
          <SaveBar hint={t("productTabs.saveHint")} data-product-save-bar="">
            <SubmitButton>{t("catalog.saveSheet")}</SubmitButton>
          </SaveBar>
        </form>
      </div>

      <div data-tab-panel="compra" hidden>
        {/* ---- Fornecedores deste produto (vários; quem cota entra sozinho) ---- */}
        <FoldSection
          defaultOpen
          title={t("productSuppliers.title")}
          fold="suppliers"
          className="mt-4"
          bare
        >
          <SuppliersCard
            t={t}
            productId={product.id}
            rows={supplierRows}
            suppliers={suppliers}
            done={typeof suppliersDone === "string" ? suppliersDone : null}
            showPrice={seesPrice}
          />
        </FoldSection>

        {/* ---- Variações (modelo, tamanho, acabamento): o produto espelha a de referência ---- */}
        <FoldSection
          defaultOpen
          title={t("productVariants.title")}
          fold="variants"
          className="mt-2"
          bare
        >
          <VariantsCard
            t={t}
            productId={product.id}
            variants={variants}
            done={typeof variantsDone === "string" ? variantsDone : null}
            errorText={errorFrom === "variants" ? errorText : null}
            showPrice={seesPrice}
          />
        </FoldSection>

        {/* ---- Ficha de compra mestre: a mesma ficha do pedido; pedidos e cotações deste produto nascem dela ---- */}
        <FoldSection
          defaultOpen
          id="product-sheet"
          title={t("productSheet.title")}
          fold="sheet"
          className="mt-2"
          badge={
            masterMissing.length === 0 ? (
              <Badge tone="success">{t("productSheet.complete")}</Badge>
            ) : masterSheet ? (
              <Badge tone="warning">
                {t("productSheet.partial", { n: masterMissing.length })}
              </Badge>
            ) : (
              <Badge tone="neutral">{t("productSheet.none")}</Badge>
            )
          }
        >
          <div className="space-y-3">
            <p className="max-w-3xl text-sm leading-relaxed text-zinc-600">
              {t("productSheet.hint")}
            </p>
            {/* Foto do quadro: preenche a ficha mestre e aponta divergências. */}
            <SheetBoardReader
              showPrice={seesPrice}
              t={t}
              scope="product"
              sheetKey={product.id}
              view={await sheetReadingView(product.id, masterView)}
              canRead
              canResolve
              error={error}
              board={board}
            />
            {/* Quem fabrica este produto (cartões por fornecedor). */}
            <ProductManufacturerCards
              t={t}
              productId={product.id}
              rows={await productCards(user, product.id)}
            />
            {sheetSaved === "complete" ? (
              <Alert tone="success">{t("productSheet.saved")}</Alert>
            ) : masterMissing.length ? (
              // Cada campo que falta é clicável e leva até ele; logo depois de
              // salvar, a tela já vai para o primeiro.
              <MissingFields
                // Cada salvamento com pendência remonta o aviso e leva de novo ao campo.
                key={typeof saveToken === "string" ? saveToken : "idle"}
                {...missingFieldsView(
                  t,
                  sheetSaved === "partial"
                    ? "productSheet.savedPartial"
                    : "productSheet.missing",
                  masterMissing,
                )}
                tone={sheetSaved === "partial" ? "warning" : "neutral"}
                autoFocus={sheetSaved === "partial"}
              />
            ) : null}
            <SheetSafety
              // Refeito junto com a ficha (abaixo): devolve o digitado e não salvo.
              key={`guard|${masterFormKey}`}
              t={t}
              formId="product-sheet-form"
              storageKey={`product:${id}`}
              userId={user.id}
              // Erro que veio deste formulário (a página tem outros formulários).
              error={
                typeof error === "string" &&
                (error === "invalid_fields" || typeof sheetSaved !== "string")
                  ? error
                  : undefined
              }
              fields={invalidFields}
              saved={typeof sheetSaved === "string" && !!sheetSaved}
              token={saveToken}
            />
            <p className="text-xs text-zinc-500" data-master-photos>
              {t("productSheet.photos", { n: masterPhotoKinds.length })}
              {masterPhotoKinds.length < 5 ? (
                <>
                  {" "}
                  <TextLink href="#sheet-photos" className="font-medium">
                    {t("productSheet.photosLink")}
                  </TextLink>
                </>
              ) : null}
            </p>
            <form
              // Refeita quando a ficha ou o produto mudam no servidor (ex.: material
              // e cor da sugestão da IA): sem isto mostrava o valor antigo.
              key={masterFormKey}
              id="product-sheet-form"
              action={saveProductSheetAction}
              // Mesma grade de 2 colunas da ficha do pedido: cards pequenos lado a lado.
              className="grid gap-4 lg:grid-cols-2"
              data-sheet-sections-root
            >
              <input type="hidden" name="productId" value={product.id} />
              <PurchaseSheetFields
                t={t}
                sheet={masterView}
                plan={masterPlan}
                containerType={masterContainer.code}
                containerTypes={settings.containerTypes}
                editSupplier
                editCustoms
                lotRequired={false}
                master
                missing={masterMissing}
                photosHref="#photos"
                // Caixas repetidas ficam só no cadastro, acima.
                omitRegistration
                registrationSupplierName={
                  suppliers.find((s) => s.id === product.supplierId)?.name ??
                  null
                }
                supplierId={product.supplierId}
                ncmSuggestions={ncmChipsView(
                  t,
                  await ncmSuggestionsFor(product.id),
                )}
              />
              <p className="text-xs text-zinc-500 lg:order-7 lg:col-span-2">
                {t("productSheet.photosHint")}
              </p>
              <div className="lg:order-7 lg:col-span-2">
                <SubmitButton>{t("productSheet.save")}</SubmitButton>
              </div>
            </form>
          </div>
        </FoldSection>
      </div>

      <div data-tab-panel="fotos" hidden>
        {/* ---- Fotos e medições ---- */}
        <div className="mt-2 grid gap-2 lg:grid-cols-2 lg:items-start">
          <FoldSection defaultOpen title={t("catalog.photos")} fold="photos">
            <div id="photos" className="scroll-mt-24" />
            {/* Erro do envio de fotos aparece aqui, onde a pessoa está. */}
            {errorFrom === "photos" && errorText ? (
              <div className="mb-3">
                <ActionError t={t}>{errorText}</ActionError>
              </div>
            ) : null}
            {/* Nova foto comercial, sem pedido (dono, 22/12/2026). */}
            {isWellmix(user) ? (
              <CommercialPhotoRequestCard
                t={t}
                user={user}
                productId={product.id}
                hasCode={hasFeatureCode(product)}
              />
            ) : null}
            {/* As 5 fotos que a ficha mestre exige: o que falta, com envio direto. */}
            <SheetPhotoChecklist
              t={t}
              productId={product.id}
              photos={photos}
              canEdit
            />
            {photosByKind.length === 0 ? (
              <Empty>{t("catalog.photos.empty")}</Empty>
            ) : (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-zinc-600">
                  {t("photoRequest.origin.legend")}
                </p>
                {photosByKind.map((group) => (
                  <div key={group.kind}>
                    <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      {t(`catalog.photoKind.${group.kind}` as DictionaryKey)}
                    </h3>
                    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-5">
                      {group.items.map((photo) => (
                        <li key={photo.id} className="min-w-0 space-y-1">
                          <a
                            href={`/api/files/${photo.documentId}`}
                            target="_blank"
                            className="block"
                          >
                            <Thumb
                              photo={photo}
                              alt={
                                photo.caption ??
                                productNameText(t, product.name)
                              }
                            />
                          </a>
                          {photo.caption ? (
                            <p className="truncate text-xs text-zinc-600">
                              {photo.caption}
                            </p>
                          ) : null}
                          <div
                            className="flex flex-wrap gap-1"
                            data-photo-origin={
                              fromSankhya(photo) ? "sankhya" : "portal"
                            }
                          >
                            <Badge
                              tone={fromSankhya(photo) ? "info" : "neutral"}
                            >
                              {t(
                                fromSankhya(photo)
                                  ? "photoRequest.origin.sankhya"
                                  : "photoRequest.origin.portal",
                              )}
                            </Badge>
                            {(SHEET_PHOTO_KINDS as readonly string[]).includes(
                              photo.kind,
                            ) ? (
                              <Badge tone="success">
                                {t("photoRequest.origin.sheet")}
                              </Badge>
                            ) : null}
                          </div>
                          {photo.isPrimary ? (
                            <Badge tone="brand">
                              {t("catalog.photos.primary")}
                            </Badge>
                          ) : photo.kind === "weight_scale" ? null : (
                            // A foto na balança nunca é a capa (dono, 04/12/2026).
                            <form action={setPrimaryPhotoAction}>
                              <input
                                type="hidden"
                                name="productId"
                                value={product.id}
                              />
                              <input
                                type="hidden"
                                name="photoId"
                                value={photo.id}
                              />
                              <SubmitTextButton className="text-xs">
                                {t("catalog.photos.setPrimary")}
                              </SubmitTextButton>
                            </form>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </FoldSection>

          <FoldSection
            defaultOpen
            title={t("catalog.measurements")}
            fold="measurements"
          >
            <div id="measurements" />
            {measurements.length === 0 ? (
              <Empty>{t("catalog.measurements.empty")}</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{t("catalog.measurements.kind")}</Th>
                    <Th className="text-right">
                      {t("catalog.measurements.declared")}
                    </Th>
                    <Th className="text-right">
                      {t("catalog.measurements.measured")}
                    </Th>
                    <Th>{t("common.date")}</Th>
                    <Th>{t("catalog.measurements.by")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {measurements.map((m) => (
                    <tr key={m.id} className={rowClass}>
                      <Td>
                        {t(`catalog.measureKind.${m.kind}` as DictionaryKey)}
                        {m.note ? (
                          <span className="block text-xs text-zinc-500">
                            {m.note}
                          </span>
                        ) : null}
                      </Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">
                        {m.declaredValue !== null
                          ? `${m.declaredValue} ${m.unit}`
                          : "—"}
                      </Td>
                      <Td className="whitespace-nowrap text-right font-medium tabular-nums">
                        {m.measuredValue} {m.unit}
                        {m.photoDocumentId ? (
                          <a
                            href={`/api/files/${m.photoDocumentId}`}
                            target="_blank"
                            className={cx(linkClass, "ml-2 text-xs")}
                          >
                            📷
                          </a>
                        ) : null}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {formatDate(m.measuredAt, t)}
                      </Td>
                      <Td>{userName(m.measuredByUserId)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <form
              action={addProductMeasurementAction}
              className="@container mt-3 space-y-2 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3"
            >
              <input type="hidden" name="productId" value={product.id} />
              <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
                <Field label={t("catalog.measurements.kind")}>
                  <Select name="kind" defaultValue="weight_net" dense>
                    {MEASUREMENT_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {t(`catalog.measureKind.${k}` as DictionaryKey)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t("catalog.measurements.unit")}>
                  <Input
                    name="unit"
                    required
                    defaultValue="kg"
                    placeholder={t("ph.measure.unit")}
                    dense
                  />
                </Field>
                <Field label={t("catalog.measurements.declared")}>
                  <NumberInput name="declaredValue" />
                </Field>
                <Field label={t("catalog.measurements.measured")}>
                  <NumberInput name="measuredValue" required />
                </Field>
                <div className="col-span-2 @lg:col-span-4">
                  <Field label={t("common.note")}>
                    <Input name="note" maxLength={500} dense />
                  </Field>
                </div>
              </div>
              <PhotoInput
                name="photo"
                multiple={false}
                label={t("catalog.measurements.photo")}
              />
              <SubmitButton variant="secondary" className="w-full sm:w-auto">
                {t("catalog.measurements.add")}
              </SubmitButton>
            </form>
          </FoldSection>
        </div>

        {/* A programação de compra saiu do cadastro (dono, 11/11/2026): é da
          operação de um produto já comprado, não do cadastro. As programações
          gravadas continuam no banco. */}
      </div>

      {/* Mesmo tema da aba "Compra e fornecedores" (segundo painel dela). */}
      <div data-tab-panel="compra" hidden>
        {/* Factories autorizadas para o produto (dono, 04/12/2026;
            docs/SUPPLIER_PRIMACY.md): só elas recebem convite de cotação. */}
        {factoryAuth ? (
          <div className="mt-2">
            <ProductFactoryAuthorization
              productId={product.id}
              authorized={factoryAuth.authorized}
              factories={factoryAuth.factories}
              canEdit={factoryAuth.canEdit}
              t={t}
            />
          </div>
        ) : null}
        {/* ---- Oportunidade de compra (faixas + container); preço FOB é interno ---- */}
        {seesPrice ? (
          <FoldSection
            defaultOpen
            title={t("catalog.opp.title")}
            fold="opportunity"
            className="mt-2"
          >
            <div id="opportunity" className="scroll-mt-4" />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {t("catalog.opp.tiers")}
                </h3>
                {tiers.length === 0 ? (
                  <Empty>{t("catalog.opp.tiers.empty")}</Empty>
                ) : (
                  <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80 text-[13px]">
                    {tiers.map((tier) => (
                      <li
                        key={tier.minQty}
                        className="flex items-center justify-between gap-3 px-3 py-1.5"
                      >
                        <span className="text-zinc-700">
                          {t("catalog.opp.from")}{" "}
                          <span className="font-semibold tabular-nums text-zinc-900">
                            {tier.minQty}
                          </span>
                        </span>
                        <span className="font-semibold tabular-nums text-zinc-900">
                          {money(tier.price)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <form
                  action={saveProductPriceTiersAction}
                  className="space-y-2 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3"
                >
                  <input type="hidden" name="productId" value={product.id} />
                  {analysis?.source === "param" ? (
                    <input type="hidden" name="qty" value={analysis.quantity} />
                  ) : null}
                  <Field
                    label={t("catalog.opp.tiers")}
                    hint={t("catalog.opp.tiersHint")}
                  >
                    <Textarea
                      name="tiers"
                      rows={3}
                      placeholder={"500;9.50\n1000;8.90"}
                      defaultValue={formatPriceTiers(tiers)}
                      dense
                      className={"min-h-0 max-w-56 font-mono"}
                    />
                  </Field>
                  <SubmitButton
                    variant="secondary"
                    className="w-full sm:w-auto"
                    pendingText="…"
                  >
                    {t("catalog.opp.saveTiers")}
                  </SubmitButton>
                </form>
              </div>

              <div className="min-w-0 space-y-2">
                {/* Quantidade (campo curto) com o botão ao lado. */}
                <form
                  method="get"
                  action={`/app/products/${product.id}#opportunity`}
                  className="flex flex-wrap items-start gap-2"
                >
                  <div className="w-44">
                    <Field
                      label={t("catalog.opp.quantity")}
                      hint={
                        analysis
                          ? t(
                              `catalog.opp.quantitySource.${analysis.source}` as DictionaryKey,
                            )
                          : undefined
                      }
                    >
                      <Input
                        name="qty"
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        defaultValue={analysis?.quantity ?? ""}
                        dense
                      />
                    </Field>
                  </div>
                  <SubmitButton
                    type="submit"
                    variant="secondary"
                    className="mt-6"
                  >
                    {t("catalog.opp.analyze")}
                  </SubmitButton>
                </form>
                {tiers.length === 0 ? (
                  <p className="text-sm text-zinc-600">
                    {t("catalog.opp.tiers.empty")}
                  </p>
                ) : !analysis ? (
                  <p className="text-sm text-zinc-600">
                    {t("catalog.opp.noQuantity")}
                  </p>
                ) : opportunity ? (
                  <div className="space-y-2 rounded-lg border border-brand-200 bg-brand-50/60 p-3">
                    <DescriptionList
                      items={[
                        [
                          t("catalog.opp.today"),
                          `${opportunity.quantity} × ${money(opportunity.currentUnitPrice)} = ${money(opportunity.currentTotal)}`,
                        ],
                        [
                          t("catalog.opp.nextTier"),
                          `${opportunity.nextTier.minQty} × ${money(opportunity.nextTier.price)} = ${money(opportunity.nextTotal)}`,
                        ],
                        [
                          t("catalog.opp.extraUnits"),
                          `${opportunity.extraQuantity}${
                            boxesForQuantity(product, opportunity.extraQuantity)
                              ? ` (${boxesForQuantity(product, opportunity.extraQuantity)} ${t("catalog.opp.boxes")})`
                              : ""
                          }`,
                        ],
                        [
                          t("catalog.opp.unitSaving"),
                          `${money(opportunity.unitSaving)} (${opportunity.unitSavingPercent.toLocaleString(t.intl, { maximumFractionDigits: 1 })}%)`,
                        ],
                        [
                          t("catalog.opp.totalDifference"),
                          `${opportunity.totalDifference > 0 ? "+" : ""}${money(opportunity.totalDifference)}`,
                        ],
                        [
                          t("catalog.opp.marginal"),
                          money(opportunity.marginalUnitCost),
                        ],
                      ]}
                    />
                    <p className="break-words border-t border-brand-200/70 pt-2 font-mono text-xs text-zinc-700">
                      {t("catalog.opp.formula")}: {opportunity.formula}
                    </p>
                    <p className="text-xs text-brand-800/80">
                      {t("catalog.opp.deterministic")}
                    </p>
                  </div>
                ) : (
                  <Alert tone="neutral">{t("catalog.opp.none")}</Alert>
                )}
                <p className="text-xs text-zinc-500">
                  {t("catalog.opp.internal")}
                </p>
              </div>
            </div>

            {containerFits.length > 0 ? (
              <div className="mt-3 border-t border-zinc-100 pt-3">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {t("catalog.opp.container.title")}
                </h3>
                <ul className="space-y-1.5 text-sm">
                  {containerFits.map((c) => (
                    <li
                      key={c.containerId}
                      className="flex flex-wrap items-center gap-x-2 gap-y-1"
                    >
                      <TextLink
                        href={`/app/containers/${c.containerId}`}
                        className="font-mono font-semibold text-zinc-900 no-underline hover:underline"
                      >
                        {c.containerCode}
                      </TextLink>
                      {c.customer ? (
                        <span className="text-zinc-500">· {c.customer}</span>
                      ) : null}
                      <span className="text-zinc-800">
                        {t("catalog.opp.container.line", {
                          boxes: c.fit.boxes,
                          units: c.fit.units ?? "—",
                          cbm: c.remainingCbm.toLocaleString(t.intl, {
                            maximumFractionDigits: 2,
                          }),
                        })}
                      </span>
                      <OpenLink
                        href={`/app/containers/${c.containerId}`}
                        label={t("catalog.opp.container.open")}
                      />
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-zinc-500">
                  {t("catalog.opp.container.formula")} ·{" "}
                  {t("catalog.opp.deterministic")}
                </p>
              </div>
            ) : null}
          </FoldSection>
        ) : null}
      </div>

      <div data-tab-panel="fiscal" hidden>
        {/* ---- NCM e certificações lado a lado (o que a linha exige para importar) ---- */}
        <div className="mt-2 grid gap-2 lg:grid-cols-2 lg:items-start">
          {/* ---- Segunda Onda: classificação fiscal (NCM) ---- */}
          <FoldSection defaultOpen title={t("catalog.tax.title")} fold="tax">
            <TaxSection
              product={product}
              rows={taxRows}
              users={users}
              user={user}
              t={t}
              back="sheet"
            />
          </FoldSection>
          {/* ---- Certificações e compliance ---- */}
          <FoldSection
            defaultOpen
            title={t("catalog.cert.title")}
            fold="certifications"
          >
            <CertificationsSection
              entity="product"
              entityId={product.id}
              certs={certs}
              check={compliance}
              suggestedKinds={compliance.required}
              users={users}
              user={user}
              t={t}
              warningDays={settings.certificationExpiryWarningDays}
            />
          </FoldSection>
        </div>
      </div>

      <div data-tab-panel="atributos" hidden>
        {/* ---- Atributos da linha (a "Sugestão por foto (IA)" saiu desta tela;
          dono, 29/11/2026) ---- */}
        <div className="mt-2">
          {/* ---- Visão de Produto: atributos exigidos pela linha (determinístico) ---- */}
          <FoldSection
            defaultOpen
            title={t("vision.attrs.title")}
            fold="attributes"
          >
            <div id="attributes" className="scroll-mt-4" />
            <p className="mb-2 text-sm text-zinc-600">
              {t("vision.attrs.hint")}
            </p>
            {attributeCheck.required.length === 0 ? (
              <p className="text-sm text-zinc-500">{t("vision.attrs.none")}</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    {t("vision.attrs.present")} ({attributeCheck.present.length}
                    )
                  </h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {attributeCheck.present.map((a) => (
                      <li key={a}>
                        <Badge tone="success">✓ {a}</Badge>
                      </li>
                    ))}
                    {attributeCheck.present.length === 0 ? (
                      <li className="text-xs text-zinc-500">—</li>
                    ) : null}
                  </ul>
                </div>
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-red-700">
                    {t("vision.attrs.missing")} ({attributeCheck.missing.length}
                    )
                  </h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {attributeCheck.missing.map((a) => (
                      <li key={a}>
                        <Badge tone="danger">✗ {a}</Badge>
                      </li>
                    ))}
                    {attributeCheck.missing.length === 0 ? (
                      <li className="text-xs text-zinc-500">—</li>
                    ) : null}
                  </ul>
                  {attributeCheck.missing.length > 0 ? (
                    <a
                      href="#sheet"
                      className={cx(linkClass, "mt-2 inline-block text-xs")}
                    >
                      {t("vision.attrs.fill")}
                    </a>
                  ) : null}
                </div>
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700">
                    {t("vision.attrs.manual")} ({attributeCheck.manual.length})
                  </h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {attributeCheck.manual.map((a) => (
                      <li key={a}>
                        <Badge tone="warning">? {a}</Badge>
                      </li>
                    ))}
                    {attributeCheck.manual.length === 0 ? (
                      <li className="text-xs text-zinc-500">—</li>
                    ) : null}
                  </ul>
                  {attributeCheck.manual.length > 0 ? (
                    <p className="mt-2 text-xs text-zinc-500">
                      {t("vision.attrs.manualHint")}
                    </p>
                  ) : null}
                </div>
              </div>
            )}
            {attributeCheck.required.length > 0 &&
            attributeCheck.missing.length === 0 &&
            attributeCheck.manual.length === 0 ? (
              <p className="mt-2 text-xs text-emerald-700">
                {t("vision.attrs.allPresent")}
              </p>
            ) : null}
          </FoldSection>
        </div>

        {/* ---- Ciclo contínuo do produto ---- */}
        {cycle ? (
          <FoldSection
            defaultOpen
            title={t("vision.cycle.title")}
            fold="cycle"
            className="mt-2"
          >
            <CycleCard
              cycle={cycle}
              productId={product.id}
              t={t}
              linkAccess={entityLinkAccess(user)}
            />
          </FoldSection>
        ) : null}
      </div>

      {registrationRequest ? (
        <div data-tab-panel="sankhya" hidden className="mt-3">
          <SankhyaRegistration
            request={registrationRequest}
            sankhyaCode={product.sankhyaCode ?? null}
            sku={product.sku ?? null}
            canOpen={canOpen(user, "productRegistration")}
            t={t}
          />
        </div>
      ) : null}
    </>
  );
}
