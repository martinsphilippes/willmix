import { ActionError } from "@/components/action-error";
import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { canOpen } from "@/lib/auth/screens";
import { purchaseQuotesInPhase } from "@/lib/auth/phase";
import { PhaseLink } from "@/components/phase-link";
import { isWellmix } from "@/lib/auth/permissions";
import { listSupplierRequests } from "@/lib/services/supplier-requests";
import { getT } from "@/i18n/server";
import { STATUS_TONE, answerText } from "./_components/status";
import { SlaBadge, dateTime } from "./_components/negotiation";
import {
  notifyLateSupplierRequests,
  slaOf,
  supplierRequestSlaMinutes,
} from "@/lib/services/supplier-request-negotiation";
import { finishedLate, groupRequests } from "@/lib/supplier-requests";
import {
  samplingOf,
  samplingStepDueAt,
  supplierRequestStepHref,
  supplierRequestTurn,
} from "@/lib/supplier-request-sampling";
import { activityDays } from "@/lib/services/activity-due";
import { dictionaries } from "@/i18n/dictionaries";
import { StatusLink } from "@/components/status-link";
import { SUPPLIER_REQUEST_STATUSES } from "@/lib/db/schema";
import { fallbackError } from "@/i18n/error-text";
import {
  consultaSummary,
  type ConsultaSummary,
} from "./_components/request-load";
import { getSettings } from "@/lib/settings";
import { referenceContainer } from "@/lib/services/request-occupancy";
import {
  requestClosed,
  requestDecided,
  requestOrderState,
} from "@/lib/supplier-request-closing";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Card,
  Empty,
  formatDate,
  LinkButton,
  OpenLink,
  PageHeader,
  Table,
  Td,
  Th,
  cx,
  linkClass,
  rowClass,
} from "@/components/ui";
import { can, canSeePurchasePrice } from "@/lib/auth/function-access";
import { loadOrderCells } from "@/lib/services/order-cells";
import {
  OrderTotalsTds,
  orderHeadText,
} from "@/components/order-standard-cells";
import { getStore, type PurchaseQuote } from "@/lib/db";
import {
  quoteRunningDue,
  quoteTurnDueAt,
  quoteState,
  sweepQuotes,
} from "@/lib/services/purchase-quote";
import { turnTone, turnWaitingKey } from "@/lib/turn";
import {
  inquiryOrderResponsible,
  supplierRequestResponsibles,
} from "@/lib/services/supplier-request-turns";
import { samplingSlaDays } from "@/lib/services/supplier-request-sampling";
import {
  ResponsibleLogins,
  ResponsibleTip,
} from "@/components/request-responsible-tip";
import { QuoteDeadline } from "../purchase-quotes/_time";
import { SupplierInquiries } from "./_components/supplier-inquiries";
import { CompletionTd, SlaText } from "@/components/situation-cells";
import { pinnedColumns } from "@/components/pinned-columns";
import type { ReactNode } from "react";
import { quoteCompletion, requestCompletion } from "@/lib/inquiry-completion";
import { stepTouchCells } from "@/lib/services/step-touch";
import { StepTouchHeads, StepTouchTds } from "@/components/step-touch-cells";
import { LinkTabs } from "@/components/link-tabs";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

/*
 * Solicitações ao fornecedor (docs/SUPPLIER_REQUESTS.md): a Wellmix vê todas;
 * o fornecedor, só as do próprio cadastro. Duas abas (dono, 18/11/2026): "Em
 * negociação" (a primeira) e "Encerradas" (todos os produtos decididos), onde
 * a solicitação com todos os produtos cadastrados ganha "Gerar pedido", que
 * leva ao quadro "Gerar pedido de compra" (por fornecedor, para juntar outras
 * solicitações do mesmo fornecedor e ajustar a quantidade).
 */

export default async function SupplierRequestsPage({
  searchParams,
}: PageProps<"/app/supplier-requests">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/supplier-requests");
  requireScreen(user, "quotes");
  const t = await getT();
  // SLA estourado: avisa uma vez (Wellmix e fornecedor) ao abrir a lista.
  // Depois da resposta (`after`): os avisos gravam e mandam e-mail, e a
  // lista não precisa esperar por eles (o selo de SLA é calculado na hora).
  after(async () => {
    await notifyLateSupplierRequests().catch((error) =>
      console.error("notifyLateSupplierRequests", error),
    );
    await import("@/lib/services/supplier-request-sampling")
      .then((m) => m.notifyLateSampling())
      .catch((error) => console.error("notifyLateSampling", error));
  });
  const wellmix = isWellmix(user);
  // Consultas do fornecedor (dono, 27/11/2026): os convites de book, as
  // solicitações e as cotações de compra numa tabela só, a padrão dele.
  if (!wellmix)
    return (
      <SupplierInquiries
        user={user}
        closedTab={(await searchParams).tab === "closed"}
        t={t}
      />
    );
  // Preço de compra: a Wellmix com "Ver preço de compra"; o fornecedor vê o
  // dele (dono, 15/11/2026; docs/LINHA_DE_VISAO.md, seção 7).
  const seesPrice = !wellmix || canSeePurchasePrice(user);
  const showPurchase =
    wellmix && canOpen(user, "orders") && can(user, "purchaseOrder.generate");
  // Leituras independentes em paralelo.
  const [entries, slaMinutes, query] = await Promise.all([
    listSupplierRequests(user),
    supplierRequestSlaMinutes(),
    searchParams,
  ]);
  const now = new Date();
  const closedTab = query.tab === "closed";
  // Cotação unificada (dono, 22/11/2026; docs/QUOTATION.md), só da Wellmix:
  // a lista mostra todas as cotações (as solicitações ao fornecedor e as
  // cotações de compra ainda com os fornecedores). A cotação de compra
  // aprovada segue na linha da solicitação que nasceu dela; a cancelada vai
  // para Encerradas. A aba dos convites de book saiu em 21/12/2026 (D6a).
  if (wellmix) await sweepQuotes(now).catch(() => null);
  const store = getStore();
  // A cotação de compra é da área "Estratégia e cotação de compra": com ela
  // fechada na fase do go-live, as linhas dela somem da lista (dono,
  // 21/12/2026, D13b de docs/LIMPEZA_GO_LIVE.md; o administrador vê tudo).
  const quotes =
    wellmix && purchaseQuotesInPhase(user)
      ? (
          await store
            .list("purchase_quotes", {
              orderBy: "createdAt",
              direction: "desc",
            })
            .catch(() => [] as PurchaseQuote[])
        ).filter((q) => q.status !== "approved")
      : [];
  const quoteResponses = quotes.length
    ? await store.list("purchase_quote_responses", {
        filter: { quoteId: quotes.map((q) => q.id) },
      })
    : [];
  const quoteSuppliers = quoteResponses.length
    ? await store.list("parties", {
        filter: { id: [...new Set(quoteResponses.map((r) => r.supplierId))] },
      })
    : [];
  // Origem da cotação (dono, 22/11/2026): três, e todas passam pela
  // Estratégia de compra e pela Cotação: Book, Encomenda ou Reposição. Sem
  // book, vale a demanda de onde ela nasceu (a reposição do Planner ou a
  // encomenda do cliente); com as duas na mesma cotação, as duas aparecem.
  const demandIds = wellmix
    ? [
        ...new Set([
          ...quotes.flatMap((q) => q.demandIds ?? []),
          ...(entries ?? []).flatMap((e) =>
            e.request.bookingLotId ? [] : (e.request.demandIds ?? []),
          ),
        ]),
      ]
    : [];
  const demands = demandIds.length
    ? await store
        .list("requests", { filter: { id: demandIds } })
        .catch(() => [])
    : [];
  const replenishment = new Set(
    demands.filter((d) => d.origin === "replenishment").map((d) => d.id),
  );
  const originText = (bookingLotId: string | null, ids: string[] | null) => {
    if (bookingLotId) return t("quotation.origin.book");
    const list = ids ?? [];
    const kinds = [
      list.some((id) => !replenishment.has(id)) || !list.length
        ? t("quotation.origin.order")
        : null,
      list.some((id) => replenishment.has(id))
        ? t("quotation.origin.replenishment")
        : null,
    ].filter(Boolean);
    return kinds.join(" · ");
  };
  const openQuotes = quotes.filter((q) => q.status !== "cancelled");
  const closedQuotes = quotes.filter((q) => q.status === "cancelled");
  const tabQuotes = closedTab ? closedQuotes : openQuotes;
  // "Gerar pedido" de uma linha: os produtos dela vêm marcados no quadro.
  const error = typeof query.error === "string" ? query.error : "";
  const errorKey = [
    `purchaseOrder.error.${error}`,
    `supplierRequests.error.${error}`,
    `common.${error}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  const errorText = !error
    ? null
    : errorKey
      ? t(errorKey)
      : fallbackError(t, error);

  // Uma linha por solicitação: os produtos abertos juntos para o fornecedor
  // ficam dentro dela (a antiga, sem batchId, é uma linha sozinha). Sem
  // colunas de produto (dono, 18/11/2026): a solicitação pode ter milhares;
  // os produtos ficam na tela da solicitação.
  const rows = entries ?? [];
  const supplierOf = new Map(rows.map((e) => [e.request.id, e.supplier]));
  const allRequests = groupRequests(rows.map((e) => e.request)).map((list) =>
    [...list].sort(
      (a, b) => a.number - b.number || a.createdAt.localeCompare(b.createdAt),
    ),
  );
  const closedRequests = allRequests.filter((list) => requestClosed(list));
  const openRequests = allRequests.filter((list) => !requestClosed(list));
  const requests = closedTab ? closedRequests : openRequests;
  // Prazo de cada atividade, pelas Configurações (dono, 24/12/2026).
  const [samplingDays, days] = await Promise.all([
    samplingSlaDays(),
    activityDays(),
  ]);
  // Vez (dono, 24/11/2026): quem age em cada linha, a mesma peça da tabela
  // da cotação, e o login de quem envia à vista para o administrador. Só a
  // Wellmix; cada fornecedor com o seu tipo (Trading aparece como Trading).
  const supplierType = new Map(
    rows.map((e) => [e.request.supplierId, e.supplier?.type ?? null]),
  );
  const responsible = wellmix
    ? await supplierRequestResponsibles(user, requests.flat(), {
        slaMinutes,
        samplingDays,
        tradingOf: (id) => supplierType.get(id) === "trading",
        translate: (key) => t(key as DictionaryKey),
      })
    : new Map<string, null>();
  // Com quem está a consulta pronta para virar pedido (dono, 16/12/2026):
  // quem cria o pedido, a mesma regra da pendência "Criar o pedido".
  const orderWho =
    wellmix && showPurchase
      ? await inquiryOrderResponsible(user, (key) =>
          t(key as DictionaryKey),
        ).catch(() => null)
      : null;
  const tabProducts = new Set(requests.flat().map((p) => p.bookingItemId)).size;
  // 1º acesso e 1º download do passo (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): a cotação de compra pela cotação e a consulta
  // pelo grupo dela (`batchId || id`).
  const [quoteTouch, requestTouch] = await Promise.all([
    stepTouchCells({
      user,
      subject: "purchase_quote",
      subjectIds: tabQuotes.map((q) => q.id),
      stepIds: ["new-product/negotiations"],
    }).catch(() => null),
    stepTouchCells({
      user,
      subject: "supplier_request",
      subjectIds: requests.map((list) => list[0].batchId || list[0].id),
      stepIds: ["new-product/negotiations"],
    }).catch(() => null),
  ]);
  // Pedido de compra (docs/PURCHASE_ORDER.md), só na aba Encerradas: os
  // produtos aprovados de cada fornecedor que ainda não estão em pedido.

  /* Tabela padrão de pedidos (dono, 22 e 23/11/2026; docs/ORDER_TABLES.md),
     só para a Wellmix: as colunas padrão primeiro, na ordem, e as próprias
     da cotação (Origem, Resposta, Finalizada e o pedido) no fim. O
     fornecedor segue com a lista dele, sem cliente nem venda. Cada cotação
     nasce de uma solicitação só (um cliente); a de book não tem cliente. */
  /* Colunas da lista de Consultas (dono, 10/12/2026; docs/SUPPLIER_REQUESTS.md,
     "Colunas da lista de Consultas"): ainda não há pedido, então saem as
     colunas do cliente e do pagamento e entram as da consulta (família,
     book, itens, programações, ETD, containers, CBM e valor de compra),
     contadas pelos itens dela. A cotação de compra segue com o CBM das
     demandas de onde nasceu. */
  const cells = wellmix
    ? await loadOrderCells(
        tabQuotes.map((q) => ({
          key: `q:${q.id}`,
          requestIds: q.demandIds ?? [],
        })),
      ).catch(() => null)
    : null;
  const lotIds = [
    ...new Set(
      requests
        .flat()
        .map((p) => p.bookingLotId)
        .filter((id): id is string => !!id),
    ),
  ];
  const lots = lotIds.length
    ? await store
        .list("booking_lots", { filter: { id: lotIds } })
        .catch(() => [])
    : [];
  const lotById = new Map(lots.map((l) => [l.id, l]));
  const familyCodes = [
    ...new Set(lots.map((l) => l.familyCode).filter((c): c is string => !!c)),
  ];
  const familyName = new Map(
    (familyCodes.length
      ? await store
          .list("families", { filter: { code: familyCodes } })
          .catch(() => [])
      : []
    ).map((f) => [f.code, f.name]),
  );
  const container = referenceContainer(
    [],
    (await getSettings()).containerTypes,
  );
  const capacityCbm = container?.capacityCbm ?? null;
  const containerCode = container?.code ?? "";
  const ymd = (d: string) => formatDate(d.slice(0, 10), t);
  const consultaCells = (s: ConsultaSummary | null, cbmCells?: ReactNode) => (
    <>
      <Td className={numTd} data-consulta-col="items">
        {s ? s.items.toLocaleString(t.intl) : "—"}
      </Td>
      <Td className={numTd} data-consulta-col="rounds">
        {s ? s.rounds : "—"}
      </Td>
      <Td
        className="whitespace-nowrap tabular-nums"
        data-consulta-col="deadline"
      >
        {s?.dates.length
          ? s.dates.length === 1
            ? ymd(s.dates[0])
            : `${ymd(s.dates[0])} → ${ymd(s.dates.at(-1)!)}`
          : "—"}
      </Td>
      <Td
        className="whitespace-nowrap tabular-nums"
        data-consulta-col="containers"
      >
        <span
          title={
            s?.missing ? t("consultaList.partial", { n: s.missing }) : undefined
          }
        >
          {s?.containers
            ? `${s.containers} × ${containerCode}${
                s.occupancy !== null
                  ? ` · ${Math.round(s.occupancy * 100)}%`
                  : ""
              }${s.missing ? " *" : ""}`
            : "—"}
        </span>
      </Td>
      {cbmCells ?? (
        <>
          <Td className={numTd} data-consulta-col="cbm">
            <span
              title={
                s?.missing
                  ? t("consultaList.partial", { n: s.missing })
                  : undefined
              }
            >
              {s && s.cbm !== null
                ? `${s.cbm.toLocaleString(t.intl, { maximumFractionDigits: 3 })}${
                    s.missing ? " *" : ""
                  }`
                : "—"}
            </span>
          </Td>
          {seesPrice ? (
            <Td className={numTd} data-consulta-col="value">
              <span
                title={
                  s?.unpriced
                    ? t("consultaList.unpriced", { n: s.unpriced })
                    : undefined
                }
              >
                {s?.amounts.length
                  ? `${s.incoterm ? `${s.incoterm} ` : ""}${s.amounts
                      .map(
                        (a) =>
                          `${a.currency} ${a.amount.toLocaleString(t.intl, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`,
                      )
                      .join(" · ")}${s.unpriced ? " *" : ""}`
                  : "—"}
              </span>
            </Td>
          ) : null}
        </>
      )}
    </>
  );
  const numTd = "whitespace-nowrap text-right tabular-nums";
  // Colunas da Consulta (dono, 27/11/2026): Nº, Fornecedor e Origem
  // primeiro, fixas na rolagem; "Tipo de venda" saiu da tabela.
  // Larguras (dono, 16/12/2026): o título "Nº da Pre-order" numa linha só e
  // Origem do tamanho de "Encomenda" e "Reposição" (sem o vazio de antes).
  const PIN_WIDTHS = ["8rem", "10rem", "5.5rem"];
  const pin = pinnedColumns(PIN_WIDTHS);
  /** Título da coluna fixa numa linha; o que não couber vira "…" (o nome inteiro no title). */
  const pinnedHead = (i: number, text: string) => (
    <Th
      className={cx(pin.cell(i, true), "whitespace-nowrap")}
      style={pin.style(i)}
    >
      <span
        className="inline-block truncate align-bottom"
        style={{ maxWidth: `calc(${PIN_WIDTHS[i]} - 1rem)` }}
        title={text}
      >
        {text}
      </span>
    </Th>
  );
  const pinned = (
    i: number,
    content: ReactNode,
    mark?: Record<string, string>,
  ) => (
    <Td className={pin.cell(i)} style={pin.style(i)} {...(mark ?? {})}>
      <div
        style={pin.box(i)}
        className="truncate whitespace-nowrap"
        title={typeof content === "string" ? content : undefined}
      >
        {content}
      </div>
    </Td>
  );
  const openedCell = (createdAt: string) => (
    <Td className="whitespace-nowrap tabular-nums" data-consulta-col="openedAt">
      {formatDate(createdAt, t)}
    </Td>
  );

  /* As colunas do fim da consulta (Finalizada em, No prazo, Completude e
     Pedido): na aba Encerradas vêm logo depois das fixas, antes de "Aberta
     em" (dono, 16/12/2026); em andamento, no fim, como antes. */
  const closingHeads = (
    <>
      <Th className="whitespace-nowrap">
        {t("supplierRequests.col.finishedAt")}
      </Th>
      <Th className="whitespace-nowrap">
        {t("supplierRequests.col.finishedOnTime")}
      </Th>
      {/* Completude (dono, 27/11/2026). */}
      <Th className="whitespace-nowrap">{orderHeadText(t, "completion")}</Th>
      {showPurchase ? (
        <Th className="whitespace-nowrap">{t("supplierRequests.col.order")}</Th>
      ) : null}
    </>
  );

  return (
    <>
      <PageHeader
        title={t(wellmix ? "quotation.list.title" : "customerRequests.title")}
        subtitle={t(
          wellmix ? "quotation.list.subtitle" : "customerRequests.subtitle",
        )}
      />
      {errorText ? (
        <div className="mb-3">
          <ActionError t={t}>{errorText}</ActionError>
        </div>
      ) : null}
      <LinkTabs
        label={t("supplierRequests.tabs.label")}
        data-supplier-request-tabs=""
        tabs={(
          [
            [
              "open",
              "/app/supplier-requests",
              openRequests.length + openQuotes.length,
            ],
            [
              "closed",
              "/app/supplier-requests?tab=closed",
              closedRequests.length + closedQuotes.length,
            ],
          ] as const
        ).map(([id, href, count]) => ({
          id,
          href,
          count,
          active: (id === "closed") === closedTab,
          label: t(
            (wellmix
              ? `quotation.tabs.${id}`
              : `supplierRequests.tabs.${id}`) as DictionaryKey,
          ),
          data: { "data-supplier-request-tab": id },
        }))}
      />
      {/* O quadro "Gerar pedido de compra" saiu daqui (dono, 01/12/2026;
          docs/INQUIRY_ORDER.md, seção 8): o pedido só nasce pela tela de
          criação do pedido, aberta pelo botão da linha. */}
      {entries === null ? (
        <Alert tone="warning">
          {t("supplierRequests.selection.schemaMissing")}
        </Alert>
      ) : requests.length || tabQuotes.length ? (
        <Card>
          <p className="mb-2 text-sm text-zinc-600" data-supplier-request-count>
            {t(wellmix ? "quotation.list.count" : "customerRequests.count", {
              n: requests.length + tabQuotes.length,
              products:
                tabProducts +
                new Set(
                  tabQuotes.flatMap((q) => q.items.map((i) => i.productId)),
                ).size,
            })}
          </p>
          <Table alwaysSearch>
            <thead>
              <tr data-order-table="quotation">
                {pinnedHead(0, t("consultaList.col.number"))}
                {pinnedHead(1, orderHeadText(t, "supplier"))}
                {pinnedHead(2, t("quotation.col.origin"))}
                {closedTab ? closingHeads : null}
                <Th className="whitespace-nowrap" data-consulta-head="openedAt">
                  {t("consultaList.col.openedAt")}
                </Th>
                <Th data-consulta-head="family">
                  {t("consultaList.col.family")}
                </Th>
                <Th data-consulta-head="book">{t("consultaList.col.book")}</Th>
                <Th className="whitespace-nowrap" data-order-head="status">
                  {orderHeadText(t, "status")}
                </Th>
                <Th className="whitespace-nowrap" data-order-head="step">
                  {orderHeadText(t, "step")}
                </Th>
                <Th className="whitespace-nowrap" data-order-head="sla">
                  {orderHeadText(t, "sla")}
                </Th>
                {(
                  [
                    ["items", "consultaList.hint.items"],
                    ["rounds", "consultaList.hint.rounds"],
                    ["deadline", "consultaList.hint.deadline"],
                    ["containers", "consultaList.hint.containers"],
                    ["cbm", null],
                    ...(seesPrice
                      ? ([["value", "consultaList.hint.value"]] as const)
                      : []),
                  ] as const
                ).map(([key, hint]) => (
                  <Th
                    key={key}
                    className="whitespace-nowrap"
                    data-consulta-head={key}
                  >
                    <span title={hint ? t(hint) : undefined}>
                      {t(`consultaList.col.${key}`)}
                    </span>
                  </Th>
                ))}
                {/* Uma informação por coluna (dono, 06/12/2026): o Status
                    padrão diz com quem está; a ação fica aqui. */}
                <Th className="whitespace-nowrap">
                  {t("supplierRequests.col.nextAction")}
                </Th>
                <Th>{t("supplierRequests.col.answer")}</Th>
                <Th className="whitespace-nowrap">
                  {t("supplierRequests.col.purchaseOrder")}
                </Th>
                {closedTab ? null : closingHeads}
                <StepTouchHeads t={t} />
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {tabQuotes.map((q) => {
                // Cotação de compra ainda com os fornecedores: uma linha,
                // com quantos responderam e de quem é a vez.
                const mine = quoteResponses.filter((r) => r.quoteId === q.id);
                const state = quoteState(q, mine, now);
                const withSupplier = state === "open" || state === "proposal";
                const due = withSupplier ? quoteRunningDue(mine, now) : null;
                const wellmixDue = withSupplier
                  ? null
                  : quoteTurnDueAt(q, mine, now, days);
                const names = mine.map(
                  (r) =>
                    quoteSuppliers.find((p) => p.id === r.supplierId)?.name ??
                    "—",
                );
                const quoteDates = [
                  ...new Set(
                    q.items.flatMap(
                      (i) => i.schedule?.items.map((x) => x.expectedAt) ?? [],
                    ),
                  ),
                ]
                  .filter(Boolean)
                  .sort();
                const quoteSummary: ConsultaSummary = {
                  items: q.items.length,
                  dates: quoteDates,
                  rounds: Math.max(1, quoteDates.length),
                  containers: null,
                  occupancy: null,
                  cbm: null,
                  missing: 0,
                  amounts: [],
                  incoterm: null,
                  unpriced: 0,
                };
                const href = `/app/supplier-requests/${q.id}`;
                // Finalizada em, No prazo, Completude e Pedido.
                const quoteClosing = (
                  <>
                    <Td>—</Td>
                    <Td>—</Td>
                    <CompletionTd c={quoteCompletion(q, mine)} t={t} />
                    {showPurchase ? <Td>—</Td> : null}
                  </>
                );
                const turn = withSupplier
                  ? "supplier"
                  : state === "cancelled" || state === "placing"
                    ? null
                    : "wellmix";
                return (
                  <tr
                    key={q.id}
                    className={cx(rowClass, pin.row)}
                    data-quotation-quote-row={q.id}
                  >
                    {pinned(
                      0,
                      <Link href={href} className={linkClass}>
                        {q.number}
                      </Link>,
                    )}
                    {pinned(
                      1,
                      <span title={names.join(", ")}>
                        {names.length === 0
                          ? "—"
                          : names.length === 1
                            ? names[0]
                            : t("quotation.list.suppliers", {
                                n: names.length,
                              })}
                      </span>,
                    )}
                    {pinned(2, originText(null, q.demandIds), {
                      "data-quotation-origin": "",
                    })}
                    {closedTab ? quoteClosing : null}
                    {openedCell(q.createdAt)}
                    <Td>—</Td>
                    <Td>—</Td>
                    {/* Status: de quem é a vez. */}
                    <Td className="whitespace-nowrap">
                      {turn ? (
                        <span data-quote-turn={turn}>
                          {/* O status leva ao quadro da cotação (dono,
                              24/11/2026), o mesmo lugar da pendência. */}
                          <StatusLink
                            tone={turnTone(turn)}
                            href={`/app/purchase-quotes/${encodeURIComponent(q.id)}`}
                          >
                            {t(turnWaitingKey(turn))}
                          </StatusLink>
                        </span>
                      ) : (
                        "—"
                      )}
                    </Td>
                    {/* Situação: o momento da cotação. */}
                    <Td className="whitespace-nowrap">
                      <Badge
                        tone={
                          state === "empty"
                            ? "danger"
                            : withSupplier
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {t(`quote.status.${state}` as DictionaryKey)}
                      </Badge>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {due ? (
                        <QuoteDeadline t={t} dueAt={due} now={now} />
                      ) : turn ? (
                        <SlaText t={t} dueAt={wellmixDue} now={now} />
                      ) : (
                        "—"
                      )}
                    </Td>
                    {consultaCells(
                      quoteSummary,
                      <>
                        <OrderTotalsTds
                          t={t}
                          cells={cells?.byKey.get(`q:${q.id}`)}
                          seeValue={false}
                        />
                        {seesPrice ? <Td>—</Td> : null}
                      </>,
                    )}
                    <Td>—</Td>
                    <Td className="whitespace-nowrap">
                      {t("supplierRequests.list.answered", {
                        n: mine.filter((r) => r.status === "answered").length,
                        total: mine.length,
                      })}
                    </Td>
                    <Td>—</Td>
                    {closedTab ? null : quoteClosing}
                    <StepTouchTds t={t} cells={quoteTouch?.get(q.id)} />
                    <ActionsTd>
                      <OpenLink
                        href={href}
                        label={t("tasks.open")}
                        data-quotation-quote-open={q.id}
                      />
                    </ActionsTd>
                  </tr>
                );
              })}
              {requests.map((products) => {
                const r = products[0];
                const supplier = supplierOf.get(r.id) ?? null;
                const many = products.length > 1;
                const statuses = SUPPLIER_REQUEST_STATUSES.filter((status) =>
                  products.some((p) => p.status === status),
                );
                const slas = products.map((p) => slaOf(p, slaMinutes, now));
                const sla =
                  slas.find((x) => x?.late) ?? slas.find((x) => x) ?? null;
                // Vez (dono, 24/11/2026): a negociação e, aprovada, a
                // amostragem (enviar ou validar); o fornecedor primeiro.
                const steps = products.map((p) => supplierRequestTurn(p));
                const turn =
                  steps.find((s) => s?.party === "supplier") ??
                  steps.find((s) => s?.party === "wellmix") ??
                  null;
                // A ação da vez leva ao lugar de agir no produto com a vez
                // (dono, 24/11/2026): "Validar a amostragem" abre o quadro
                // da amostragem dele, como a pendência.
                const turnProduct = turn ? products[steps.indexOf(turn)] : null;
                // Depois da negociação, o prazo da amostragem.
                const turnDueAt = turnProduct
                  ? samplingStepDueAt(
                      samplingOf(turnProduct),
                      samplingDays,
                      days,
                    )
                  : null;
                const turnAction =
                  turn && turnProduct ? (
                    <Link
                      href={supplierRequestStepHref(turnProduct.id, turn.step)}
                      className={`${linkClass} text-xs`}
                      data-supplier-request-turn-action={turn.step}
                    >
                      {t(`reqList.next.${turn.step}` as DictionaryKey)}
                    </Link>
                  ) : null;
                // Quem age: o do produto com a vez mostrada.
                const who = turnProduct
                  ? (responsible.get(turnProduct.id) ?? null)
                  : null;
                const summary = consultaSummary(products, capacityCbm);
                const rowLots = [
                  ...new Set(
                    products
                      .map((p) => p.bookingLotId)
                      .filter((id): id is string => !!id),
                  ),
                ]
                  .map((id) => lotById.get(id))
                  .filter((l) => !!l);
                const families = [
                  ...new Set(
                    rowLots
                      .map((l) =>
                        l.familyCode
                          ? (familyName.get(l.familyCode) ?? l.familyCode)
                          : null,
                      )
                      .filter((n): n is string => !!n),
                  ),
                ];
                const answered = products.filter((p) => p.supplierCanDo).length;
                const orderIds = [
                  ...new Set(
                    products
                      .map((p) => p.orderId)
                      .filter((id): id is string => !!id),
                  ),
                ];
                // Finalizada: quando todos os produtos foram decididos.
                const finished = products.every((p) => p.decidedAt)
                  ? products
                      .map((p) => p.decidedAt as string)
                      .sort()
                      .at(-1)!
                  : null;
                const late = products.some((p) => finishedLate(p, slaMinutes));
                const href = `/app/supplier-requests/${r.id}`;
                const orderState =
                  // A confirmada que ainda não virou pedido segue em
                  // andamento, com o que falta (dono, 28/12/2026).
                  showPurchase && requestDecided(products)
                    ? requestOrderState(products)
                    : null;
                const answerCell = (
                  <Td>
                    {many
                      ? t("supplierRequests.list.answered", {
                          n: answered,
                          total: products.length,
                        })
                      : answerText(t, r, seesPrice)}
                  </Td>
                );
                // Pedido de compra numa coluna própria (dono, 06/12/2026).
                const purchaseOrderCell = (
                  <Td className="whitespace-nowrap">
                    {orderIds.length
                      ? orderIds.map((orderId) => (
                          <PhaseLink
                            key={orderId}
                            user={user}
                            href={`/app/orders/${orderId}`}
                            className={`${linkClass} block text-xs`}
                            data-supplier-request-order={orderId}
                          >
                            {t("purchaseOrder.list.order")}
                          </PhaseLink>
                        ))
                      : "—"}
                  </Td>
                );
                const finishedCell = (
                  <Td
                    className="whitespace-nowrap"
                    data-supplier-request-finished={r.id}
                  >
                    {finished ? (
                      <span className="tabular-nums">
                        {dateTime(finished, t)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </Td>
                );
                // Finalizada no prazo ou em atraso: coluna própria.
                const onTimeCell = (
                  <Td
                    className="whitespace-nowrap"
                    data-supplier-request-finished-late={
                      finished ? (late ? "late" : "ok") : undefined
                    }
                  >
                    {finished ? (
                      <Badge tone={late ? "danger" : "success"}>
                        {t(
                          late
                            ? "supplierRequests.list.finishedLate"
                            : "supplierRequests.list.finishedOnTime",
                        )}
                      </Badge>
                    ) : (
                      "—"
                    )}
                    {orderWho && orderState?.kind === "ready" ? (
                      <span
                        className="mt-1 block max-w-48"
                        data-request-order-who={r.id}
                      >
                        <span
                          className="block truncate whitespace-nowrap text-[11px] text-zinc-500"
                          title={t("inquiryOrder.list.withWho")}
                        >
                          {t("inquiryOrder.list.withWho")}
                        </span>
                        <ResponsibleTip
                          r={orderWho}
                          t={t}
                          className="block max-w-48 truncate whitespace-nowrap"
                        />
                      </span>
                    ) : null}
                  </Td>
                );
                const orderDraft = products.some((p) => p.orderDraft);
                const orderCell = orderState ? (
                  <Td
                    className="whitespace-nowrap"
                    data-request-order-state={orderState.kind}
                  >
                    {orderState.kind === "ready" ? (
                      // Pedido da consulta (dono, 01/12/2026;
                      // docs/INQUIRY_ORDER.md, seção 7): abre o rascunho do
                      // pedido, se existir, ou a tela para criar um novo.
                      <LinkButton
                        href={`/app/supplier-requests/${r.id}/order`}
                        variant="primary"
                        data-request-to-order={r.id}
                        data-request-order-draft={orderDraft ? "1" : undefined}
                      >
                        {t(
                          orderDraft
                            ? "inquiryOrder.list.draft"
                            : "inquiryOrder.list.create",
                        )}
                      </LinkButton>
                    ) : orderState.kind === "missingProduct" ? (
                      <span
                        className="block max-w-48 truncate text-xs text-zinc-500"
                        title={t("supplierRequests.toOrder.missingProduct", {
                          n: orderState.missing,
                        })}
                      >
                        {t("supplierRequests.toOrder.missingProduct", {
                          n: orderState.missing,
                        })}
                      </span>
                    ) : orderState.kind === "waitingSample" ? (
                      <span
                        className="block max-w-48 truncate text-xs text-zinc-500"
                        title={t("supplierRequests.toOrder.waitingSample", {
                          n: orderState.waiting,
                        })}
                      >
                        {t("supplierRequests.toOrder.waitingSample", {
                          n: orderState.waiting,
                        })}
                      </span>
                    ) : orderState.kind === "ordered" ? (
                      <Link
                        href={`/app/supplier-requests/${r.id}/order`}
                        className={`${linkClass} text-xs`}
                        data-request-orders={r.id}
                      >
                        {t("inquiryOrder.list.orders")}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </Td>
                ) : showPurchase ? (
                  <Td>—</Td>
                ) : null;
                const closingCells = (
                  <>
                    {finishedCell}
                    {onTimeCell}
                    <CompletionTd c={requestCompletion(products)} t={t} />
                    {orderCell}
                  </>
                );
                const openCell = (
                  <ActionsTd>
                    <OpenLink
                      href={href}
                      label={t("tasks.open")}
                      data-supplier-request-open={r.id}
                    />
                  </ActionsTd>
                );
                // A tabela padrão, com as colunas da cotação no fim.
                return (
                  <tr
                    key={r.id}
                    className={cx(rowClass, pin.row)}
                    data-supplier-request-row={r.id}
                  >
                    {pinned(
                      0,
                      <Link href={href} className={linkClass}>
                        {r.number}
                      </Link>,
                    )}
                    {pinned(1, supplier?.name ?? "—")}
                    {pinned(
                      2,
                      originText(r.bookingLotId || null, r.demandIds ?? null),
                      { "data-quotation-origin": "" },
                    )}
                    {closedTab ? closingCells : null}
                    {openedCell(r.createdAt)}
                    <Td data-consulta-col="family">
                      <span
                        className="block max-w-48 truncate whitespace-nowrap"
                        title={families.join(", ") || undefined}
                      >
                        {families.length ? families.join(", ") : "—"}
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap" data-consulta-col="book">
                      {rowLots.length
                        ? rowLots.map((l, i) => (
                            <span key={l.id}>
                              {i ? ", " : ""}
                              <Link
                                href={`/app/booking/lots/${l.id}`}
                                className={linkClass}
                              >
                                #{l.number}
                              </Link>
                            </span>
                          ))
                        : "—"}
                    </Td>
                    {/* Status: com quem está e quem age (a ação tem a
                          coluna Próxima ação, dono, 06/12/2026). */}
                    <Td
                      className="whitespace-nowrap"
                      data-supplier-request-turn={turn?.step ?? "none"}
                    >
                      {turn ? (
                        <>
                          <StatusLink
                            tone={turnTone(turn.party)}
                            href={
                              turnProduct
                                ? supplierRequestStepHref(
                                    turnProduct.id,
                                    turn.step,
                                  )
                                : null
                            }
                          >
                            {t(turnWaitingKey(turn.party))}
                          </StatusLink>
                          {/* Quem age e, para o administrador, o login
                                de quem envia (dono, 24/11/2026). */}
                          {who ? (
                            <ResponsibleTip
                              r={who}
                              t={t}
                              className="mt-0.5 block max-w-48 truncate whitespace-nowrap"
                            />
                          ) : null}
                          <ResponsibleLogins
                            r={who}
                            t={t}
                            className="max-w-48"
                          />
                        </>
                      ) : (
                        "—"
                      )}
                    </Td>
                    {/* Situação: o momento de cada produto. */}
                    <Td>
                      <span className="flex flex-wrap gap-1">
                        {statuses.map((status) => (
                          <Badge key={status} tone={STATUS_TONE[status]}>
                            {t(
                              `supplierRequests.status.${status}` as DictionaryKey,
                            )}
                            {many
                              ? ` · ${products.filter((p) => p.status === status).length}`
                              : ""}
                          </Badge>
                        ))}
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {sla ? (
                        <SlaBadge sla={sla} t={t} />
                      ) : turn ? (
                        <SlaText t={t} dueAt={turnDueAt} now={now} />
                      ) : (
                        "—"
                      )}
                    </Td>
                    {consultaCells(summary)}
                    <Td className="whitespace-nowrap">{turnAction ?? "—"}</Td>
                    {answerCell}
                    {purchaseOrderCell}
                    {closedTab ? null : closingCells}
                    <StepTouchTds
                      t={t}
                      cells={requestTouch?.get(r.batchId || r.id)}
                    />
                    {openCell}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ) : (
        <Empty>
          {t(
            entries.length || quotes.length
              ? closedTab
                ? wellmix
                  ? "quotation.tabs.emptyClosed"
                  : "supplierRequests.tabs.emptyClosed"
                : wellmix
                  ? "quotation.tabs.emptyOpen"
                  : "supplierRequests.tabs.emptyOpen"
              : wellmix
                ? "quotation.list.empty"
                : "supplierRequests.list.empty",
          )}
        </Empty>
      )}
    </>
  );
}
