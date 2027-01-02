import type { ReactNode } from "react";
import { orderItemCodes } from "@/lib/services/product-codes";
import { contractDocumentReady, isRoundsParent } from "@/lib/purchase-rounds";
import {
  childKey,
  childKindLabel,
  childSortKey,
  orderKindLabel,
} from "@/lib/order-kind";
import { ownsParty } from "@/lib/auth/profile-view";
import { isOrderOpen } from "@/lib/order-status";
import { gateHrefOf } from "@/lib/requirement-gate";
import { stepChatCards } from "./step-chat-cards";
import {
  RealMediaStepAction,
  SalesOfferWork,
  SalesSaleWork,
  SalesSampleWork,
} from "./step-samples-work";
import { productPhotoList } from "@/lib/services/product-list";
import { PhotoGallery } from "./photo-gallery";
import { StepMaterialCard } from "./step-material-card";
import { galleryProps } from "./photo-gallery-props";
import { StepActionBlock, StepActions, StepDoneTable } from "./step-actions";
import { StepDoneActions } from "./step-done-actions";
import { StepHistoryCard } from "./step-history-card";
import { clearImpact, clearableNow } from "@/lib/requirement-clear";
import {
  can,
  canSeeMoney,
  canSeePurchasePrice,
} from "@/lib/auth/function-access";
import { pendingBefore, sequenceOrder } from "@/lib/step-sequence";
import { partyOfRole } from "@/lib/turn";
import { ArtBriefCard } from "./art-brief-card";
import { StepProductsTable } from "./step-products-table";
import { ChatOpenButton } from "./chat-open-button";
import { ActionsTd, ActionsTh, ItemCode } from "./table-parts";
import {
  InspectionRemainderCard,
  OrderShippingCard,
  sampleStages,
} from "./order-shipping-card";
import { ShippingSummaryCard } from "./shipping-summary-card";
import { ManualFile, ProductWorkMaterial } from "./product-work-material";
import { canAccessDocument } from "@/lib/services/documents";
import { productManual } from "@/lib/services/layout-manual";
import { productWorkMedia } from "@/lib/services/product-work-material";
import { agencyReviewCard } from "./agency-review-card";
import { CommercialPhotoCard } from "./commercial-photo-card";
import { StepFlowBar } from "./step-flow-bar";
import { isAgencyWorkKey } from "@/lib/agency-lock";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import { BulkFillNotice } from "./step-bulk-fill-notice";
import { stepProductLanes } from "@/lib/step-products";
import { STEP_BULK_FILL } from "@/lib/step-bulk-fill";
import { isOrderSupplier } from "@/lib/services/order-signature";
import { stepProductRows } from "@/lib/services/step-products";
import { productDues } from "@/lib/services/step-product-dues";
import { CertAgendaCard } from "./cert-agenda-card";
import { CertMemorialCard } from "./cert-memorial-card";
import type { Requirement, User } from "@/lib/db/schema";
import {
  currentMilestone,
  milestoneTitle,
  orderMilestoneText,
  stepOfItem,
} from "@/lib/milestones";
import { requirementLabel, productNameText, type Translate } from "@/i18n";
import { getStore } from "@/lib/db";
import { canViewOrder, isWellmix } from "@/lib/auth/permissions";
import {
  canSubmitRequirement,
  dateBoundsFor,
  datePrerequisite,
} from "@/lib/workflow/engine";
import {
  INSPECTION_SHEET_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  PRODUCTION_VIDEO_KEY,
  RETIRED_INSPECTION_KEYS,
  approvalSourceOf,
  SUPPLIER_CONFORMITY_KEY,
  isRetiredInspectionItem,
  isRoutedLaneKey,
  itemIdOf,
  laneInputKeys,
  LANE_KEYS,
  isSampleMediaKey,
  sampleReviewSources,
  laneKey,
  baseKeyOf,
  isAutoGateKey,
} from "@/lib/purchase-lanes";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  blockLabelKey,
  flowStepOfImportKey,
  flowStepsOf,
  orderInStepHref,
  stepId,
  stepLabelKey,
  type FlowStep,
} from "@/lib/flow";
import { stepWaiting } from "@/lib/requirement-waiting";
import { RequirementForm } from "./requirement-form";
import { ImportFlowCard } from "./import-flow-card";
import { ProductionCard } from "./production-card";
import { EtdChangeCard } from "./etd-change-card";
import { PreProductionSummary } from "./pre-production-summary";
import { autoPreProduction } from "@/lib/pre-production";
import { ReceivingCard } from "./receiving-card";
import { ArtworkCard } from "./artwork-card";
import { FreightOrderCard } from "./freight-order-card";
import { FreightTariffBox, FreightTariffUploadBox } from "./freight-tariff-box";
import { InspectionResultCard } from "./inspection-result-card";
import { InspectionSheetCard } from "./inspection-sheet-card";
import { InspectionProductCard } from "./inspection-product-card";
import { ownScreenOf } from "./flow-step-forms";
import {
  Alert,
  Badge,
  Card,
  Empty,
  LinkButton,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  rowClass,
} from "./ui";
import { brasiliaDay } from "@/lib/dates";

/*
 * O pedido na tela do passo (dono, 14/11/2026; docs/FLOW_MENU.md): a visão é
 * do passo e das necessidades operacionais dele, não do pedido inteiro.
 * Mostra tudo o que o passo tem para este pedido, feito e aberto: os itens
 * de etapa do passo (com o formulário onde ainda dá para agir), os passos do
 * embarque, da origem, da certificação e das amostras do passo e o cartão do
 * passo (produção, recebimento, artes, frete). No passo Pedidos (onde o
 * pedido é criado): só a criação (resumo, itens, programação de compra e os
 * itens da criação). Só a Wellmix.
 *
 * Com o produto da linha (`focus`, o item do pedido; Certificação, dono
 * 14/11/2026): só os itens daquele produto no passo, com o envio da foto ou
 * do arquivo para quem pode; o resto do pedido no passo fica em "Ver tudo".
 */

/** Passos com o "Baixar o contrato" no bloco do pedido (dono, 17/12/2026). */
// O contrato vem antes da Embalagem (dono, 17/12/2026: "podemos remover os
// botões de baixar os contratos, uma vez que isso já tem que estar resolvido
// antes"): o PDF e o Excel ficam só no passo Contrato e em Pedidos.
const CONTRACT_DOWNLOAD_STEPS: ReadonlySet<string> = new Set<string>([]);

const IMPORT_GROUPS = [
  "certification",
  "origin",
  "import",
  "samples",
  // Divergência no recebimento (Armazenagem, mapa E24 a E27).
  "divergence",
] as const;

/** Dois quadros lado a lado no Artwork; o que vier sozinho ocupa a largura. */
function ArtPair({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="@container" data-art-pair={name}>
      <div className="grid items-start gap-3 @2xl:grid-cols-2 [&>*]:min-w-0 @2xl:[&>*:only-child]:col-span-2">
        {children}
      </div>
    </div>
  );
}

/** Os passos da Produção que já mostram a viagem do container. */
const TRIP_STEPS = new Set([
  "production/booking",
  "production/loading",
  "production/cargo-docs",
  "production/shipment",
]);
export async function FlowOrderInStep({
  user,
  step,
  orderId,
  t,
  notices,
  focus = null,
  tariffOrigin = null,
}: {
  user: User;
  step: FlowStep;
  orderId: string;
  t: Translate;
  /** Porto de embarque escolhido no quadro do frete (?tariffOrigin=). */
  tariffOrigin?: string | null;
  /** Produto (item do pedido) do "Resolver" da linha; nulo = tudo do passo. */
  focus?: string | null;
  notices: {
    import: string | null;
    production: string | null;
    receiving: string | null;
    artwork: string | null;
    freight: string | null;
    freightN: number;
    /** Relatório de inspeção: o erro e o aviso da última ação na tabela. */
    sheetError?: string | null;
    sheetDone?: string | null;
    /** Dados do pedido para o booking (dono, 21/12/2026). */
    shippingDone?: string | null;
    /** Pedido de amostras: o bloco da ação ("data" ou "boxes"). */
    shippingAt?: string | null;
    /** Agenda da certificação mudou agora (?certAgenda=saved). */
    certAgendaSaved?: boolean;
    /** Memorial de certificação: o aviso e o erro da última ação. */
    certMemorialDone?: string | null;
    certMemorialError?: string | null;
    /** Vendas → Venda: a entrega acabou de ser agendada (?scheduled=1). */
    salesScheduled?: boolean;
    /** Preenchimento em massa: o resultado e a recusa (?bulk=, ?bulkError=). */
    bulk?: string | null;
    bulkError?: string | null;
  };
}) {
  const store = getStore();
  const order = await store.get("orders", orderId);
  // Parceiro: só o pedido dele (a mesma regra do detalhe do pedido).
  const wellmix = isWellmix(user);
  if (!order || !canViewOrder(user, order)) return null;
  const id = stepId(step);
  const returnTo = orderInStepHref(step, order.id);
  // Inspeção: o relatório por produto é o passo (docs/INSPECTION_SHEET.md,
  // seção 6). Vem antes dos itens: o pedido antigo ganha aqui os itens do
  // relatório e perde os antigos por pedido.
  const inspection = step.block === "production" && step.key === "inspection";
  const sheet =
    inspection && order.status !== "CANCELLED"
      ? await (
          await import("@/lib/services/inspection-sheet")
        )
          .inspectionSheetView(user, order.id)
          .catch(() => null)
      : null;
  // O produto aberto no relatório (dono, 19/12/2026; docs/INSPECTION_SHEET.md,
  // seção 9): a Inspeção não tem itens por produto, então o produto do
  // endereço (`?item=`) é a linha do relatório.
  const sheetIndex =
    sheet && focus ? sheet.lines.findIndex((l) => l.item.id === focus) : -1;
  const sheetLine = sheet && sheetIndex >= 0 ? sheet.lines[sheetIndex] : null;
  // Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
  // seção 11): na Inspeção do pedido de compra e no passo Amostra do pedido
  // de amostras; no Booking, o resumo para o agente de carga.
  const shippingStep =
    (inspection && !order.sampleOrder) ||
    (step.key === "sample" && !!order.sampleOrder);
  const shipping =
    shippingStep && order.status !== "CANCELLED"
      ? await (
          await import("@/lib/services/order-shipping")
        )
          .orderShippingView(user, order.id)
          .catch(() => null)
      : null;
  // O que faltou de uma inspeção parcial fica na Pré-produção (dono,
  // 23/12/2026), de onde o Supplier abre a nova inspeção.
  const remainder =
    step.block === "production" &&
    step.key === "pre-production" &&
    order.status !== "CANCELLED"
      ? await (
          await import("@/lib/services/order-shipping")
        )
          .orderShippingView(user, order.id)
          .then((v) => (v?.awaitingOpen ? v : null))
          .catch(() => null)
      : shipping?.awaitingOpen
        ? shipping
        : null;
  const shippingSummary =
    step.block === "production" && step.key === "booking"
      ? await (
          await import("@/lib/services/order-shipping")
        )
          .shippingSummaryOf(order)
          .catch(() => null)
      : null;
  // Antes da solicitação enviada, o pedido está na Solicitação de Container.
  const bookingSelection =
    wellmix && id === "production/booking" && isOrderOpen(order.status)
      ? await (async () => {
          const { bookingHeldIds, bookingSelectionHref } =
            await import("@/lib/services/freight-booking");
          if (!(await bookingHeldIds([order])).has(order.id)) return null;
          const answered = await store.list("import_steps", {
            filter: { orderId: order.id, key: "booking" },
          });
          return answered.length
            ? null
            : await bookingSelectionHref(user, order);
        })()
      : null;
  const sheetItemId = sheetLine?.item.id ?? null;
  const [requirements, supplier, customer] = await Promise.all([
    store.list("requirements", { filter: { orderId: order.id } }),
    order.supplierId
      ? store.get("parties", order.supplierId)
      : Promise.resolve(null),
    order.customerId
      ? store.get("parties", order.customerId)
      : Promise.resolve(null),
  ]);
  const approvesOwn = (r: Requirement) => {
    // A amostra: a aprovação confere as fotos e o vídeo do fornecedor. Ele a
    // vê, para o produto só aparecer concluído depois de aprovado (dono,
    // 22/12/2026).
    const source = approvalSourceOf(r.key);
    const sources = source ? [source] : sampleReviewSources(r.key);
    return (
      sources.length > 0 &&
      requirements.some(
        (x) =>
          sources.includes(x.key) &&
          (x.role === user.role || canSubmitRequirement(user, order, x)),
      )
    );
  };
  // Itens do passo (fase 5g: pelo passo gravado no item), feitos e abertos;
  // o parceiro só vê os do papel dele (ou os que ele pode fazer).
  const mine = requirements
    // Item antigo da Inspeção substituído pelo relatório: fora da tela.
    .filter((r) => !isRetiredInspectionItem(r))
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026): o aberto do
    // pedido antigo não aparece (o portal o fecha com o do Book).
    .filter((r) => !(baseKeyOf(r.key) === LANE_KEYS.moq && r.status !== "done"))
    .filter(
      (r) =>
        wellmix ||
        r.role === user.role ||
        canSubmitRequirement(user, order, r) ||
        // A aprovação da Wellmix do que é dele (o BL e o embarque da
        // agente de carga, a arte da agência): fica à vista como "Aguardando
        // Analista", para ele saber que o pedido espera a Wellmix (regras
        // de consistência, docs/FLOW_MENU.md, rodada 3).
        approvesOwn(r) ||
        // O que segura uma ação dele (o contrato assinado pela Wellmix antes
        // do fornecedor): à vista como "Aguardando <quem>", para ele saber o
        // que o pedido espera (conferência da rodada 3, 06/12/2026).
        requirements.some(
          (x) =>
            (x.role === user.role || canSubmitRequirement(user, order, x)) &&
            pendingBefore(x.key, requirements).includes(r.key),
        ),
    )
    .filter((r) =>
      flowStepsOf({
        kind: "requirement",
        items: [{ key: r.key, step: r.step }],
      }).some(
        (x) =>
          stepId(x) === id ||
          // Cadastro e fiscal (NCM validado, ficha completa, a aprovação do
          // GP) não têm tela por pedido: são do marco Pedido novo e aparecem
          // no passo dele, os conferidos com o atalho para onde se resolvem
          // (página do pedido, 06/12/2026).
          (id === "order/orders" &&
            wellmix &&
            stepId(x) === "registry/products"),
      ),
    )
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  // Produto da linha: só os itens dele (o link de outro pedido ou de um
  // produto sem itens no passo cai em tudo do passo, com o aviso).
  const focused = focus ? mine.filter((r) => itemIdOf(r.key) === focus) : [];
  const focusOn = focused.length > 0;
  // Inspeção com o relatório: o relatório e a validação estão na tabela, o
  // vídeo e a declaração no passo a passo, e o que foi enviado no formato
  // antigo no histórico; aqui fica só o que sobrar (item da linha).
  const SHEET_KEYS: string[] = [
    INSPECTION_SHEET_SENT_KEY,
    INSPECTION_SHEET_APPROVED_KEY,
  ];
  const WALK_KEYS: string[] = [PRODUCTION_VIDEO_KEY, SUPPLIER_CONFORMITY_KEY];
  const shown = (focusOn ? focused : mine).filter(
    (r) =>
      !sheet ||
      !(
        SHEET_KEYS.includes(r.key) ||
        WALK_KEYS.includes(r.key) ||
        RETIRED_INSPECTION_KEYS.includes(r.key) ||
        r.key === "inspection_review"
      ),
  );
  const walk = sheet
    ? WALK_KEYS.map((k) => mine.find((r) => r.key === k)).filter(
        (r): r is Requirement => !!r,
      )
    : [];
  // Depois do envio, volta ao mesmo produto.
  const formReturnTo = focusOn
    ? orderInStepHref(step, order.id, focus)
    : returnTo;
  // Arquivos: dos itens feitos e os que a validação e a arte final usam.
  const docIds = new Set<string>();
  for (const r of mine) {
    if (r.documentId) docIds.add(r.documentId);
    for (const input of laneInputKeys(r.key, requirements))
      docIds.add(input.documentId);
  }
  const docs = docIds.size
    ? await store.list("documents", { filter: { id: [...docIds] } })
    : [];
  const docOf = (did: string | null) =>
    (did && docs.find((d) => d.id === did)) || null;
  // "Já feito" com a foto em miniatura (dono, 17/12/2026): todas as imagens
  // do item, a principal primeiro (as do "+" do Die Cut também), como a
  // miniatura dos produtos do portal.
  const doneFileIds = mine
    .filter(
      (r) =>
        r.status === "done" &&
        !!r.documentId &&
        (r.type === "file" || r.type === "photo"),
    )
    .map((r) => r.id);
  const attached = doneFileIds.length
    ? await store
        .list("documents", { filter: { requirementId: doneFileIds } })
        .catch(() => [])
    : [];
  const imagesOf = (r: Requirement) =>
    attached
      .filter(
        (d) => d.requirementId === r.id && (d.mime ?? "").startsWith("image/"),
      )
      .sort(
        (a, b) =>
          Number(b.id === r.documentId) - Number(a.id === r.documentId) ||
          b.createdAt.localeCompare(a.createdAt),
      );
  const routing = mine.some((r) => isRoutedLaneKey(r.key))
    ? await import("@/lib/services/cert-art-routing")
    : null;
  const ctx = routing ? await routing.loadRoutingContext() : null;
  // Fase 5d: liberado pelo marco do item, não pela etapa em andamento.
  const { orderRelease } = await import("@/lib/services/order-milestones");
  const { requirementReleased } = await import("@/lib/milestone-release");
  const released = await orderRelease(order.id);
  const release = released?.release ?? null;
  // Marco atual pelos marcos (o primeiro em andamento), não pela etapa
  // antiga do pedido (dono, 30/11/2026: pedido em Inspeção aparecia como
  // "13. Embarque").
  const headMilestone = released
    ? currentMilestone(released.views, order.status)
    : null;
  const live = (r: Requirement) =>
    !!release && requirementReleased(order, r, release);
  // Quem pode enviar a ação (e refazer a já feita enquanto o marco deixa).
  // O arquivo que veio da agência ou de outro parceiro, a Wellmix não troca,
  // não acrescenta nem exclui (dono, 31/12/2026; `file-owner.ts`).
  const { lockedFiles, tookOverArt } =
    await import("@/lib/services/file-owner");
  const locked = await lockedFiles(
    user,
    mine.map((r) => r.documentId),
    docs,
  );
  const partnerFile = (r: Requirement) =>
    !!r.documentId &&
    locked.has(r.documentId) &&
    !(isAgencyWorkKey(r.key) && tookOverArt(user, order));
  const mayRedo = (r: Requirement) =>
    live(r) &&
    canSubmitRequirement(user, order, r) &&
    !partnerFile(r) &&
    (!routing ||
      !ctx ||
      !isRoutedLaneKey(r.key) ||
      routing.canActOnLane(user, r.key, order, ctx, requirements));
  const canAct = (r: Requirement) => r.status !== "done" && mayRedo(r);
  // O que a tarefa ainda espera, com a etapa aberta (a mesma regra do
  // detalhe do pedido): a validação espera a arte; a arte final, a
  // validação e o certificado; a aprovação da arte antiga, a arte.
  const waitingOf = (r: Requirement) =>
    live(r)
      ? stepWaiting(t, r, requirements, order.flow === "supplier_request")
      : null;

  // Pedido, depois produto (dono, 05/12/2026; docs/FLOW_MENU.md): nos
  // passos com itens por produto, a tabela dos produtos do pedido; sem um
  // produto aberto e com mais de um, a lista embaixo fica só com os itens do
  // pedido inteiro, e cada produto resolve os dele na tela só dele.
  const productLanes = stepProductLanes(id);
  const productRows = productLanes
    ? await stepProductRows({
        user,
        order,
        stepId: id,
        requirements: mine,
        all: requirements,
        mine: canAct,
        waiting: (r) => !!waitingOf(r),
        hrefOf: (itemId) => orderInStepHref(step, order.id, itemId),
        dueOf: await productDues(user, step, order.id),
        // O que foi preenchido, embaixo do "Concluído" (dono, 17/12/2026):
        // a foto em miniatura (as do item, a principal primeiro), o arquivo
        // que não é foto ou o texto; e quem pode refazer, pela regra do
        // "Editar" do "Já feito" (o preenchimento em massa também altera).
        cellValueOf: (r) => {
          const doc = docOf(r.documentId);
          if (doc) {
            const images = imagesOf(r).map((d) => d.id);
            return {
              text: null,
              images,
              file: (doc.mime ?? "").startsWith("image/")
                ? null
                : { id: doc.id, name: doc.name },
            };
          }
          if (!r.value || r.type === "approval" || r.type === "confirm")
            return null;
          const text =
            r.type === "date"
              ? formatDate(r.value, t)
              : r.type === "number" && Number.isFinite(Number(r.value))
                ? Number(r.value).toLocaleString(t.intl)
                : r.value;
          return {
            text,
            images: [],
            file: null,
          };
        },
        redo: mayRedo,
      }).catch(() => [])
    : [];
  const byProduct = productRows.length > 1 && !focusOn;
  const focusRow = focusOn
    ? (productRows.find((p) => p.itemId === focus) ?? null)
    : null;
  // Pedido de amostras: os dados do pedido e as caixas são do pedido inteiro,
  // fora da tela de um produto só.
  const sample = shipping?.kind === "sample" && !focusRow ? shipping : null;
  const shippingNotice = (part: "data" | "boxes") =>
    notices.shippingAt === part
      ? {
          error: notices.sheetError ?? null,
          done: notices.shippingDone ?? null,
        }
      : {};
  // Foto comercial da agência no produto aberto do Artwork (dono, 20/12/2026).
  const commercialItem =
    focusRow && id === "order/art"
      ? await store.get("order_items", focusRow.itemId).catch(() => null)
      : null;

  // Na Arte, o produto aberto mostra a foto em alta do fornecedor e o
  // certificado ao lado da arte (o material da agência). O die cut fica nas
  // fotos do produto, no quadro de cima (dono, 02/01/2027).
  const materialIds =
    focusRow && id === "order/art"
      ? [LANE_KEYS.hdPhoto, LANE_KEYS.certificate]
          .map(
            (base) =>
              requirements.find((x) => x.key === laneKey(base, focusRow.itemId))
                ?.documentId,
          )
          .filter((x): x is string => !!x)
      : [];
  const materialDocs = new Map(
    (materialIds.length
      ? await store
          .list("documents", { filter: { id: materialIds } })
          .catch(() => [])
      : []
    ).map((d) => [d.id, d]),
  );
  const materialDoc = (base: string) =>
    focusRow
      ? materialDocs.get(
          requirements.find((x) => x.key === laneKey(base, focusRow.itemId))
            ?.documentId ?? "",
        )
      : undefined;
  const hdPhotoDoc = materialDoc(LANE_KEYS.hdPhoto);
  const listed = byProduct
    ? shown.filter((r) => itemIdOf(r.key) === null)
    : shown;
  // Passos do embarque, da origem, da certificação e das amostras do passo.
  const importFlow = await import("@/lib/services/import-flow");
  const importViews =
    order.status === "CANCELLED"
      ? []
      : (
          await Promise.all(
            IMPORT_GROUPS.map((g) =>
              importFlow.importFlowView(user, order, g).catch(() => []),
            ),
          )
        )
          .flat()
          .filter((v) => {
            const s = flowStepOfImportKey(v.template.key);
            return s && stepId(s) === id;
          })
          // Retirada das amostras: a data vai nos dados do pedido para o
          // booking; o passo do pedido fecha sozinho.
          .filter(
            (v) => !(v.template.key === "samples_picked" && productRows.length),
          )
          // Do pedido inteiro: fora da visão de um produto (têm linha própria).
          .filter(() => !focusOn);
  // Recebimento das amostras (dono, 22/12/2026): no pedido de amostras, o
  // quadro só aparece com a retirada fechada; antes, nada nele se resolve.
  const samplePickup = !!order.sampleOrder && id === "production/sample";
  const awaitingPickup =
    samplePickup &&
    !!productRows.length &&
    !(
      await store.list("import_steps", {
        filter: { orderId: order.id, key: "samples_picked" },
        limit: 1,
      })
    )[0]?.value;

  // Cartão do passo para este pedido.
  // Produção: a Wellmix e o fornecedor do pedido (a regra do pedido).
  // A produção (fábrica, início, ETD, acompanhamento) é do pedido: a inspeção
  // no passo Produção mostra a dele.
  const productionOrder =
    (id === "production/production" && order.splitOfOrderId
      ? await store.get("orders", order.splitOfOrderId)
      : null) ?? order;
  const production =
    (wellmix ||
      (user.role === "supplier" && ownsParty(user, order.supplierId))) &&
    step.block === "production" &&
    ["pre-production", "production", "inspection"].includes(step.key)
      ? await (
          await import("@/lib/services/production")
        )
          .productionView(productionOrder)
          .catch(() => null)
      : null;
  // Frete pelo tarifário (saiu dos marcos do pedido, dono, 06/12/2026): no
  // passo Booking, e no Embarque com o Booking já feito, até o embarque
  // concluir. A Wellmix compara as tabelas; o agente de carga do pedido manda a
  // planilha dela.
  const tariffStep =
    id === "production/booking" || id === "production/shipment";
  const tariffMilestones =
    tariffStep && isOrderOpen(order.status)
      ? await store
          .list("order_milestones", { filter: { orderId: order.id } })
          .catch(() => [])
      : [];
  const tariffOpen =
    tariffStep &&
    isOrderOpen(order.status) &&
    !tariffMilestones.some(
      (r) => r.key === "shipment" && r.status === "done",
    ) &&
    (id === "production/booking" ||
      tariffMilestones.some((r) => r.key === "booking" && r.status === "done"));
  const freightTariff = await (async () => {
    if (!tariffOpen) return null;
    const svc = await import("@/lib/services/freight-tariff");
    if (wellmix)
      return {
        kind: "compare" as const,
        view: await svc
          .orderTariffView(user, order, tariffOrigin?.slice(0, 80) ?? null)
          .catch((error: unknown): "failed" => {
            console.error("orderTariffView failed", error);
            return "failed";
          }),
      };
    if (
      user.role === "logistics" &&
      !!user.partyId &&
      ownsParty(user, order.logisticsId)
    )
      return {
        kind: "upload" as const,
        status: await svc.myTariffStatus(user).catch((): "failed" => "failed"),
      };
    return null;
  })();
  // Inspeção no formato antigo (medidas e fotos por pedido): só como
  // histórico, quando o pedido tem algo enviado nele.
  const legacyReport =
    wellmix && inspection
      ? await (
          await import("@/lib/services/inspection-report")
        )
          .inspectionReport(order.id)
          .catch(() => null)
      : null;
  const report =
    legacyReport &&
    (legacyReport.rows.length ||
      legacyReport.photos.length ||
      legacyReport.review)
      ? legacyReport
      : null;
  const receivingSvc = await import("@/lib/services/receiving");
  const receiving =
    wellmix &&
    step.block === "delivery" &&
    (step.key === "storage" || step.key === "return") &&
    receivingSvc.receivingApplies(
      order,
      await store
        .list("order_milestones", { filter: { orderId: order.id } })
        .catch(() => []),
    )
      ? await receivingSvc.receivingView(order)
      : null;
  const artworkSvc = await import("@/lib/services/artwork");
  const artwork =
    step.block === "order" &&
    step.key === "art" &&
    order.status !== "CANCELLED" &&
    order.status !== "ORDER_CREATED" &&
    artworkSvc.canFixArt(user, order)
      ? await artworkSvc.artworkView(user, order).catch(() => null)
      : null;
  // Briefing da arte (dono, 04/12/2026, H05): no passo Arte, para a
  // Wellmix e para quem faz a arte do pedido.
  const artBrief =
    step.block === "order" && step.key === "art" && order.status !== "CANCELLED"
      ? await (
          await import("@/lib/services/art-brief")
        )
          .artBriefView(user, order)
          .catch(() => null)
      : null;
  // Agenda da certificação (dono, 04/12/2026, H05): no passo Certificação,
  // para a Wellmix, a certificadora e o despachante do pedido.
  const certAgenda =
    step.block === "order" && step.key === "certification"
      ? await (
          await import("@/lib/services/cert-agenda")
        )
          .certAgendaOf(user, order)
          .catch(() => null)
      : null;
  // Memorial de certificação por produto (dono, 06/12/2026): no passo
  // Certificação, para a Wellmix e a certificadora do pedido.
  const certMemorial =
    step.block === "order" && step.key === "certification"
      ? await (
          await import("@/lib/services/cert-memorial")
        )
          .certMemorialView(user, order)
          .catch((error) => {
            console.error("certMemorialView", order.id, error);
            return null;
          })
      : null;
  const freight =
    wellmix &&
    step.block === "production" &&
    step.key === "logistics" &&
    order.status !== "CANCELLED";

  // Nomes de quem enviou e validou (passos e produção).
  const userIds = new Set<string>();
  for (const v of importViews) {
    if (v.step?.submittedByUserId) userIds.add(v.step.submittedByUserId);
    if (v.step?.validatedByUserId) userIds.add(v.step.validatedByUserId);
  }
  for (const f of production?.track?.followups ?? []) userIds.add(f.byUserId);
  for (const r of mine)
    if (r.submittedByUserId) userIds.add(r.submittedByUserId);
  if (report)
    JSON.stringify(report, (key, value) => {
      if (key.endsWith("UserId") && typeof value === "string")
        userIds.add(value);
      return value;
    });
  const names = new Map(
    (userIds.size
      ? await store.list("users", { filter: { id: [...userIds] } })
      : []
    ).map((u) => [u.id, u.name]),
  );
  const name = (uid: string | null | undefined) =>
    (uid && names.get(uid)) || "—";

  // Passo Pedidos (criação): resumo, itens e programação de compra.
  const creation = wellmix && step.block === "order" && step.key === "orders";
  const items = creation
    ? await store.list("order_items", { filter: { orderId: order.id } })
    : [];
  // O código em cinza embaixo do nome dos produtos (P17).
  const codes = await orderItemCodes([order.id]);
  // Foto na primeira coluna da tabela dos produtos (regra 4 do padrão,
  // docs/FLOW_MENU.md): a primeira do catálogo, como a tabela dos produtos
  // do passo.
  const itemPhotos = new Map<string, string>();
  if (creation && items.length) {
    const ids = [
      ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
    ];
    const [products, photos] = ids.length
      ? await Promise.all([
          store.list("products", { filter: { id: ids } }),
          store
            .list("product_photos", { filter: { productId: ids } })
            .catch(() => []),
        ])
      : [[], []];
    for (const p of products) {
      const first = productPhotoList(p, photos)[0]?.documentId;
      if (first) itemPhotos.set(p.id, first);
    }
  }
  const { OrderRoundsSection } = creation
    ? await import("@/app/app/orders/[id]/_components/rounds")
    : { OrderRoundsSection: null };

  // Vendas → Amostras e as fotos reais de Produção → Amostra: a ação no
  // pedido no passo (conferência dos passos estacionados, 07/12/2026).
  const samplesWork =
    order.status === "CANCELLED" || focusOn
      ? null
      : id === "sales/samples"
        ? await SalesSampleWork({ t, user, order, returnTo })
        : id === "sales/offers"
          ? await SalesOfferWork({ t, user, order, returnTo })
          : id === "sales/sale"
            ? await SalesSaleWork({
                t,
                user,
                order,
                returnTo,
                error: notices.sheetError,
                scheduled: !!notices.salesScheduled,
              })
            : id === "production/sample"
              ? await RealMediaStepAction({ t, user, order })
              : null;
  const nothing =
    !samplesWork &&
    !shown.length &&
    !sheet &&
    !importViews.length &&
    !production &&
    !receiving &&
    !artwork &&
    !freight &&
    !creation;

  // Passo do pedido inteiro, sem tabela de produtos: os produtos, a carga e
  // os arquivos do embarque, para quem trabalha (dono, 23/12/2026).
  const material =
    ["order", "production", "delivery"].includes(step.block) &&
    order.status !== "CANCELLED" &&
    !productRows.length &&
    !focusOn &&
    !sheet &&
    !creation &&
    !receiving
      ? await (
          await import("@/lib/services/step-material")
        )
          .stepMaterial(
            user,
            order,
            step.block === "delivery" || TRIP_STEPS.has(id),
          )
          .catch((error: unknown) => {
            console.error("stepMaterial", order.id, error);
            return null;
          })
      : null;

  // O designer pode ser da agência ou da Wellmix (dono, 05/12/2026): o da
  // Wellmix não está na conversa do portal, que é com quem é de fora.
  const wellmixDesigner =
    artwork?.designer && isWellmix(artwork.designer) ? artwork.designer : null;
  // A arte do produto aberto já foi aprovada (a validação da Wellmix)?
  const artApproved =
    !!focusRow &&
    requirements.some(
      (r) =>
        r.key === laneKey(LANE_KEYS.artReview, focusRow.itemId) &&
        r.status === "done",
    );
  const focusIssues =
    !!focusRow &&
    !!artwork?.items.some(
      ({ item, issues }) => item.id === focusRow.itemId && issues.length > 0,
    );
  // O certificado do produto e o selo que a certificadora enviou no pedido:
  // quem faz a arte baixa os dois aqui (dono, 02/01/2027).
  const sealId =
    focusRow && id === "order/art"
      ? await importFlow.sealDocumentId(order.id)
      : null;
  const sealDoc = sealId ? await store.get("documents", sealId) : null;
  const productCertificate = materialDoc(LANE_KEYS.certificate);
  const certificateDocs = [
    ...(productCertificate ? [productCertificate] : []),
    ...(sealDoc &&
    sealDoc.id !== productCertificate?.id &&
    (await canAccessDocument(user, sealDoc))
      ? [sealDoc]
      : []),
  ];
  // Dados do produto para a arte (medidas, cores, EAN e selo), no quadro do
  // material, sem a tabela do briefing (dono, 05/12/2026).
  const focusFacts =
    focusRow && artBrief
      ? (artBrief.products.find((p) => p.itemId === focusRow.itemId) ?? null)
      : null;

  const focusProduct =
    focusFacts && commercialItem?.productId
      ? await store.get("products", commercialItem.productId).catch(() => null)
      : null;
  const [focusMedia, focusManual] = focusProduct
    ? await Promise.all([
        productWorkMedia(focusProduct, { kind: "order", id: order.id }),
        productManual(focusProduct, { kind: "order", id: order.id }),
      ])
    : [[], null];
  const moreHdPhotos = (focusFacts?.hdPhotos ?? []).filter(
    (f) => f.id !== hdPhotoDoc?.id,
  );

  /**
   * As ações do passo no pedido inteiro (dono, 05/12/2026: "o nível de todas
   * as ações do pedido, necessárias naquele passo, com inputs inteligentes
   * ... e se houver ordem e dependência (ver o Mapa), aparecer apenas à
   * medida que o pré-requisito foi satisfeito"): na ordem do Mapa, só as que
   * já podem ser feitas, cada uma com quem faz e o formulário do tipo dela;
   * as que esperam outra ficam escondidas (só a contagem); o que já foi
   * feito, numa tabela embaixo.
   */
  // Atalho do item automático (só a Wellmix, no pedido de compra).
  const gateItems =
    wellmix &&
    order.flow === "supplier_request" &&
    requirements.some((r) => isAutoGateKey(r.key) && r.status !== "done")
      ? await store.list("order_items", { filter: { orderId: order.id } })
      : [];
  const gateOf = (r: Requirement) =>
    gateItems.length && r.status !== "done"
      ? gateHrefOf(order.id, r, gateItems)
      : null;
  // O MOQ e o prazo fechados pelo portal com o combinado na consulta só se
  // editam (limpos, voltariam fechados).
  const autoMoqLeadTime =
    order.flow === "supplier_request" &&
    !(await (await import("@/lib/settings")).getSettings())
      .orderRecheckMoqLeadTime;
  // O pedido mínimo e o prazo vêm preenchidos com o combinado na consulta
  // (dono, 17/12/2026: o campo na própria tela, no lugar do atalho para o
  // quadro Die Cut, que saiu): quem envia confere e envia.
  const isTerms = (r: Requirement) =>
    baseKeyOf(r.key) === LANE_KEYS.moq ||
    baseKeyOf(r.key) === LANE_KEYS.leadTime;
  const negotiated =
    order.flow === "supplier_request" &&
    mine.some((r) => r.status !== "done" && isTerms(r))
      ? await (
          await import("@/lib/services/die-cut-step")
        )
          .negotiatedTerms(order)
          .catch(() => null)
      : null;
  const negotiatedOf = (r: Requirement) => {
    const item = itemIdOf(r.key);
    const terms = item && isTerms(r) ? negotiated?.get(item) : null;
    const n = baseKeyOf(r.key) === LANE_KEYS.moq ? terms?.moq : terms?.days;
    return n != null ? String(n) : undefined;
  };
  /** Data: os limites das outras datas já informadas do pedido. */
  const boundsOf = (r: Requirement) =>
    r.type === "date"
      ? dateBoundsFor(
          stepOfItem(r) ?? "",
          r.key,
          (st, key) =>
            requirements.find(
              (x) =>
                x.key === key && x.status === "done" && stepOfItem(x) === st,
            )?.value ?? null,
        )
      : undefined;
  // Editar e limpar a linha do "Já feito" (dono, 17/12/2026): quem pode
  // refazer a ação; a decisão de aprovação, só a Wellmix refaz.
  const doneActions = (r: Requirement) => {
    if (!mayRedo(r) || (r.type === "approval" && !wellmix)) return null;
    const own = ownScreenOf(r.key, order.id);
    const edit = own ? own : r.type === "confirm" ? null : ("form" as const);
    const clear =
      clearableNow(r.key, { autoMoqLeadTime }) &&
      clearImpact(r.key, requirements).blockers.length === 0;
    // "+" de fotos a mais na faca e na foto em alta (era do quadro Die Cut).
    const addPhotos =
      order.flow === "supplier_request" &&
      (baseKeyOf(r.key) === LANE_KEYS.dieCut ||
        baseKeyOf(r.key) === LANE_KEYS.hdPhoto);
    if (!edit && !clear && !addPhotos) return null;
    return (
      <StepDoneActions
        t={t}
        requirement={r}
        label={requirementLabel(t, r)}
        orderId={order.id}
        returnTo={formReturnTo}
        edit={edit}
        clear={clear}
        addPhotos={addPhotos}
        dateBounds={boundsOf(r)}
      />
    );
  };
  const guidedActions = (rows: Requirement[]) => {
    const ordered = sequenceOrder(rows);
    const held = (r: Requirement) =>
      pendingBefore(r.key, requirements).length > 0 ||
      !!waitingOf(r) ||
      // Data que espera outra do mesmo passo (a chegada só depois do
      // embarque, para nunca ficar antes dela; a mesma regra do pedido).
      (r.type === "date" &&
        (() => {
          const pre = datePrerequisite(stepOfItem(r) ?? "", r.key);
          return (
            !!pre &&
            requirements.some((x) => x.key === pre.key && x.status !== "done")
          );
        })());
    const done = ordered.filter((r) => r.status === "done");
    const open = ordered.filter((r) => r.status !== "done" && !held(r));
    const later = ordered.filter((r) => r.status !== "done" && held(r));
    const viewerParty = wellmix ? "wellmix" : partyOfRole(user.role);
    const who = (r: Requirement) => t(`role.${r.role}` as DictionaryKey);
    return (
      <StepActions
        t={t}
        later={later.length}
        open={open.map((r) => {
          const own = ownScreenOf(r.key, order.id);
          const act = canAct(r);
          const files = laneInputKeys(r.key, requirements).flatMap((input) => {
            const file = docOf(input.documentId);
            return file ? [{ label: input.label, file }] : [];
          });
          return (
            <StepActionBlock
              key={r.id}
              t={t}
              title={requirementLabel(t, r)}
              by={who(r)}
              optional={r.required === false}
              // A Wellmix registrando no lugar de quem é de fora: dito.
              onBehalf={
                act &&
                !!partyOfRole(r.role) &&
                partyOfRole(r.role) !== viewerParty
              }
              rejected={r.status === "rejected" ? (r.note ?? true) : null}
              facts={
                files.length
                  ? files.map(({ label, file }) => (
                      <span key={file.id} className="mr-3 inline-block">
                        {t(label)}:{" "}
                        <TextLink
                          href={`/api/files/${file.id}`}
                          target="_blank"
                        >
                          {file.name} (v{file.version})
                        </TextLink>
                      </span>
                    ))
                  : null
              }
              data={{
                "data-flow-order-requirement": r.key,
                "data-flow-order-item": itemIdOf(r.key) ?? undefined,
                "data-status": r.status,
              }}
            >
              {gateOf(r) ? (
                // Item que o sistema conclui sozinho: o atalho para a tela
                // onde se resolve (o NCM, a ficha, o sinal, o relatório).
                <LinkButton
                  href={gateOf(r)!.href}
                  variant="secondary"
                  data-requirement-gate={baseKeyOf(r.key)}
                >
                  {t(gateOf(r)!.label)}
                </LinkButton>
              ) : act ? (
                own ? (
                  <LinkButton href={own.href} variant="secondary">
                    {t(own.label)}
                  </LinkButton>
                ) : (
                  <RequirementForm
                    requirement={r}
                    orderId={order.id}
                    t={t}
                    returnTo={formReturnTo}
                    // Datas já informadas (chegada ≥ embarque, entrega ≥
                    // chegada), a mesma regra do pedido.
                    dateBounds={boundsOf(r)}
                    defaultValue={negotiatedOf(r)}
                  />
                )
              ) : null}
            </StepActionBlock>
          );
        })}
        done={
          <StepDoneTable
            t={t}
            rows={done.map((r) => {
              const doc = docOf(r.documentId);
              const images = doc ? imagesOf(r) : [];
              const docIsImage = (doc?.mime ?? "").startsWith("image/");
              return {
                key: r.id,
                action: requirementLabel(t, r),
                info: doc ? (
                  <span
                    className="inline-flex flex-wrap items-center gap-2"
                    data-step-done-file={docIsImage ? "image" : "file"}
                  >
                    {images.length ? (
                      <PhotoGallery
                        name={requirementLabel(t, r)}
                        className="h-10 w-10"
                        {...galleryProps(
                          t,
                          images.map((d) => ({ documentId: d.id, kind: null })),
                        )}
                      />
                    ) : null}
                    {docIsImage && images.length ? null : (
                      <TextLink href={`/api/files/${doc.id}`} target="_blank">
                        {doc.name} (v{doc.version})
                      </TextLink>
                    )}
                  </span>
                ) : r.value && r.type !== "confirm" && r.type !== "approval" ? (
                  r.type === "date" ? (
                    formatDate(r.value, t)
                  ) : (
                    r.value
                  )
                ) : r.type === "approval" ? (
                  t("stepActions.approved")
                ) : (
                  "—"
                ),
                by: r.submittedByUserId ? name(r.submittedByUserId) : "—",
                at: r.submittedAt ? formatDate(r.submittedAt, t) : "—",
                actions: doneActions(r),
                data: {
                  "data-flow-order-requirement": r.key,
                  "data-flow-order-item": itemIdOf(r.key) ?? undefined,
                  "data-status": r.status,
                },
              };
            })}
          />
        }
      />
    );
  };

  const actionsCard = listed.length ? (
    <Card
      title={t(
        focusRow && id === "order/art"
          ? "req.art"
          : focusOn
            ? "flow.order.focus.title"
            : "stepActions.title",
      )}
    >
      {focusOn ? (
        <p className="mb-1 text-xs text-zinc-500" data-flow-order-focus>
          {t("flow.order.focus.hint")}
        </p>
      ) : null}
      {/* O produto aberto também no quadro guiado (regra 8 do
              padrão): na ordem das raias, com quem faz e o formulário. */}
      {guidedActions(listed)}
    </Card>
  ) : null;

  // Coluna da direita (dono, 05/12/2026: "as ações de gravar o briefing e
  // vincular o designer deveriam ficar numa coluna à direita, como é de
  // costume"): no pedido da Arte, o briefing da Seleção (só o texto) e o
  // designer, sem repetir os produtos; no produto aberto, a conversa dele.
  const orderSide =
    !focusRow && productRows.length && (artBrief || artwork) ? (
      <>
        {artBrief ? (
          <ArtBriefCard t={t} orderId={order.id} view={artBrief} part="order" />
        ) : null}
        {artwork ? (
          <ArtworkCard
            codes={codes}
            t={t}
            order={order}
            view={artwork}
            wellmix={wellmix}
            notice={notices.artwork}
            returnTo={returnTo}
            part="designer"
          />
        ) : null}
      </>
    ) : null;
  // A conversa do passo, à direita (dono, 05/12/2026): com cada parte do
  // passo pelo Mapa, presa ao pedido neste passo ou ao produto aberto.
  const chatCards = await stepChatCards({
    t,
    user,
    order,
    stepId: id,
    stepLabel: t(stepLabelKey(step)),
    orderItemId: focusRow?.itemId ?? null,
    // No produto do relatório, a conversa é a do pedido no passo (uma só,
    // à vista também na tabela); o envio volta ao produto aberto.
    returnTo: focusRow
      ? formReturnTo
      : sheetItemId
        ? orderInStepHref(step, order.id, sheetItemId)
        : returnTo,
    notes:
      id === "order/art" && wellmixDesigner
        ? {
            agency: t("stepProducts.wellmixDesigner", {
              name: wellmixDesigner.name,
            }),
          }
        : undefined,
  });
  // Histórico do passo (dono, 17/12/2026): acima das conversas, o que
  // aconteceu com as ações do passo (ou do produto aberto) que quem vê
  // enxerga, pela auditoria.
  const history = await (
    await import("@/lib/services/step-history")
  )
    .stepHistory(focusOn ? focused : mine)
    .catch((error: unknown) => {
      console.error("stepHistory", order.id, error);
      return null;
    });
  // 1º acesso e 1º download de cada login no passo (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): no produto aberto, só os dele.
  const touches = await (
    await import("@/lib/services/step-touch")
  )
    .stepTouchHistory({
      user,
      stepId: id,
      subject: "order",
      subjectIds: [order.id],
      itemId: focusRow ? focusRow.itemId : sheetItemId,
    })
    .catch((error: unknown) => {
      console.error("stepTouchHistory", order.id, error);
      return [];
    });
  // As fotos que entraram e saíram, os envios e as rodadas de validação
  // (dono, 28/12/2026).
  const events = await (
    await import("@/lib/services/step-events")
  )
    .stepEvents(order.id, {
      step: id,
      itemId: focusRow ? focusRow.itemId : sheetItemId,
    })
    .catch((error: unknown) => {
      console.error("stepEvents", order.id, error);
      return [];
    });
  // Na tabela dos produtos, a 1ª vez de cada produto (a tela só dele e os
  // arquivos dele), pela regra de quem vê.
  const productTouches =
    productRows.length && !focusRow
      ? await (
          await import("@/lib/services/step-touch")
        )
          .stepTouchCells({
            user,
            subject: "order",
            subjectIds: [order.id],
            stepIds: [id],
            keyOf: (r) => r.itemId,
          })
          .catch(() => null)
      : null;
  // Passo Embalagem e Artwork (dono, 17/12/2026): a conversa de cada
  // produto entre a Agência e o Supplier (a Wellmix assiste) e, na
  // Embalagem, a data do 1º envio do fornecedor em cada linha.
  const { PRODUCT_CHAT_STEPS, productChatSideOf } =
    await import("@/lib/services/product-chat");
  const productChat =
    productRows.length &&
    !focusRow &&
    (PRODUCT_CHAT_STEPS as readonly string[]).includes(id) &&
    productChatSideOf(user, order)
      ? { orderId: order.id, stepId: id }
      : null;
  const firstFills =
    productRows.length && !focusRow && id === "order/art-material"
      ? await (
          await import("@/lib/services/step-products")
        )
          .firstSupplierFills(order, id, requirements)
          .catch((error: unknown) => {
            console.error("firstSupplierFills", order.id, error);
            return null;
          })
      : null;
  const historyCard =
    history &&
    (history.length ||
      touches.length ||
      events.length ||
      focusRow ||
      orderSide ||
      chatCards) ? (
      <StepHistoryCard
        t={t}
        entries={history}
        touches={touches}
        events={events}
        itemNames={
          new Map([
            ...productRows.map((p) => [p.itemId, p.name] as const),
            // Inspeção: o produto aberto pelo relatório.
            ...(sheet?.lines ?? []).map(
              (l) => [l.item.id, productNameText(t, l.item.name)] as const,
            ),
          ])
        }
        product={!!focusRow || !!sheetItemId}
      />
    ) : null;
  // Baixar o contrato (dono, 17/12/2026): no passo Embalagem, para quem
  // abre o documento do pedido e baixa as duas folhas (a Wellmix e o
  // fornecedor do pedido).
  // Só o documento dos pedidos que vão para a produção (dono, 17/12/2026):
  // no pai da programação, os dos filhos que já têm o documento (a 1ª
  // entrega e o pedido de amostras desde que nascem); nunca o do pai.
  const contractDocs: Array<{ id: string; label: string | null; key: string }> =
    !(
      CONTRACT_DOWNLOAD_STEPS.has(id) &&
      order.flow === "supplier_request" &&
      (wellmix || isOrderSupplier(user, order))
    )
      ? []
      : contractDocumentReady(order)
        ? [{ id: order.id, label: null, key: "self" }]
        : isRoundsParent(order)
          ? (
              await getStore().list("orders", {
                filter: { parentOrderId: order.id },
              })
            )
              .filter(
                (o) => o.status !== "CANCELLED" && contractDocumentReady(o),
              )
              .sort((a, b) => childSortKey(a) - childSortKey(b))
              .map((o) => ({
                id: o.id,
                key: childKey(o),
                label: `${childKindLabel(t, o)}:`,
              }))
          : [];
  const contractDownload = contractDocs.length > 0;
  const aside =
    focusRow || orderSide || chatCards || historyCard ? (
      <aside
        className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20"
        data-flow-order-side={focusRow ? "product" : "order"}
      >
        {historyCard}
        {chatCards}
        {focusRow && artBrief ? (
          <ArtBriefCard
            t={t}
            orderId={order.id}
            view={artBrief}
            part="product"
            itemId={focusRow.itemId}
          />
        ) : null}
        {orderSide}
      </aside>
    ) : null;

  // O produto do relatório de inspeção: a tela só dele (as fotos e os dados
  // um embaixo do outro, para o celular). O quadro do produto traz o nome, a
  // situação e a volta para a tabela; o histórico e a conversa vêm depois.
  if (sheet && sheetLine)
    return (
      <div
        className={
          aside
            ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
            : undefined
        }
        data-flow-order={order.id}
        data-flow-order-layout={aside ? "side" : "single"}
        data-step-product-focus={sheetLine.item.id}
      >
        <div className="min-w-0 space-y-4">
          <InspectionProductCard
            t={t}
            view={sheet}
            line={sheetLine}
            hrefOf={(itemId) => orderInStepHref(step, order.id, itemId)}
            allHref={`${returnTo}#inspection-sheet`}
            returnTo={orderInStepHref(step, order.id, sheetLine.item.id)}
            error={notices.sheetError ?? null}
            done={notices.sheetDone ?? null}
          />
        </div>
        {aside}
      </div>
    );

  const kindLabel = orderKindLabel(t, order);
  return (
    <div className="space-y-4" data-flow-order={order.id}>
      <Card
        title={
          focusRow
            ? t("stepProducts.focus", {
                n: String(focusRow.seq),
                name: focusRow.name,
              })
            : t("flow.order.title", {
                n: order.number,
                step: t(stepLabelKey(step)),
              })
        }
        actions={
          <span className="flex flex-col items-end gap-2">
            <span className="flex flex-wrap items-center gap-3">
              {/* Encerrado (dono, 08/12/2026): o pedido encerrado que segue no
                passo (recebimento no CD ou Vendas em aberto), à vista. */}
              {order.status === "CLOSED" ? (
                <span
                  title={t("flow.all.closed.hint")}
                  data-flow-order-closed=""
                >
                  <Badge tone="neutral">{t("flow.all.closed")}</Badge>
                </span>
              ) : null}
              {focusRow ? (
                <TextLink href={returnTo} data-flow-order-all>
                  {t("stepProducts.allOfOrder", { n: order.number })}
                </TextLink>
              ) : null}
            </span>
            {/* Baixar o contrato do pedido no passo Embalagem (dono,
              17/12/2026): o PDF e o Excel do passo Contrato, para a Wellmix
              e o fornecedor do pedido; aqui só se baixa (a assinatura e o
              envio do assinado ficam no Contrato). */}
            {contractDownload ? (
              <span
                className="flex flex-wrap items-center justify-end gap-2 text-sm"
                title={t("stepContract.hint")}
                data-step-contract-download
              >
                <span className="text-xs font-medium text-zinc-600">
                  {t("stepContract.download")}
                </span>
                {contractDocs.map((docOf) => (
                  <span
                    key={docOf.id}
                    className="inline-flex flex-wrap items-center gap-2"
                    data-step-contract-doc={docOf.key}
                  >
                    {docOf.label ? (
                      <span className="text-xs text-zinc-600">
                        {docOf.label}
                      </span>
                    ) : null}
                    {(
                      [
                        ["pdf", `/api/orders/${docOf.id}/purchase-order`],
                        ["xlsx", `/api/orders/${docOf.id}/purchase-order/xlsx`],
                      ] as const
                    ).map(([kind, href]) => (
                      <a
                        key={kind}
                        href={href}
                        download
                        className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50"
                        data-step-contract-file={kind}
                      >
                        {t(`stepContract.${kind}` as DictionaryKey)}
                      </a>
                    ))}
                  </span>
                ))}
              </span>
            ) : null}
          </span>
        }
      >
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {/* O tipo do pedido (dono, 21/12/2026): "Amostra emergencial 1",
              "Entrega 2", "Master control"; também na tela do produto. */}
          {kindLabel ? (
            <div>
              <dt className="text-xs text-zinc-500">{t("flow.order.kind")}</dt>
              <dd data-flow-order-kind>
                <Badge tone={order.sampleUrgent ? "warning" : "info"}>
                  {kindLabel}
                </Badge>
              </dd>
            </div>
          ) : null}
          {/* Fornecedor e cliente: só a Wellmix (o parceiro vê o pedido dele). */}
          {wellmix ? (
            <>
              <div>
                <dt className="text-xs text-zinc-500">
                  {t("flow.all.supplier")}
                </dt>
                <dd className="font-medium text-zinc-900">
                  {supplier?.name ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">
                  {t("flow.order.customer")}
                </dt>
                <dd className="font-medium text-zinc-900">
                  {customer?.name ?? "—"}
                </dd>
              </div>
            </>
          ) : null}
          <div>
            <dt className="text-xs text-zinc-500">{t("milestone.current")}</dt>
            <dd className="font-medium text-zinc-900" data-flow-order-stage>
              {headMilestone
                ? milestoneTitle(t, headMilestone)
                : orderMilestoneText(t, order.status)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">{t("flow.order.created")}</dt>
            <dd className="font-medium text-zinc-900">
              {formatDate(order.createdAt, t)}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-zinc-500">
          {focusRow
            ? t("flow.order.title", {
                n: order.number,
                step: t(stepLabelKey(step)),
              })
            : t("flow.order.hint", { block: t(blockLabelKey(step.block)) })}
        </p>
      </Card>

      <div
        className={
          aside
            ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
            : undefined
        }
        data-flow-order-layout={aside ? "side" : "single"}
        data-step-product-focus={focusRow?.itemId}
      >
        <div className="min-w-0 space-y-4">
          {creation ? (
            <Card title={t("flow.order.items")}>
              {items.length ? (
                <Table tools={false}>
                  <thead>
                    <tr>
                      <Th>{t("stepProducts.col.photo")}</Th>
                      <Th>{t("flow.order.product")}</Th>
                      <Th className="text-right">{t("flow.order.quantity")}</Th>
                      <ActionsTh label={t("tableParts.actions")} />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr key={i.id} className={rowClass} data-flow-order-item>
                        <Td>
                          <PhotoGallery
                            name={productNameText(t, i.name)}
                            className="h-10 w-10"
                            {...galleryProps(
                              t,
                              i.productId && itemPhotos.get(i.productId)
                                ? [
                                    {
                                      documentId: itemPhotos.get(i.productId)!,
                                      kind: null,
                                    },
                                  ]
                                : [],
                            )}
                          />
                        </Td>
                        <Td>
                          {productNameText(t, i.name)}
                          <ItemCode code={codes.get(i.id)} />
                        </Td>
                        <Td className="text-right tabular-nums">
                          {i.quantity.toLocaleString(t.intl)} {i.unit}
                        </Td>
                        {/* P7: a conversa de cada produto na linha. */}
                        <ActionsTd>
                          <ChatOpenButton
                            target={{ orderId: order.id, orderItemId: i.id }}
                            label={`${t("chat.openItem")}: ${productNameText(t, i.name)}`}
                          />
                        </ActionsTd>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <Empty>{t("common.none")}</Empty>
              )}
            </Card>
          ) : null}
          {creation && OrderRoundsSection ? (
            <OrderRoundsSection order={order} wellmix spawned={null} t={t} />
          ) : null}

          {focus && !focusOn ? (
            <Alert tone="info">{t("flow.order.focus.missing")}</Alert>
          ) : null}
          <BulkFillNotice
            t={t}
            bulk={notices.bulk ?? null}
            error={notices.bulkError ?? null}
          />
          {sheet ? (
            <>
              {/* O passo, em ordem: quem faz o quê e como está. */}
              <Card title={t("inspectionSheet.walk.title")}>
                <ol className="space-y-2 text-sm" data-inspection-walk>
                  <li
                    className="flex flex-wrap items-center gap-2"
                    data-inspection-walk-step="report"
                  >
                    <span className="font-medium text-zinc-900">
                      1. {t("inspectionSheet.walk.report")}
                    </span>
                    <Badge tone={sheet.progress.sent ? "success" : "neutral"}>
                      {t("inspectionSheet.walk.count", {
                        done: String(
                          sheet.progress.submitted + sheet.progress.approved,
                        ),
                        total: String(sheet.progress.total),
                      })}
                    </Badge>
                    {sheet.progress.rejected ? (
                      <Badge tone="danger">
                        {t("inspectionSheet.walk.returned", {
                          n: String(sheet.progress.rejected),
                        })}
                      </Badge>
                    ) : null}
                    <span className="text-xs text-zinc-500">
                      {t("inspectionSheet.walk.bySupplier")}
                    </span>
                  </li>
                  {walk.length ? (
                    <li data-inspection-walk-step="supplier-items">
                      <span className="font-medium text-zinc-900">
                        2. {t("inspectionSheet.walk.statement")}
                      </span>
                      <div className="mt-2">{guidedActions(walk)}</div>
                    </li>
                  ) : null}
                  <li
                    className="flex flex-wrap items-center gap-2"
                    data-inspection-walk-step="review"
                  >
                    <span className="font-medium text-zinc-900">
                      {walk.length ? 3 : 2}. {t("inspectionSheet.walk.review")}
                    </span>
                    <Badge
                      tone={sheet.progress.approvedAll ? "success" : "neutral"}
                    >
                      {t("inspectionSheet.walk.count", {
                        done: String(sheet.progress.approved),
                        total: String(sheet.progress.total),
                      })}
                    </Badge>
                    <span className="text-xs text-zinc-500">
                      {t("inspectionSheet.walk.byWellmix")}
                    </span>
                  </li>
                </ol>
              </Card>
              <InspectionSheetCard
                t={t}
                view={sheet}
                returnTo={returnTo}
                error={notices.sheetError ?? null}
                done={notices.sheetDone ?? null}
                // O ícone padrão no fim da linha abre o produto no passo; no
                // celular, a lista dos produtos no lugar da tabela larga.
                hrefOf={(itemId) => orderInStepHref(step, order.id, itemId)}
                phoneList
              />
            </>
          ) : null}
          {/* Dados do pedido para o booking (dono, 21/12/2026). */}
          {remainder ? (
            <InspectionRemainderCard
              t={t}
              view={remainder}
              returnTo={returnTo}
              error={notices.sheetError ?? null}
            />
          ) : shipping && shipping.kind === "purchase" ? (
            <OrderShippingCard
              t={t}
              view={shipping}
              returnTo={returnTo}
              error={notices.sheetError ?? null}
              done={notices.shippingDone ?? null}
            />
          ) : null}
          {bookingSelection ? (
            <Alert tone="info">
              <span data-booking-held="">{t("freightBooking.held")}</span>{" "}
              <TextLink href={bookingSelection}>
                {t("freightBooking.held.open")}
              </TextLink>
            </Alert>
          ) : null}
          {shippingSummary ? (
            <ShippingSummaryCard t={t} summary={shippingSummary} />
          ) : null}
          {productRows.length && !focusRow ? (
            <StepFlowBar
              t={t}
              stepId={id}
              requirements={requirements}
              trading={supplier?.type === "trading"}
              // O briefing foi para a Seleção (dono, 17/12/2026).
              briefWritten={null}
              {...(sample ? sampleStages(t, sample) : {})}
              agencyMissingHref={
                // No bolsão: sem agência nem o Designer da Wellmix (D6b).
                id === "order/art" &&
                wellmix &&
                !order.agencyId &&
                !order.designerUserId
                  ? AGENCY_POOL_HREF
                  : null
              }
            />
          ) : null}
          {/* Passo Amostra em três blocos (dono, 22/12/2026;
              docs/SAMPLE_FLOW.md): 1. dados do pedido, 2. produtos e
              3. Montagem de caixas. */}
          {sample ? (
            <OrderShippingCard
              t={t}
              view={sample}
              returnTo={returnTo}
              part="data"
              title={`1. ${t("orderShipping.title")}`}
              {...shippingNotice("data")}
            />
          ) : null}
          {/* Fotos da amostra e aprovação (dono, 20/12/2026): o que o
              fornecedor carrega de cada produto, dito no alto. */}
          {id === "production/sample" &&
          order.sampleOrder &&
          productRows.length &&
          requirements.some((r) => isSampleMediaKey(r.key)) ? (
            <div data-sample-photos-hint>
              <Alert tone="info">
                {t(
                  order.sampleUrgent
                    ? "samplePhotos.hint.urgent"
                    : "samplePhotos.hint",
                )}
              </Alert>
            </div>
          ) : null}
          {productRows.length && !focusRow ? (
            <StepProductsTable
              t={t}
              orderId={order.id}
              rows={productRows}
              touches={productTouches}
              chat={productChat}
              firstFills={firstFills}
              title={sample ? `2. ${t("stepProducts.title")}` : null}
              boxes={
                sample
                  ? new Map(
                      productRows.map((r) => [
                        r.itemId,
                        sample.units.filter((u) => u.orderItemId === r.itemId),
                      ]),
                    )
                  : null
              }
              lanes={productLanes ?? []}
              current={focusOn ? focus : null}
              // Preenchimento em massa (dono, 17/12/2026, passo Embalagem).
              bulk={
                STEP_BULK_FILL[id] && isOrderOpen(order.status)
                  ? { stepId: id, orderId: order.id, returnTo }
                  : null
              }
            />
          ) : null}
          {sample ? (
            <OrderShippingCard
              t={t}
              view={sample}
              returnTo={returnTo}
              part="boxes"
              title={`3. ${t("orderShipping.boxes.title")}`}
              {...shippingNotice("boxes")}
            />
          ) : null}
          {id === "order/art" || id === "order/certification"
            ? await agencyReviewCard({
                t,
                user,
                order,
                itemId: focusRow?.itemId ?? null,
                returnTo: focusRow ? formReturnTo : returnTo,
              })
            : null}
          {focusProduct && focusFacts ? (
            <ProductWorkMaterial
              t={t}
              user={user}
              work={{ order }}
              product={focusProduct}
              media={focusMedia}
              seal={focusFacts.seal}
            />
          ) : null}
          {/* Artwork de um produto (dono, 30/12/2026): 1. dados e fotos do
              produto; 2. o material para a arte ao lado do certificado; 3. a
              foto comercial ao lado da Arte Final, os dois envios da
              agência. */}
          {focusRow && id === "order/art" ? (
            <>
              <ArtPair name="material">
                <Card title={t("stepProducts.material.title")}>
                  <div
                    className="grid gap-4 sm:grid-cols-2"
                    data-step-product-material
                  >
                    <div data-step-product-material-item="manual">
                      <div className="mb-1 text-xs font-medium text-zinc-600">
                        {t("identityManual.one")}
                      </div>
                      <ManualFile t={t} manual={focusManual} />
                    </div>
                    <div data-step-product-material-item={LANE_KEYS.hdPhoto}>
                      <div className="mb-1 text-xs font-medium text-zinc-600">
                        {t("stepProducts.lane.hd_photo")}
                      </div>
                      {hdPhotoDoc ? (
                        <a
                          href={`/api/files/${hdPhotoDoc.id}`}
                          target="_blank"
                          rel="noopener"
                          title={hdPhotoDoc.name}
                        >
                          {hdPhotoDoc.mime?.startsWith("image/") ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/api/files/${hdPhotoDoc.id}`}
                              alt={hdPhotoDoc.name}
                              className="max-h-64 rounded-lg border border-zinc-200 object-contain"
                            />
                          ) : (
                            <span className="text-sm text-brand-700 underline">
                              {hdPhotoDoc.name}
                            </span>
                          )}
                        </a>
                      ) : (
                        <span className="text-sm text-zinc-400">
                          {t("stepProducts.material.empty")}
                        </span>
                      )}
                      {/* Os outros arquivos do item (o "+" da Embalagem). */}
                      {moreHdPhotos.length ? (
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {moreHdPhotos.map((f) => (
                            <li key={f.id} data-step-product-material-more>
                              <a
                                href={`/api/files/${f.id}`}
                                target="_blank"
                                rel="noopener"
                                title={f.name}
                              >
                                {f.mime?.startsWith("image/") ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={`/api/files/${f.id}`}
                                    alt={f.name}
                                    className="h-20 w-20 rounded-lg border border-zinc-200 object-cover"
                                  />
                                ) : (
                                  <span className="text-sm text-brand-700 underline">
                                    {f.name}
                                  </span>
                                )}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </Card>
                {certificateDocs.length ? (
                  <Card title={t("lane.input.certificate")}>
                    <ul className="space-y-1">
                      {certificateDocs.map((doc) => (
                        <li key={doc.id}>
                          <TextLink
                            href={`/api/files/${doc.id}`}
                            target="_blank"
                            data-step-product-certificate={doc.id}
                          >
                            {doc.name}
                          </TextLink>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ) : null}
              </ArtPair>
              <ArtPair name="send">
                {/* Foto comercial da agência, além do artwork (dono, 20/12/2026):
              vira a foto 7 da inspeção. */}
                {commercialItem && commercialItem.orderId === order.id
                  ? await CommercialPhotoCard({
                      t,
                      user,
                      order,
                      item: commercialItem,
                      returnTo: formReturnTo,
                    })
                  : null}
                {actionsCard}
              </ArtPair>
            </>
          ) : null}
          {certMemorial &&
          (!focusRow ||
            certMemorial.lines.some((l) => l.item.id === focusRow.itemId)) ? (
            <CertMemorialCard
              codes={codes}
              t={t}
              view={certMemorial}
              focusItemId={focusRow?.itemId ?? null}
              returnTo={focusRow ? formReturnTo : returnTo}
              hrefOf={(itemId) => orderInStepHref(step, order.id, itemId)}
              done={notices.certMemorialDone ?? null}
              error={notices.certMemorialError ?? null}
            />
          ) : null}
          {byProduct ? (
            <p className="text-sm text-zinc-600" data-step-products-pick>
              {t("stepProducts.pick")}
            </p>
          ) : null}
          {freightTariff?.kind === "compare" ? (
            <div id="freight-tariff">
              <FreightTariffBox
                t={t}
                orderId={order.id}
                anchor="freight-tariff"
                pagePath={returnTo}
                companyId={order.logisticsId ?? null}
                view={freightTariff.view}
              />
            </div>
          ) : freightTariff?.kind === "upload" ? (
            <FreightTariffUploadBox
              t={t}
              orderId={order.id}
              status={freightTariff.status}
              pagePath={returnTo}
            />
          ) : null}
          {focusRow && id === "order/art" ? null : actionsCard}
          {/* Histórico de não conformidades do produto, logo abaixo da ação
          principal (dono, 05/12/2026). Antes da arte aprovada, sem nenhuma
          registrada, não aparece: quem devolve a arte é o Reprovar. */}
          {artwork && focusRow && (artApproved || focusIssues) ? (
            <ArtworkCard
              codes={codes}
              t={t}
              order={order}
              view={artwork}
              wellmix={wellmix}
              notice={notices.artwork}
              returnTo={formReturnTo}
              part="item"
              itemId={focusRow.itemId}
              approved={artApproved}
            />
          ) : null}

          {importViews.length && !awaitingPickup ? (
            <ImportFlowCard
              t={t}
              order={order}
              steps={importViews}
              names={names}
              title={t(
                samplePickup ? "sampleReceipt.title" : stepLabelKey(step),
              )}
              anchor={
                step.key === "certification" ? "certification" : "import-flow"
              }
              notice={notices.import}
              returnTo={returnTo}
              guided
              wellmix={wellmix}
            />
          ) : null}

          {report ? (
            <details data-flow-inspection-report>
              <summary className="cursor-pointer text-sm font-medium text-zinc-600">
                {t("inspectionSheet.legacy.title")}
              </summary>
              <p className="my-2 text-xs text-zinc-500">
                {t("inspectionSheet.legacy.hint")}
              </p>
              <InspectionResultCard t={t} report={report} userName={name} />
            </details>
          ) : null}
          {production &&
          step.key === "pre-production" &&
          autoPreProduction(order) ? (
            // Pedido de compra (dono, 18/12/2026): nada a preencher aqui.
            <PreProductionSummary
              t={t}
              user={user}
              order={order}
              returnTo={returnTo}
            />
          ) : production ? (
            <ProductionCard
              codes={codes}
              t={t}
              user={user}
              order={productionOrder}
              view={production}
              wellmix={wellmix}
              names={names}
              notice={notices.production}
              sections={
                step.key === "inspection"
                  ? ["inspection"]
                  : step.key === "pre-production"
                    ? ["plan"]
                    : ["plan", "followup"]
              }
              returnTo={returnTo}
            />
          ) : null}
          {production && step.key === "production" ? (
            <EtdChangeCard
              t={t}
              user={user}
              order={order}
              returnTo={returnTo}
            />
          ) : null}
          {receiving ? (
            <ReceivingCard
              codes={codes}
              t={t}
              order={order}
              view={receiving}
              notice={notices.receiving}
              sections={step.key === "storage" ? ["storage"] : ["return"]}
              returnTo={returnTo}
              canQuality={await receivingSvc.canDoQuality(user)}
              showCustomerValues={canSeeMoney(user) || can(user, "sale.record")}
              showSupplierValues={canSeePurchasePrice(user)}
            />
          ) : null}
          {certAgenda ? (
            <CertAgendaCard
              t={t}
              orderId={order.id}
              rows={certAgenda}
              returnTo={returnTo}
              today={brasiliaDay()}
              saved={!!notices.certAgendaSaved}
            />
          ) : null}
          {(artBrief || artwork) && !focusRow && !productRows.length ? (
            <>
              {artBrief ? (
                <ArtBriefCard t={t} orderId={order.id} view={artBrief} />
              ) : null}
              {artwork ? (
                <ArtworkCard
                  codes={codes}
                  t={t}
                  order={order}
                  view={artwork}
                  wellmix={wellmix}
                  notice={notices.artwork}
                  returnTo={returnTo}
                />
              ) : null}
            </>
          ) : null}
          {freight ? (
            <FreightOrderCard
              t={t}
              user={user}
              orderId={order.id}
              notice={notices.freight}
              count={notices.freightN}
              error={null}
              returnTo={returnTo}
            />
          ) : null}

          {samplesWork}

          {/* Nos documentos de carga, o trabalho é na tela deles. */}
          {nothing &&
          !(id === "production/cargo-docs" && material?.shippingDocsHref) ? (
            <Empty>{t("flow.order.empty")}</Empty>
          ) : null}
          {material ? (
            <StepMaterialCard
              t={t}
              orderId={order.id}
              material={material}
              work={id === "production/cargo-docs"}
            />
          ) : null}
        </div>
        {aside}
      </div>
    </div>
  );
}
