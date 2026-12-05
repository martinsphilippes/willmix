import { ownsParty } from "@/lib/auth/profile-view";
import {
  OrderStepChat,
  orderStepChatNames,
  stepChatParty,
  stepChatRoles,
} from "./order-step-chat";
import { pendingBefore, sequenceOrder } from "@/lib/step-sequence";
import { partyOfRole } from "@/lib/turn";
import { ArtBriefCard } from "./art-brief-card";
import { ChatPreviewCard } from "./chat-preview-card";
import { StepProductsTable } from "./step-products-table";
import { StepFlowBar } from "./step-flow-bar";
import { stepProductLanes } from "@/lib/step-products";
import { stepProductRows } from "@/lib/services/step-products";
import { productDues } from "@/lib/services/step-product-dues";
import { CertAgendaCard } from "./cert-agenda-card";
import type { Requirement, User } from "@/lib/db/schema";
import {
  currentMilestone,
  milestoneTitle,
  orderMilestoneText,
} from "@/lib/milestones";
import { requirementLabel, productNameText, type Translate } from "@/i18n";
import { getStore } from "@/lib/db";
import { canViewOrder, isWellmix } from "@/lib/auth/permissions";
import { canSubmitRequirement } from "@/lib/workflow/engine";
import {
  INSPECTION_SHEET_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  PRODUCTION_VIDEO_KEY,
  RETIRED_INSPECTION_KEYS,
  SUPPLIER_CONFORMITY_KEY,
  isRetiredInspectionItem,
  isRoutedLaneKey,
  itemIdOf,
  laneInputKeys,
  LANE_KEYS,
  laneKey,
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
import { ReceivingCard } from "./receiving-card";
import { ArtworkCard } from "./artwork-card";
import { FreightOrderCard } from "./freight-order-card";
import { InspectionResultCard } from "./inspection-result-card";
import { InspectionSheetCard } from "./inspection-sheet-card";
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

const IMPORT_GROUPS = [
  "certification",
  "origin",
  "import",
  "samples",
  // Divergência no recebimento (Armazenagem, mapa E24 a E27).
  "divergence",
] as const;

export async function FlowOrderInStep({
  user,
  step,
  orderId,
  t,
  notices,
  focus = null,
}: {
  user: User;
  step: FlowStep;
  orderId: string;
  t: Translate;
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
    /** Briefing da arte gravado agora (?artBrief=saved). */
    artBriefSaved?: boolean;
    /** Agenda da certificação mudou agora (?certAgenda=saved). */
    certAgendaSaved?: boolean;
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
  const [requirements, supplier, customer] = await Promise.all([
    store.list("requirements", { filter: { orderId: order.id } }),
    order.supplierId
      ? store.get("parties", order.supplierId)
      : Promise.resolve(null),
    order.customerId
      ? store.get("parties", order.customerId)
      : Promise.resolve(null),
  ]);
  // Itens do passo (fase 5g: pelo passo gravado no item), feitos e abertos;
  // o parceiro só vê os do papel dele (ou os que ele pode fazer).
  const mine = requirements
    // Item antigo da Inspeção substituído pelo relatório: fora da tela.
    .filter((r) => !isRetiredInspectionItem(r))
    .filter(
      (r) =>
        wellmix || r.role === user.role || canSubmitRequirement(user, order, r),
    )
    .filter((r) =>
      flowStepsOf({
        kind: "requirement",
        items: [{ key: r.key, step: r.step }],
      }).some((x) => stepId(x) === id),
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
  const canAct = (r: Requirement) => {
    return (
      r.status !== "done" &&
      live(r) &&
      canSubmitRequirement(user, order, r) &&
      (!routing ||
        !ctx ||
        !isRoutedLaneKey(r.key) ||
        routing.canActOnLane(user, r.key, order, ctx, requirements))
    );
  };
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
      }).catch(() => [])
    : [];
  const byProduct = productRows.length > 1 && !focusOn;
  const focusRow = focusOn
    ? (productRows.find((p) => p.itemId === focus) ?? null)
    : null;

  // Na Arte, o produto aberto mostra o die cut e a foto em alta do
  // fornecedor ao lado da arte (o material da agência).
  const materialIds =
    focusRow && id === "order/art"
      ? [LANE_KEYS.dieCut, LANE_KEYS.hdPhoto]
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
  const listed = byProduct
    ? shown.filter((r) => itemIdOf(r.key) === null)
    : shown;
  // O produto aberto é uma tela só dele (dono, 05/12/2026): o material, os
  // itens e a aprovação no meio e a conversa do produto à direita.
  const itemChat = focusRow
    ? await (
        await import("@/lib/services/request-chat-preview")
      )
        .orderItemChatPreview(
          user,
          focusRow.itemId,
          6,
          // Arte: só a conversa com a agência (dono, 05/12/2026).
          id === "order/art" ? (order.agencyId ?? null) : undefined,
        )
        .catch(() => null)
    : null;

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
          // Do pedido inteiro: fora da visão de um produto (têm linha própria).
          .filter(() => !focusOn);

  // Cartão do passo para este pedido.
  // Produção: a Wellmix e o fornecedor do pedido (a regra do pedido).
  const production =
    (wellmix ||
      (user.role === "supplier" && ownsParty(user, order.supplierId))) &&
    step.block === "production" &&
    ["pre-production", "production", "inspection"].includes(step.key)
      ? await (
          await import("@/lib/services/production")
        )
          .productionView(order)
          .catch(() => null)
      : null;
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
  const chatNames = await orderStepChatNames(user, order, stepChatRoles(id));
  const certAgenda =
    step.block === "order" && step.key === "certification"
      ? await (
          await import("@/lib/services/cert-agenda")
        )
          .certAgendaOf(user, order)
          .catch(() => null)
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
  for (const h of production?.track?.etdHistory ?? []) userIds.add(h.byUserId);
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
  const { OrderRoundsSection } = creation
    ? await import("@/app/app/orders/[id]/_components/rounds")
    : { OrderRoundsSection: null };

  const nothing =
    !shown.length &&
    !sheet &&
    !importViews.length &&
    !production &&
    !receiving &&
    !artwork &&
    !freight &&
    !creation;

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
  // Dados do produto para a arte (medidas, cores, EAN e selo), no quadro do
  // material, sem a tabela do briefing (dono, 05/12/2026).
  const focusFacts =
    focusRow && artBrief
      ? (artBrief.products.find((p) => p.itemId === focusRow.itemId) ?? null)
      : null;

  /** Um item do passo: situação, quem enviou, o que espera e o formulário. */
  const itemRow = (r: Requirement) => {
    const doc = docOf(r.documentId);
    const own = ownScreenOf(r.key, order.id);
    return (
      <li
        key={r.id}
        className="flex flex-col gap-2 py-2.5 @container"
        data-flow-order-requirement={r.key}
        data-flow-order-item={itemIdOf(r.key) ?? undefined}
        data-status={r.status}
      >
        <div className="min-w-0 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-zinc-900">
              {requirementLabel(t, r)}
            </span>
            <Badge
              tone={
                r.status === "done"
                  ? "success"
                  : r.status === "rejected"
                    ? "danger"
                    : "neutral"
              }
            >
              {t(`reqStatus.${r.status}`)}
            </Badge>
          </div>
          {r.status !== "pending" ? (
            <p className="mt-0.5 text-xs text-zinc-500">
              {doc ? (
                <TextLink href={`/api/files/${doc.id}`} target="_blank">
                  {doc.name} (v{doc.version})
                </TextLink>
              ) : r.value && r.type !== "confirm" ? (
                <span>{r.value}</span>
              ) : null}{" "}
              · {name(r.submittedByUserId)} · {formatDate(r.submittedAt, t)}
            </p>
          ) : null}
          {r.note ? (
            <p className="mt-0.5 text-xs text-zinc-600">{r.note}</p>
          ) : null}
          {laneInputKeys(r.key, requirements).map((input) => {
            const file = docOf(input.documentId);
            return file ? (
              <span
                key={file.id}
                className="mr-3 mt-0.5 inline-block text-xs text-zinc-600"
              >
                {t(input.label)}:{" "}
                <TextLink href={`/api/files/${file.id}`} target="_blank">
                  {file.name} (v{file.version})
                </TextLink>
              </span>
            ) : null;
          })}
        </div>
        {waitingOf(r) ? (
          // Espera outra tarefa (a validação espera a arte; a arte
          // final, a validação e o certificado): diz o que falta,
          // como no detalhe do pedido, sem os botões.
          <p className="text-xs text-zinc-500" data-flow-order-waiting>
            {waitingOf(r)}
          </p>
        ) : canAct(r) ? (
          own ? (
            <div>
              <LinkButton href={own.href} variant="secondary">
                {t(own.label)}
              </LinkButton>
            </div>
          ) : (
            <RequirementForm
              requirement={r}
              orderId={order.id}
              t={t}
              returnTo={formReturnTo}
            />
          )
        ) : null}
      </li>
    );
  };

  /**
   * As ações do passo no pedido inteiro (dono, 05/12/2026: "o nível de todas
   * as ações do pedido, necessárias naquele passo, com inputs inteligentes
   * ... e se houver ordem e dependência (ver o Mapa), aparecer apenas à
   * medida que o pré-requisito foi satisfeito"): na ordem do Mapa, só as que
   * já podem ser feitas, cada uma com quem faz e o formulário do tipo dela;
   * as que esperam outra ficam escondidas (só a contagem); o que já foi
   * feito, numa tabela embaixo.
   */
  const guidedActions = (rows: Requirement[]) => {
    const ordered = sequenceOrder(rows);
    const held = (r: Requirement) =>
      pendingBefore(r.key, requirements).length > 0 || !!waitingOf(r);
    const done = ordered.filter((r) => r.status === "done");
    const open = ordered.filter((r) => r.status !== "done" && !held(r));
    const later = ordered.filter((r) => r.status !== "done" && held(r));
    const viewerParty = wellmix ? "wellmix" : partyOfRole(user.role);
    const who = (r: Requirement) => t(`role.${r.role}` as DictionaryKey);
    return (
      <div className="space-y-3" data-step-actions>
        {open.length ? (
          <ul className="space-y-3">
            {open.map((r) => {
              const own = ownScreenOf(r.key, order.id);
              const act = canAct(r);
              // A Wellmix registrando no lugar de quem é de fora: dito.
              const onBehalf =
                act &&
                partyOfRole(r.role) &&
                partyOfRole(r.role) !== viewerParty;
              return (
                <li
                  key={r.id}
                  className="rounded-lg border border-zinc-200 p-3"
                  data-flow-order-requirement={r.key}
                  data-flow-order-item={itemIdOf(r.key) ?? undefined}
                  data-status={r.status}
                  data-step-action="open"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-zinc-900">
                      {requirementLabel(t, r)}
                    </span>
                    {r.required === false ? (
                      <Badge tone="neutral">{t("stepActions.optional")}</Badge>
                    ) : null}
                    {r.status === "rejected" ? (
                      <Badge tone="danger">{t("reqStatus.rejected")}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {t("stepActions.by", { who: who(r) })}
                    {onBehalf ? ` · ${t("stepActions.onBehalf")}` : null}
                  </p>
                  {r.status === "rejected" && r.note ? (
                    <p className="mt-1 text-xs text-red-700">{r.note}</p>
                  ) : null}
                  {laneInputKeys(r.key, requirements).map((input) => {
                    const file = docOf(input.documentId);
                    return file ? (
                      <span
                        key={file.id}
                        className="mr-3 mt-1 inline-block text-xs text-zinc-600"
                      >
                        {t(input.label)}:{" "}
                        <TextLink
                          href={`/api/files/${file.id}`}
                          target="_blank"
                        >
                          {file.name} (v{file.version})
                        </TextLink>
                      </span>
                    ) : null;
                  })}
                  <div className="mt-2">
                    {act ? (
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
                        />
                      )
                    ) : (
                      <p
                        className="text-sm text-zinc-600"
                        data-step-action-waiting
                      >
                        {t("stepActions.waitingFor", { who: who(r) })}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : !later.length && !done.length ? (
          <p className="text-sm text-zinc-500">{t("stepActions.none")}</p>
        ) : null}
        {later.length ? (
          <p
            className="text-xs text-zinc-500"
            data-step-actions-later={later.length}
          >
            {t("stepActions.later", { n: String(later.length) })}
          </p>
        ) : null}
        {done.length ? (
          <div data-step-actions-done>
            <h3 className="mb-1 text-sm font-semibold text-zinc-700">
              {t("stepActions.done")}
            </h3>
            <Table tools={false}>
              <thead>
                <tr>
                  <Th>{t("stepActions.col.action")}</Th>
                  <Th>{t("stepActions.col.info")}</Th>
                  <Th>{t("stepActions.col.by")}</Th>
                  <Th>{t("stepActions.col.at")}</Th>
                </tr>
              </thead>
              <tbody>
                {done.map((r) => {
                  const doc = docOf(r.documentId);
                  return (
                    <tr
                      key={r.id}
                      className={rowClass}
                      data-flow-order-requirement={r.key}
                      data-flow-order-item={itemIdOf(r.key) ?? undefined}
                      data-status={r.status}
                      data-step-action="done"
                    >
                      <Td className="font-medium text-zinc-900">
                        {requirementLabel(t, r)}
                      </Td>
                      <Td>
                        {doc ? (
                          <TextLink
                            href={`/api/files/${doc.id}`}
                            target="_blank"
                          >
                            {doc.name} (v{doc.version})
                          </TextLink>
                        ) : r.value && r.type !== "confirm" ? (
                          r.type === "date" ? (
                            formatDate(r.value, t)
                          ) : (
                            r.value
                          )
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {r.submittedByUserId ? name(r.submittedByUserId) : "—"}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {r.submittedAt ? formatDate(r.submittedAt, t) : "—"}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        ) : null}
      </div>
    );
  };

  // Coluna da direita (dono, 05/12/2026: "as ações de gravar o briefing e
  // vincular o designer deveriam ficar numa coluna à direita, como é de
  // costume"): no pedido da Arte, o briefing (só o texto) e o designer, sem
  // repetir os produtos; no produto aberto, a conversa dele.
  const orderSide =
    !focusRow && productRows.length && (artBrief || artwork) ? (
      <>
        {artBrief ? (
          <ArtBriefCard
            t={t}
            orderId={order.id}
            view={artBrief}
            returnTo={returnTo}
            saved={!!notices.artBriefSaved}
            part="order"
          />
        ) : null}
        {artwork ? (
          <ArtworkCard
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
  // A conversa do pedido no passo, à direita (dono, 05/12/2026: nos níveis
  // do pedido e do produto, a conversa entre as partes do passo).
  const chatParty = wellmix ? stepChatParty(order, stepChatRoles(id)) : null;
  const orderChat =
    !focusRow && !orderSide && !creation
      ? {
          preview: await (
            await import("@/lib/services/request-chat-preview")
          )
            .orderChatPreview(
              user,
              order.id,
              6,
              wellmix ? (chatParty?.id ?? null) : undefined,
            )
            .catch(() => null),
          target:
            !wellmix || chatParty
              ? { orderId: order.id, partyId: chatParty?.id ?? null }
              : null,
        }
      : null;
  const aside =
    focusRow || orderSide || orderChat ? (
      <aside
        className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20"
        data-flow-order-side={focusRow ? "product" : "order"}
      >
        {orderChat ? (
          <ChatPreviewCard
            t={t}
            preview={orderChat.preview}
            target={orderChat.target}
            label={t("stepActions.chat")}
            unavailable={t("stepActions.noChat")}
            empty={t("stepActions.chatEmpty")}
          />
        ) : null}
        {focusRow ? (
          id === "order/art" ? (
            // Arte: a conversa é com a agência (o fornecedor não entra) e
            // só sobre este produto, sem trocar de produto nem de empresa
            // (dono, 05/12/2026).
            <ChatPreviewCard
              t={t}
              preview={itemChat}
              target={
                order.agencyId
                  ? {
                      orderId: order.id,
                      orderItemId: focusRow.itemId,
                      partyId: order.agencyId,
                      lock: true,
                    }
                  : null
              }
              label={t("stepProducts.chatAgency")}
              unavailable={
                wellmixDesigner
                  ? t("stepProducts.wellmixDesigner", {
                      name: wellmixDesigner.name,
                    })
                  : t("stepProducts.noAgency")
              }
              note={
                wellmixDesigner
                  ? t("stepProducts.wellmixDesigner", {
                      name: wellmixDesigner.name,
                    })
                  : null
              }
            />
          ) : (
            <ChatPreviewCard
              t={t}
              preview={itemChat}
              target={{ orderId: order.id, orderItemId: focusRow.itemId }}
            />
          )
        ) : null}
        {focusRow && artBrief ? (
          <ArtBriefCard
            t={t}
            orderId={order.id}
            view={artBrief}
            returnTo={formReturnTo}
            saved={!!notices.artBriefSaved}
            part="product"
            itemId={focusRow.itemId}
          />
        ) : null}
        {orderSide}
      </aside>
    ) : null;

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
          <span className="flex flex-wrap items-center gap-3">
            {/* Conversa na tela do passo (dono, 04/12/2026, H05). */}
            <OrderStepChat
              user={user}
              order={order}
              roles={stepChatRoles(id)}
              names={chatNames}
              back={returnTo}
              t={t}
            />
            {focusRow ? (
              <TextLink href={returnTo} data-flow-order-all>
                {t("stepProducts.back", { n: order.number })}
              </TextLink>
            ) : (
              <TextLink
                href={`/app/flow/${step.block}/${step.key}`}
                data-flow-back-step
              >
                {t("flow.order.back", { step: t(stepLabelKey(step)) })}
              </TextLink>
            )}
          </span>
        }
      >
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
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
                      <Th>{t("flow.order.product")}</Th>
                      <Th className="text-right">{t("flow.order.quantity")}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr key={i.id} className={rowClass} data-flow-order-item>
                        <Td>{productNameText(t, i.name)}</Td>
                        <Td className="text-right tabular-nums">
                          {i.quantity.toLocaleString(t.intl)} {i.unit}
                        </Td>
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
              />
            </>
          ) : null}
          {productRows.length && !focusRow ? (
            <StepFlowBar
              t={t}
              stepId={id}
              requirements={requirements}
              trading={supplier?.type === "trading"}
              briefWritten={
                id === "order/art" ? !!order.artBrief?.text?.trim() : null
              }
            />
          ) : null}
          {productRows.length && !focusRow ? (
            <StepProductsTable
              t={t}
              rows={productRows}
              lanes={productLanes ?? []}
              current={focusOn ? focus : null}
            />
          ) : null}
          {focusRow && id === "order/art" ? (
            <Card title={t("stepProducts.material.title")}>
              <div
                className="grid gap-4 sm:grid-cols-2"
                data-step-product-material
              >
                {[LANE_KEYS.dieCut, LANE_KEYS.hdPhoto].map((base) => {
                  const r = requirements.find(
                    (x) => x.key === laneKey(base, focusRow.itemId),
                  );
                  const doc = r?.documentId
                    ? materialDocs.get(r.documentId)
                    : null;
                  return (
                    <div key={base} data-step-product-material-item={base}>
                      <div className="mb-1 text-xs font-medium text-zinc-600">
                        {t(`stepProducts.lane.${base}` as DictionaryKey)}
                      </div>
                      {doc ? (
                        <a
                          href={`/api/files/${doc.id}`}
                          target="_blank"
                          rel="noreferrer"
                          title={doc.name}
                        >
                          {doc.mime?.startsWith("image/") ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/api/files/${doc.id}`}
                              alt={doc.name}
                              className="max-h-64 rounded-lg border border-zinc-200 object-contain"
                            />
                          ) : (
                            <span className="text-sm text-brand-700 underline">
                              {doc.name}
                            </span>
                          )}
                        </a>
                      ) : (
                        <span className="text-sm text-zinc-400">
                          {t("stepProducts.material.empty")}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {focusFacts ? (
                <dl
                  className="mt-4 grid gap-x-6 gap-y-1 border-t border-zinc-100 pt-3 text-sm sm:grid-cols-2"
                  data-step-product-facts
                >
                  {(
                    [
                      [
                        "artBrief.col.sizes",
                        [
                          `${t("artBrief.piece")}: ${sizeText(focusFacts.pieceCm)}`,
                          `${t("artBrief.box")}: ${sizeText(focusFacts.boxCm)}`,
                        ].join(" · "),
                      ],
                      [
                        "artBrief.col.colors",
                        [focusFacts.color, ...focusFacts.pantones]
                          .filter(Boolean)
                          .join(" · ") || "—",
                      ],
                      [
                        "artBrief.col.product",
                        [
                          focusFacts.code,
                          focusFacts.ean
                            ? t("artBrief.ean", { ean: focusFacts.ean })
                            : null,
                          focusFacts.material,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—",
                      ],
                      [
                        "artBrief.col.seal",
                        t(
                          focusFacts.seal
                            ? "artBrief.seal.yes"
                            : "artBrief.seal.no",
                        ),
                      ],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-zinc-500">{t(label)}</dt>
                      <dd className="text-zinc-900">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </Card>
          ) : null}
          {byProduct ? (
            <p className="text-sm text-zinc-600" data-step-products-pick>
              {t("stepProducts.pick")}
            </p>
          ) : null}
          {listed.length ? (
            <Card
              title={t(
                focusOn ? "flow.order.focus.title" : "stepActions.title",
              )}
            >
              {focusOn ? (
                <p className="mb-1 text-xs text-zinc-500" data-flow-order-focus>
                  {t("flow.order.focus.hint")}
                </p>
              ) : null}
              {focusOn ? (
                <ul
                  className="divide-y divide-zinc-100"
                  data-flow-order-requirements
                >
                  {listed.map(itemRow)}
                </ul>
              ) : (
                guidedActions(listed)
              )}
            </Card>
          ) : null}
          {/* Histórico de não conformidades do produto, logo abaixo da ação
          principal (dono, 05/12/2026). Antes da arte aprovada, sem nenhuma
          registrada, não aparece: quem devolve a arte é o Reprovar. */}
          {artwork && focusRow && (artApproved || focusIssues) ? (
            <ArtworkCard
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

          {importViews.length ? (
            <ImportFlowCard
              t={t}
              order={order}
              steps={importViews}
              names={names}
              title={t(stepLabelKey(step))}
              anchor={
                step.key === "certification" ? "certification" : "import-flow"
              }
              notice={notices.import}
              returnTo={returnTo}
              guided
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
          {production ? (
            <ProductionCard
              t={t}
              user={user}
              order={order}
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
          {receiving ? (
            <ReceivingCard
              t={t}
              order={order}
              view={receiving}
              notice={notices.receiving}
              sections={step.key === "storage" ? ["storage"] : ["return"]}
              returnTo={returnTo}
            />
          ) : null}
          {certAgenda ? (
            <CertAgendaCard
              t={t}
              orderId={order.id}
              rows={certAgenda}
              returnTo={returnTo}
              today={new Date().toISOString().slice(0, 10)}
              saved={!!notices.certAgendaSaved}
            />
          ) : null}
          {(artBrief || artwork) && !focusRow && !productRows.length ? (
            <>
              {artBrief ? (
                <ArtBriefCard
                  t={t}
                  orderId={order.id}
                  view={artBrief}
                  returnTo={returnTo}
                  saved={!!notices.artBriefSaved}
                />
              ) : null}
              {artwork ? (
                <ArtworkCard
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

          {nothing ? <Empty>{t("flow.order.empty")}</Empty> : null}
        </div>
        {aside}
      </div>
    </div>
  );
}

/** "10 × 20 × 5" (cm), com "—" no que falta. */
function sizeText(v: [number | null, number | null, number | null]): string {
  return v.every((n) => n === null) ? "—" : v.map((n) => n ?? "—").join(" × ");
}
