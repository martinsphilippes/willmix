import { can, canSeePurchasePrice } from "@/lib/auth/function-access";
import { ActionError } from "@/components/action-error";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import {
  advancesFor,
  closingDecision,
  closingRules,
} from "@/lib/services/freight-closing";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { familyLabel } from "@/lib/families";
import { familyIndex } from "@/lib/services/families";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  Input,
  LinkButton,
  OpenLink,
  PageHeader,
  Select,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
} from "@/components/ui";
import { SituationHeads } from "@/components/order-standard-cells";
import { CompletionTd, SlaTd, TurnTd } from "@/components/situation-cells";
import { completion } from "@/lib/completion";
import { LinkTabs } from "@/components/link-tabs";
import { ActionsTd, ActionsTh } from "@/components/table-parts";
import { FreightBookingBuilder } from "@/components/freight-booking-builder";
import type { BuilderTexts } from "@/lib/freight-builder-texts";
import {
  BOOKING_ANSWER_STATES,
  type BookingAnswerState,
  inWindow,
  MAX_BOOKING_CONTAINERS,
  OPPORTUNITY_DAYS,
} from "@/lib/freight-booking";
import {
  FREIGHT_BOOKING_PATH,
  bookingGroupHref,
  bookingPool,
  bookingRowsFor,
  ensureAirBookings,
  logisticsAgents,
  usesBookingScreen,
} from "@/lib/services/freight-booking";
import { activityDays } from "@/lib/services/activity-due";
import { activityDueAt } from "@/lib/activity-due";
import { withLoadUnits } from "@/lib/services/freight-split";
import { flowPartnerAllFor } from "@/lib/services/flow";
import { getStore, type FreightBooking } from "@/lib/db";
import type { TurnParty } from "@/lib/turn";
import { answerLabel, answerTone } from "./_answer";
import { PeriodField } from "@/components/period-field";

/*
 * Solicitação de Container (dono, 21 e 23/12/2026; docs/FREIGHT_BOOKING.md). Para
 * a Wellmix, duas abas: "Montar" (a fila do Booking por Supplier, porto de
 * origem e família, com os filtros, a sugestão do portal, a ocupação na hora
 * dos marcados e as oportunidades dos próximos 7 dias) e "Solicitações"
 * (rascunhos, enviadas e canceladas). Para o agente de carga, é o Booking do
 * menu: as enviadas a ele, em abas pela resposta. O Supplier acompanha as da
 * carga dele, sem nada a fazer (dono, 24/12/2026).
 *
 * "Montar" abre na tabela das combinações, uma linha cada uma (nível 1); o
 * clique abre o trabalho de uma só (`?group=`).
 */

/**
 * Com quem está a solicitação: o rascunho (montar e enviar) e a resposta a
 * validar são da Wellmix; o booking a responder, do agente de carga.
 */
const turnOf = (
  booking: Pick<FreightBooking, "status">,
  answer: BookingAnswerState | null,
): TurnParty | null =>
  booking.status === "draft" || answer === "review"
    ? "wellmix"
    : answer === "answer"
      ? "logistics"
      : null;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function BookingRequestsPage({
  searchParams,
}: PageProps<"/app/production/booking-requests">) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${FREIGHT_BOOKING_PATH}`);
  const wellmix = isWellmix(user);
  if (!usesBookingScreen(user)) redirect("/app");
  const supplier = user.role === "supplier";
  requireScreen(user, wellmix ? "production" : "orders");
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? String(sp[k]) : "");
  const t = await getT();
  const { families, byCode } = await familyIndex();
  const familyName = (code: string) => {
    const family = byCode.get(code);
    return family ? familyLabel(family, t.locale) : code;
  };
  const tk = (k: string, vars?: Record<string, string>) =>
    t(k as DictionaryKey, vars);
  // A amostra emergencial vira a solicitação aérea, sozinha (só gravação da
  // Wellmix; na visão por perfil não grava).
  if (wellmix) await ensureAirBookings().catch(() => 0);
  const tab = !wellmix ? "list" : get("tab") === "list" ? "list" : "build";
  const done = get("done");
  const error = get("error");
  const header = (
    <PageHeader
      title={t(
        wellmix
          ? "flow.step.production.booking-selection"
          : "freightBooking.title",
      )}
      subtitle={t(
        wellmix
          ? "freightBooking.subtitle"
          : supplier
            ? "freightBooking.subtitleSupplier"
            : "freightBooking.subtitleAgent",
      )}
    />
  );
  const notice = (
    <>
      {done ? (
        <div className="mb-3">
          <Alert tone="success">{tk(`freightBooking.done.${done}`)}</Alert>
        </div>
      ) : null}
      {error ? (
        <div className="mb-3">
          <ActionError t={t}>
            {(() => {
              const k = `freightBooking.error.${error}`;
              const text = tk(k);
              return text !== k ? text : t("freightBooking.error.generic");
            })()}
          </ActionError>
        </div>
      ) : null}
    </>
  );
  const tabs = wellmix ? (
    <LinkTabs
      label={t("freightBooking.title")}
      data-flow-tabs=""
      tabs={(
        [
          ["build", FREIGHT_BOOKING_PATH],
          ["list", `${FREIGHT_BOOKING_PATH}?tab=list`],
        ] as const
      ).map(([id, href]) => ({
        id,
        href,
        active: id === tab,
        label: t(
          id === "build"
            ? "freightBooking.tab.build"
            : "freightBooking.tab.list",
        ),
        data: { "data-freight-tab": id },
      }))}
    />
  ) : null;

  if (tab === "list") {
    const all = await bookingRowsFor(user);
    // O agente (dono, 22/12/2026): as abas pela resposta dele.
    const wanted = get("answer");
    // O Supplier abre em Todas: nenhuma espera por ele.
    const first = supplier ? "all" : "answer";
    const state: BookingAnswerState | "all" =
      wanted === "all"
        ? "all"
        : (BOOKING_ANSWER_STATES.find((s) => s === wanted) ?? first);
    const rows =
      wellmix || state === "all" ? all : all.filter((r) => r.answer === state);
    const store = getStore();
    const partyIds = [
      ...new Set(
        rows
          .flatMap(({ booking: b }) => [b.supplierId, b.logisticsId])
          .filter((x): x is string => !!x),
      ),
    ];
    const parties = partyIds.length
      ? await store.list("parties", { filter: { id: partyIds } })
      : [];
    const nameOf = (id: string | null) =>
      (id && parties.find((p) => p.id === id)?.name) || "—";
    const answerTabs = wellmix ? null : (
      <LinkTabs
        label={t("freightBooking.title")}
        data-flow-tabs=""
        tabs={(supplier
          ? (["all", ...BOOKING_ANSWER_STATES] as const)
          : ([...BOOKING_ANSWER_STATES, "all"] as const)
        ).map((id) => ({
          id,
          href:
            id === first
              ? FREIGHT_BOOKING_PATH
              : `${FREIGHT_BOOKING_PATH}?answer=${id}`,
          count:
            id === "all"
              ? all.length
              : all.filter((r) => r.answer === id).length,
          active: id === state,
          label: tk(`freightAnswer.tab.${id}`),
          data: { "data-freight-tab": id },
        }))}
      />
    );
    // Pedidos com o booking aberto fora de uma solicitação (os antigos): o
    // agente continua a fazê-los no pedido.
    const inRequest = new Set(all.flatMap((r) => r.booking.orderIds));
    const loose =
      user.role !== "logistics"
        ? []
        : (
            (await flowPartnerAllFor(user)).get("production/booking") ?? []
          ).filter((e) => !inRequest.has(e.order.id));
    const num = (n: number | null | undefined, d = 2) =>
      n?.toLocaleString(t.intl, { maximumFractionDigits: d }) ?? "—";
    return (
      <div data-freight-bookings="list">
        {header}
        {tabs}
        {answerTabs}
        {notice}
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("freightBooking.col.number")}</Th>
                <SituationHeads t={t} />
                <Th>{t("freightBooking.col.supplier")}</Th>
                <Th>{t("freightAnswer.route")}</Th>
                <Th>{t("freightBooking.col.ready")}</Th>
                <Th className="text-right">
                  {t("freightBooking.col.containers")}
                </Th>
                <Th className="text-right">{t("freightAnswer.weight")}</Th>
                <Th className="text-right">{t("freightBooking.col.cbm")}</Th>
                <Th>{t("freightBooking.col.orders")}</Th>
                {wellmix ? <Th>{t("freightBooking.col.agent")}</Th> : null}
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ booking: b, answer, dueAt, overdue, ...r }) => (
                <tr
                  key={b.id}
                  data-freight-booking={b.number}
                  data-freight-answer-state={answer ?? b.status}
                >
                  {/* O nº abre a solicitação, como o ícone (P16). */}
                  <Td>
                    <TextLink
                      href={`${FREIGHT_BOOKING_PATH}/${b.id}`}
                      className="text-zinc-900 no-underline hover:underline"
                    >
                      #{b.number}
                    </TextLink>
                    <div className="text-xs text-zinc-500">
                      {tk(`freightBooking.mode.${b.mode}`)}
                      {b.sentAt ? ` · ${formatDate(b.sentAt, t)}` : ""}
                    </div>
                  </Td>
                  <TurnTd
                    t={t}
                    party={turnOf(b, answer)}
                    viewer={user.role === "logistics" ? "logistics" : null}
                    href={`${FREIGHT_BOOKING_PATH}/${b.id}`}
                  />
                  <Td className="whitespace-nowrap">
                    <Badge tone={answerTone(b, answer, overdue)}>
                      {tk(answerLabel(b, answer, r.rejected))}
                    </Badge>
                    {r.value ? (
                      <div
                        className="max-w-56 truncate text-xs text-zinc-500"
                        data-no-translate
                      >
                        {[r.value, b.carrier, b.vessel, b.voyage]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    ) : null}
                  </Td>
                  <SlaTd
                    t={t}
                    dueAt={dueAt}
                    pending={!!turnOf(b, answer)}
                    exact
                  />
                  {/* Completude: enviada, respondida e validada. */}
                  <CompletionTd
                    t={t}
                    c={
                      b.status === "cancelled"
                        ? null
                        : completion(
                            b.status === "draft"
                              ? 0
                              : answer === "confirmed"
                                ? 3
                                : answer === "review"
                                  ? 2
                                  : 1,
                            3,
                          )
                    }
                  />
                  <Td>
                    {nameOf(b.supplierId)}
                    {b.category ? (
                      <div className="text-xs text-zinc-500">
                        {familyName(b.category)}
                      </div>
                    ) : null}
                  </Td>
                  <Td>
                    {b.originPort ?? "—"} → {b.destinationPort ?? "—"}
                    {b.sheet?.incoterm ? (
                      <div className="text-xs text-zinc-500">
                        {b.sheet.incoterm}
                      </div>
                    ) : null}
                  </Td>
                  <Td>{formatDate(b.cargoReadyAt, t)}</Td>
                  <Td className="text-right tabular-nums">
                    {b.containers
                      ? `${b.containers} × ${b.containerCode ?? ""}`
                      : "—"}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {num(b.sheet?.grossKg, 0)}
                  </Td>
                  <Td className="text-right tabular-nums">{num(b.totalCbm)}</Td>
                  <Td>
                    {[
                      ...new Set(
                        b.lines.map((l) => l.orderCode ?? l.orderNumber),
                      ),
                    ].map((n) => (
                      <div key={n}>#{n}</div>
                    ))}
                  </Td>
                  {wellmix ? <Td>{nameOf(b.logisticsId)}</Td> : null}
                  <ActionsTd>
                    {user.role === "logistics" && answer === "answer" ? (
                      <LinkButton
                        variant="primary"
                        href={`${FREIGHT_BOOKING_PATH}/${b.id}`}
                      >
                        {t("freightAnswer.reply")}
                      </LinkButton>
                    ) : (
                      <OpenLink
                        href={`${FREIGHT_BOOKING_PATH}/${b.id}`}
                        label={t("freightBooking.col.open")}
                      />
                    )}
                  </ActionsTd>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>
            {t(
              wellmix || state === "all"
                ? "freightBooking.list.empty"
                : "freightAnswer.empty",
            )}
          </Empty>
        )}
        {loose.length ? (
          <div className="mt-4" data-freight-loose="">
            <Card title={t("freightAnswer.loose.title")}>
              <p className="mb-2 text-sm text-zinc-600">
                {t("freightAnswer.loose.hint")}
              </p>
              <ul className="space-y-1 text-sm">
                {loose.map((e) => (
                  <li key={e.order.id}>
                    <TextLink
                      href={`/app/flow/production/booking/${e.order.id}`}
                    >
                      #{e.order.number}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        ) : null}
      </div>
    );
  }

  // Aba Montar (Wellmix).
  const [pool, agents] = await Promise.all([
    bookingPool(user),
    logisticsAgents(),
  ]);
  const filters = {
    supplier: get("supplier"),
    port: get("port"),
    family: get("family"),
    from: DAY.test(get("from")) ? get("from") : "",
    to: DAY.test(get("to")) ? get("to") : "",
    q: get("q").replace(/\D/g, "").slice(0, 12),
  };
  const groups = pool.groups
    .filter(
      (g) =>
        (!filters.supplier || g.supplierId === filters.supplier) &&
        (!filters.port || g.destinationPort === filters.port) &&
        (!filters.family || g.family === filters.family),
    )
    .map((g) => ({
      ...g,
      candidates: g.candidates.filter(
        (c) =>
          inWindow(c.readyAt, filters.from || null, filters.to || null) &&
          (!filters.q || String(c.orderNumber).includes(filters.q)),
      ),
    }))
    .filter((g) => g.candidates.length);
  const options = {
    suppliers: [
      ...new Map(
        pool.groups
          .filter((g) => g.supplierId)
          .map((g) => [g.supplierId!, g.supplierName ?? g.supplierId!]),
      ).entries(),
    ],
    ports: [
      ...new Set(pool.groups.map((g) => g.destinationPort).filter(Boolean)),
    ],
  };
  const container = pool.container;
  // Uma combinação só (dono, 24/12/2026): inteira, sem os filtros da tabela.
  const opened = pool.groups.find((g) => g.key === get("group")) ?? null;
  // Os produtos de cada inspeção, para dividir o plano (seção 8): só na
  // combinação que dá ao menos um container cheio.
  const seeValue = canSeePurchasePrice(user);
  const rows = !opened
    ? []
    : container && opened.possible > 0
      ? await withLoadUnits(user, opened.candidates)
      : opened.candidates.map((c) => ({
          ...c,
          valueUsd: seeValue ? c.valueUsd : null,
          units: [],
        }));
  const texts: BuilderTexts = {
    useSuggestion: t("freightBooking.suggestion.use"),
    colPick: t("freightBooking.col.pick"),
    colOrder: t("freightBooking.col.order"),
    colKind: t("freightBooking.col.kind"),
    colProducts: t("freightBooking.col.products"),
    colCartons: t("freightBooking.col.cartons"),
    colCbm: t("freightBooking.col.cbm"),
    colShare: t("freightBooking.col.share"),
    colInspected: t("freightBooking.col.inspected"),
    colEtd: t("freightBooking.col.etd"),
    colDue: t("deliveryDates.due"),
    kindSample: t("freightBooking.kind.sample"),
    kindDelivery: t("freightBooking.kind.delivery"),
    missingPacking: t("freightBooking.missingPacking"),
    planTitle: t("freightBooking.plan.title"),
    planNone: t("freightBooking.plan.none"),
    planOk: t("freightBooking.plan.ok"),
    planContainers: t("freightBooking.plan.containers"),
    planMissing: t("freightBooking.plan.missing"),
    weight: t("freightBooking.weight"),
    problem_missing_shipping: t("freightBooking.problem.missing_shipping"),
    problem_over_weight: t("freightBooking.problem.over_weight"),
    problem_empty: t("freightBooking.problem.empty"),
    problem_mixed_group: t("freightBooking.problem.mixed_group"),
    problem_missing_packing: t("freightBooking.problem.missing_packing"),
    problem_too_big: t("freightBooking.problem.too_big"),
    problem_over_max: t("freightBooking.problem.over_max"),
    problem_under_min: t("freightBooking.problem.under_min"),
    agent: t("freightBooking.agent"),
    agentChoose: t("freightBooking.agent.choose"),
    notes: t("freightBooking.notes"),
    save: t("freightBooking.save"),
    splitTitle: t("freightBooking.split.title"),
    splitOpen: t("freightBooking.split.open"),
    splitClose: t("freightBooking.split.close"),
    splitHint: t("freightBooking.split.hint"),
    splitRequest: t("freightBooking.split.request"),
    splitAdd: t("freightBooking.split.add"),
    splitRemove: t("freightBooking.split.remove"),
    splitSum: t("freightBooking.split.sum"),
    splitOver: t("freightBooking.split.over"),
    splitRest: t("freightBooking.split.rest"),
    splitCut: t("freightBooking.split.cut"),
    splitImpossible: t("freightBooking.split.impossible"),
    splitInspections: t("freightBooking.split.inspections"),
    splitSave: t("freightBooking.split.save"),
    splitQueue: t("freightBooking.split.queue"),
    splitMove: t("freightBooking.split.move"),
    splitMoveTo: t("freightBooking.split.moveTo"),
    splitMoveCartons: t("freightBooking.split.moveCartons"),
    splitMoveCancel: t("freightBooking.split.moveCancel"),
    splitManual: t("freightBooking.split.manual"),
    splitReset: t("freightBooking.split.reset"),
    colValue: t("freightBooking.col.value"),
    colUnitValue: t("freightBooking.col.unitValue"),
    colActions: t("tableParts.actions"),
  };
  const num = (n: number, d = 2) =>
    n.toLocaleString(t.intl, { maximumFractionDigits: d });
  // O que o portal vai fazer com cada grupo (dono, 22/12/2026): pela fila
  // inteira, sem os filtros da tela.
  const now = new Date();
  const [rules, advances] = await Promise.all([
    closingRules(),
    advancesFor(user),
  ]);
  const auto = new Map(
    pool.groups.map((g) => [
      g.key,
      closingDecision(g, pool, advances, rules, now),
    ]),
  );
  const autoText = (key: string, possible: number) => {
    const d = auto.get(key);
    if (!d) return "";
    switch (d.action) {
      case "send":
        return t("freightBooking.auto.send", {
          reason: tk(`freightBooking.reason.${d.reason}`),
        });
      case "wait":
        return tk(`freightBooking.auto.wait.${d.reason}`, {
          date: formatDate(d.until, t),
        });
      case "ask":
        return t("freightBooking.auto.ask", {
          n: String(d.targets.length),
          date: formatDate(d.requestedEtd, t),
        });
      default:
        // Dá container cheio, mas só dividindo uma inspeção: é da Wellmix.
        return d.reason === "no_container" && possible > 0
          ? t("freightBooking.auto.none.divide")
          : tk(`freightBooking.auto.none.${d.reason}`);
    }
  };
  const days = await activityDays();
  // Com quem está: o Supplier, com um adiantamento a responder; senão, a
  // Wellmix, que monta ou completa a carga.
  const askedOf = (key: string): boolean => {
    const d = auto.get(key);
    return d?.action === "wait" && d.reason === "answer";
  };
  // O prazo: o dia em que o portal fecha ou o da pendência de montar, contado
  // da inspeção mais antiga. Sem container cheio, nada tem prazo.
  const dueOf = (g: (typeof groups)[number]): string | null => {
    const d = auto.get(g.key);
    if (d?.action === "wait") return d.until;
    if (!g.possible) return null;
    const since = g.candidates
      .map((c) => c.inspectedAt ?? c.readyAt)
      .filter((x): x is string => !!x)
      .sort()[0];
    return activityDueAt("freight_booking", since, days);
  };
  const recent = advances.filter((a) => a.status !== "cancelled").slice(0, 20);
  const workOf = (g: (typeof pool.groups)[number]) => {
    const suggestionNumbers = g.suggestion
      ? g.candidates
          .filter((c) => g.suggestion!.orderIds.includes(c.orderId))
          .map((c) => `#${c.orderCode ?? c.orderNumber}`)
      : [];
    return (
      <Card
        title={
          <span data-freight-group-open={g.key}>
            {g.supplierName ?? t("freightBooking.group.noSupplier")}
            {" · "}
            {g.loadingAddress ?? t("freightBooking.group.noAddress")}
            {" · "}
            {g.destinationPort ?? t("freightBooking.group.noDestination")}
            {" · "}
            {g.family
              ? familyName(g.family)
              : t("freightBooking.group.noFamily")}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge tone="neutral">
              {t("freightBooking.group.orders", {
                n: String(g.candidates.length),
              })}
            </Badge>
            <Badge tone="neutral">
              {t("freightBooking.group.cbm", { cbm: num(g.totalCbm) })}
            </Badge>
            <Badge tone={g.possible ? "success" : "warning"}>
              {g.possible
                ? t("freightBooking.group.possible", {
                    n: String(g.possible),
                  })
                : t("freightBooking.group.none")}
            </Badge>
          </div>
        }
      >
        <div
          className="mb-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm"
          data-freight-auto={auto.get(g.key)?.action ?? "none"}
        >
          <span className="font-semibold">
            {t("freightBooking.auto.title")}:{" "}
          </span>
          {autoText(g.key, g.possible)}
        </div>
        <div className="mb-3 text-sm" data-freight-suggestion="">
          <span className="font-semibold">
            {t("freightBooking.suggestion")}:{" "}
          </span>
          {g.suggestion
            ? t("freightBooking.suggestion.text", {
                containers: String(g.suggestion.plan.containers),
                orders: String(g.suggestion.orderIds.length),
                numbers: suggestionNumbers.join(", "),
              })
            : g.possible
              ? t("freightBooking.suggestion.divide")
              : t("freightBooking.suggestion.none")}
        </div>
        {container && can(user, "freightBooking.manage") ? (
          <FreightBookingBuilder
            groupKey={g.key}
            rows={rows}
            capacityCbm={container.capacityCbm}
            maxWeightKg={container.maxWeightKg ?? null}
            containerCode={container.code}
            suggestion={(g.suggestion?.orderIds ?? []).filter((id) =>
              g.candidates.some((c) => c.orderId === id),
            )}
            agents={agents.map((a) => ({ id: a.id, name: a.name }))}
            defaultAgentId={agents.length === 1 ? agents[0].id : null}
            texts={texts}
            intl={t.intl}
            seeValue={seeValue}
          />
        ) : null}
        <div className="mt-4" data-freight-opportunities="">
          <h3 className="mb-1 text-sm font-semibold">
            {t("freightBooking.opportunities", {
              days: String(OPPORTUNITY_DAYS),
            })}
          </h3>
          {g.prospects.length ? (
            <>
              <p className="mb-2 text-xs text-zinc-600">
                {t("freightBooking.opportunities.hint")}
              </p>
              {g.possibleWithProspects > g.possible ? (
                <div className="mb-2">
                  <Alert tone="warning">
                    {t("freightBooking.opportunities.better", {
                      n: String(g.possibleWithProspects),
                      now: String(g.possible),
                    })}
                  </Alert>
                </div>
              ) : null}
              <Table tools={false}>
                <thead>
                  <tr>
                    <Th>{t("freightBooking.col.order")}</Th>
                    <Th>{t("freightBooking.col.stage")}</Th>
                    <Th>{t("freightBooking.col.expected")}</Th>
                    <Th className="text-right">
                      {t("freightBooking.col.cbm")}
                    </Th>
                    <Th>{t("freightBooking.col.with")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {g.prospects.map((p) => (
                    <tr key={p.orderId} data-freight-prospect={p.orderNumber}>
                      <Td>
                        <a
                          href={`/app/orders/${p.orderId}`}
                          className="hover:underline"
                        >
                          #{p.orderNumber}
                        </a>
                      </Td>
                      <Td>{tk(`freightBooking.stage.${p.stage}`)}</Td>
                      <Td>
                        {p.stage === "down_payment"
                          ? t("freightBooking.stage.down_payment.hint")
                          : formatDate(p.expectedAt, t)}
                      </Td>
                      <Td className="text-right tabular-nums">
                        {p.cbm ? num(p.cbm, 3) : "—"}
                      </Td>
                      <Td>
                        {t("freightBooking.with", {
                          cbm: num(p.cbmWith),
                          n: String(p.containersWith),
                        })}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          ) : (
            <p className="text-xs text-zinc-600">
              {t("freightBooking.opportunities.none", {
                days: String(OPPORTUNITY_DAYS),
              })}
            </p>
          )}
        </div>
      </Card>
    );
  };
  return (
    <div data-freight-bookings="build">
      {header}
      {tabs}
      {notice}
      <div className="mb-3">
        <Alert tone="info">
          {t("freightBooking.rules", {
            max: String(MAX_BOOKING_CONTAINERS),
            container: container?.code ?? "",
          })}
        </Alert>
      </div>
      {!container ? (
        <div className="mb-3">
          <Alert tone="warning">{t("freightBooking.noContainer")}</Alert>
        </div>
      ) : null}
      {pool.incomplete ? (
        <div className="mb-3">
          <Alert tone="warning">
            {t("freightBooking.incomplete", { n: String(pool.incomplete) })}
          </Alert>
        </div>
      ) : null}
      {opened ? (
        workOf(opened)
      ) : (
        <>
          <form
            method="get"
            className="mb-4 grid gap-2 rounded-xl border border-zinc-200 bg-white p-3 sm:grid-cols-3 lg:grid-cols-7"
            data-freight-filters=""
          >
            <label className="text-xs text-zinc-600">
              {t("freightBooking.filter.supplier")}
              <Select search name="supplier" defaultValue={filters.supplier}>
                <option value="">{t("freightBooking.filter.all")}</option>
                {options.suppliers.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="text-xs text-zinc-600">
              {t("freightBooking.filter.port")}
              <Select search name="port" defaultValue={filters.port}>
                <option value="">{t("freightBooking.filter.all")}</option>
                {options.ports.map((p) => (
                  <option key={p!} value={p!}>
                    {p}
                  </option>
                ))}
              </Select>
            </label>
            <label className="text-xs text-zinc-600">
              {t("freightBooking.filter.family")}
              <Select search name="family" defaultValue={filters.family}>
                <option value="">{t("freightBooking.filter.all")}</option>
                {families.map((f) => (
                  <option key={f.code} value={f.code}>
                    {familyLabel(f, t.locale)}
                  </option>
                ))}
              </Select>
            </label>
            <div className="text-xs text-zinc-600 lg:col-span-2">
              {t("freightBooking.filter.period")}
              <PeriodField t={t} from={filters.from} to={filters.to} />
            </div>
            <label className="text-xs text-zinc-600">
              {t("freightBooking.filter.q")}
              <Input name="q" inputMode="numeric" defaultValue={filters.q} />
            </label>
            <div className="flex items-end gap-2">
              <Button type="submit">{t("freightBooking.filter.apply")}</Button>
              <a
                href={FREIGHT_BOOKING_PATH}
                className="px-2 py-1.5 text-sm text-zinc-600 underline"
              >
                {t("freightBooking.filter.clear")}
              </a>
            </div>
          </form>
          {!groups.length ? (
            <Empty>{t("freightBooking.empty")}</Empty>
          ) : (
            <Table data-freight-groups="">
              <thead>
                <tr>
                  <Th>{t("freightBooking.col.supplier")}</Th>
                  <SituationHeads t={t} />
                  <Th>{t("freightBooking.col.address")}</Th>
                  <Th>{t("freightBooking.filter.port")}</Th>
                  <Th>{t("freightBooking.filter.family")}</Th>
                  <Th className="text-right">{t("freightBooking.col.cbm")}</Th>
                  <Th className="text-right">
                    {t("freightBooking.col.containers")}
                  </Th>
                  <Th>{t("freightBooking.col.ready")}</Th>
                  <Th>{t("freightBooking.col.orders")}</Th>
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const href = bookingGroupHref(g.key);
                  const ready = g.candidates
                    .map((c) => c.readyAt?.slice(0, 10))
                    .filter((d): d is string => !!d)
                    .sort()
                    .at(-1);
                  return (
                    <tr
                      key={g.key}
                      data-freight-group={g.key}
                      data-freight-auto={auto.get(g.key)?.action ?? "none"}
                    >
                      <Td>
                        <TextLink
                          href={href}
                          className="text-zinc-900 no-underline hover:underline"
                        >
                          {g.supplierName ??
                            t("freightBooking.group.noSupplier")}
                        </TextLink>
                      </Td>
                      <TurnTd
                        t={t}
                        party={askedOf(g.key) ? "supplier" : "wellmix"}
                        href={href}
                      />
                      <Td>
                        <Badge tone={g.possible ? "success" : "warning"}>
                          {g.possible
                            ? t("freightBooking.group.possible", {
                                n: String(g.possible),
                              })
                            : t("freightBooking.group.none")}
                        </Badge>
                        <div className="max-w-72 truncate text-xs text-zinc-500">
                          {autoText(g.key, g.possible)}
                        </div>
                      </Td>
                      <SlaTd t={t} dueAt={dueOf(g)} pending={!!dueOf(g)} />
                      {/* Completude: a carga cheia, enviada, respondida e validada. */}
                      <CompletionTd
                        t={t}
                        c={completion(g.possible ? 1 : 0, 4)}
                      />
                      <Td>
                        <span
                          className="block max-w-56 truncate"
                          title={g.loadingAddress ?? undefined}
                        >
                          {g.loadingAddress ??
                            t("freightBooking.group.noAddress")}
                        </span>
                      </Td>
                      <Td>
                        {g.destinationPort ??
                          t("freightBooking.group.noDestination")}
                      </Td>
                      <Td>
                        {g.family
                          ? familyName(g.family)
                          : t("freightBooking.group.noFamily")}
                      </Td>
                      <Td className="text-right tabular-nums">
                        {num(g.totalCbm)}
                      </Td>
                      <Td className="text-right tabular-nums">{g.possible}</Td>
                      <Td>{formatDate(ready, t)}</Td>
                      <Td>
                        {g.candidates.map((c) => (
                          <div key={c.orderId}>
                            #{c.orderCode ?? c.orderNumber}
                          </div>
                        ))}
                      </Td>
                      <ActionsTd>
                        <OpenLink
                          href={href}
                          label={t("freightBooking.col.open")}
                        />
                      </ActionsTd>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </>
      )}
      {recent.length && !opened ? (
        <div className="mt-4" data-freight-advances="">
          <Card title={t("freightAdvance.list")}>
            <Table tools={false}>
              <thead>
                <tr>
                  <Th>{t("freightBooking.col.order")}</Th>
                  <SituationHeads t={t} />
                  <Th>{t("freightAdvance.requested")}</Th>
                  <Th>{t("freightAdvance.inspectionAt")}</Th>
                  <Th>{t("freightAdvance.note")}</Th>
                </tr>
              </thead>
              <tbody>
                {recent.map((a) => (
                  <tr key={a.id} data-freight-advance-row={a.orderNumber}>
                    <Td>
                      <TextLink href={`/app/orders/${a.orderId}/advance`}>
                        #{a.orderNumber}
                      </TextLink>
                    </Td>
                    <TurnTd
                      t={t}
                      party={a.status === "pending" ? "supplier" : null}
                      href={`/app/orders/${a.orderId}/advance`}
                    />
                    <Td>{tk(`freightAdvance.status.${a.status}`)}</Td>
                    <SlaTd
                      t={t}
                      dueAt={a.dueAt}
                      pending={a.status === "pending"}
                    />
                    <CompletionTd
                      t={t}
                      c={completion(a.status === "pending" ? 0 : 1, 1)}
                    />
                    <Td>{formatDate(a.requestedEtd, t)}</Td>
                    <Td>{formatDate(a.inspectionAt, t)}</Td>
                    <Td>{a.note ?? "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
