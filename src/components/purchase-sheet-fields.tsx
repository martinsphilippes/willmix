import type { PurchaseSheet, RequestSchedule } from "@/lib/db";
import {
  SHEET_CURRENCIES,
  SHEET_INCOTERMS,
  SHEET_POWER_SOURCES,
} from "@/lib/db/schema";
import type { SheetPlan } from "@/lib/services/purchase-sheet-calc";
import type { SheetRecords } from "@/lib/services/sheet-records";
import type { NcmChipView } from "@/lib/services/ncm-suggestions";
import { NcmSuggestions } from "./ncm-suggestions";
import Link from "next/link";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Translate } from "@/i18n";
import {
  Card,
  FieldRow,
  cx,
  fieldRowWidth,
  inputDenseClass,
} from "@/components/ui";
import { MoneyInput } from "./money-input";
import { PantonePicker } from "./pantone-picker";
import { SheetSchedule } from "./sheet-schedule";
import { BoxCbmHint, BoxCbmInput } from "./box-cbm-field";
import {
  CartonSizeWarning,
  InnerQtyHints,
  PackageTypeHints,
} from "./carton-hints";
import {
  cartonSizeTexts,
  innerQtyTexts,
  packageTypeTexts,
} from "./carton-texts";
import { MAX_PANTONE_PER_SHEET } from "@/lib/pantone";
import { SupplierPicker, type SupplierOption } from "./supplier-picker";
import { SheetSectionsNav } from "./sheet-sections";
import { REGISTRATION_SHEET_FIELDS } from "@/lib/sheet-registration";
import {
  initialSheetSection,
  sheetSectionsView,
  type SheetSectionKey,
} from "./sheet-sections-view";
import { SearchSelect } from "./search-select";

/*
 * Campos da ficha de compra (planilha COMPRAS), usados dentro de um <form>:
 * na Preparação do pedido e na resposta da RFQ pelo fornecedor. Peças, CBM,
 * containers e datas vêm calculados do servidor (`plan`).
 *
 * Formulário denso: um campo abaixo do outro, rótulo à esquerda, caixa do
 * tamanho do que se digita (FieldRow + inputDenseClass); os lotes da
 * programação formam uma tabela compacta.
 */
export function PurchaseSheetFields({
  t,
  sheet,
  plan,
  containerType,
  containerTypes,
  productionStart = null,
  editSupplier,
  editCustoms,
  lotRequired = true,
  requestSchedule = null,
  requestUnit = "un",
  master = false,
  hideSchedule = false,
  records = null,
  ncmSuggestions = [],
  supplierOptions = null,
  supplierId = null,
  missing = [],
  sectionsMissing = missing,
  photosHref,
  audience = "wellmix",
  orderQuantity = null,
  targetQuantity = null,
  ncmRates = null,
  ncmHelpLink = null,
  omitRegistration = false,
  omitCapacity = false,
  showPrice = true,
  registrationSupplierName = null,
}: {
  t: Translate;
  sheet: Partial<PurchaseSheet>;
  plan: SheetPlan;
  containerType: string | null;
  containerTypes: Array<{ code: string; capacityCbm: number }>;
  /** Pedido: início da produção automático (contrato assinado + Configurações). */
  productionStart?: { auto: boolean; days: number; at: string | null } | null;
  editSupplier: boolean;
  editCustoms: boolean;
  /** Lote 1 obrigatório (Preparação); na cotação os lotes são opcionais. */
  lotRequired?: boolean;
  /** Programação de entregas pedida pelo cliente na solicitação (referência por programação). */
  requestSchedule?: RequestSchedule | null;
  /** Unidade da solicitação (para "Pedido do cliente: 1.000 un"). */
  requestUnit?: string;
  /** Ficha mestre do produto: sem início de produção nem programações (são de cada compra). */
  master?: boolean;
  /**
   * Cotação: sem o bloco "Programação de compra" (é do pedido). O que já
   * estava gravado nele fica como está: o formulário não o envia.
   */
  hideSchedule?: boolean;
  /** Bloco Fornecedor vem dos cadastros: o que falta neles e os atalhos para completar. */
  records?: SheetRecords | null;
  /** Sugestões de NCM (cadastro do produto, classificações, tabela) para quem edita a alfândega. */
  ncmSuggestions?: NcmChipView[];
  /** Ficha mestre: o nome do fornecedor é escolhido entre os cadastrados. */
  supplierOptions?: SupplierOption[] | null;
  /** Fornecedor principal do produto (seleção inicial do seletor). */
  supplierId?: string | null;
  /** Campos obrigatórios ainda vazios: ficam em vermelho e o aviso leva até eles. */
  missing?: readonly string[];
  /**
   * O que falta na tabela de blocos (uma linha por bloco, no alto da ficha).
   * Por padrão é `missing`; quem só lê a ficha vê o estado real dos blocos
   * sem os campos em vermelho.
   */
  sectionsMissing?: readonly string[];
  /** Fotos fora da ficha (cadastro do produto): a linha "Fotos" leva até lá. */
  photosHref?: string;
  /**
   * Quem está preenchendo. Fornecedor: só o que é dele (sem Despachante nem
   * E-commerce, que são da Wellmix; o container do cálculo é escolha da
   * Wellmix e fica só para ver). Certificadora (OCP): só leitura, todos os
   * blocos abertos de uma vez e sem o bloco Preço nem a média do despachante.
   */
  audience?: "wellmix" | "supplier" | "certifier";
  /** Alíquotas da tabela pelo NCM da ficha ("II 20% · IPI 0%"): valem com II/IPI vazios. */
  ncmRates?: string | null;
  /** Sem NCM nem sugestão: onde a IA sugere (card de NCM da solicitação). */
  ncmHelpLink?: string | null;
  /**
   * Tela do produto: os campos que também existem no cadastro ficam só lá
   * (src/lib/sheet-registration.ts). A ficha não os mostra nem envia; o
   * servidor trata campo ausente como "não mexe".
   */
  omitRegistration?: boolean;
  /** A capacidade fica em Características, que grava no Sankhya. */
  omitCapacity?: boolean;
  /**
   * Preço de compra (moeda e preço por peça): só para quem vê
   * (`canSeeOrderPurchasePrice`; dono, 15/11/2026, docs/LINHA_DE_VISAO.md).
   * Sem ele, os dois campos não vão à tela nem ao envio.
   */
  showPrice?: boolean;
  /** Fornecedor principal escolhido no cadastro (só para dizer de quem é o bloco). */
  registrationSupplierName?: string | null;
  /**
   * Quantidade pedida hoje (item do pedido ou solicitação), sempre que houver:
   * dá o total de caixas do atalho "Gerar programação" (÷ peças por caixa).
   */
  targetQuantity?: { quantity: number; unit: string } | null;
  /** Quantidade do pedido hoje e o que acontece com ela quando as caixas mudam. */
  orderQuantity?: {
    current: number;
    unit: string;
    mode: "order" | "paid" | "quote" | "quoteDraft" | "readonly";
  } | null;
}) {
  const dateValue = (v: string | null | undefined) => (v ? v.slice(0, 10) : "");
  const numValue = (v: number | null | undefined) =>
    v === null || v === undefined ? "" : String(v);
  const sup = !editSupplier;
  const lots = plan.lots;
  const view = { containerType, containerTypes, productionStart };
  const access = { editCustoms };
  const required = t("sheet.required");
  const F = SheetField;
  // Tabela de blocos no alto: o servidor já abre só o primeiro bloco com
  // pendência (os outros nascem escondidos); a tabela troca o bloco aberto e
  // tem o "Mostrar tudo". Os blocos são os `[data-sheet-section]` da grade.
  const supplierOnly = audience === "supplier";
  const certifier = audience === "certifier";
  // Campo que nesta tela é do cadastro do produto não aparece na ficha.
  const exclude: readonly string[] = omitRegistration
    ? REGISTRATION_SHEET_FIELDS
    : [];
  const own = (key: string) => !exclude.includes(key);
  // Programação de compra: quem faz é a Wellmix; o fornecedor não a vê
  // (a ficha mestre do produto continua como era).
  // Tela do produto: a programação é da operação (pedido), não do cadastro.
  const noSchedule =
    hideSchedule || (supplierOnly && !master) || omitRegistration;
  const nav = sheetSectionsView(t, sectionsMissing, {
    master,
    photosHref,
    exclude,
    omit: [
      ...(supplierOnly ? (["customs", "ecommerce"] as const) : []),
      ...(noSchedule ? (["schedule"] as const) : []),
    ],
  });
  const open = initialSheetSection(sectionsMissing, { photosHref, exclude });
  const Section = SheetSection;
  return (
    <>
      {/* Quem só lê para certificar vê a ficha inteira de uma vez (sem a
          tabela de blocos, que serve a quem preenche). */}
      {certifier ? null : (
        <div className="min-w-0 lg:col-span-2">
          <SheetSectionsNav
            sections={nav.sections}
            labels={nav.labels}
            initial={open}
          />
        </div>
      )}
      {/* Fornecedor e Produto lado a lado: primeiro quem vende, depois o que se compra.
          Na ficha do pedido/cotação a página é uma grade de 2 colunas (o <form> é
          display: contents): daí as classes de ordem e de largura dos blocos. */}
      <Section open={open} all={certifier} k="supplier" order="lg:order-1">
        <Card title={t("sheet.section.supplier")} dense>
          {!own("supplierName") ? (
            // Fornecedor escolhido no cadastro: aqui só se diz de quem é o
            // bloco. O id vai escondido, para o que for digitado em local,
            // loja e telefone completar o cadastro dele, como antes.
            <p
              className="mb-3 text-xs text-zinc-600"
              data-sheet-registration-supplier={supplierId ?? ""}
            >
              {supplierId ? (
                <input type="hidden" name="supplierId" value={supplierId} />
              ) : null}
              {registrationSupplierName
                ? t("productSheet.supplierFromRegistration", {
                    name: registrationSupplierName,
                  })
                : t("productSheet.supplierMissing")}{" "}
              <a
                href="#product-form"
                className="font-medium text-brand-700 underline-offset-2 hover:underline"
              >
                {t("productSheet.supplierChange")}
              </a>
            </p>
          ) : null}
          <Rows>
            <F t={t} m={missing} k="sheetDate" size="sm">
              <input
                type="date"
                name="sheetDate"
                defaultValue={dateValue(sheet.sheetDate)}
                disabled={sup}
                className={inputDenseClass}
              />
            </F>
            <F t={t} m={missing} k="location" size="md">
              <input
                name="location"
                maxLength={80}
                placeholder={t("ph.sheet.location")}
                defaultValue={sheet.location ?? ""}
                disabled={sup}
                className={inputDenseClass}
              />
            </F>
            {!own("supplierName") ? null : master && supplierOptions && !sup ? (
              <F
                t={t}
                m={missing}
                k="supplierName"
                size="lg"
                req
                hint={t("supplierPick.hint")}
              >
                <SupplierPicker
                  options={supplierOptions}
                  initialId={supplierId}
                  initialName={sheet.supplierName ?? null}
                  labels={{
                    placeholder: t("supplierPick.placeholder"),
                    linked: t("supplierPick.linked"),
                    others: t("supplierPick.others"),
                    legacy: t("supplierPick.legacy"),
                  }}
                  className={inputDenseClass}
                />
              </F>
            ) : (
              <F t={t} m={missing} k="supplierName" size="lg" req>
                <input
                  name="supplierName"
                  maxLength={160}
                  defaultValue={sheet.supplierName ?? ""}
                  disabled={sup}
                  className={inputDenseClass}
                />
              </F>
            )}
            <F t={t} m={missing} k="supplierStore" size="sm">
              <input
                name="supplierStore"
                maxLength={60}
                placeholder={t("ph.sheet.supplierStore")}
                defaultValue={sheet.supplierStore ?? ""}
                disabled={sup}
                className={inputDenseClass}
              />
            </F>
            <F t={t} m={missing} k="supplierPhone" size="md">
              <input
                name="supplierPhone"
                type="tel"
                maxLength={40}
                defaultValue={sheet.supplierPhone ?? ""}
                disabled={sup}
                className={inputDenseClass}
              />
            </F>
            {own("factoryItemCode") ? (
              <F t={t} m={missing} k="factoryItemCode" size="md">
                <input
                  name="factoryItemCode"
                  maxLength={60}
                  defaultValue={sheet.factoryItemCode ?? ""}
                  disabled={sup}
                  className={inputDenseClass}
                />
              </F>
            ) : null}
          </Rows>
          {records ? (
            <div
              className="mt-3 space-y-1 text-xs text-zinc-500"
              data-sheet-records={
                records.missing.length ? "missing" : "complete"
              }
            >
              <p>
                {t(
                  editSupplier
                    ? "sheet.records.hint"
                    : "sheet.records.hintReadOnly",
                )}
              </p>
              {records.missing.length ? (
                <p className="text-amber-800">
                  {t("sheet.records.missing", {
                    fields: records.missing
                      .map((k) => t(`sheet.field.${k}` as DictionaryKey))
                      .join(", "),
                  })}
                </p>
              ) : (
                <p className="text-emerald-800">
                  {t(
                    records.productApplies
                      ? "sheet.records.complete"
                      : "sheet.records.supplierComplete",
                  )}
                </p>
              )}
              {records.canEdit ? (
                <p className="flex flex-wrap gap-x-3 gap-y-1">
                  {records.supplierId &&
                  records.missing.some((k) => k !== "factoryItemCode") ? (
                    <Link
                      href={`/app/parties/${records.supplierId}`}
                      className="font-medium text-brand-700 underline-offset-2 hover:underline"
                      data-records-edit-supplier
                    >
                      {t("sheet.records.editSupplier")}
                    </Link>
                  ) : null}
                  {records.productId &&
                  records.productApplies &&
                  records.missing.includes("factoryItemCode") ? (
                    <Link
                      href={`/app/products/${records.productId}`}
                      className="font-medium text-brand-700 underline-offset-2 hover:underline"
                      data-records-edit-product
                    >
                      {t("sheet.records.editProduct")}
                    </Link>
                  ) : null}
                </p>
              ) : null}
            </div>
          ) : null}
        </Card>
      </Section>
      <Section open={open} all={certifier} k="product" order="lg:order-1">
        <Card title={t("sheet.section.product")} dense>
          <Rows>
            {own("netWeightPcKg") ? (
              <F t={t} m={missing} k="netWeightPcKg" size="xs" req>
                <Num
                  name="netWeightPcKg"
                  value={numValue(sheet.netWeightPcKg)}
                  disabled={sup}
                />
              </F>
            ) : null}
            {own("grossWeightPcKg") ? (
              <F t={t} m={missing} k="grossWeightPcKg" size="xs" req>
                <Num
                  name="grossWeightPcKg"
                  value={numValue(sheet.grossWeightPcKg)}
                  disabled={sup}
                />
              </F>
            ) : null}
            <F t={t} m={missing} k="averageWeightPcKg" size="xs">
              <Num
                name="averageWeightPcKg"
                value={numValue(sheet.averageWeightPcKg ?? null)}
                disabled={sup}
              />
            </F>
            {omitCapacity ? null : (
              <F t={t} m={missing} k="capacityMl" size="xs">
                <Num
                  name="capacityMl"
                  value={numValue(sheet.capacityMl)}
                  disabled={sup}
                />
              </F>
            )}
            {own("colorAssortment") ? (
              <>
                <FieldRow
                  label={t("pantone.label")}
                  size="full"
                  hint={t("pantone.hint")}
                >
                  <PantonePicker
                    name="colorPantones"
                    initial={sheet.colorPantones ?? []}
                    disabled={sup}
                    max={MAX_PANTONE_PER_SHEET}
                    syncName="colorAssortment"
                    syncMax={200}
                    labels={{
                      search: t("pantone.search"),
                      scaleAll: t("pantone.scale.all"),
                      scales: {
                        C: t("pantone.scale.C"),
                        U: t("pantone.scale.U"),
                        M: t("pantone.scale.M"),
                        P: t("pantone.scale.P"),
                        TCX: t("pantone.scale.TCX"),
                      },
                      loading: t("pantone.loading"),
                      none: t("pantone.none"),
                      more: t("pantone.more"),
                      remove: t("pantone.remove"),
                      max: t("pantone.max"),
                      empty: t("pantone.empty"),
                    }}
                  />
                </FieldRow>
                {/* Cor depois do Pantone: as cores escolhidas já entram no texto. */}
                <F t={t} m={missing} k="colorAssortment" size="lg" req>
                  <input
                    name="colorAssortment"
                    maxLength={200}
                    placeholder={t("ph.sheet.colorAssortment")}
                    defaultValue={sheet.colorAssortment ?? ""}
                    disabled={sup}
                    className={inputDenseClass}
                  />
                </F>
                <F t={t} m={missing} k="material" size="lg" req>
                  <input
                    name="material"
                    maxLength={200}
                    placeholder={t("ph.sheet.material")}
                    defaultValue={sheet.material ?? ""}
                    disabled={sup}
                    className={inputDenseClass}
                  />
                </F>
              </>
            ) : null}
            <F t={t} m={missing} k="powerSource" size="sm">
              <select
                name="powerSource"
                defaultValue={sheet.powerSource ?? ""}
                disabled={sup}
                className={inputDenseClass}
              >
                <option value="">—</option>
                {SHEET_POWER_SOURCES.map((v) => (
                  <option key={v} value={v}>
                    {t(`sheet.power.${v}` as DictionaryKey)}
                  </option>
                ))}
              </select>
            </F>
            <F t={t} m={missing} k="powerDetail" size="md">
              <input
                name="powerDetail"
                maxLength={60}
                placeholder={t("ph.sheet.powerDetail")}
                defaultValue={sheet.powerDetail ?? ""}
                disabled={sup}
                className={inputDenseClass}
              />
            </F>
          </Rows>
        </Card>
      </Section>

      {/* Caixa e embalagem à esquerda, preço e condições à direita. */}
      <Section open={open} all={certifier} k="carton" order="lg:order-2">
        <Card title={t("sheet.section.carton")} dense>
          <Rows>
            {own("masterCartonQty") ? (
              <>
                <F t={t} m={missing} k="masterCartonQty" size="xs" req>
                  <Num
                    name="masterCartonQty"
                    value={numValue(sheet.masterCartonQty)}
                    disabled={sup}
                    int
                  />
                </F>
                {/* Opções que fecham a master, "Sem caixa inner" (0) e a conferência. */}
                <F
                  t={t}
                  m={missing}
                  k="innerQty"
                  size="xs"
                  hint={
                    <InnerQtyHints
                      masterName="masterCartonQty"
                      innerName="innerQty"
                      initialMaster={sheet.masterCartonQty ?? null}
                      initialInner={sheet.innerQty ?? null}
                      disabled={sup}
                      intl={t.intl}
                      texts={innerQtyTexts(t)}
                    />
                  }
                >
                  <Num
                    name="innerQty"
                    value={numValue(sheet.innerQty)}
                    disabled={sup}
                    int
                  />
                </F>
              </>
            ) : null}
            {/* Tipos comuns em um toque; aviso se o texto for uma cor. */}
            <F
              t={t}
              m={missing}
              k="packageType"
              size="md"
              req
              hint={
                <PackageTypeHints
                  name="packageType"
                  initial={sheet.packageType ?? null}
                  disabled={sup}
                  texts={packageTypeTexts(t)}
                />
              }
            >
              <input
                name="packageType"
                maxLength={120}
                placeholder={t("ph.sheet.packageType")}
                defaultValue={sheet.packageType ?? ""}
                disabled={sup}
                className={inputDenseClass}
              />
            </F>
            {own("cbmPerCarton") ? (
              <>
                {/* Altura × Largura × Comprimento numa linha só. */}
                <FieldRow
                  label={t("sheet.field.size")}
                  required
                  requiredTitle={required}
                  size="full"
                  hint={
                    <CartonSizeWarning
                      sideNames={["heightCm", "widthCm", "lengthCm"]}
                      cbmName="cbmPerCarton"
                      initialSides={[
                        sheet.heightCm,
                        sheet.widthCm,
                        sheet.lengthCm,
                      ]}
                      initialCbm={sheet.cbmPerCarton ?? null}
                      containerName="containerType"
                      initialContainer={view.containerType}
                      containers={view.containerTypes}
                      intl={t.intl}
                      texts={cartonSizeTexts(t)}
                    />
                  }
                  anchor="heightCm widthCm lengthCm"
                  missing={["heightCm", "widthCm", "lengthCm"].some((k) =>
                    missing.includes(k),
                  )}
                  missingText={t("sheet.fillThis")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        ["heightCm", sheet.heightCm],
                        ["widthCm", sheet.widthCm],
                        ["lengthCm", sheet.lengthCm],
                      ] as const
                    ).map(([name, value], i) => (
                      <label key={name} className="flex items-center gap-1.5">
                        {i > 0 ? (
                          <span aria-hidden className="text-xs text-zinc-400">
                            ×
                          </span>
                        ) : null}
                        <span className="text-xs text-zinc-600">
                          {t(`sheet.field.${name}` as DictionaryKey)}
                        </span>
                        <Num
                          name={name}
                          value={numValue(value)}
                          disabled={sup}
                          className="w-20"
                        />
                      </label>
                    ))}
                  </div>
                </FieldRow>
                {/* CBM da caixa: calculado pelas medidas acima (C × L × A), como o
                servidor grava; sem as três medidas, digita-se. */}
                <F
                  t={t}
                  m={missing}
                  k="cbmPerCarton"
                  size="xs"
                  req
                  hint={
                    <BoxCbmHint
                      initialCbm={plan.cbmFromSize}
                      stored={sheet.cbmPerCarton ?? null}
                      disabled={sup}
                      texts={{
                        auto: t("sheet.cbmAuto"),
                        manual: t("sheet.cbmManual"),
                        willUpdate: t("sheet.cbmWillUpdate"),
                        fromSize: t("sheet.cbmFromSize"),
                      }}
                    />
                  }
                >
                  <BoxCbmInput
                    name="cbmPerCarton"
                    defaultValue={numValue(sheet.cbmPerCarton)}
                    initialCbm={plan.cbmFromSize}
                    disabled={sup}
                  />
                </F>
              </>
            ) : null}
          </Rows>
        </Card>
      </Section>
      {
        <Section open={open} all={certifier} k="price" order="lg:order-2">
          <Card title={t("sheet.section.price")} dense>
            <Rows>
              <F t={t} m={missing} k="incoterm" size="xs" req>
                <select
                  name="incoterm"
                  defaultValue={sheet.incoterm ?? ""}
                  disabled={sup}
                  className={inputDenseClass}
                >
                  <option value="">—</option>
                  {SHEET_INCOTERMS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </F>
              {own("price") ? (
                <>
                  {showPrice ? (
                    <>
                      <F t={t} m={missing} k="currency" size="sm" req>
                        <select
                          name="currency"
                          defaultValue={sheet.currency ?? ""}
                          disabled={sup}
                          className={inputDenseClass}
                        >
                          <option value="">—</option>
                          {SHEET_CURRENCIES.map((v) => (
                            <option key={v} value={v}>
                              {t(`currency.name.${v}` as DictionaryKey)}
                            </option>
                          ))}
                        </select>
                      </F>
                      <F t={t} m={missing} k="price" size="sm" req>
                        <MoneyInput
                          locale={t.intl}
                          name="price"
                          watchField="currency"
                          defaultAmount={numValue(sheet.price) || null}
                          disabled={sup}
                          decimals={4}
                          size="sm"
                        />
                      </F>
                    </>
                  ) : null}
                  <F t={t} m={missing} k="moq" size="xs" req>
                    <Num
                      name="moq"
                      value={numValue(sheet.moq)}
                      disabled={sup}
                      int
                    />
                  </F>
                </>
              ) : null}
            </Rows>
          </Card>
        </Section>
      }

      {noSchedule ? null : (
        <Section open={open} all={certifier} k="schedule" order="lg:order-3">
          <Card title={t("sheet.section.schedule")} dense>
            <Rows>
              {!master ? (
                <F t={t} m={missing} k="productionStartAt" size="sm">
                  {/* Automático: contrato assinado + prazo das Configurações.
                      Desabilitado: não vai no envio; a programação lê o valor. */}
                  <input
                    type="date"
                    name="productionStartAt"
                    defaultValue={dateValue(sheet.productionStartAt)}
                    disabled={sup || !!view.productionStart?.auto}
                    className={inputDenseClass}
                    data-production-start={
                      view.productionStart?.auto ? "auto" : "manual"
                    }
                  />
                  {view.productionStart?.auto ? (
                    <span
                      className="mt-1 block text-xs text-zinc-500"
                      data-production-start-hint
                    >
                      {t(
                        view.productionStart.at
                          ? "sheet.productionStart.auto"
                          : "sheet.productionStart.waiting",
                        { days: String(view.productionStart.days) },
                      )}
                    </span>
                  ) : null}
                </F>
              ) : null}
              <F t={t} m={missing} k="containerType" size="sm">
                <SearchSelect
                  plain
                  name="containerType"
                  defaultValue={view.containerType ?? ""}
                  disabled={sup || supplierOnly}
                  className={inputDenseClass}
                >
                  {view.containerTypes.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.capacityCbm} m³
                    </option>
                  ))}
                </SearchSelect>
              </F>
            </Rows>
            {master ? (
              <p className="mt-3 text-xs text-zinc-500">
                {t("productSheet.scheduleHint")}
              </p>
            ) : (
              <>
                <p className="mt-3 text-xs text-zinc-500">
                  {t("sheet.lot.intervalHint")}
                </p>
                {/* Lotes, totais e sugestão para fechar o container: ao vivo, com a mesma conta do servidor. */}
                <SheetSchedule
                  initialLots={lots.map((l) => ({
                    departureIntervalDays: l.departureIntervalDays,
                    masterCartons: l.masterCartons,
                  }))}
                  initial={{
                    masterCartonQty: sheet.masterCartonQty ?? null,
                    cbmPerCarton: sheet.cbmPerCarton ?? null,
                    heightCm: sheet.heightCm ?? null,
                    widthCm: sheet.widthCm ?? null,
                    lengthCm: sheet.lengthCm ?? null,
                    productionStartAt:
                      dateValue(sheet.productionStartAt) || null,
                    containerType: view.containerType ?? null,
                  }}
                  containerTypes={view.containerTypes}
                  disabled={sup}
                  lotRequired={lotRequired}
                  lot1Missing={missing.includes("lot1")}
                  requested={requestSchedule?.items ?? []}
                  unit={requestUnit}
                  quantity={orderQuantity}
                  target={targetQuantity}
                  labels={{
                    gen: {
                      toggle: t("sheet.gen.toggle"),
                      hint: t("sheet.gen.hint"),
                      total: t("sheet.gen.total"),
                      count: t("sheet.gen.count"),
                      interval: t("sheet.gen.interval"),
                      days: t("sheet.gen.days", { n: "{n}" }),
                      custom: t("sheet.gen.custom"),
                      first: t("sheet.gen.first"),
                      equals: t("sheet.gen.equals", {
                        pieces: "{pieces}",
                        cbm: "{cbm}",
                      }),
                      replace: t("sheet.gen.replace"),
                      submit: t("sheet.gen.submit"),
                      cancel: t("sheet.gen.cancel"),
                      done: t("sheet.gen.done", {
                        total: "{total}",
                        count: "{count}",
                        first: "{first}",
                        days: "{days}",
                      }),
                      doneOne: t("sheet.gen.doneOne", {
                        total: "{total}",
                        first: "{first}",
                      }),
                      undo: t("sheet.gen.undo"),
                      errorTotal: t("sheet.gen.error.total"),
                      errorInterval: t("sheet.gen.error.interval"),
                      errorFirst: t("sheet.gen.error.first"),
                      fromLots: t("sheet.gen.fromLots"),
                      fromRequested: t("sheet.gen.fromRequested", {
                        quantity: "{quantity}",
                        unit: "{unit}",
                        perCarton: "{perCarton}",
                        cartons: "{cartons}",
                      }),
                      fromQuantity: t("sheet.gen.fromQuantity", {
                        quantity: "{quantity}",
                        unit: "{unit}",
                        perCarton: "{perCarton}",
                        cartons: "{cartons}",
                      }),
                      extra: t("sheet.gen.extra", {
                        pieces: "{pieces}",
                        extra: "{extra}",
                      }),
                      needPerCarton: t("sheet.gen.needPerCarton"),
                      goTo: t("sheet.gen.goTo"),
                      useCalc: t("sheet.gen.useCalc", { cartons: "{cartons}" }),
                    },
                    intl: t.intl,
                    lotColumn: t("sheet.lot.column"),
                    interval: t("sheet.lot.interval"),
                    cartons: t("sheet.lot.cartons"),
                    pieces: t("sheet.lot.pieces"),
                    cbm: t("sheet.lot.cbm"),
                    departure: t("sheet.lot.departure"),
                    lotTitle: t("sheet.lot.title", { n: "{n}" }),
                    required,
                    totalPieces: t("sheet.total.pieces"),
                    totalCbm: t("sheet.total.cbm"),
                    totalContainers: t("sheet.total.containers", {
                      type: "{type}",
                      capacity: "{capacity}",
                    }),
                    live: t("sheet.fill.live"),
                    fillTitle: t("sheet.fill.title"),
                    partial: t("sheet.fill.partial"),
                    add: t("sheet.fill.add"),
                    addNoPieces: t("sheet.fill.addNoPieces"),
                    apply: t("sheet.fill.apply"),
                    remove: t("sheet.fill.remove"),
                    removeNoPieces: t("sheet.fill.removeNoPieces"),
                    applyRemove: t("sheet.fill.applyRemove"),
                    exact: t("sheet.fill.exact"),
                    full: t("sheet.fill.full"),
                    need: t("sheet.fill.need"),
                    applied: t("sheet.fill.applied"),
                    exactNow: t("sheet.fill.exactNow"),
                    up: t("sheet.fill.up"),
                    upNoPieces: t("sheet.fill.upNoPieces"),
                    applyUp: t("sheet.fill.applyUp"),
                    down: t("sheet.fill.down"),
                    downNoPieces: t("sheet.fill.downNoPieces"),
                    applyDown: t("sheet.fill.applyDown"),
                    appliedTotal: t("sheet.fill.appliedTotal"),
                    cbmHigh: t("sheet.fill.cbmHigh"),
                    cbmHighSize: t("sheet.fill.cbmHighSize"),
                    cbmMismatch: t("sheet.fill.cbmMismatch"),
                    qty: {
                      title: t("sheet.qty.title"),
                      same: t("sheet.qty.same"),
                      order: t("sheet.qty.order"),
                      quote: t("sheet.qty.quote"),
                      quoteDraft: t("sheet.qty.quoteDraft"),
                      readonly: t("sheet.qty.readonly"),
                      paid: t("sheet.qty.paid"),
                    },
                    addLot: t("sheet.lot.add"),
                    removeLot: t("sheet.lot.remove", { n: "{n}" }),
                    requested: t("sheet.lot.requested", {
                      quantity: "{quantity}",
                      unit: "{unit}",
                      date: "{date}",
                    }),
                  }}
                />
                <p className="mt-2 text-xs text-zinc-500">
                  {t("sheet.total.hint")}
                </p>
              </>
            )}
          </Card>
        </Section>
      )}

      {/* Despachante e e-commerce lado a lado (menos rolagem); são da Wellmix:
          o fornecedor não os vê. */}
      {supplierOnly ? null : (
        <Section open={open} all={certifier} k="customs" order="lg:order-5">
          <Card title={t("sheet.section.customs")} dense>
            <Rows>
              {own("ncm") ? (
                <F
                  t={t}
                  m={missing}
                  k="ncm"
                  size="sm"
                  hint={
                    !access.editCustoms && sheet.ncm
                      ? t("ncm.sheet.readOnly")
                      : undefined
                  }
                >
                  <input
                    name="ncm"
                    inputMode="decimal"
                    maxLength={12}
                    placeholder={t("ph.ncm")}
                    defaultValue={sheet.ncm ?? ""}
                    disabled={!access.editCustoms}
                    className={inputDenseClass}
                  />
                </F>
              ) : null}
              {!own("ncm") ? null : access.editCustoms &&
                ncmSuggestions.length ? (
                <div className="sm:pl-[11.75rem]">
                  <NcmSuggestions
                    items={ncmSuggestions}
                    labels={{
                      title: t("ncm.sheet.title"),
                      use: t("ncm.sheet.use"),
                      hint: t("ncm.sheet.hint"),
                      applied: t("ncm.sheet.applied", { ncm: "{ncm}" }),
                    }}
                  />
                </div>
              ) : access.editCustoms && !sheet.ncm && ncmHelpLink ? (
                <p
                  className="text-xs text-zinc-600 sm:pl-[11.75rem]"
                  data-ncm-help
                >
                  {t("ncm.sheet.none")}{" "}
                  <Link
                    href={ncmHelpLink}
                    target="_blank"
                    className="font-medium text-brand-700 underline"
                  >
                    {t("ncm.sheet.requestLink")}
                  </Link>
                </p>
              ) : null}
              <F t={t} m={missing} k="importTaxPercent" size="xs">
                <Num
                  name="importTaxPercent"
                  value={numValue(sheet.importTaxPercent)}
                  disabled={!access.editCustoms}
                />
              </F>
              <F t={t} m={missing} k="ipiPercent" size="xs">
                <Num
                  name="ipiPercent"
                  value={numValue(sheet.ipiPercent)}
                  disabled={!access.editCustoms}
                />
              </F>
              {/* II/IPI vazios não são "sem imposto": a conta usa a tabela pelo NCM. */}
              {ncmRates &&
              (sheet.importTaxPercent == null || sheet.ipiPercent == null) ? (
                <p
                  className="text-xs text-zinc-500 sm:pl-[11.75rem]"
                  data-ncm-table-hint
                >
                  {t("ncm.sheet.tableHint", { rates: ncmRates })}
                </p>
              ) : null}
              {/* Despachante (Fase B): antidumping, média e certificação. */}
              <F t={t} m={missing} k="dumping" size="xs">
                <select
                  name="dumping"
                  defaultValue={sheet.dumping ?? ""}
                  disabled={!access.editCustoms}
                  className={inputDenseClass}
                  data-sheet-dumping
                >
                  <option value="">—</option>
                  <option value="yes">{t("common.yes")}</option>
                  <option value="no">{t("common.no")}</option>
                </select>
              </F>
              <F t={t} m={missing} k="dumpingNote" size="lg">
                <input
                  name="dumpingNote"
                  maxLength={1000}
                  defaultValue={sheet.dumpingNote ?? ""}
                  disabled={!access.editCustoms}
                  className={inputDenseClass}
                />
              </F>
              {
                <F t={t} m={missing} k="averagePrice" size="xs">
                  <Num
                    name="averagePrice"
                    value={numValue(sheet.averagePrice ?? null)}
                    disabled={!access.editCustoms}
                  />
                </F>
              }
              <F t={t} m={missing} k="certificationRequired" size="xs">
                <select
                  name="certificationRequired"
                  defaultValue={sheet.certificationRequired ?? ""}
                  disabled={!access.editCustoms}
                  className={inputDenseClass}
                >
                  <option value="">—</option>
                  <option value="yes">{t("common.yes")}</option>
                  <option value="no">{t("common.no")}</option>
                </select>
              </F>
              <F t={t} m={missing} k="certificationNote" size="lg">
                <input
                  name="certificationNote"
                  maxLength={1000}
                  placeholder={t("purchaseFlow.certificationNote.ph")}
                  defaultValue={sheet.certificationNote ?? ""}
                  disabled={!access.editCustoms}
                  className={inputDenseClass}
                />
              </F>
            </Rows>
          </Card>
        </Section>
      )}
      {supplierOnly || !own("ecommerceDescription") ? null : (
        <Section open={open} all={certifier} k="ecommerce" order="lg:order-6">
          <Card title={t("sheet.section.ecommerce")} dense>
            <Rows>
              <F t={t} m={missing} k="ecommerceDescription" size="full">
                <textarea
                  name="ecommerceDescription"
                  rows={3}
                  maxLength={4000}
                  defaultValue={sheet.ecommerceDescription ?? ""}
                  disabled={sup}
                  className={cx(inputDenseClass, "min-h-16")}
                />
              </F>
              <F t={t} m={missing} k="notes" size="full">
                <textarea
                  name="notes"
                  rows={2}
                  maxLength={2000}
                  defaultValue={sheet.notes ?? ""}
                  disabled={sup}
                  className={cx(inputDenseClass, "min-h-12")}
                />
              </F>
            </Rows>
          </Card>
        </Section>
      )}
    </>
  );
}

/** Bloco da ficha: nasce escondido se não é o aberto; a tabela de blocos troca. */
function SheetSection({
  k,
  open,
  all = false,
  order,
  children,
}: {
  k: SheetSectionKey;
  open: SheetSectionKey;
  /** Todos os blocos abertos (quem só lê a ficha inteira). */
  all?: boolean;
  /** Ordem na grade de 2 colunas da página (lg:order-…). */
  order: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-sheet-section={k}
      hidden={!all && k !== open}
      className={cx(order, !all && k === open && "lg:col-span-2")}
    >
      {children}
    </div>
  );
}

/** Campo da ficha: rótulo traduzido, obrigatório (quando conta para concluir) e largura. */
function SheetField({
  t,
  m,
  k,
  size,
  req,
  hint,
  children,
}: {
  t: Translate;
  /** Campos que faltam (o deste fica em vermelho). */
  m?: readonly string[];
  k: string;
  size?: keyof typeof fieldRowWidth;
  req?: boolean;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <FieldRow
      label={t(`sheet.field.${k}` as DictionaryKey)}
      size={size}
      required={req}
      requiredTitle={t("sheet.required")}
      hint={hint}
      anchor={k}
      missing={!!m?.includes(k)}
      missingText={t("sheet.fillThis")}
    >
      {children}
    </FieldRow>
  );
}

/** Lista de campos, um abaixo do outro. */
function Rows({ children }: { children: React.ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

function Num({
  name,
  value,
  disabled,
  int,
  className,
  id,
  "aria-label": ariaLabel,
}: {
  name: string;
  value: string;
  disabled?: boolean;
  int?: boolean;
  className?: string;
  /** Vem do FieldRow (rótulo ligado pelo htmlFor). */
  id?: string;
  "aria-label"?: string;
}) {
  return (
    <input
      id={id}
      name={name}
      type="text"
      inputMode={int ? "numeric" : "decimal"}
      defaultValue={value}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cx(inputDenseClass, "tabular-nums", className)}
    />
  );
}
