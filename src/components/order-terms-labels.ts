import type { Translate } from "@/i18n";
import { productPickerLabels } from "./party-picker-labels";
import {
  CARRIER_CALLERS,
  CONTACT_ROLES,
  OPERATION_TYPES,
  SALE_FORMATS,
  WELLMIX_TIERS,
} from "@/lib/order-terms";
import type { RequestOrderTermsLabels } from "./request-order-terms";
import type { RequestCustomerContactsLabels } from "./request-customer-contacts";
import type {
  ContainerCompositionLabels,
  OccupancyGateLabels,
} from "./container-composition";
import type { CustomerOrderConfirmLabels } from "./customer-order-confirm";
import type { ProductBrowserLabels } from "./product-browser";

const record = <K extends string>(
  keys: readonly K[],
  text: (key: K) => string,
): Record<K, string> =>
  Object.fromEntries(keys.map((k) => [k, text(k)])) as Record<K, string>;

/** Textos das condições do pedido (docs/ORDER_TERMS.md), no idioma de quem vê. */
export function orderTermsLabels(t: Translate): RequestOrderTermsLabels {
  return {
    title: t("orderTerms.title"),
    hint: t("orderTerms.hint"),
    operationType: t("orderTerms.operationType"),
    operation: record(OPERATION_TYPES, (k) => t(`orderTerms.operation.${k}`)),
    operationDisabled: t("orderTerms.operationDisabled"),
    saleFormat: t("orderTerms.saleFormat"),
    format: record(SALE_FORMATS, (k) => t(`orderTerms.format.${k}`)),
    tier: t("orderTerms.tier"),
    tierChoose: t("orderTerms.tierChoose"),
    tiers: record(WELLMIX_TIERS, (k) => t(`orderTerms.tier.${k}`)),
    delivery: t("orderTerms.delivery"),
    deliveryHint: t("orderTerms.deliveryHint"),
    carrier: t("orderTerms.carrier"),
    carrierNone: t("orderTerms.carrierNone"),
    redispatch: t("orderTerms.redispatch"),
    redispatchYes: t("orderTerms.redispatchYes"),
    redispatchNo: t("orderTerms.redispatchNo"),
    redispatchHint: t("orderTerms.redispatchHint"),
    carrierSankhya: t("orderTerms.carrierSankhya"),
    carrierSankhyaOff: t("orderTerms.carrierSankhyaOff"),
    carrierSankhyaError: t("orderTerms.carrierSankhyaError"),
    carrierCaller: t("orderTerms.carrierCaller"),
    carrierCallers: record(CARRIER_CALLERS, (k) =>
      t(`orderTerms.carrierCaller.${k}`),
    ),
    carrierCallerHint: record(CARRIER_CALLERS, (k) =>
      t(`orderTerms.carrierCallerHint.${k}`),
    ),
    redispatchCarrier: t("orderTerms.redispatchCarrier"),
    freight: t("orderTerms.freight"),
    freightHint: t("orderTerms.freightHint"),
    orderTotal: t("orderTerms.orderTotal"),
    payment: {
      plan: t("orderTerms.payment.plan"),
      choose: t("orderTerms.payment.choose"),
      none: t("orderTerms.payment.none"),
      hint: t("orderTerms.payment.hint"),
      preview: t("orderTerms.payment.preview"),
      events: {
        order: t("customerPayment.event.order"),
        shipment: t("customerPayment.event.shipment"),
        cargo_presence: t("customerPayment.event.cargo_presence"),
        delivery: t("customerPayment.event.delivery"),
      },
      eventDays: t("customerPayment.eventDays", {
        event: "{event}",
        days: "{days}",
      }),
      noCharge: t("orderTerms.payment.noCharge"),
      interest: t("orderTerms.payment.interest", {
        rate: "{rate}",
        days: "{days}",
      }),
      needsApproval: t("orderTerms.payment.needsApproval"),
      noTotal: t("orderTerms.payment.noTotal"),
    },
    intl: t.intl,
    country: t("orderTerms.country"),
    countryChoose: t("orderTerms.countryChoose"),
    countryDisabled: t("orderTerms.countryDisabled"),
    group: t("orderTerms.group"),
    groupChoose: t("orderTerms.groupChoose"),
    groupPickCountry: t("orderTerms.groupPickCountry"),
    groupNone: t("orderTerms.groupNone"),
    originHint: t("orderTerms.originHint"),
    loading: t("orderTerms.loading"),
    error: t("orderTerms.error"),
    productsCount: t("orderTerms.productsCount", { n: "{n}" }),
    stock: t("orderTerms.stock"),
    confirmNote: t("orderTerms.confirmNote"),
    carrierSearch: t("orderTerms.carrierSearch"),
    summaryCode: t("orderTerms.summaryCode", { code: "{code}" }),
    summaryCnpj: t("orderTerms.summaryCnpj", { cnpj: "{cnpj}" }),
    switchTitle: t("orderTerms.switchTitle"),
    switchBody: t("orderTerms.switchBody"),
    switchKeep: t("orderTerms.switchKeep"),
    switchConfirm: t("orderTerms.switchConfirm"),
    collapsed: {
      edit: t("orderTerms.collapsed.edit"),
      done: t("orderTerms.collapsed.done"),
      hint: t("orderTerms.collapsed.hint"),
      deliveryHint: t("orderTerms.collapsed.deliveryHint"),
      operation: t("orderTerms.collapsed.operation"),
      format: t("orderTerms.collapsed.format"),
      redispatch: t("orderTerms.collapsed.redispatch"),
      carrier: t("orderTerms.collapsed.carrier"),
      origin: t("orderTerms.collapsed.origin"),
      payment: t("orderTerms.collapsed.payment"),
      total: t("orderTerms.collapsed.total"),
    },
  };
}

/** Textos da confirmação do pedido pelo cliente. */
export function customerConfirmLabels(
  t: Translate,
): CustomerOrderConfirmLabels {
  return {
    title: t("customerConfirm.title"),
    intro: t("customerConfirm.intro"),
    disclaimerTitle: t("orderTerms.disclaimerTitle"),
    disclaimer: t("orderTerms.disclaimer"),
    accept: t("orderTerms.accept"),
    redispatchTitle: t("customerConfirm.redispatchTitle"),
    redispatchHint: t("customerConfirm.redispatchHint"),
    carrierTitle: t("customerConfirm.carrierTitle"),
    carrierHint: t("customerConfirm.carrierHint"),
    cnpj: t("customerConfirm.cnpj"),
    cnpjPlaceholder: t("customerConfirm.cnpjPlaceholder"),
    lookup: t("customerConfirm.lookup"),
    looking: t("customerConfirm.looking"),
    cnpjInvalid: t("customerConfirm.cnpjInvalid"),
    notFound: t("customerConfirm.notFound"),
    manual: t("customerConfirm.manual"),
    carrierName: t("customerConfirm.carrierName"),
    found: t("customerConfirm.found"),
    submit: t("customerConfirm.submit"),
    submitting: t("customerConfirm.submitting"),
  };
}

/** Textos do bloco do cliente (contatos), no idioma de quem vê. */
export function customerContactsLabels(
  t: Translate,
): RequestCustomerContactsLabels {
  return {
    intl: t.intl,
    title: t("customerContacts.title"),
    intro: t("customerContacts.intro"),
    pick: t("customerContacts.pick"),
    stock: t("customerContacts.stock"),
    loading: t("customerContacts.loading"),
    error: t("customerContacts.error"),
    blind: t("customerContacts.blind"),
    known: t("customerContacts.known"),
    updated: t("customerContacts.updated", { date: "{date}", name: "{name}" }),
    edit: t("customerContacts.edit"),
    cancel: t("customerContacts.cancel"),
    phone: t("customerContacts.phone"),
    email: t("customerContacts.email"),
    rule: t("customerContacts.rule"),
    optional: t("customerContacts.optional"),
    add: t("customerContacts.add"),
    remove: t("customerContacts.remove"),
    save: t("customerContacts.save"),
    saving: t("customerContacts.saving"),
    saved: t("customerContacts.saved"),
    saveFailed: t("customerContacts.saveFailed"),
    errors: {
      contacts_invalid: t("reqBatch.error.contacts_invalid"),
      contacts_same_as_seller: t("reqBatch.error.contacts_same_as_seller"),
      contacts_not_customer: t("reqBatch.error.contacts_not_customer"),
      contacts_empty: t("customerContacts.empty"),
    },
    roles: record(CONTACT_ROLES, (k) => t(`customerContacts.role.${k}`)),
  };
}

/** Textos da Composição de containers, no idioma de quem vê. */
export function compositionLabels(t: Translate): ContainerCompositionLabels {
  return {
    title: t("composition.title"),
    hint: t("composition.hint"),
    empty: t("composition.empty"),
    container: t("composition.container"),
    containerN: t("composition.containerN", { n: "{n}" }),
    roundN: t("composition.roundN", { n: "{n}" }),
    expand: t("composition.expand"),
    collapse: t("composition.collapse"),
    unused: t("composition.unused"),
    reference: t("composition.reference", { code: "{code}", cbm: "{cbm}" }),
    mixed: t("composition.mixed"),
    missing: t("composition.missing", { names: "{names}" }),
    tooBig: t("composition.tooBig", { names: "{names}" }),
    cartons: t("composition.cartons", { cartons: "{cartons}" }),
    goTo: t("composition.goTo"),
    intl: t.intl,
  };
}

/** Textos do modal da ocupação mínima dos containers (dono, 07/12/2026). */
export function occupancyGateLabels(t: Translate): OccupancyGateLabels {
  return {
    blockedTitle: t("composition.gate.blockedTitle"),
    blockedText: t("composition.gate.blockedText", { min: "{min}" }),
    partialTitle: t("composition.gate.partialTitle"),
    partialText: t("composition.gate.partialText", { min: "{min}" }),
    line: t("composition.gate.line", {
      round: "{round}",
      n: "{n}",
      pct: "{pct}",
      cbm: "{cbm}",
    }),
    fits: t("composition.gate.fits", { list: "{list}" }),
    fit: t("composition.gate.fit", { cartons: "{cartons}", name: "{name}" }),
    or: t("composition.gate.or"),
    noFit: t("composition.gate.noFit"),
    back: t("composition.gate.back"),
    sendAnyway: t("composition.gate.sendAnyway"),
    close: t("composition.gate.close"),
    intl: t.intl,
  };
}

/** Textos do seletor de produtos (lupa; docs/ORDER_TERMS.md 11.5). */
export function productBrowserLabels(t: Translate): ProductBrowserLabels {
  return {
    open: t("productBrowser.open"),
    title: t("productBrowser.title"),
    close: t("productBrowser.close"),
    all: t("productBrowser.all"),
    seenMark: t("productBrowser.seenMark"),
    partialSeen: t("productBrowser.partialSeen", { n: "{n}", m: "{m}" }),
    markSeen: t("productBrowser.markSeen"),
    unmarkSeen: t("productBrowser.unmarkSeen"),
    progress: t("productBrowser.progress", { n: "{n}", m: "{m}" }),
    defaultQty: t("productBrowser.defaultQty"),
    defaultQtyHint: t("productBrowser.defaultQtyHint"),
    search: t("productBrowser.search"),
    picker: productPickerLabels(t),
    selectAll: t("productBrowser.selectAll"),
    select: t("productBrowser.select", { name: "{name}" }),
    photo: t("productBrowser.photo"),
    name: t("productBrowser.name"),
    addOne: t("productBrowser.addOne"),
    addSelected: t("productBrowser.addSelected", { n: "{n}" }),
    added: t("productBrowser.added", { n: "{n}" }),
    inOrder: t("productBrowser.inOrder"),
    seen: t("productBrowser.seen"),
    empty: t("productBrowser.empty"),
    loading: t("productBrowser.loading"),
    error: t("productBrowser.error"),
    pageOf: t("productBrowser.pageOf", {
      page: "{page}",
      pages: "{pages}",
      total: "{total}",
    }),
    prev: t("productBrowser.prev"),
    next: t("productBrowser.next"),
    noPhoto: t("productBrowser.noPhoto"),
    levels: [
      t("productBrowser.category"),
      t("productBrowser.level1"),
      t("productBrowser.level2"),
      t("productBrowser.level3"),
    ],
  };
}
