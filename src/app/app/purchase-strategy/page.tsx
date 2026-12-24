import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { productNameText } from "@/i18n";
import {
  getStore,
  type LastPurchase,
  type PurchaseDecision,
  type PurchaseQuote,
  type Request,
  type PurchaseStrategySend,
  type StrategySendLine,
} from "@/lib/db";
import { completion, type Completion } from "@/lib/completion";
import { quoteCompletion } from "@/lib/inquiry-completion";
import type { TurnParty } from "@/lib/turn";
import { quoteState, quoteTurnDueAt } from "@/lib/services/purchase-quote";
import { orderHeadText } from "@/components/order-standard-cells";
import {
  CompletionBar,
  SlaText,
  TurnBadge,
} from "@/components/situation-cells";
import { listByIds } from "@/lib/db/lookup";
import { activityDueAt } from "@/lib/activity-due";
import { activityDays } from "@/lib/services/activity-due";
import {
  canApproveStrategy,
  canChooseStrategy,
  canCloseStrategy,
  demandSinceAt,
  openDecisions,
  recentStrategySends,
  strategyBoard,
} from "@/lib/services/purchase-strategy";
import {
  Alert,
  Badge,
  cx,
  Empty,
  Field,
  formatDate,
  linkClass,
  PageHeader,
  Table,
  Td,
  Textarea,
  Th,
} from "@/components/ui";
import { LinkTabs } from "@/components/link-tabs";
import { SubmitButton } from "@/components/submit-button";
import { ActionError } from "@/components/action-error";
import { DemandTags } from "@/components/demand-tags";
import { partyPickerLabels } from "@/components/party-picker-labels";
import {
  closeStrategyAction,
  decideStrategyAction,
} from "../actions/purchase-demand";
import {
  StrategyQueue,
  type StrategyGroupData,
  type StrategyLineData,
  type StrategyTexts,
} from "./_components/strategy-queue";
import { PackingCells, type PackingTexts } from "./_components/packing-cells";
import {
  blockSubjects,
  firstTouch,
  partnerLoginSetup,
  planTitle,
  recipientTexts,
  StrategyBlockPage,
  strategyBlockRows,
  StrategyBlocksTable,
} from "./_components/strategy-block-view";
import { waitingBlocks } from "@/lib/services/strategy-blocks";
import {
  CARD_PRODUCTS,
  CompactPack,
  LastLines,
  StrategyGrid,
  TouchLines,
  cardClass,
  touchCells,
  touchHeads,
  type CardTexts,
  type LastTexts,
  type TouchTexts,
} from "./_components/strategy-card";
import { QuickDialog } from "@/components/quick-dialog";
import { HashTab } from "./_components/hash-tab";
import { cookies } from "next/headers";
import {
  StrategyTable,
  StrategyTableRow,
  StrategyViewToggle,
} from "./_components/strategy-view";
import { STRATEGY_VIEW_COOKIE, type StrategyView } from "@/lib/strategy-view";
import { sumPackingTotals } from "@/lib/strategy-packing";
import {
  closedDemands,
  isBookDemand,
  type ClosedDemandReason,
} from "@/lib/purchase-demand";
import {
  demandPackings,
  lineTotals,
  linePackings,
  type DemandPacking,
  type LinePacking,
} from "@/lib/services/strategy-packing";
import type { StepTouchContext, StepTouchSubject } from "@/lib/step-touch";
import {
  recordStepDeskAccess,
  stepTouchCells,
} from "@/lib/services/step-touch";
import { stepTouchPlain } from "@/components/step-touch-cells";

/*
 * Estratégia de Compra (mapa B10?; dono, 15/11/2026 e 18/11/2026;
 * docs/PURCHASE_DEMAND.md, "Estratégia de Compra por produto"): um produto
 * por linha, com a encomenda de origem, o cliente, a quantidade, a
 * especificação, a programação de entrega e a última compra. Por produto:
 * cotar com o fornecedor da última compra, cotar com outros parceiros ou o
 * pedido direto. Resumo, confirmação e o resultado por destinatário (envios
 * recentes). Depois, as estratégias em andamento: o pedido direto esperando
 * a aprovação da Diretoria de compras e as aprovadas a gerar pedido.
 */
type StrategyTab = "waiting" | "open" | "sent";

/** O passo da Estratégia (1º acesso e 1º download; docs/STEP_TOUCHES.md). */
const STRATEGY_STEP = "new-product/strategy";

export default async function PurchaseStrategyPage({
  searchParams,
}: PageProps<"/app/purchase-strategy">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "purchaseStrategy");
  if (!isWellmix(user)) redirect("/app");
  const {
    error,
    chosen,
    decided,
    closed,
    reopened,
    tab: tabParam,
    view: viewParam,
    block: blockParam,
  } = await searchParams;
  // Um bloco da reposição (fornecedor e família; dono, 23/12/2026).
  if (typeof blockParam === "string" && blockParam)
    return <StrategyBlockPage user={user} blockKey={blockParam} />;
  // Cards ou tabela (dono, 23/11/2026): o endereço manda; sem ele, a última
  // escolha lembrada no navegador; sem nada, os cards de sempre.
  const viewCookie = (await cookies()).get(STRATEGY_VIEW_COOKIE)?.value;
  const view: StrategyView =
    viewParam === "table" || viewParam === "cards"
      ? viewParam
      : viewCookie === "table"
        ? "table"
        : "cards";
  // Uma aba por estágio (dono, 22/11/2026): esperando estratégia, em
  // andamento e enviadas. Depois de escolher ou decidir, abre "Em andamento".
  const tab: StrategyTab =
    tabParam === "open" || tabParam === "sent" || tabParam === "waiting"
      ? tabParam
      : typeof chosen === "string" || typeof decided === "string"
        ? "open"
        : "waiting";
  const t = await getT();
  const store = getStore();
  const [board, blocks, decisions, sends] = await Promise.all([
    strategyBoard(t),
    waitingBlocks(),
    openDecisions(),
    recentStrategySends(30),
  ]);
  // Enviadas: uma linha por cotação (ou pedido direto) de cada envio, que
  // abre a cotação de fato (dono, 22/11/2026).
  const sentRows = sends.flatMap((send) =>
    send.lines.map((line, index) => ({ send, line, index })),
  );
  const sentQuoteIds = [
    ...new Set(
      sentRows.flatMap((r) => (r.line.quoteId ? [r.line.quoteId] : [])),
    ),
  ];
  const sentDecisionIds = [
    ...new Set(
      sentRows.flatMap((r) =>
        !r.line.quoteId && r.line.decisionId ? [r.line.decisionId] : [],
      ),
    ),
  ];
  const sentDemandIds = [
    ...new Set(sentRows.flatMap((r) => r.line.demandIds ?? [r.line.demandId])),
  ];
  const [sentQuotes, sentDemands, sentResponses, sentDecisions] =
    tab === "sent"
      ? await Promise.all([
          sentQuoteIds.length
            ? store.list("purchase_quotes", { filter: { id: sentQuoteIds } })
            : [],
          sentDemandIds.length
            ? store.list("requests", { filter: { id: sentDemandIds } })
            : [],
          sentQuoteIds.length
            ? store.list("purchase_quote_responses", {
                filter: { quoteId: sentQuoteIds },
              })
            : [],
          sentDecisionIds.length
            ? store.list("purchase_decisions", {
                filter: { id: sentDecisionIds },
              })
            : [],
        ])
      : [[], [], [], []];
  const renderedAt = new Date();
  // Prazo de cada atividade, pelas Configurações (dono, 24/12/2026).
  const days = await activityDays();
  /* Com quem está, prazo e completude (dono, 24/12/2026;
     docs/ORDER_TABLES.md), iguais nas abas da Estratégia. */
  const situationHeads = [
    orderHeadText(t, "status"),
    orderHeadText(t, "sla"),
    orderHeadText(t, "completion"),
  ];
  const situationCells = (
    party: TurnParty | null,
    dueAt: string | null,
    done: Completion | null,
    exact = false,
  ): ReactNode[] => [
    <TurnBadge key="turn" t={t} party={party} />,
    party ? <SlaText key="sla" t={t} dueAt={dueAt} exact={exact} /> : "—",
    <CompletionBar key="done" c={done} />,
  ];
  /** Esperando a escolha da Wellmix, desde a demanda mais antiga da linha. */
  const waitingCells = (
    demands: readonly Parameters<typeof demandSinceAt>[0][],
  ): ReactNode[] =>
    situationCells(
      "wellmix",
      activityDueAt(
        "purchase_strategy",
        demands.map(demandSinceAt).sort()[0] ?? null,
        days,
      ),
      completion(0, 1),
    );
  /** O pedido direto: escolhido, aprovado pela Diretoria e com o pedido. */
  const directCells = (
    d: Pick<PurchaseDecision, "status" | "orderId" | "chosenAt" | "approvedAt">,
  ): ReactNode[] =>
    d.orderId || d.status === "rejected"
      ? situationCells(null, null, completion(3, 3))
      : d.status === "pending"
        ? situationCells(
            "wellmix",
            activityDueAt("purchase_strategy_approve", d.chosenAt, days),
            completion(1, 3),
          )
        : situationCells(
            "wellmix",
            activityDueAt(
              "purchase_strategy_order",
              d.approvedAt ?? d.chosenAt,
              days,
            ),
            completion(2, 3),
          );
  /** Na aba Enviadas: a cotação com os fornecedores ou a estratégia direta. */
  const sentSituation = (
    send: Pick<PurchaseStrategySend, "lastRunAt">,
    line: StrategySendLine,
    quote: PurchaseQuote | null,
  ): ReactNode[] => {
    if (!quote) {
      const direct = sentDecisions.find((d) => d.id === line.decisionId);
      // Sem cotação nem pedido direto, a linha não saiu: tentar de novo.
      return direct
        ? directCells(direct)
        : situationCells(
            "wellmix",
            activityDueAt("purchase_strategy_send", send.lastRunAt, days),
            completion(0, 1),
          );
    }
    const mine = sentResponses.filter((r) => r.quoteId === quote.id);
    const state = quoteState(quote, mine, renderedAt);
    const asking = state === "open" || state === "proposal";
    const waiting = asking || state === "closed" || state === "empty";
    return situationCells(
      asking ? "supplier" : waiting ? "wellmix" : null,
      quoteTurnDueAt(quote, mine, renderedAt, days),
      quoteCompletion(quote, mine),
      asking,
    );
  };
  const decisionDemandIds = decisions.flatMap((d) => d.demandIds);
  const decisionDemands = decisionDemandIds.length
    ? await store.list("requests", { filter: { id: decisionDemandIds } })
    : [];
  // Embalagem e cubagem (dono, 18/11/2026; docs/PURCHASE_DEMAND.md,
  // "Embalagem e cubagem na Estratégia"): as fontes da ficha completa de
  // cada encomenda, numa leitura só para a fila e "Em andamento".
  const queueDemands = board.lines.map((l) => l.demand);
  const [parties, packings, blockRows] = await Promise.all([
    listByIds(
      store,
      "parties",
      decisionDemands.map((d) => d.customerId),
    ),
    demandPackings(user, [
      ...queueDemands,
      ...decisionDemands.filter(
        (d) => !queueDemands.some((q) => q.id === d.id),
      ),
    ]),
    tab === "waiting" ? strategyBlockRows(user, blocks) : [],
  ]);
  const partyName = (id: string) =>
    parties.find((p) => p.id === id)?.name ?? "—";
  const canChoose = canChooseStrategy(user);
  const canApprove = canApproveStrategy(user);
  // Encerrar a estratégia parada: o Comprador e a Diretoria (dono, 19/11/2026).
  const canClose = canCloseStrategy(user);
  // Preço da última compra: só com "Ver preço de compra" (dono, 15/11/2026;
  // docs/LINHA_DE_VISAO.md, seção 7). Sem ela, o pedido sai com o preço
  // gravado na decisão.
  const seesPrice = canSeePurchasePrice(user);

  /* 1º acesso e 1º download (dono, 17/12/2026; docs/STEP_TOUCHES.md): a
     Estratégia é uma mesa (`STEP_DESKS`), em que a atividade de cada linha
     se faz no card dela; a tela grava a 1ª vez de quem vê em cada linha da
     aba aberta e mostra as duas colunas. A linha da fila é a solicitação (o
     grupo, a mesma chave das telas da solicitação); em andamento, a
     decisão; nas enviadas, o envio. */
  const demandById = new Map(board.lines.map((l) => [l.demand.id, l.demand]));
  const groupSubject = (demandIds: readonly string[]) => {
    const first = demandById.get(demandIds[0] ?? "");
    return first ? (first.groupId ?? first.id) : (demandIds[0] ?? "");
  };
  const deskSubjects: { subject: StepTouchSubject; subjectId: string }[] =
    tab === "waiting"
      ? [
          ...board.groups.map((g) => groupSubject(g.demandIds)),
          ...new Set(blocks.flatMap(blockSubjects)),
        ].map((subjectId) => ({ subject: "request", subjectId }))
      : tab === "open"
        ? decisions.map((d) => ({
            subject: "purchase_decision",
            subjectId: d.id,
          }))
        : [...new Set(sentRows.map((r) => r.send.id))].map((id) => ({
            subject: "strategy_send",
            subjectId: id,
          }));
  const deskRows: Omit<StepTouchContext, "screen">[] = deskSubjects
    .filter((r) => !!r.subjectId)
    .map((r) => ({ ...r, stepId: STRATEGY_STEP, itemId: null }));
  recordStepDeskAccess(user, "strategy", deskRows);
  const touches = deskRows.length
    ? await stepTouchCells({
        user,
        subject: deskRows[0].subject,
        subjectIds: deskRows.map((r) => r.subjectId),
        stepIds: [STRATEGY_STEP],
      }).catch(() => null)
    : null;
  const touchOf = (subjectId: string) =>
    stepTouchPlain(t, touches?.get(subjectId));
  const touchTexts: TouchTexts = {
    access: t("stepTouch.col.access"),
    accessHint: t("stepTouch.col.access.hint"),
    download: t("stepTouch.col.download"),
    downloadHint: t("stepTouch.col.download.hint"),
  };

  const packingTexts: PackingTexts = {
    pieces: t("strategyPack.pieces"),
    master: t("strategyPack.master"),
    inner: t("strategyPack.inner"),
    cbm: t("strategyPack.cbm"),
    perMaster: t("strategyPack.perMaster"),
    perMasterMissing: t("strategyPack.perMasterMissing"),
    perInner: t("strategyPack.perInner"),
    perInnerMissing: t("strategyPack.perInnerMissing"),
    noInner: t("strategyPack.noInner"),
    cbmPerMaster: t("strategyPack.cbmPerMaster"),
    cbmPerMasterMissing: t("strategyPack.cbmPerMasterMissing"),
    calculated: t("strategyPack.calculated"),
    legend: t("strategyPack.legend"),
    noteMasterExact: t("strategyPack.note.masterExact"),
    noteMasterUp: t("strategyPack.note.masterUp"),
    noteMasterRounds: t("strategyPack.note.masterRounds"),
    noteCbm: t("strategyPack.note.cbm"),
    warnMasterIncomplete: t("strategyPack.warn.masterIncomplete"),
    warnMasterIncompleteRounds: t("strategyPack.warn.masterIncompleteRounds"),
    warnInnerIncomplete: t("strategyPack.warn.innerIncomplete"),
    warnInnerMismatch: t("strategyPack.warn.innerMismatch"),
    warnInnerBigger: t("strategyPack.warn.innerBigger"),
    warnInnerSame: t("strategyPack.warn.innerSame"),
    warnCbmOtherBox: t("strategyPack.warn.cbmOtherBox"),
    warnQtyInvalid: t("strategyPack.warn.qtyInvalid"),
  };
  const cardTexts: CardTexts = {
    pieces: t("strategyCard.pieces"),
    piecesTip: t("strategyCard.piecesTip"),
    master: t("strategyCard.master"),
    inner: t("strategyCard.inner"),
    cbm: t("strategyCard.cbm"),
    perBox: t("strategyCard.perBox"),
    cbmPerBox: t("strategyCard.cbmPerBox"),
  };
  const lastTexts: LastTexts = {
    last: t("strategyCard.last"),
    lastTip: t("strategyCard.lastTip"),
    order: t("strategyCard.order"),
    lead: t("strategyCard.leadShort"),
    leadTip: t("strategy.last.leadTime"),
    incoterm: t("strategyCard.incoterm"),
    incotermTip: t("strategy.last.incoterm"),
    moq: t("strategyCard.moqShort"),
    moqTip: t("strategy.last.moq"),
  };
  /** Avisos do servidor (programação, unidade, embalagens diferentes). */
  const packWarnings = (
    list: readonly (
      DemandPacking["warnings"][number] | LinePacking["warnings"][number]
    )[],
  ) => list.map((w) => t(`strategyPack.warn.${w}` as DictionaryKey));
  /** Quantidade em peças; sem como converter, a gravada com a unidade. */
  const piecesText = (p: DemandPacking | undefined, d: Request) =>
    p?.pieces != null
      ? p.pieces.toLocaleString(t.intl)
      : `${d.quantity.toLocaleString(t.intl)} ${d.unit}`;

  const lines: StrategyLineData[] = board.lines.map((l) => {
    const d = l.demand;
    const n = d.number ?? "—";
    return {
      demandId: d.id,
      origin:
        l.kind === "replenishment"
          ? t("strategy.line.replenishment", { n })
          : t("strategy.line.order", { n }),
      demandHref: `/app/requests/${d.id}`,
      batch:
        d.groupId && l.batchSize > 1
          ? {
              label: t("strategy.line.batch", { n: l.batchSize }),
              href: `/app/requests/batch/${encodeURIComponent(d.groupId)}`,
            }
          : null,
      productName: productNameText(t, d.productName),
      // Item de book enviado pelo parceiro (dono, 26/11/2026): sem produto,
      // o link leva ao book de origem.
      productHref: d.productId
        ? `/app/products/${d.productId}`
        : d.bookingSource
          ? `/app/booking/lots/${d.bookingSource.bookingLotId}`
          : null,
      quantity: `${d.quantity.toLocaleString(t.intl)} ${d.unit}`,
      customerName: l.kind === "replenishment" ? null : l.customerName,
      specification: d.specification?.trim() || null,
      schedule: (d.schedule?.items ?? []).map((i) =>
        t("strategy.line.scheduleItem", {
          index: i.index,
          quantity: i.quantity.toLocaleString(t.intl),
          date: formatDate(i.expectedAt, t),
        }),
      ),
      desiredAt: d.desiredAt ? formatDate(d.desiredAt, t) : null,
      deadline: d.deadline ? formatDate(d.deadline, t) : null,
      // Nome e código (famílias de mesmo nome no Sankhya; docs/PARTNER_FAMILIES.md).
      family: l.family
        ? {
            key: l.family.key,
            name: l.family.name,
          }
        : null,
      last: l.last
        ? {
            supplierId: l.last.supplierId,
            supplierName: l.last.supplierName ?? "—",
            price:
              seesPrice && l.last.unitPrice !== null
                ? `${l.last.currency ?? ""} ${l.last.unitPrice.toLocaleString(t.intl, { maximumFractionDigits: 4 })}`.trim()
                : null,
            orderHref: `/app/orders/${l.last.orderId}`,
            orderLabel: `#${l.last.orderNumber} · ${formatDate(l.last.date, t)}`,
            leadTime:
              l.last.leadTimeDays !== null
                ? t("strategy.days", { n: l.last.leadTimeDays })
                : null,
            incoterm: l.last.incoterm,
            moq: l.last.moq !== null ? l.last.moq.toLocaleString(t.intl) : null,
          }
        : null,
      linkedIds: l.linkedIds,
      suggestedIds: l.suggestedIds,
      blocked:
        d.productId || isBookDemand(d)
          ? null
          : `${t("strategy.noProduct")}: ${t("strategy.noProductHint")}`,
      packing: (() => {
        const p = packings.get(d.id);
        return p
          ? {
              totals: p.totals,
              basis: p.facts.basis,
              piecesText: piecesText(p, d),
              warnings: packWarnings(p.warnings),
            }
          : null;
      })(),
    };
  });
  // Por solicitação (dono, 18/11/2026): uma escolha para todos os produtos.
  const groups: StrategyGroupData[] = board.groups.map((g) => {
    const members = g.demandIds
      .map((id) => lines.find((l) => l.demandId === id))
      .filter((l): l is StrategyLineData => !!l);
    const first = members[0];
    return {
      key: g.key,
      title: first?.origin ?? "—",
      customerName: first?.customerName ?? null,
      origin:
        g.countryName || g.familyName
          ? `${g.countryName || "—"} › ${g.familyName || "—"}`
          : null,
      demandIds: g.demandIds,
      last: g.last ? (first?.last ?? null) : null,
      lastReason: g.last
        ? null
        : g.missingLast
          ? t("strategy.lastAllProducts")
          : t("strategy.lastSameSupplier"),
      linkedIds: g.linkedIds,
      suggestedIds: g.suggestedIds,
      blocked: members.some((m) => m.blocked)
        ? `${t("strategy.noProduct")}: ${t("strategy.noProductHint")}`
        : null,
      touch: tab === "waiting" ? touchOf(groupSubject(g.demandIds)) : null,
    };
  });
  const texts: StrategyTexts = {
    originList: t("strategy.recipients.origin"),
    originNone: t("strategy.recipients.originNone"),
    queueTitle: t("strategyCard.queueTitle", { n: board.groups.length }),
    queueEmpty: t("strategy.queue.empty"),
    customer: t("strategy.line.customer"),
    quantity: t("strategy.line.quantity"),
    spec: t("strategy.line.spec"),
    schedule: t("strategy.line.schedule"),
    desiredAt: t("strategy.line.desiredAt"),
    deadline: t("strategy.line.deadline"),
    family: t("strategy.line.family"),
    noFamily: t("strategy.line.noFamily"),
    choose: t("strategy.line.choose"),
    lastTitle: t("strategy.last.supplier"),
    lastPrice: t("strategy.last.price"),
    lastOrder: t("strategy.last.date"),
    lastLeadTime: t("strategy.last.leadTime"),
    lastIncoterm: t("strategy.last.incoterm"),
    lastMoq: t("strategy.last.moq"),
    noHistory: t("strategy.option.noHistory"),
    choices: {
      skip: t("strategy.option.skip"),
      quote_last: t("strategy.choice.quote_last"),
      quote: t("strategy.choice.quote"),
    },
    lastHint: t("strategy.option.lastHint"),
    directHint: t("strategy.option.directHint"),
    linked: t("strategy.recipients.linked"),
    suggested: t("strategy.recipients.suggested"),
    none: t("strategy.recipients.none"),
    search: t("strategy.recipients.search"),
    added: t("strategy.recipients.added"),
    allOk: t("strategy.recipients.allOk"),
    clear: t("strategy.recipients.clear"),
    ...recipientTexts(t),
    lastBadge: t("strategy.recipients.lastBadge"),
    review: t("strategy.review"),
    reviewNone: t("strategy.review.none"),
    chooseOne: t("strategy.card.chooseOne"),
    summaryTitle: t("strategy.summary.title"),
    summaryHint: t("strategy.summary.hint"),
    receives: t("strategy.summary.receives"),
    blockedOut: t("strategy.summary.blocked"),
    direct: t("strategy.summary.direct"),
    noRecipient: t("strategy.summary.noRecipient"),
    missingRecipient: t("strategy.summary.missingRecipient"),
    confirm: t("strategy.summary.confirm"),
    fixFirst: t("strategy.summary.fixFirst"),
    note: t("strategy.note"),
    working: t("strategy.summary.working"),
    picker: partyPickerLabels(t, true),
    packing: packingTexts,
    card: {
      ...cardTexts,
      waiting: t("strategyCard.waiting"),
      emptyStrip: t("strategyCard.queueEmpty"),
      customer: t("strategyCard.customer"),
      last: lastTexts,
      details: t("strategyCard.details"),
      detailsTitle: t("strategyCard.detailsTitle"),
      close: t("strategyCard.close"),
      more: t("strategyCard.more"),
      touch: touchTexts,
    },
    intl: t.intl,
  };

  const errorCode = typeof error === "string" ? error : "";
  const errorKey = `strategy.error.${errorCode}` as DictionaryKey;
  const errorText = errorCode && t(errorKey) !== errorKey ? t(errorKey) : null;

  const reference = (ref: LastPurchase | undefined) =>
    ref ? (
      <dl
        className="grid gap-x-4 gap-y-0.5 text-xs text-zinc-700 sm:grid-cols-3"
        data-last-purchase={ref.orderNumber}
      >
        <div>
          <dt className="text-zinc-500">{t("strategy.last.supplier")}</dt>
          <dd className="font-medium">{ref.supplierName ?? "—"}</dd>
        </div>
        {seesPrice ? (
          <div>
            <dt className="text-zinc-500">{t("strategy.last.price")}</dt>
            <dd className="font-medium tabular-nums">
              {ref.unitPrice !== null
                ? `${ref.currency ?? ""} ${ref.unitPrice.toLocaleString(t.intl, { maximumFractionDigits: 4 })}`
                : "—"}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="text-zinc-500">{t("strategy.last.date")}</dt>
          <dd>
            <Link href={`/app/orders/${ref.orderId}`} className={linkClass}>
              #{ref.orderNumber}
            </Link>{" "}
            · {formatDate(ref.date, t)}
          </dd>
        </div>
        <div>
          <dt className="text-zinc-500">{t("strategy.last.leadTime")}</dt>
          <dd>
            {ref.leadTimeDays !== null
              ? t("strategy.days", { n: ref.leadTimeDays })
              : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-zinc-500">{t("strategy.last.incoterm")}</dt>
          <dd>{ref.incoterm ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">{t("strategy.last.moq")}</dt>
          <dd className="tabular-nums">
            {ref.moq !== null ? ref.moq.toLocaleString(t.intl) : "—"}
          </dd>
        </div>
      </dl>
    ) : (
      <p className="text-xs font-medium text-amber-800" data-no-last-purchase>
        {t("strategy.noLastPurchase")}
      </p>
    );

  /** Última compra no card, em duas linhas (fornecedor, preço, pedido e condições). */
  const compactReference = (ref: LastPurchase | undefined) =>
    ref ? (
      <LastLines
        data={{
          supplierName: ref.supplierName ?? "—",
          price:
            seesPrice && ref.unitPrice !== null
              ? `${ref.currency ?? ""} ${ref.unitPrice.toLocaleString(t.intl, { maximumFractionDigits: 4 })}`.trim()
              : null,
          orderHref: `/app/orders/${ref.orderId}`,
          orderLabel: `#${ref.orderNumber} · ${formatDate(ref.date, t)}`,
          leadTime:
            ref.leadTimeDays !== null
              ? t("strategy.days", { n: ref.leadTimeDays })
              : null,
          incoterm: ref.incoterm,
          moq: ref.moq !== null ? ref.moq.toLocaleString(t.intl) : null,
        }}
        texts={lastTexts}
        data-last-purchase={ref.orderNumber}
        data-strategy-card-last=""
      />
    ) : (
      <p
        className="text-[11px] font-medium text-amber-800"
        data-no-last-purchase
      >
        {t("strategy.noLastPurchase")}
      </p>
    );

  const demandRow = (
    d: Request,
    checkbox: boolean,
    closed?: ClosedDemandReason,
  ) => (
    <li
      key={d.id}
      className="flex flex-wrap items-start gap-x-3 gap-y-1 py-1.5"
      data-strategy-demand={d.id}
      data-strategy-demand-closed={closed}
    >
      {checkbox ? (
        <input
          type="checkbox"
          name="demandIds"
          value={d.id}
          defaultChecked
          className="mt-1 h-4 w-4"
          aria-label={productNameText(t, d.productName)}
        />
      ) : null}
      <span className="min-w-0 flex-1 text-sm">
        <Link href={`/app/requests/${d.id}`} className={linkClass}>
          {d.number ? `nº ${d.number}` : "—"}
        </Link>{" "}
        · {d.quantity.toLocaleString(t.intl)} {d.unit}
        {d.desiredAt
          ? ` · ${t("demand.desiredAt")}: ${formatDate(d.desiredAt, t)}`
          : ""}
        {closed ? (
          <Badge tone="danger" className="ml-2">
            {t(`strategyPack.closed.${closed}` as DictionaryKey)}
          </Badge>
        ) : null}
        <span className="block text-xs text-zinc-600">
          {partyName(d.customerId)}
        </span>
        <DemandTags t={t} request={d} />
      </span>
    </li>
  );

  const tableNumber = (value: number | null, name: string, digits = 0) =>
    value === null ? (
      "—"
    ) : (
      <span
        key={name}
        className="block text-right tabular-nums"
        data-strategy-row-number={name}
      >
        {value.toLocaleString(t.intl, { maximumFractionDigits: digits })}
      </span>
    );
  /* Em andamento: cada estratégia com o seu card e, para a tabela, o resumo
     da linha (dono, 23/11/2026: cards ou tabela, à escolha). */
  const decisionItems =
    tab === "open"
      ? decisions.map((d) => {
          const demands = decisionDemands.filter((r) =>
            d.demandIds.includes(r.id),
          );
          const ref = d.reference?.[0];
          // Encomenda cancelada ou já em outro pedido (dono, 18/11/2026):
          // a estratégia não é aprovada nem gera o pedido; fica gravada
          // como está (recusar continua valendo).
          const closed = closedDemands(d, demands);
          const blocked = closed.size > 0;
          // Uma linha por produto da solicitação, com a quantidade somada,
          // a embalagem (fontes da ficha completa) e a última compra de
          // cada um (todos do mesmo fornecedor).
          const packLines = linePackings(demands, packings);
          const nameOf = (productId: string) =>
            productNameText(
              t,
              demands.find((r) => r.productId === productId)?.productName ?? "",
            );
          const refOf = (productId: string) =>
            d.reference?.find((x) => x.productId === productId);
          const closedList = [...closed.entries()]
            .map(([id, reason]) =>
              t("strategyPack.closed.item", {
                n: demands.find((r) => r.id === id)?.number ?? "—",
                reason: t(`strategyPack.closed.${reason}` as DictionaryKey),
              }),
            )
            .join(", ");
          const title = t("strategy.decision", { n: d.number });
          const touch = touchOf(d.id);
          const customers = [
            ...new Set(demands.map((r) => partyName(r.customerId))),
          ];
          const schedules = demands.flatMap((r) => r.schedule?.items ?? []);
          const blockedAlert = blocked ? (
            <div data-strategy-blocked-alert>
              <Alert tone="warning">
                <p className="font-semibold">
                  {t("strategyPack.closed.title")}
                </p>
                <p className="mt-0.5 text-xs">
                  {t(
                    d.status === "pending"
                      ? "strategyPack.closed.bodyPending"
                      : "strategyPack.closed.body",
                    { list: closedList },
                  )}
                </p>
              </Alert>
            </div>
          ) : null;
          const approveHere = d.status === "pending" && canApprove;
          // Encerrar a estratégia aprovada que parou (dono, 19/11/2026).
          const closeHere = blocked && d.status === "approved" && canClose;
          // A solicitação de um lote aparece uma vez (mesmo número e situação).
          const requestRows = [
            ...new Map(
              demands.map((r) => {
                const why = closed.get(r.id);
                return [
                  `${r.number ?? r.id}|${why ?? r.status}`,
                  { r, why },
                ] as const;
              }),
            ).values(),
          ];
          const shownLines = packLines.slice(0, CARD_PRODUCTS);
          const hiddenLines = packLines.length - shownLines.length;
          // Detalhes: tudo o que o card resume (as contas, a explicação da
          // parada, a programação inteira, a última compra completa e a
          // decisão com observação).
          const detailsButton = (
            <QuickDialog
              label={t("strategyCard.details")}
              title={t("strategyCard.detailsTitle", { title })}
              closeLabel={t("strategyCard.close")}
              size="lg"
              data-strategy-details={d.id}
            >
              <div className="space-y-3 text-sm">
                <p className="text-xs text-zinc-600">
                  {t(`strategy.choice.${d.choice}`)} ·{" "}
                  {t(`strategy.status.${d.status}` as DictionaryKey)}
                </p>
                {d.note ? (
                  <p className="whitespace-pre-line text-xs text-zinc-700">
                    <span className="font-medium">
                      {t("strategyCard.note")}:
                    </span>{" "}
                    {d.note}
                  </p>
                ) : null}
                <ul className="divide-y divide-zinc-100">
                  {demands.map((r) => demandRow(r, false, closed.get(r.id)))}
                </ul>
                {blockedAlert}
                {packLines.map((line) => (
                  <div key={line.productId} className="space-y-2">
                    <p className="text-xs font-semibold text-zinc-900">
                      {nameOf(line.productId)}
                    </p>
                    <PackingCells
                      marker={`detail:${d.id}:${line.productId}`}
                      totals={lineTotals(line, line.quantity)}
                      basis={line.basis}
                      texts={packingTexts}
                      intl={t.intl}
                      piecesText={line.quantity.toLocaleString(t.intl)}
                      extraWarnings={packWarnings(line.warnings)}
                    />
                    {d.choice === "last_supplier"
                      ? reference(refOf(line.productId))
                      : null}
                  </div>
                ))}
                {schedules.length ? (
                  <div>
                    <p className="text-xs font-medium text-zinc-700">
                      {t("strategy.line.schedule")}
                    </p>
                    <ul className="text-xs text-zinc-700">
                      {demands.flatMap((r) =>
                        (r.schedule?.items ?? []).map((i) => (
                          <li key={`${r.id}:${i.index}`}>
                            {r.number ? `nº ${r.number} · ` : ""}
                            {t("strategy.line.scheduleItem", {
                              index: i.index,
                              quantity: i.quantity.toLocaleString(t.intl),
                              date: formatDate(i.expectedAt, t),
                            })}
                          </li>
                        )),
                      )}
                    </ul>
                  </div>
                ) : null}
                {/* Aprovar com observação (opcional) ou recusar com o
                        motivo: o formulário de sempre, fora do card. */}
                {approveHere ? (
                  <form
                    action={decideStrategyAction}
                    className="grid gap-2 border-t border-zinc-100 pt-3"
                    data-strategy-approve-form
                    data-compact-fields
                  >
                    <input type="hidden" name="id" value={d.id} />
                    <p className="text-xs font-semibold text-zinc-900">
                      {t("strategyCard.decideTitle")}
                    </p>
                    <Field label={t("strategy.approvalNote")}>
                      <Textarea
                        name="note"
                        rows={2}
                        maxLength={2000}
                        className="shadow-none"
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      {blocked ? null : (
                        <SubmitButton
                          name="decision"
                          value="approve"
                          data-strategy-approve-note
                        >
                          {t("strategy.approve")}
                        </SubmitButton>
                      )}
                      <SubmitButton
                        name="decision"
                        value="reject"
                        variant="secondary"
                        data-strategy-reject-note
                      >
                        {t("strategy.reject")}
                      </SubmitButton>
                    </div>
                  </form>
                ) : null}
              </div>
            </QuickDialog>
          );
          const card = (
            <section
              key={d.id}
              id={`decision-${d.id}`}
              className={cx(
                cardClass,
                "gap-1",
                blocked && "border-amber-300 bg-amber-50/30",
              )}
              data-strategy-decision={d.status}
              data-strategy-decision-choice={d.choice}
              data-strategy-blocked={blocked ? "1" : undefined}
            >
              {/* Número da estratégia e situação; modalidade. */}
              <div className="flex flex-wrap items-center gap-1">
                <h3 className="text-[13px] font-semibold text-zinc-900">
                  {title}
                </h3>
                <Badge tone={d.status === "pending" ? "warning" : "success"}>
                  {t(`strategy.status.${d.status}` as DictionaryKey)}
                </Badge>
                {blocked ? (
                  <span title={t("strategyPack.closed.title")}>
                    <Badge tone="danger">{t("strategyCard.stopped")}</Badge>
                  </span>
                ) : null}
              </div>
              <p
                className="truncate text-[11px] font-medium text-zinc-800"
                title={t(`strategy.choice.${d.choice}`)}
              >
                {t(`strategy.choice.${d.choice}`)}
              </p>
              {/* Solicitação (link) e a situação dela. */}
              <div
                className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
                data-strategy-card-requests
              >
                {requestRows.map(({ r, why }) => {
                  const statusKey =
                    `reqStatusLabel.${r.status}` as DictionaryKey;
                  return (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-1"
                      data-strategy-demand={r.id}
                      data-strategy-demand-closed={why}
                    >
                      <Link
                        href={`/app/requests/${r.id}`}
                        className={cx(linkClass, "font-medium")}
                      >
                        {t("strategyCard.request")}{" "}
                        {r.number ? `nº ${r.number}` : "—"}
                      </Link>
                      {why ? (
                        <Badge tone="danger">
                          {t(`strategyPack.closed.${why}` as DictionaryKey)}
                        </Badge>
                      ) : t(statusKey) !== statusKey ? (
                        <Badge tone="neutral">{t(statusKey)}</Badge>
                      ) : null}
                    </span>
                  );
                })}
              </div>
              {/* Cliente e identificações. */}
              <div className="flex min-w-0 items-center gap-1.5">
                <p
                  className="min-w-0 flex-1 truncate font-medium text-zinc-900"
                  title={customers.join(", ")}
                >
                  <span className="text-[10px] uppercase tracking-wide text-zinc-500">
                    {t("strategyCard.customer")}:{" "}
                  </span>
                  {customers.join(", ") || "—"}
                </p>
                {demands[0] ? (
                  <div className="shrink-0 [&_*]:text-[10px] [&>*]:mt-0">
                    <DemandTags t={t} request={demands[0]} />
                  </div>
                ) : null}
              </div>
              {/* Produto e embalagem (os totais da ficha). */}
              {shownLines.map((line) => (
                <div
                  key={line.productId}
                  className="space-y-0.5"
                  data-strategy-decision-product={line.productId}
                >
                  <p
                    className="truncate font-semibold text-zinc-900"
                    title={nameOf(line.productId)}
                  >
                    {nameOf(line.productId)}
                  </p>
                  <CompactPack
                    marker={`${d.id}:${line.productId}`}
                    totals={lineTotals(line, line.quantity)}
                    basis={line.basis}
                    piecesText={line.quantity.toLocaleString(t.intl)}
                    texts={cardTexts}
                    packTexts={packingTexts}
                    intl={t.intl}
                  />
                </div>
              ))}
              {hiddenLines > 0 ? (
                <p
                  className="text-[11px] text-zinc-600"
                  data-strategy-more={hiddenLines}
                >
                  {t("strategyCard.more", { n: hiddenLines })}
                </p>
              ) : null}
              {schedules.length ? (
                <p className="truncate text-[11px] text-zinc-600">
                  {t("strategyCard.schedule")}:{" "}
                  {schedules.length > 1
                    ? t("strategyCard.scheduleCount", {
                        n: schedules.length,
                      })
                    : t("strategy.line.scheduleItem", {
                        index: schedules[0].index,
                        quantity: schedules[0].quantity.toLocaleString(t.intl),
                        date: formatDate(schedules[0].expectedAt, t),
                      })}
                </p>
              ) : null}
              {/* Última compra (pedido direto), em duas linhas. */}
              {d.choice === "last_supplier" ? compactReference(ref) : null}
              {d.note ? (
                <p
                  className="truncate text-[11px] text-zinc-600"
                  title={d.note}
                >
                  {t("strategyCard.note")}: {d.note}
                </p>
              ) : null}
              {blocked ? (
                <p
                  className="truncate rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                  title={t(
                    d.status === "pending"
                      ? "strategyPack.closed.bodyPending"
                      : "strategyPack.closed.body",
                    { list: closedList },
                  )}
                  data-strategy-blocked-summary
                >
                  {t("strategyCard.blocked")}
                </p>
              ) : null}
              <TouchLines touch={touch} texts={touchTexts} />
              {d.status === "pending" && !canApprove ? (
                <p className="text-[11px] text-zinc-500">
                  {t("strategy.waitingApproval")}
                </p>
              ) : null}
              {d.status === "approved" &&
              (d.choice === "quote" || d.choice === "quote_last") ? (
                <p
                  className="text-[11px] text-zinc-600"
                  data-strategy-quote-pending
                >
                  {t("strategy.quotePending")}{" "}
                  {d.quoteId ? (
                    <Link
                      href={`/app/purchase-quotes/${d.quoteId}`}
                      className={linkClass}
                      data-strategy-quote-link={d.quoteId}
                    >
                      {t("strategy.openQuote")}
                    </Link>
                  ) : null}
                </p>
              ) : null}
              {/* Ações, numa linha: Aprovar (um toque), Recusar e
                      Encerrar (pedem a observação numa caixa), Gerar pedido
                      (formulário no painel) e Detalhes. */}
              <div
                className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-1"
                data-strategy-card-actions
              >
                {approveHere && !blocked ? (
                  <form action={decideStrategyAction} className="contents">
                    <input type="hidden" name="id" value={d.id} />
                    <SubmitButton
                      name="decision"
                      value="approve"
                      className="px-2.5 py-1 text-xs"
                      data-strategy-approve
                    >
                      {t("strategy.approve")}
                    </SubmitButton>
                  </form>
                ) : null}
                {approveHere ? (
                  <QuickDialog
                    label={t("strategy.reject")}
                    title={t("strategyCard.rejectTitle", { n: d.number })}
                    closeLabel={t("strategyCard.close")}
                    data-strategy-reject-open={d.id}
                  >
                    <form
                      action={decideStrategyAction}
                      className="grid gap-2"
                      data-compact-fields
                    >
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <Field label={t("strategyCard.rejectNote")}>
                        <Textarea
                          name="note"
                          rows={3}
                          maxLength={2000}
                          required
                          className="shadow-none"
                        />
                      </Field>
                      <div>
                        <SubmitButton variant="secondary" data-strategy-reject>
                          {t("strategy.reject")}
                        </SubmitButton>
                      </div>
                    </form>
                  </QuickDialog>
                ) : null}
                {closeHere ? (
                  <QuickDialog
                    label={t("strategyClose.button")}
                    title={t("strategyCard.closeTitle", { n: d.number })}
                    closeLabel={t("strategyCard.close")}
                    data-strategy-close-open={d.id}
                  >
                    <form
                      action={closeStrategyAction}
                      className="grid gap-2"
                      data-strategy-close-form
                    >
                      <input type="hidden" name="id" value={d.id} />
                      <p className="text-xs text-zinc-600">
                        {t("strategyClose.hint")}
                      </p>
                      <Field label={t("strategyClose.note")}>
                        <Textarea
                          name="note"
                          rows={2}
                          maxLength={2000}
                          className="shadow-none"
                        />
                      </Field>
                      <div>
                        <SubmitButton
                          variant="secondary"
                          confirmText={t("strategyClose.confirm", {
                            n: d.number,
                          })}
                          data-strategy-close
                        >
                          {t("strategyClose.button")}
                        </SubmitButton>
                      </div>
                    </form>
                  </QuickDialog>
                ) : null}
                {detailsButton}
              </div>
            </section>
          );
          return {
            d,
            card,
            title,
            touch,
            customers,
            products: packLines.map((l) => nameOf(l.productId)),
            // Peças, caixas master e m³ da estratégia: a soma dos produtos.
            sum: sumPackingTotals(
              packLines.map((l) => lineTotals(l, l.quantity)),
            ),
            supplier: ref?.supplierName ?? null,
            blocked,
            requestNumbers: demands
              .map((r) => r.number)
              .filter((n): n is number => typeof n === "number"),
          };
        })
      : [];

  return (
    <div data-strategy-page={lines.length} data-compact-fields>
      <PageHeader
        title={t("strategy.title")}
        subtitle={t("strategy.subtitle")}
      />
      <ActionError t={t}>{errorText}</ActionError>
      {typeof chosen === "string" ? (
        <div className="mb-2" role="status" data-strategy-chosen>
          <Alert tone="success">{t("strategy.chosen", { n: chosen })}</Alert>
        </div>
      ) : null}
      {typeof closed === "string" ? (
        <div className="mb-2" role="status" data-strategy-closed>
          <Alert tone="success">
            {Number(reopened) > 0
              ? t("strategyClose.doneReopened", {
                  n: closed,
                  count: Number(reopened),
                })
              : t("strategyClose.done", { n: closed })}
          </Alert>
        </div>
      ) : null}
      {typeof decided === "string" ? (
        <div className="mb-2" role="status" data-strategy-decided>
          <Alert tone="success">{t("strategy.decided", { n: decided })}</Alert>
        </div>
      ) : null}
      <HashTab />
      <LinkTabs
        label={t("strategy.tabs.label")}
        data-strategy-tabs={tab}
        tabs={(
          [
            ["waiting", blocks.length + board.groups.length],
            ["open", decisions.length],
            ["sent", sentRows.length],
          ] as const
        ).map(([id, count]) => ({
          id,
          href: `/app/purchase-strategy?tab=${id}`,
          count,
          active: tab === id,
          label: t(`strategy.tabs.${id}` as DictionaryKey),
          data: { "data-strategy-tab": id },
        }))}
        // Enviadas já é uma tabela: a escolha vale nas outras duas abas.
        end={
          tab === "sent" ||
          (tab === "waiting" && !board.groups.length) ? null : (
            <StrategyViewToggle
              view={view}
              chosen={viewParam === "table" || viewParam === "cards"}
              hrefs={{
                cards: `/app/purchase-strategy?tab=${tab}&view=cards`,
                table: `/app/purchase-strategy?tab=${tab}&view=table`,
              }}
              labels={{
                label: t("strategyView.label"),
                cards: t("strategyView.cards"),
                table: t("strategyView.table"),
              }}
            />
          )
        }
      />

      {tab === "waiting" ? (
        <>
          <StrategyBlocksTable
            t={t}
            rows={blockRows}
            touchTexts={touchTexts}
            touchOf={(row) => firstTouch(row.subjectIds.map(touchOf))}
            situation={{
              heads: situationHeads,
              cells: Object.fromEntries(
                blocks.map((b) => [b.key, waitingCells(b.demands)]),
              ),
            }}
          />
          {board.groups.length ? (
            <section className="mt-4">
              <h2 className="mb-2 text-sm font-semibold text-zinc-900">
                {t("strategyBlock.requestsTitle", { n: board.groups.length })}
              </h2>
              <StrategyQueue
                view={view}
                tableTexts={{
                  heads: [
                    t("strategyTable.request"),
                    t("strategyTable.customer"),
                    t("strategyTable.origin"),
                    t("strategyTable.products"),
                    t("strategyTable.pieces"),
                    t("strategyTable.boxes"),
                    t("strategyTable.cbm"),
                    // Uma informação por coluna (dono, 06/12/2026): o fornecedor
                    // e o preço da última compra em colunas próprias; o preço só
                    // para quem vê o preço de compra.
                    t("strategyTable.lastSupplier"),
                    ...(seesPrice ? [t("strategyTable.lastPrice")] : []),
                    t("strategyTable.choice"),
                  ],
                  open: t("strategyTable.open"),
                  close: t("strategyTable.close"),
                  productsN: t("strategyTable.productsN", { n: "{n}" }),
                  showLastPrice: seesPrice,
                  // A solicitação espera a escolha da Wellmix.
                  situation: {
                    heads: situationHeads,
                    cells: Object.fromEntries(
                      board.groups.map((g) => [
                        g.key,
                        waitingCells(
                          board.lines
                            .filter((l) => g.demandIds.includes(l.demand.id))
                            .map((l) => l.demand),
                        ),
                      ]),
                    ),
                  },
                }}
                lines={lines}
                groups={groups}
                checks={Object.fromEntries(board.checks)}
                texts={texts}
                canChoose={canChoose}
                // Gerar o login do parceiro aqui (dono, 20/11/2026): só o
                // administrador (docs/EQUIPE_ACESSOS.md, R5).
                partnerLogin={partnerLoginSetup(user, t)}
              />
            </section>
          ) : null}
        </>
      ) : null}

      {tab === "open" ? (
        <section data-strategy-open={decisions.length}>
          {decisions.length ? (
            view === "table" ? (
              <StrategyTable
                marker="open"
                heads={[
                  t("strategyTable.decision"),
                  t("strategyTable.status"),
                  // "Parada" em coluna própria (dono, 06/12/2026).
                  t("strategyCard.stopped"),
                  t("strategyTable.choice"),
                  t("strategyTable.requests"),
                  t("strategyTable.customer"),
                  t("strategyTable.products"),
                  t("strategyTable.pieces"),
                  t("strategyTable.boxes"),
                  t("strategyTable.cbm"),
                  t("strategyTable.supplier"),
                  ...situationHeads,
                  ...touchHeads(touchTexts),
                ]}
              >
                {decisionItems.map((item) => (
                  <StrategyTableRow
                    key={item.d.id}
                    rowKey={item.d.id}
                    anchorId={`decision-${item.d.id}`}
                    columns={17}
                    labels={{
                      open: t("strategyTable.open"),
                      close: t("strategyTable.close"),
                    }}
                    highlight={item.blocked}
                    cells={[
                      <span key="n" className="font-semibold text-zinc-900">
                        {item.title}
                      </span>,
                      <Badge
                        key="s"
                        tone={
                          item.d.status === "pending" ? "warning" : "success"
                        }
                      >
                        {t(`strategy.status.${item.d.status}` as DictionaryKey)}
                      </Badge>,
                      item.blocked ? (
                        <Badge key="b" tone="danger">
                          {t("strategyCard.stopped")}
                        </Badge>
                      ) : (
                        "—"
                      ),
                      t(`strategy.choice.${item.d.choice}`),
                      item.requestNumbers.length
                        ? item.requestNumbers.map((n) => `#${n}`).join(", ")
                        : "—",
                      item.customers.join(", ") || "—",
                      <span key="p" title={item.products.join(", ")}>
                        {item.products.length === 1
                          ? item.products[0]
                          : t("strategyTable.productsN", {
                              n: item.products.length,
                            })}
                      </span>,
                      tableNumber(item.sum.pieces, "pieces"),
                      tableNumber(item.sum.masterBoxes, "boxes"),
                      tableNumber(item.sum.cbm, "cbm", 3),
                      item.supplier ?? "—",
                      // Escolhida; falta aprovar e gerar o pedido.
                      ...directCells(item.d),
                      ...touchCells(item.touch),
                    ]}
                  >
                    {item.card}
                  </StrategyTableRow>
                ))}
              </StrategyTable>
            ) : (
              <StrategyGrid marker="open">
                {decisionItems.map((item) => item.card)}
              </StrategyGrid>
            )
          ) : (
            <p className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-500">
              {t("strategy.openEmpty")}
            </p>
          )}
        </section>
      ) : null}

      {tab === "sent" ? (
        sentRows.length ? (
          <Table dense data-strategy-sends tableClassName="min-w-[52rem]">
            <thead>
              <tr>
                <Th>{t("strategy.sent.col.what")}</Th>
                {/* Uma informação por coluna (dono, 06/12/2026): quantos
                      itens, as solicitações e os produtos, cada um na sua. */}
                <Th>{t("strategy.sent.col.items")}</Th>
                <Th>{t("strategy.sent.col.requests")}</Th>
                <Th>{t("strategy.sent.col.products")}</Th>
                <Th>{t("strategy.sent.col.at")}</Th>
                <Th>{t("strategy.sent.col.status")}</Th>
                <Th>{t("strategy.sent.col.send")}</Th>
                {situationHeads.map((head) => (
                  <Th key={head}>{head}</Th>
                ))}
                {touchHeads(touchTexts).map((head, i) => (
                  <Th key={i}>{head}</Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sentRows.map(({ send, line, index }) => {
                const quote = line.quoteId
                  ? sentQuotes.find((q) => q.id === line.quoteId)
                  : null;
                const sendHref = `/app/purchase-strategy/sends/${send.id}`;
                // A linha abre a cotação; o pedido direto, a estratégia em
                // andamento; a que não saiu, o resultado do envio.
                const href = line.quoteId
                  ? `/app/purchase-quotes/${line.quoteId}`
                  : line.decisionId
                    ? `/app/purchase-strategy?tab=open#decision-${line.decisionId}`
                    : sendHref;
                const label = line.quoteId
                  ? quote
                    ? t("strategy.send.quote", { n: quote.number })
                    : t("strategy.sent.col.what")
                  : line.decisionId
                    ? t("strategy.sent.direct")
                    : t("strategy.sent.failed");
                const demands = (line.demandIds ?? [line.demandId])
                  .map((id) => sentDemands.find((d) => d.id === id))
                  .filter((d): d is Request => !!d);
                // O bloco (dono, 23/12/2026): os produtos sem repetir.
                const names = [
                  ...new Set(
                    demands.map((d) => productNameText(t, d.productName)),
                  ),
                ];
                const shownNames = names.slice(0, 3);
                const requestNumbers = [
                  ...new Set(
                    demands.flatMap((d) => (d.number ? [d.number] : [])),
                  ),
                ];
                const shown = requestNumbers.slice(0, 3);
                const more = (total: number, seen: number) =>
                  total > seen
                    ? ` ${t("strategy.sent.more", { n: total - seen })}`
                    : "";
                const missing = line.recipients.filter(
                  (r) => r.status === "blocked" || r.status === "failed",
                ).length;
                return (
                  <tr
                    key={`${send.id}:${index}`}
                    data-strategy-send={send.id}
                    data-strategy-sent-row={
                      line.quoteId ?? line.decisionId ?? ""
                    }
                  >
                    <Td>
                      <Link
                        href={href}
                        className={cx(linkClass, "font-medium")}
                        data-strategy-sent-open
                      >
                        {label}
                      </Link>
                    </Td>
                    <Td
                      className="text-right tabular-nums"
                      data-strategy-sent-count
                    >
                      {line.plan?.items.length ?? (demands.length || "—")}
                    </Td>
                    <Td>
                      {shown.length
                        ? shown.map((n) => `#${n}`).join(", ")
                        : "—"}
                      {more(requestNumbers.length, shown.length)}
                    </Td>
                    <Td>
                      {line.plan ? (
                        <span className="block text-xs text-zinc-500">
                          {planTitle(line.plan, t)}
                        </span>
                      ) : null}
                      {shownNames.join(", ") || "—"}
                      {more(names.length, shownNames.length)}
                    </Td>
                    <Td className="whitespace-nowrap text-zinc-600">
                      {formatDate(send.createdAt, t)}
                    </Td>
                    <Td>
                      <Badge
                        tone={
                          line.error
                            ? "danger"
                            : missing
                              ? "warning"
                              : "success"
                        }
                      >
                        {line.error
                          ? t("strategy.sent.failed")
                          : missing
                            ? t("strategy.sends.failures", { n: missing })
                            : line.quoteId
                              ? t("strategy.sends.ok")
                              : t("strategy.tabs.open")}
                      </Badge>
                    </Td>
                    <Td className="whitespace-nowrap">
                      <Link href={sendHref} className={linkClass}>
                        {t("strategy.sends.one", { n: send.number })}
                      </Link>
                    </Td>
                    {sentSituation(send, line, quote ?? null).map(
                      (value, i) => (
                        <Td key={`s${i}`} className="whitespace-nowrap">
                          {value}
                        </Td>
                      ),
                    )}
                    {touchCells(touchOf(send.id)).map((value, i) => (
                      <Td key={i} className="whitespace-nowrap">
                        {value}
                      </Td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>{t("strategy.sends.empty")}</Empty>
        )
      ) : null}
    </div>
  );
}
