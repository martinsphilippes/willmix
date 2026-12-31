/**
 * Dicionários por módulo (evolução incremental). Cada módulo exporta
 * `{ pt, en, zh }` com as mesmas chaves; aqui tudo é fundido e entra em
 * src/i18n/dictionaries.ts. O teste de paridade cobre estas chaves também.
 */
import * as catalog from "./catalog";
import * as intro from "./intro";
import * as productSuppliers from "./product-suppliers";
import * as sankhyaOrders from "./sankhya-orders";
import * as sheetMissing from "./sheet-missing";
import * as messageControl from "./message-control";
import * as customers from "./customers";
import * as passwordChange from "./password-change";
import * as companyUsers from "./company-users";
import * as requestsList from "./requests-list";
import * as productsList from "./products-list";
import * as inventory from "./inventory";
import * as saleSheet from "./sale-sheet";
import * as stock from "./stock";
import * as owner from "./owner";
import * as reservations from "./reservations";
import * as supplierScore from "./supplier-score";
import * as orderView from "./order-view";
import * as orderParts from "./order-parts";
import * as towerBoard from "./tower-board";
import * as productPhotos from "./product-photos";
import * as sheetGenerate from "./sheet-generate";
import * as notificationsDelete from "./notifications-delete";
import * as tableTools from "./table-tools";
import * as partyPicker from "./party-picker";
import * as sheetSafety from "./sheet-safety";
import * as productSpec from "./product-spec";
import * as logistics from "./logistics";
import * as orders from "./orders";
import * as reviews from "./reviews";
import * as sourcing from "./sourcing";
import * as vision from "./vision";
import * as marketing from "./marketing";
import * as operations from "./operations";
import * as lookup from "./lookup";
import * as ai from "./ai";
import * as access from "./access";
import * as home from "./home";
import * as payments from "./payments";
import * as purchaseSheet from "./purchase-sheet";
import * as supplierPayment from "./supplier-payment";
import * as supplierTerms from "./supplier-terms";
import * as packaging from "./packaging";
import * as packagingBrief from "./packaging-brief";
import * as carton from "./carton";
import * as dateOrder from "./date-order";
import * as financeFx from "./finance-fx";
import * as pageHelp from "./page-help";
import * as newRequestUi from "./new-request-ui";
import * as passwordReset from "./password-reset";
import * as sheetReading from "./sheet-reading";
import * as manufacturerCards from "./manufacturer-cards";
import * as supplierRanking from "./supplier-ranking";
import * as explore from "./explore";
import * as inspectionReport from "./inspection-report";
import * as sla from "./sla";
import * as slaPanel from "./sla-panel";
import * as partnerTypes from "./partner-types";
import * as partnerAccess from "./partner-access";
import * as commissions from "./commissions";
import * as approvals from "./approvals";
import * as purchaseFlow from "./purchase-flow";
import * as production from "./production";
import * as importFlow from "./import-flow";
import * as receiving from "./receiving";
import * as certificationArtwork from "./certification-artwork";
import * as dashboards from "./dashboards";
import * as demoAccounts from "./demo-accounts";
import * as accessScreens from "./access-screens";
import * as teamAreas from "./team-areas";
import * as teamImport from "./team-import";
import * as teamAccess from "./team-access";
import * as requestProduct from "./request-product";
import * as requestDelete from "./request-delete";
import * as productDelete from "./product-delete";
import * as requestAdd from "./request-add";
import * as pricing from "./pricing";
import * as quoteSheet from "./quote-sheet";
import * as freight from "./freight";
import * as importTaxes from "./import-taxes";
import * as errors from "./errors";
import * as rfq from "./rfq";
import * as rfqStandby from "./rfq-standby";
import * as sourcingStandby from "./sourcing-standby";
import * as portalAccess from "./portal-access";
import * as supplierTasks from "./supplier-tasks";
import * as turns from "./turns";
import * as negotiationScreen from "./negotiation-screen";
import * as quotation from "./quotation";
import * as orderTable from "./order-table";
import * as quoteInnerMaterials from "./quote-inner-materials";
import * as sankhyaRegistry from "./sankhya-registry";
import * as familyRules from "./family-rules";
import * as purchaseCalendar from "./purchase-calendar";
import * as partyRecord from "./party-record";
import * as emailNotices from "./email-notices";
import * as agencyRates from "./agency-rates";
import * as agencyReview from "./agency-review";
import * as fileOwner from "./file-owner";
import * as serviceOrder from "./service-order";
import * as partnerDashboards from "./partner-dashboards";
import * as dieCutStep from "./die-cut-step";
import * as sheetProgress from "./sheet-progress";
import * as requirementFiles from "./requirement-files";
import * as sheetPhotos from "./sheet-photos";
import * as orderCancel from "./order-cancel";
import * as requestBatch from "./request-batch";
import * as tasksFilter from "./tasks-filter";
import * as pantone from "./pantone";
import * as sheetFill from "./sheet-fill";
import * as productSheet from "./product-sheet";
import * as sheetRecords from "./sheet-records";
import * as navGroups from "./nav-groups";
import * as flow from "./flow";
import * as orderSummary from "./order-summary";
import * as replenishmentSankhya from "./replenishment-sankhya";
import * as rollout from "./rollout";
import * as testSeed from "./test-seed";
import * as suggestions from "./suggestions";
import * as autoTranslate from "./auto-translate";
import * as milestones from "./milestones";
import * as milestoneMigration from "./milestone-migration";
import * as entityLinks from "./entity-links";
import * as placeholders from "./placeholders";
import * as ncmSheet from "./ncm-sheet";
import * as i18nSweep from "./i18n-sweep";
import * as requestSchedule from "./request-schedule";
import * as freightTariff from "./freight-tariff";
import * as sankhya from "./sankhya";
import * as sankhyaIntegration from "./sankhya-integration";
import * as processes from "./processes";
import * as quoteFlow from "./quote-flow";
import * as orderSignature from "./order-signature";
import * as booking from "./booking";
import * as bookingScreen from "./booking-screen";
import * as bookingLots from "./booking-lots";
import * as gpBook from "./gp-book";
import * as wantedProduct from "./wanted-product";
import * as customerRequests from "./customer-requests";
import * as supplierRequests from "./supplier-requests";
import * as supplierRequestProduct from "./supplier-request-product";
import * as placeholderName from "./placeholder-name";
import * as bookingNcm from "./booking-ncm";
import * as bookingForecast from "./booking-forecast";
import * as purchaseDemand from "./purchase-demand";
import * as supplierSheet from "./supplier-sheet";
import * as strategySend from "./strategy-send";
import * as strategyPacking from "./strategy-packing";
import * as requestFix from "./request-fix";
import * as strategyCard from "./strategy-card";
import * as strategyBlock from "./strategy-block";
import * as supplierRequestNegotiation from "./supplier-request-negotiation";
import * as purchaseOrder from "./purchase-order";
import * as purchaseSequence from "./purchase-sequence";
import * as sampleOrder from "./sample-order";
import * as desks from "./desks";
import * as artBrief from "./art-brief";
import * as certAgenda from "./cert-agenda";
import * as certMemorial from "./cert-memorial";
import * as stepProducts from "./step-products";
import * as tableParts from "./table-parts";
import * as itemSide from "./item-side";
import * as stepItems from "./step-items";
import * as stepTouch from "./step-touch";
import * as stepEvent from "./step-event";
import * as inspectionSequence from "./inspection-sequence";
import * as shippingDocs from "./shipping-docs";
import * as inspectionSheet from "./inspection-sheet";
import * as inspectionV2 from "./inspection-v2";
import * as orderShipping from "./order-shipping";
import * as supplierInvoice from "./supplier-invoice";
import * as sampleFlow from "./sample-flow";
import * as exwOrigin from "./exw-origin";
import * as bookingBatch from "./booking-batch";
import * as receivingDivergence from "./receiving-divergence";
import * as delivery from "./delivery";
import * as salesOrders from "./sales-orders";
import * as divergenceLots from "./divergence-lots";
import * as purchaseRounds from "./purchase-rounds";
import * as colorVariants from "./color-variants";
import * as selectionPacking from "./selection-packing";
import * as consultaTerms from "./consulta-terms";
import * as consultaVariant from "./consulta-variant";
import * as consultaDesk from "./consulta-desk";
import * as consultaList from "./consulta-list";
import * as selectionWork from "./selection-work";
import * as supplierPrimacy from "./supplier-primacy";
import * as aiReferences from "./ai-references";
import * as sampling from "./sampling";
import * as notifications from "./notifications";
import * as productSheetImport from "./product-sheet-import";
import * as productVariants from "./product-variants";
import * as messages from "./messages";
import { uploadFieldEn, uploadFieldPt, uploadFieldZh } from "./upload-field";
import * as purchaseHistory from "./purchase-history";
import * as customerRca from "./customer-rca";
import * as listPicker from "./list-picker";
import * as autoQuote from "./auto-quote";
import * as quickCustomer from "./quick-customer";
import * as orderTerms from "./order-terms";
import * as requestSheet from "./request-sheet";
import * as requestOrderPlan from "./request-order-plan";
import * as customerPayment from "./customer-payment";
import * as orderSale from "./order-sale";
import * as requestScreens from "./request-screens";
import * as deliverySchedule from "./delivery-schedule";
import * as economicGroups from "./economic-groups";
import * as training from "./training";
import * as portalTabs from "./portal-tabs";
import * as profileView from "./profile-view";
import * as projectManagement from "./project-management";
import * as guide from "./guide";
import * as bookWork from "./book-work";
import * as externalTeam from "./external-team";
import * as accessState from "./access-state";
import * as internalTeam from "./internal-team";
import * as newProduct from "./new-product";
import * as partyFamilies from "./party-families";
import * as portfolio from "./portfolio";
import * as tradePlan from "./trade-plan";
import * as salesPanel from "./sales-panel";
import * as moneyFx from "./money-fx";
import * as productRegistration from "./product-registration";
import * as inquiries from "./inquiries";
import * as inquiryOrder from "./inquiry-order";
import * as registrationLock from "./registration-lock";
import * as agencyPool from "./agency-pool";
import * as photoRequest from "./photo-request";
import * as productMedia from "./product-media";
import * as freightBooking from "./freight-booking";
import * as deliveryDates from "./delivery-dates";
import * as etdChange from "./etd-change";
import * as freightClosing from "./freight-closing";
import * as freightAnswer from "./freight-answer";
import * as settingsTabs from "./settings-tabs";
import * as activityDue from "./activity-due";

export const modulesPt = {
  ...messages.pt,
  ...uploadFieldPt,
  ...productVariants.pt,
  ...productSheetImport.pt,
  ...notifications.pt,
  ...sourcing.pt,
  ...catalog.pt,
  ...logistics.pt,
  ...reviews.pt,
  ...orders.pt,
  ...vision.pt,
  ...marketing.pt,
  ...operations.pt,
  ...lookup.pt,
  ...ai.pt,
  ...access.pt,
  ...home.pt,
  ...payments.pt,
  ...purchaseSheet.pt,
  ...supplierPayment.pt,
  ...supplierTerms.pt,
  ...packaging.pt,
  ...packagingBrief.pt,
  ...carton.pt,
  ...dateOrder.pt,
  ...financeFx.pt,
  ...pageHelp.pt,
  ...newRequestUi.pt,
  ...passwordReset.pt,
  ...sheetReading.pt,
  ...manufacturerCards.pt,
  ...supplierRanking.pt,
  ...explore.pt,
  ...inspectionReport.pt,
  ...sla.pt,
  ...slaPanel.pt,
  ...partnerTypes.pt,
  ...partnerAccess.pt,
  ...commissions.pt,
  ...approvals.pt,
  ...purchaseFlow.pt,
  ...production.pt,
  ...importFlow.pt,
  ...receiving.pt,
  ...certificationArtwork.pt,
  ...dashboards.pt,
  ...demoAccounts.pt,
  ...accessScreens.pt,
  ...teamAreas.pt,
  ...teamImport.pt,
  ...teamAccess.pt,
  ...requestProduct.pt,
  ...requestDelete.pt,
  ...productDelete.pt,
  ...requestAdd.pt,
  ...pricing.pt,
  ...quoteSheet.pt,
  ...freight.pt,
  ...importTaxes.pt,
  ...errors.pt,
  ...rfq.pt,
  ...rfqStandby.pt,
  ...sourcingStandby.pt,
  ...portalAccess.pt,
  ...supplierTasks.pt,
  ...dieCutStep.pt,
  ...sheetProgress.pt,
  ...requirementFiles.pt,
  ...sheetPhotos.pt,
  ...orderCancel.pt,
  ...requestBatch.pt,
  ...tasksFilter.pt,
  ...pantone.pt,
  ...sheetFill.pt,
  ...productSheet.pt,
  ...sheetRecords.pt,
  ...navGroups.pt,
  ...flow.pt,
  ...orderSummary.pt,
  ...replenishmentSankhya.pt,
  ...rollout.pt,
  ...testSeed.pt,
  ...suggestions.pt,
  ...autoTranslate.pt,
  ...milestones.pt,
  ...milestoneMigration.pt,
  ...entityLinks.pt,
  ...placeholders.pt,
  ...ncmSheet.pt,
  ...i18nSweep.pt,
  ...requestSchedule.pt,
  ...productSuppliers.pt,
  ...sankhyaOrders.pt,
  ...sheetMissing.pt,
  ...messageControl.pt,
  ...customers.pt,
  ...passwordChange.pt,
  ...companyUsers.pt,
  ...requestsList.pt,
  ...productsList.pt,
  ...inventory.pt,
  ...saleSheet.pt,
  ...stock.pt,
  ...owner.pt,
  ...reservations.pt,
  ...supplierScore.pt,
  ...orderView.pt,
  ...orderParts.pt,
  ...towerBoard.pt,
  ...productPhotos.pt,
  ...sheetGenerate.pt,
  ...notificationsDelete.pt,
  ...tableTools.pt,
  ...partyPicker.pt,
  ...sheetSafety.pt,
  ...productSpec.pt,
  ...freightTariff.pt,
  ...sankhya.pt,
  ...sankhyaIntegration.pt,
  ...processes.pt,
  ...quoteFlow.pt,
  ...orderSignature.pt,
  ...booking.pt,
  ...bookingScreen.pt,
  ...bookingLots.pt,
  ...gpBook.pt,
  ...wantedProduct.pt,
  ...customerRequests.pt,
  ...supplierRequests.pt,
  ...supplierRequestProduct.pt,
  ...placeholderName.pt,
  ...bookingNcm.pt,
  ...bookingForecast.pt,
  ...purchaseDemand.pt,
  ...supplierSheet.pt,
  ...strategySend.pt,
  ...strategyPacking.pt,
  ...requestFix.pt,
  ...strategyCard.pt,
  ...strategyBlock.pt,
  ...supplierRequestNegotiation.pt,
  ...purchaseOrder.pt,
  ...purchaseSequence.pt,
  ...sampleOrder.pt,
  ...desks.pt,
  ...artBrief.pt,
  ...certAgenda.pt,
  ...certMemorial.pt,
  ...stepProducts.pt,
  ...tableParts.pt,
  ...itemSide.pt,
  ...stepItems.pt,
  ...stepTouch.pt,
  ...stepEvent.pt,
  ...inspectionSequence.pt,
  ...shippingDocs.pt,
  ...inspectionSheet.pt,
  ...inspectionV2.pt,
  ...orderShipping.pt,
  ...supplierInvoice.pt,
  ...sampleFlow.pt,
  ...exwOrigin.pt,
  ...bookingBatch.pt,
  ...receivingDivergence.pt,
  ...delivery.pt,
  ...salesOrders.pt,
  ...divergenceLots.pt,
  ...purchaseRounds.pt,
  ...colorVariants.pt,
  ...selectionPacking.pt,
  ...consultaTerms.pt,
  ...consultaVariant.pt,
  ...consultaDesk.pt,
  ...consultaList.pt,
  ...selectionWork.pt,
  ...supplierPrimacy.pt,
  ...aiReferences.pt,
  ...sampling.pt,
  ...intro.pt,
  ...purchaseHistory.pt,
  ...customerRca.pt,
  ...listPicker.pt,
  ...autoQuote.pt,
  ...quickCustomer.pt,
  ...orderTerms.pt,
  ...requestSheet.pt,
  ...requestOrderPlan.pt,
  ...customerPayment.pt,
  ...orderSale.pt,
  ...requestScreens.pt,
  ...deliverySchedule.pt,
  ...economicGroups.pt,
  ...training.pt,
  ...portalTabs.pt,
  ...profileView.pt,
  ...projectManagement.pt,
  ...guide.pt,
  ...bookWork.pt,
  ...externalTeam.pt,
  ...accessState.pt,
  ...internalTeam.pt,
  ...newProduct.pt,
  ...partyFamilies.pt,
  ...portfolio.pt,
  ...tradePlan.pt,
  ...salesPanel.pt,
  ...turns.pt,
  ...negotiationScreen.pt,
  ...quotation.pt,
  ...orderTable.pt,
  ...quoteInnerMaterials.pt,
  ...sankhyaRegistry.pt,
  ...moneyFx.pt,
  ...productRegistration.pt,
  ...inquiries.pt,
  ...inquiryOrder.pt,
  ...registrationLock.pt,
  ...agencyPool.pt,
  ...photoRequest.pt,
  ...productMedia.pt,
  ...freightBooking.pt,
  ...deliveryDates.pt,
  ...etdChange.pt,
  ...freightClosing.pt,
  ...freightAnswer.pt,
  ...settingsTabs.pt,
  ...activityDue.pt,
  ...familyRules.pt,
  ...purchaseCalendar.pt,
  ...partyRecord.pt,
  ...emailNotices.pt,
  ...agencyRates.pt,
  ...agencyReview.pt,
  ...fileOwner.pt,
  ...serviceOrder.pt,
  ...partnerDashboards.pt,
};
export const modulesEn: Record<keyof typeof modulesPt, string> = {
  ...messages.en,
  ...uploadFieldEn,
  ...productVariants.en,
  ...productSheetImport.en,
  ...notifications.en,
  ...sourcing.en,
  ...catalog.en,
  ...logistics.en,
  ...reviews.en,
  ...orders.en,
  ...vision.en,
  ...marketing.en,
  ...operations.en,
  ...lookup.en,
  ...ai.en,
  ...access.en,
  ...home.en,
  ...payments.en,
  ...purchaseSheet.en,
  ...supplierPayment.en,
  ...supplierTerms.en,
  ...packaging.en,
  ...packagingBrief.en,
  ...carton.en,
  ...dateOrder.en,
  ...financeFx.en,
  ...pageHelp.en,
  ...newRequestUi.en,
  ...passwordReset.en,
  ...sheetReading.en,
  ...manufacturerCards.en,
  ...supplierRanking.en,
  ...explore.en,
  ...inspectionReport.en,
  ...sla.en,
  ...slaPanel.en,
  ...partnerTypes.en,
  ...partnerAccess.en,
  ...commissions.en,
  ...approvals.en,
  ...purchaseFlow.en,
  ...production.en,
  ...importFlow.en,
  ...receiving.en,
  ...certificationArtwork.en,
  ...dashboards.en,
  ...demoAccounts.en,
  ...accessScreens.en,
  ...teamAreas.en,
  ...teamImport.en,
  ...teamAccess.en,
  ...requestProduct.en,
  ...requestDelete.en,
  ...productDelete.en,
  ...requestAdd.en,
  ...pricing.en,
  ...quoteSheet.en,
  ...freight.en,
  ...importTaxes.en,
  ...errors.en,
  ...rfq.en,
  ...rfqStandby.en,
  ...sourcingStandby.en,
  ...portalAccess.en,
  ...supplierTasks.en,
  ...dieCutStep.en,
  ...sheetProgress.en,
  ...requirementFiles.en,
  ...sheetPhotos.en,
  ...orderCancel.en,
  ...requestBatch.en,
  ...tasksFilter.en,
  ...pantone.en,
  ...sheetFill.en,
  ...productSheet.en,
  ...sheetRecords.en,
  ...navGroups.en,
  ...flow.en,
  ...orderSummary.en,
  ...replenishmentSankhya.en,
  ...rollout.en,
  ...testSeed.en,
  ...suggestions.en,
  ...autoTranslate.en,
  ...milestones.en,
  ...milestoneMigration.en,
  ...entityLinks.en,
  ...placeholders.en,
  ...ncmSheet.en,
  ...i18nSweep.en,
  ...requestSchedule.en,
  ...productSuppliers.en,
  ...sankhyaOrders.en,
  ...sheetMissing.en,
  ...messageControl.en,
  ...customers.en,
  ...passwordChange.en,
  ...companyUsers.en,
  ...requestsList.en,
  ...productsList.en,
  ...inventory.en,
  ...saleSheet.en,
  ...stock.en,
  ...owner.en,
  ...reservations.en,
  ...supplierScore.en,
  ...orderView.en,
  ...orderParts.en,
  ...towerBoard.en,
  ...productPhotos.en,
  ...sheetGenerate.en,
  ...notificationsDelete.en,
  ...tableTools.en,
  ...partyPicker.en,
  ...sheetSafety.en,
  ...productSpec.en,
  ...freightTariff.en,
  ...sankhya.en,
  ...sankhyaIntegration.en,
  ...processes.en,
  ...quoteFlow.en,
  ...orderSignature.en,
  ...booking.en,
  ...bookingScreen.en,
  ...bookingLots.en,
  ...gpBook.en,
  ...wantedProduct.en,
  ...customerRequests.en,
  ...supplierRequests.en,
  ...supplierRequestProduct.en,
  ...placeholderName.en,
  ...bookingNcm.en,
  ...bookingForecast.en,
  ...purchaseDemand.en,
  ...supplierSheet.en,
  ...strategySend.en,
  ...strategyPacking.en,
  ...requestFix.en,
  ...strategyCard.en,
  ...strategyBlock.en,
  ...supplierRequestNegotiation.en,
  ...purchaseOrder.en,
  ...purchaseSequence.en,
  ...sampleOrder.en,
  ...desks.en,
  ...artBrief.en,
  ...certAgenda.en,
  ...certMemorial.en,
  ...stepProducts.en,
  ...tableParts.en,
  ...itemSide.en,
  ...stepItems.en,
  ...stepTouch.en,
  ...stepEvent.en,
  ...inspectionSequence.en,
  ...shippingDocs.en,
  ...inspectionSheet.en,
  ...inspectionV2.en,
  ...orderShipping.en,
  ...supplierInvoice.en,
  ...sampleFlow.en,
  ...exwOrigin.en,
  ...bookingBatch.en,
  ...receivingDivergence.en,
  ...delivery.en,
  ...salesOrders.en,
  ...divergenceLots.en,
  ...purchaseRounds.en,
  ...colorVariants.en,
  ...selectionPacking.en,
  ...consultaTerms.en,
  ...consultaVariant.en,
  ...consultaDesk.en,
  ...consultaList.en,
  ...selectionWork.en,
  ...supplierPrimacy.en,
  ...aiReferences.en,
  ...sampling.en,
  ...intro.en,
  ...purchaseHistory.en,
  ...customerRca.en,
  ...listPicker.en,
  ...autoQuote.en,
  ...quickCustomer.en,
  ...orderTerms.en,
  ...requestSheet.en,
  ...requestOrderPlan.en,
  ...customerPayment.en,
  ...orderSale.en,
  ...requestScreens.en,
  ...deliverySchedule.en,
  ...economicGroups.en,
  ...training.en,
  ...portalTabs.en,
  ...profileView.en,
  ...projectManagement.en,
  ...guide.en,
  ...bookWork.en,
  ...externalTeam.en,
  ...accessState.en,
  ...internalTeam.en,
  ...newProduct.en,
  ...partyFamilies.en,
  ...portfolio.en,
  ...tradePlan.en,
  ...salesPanel.en,
  ...turns.en,
  ...negotiationScreen.en,
  ...quotation.en,
  ...orderTable.en,
  ...quoteInnerMaterials.en,
  ...sankhyaRegistry.en,
  ...moneyFx.en,
  ...productRegistration.en,
  ...inquiries.en,
  ...inquiryOrder.en,
  ...registrationLock.en,
  ...agencyPool.en,
  ...photoRequest.en,
  ...productMedia.en,
  ...freightBooking.en,
  ...deliveryDates.en,
  ...etdChange.en,
  ...freightClosing.en,
  ...freightAnswer.en,
  ...settingsTabs.en,
  ...activityDue.en,
  ...familyRules.en,
  ...purchaseCalendar.en,
  ...partyRecord.en,
  ...emailNotices.en,
  ...agencyRates.en,
  ...agencyReview.en,
  ...fileOwner.en,
  ...serviceOrder.en,
  ...partnerDashboards.en,
};
export const modulesZh: Record<keyof typeof modulesPt, string> = {
  ...messages.zh,
  ...uploadFieldZh,
  ...productVariants.zh,
  ...productSheetImport.zh,
  ...notifications.zh,
  ...sourcing.zh,
  ...catalog.zh,
  ...logistics.zh,
  ...reviews.zh,
  ...orders.zh,
  ...vision.zh,
  ...marketing.zh,
  ...operations.zh,
  ...lookup.zh,
  ...ai.zh,
  ...access.zh,
  ...home.zh,
  ...payments.zh,
  ...purchaseSheet.zh,
  ...supplierPayment.zh,
  ...supplierTerms.zh,
  ...packaging.zh,
  ...packagingBrief.zh,
  ...carton.zh,
  ...dateOrder.zh,
  ...financeFx.zh,
  ...pageHelp.zh,
  ...newRequestUi.zh,
  ...passwordReset.zh,
  ...sheetReading.zh,
  ...manufacturerCards.zh,
  ...supplierRanking.zh,
  ...explore.zh,
  ...inspectionReport.zh,
  ...sla.zh,
  ...slaPanel.zh,
  ...partnerTypes.zh,
  ...partnerAccess.zh,
  ...commissions.zh,
  ...approvals.zh,
  ...purchaseFlow.zh,
  ...production.zh,
  ...importFlow.zh,
  ...receiving.zh,
  ...certificationArtwork.zh,
  ...dashboards.zh,
  ...demoAccounts.zh,
  ...accessScreens.zh,
  ...teamAreas.zh,
  ...teamImport.zh,
  ...teamAccess.zh,
  ...requestProduct.zh,
  ...requestDelete.zh,
  ...productDelete.zh,
  ...requestAdd.zh,
  ...pricing.zh,
  ...quoteSheet.zh,
  ...freight.zh,
  ...importTaxes.zh,
  ...errors.zh,
  ...rfq.zh,
  ...rfqStandby.zh,
  ...sourcingStandby.zh,
  ...portalAccess.zh,
  ...supplierTasks.zh,
  ...dieCutStep.zh,
  ...sheetProgress.zh,
  ...requirementFiles.zh,
  ...sheetPhotos.zh,
  ...orderCancel.zh,
  ...requestBatch.zh,
  ...tasksFilter.zh,
  ...pantone.zh,
  ...sheetFill.zh,
  ...productSheet.zh,
  ...sheetRecords.zh,
  ...navGroups.zh,
  ...flow.zh,
  ...orderSummary.zh,
  ...replenishmentSankhya.zh,
  ...rollout.zh,
  ...testSeed.zh,
  ...suggestions.zh,
  ...autoTranslate.zh,
  ...milestones.zh,
  ...milestoneMigration.zh,
  ...entityLinks.zh,
  ...placeholders.zh,
  ...ncmSheet.zh,
  ...i18nSweep.zh,
  ...requestSchedule.zh,
  ...productSuppliers.zh,
  ...sankhyaOrders.zh,
  ...sheetMissing.zh,
  ...messageControl.zh,
  ...customers.zh,
  ...passwordChange.zh,
  ...companyUsers.zh,
  ...requestsList.zh,
  ...productsList.zh,
  ...inventory.zh,
  ...saleSheet.zh,
  ...stock.zh,
  ...owner.zh,
  ...reservations.zh,
  ...supplierScore.zh,
  ...orderView.zh,
  ...orderParts.zh,
  ...towerBoard.zh,
  ...productPhotos.zh,
  ...sheetGenerate.zh,
  ...notificationsDelete.zh,
  ...tableTools.zh,
  ...partyPicker.zh,
  ...sheetSafety.zh,
  ...productSpec.zh,
  ...freightTariff.zh,
  ...sankhya.zh,
  ...sankhyaIntegration.zh,
  ...processes.zh,
  ...quoteFlow.zh,
  ...orderSignature.zh,
  ...booking.zh,
  ...bookingScreen.zh,
  ...bookingLots.zh,
  ...gpBook.zh,
  ...wantedProduct.zh,
  ...customerRequests.zh,
  ...supplierRequests.zh,
  ...supplierRequestProduct.zh,
  ...placeholderName.zh,
  ...bookingNcm.zh,
  ...bookingForecast.zh,
  ...purchaseDemand.zh,
  ...supplierSheet.zh,
  ...strategySend.zh,
  ...strategyPacking.zh,
  ...requestFix.zh,
  ...strategyCard.zh,
  ...strategyBlock.zh,
  ...supplierRequestNegotiation.zh,
  ...purchaseOrder.zh,
  ...purchaseSequence.zh,
  ...sampleOrder.zh,
  ...desks.zh,
  ...artBrief.zh,
  ...certAgenda.zh,
  ...certMemorial.zh,
  ...stepProducts.zh,
  ...tableParts.zh,
  ...itemSide.zh,
  ...stepItems.zh,
  ...stepTouch.zh,
  ...stepEvent.zh,
  ...inspectionSequence.zh,
  ...shippingDocs.zh,
  ...inspectionSheet.zh,
  ...inspectionV2.zh,
  ...orderShipping.zh,
  ...supplierInvoice.zh,
  ...sampleFlow.zh,
  ...exwOrigin.zh,
  ...bookingBatch.zh,
  ...receivingDivergence.zh,
  ...delivery.zh,
  ...salesOrders.zh,
  ...divergenceLots.zh,
  ...purchaseRounds.zh,
  ...colorVariants.zh,
  ...selectionPacking.zh,
  ...consultaTerms.zh,
  ...consultaVariant.zh,
  ...consultaDesk.zh,
  ...consultaList.zh,
  ...selectionWork.zh,
  ...supplierPrimacy.zh,
  ...aiReferences.zh,
  ...sampling.zh,
  ...intro.zh,
  ...purchaseHistory.zh,
  ...customerRca.zh,
  ...listPicker.zh,
  ...autoQuote.zh,
  ...quickCustomer.zh,
  ...orderTerms.zh,
  ...requestSheet.zh,
  ...requestOrderPlan.zh,
  ...customerPayment.zh,
  ...orderSale.zh,
  ...requestScreens.zh,
  ...deliverySchedule.zh,
  ...economicGroups.zh,
  ...training.zh,
  ...portalTabs.zh,
  ...profileView.zh,
  ...projectManagement.zh,
  ...guide.zh,
  ...bookWork.zh,
  ...externalTeam.zh,
  ...accessState.zh,
  ...internalTeam.zh,
  ...newProduct.zh,
  ...partyFamilies.zh,
  ...portfolio.zh,
  ...tradePlan.zh,
  ...salesPanel.zh,
  ...turns.zh,
  ...negotiationScreen.zh,
  ...quotation.zh,
  ...orderTable.zh,
  ...quoteInnerMaterials.zh,
  ...sankhyaRegistry.zh,
  ...moneyFx.zh,
  ...productRegistration.zh,
  ...inquiries.zh,
  ...inquiryOrder.zh,
  ...registrationLock.zh,
  ...agencyPool.zh,
  ...photoRequest.zh,
  ...productMedia.zh,
  ...freightBooking.zh,
  ...deliveryDates.zh,
  ...etdChange.zh,
  ...freightClosing.zh,
  ...freightAnswer.zh,
  ...settingsTabs.zh,
  ...activityDue.zh,
  ...familyRules.zh,
  ...purchaseCalendar.zh,
  ...partyRecord.zh,
  ...emailNotices.zh,
  ...agencyRates.zh,
  ...agencyReview.zh,
  ...fileOwner.zh,
  ...serviceOrder.zh,
  ...partnerDashboards.zh,
};
