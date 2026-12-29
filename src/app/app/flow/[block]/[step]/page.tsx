import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import {
  findStep,
  retiredStepHref,
  stepHelpKey,
  stepLabelKey,
} from "@/lib/flow";
import {
  flowCasesOf,
  flowPartnerAllFor,
  flowStepEntities,
} from "@/lib/services/flow";
import { ServerPager } from "@/components/server-table";
import { currentPageSize } from "@/lib/page-size";
import { FlowAll } from "@/components/flow-all";
import { isWellmix } from "@/lib/auth/permissions";
import { canSeeMoney } from "@/lib/auth/function-access";
import { hasOrdersTab, partnerStepsOf, stepId } from "@/lib/flow";
import { StepOrdersTable } from "@/components/step-orders-table";
import { partyOfRole } from "@/lib/turn";
import {
  AgencyWorkHistory,
  AgencyWorkNotice,
  AgencyWorkTable,
} from "@/components/agency-work";
import { FlowSalesWork } from "@/components/flow-step-forms";
import { Alert, Button, Input } from "@/components/ui";
import { LinkTabs } from "@/components/link-tabs";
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
  const retired = retiredStepHref(block, key);
  if (retired) redirect(retired);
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
  // Passo com tela própria (Books, Pre-order, Estoque, Solicitação de Container…):
  // uma lista só, a dela (dono, 24/12/2026).
  if (step.href) redirect(step.href);
  const {
    tab,
    page,
    q: rawQuery,
    due,
    saved,
    error,
    signed,
    done,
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
  // Pedidos de amostras de antes: as fotos, o vídeo e a aprovação de cada
  // produto entram antes da lista (dono, 23/12/2026).
  if (stepId(step) === "production/sample") {
    const { adoptAllSamplePickupLanes } =
      await import("@/lib/services/sample-pickup");
    if ((await adoptAllSamplePickupLanes().catch(() => 0)) > 0) {
      const query = new URLSearchParams();
      for (const [k, v] of Object.entries(await searchParams))
        if (typeof v === "string") query.set(k, v);
      const qs = query.toString();
      redirect(`/app/flow/${block}/${key}${qs ? `?${qs}` : ""}`);
    }
  }
  // O Booking do agente de carga são as solicitações que ele recebe (dono,
  // 22/12/2026; docs/FREIGHT_BOOKING.md, seção 5).
  if (stepId(step) === "production/booking" && user.role === "logistics")
    redirect("/app/production/booking-requests");
  const all = await flowCasesOf(user, step);
  const filter = (DUES as readonly string[]).includes(String(due))
    ? String(due)
    : null;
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
  // Os parceiros sem o passo Pedidos (dono, 23/12/2026) têm a lista em cada
  // passo, com os concluídos: o "Pedidos" saiu do menu deles.
  const listTab = allFirst || (!wellmix && hasOrdersTab(user.role));
  const showList = listTab && tab === "list";
  // Pré-produção (dono, 18/12/2026): nada a fazer do lado da Wellmix, que
  // abre direto em "Todos no passo"; as Pendências ficam a um clique.
  // Produção (dono, 23/12/2026): o que foi inspecionado e ainda não está no
  // container; pendência, só o acompanhamento no dia dele.
  const watchOnly =
    stepId(step) === "production/production" ||
    (wellmix && stepId(step) === "production/pre-production");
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
  const pageSize = await currentPageSize();
  const stepAll = wellmix
    ? await flowStepEntities(user, step, {
        page: pageNumber,
        load: showAll,
        size: pageSize,
        q: query,
      })
    : null;
  const entities = stepAll
    ? stepAll.entities
    : ((await flowPartnerAllFor(user)).get(stepId(step)) ?? []);
  const allCount = stepAll ? stepAll.total : entities.length;
  // O "Criar pedido" saiu do passo Pedidos (dono, 18/11/2026); continua no
  // Overview e na lista de pedidos. Calendário da programação (dono,
  // 04/12/2026): o passo Pedidos é a tela de Pedidos do menu da Wellmix.
  const headerActions =
    stepId(step) === "order/orders" ? (
      <OrdersViewToggle view="list" t={t} listHref={base} />
    ) : null;
  // Os trabalhos da agência (dono, 23/12/2026; docs/AGENCY_POOL.md): no
  // passo Artwork, o que está com ela e o bolsão são a aba Pendências.
  const work =
    stepId(step) === "order/art" && (wellmix || user.role === "agency")
      ? await (await import("@/lib/services/agency-work")).agencyWork(user, all)
      : null;
  const pending = work
    ? (await import("@/lib/services/agency-work")).casesOutsideWork(work, all)
    : all;
  const pendingCount = work
    ? (await import("@/lib/services/agency-work")).agencyWorkCount(
        work,
        pending,
      )
    : all.length;
  const tasks = filter ? pending.filter((x) => x.due === filter) : pending;
  const workTouches =
    work && current === "pending"
      ? await (
          await import("@/lib/services/step-touch")
        )
          .stepTouchCells({
            user,
            subject: "order",
            subjectIds: work.rows
              .filter((r) => r.origin === "order")
              .map((r) => r.id),
            stepIds: [stepId(step)],
          })
          .catch(() => null)
      : null;
  const tabs = (
    <LinkTabs
      label={t("flow.tabs")}
      data-flow-tabs=""
      tabs={(
        [
          ["pending", allDefault ? `${base}?tab=pending` : base, pendingCount],
          ["all", `${base}?tab=all`, allCount],
          ...(listTab ? [["list", `${base}?tab=list`, null] as const] : []),
        ] as const
      ).map(([id, href, count]) => ({
        id,
        href,
        count,
        active: id === current,
        label: t(
          id === "all"
            ? "flow.tab.all"
            : id === "list"
              ? "flow.tab.list"
              : "flow.tab.pending",
        ),
        data: { "data-flow-tab": id },
      }))}
    />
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
        <LinkTabs
          label={t("flow.tabs")}
          data-flow-tabs=""
          tabs={(
            [
              ["pending", base, mine.length],
              ["all", `${base}?tab=all`, rows.length],
            ] as const
          ).map(([id, href, count]) => ({
            id,
            href,
            count,
            active: (id === "all") === allTab,
            label: t(id === "all" ? "flow.tab.all" : "flow.tab.pending"),
            data: { "data-flow-tab": id },
          }))}
        />
        {typeof signed === "string" && signed ? (
          <div className="mb-3">
            <Alert tone="success">{t("flow.contract.signed")}</Alert>
          </div>
        ) : null}
        {typeof error === "string" && error ? (
          <div className="mb-3">
            <ActionError t={t}>
              {(() => {
                const k = `orderSign.error.${error}` as DictionaryKey;
                const text = t(k);
                return text !== k ? text : t("flow.work.error");
              })()}
            </ActionError>
          </div>
        ) : null}
        <p className="mb-2 text-sm text-zinc-600">{t("contractDesk.hint")}</p>
        <ContractDesk
          t={t}
          rows={shown}
          back={deskBack}
          viewer={wellmix && allTab ? null : partyOfRole(user.role)}
        />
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
        {/* Contrato assinado pela tabela (dono, 17/12/2026). */}
        {typeof signed === "string" && signed ? (
          <div className="mb-3">
            <Alert tone="success">{t("flow.contract.signed")}</Alert>
          </div>
        ) : null}
        {typeof error === "string" && error ? (
          <div className="mb-3">
            <ActionError t={t}>
              {(() => {
                const key = `orderSign.error.${error}` as DictionaryKey;
                const text = t(key);
                return text !== key ? text : t("flow.work.error");
              })()}
            </ActionError>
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
          pages={stepAll?.pages}
          emptyText={query ? t("flow.all.searchEmpty") : undefined}
          back={(() => {
            const params = new URLSearchParams({ tab: "all" });
            if (query) params.set("q", query);
            if (pageNumber > 1) params.set("page", String(pageNumber));
            return `${base}?${params.toString()}`;
          })()}
        />
        {stepAll ? (
          <ServerPager
            page={{
              page: stepAll.page - 1,
              pages: stepAll.pages,
              from: (stepAll.page - 1) * pageSize + 1,
              to: Math.min(stepAll.matched, stepAll.page * pageSize),
              matched: stepAll.matched,
              total: stepAll.total,
              size: pageSize,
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
        {work ? <AgencyWorkHistory t={t} view={work.view} /> : null}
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
      {work ? (
        <div className="mb-4">
          <AgencyWorkNotice
            t={t}
            done={typeof done === "string" ? done : null}
            error={typeof error === "string" ? error : null}
          />
          <AgencyWorkTable t={t} work={work} touches={workTouches} />
        </div>
      ) : null}
      {/* Com os trabalhos na tabela, só o que sobrar fica embaixo. */}
      {work && !pending.length ? null : (
        <>
          <nav
            aria-label={t("flow.cases.filter")}
            className="mb-3 flex flex-wrap gap-2 text-sm"
          >
            {[null, ...DUES].map((d) => {
              const n = d
                ? pending.filter((x) => x.due === d).length
                : pending.length;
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
        </>
      )}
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
