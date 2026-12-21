import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import {
  FLOW_OVERVIEW_BLOCKS,
  blockLabelKey,
  findStep,
  overviewHref,
  stepHelpKey,
  stepLabelKey,
} from "@/lib/flow";
import {
  FLOW_STEP_PAGE,
  flowCasesOf,
  flowPartnerAllFor,
  flowStepEntities,
} from "@/lib/services/flow";
import { ServerPager } from "@/components/server-table";
import { FlowAll } from "@/components/flow-all";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeeMoney } from "@/lib/auth/function-access";
import { partnerStepsOf, stepId } from "@/lib/flow";
import { StepOrdersTable } from "@/components/step-orders-table";
import { partyOfRole } from "@/lib/turn";
import { FlowSalesWork } from "@/components/flow-step-forms";
import { Alert, Button, Input } from "@/components/ui";
import { PageHeader, TextLink } from "@/components/ui";
import { OrdersViewToggle } from "@/components/orders-view-toggle";
import { LiveSearch } from "@/components/live-search";
import { CreateOrderButton } from "@/components/create-order-button";
import { AllOrders } from "@/components/all-orders";
import { ActionError } from "@/components/action-error";
import type { DictionaryKey } from "@/i18n/dictionaries";

/*
 * Tela de um passo do fluxo (dono, 14/11/2026; docs/FLOW_MENU.md): o que
 * espera ação do login naquele passo, com o prazo, há quantos dias chegou e
 * o atalho para a tela focada onde se resolve. Os filtros de prazo são links
 * (?due=overdue|today|week). Duas abas (dono, 14/11/2026): Pendências (o
 * que espera ação do login, padrão) e "Todos no passo" (?tab=all: todos os
 * pedidos que estão no passo agora, de qualquer responsável; só a Wellmix).
 * Na Certificação e na Arte (dono, 14/11/2026) a tela é só a lista, uma
 * linha por produto: o "Resolver" abre o produto no detalhe do pedido no
 * passo, onde ficam o envio da foto ou do arquivo e a validação. Para a
 * Wellmix (administradores e operadores), todos os passos são só a lista,
 * com o trabalho no pedido no passo (listOnlyFor).
 */
const DUES = ["overdue", "today", "week"] as const;

export default async function FlowStepPage({
  params,
  searchParams,
}: PageProps<"/app/flow/[block]/[step]">) {
  const { block, step: key } = await params;
  const step = findStep(block, key);
  if (!step || step.badgeOnly) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/app/flow/${block}/${key}`);
  // Parceiros (dono, 14/11/2026): só os passos dele, com a tela Pedidos.
  const wellmix = isWellmix(user);
  if (
    !wellmix &&
    !partnerStepsOf(user.role).some(
      (x) => x.key === step.key && x.block === step.block,
    )
  )
    notFound();
  requireScreen(user, wellmix ? step.screen : "orders");
  const {
    tab,
    page,
    q: rawQuery,
    due,
    saved,
    error,
    signed,
  } = await searchParams;
  const t = await getT();
  // Um processo só para a arte (dono, 05/12/2026): o pedido que ainda tem a
  // arte do pedido inteiro ganha a arte por produto antes da lista.
  if (stepId(step) === "order/art" || stepId(step) === "order/art-material") {
    const before = await flowCasesOf(user, step);
    const { adoptArtLanesFor } = await import("@/lib/services/art-lanes");
    if (
      await adoptArtLanesFor(
        before.map((x) => x.orderId).filter((x): x is string => !!x),
      )
    ) {
      // A lista e o menu são lidos uma vez por página: recarrega com os
      // itens novos.
      const query = new URLSearchParams();
      for (const [k, v] of Object.entries(await searchParams))
        if (typeof v === "string") query.set(k, v);
      const qs = query.toString();
      redirect(`/app/flow/${block}/${key}${qs ? `?${qs}` : ""}`);
    }
  }
  // Pré-produção automática (dono, 18/12/2026): o pedido com o sinal pago
  // ganha o início, o ETD e a fábrica antes da lista.
  if (stepId(step) === "production/pre-production") {
    const { ensurePendingAutoPlans } =
      await import("@/lib/services/order-signature");
    if ((await ensurePendingAutoPlans().catch(() => 0)) > 0) {
      const query = new URLSearchParams();
      for (const [k, v] of Object.entries(await searchParams))
        if (typeof v === "string") query.set(k, v);
      const qs = query.toString();
      redirect(`/app/flow/${block}/${key}${qs ? `?${qs}` : ""}`);
    }
  }
  const all = await flowCasesOf(user, step);
  const filter = (DUES as readonly string[]).includes(String(due))
    ? String(due)
    : null;
  const tasks = filter ? all.filter((x) => x.due === filter) : all;
  const base = `/app/flow/${block}/${key}`;
  // Aba "Todos no passo": a Wellmix vê todos; o parceiro, os pedidos dele,
  // só com o que é dele.
  // Pedido → Pedidos é a tela de início dos pedidos (dono, 01/12/2026): para
  // a Wellmix abre em "Todos no passo", com o pedido que acabou de nascer;
  // as Pendências ficam a um clique (?tab=pending).
  // O fornecedor também (dono, 17/12/2026): Pedidos é a lista dos pedidos
  // dele, com as pendências a um clique.
  const allFirst = stepId(step) === "order/orders";
  // Todos os pedidos (dono, 17/12/2026): a lista com os filtros em todas as
  // colunas (marco, com quem está, produto, cliente, prazo…), também dos
  // concluídos e cancelados e, para a Wellmix, das solicitações que ainda
  // não viraram pedido; era a tela antiga /app/orders, que leva para cá.
  const showList = allFirst && tab === "list";
  // Pré-produção (dono, 18/12/2026): nada a fazer do lado da Wellmix, que
  // abre direto em "Todos no passo"; as Pendências ficam a um clique.
  const watchOnly = wellmix && stepId(step) === "production/pre-production";
  const allDefault = allFirst || watchOnly;
  const showAll =
    !showList && (tab === "all" || (allDefault && tab !== "pending"));
  const current = showList ? "list" : showAll ? "all" : "pending";
  // Wellmix: só a página mostrada é lida (com o histórico do Sankhya são
  // milhares de pedidos no passo); na aba Pendências, só a contagem.
  const pageNumber =
    typeof page === "string" && /^\d{1,5}$/.test(page) ? Number(page) : 1;
  // Busca da aba (dono, 17/11/2026): em todos os pedidos do passo, não só
  // na página (a tabela não tem outra caixa de busca).
  const query =
    showAll && typeof rawQuery === "string"
      ? rawQuery.trim().slice(0, 120)
      : "";
  const stepAll = wellmix
    ? await flowStepEntities(user, step, {
        page: pageNumber,
        load: showAll,
        q: query,
      })
    : null;
  const entities = stepAll
    ? stepAll.entities
    : ((await flowPartnerAllFor(user)).get(stepId(step)) ?? []);
  const allCount = stepAll ? stepAll.total : entities.length;
  // Voltar ao Overview (Wellmix). O "Criar pedido" saiu do passo Pedidos
  // (dono, 18/11/2026); continua no Overview e na lista de pedidos.
  const headerActions = (
    <>
      {wellmix && FLOW_OVERVIEW_BLOCKS.includes(step.block) ? (
        <TextLink href={overviewHref(step.block)} data-flow-back>
          {t("flow.step.back", { block: t(blockLabelKey(step.block)) })}
        </TextLink>
      ) : null}
      {/* Calendário da programação (dono, 04/12/2026): o passo Pedidos é a
          tela de Pedidos do menu da Wellmix. */}
      {stepId(step) === "order/orders" ? (
        <OrdersViewToggle view="list" t={t} listHref={base} />
      ) : null}
    </>
  );
  // Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): no passo
  // Artwork, a agência e a Wellmix têm o atalho dos pedidos sem agência.
  const poolCount =
    stepId(step) === "order/art" && (isWellmix(user) || user.role === "agency")
      ? await (await import("@/lib/services/agency-lock")).agencyPoolCount()
      : null;
  // Solicitação de Booking (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): no
  // passo Booking, a Wellmix monta as solicitações e o agente de carga abre
  // as que recebeu.
  const freightLink =
    stepId(step) === "production/booking" &&
    (isWellmix(user) || user.role === "logistics") ? (
      <div className="mb-3" data-freight-booking-link>
        <Alert tone="info">
          <Link
            href="/app/production/booking-requests"
            className="font-medium underline"
          >
            {isWellmix(user)
              ? t("freightBooking.link", {
                  n: String(
                    await (
                      await import("@/lib/services/freight-booking")
                    )
                      .bookingQueueCount()
                      .catch(() => 0),
                  ),
                })
              : t("freightBooking.title")}
          </Link>
          {" · "}
          {t("freightBooking.linkHint")}
        </Alert>
      </div>
    ) : null;
  const poolLink =
    poolCount === null ? (
      freightLink
    ) : (
      <div className="mb-3" data-agency-pool-link>
        <Alert tone={poolCount ? "warning" : "info"}>
          <Link
            href="/app/orders/agency-pool"
            className="font-medium underline"
          >
            {t("agencyPool.link", { n: poolCount })}
          </Link>
          {" · "}
          {t("agencyPool.linkHint")}
        </Alert>
      </div>
    );
  const tabs = (
    <nav
      aria-label={t("flow.tabs")}
      className="mb-4 flex gap-1 border-b border-zinc-200 text-sm"
      data-flow-tabs
    >
      {(
        [
          ["pending", allDefault ? `${base}?tab=pending` : base, all.length],
          ["all", `${base}?tab=all`, allCount],
          ...(allFirst ? [["list", `${base}?tab=list`, null] as const] : []),
        ] as const
      ).map(([id, href, n]) => {
        const active = id === current;
        return (
          <a
            key={id}
            href={href}
            aria-current={active ? "page" : undefined}
            data-flow-tab={id}
            className={`-mb-px border-b-2 px-3 py-2 ${
              active
                ? "border-brand-600 font-semibold text-brand-700"
                : "border-transparent text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t(
              id === "all"
                ? "flow.tab.all"
                : id === "list"
                  ? "flow.tab.list"
                  : "flow.tab.pending",
            )}
            {n === null ? null : ` (${n})`}
          </a>
        );
      })}
    </nav>
  );
  // Contrato (dono, 18/12/2026): a tela de trabalho do passo, uma linha por
  // contrato, com o PDF, o Excel e o envio do assinado na linha.
  if (stepId(step) === "order/contract") {
    const { ContractDesk, contractRowIsMine, loadContractRows } =
      await import("@/components/contract-desk");
    const rows = await loadContractRows(user);
    const mine = rows.filter(contractRowIsMine);
    const allTab = tab === "all";
    const shown = allTab ? rows : mine;
    const deskBack = allTab ? `${base}?tab=all` : base;
    return (
      <div data-flow-step={`${block}/${key}`} data-contract-desk="">
        <PageHeader
          title={t(stepLabelKey(step))}
          subtitle={t(stepHelpKey(step))}
          actions={headerActions}
        />
        <nav
          aria-label={t("flow.tabs")}
          className="mb-4 flex gap-1 border-b border-zinc-200 text-sm"
          data-flow-tabs
        >
          {(
            [
              ["pending", base, mine.length],
              ["all", `${base}?tab=all`, rows.length],
            ] as const
          ).map(([id, href, n]) => {
            const active = (id === "all") === allTab;
            return (
              <a
                key={id}
                href={href}
                aria-current={active ? "page" : undefined}
                data-flow-tab={id}
                className={`-mb-px border-b-2 px-3 py-2 ${
                  active
                    ? "border-brand-600 font-semibold text-brand-700"
                    : "border-transparent text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {t(id === "all" ? "flow.tab.all" : "flow.tab.pending")} ({n})
              </a>
            );
          })}
        </nav>
        {typeof signed === "string" && signed ? (
          <div className="mb-3">
            <Alert tone="success">{t("flow.contract.signed")}</Alert>
          </div>
        ) : null}
        {typeof error === "string" && error ? (
          <div className="mb-3">
            <ActionError
              t={t}
              code={error}
              text={(() => {
                const k = `orderSign.error.${error}` as DictionaryKey;
                const text = t(k);
                return text !== k ? text : t("flow.work.error");
              })()}
              fields={null}
            />
          </div>
        ) : null}
        <p className="mb-2 text-sm text-zinc-600">{t("contractDesk.hint")}</p>
        <ContractDesk t={t} rows={shown} back={deskBack} />
      </div>
    );
  }
  if (showList)
    return (
      <div data-flow-step={`${block}/${key}`}>
        <PageHeader
          title={t(stepLabelKey(step))}
          subtitle={t(stepHelpKey(step))}
          actions={
            <>
              {headerActions}
              <CreateOrderButton user={user} t={t} />
            </>
          }
        />
        {tabs}
        {poolLink}
        <AllOrders user={user} params={await searchParams} t={t} base={base} />
      </div>
    );
  if (showAll)
    return (
      <div data-flow-step={`${block}/${key}`}>
        <PageHeader
          title={t(stepLabelKey(step))}
          subtitle={t(stepHelpKey(step))}
          actions={headerActions}
        />
        {tabs}
        {poolLink}
        {/* Contrato assinado pela tabela (dono, 17/12/2026). */}
        {typeof signed === "string" && signed ? (
          <div className="mb-3">
            <Alert tone="success">{t("flow.contract.signed")}</Alert>
          </div>
        ) : null}
        {typeof error === "string" && error ? (
          <div className="mb-3">
            <ActionError
              t={t}
              code={error}
              text={(() => {
                const key = `orderSign.error.${error}` as DictionaryKey;
                const text = t(key);
                return text !== key ? text : t("flow.work.error");
              })()}
              fields={null}
            />
          </div>
        ) : null}
        {stepAll ? (
          // Busca (GET, ao digitar): o resultado fica no endereço.
          <form
            method="get"
            action={base}
            className="mb-3 flex flex-wrap items-center gap-2"
            data-flow-all-search
          >
            <input type="hidden" name="tab" value="all" />
            <Input
              type="search"
              name="q"
              defaultValue={query}
              placeholder={t("flow.all.search")}
              aria-label={t("flow.all.search")}
              className="w-full max-w-md"
            />
            <LiveSearch />
            <Button type="submit" variant="primary">
              {t("flow.all.searchButton")}
            </Button>
            {query ? (
              <>
                <TextLink href={`${base}?tab=all`}>
                  {t("flow.all.clear")}
                </TextLink>
                <span className="text-sm text-zinc-500" data-flow-all-found>
                  {t("flow.all.found", {
                    n: stepAll.matched,
                    total: stepAll.total,
                  })}
                </span>
              </>
            ) : null}
          </form>
        ) : null}
        <FlowAll
          user={user}
          step={step}
          entities={entities}
          t={t}
          partner={!wellmix}
          seeValue={wellmix && canSeeMoney(user)}
          paged={!!stepAll}
          emptyText={query ? t("flow.all.searchEmpty") : undefined}
          back={(() => {
            const params = new URLSearchParams({ tab: "all" });
            if (query) params.set("q", query);
            if (pageNumber > 1) params.set("page", String(pageNumber));
            return `${base}?${params.toString()}`;
          })()}
        />
        {stepAll && stepAll.pages > 1 ? (
          <ServerPager
            page={{
              page: stepAll.page - 1,
              pages: stepAll.pages,
              from: (stepAll.page - 1) * FLOW_STEP_PAGE + 1,
              to: Math.min(stepAll.matched, stepAll.page * FLOW_STEP_PAGE),
              matched: stepAll.matched,
            }}
            href={(n) => {
              const params = new URLSearchParams({ tab: "all" });
              if (query) params.set("q", query);
              if (n) params.set("page", String(n + 1));
              return `${base}?${params.toString()}`;
            }}
            t={t}
          />
        ) : null}
      </div>
    );
  return (
    <div data-flow-step={`${block}/${key}`}>
      <PageHeader
        title={t(stepLabelKey(step))}
        subtitle={t(stepHelpKey(step))}
        actions={headerActions}
      />
      {tabs}
      {poolLink}
      <nav
        aria-label={t("flow.cases.filter")}
        className="mb-3 flex flex-wrap gap-2 text-sm"
      >
        {[null, ...DUES].map((d) => {
          const n = d ? all.filter((x) => x.due === d).length : all.length;
          const active = d === filter;
          return (
            <a
              key={d ?? "all"}
              href={d ? `${base}?due=${d}` : base}
              aria-current={active ? "page" : undefined}
              data-flow-filter={d ?? "all"}
              className={`rounded-full border px-3 py-1 ${
                active
                  ? "border-brand-600 bg-brand-50 font-semibold text-brand-700"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {t(`flow.due.${d ?? "all"}` as const)} ({n})
            </a>
          );
        })}
      </nav>
      {saved === "1" ? (
        <div className="mb-3">
          <Alert tone="success">{t("flow.work.saved")}</Alert>
        </div>
      ) : null}
      {/* Pedido, depois produto ou item (dono, 05/12/2026; docs/FLOW_MENU.md):
          em todo passo, uma linha por pedido, como a Consulta; o pedido abre
          os produtos ou os itens dele no passo. */}
      <StepOrdersTable
        user={user}
        step={step}
        tasks={tasks}
        t={t}
        wellmix={wellmix}
        viewer={wellmix ? "wellmix" : partyOfRole(user.role)}
        seeValue={wellmix && canSeeMoney(user)}
      />
      {/* Vendas → Amostras e Ofertas (Wellmix): o registro de a quem foi
          oferecido e o histórico só existem aqui (não repetem a lista), então
          seguem também no "só a lista". */}
      {step.block === "sales" &&
      (step.key === "samples" || step.key === "offers") &&
      wellmix ? (
        <FlowSalesWork step={step} tasks={all} t={t} />
      ) : null}
    </div>
  );
}
