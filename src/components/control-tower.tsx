import { realName } from "@/lib/placeholder-name";
import type { Translate } from "@/i18n";
import Link from "next/link";
import type { ReactNode } from "react";
import type { User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import {
  SCREENS,
  SCREEN_LABEL,
  canOpen,
  hasNoFunction,
  type Screen,
} from "@/lib/auth/screens";
import { getT } from "@/i18n/server";
import { ChatOpenButton } from "./chat-open-button";
import { ActionsTd, ActionsTh, ItemName } from "./table-parts";
import { milestoneTitle } from "@/lib/milestones";
import type { TowerRow } from "@/lib/services/control-tower";
import { towerRowCodes } from "@/lib/services/product-codes";
import {
  loadControlTower,
  loadTowerTotals,
  type TowerData,
  type TowerTotals,
} from "@/lib/services/control-tower";
import {
  isBoardCardKey,
  loadTowerBoard,
  type BoardCardKey,
} from "@/lib/services/tower-board";
import {
  boardFromKpis,
  readTowerKpis,
  towerBucketRows,
  towerCardRows,
  towerExceptionRows,
} from "@/lib/services/tower-kpis";

/** Visões gerais, na ordem da tela. */
const BUCKETS: Array<keyof TowerData["buckets"]> = [
  "active",
  "requestsOpen",
  "waitingSupplier",
  "waitingCustomer",
  "preparation",
  "inspection",
  "shipping",
  "customs",
  "transport",
  "overdue",
  "problems",
  "closed",
];
import {
  actionCardsFor,
  buildTowerStages,
  findGroupOfCard,
  isActionCardKey,
} from "@/lib/tower-stages";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { ActionList, MilestonePanel, ProcessBoard } from "./tower-stages";
import { countByMilestone } from "@/lib/tower-milestones";
import {
  Alert,
  Badge,
  Card,
  cx,
  Empty,
  OpenLink,
  PageHeader,
  Progress,
  Stat,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  formatMoney,
  rowClass,
  stageTone,
} from "./ui";
import { canSeeMoney } from "@/lib/auth/function-access";

/** Valores por moeda ("USD 1.000,00 · CNY 500,00"); zero na moeda de venda quando não há nada. */
function moneyByCurrency(
  map: Record<string, number>,
  fallback: string,
  t: Translate,
) {
  return (
    Object.entries(map)
      .filter(([, v]) => v > 0.005)
      .map(([c, v]) => formatMoney(v, c, t))
      .join(" · ") || formatMoney(0, fallback, t)
  );
}

const hasValue = (map: Record<string, number>) =>
  Object.values(map).some((v) => v > 0.005);

/** Percentual com 1 casa (ex.: 42,5%). */
const percent = (v: number | null, intl: string) =>
  v === null
    ? "—"
    : `${new Intl.NumberFormat(intl, { maximumFractionDigits: 1 }).format(v)}%`;

/** Valor monetário no card: um pouco menor que o padrão do Stat para o número não quebrar no meio. */
function Money({ children }: { children: ReactNode }) {
  return (
    <span className="block text-lg leading-tight tabular-nums sm:text-xl">
      {children}
    </span>
  );
}

/**
 * Faixa "Financeiro" (docs/historico/EVOLUTION_PLAN.md, item 27): reutiliza o
 * financeiro; só o que foi lançado, nada estimado. A faixa "Operação" virou
 * os quadros de ponta a ponta (tower-board.tsx).
 */
function FinanceStrip({
  totals,
  t,
}: {
  totals: TowerTotals;
  t: Awaited<ReturnType<typeof getT>>;
}) {
  return (
    <section aria-label={t("ct.finance.title")} className="mb-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {t("ct.finance.title")}
        </h2>
        <p className="text-xs text-zinc-500">{t("ct.totals.hint")}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat
          label={t("finance.sold")}
          value={
            <Money>{formatMoney(totals.sold, totals.sellCurrency, t)}</Money>
          }
          href="/app/finance"
        />
        <Stat
          label={t("finance.received")}
          value={
            <Money>
              {formatMoney(totals.received, totals.sellCurrency, t)}
            </Money>
          }
          href="/app/finance"
        />
        <Stat
          label={t("finance.receivable")}
          value={
            <Money>
              {formatMoney(totals.receivable, totals.sellCurrency, t)}
            </Money>
          }
          href="/app/finance"
          tone={totals.receivable > 0 ? "warning" : undefined}
        />
        <Stat
          label={t("ct.finance.purchased")}
          value={
            <Money>
              {moneyByCurrency(totals.purchasedByCurrency, "USD", t)}
            </Money>
          }
          href="/app/finance"
        />
        <Stat
          label={t("ct.finance.paid")}
          value={
            <Money>{moneyByCurrency(totals.paidByCurrency, "USD", t)}</Money>
          }
          href="/app/finance"
        />
        <Stat
          label={t("ct.finance.payable")}
          value={
            <Money>{moneyByCurrency(totals.payableByCurrency, "USD", t)}</Money>
          }
          href="/app/finance"
          tone={hasValue(totals.payableByCurrency) ? "warning" : undefined}
        />
      </div>
    </section>
  );
}

/** Visão comercial por container aberto: vendido × disponível em volume e valor vendido. */
function CommercialCard({
  totals,
  t,
}: {
  totals: TowerTotals;
  t: Awaited<ReturnType<typeof getT>>;
}) {
  return (
    <Card className="mt-4 min-w-0" title={t("ct.commercial.title")}>
      <p className="mb-2 text-xs text-zinc-500">{t("ct.commercial.hint")}</p>
      {totals.commercial.length === 0 ? (
        <Empty>{t("ct.commercial.none")}</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{t("containers.code")}</Th>
              <Th>{t("common.customer")}</Th>
              <Th className="min-w-36">{t("containers.occupancy")}</Th>
              <Th className="text-right">{t("containers.soldPercent")}</Th>
              <Th className="text-right">{t("containers.availablePercent")}</Th>
              <Th className="text-right">{t("containers.soldValue")}</Th>
            </tr>
          </thead>
          <tbody>
            {totals.commercial.map((c) => (
              <tr key={c.id} className={rowClass}>
                <Td className="whitespace-nowrap">
                  <TextLink href={`/app/containers/${c.id}`}>{c.code}</TextLink>
                </Td>
                <Td>{c.customer ?? t("containers.noCustomer")}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <Progress percent={c.occupancyPercent} tone="danger" />
                    <span
                      className={cx(
                        "w-14 shrink-0 text-right text-xs font-semibold tabular-nums",
                        c.occupancyPercent > 100
                          ? "text-red-700"
                          : "text-zinc-700",
                      )}
                    >
                      {percent(c.occupancyPercent, t.intl)}
                    </span>
                  </div>
                </Td>
                <Td className="text-right font-medium tabular-nums text-emerald-700">
                  {percent(c.soldPercent, t.intl)}
                </Td>
                <Td className="text-right tabular-nums">
                  {percent(c.availablePercent, t.intl)}
                </Td>
                <Td className="whitespace-nowrap text-right tabular-nums">
                  {formatMoney(c.soldValue, c.soldCurrency, t)}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}

/** Visão geral em linha de card (coluna da direita): nome e número, de cima a baixo. */
function SideStat({
  label,
  value,
  href,
  tone,
  active,
}: {
  label: string;
  value: number;
  href: string;
  tone?: "danger" | "warning";
  active: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cx(
        "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13px] shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900",
        active
          ? "border-brand-600 bg-white ring-2 ring-brand-600"
          : tone === "danger"
            ? "border-red-200 bg-red-50/60"
            : tone === "warning"
              ? "border-amber-200 bg-amber-50/60"
              : "border-zinc-200/80 bg-white",
      )}
      data-side-stat
    >
      <span className="leading-tight text-zinc-700">{label}</span>
      <span
        className={cx(
          "text-base font-bold tabular-nums",
          value === 0 && "text-zinc-300",
        )}
      >
        {value}
      </span>
    </Link>
  );
}

export async function ControlTower({
  user,
  filter,
  card,
  stage,
  group,
  denied,
}: {
  user: User;
  filter?: string;
  /** Ponto de ação escolhido (?card=…); chave antiga de quadrado também vale. */
  card?: string;
  /** Etapa aberta (?stage=…) e o passo escolhido dentro dela (?group=CHAVE_DO_QUADRADO). */
  stage?: string;
  group?: string;
  /** Tela que o login tentou abrir sem acesso (?denied=…): aviso no início. */
  denied?: string;
}) {
  const t = await getT();
  const wellmix = isWellmix(user);
  const finance = canSeeMoney(user);
  const operations = canOpen(user, "orders");
  const deniedScreen = (SCREENS as readonly string[]).includes(denied ?? "")
    ? (denied as Screen)
    : null;
  const now = new Date();
  // Indicadores prontos (docs/RESUMOS.md): uma linha agregada com os números
  // de cada quadrado, das visões gerais e dos totais; a lista só do escolhido.
  // Sem os resumos em uso, o caminho completo (todas as linhas).
  const kpis = wellmix ? await readTowerKpis(now) : null;
  const full = kpis
    ? null
    : await Promise.all([
        loadControlTower(),
        wellmix ? loadTowerTotals() : Promise.resolve(null),
        wellmix && operations
          ? loadTowerBoard({ finance })
          : Promise.resolve(null),
      ]);
  const totals = kpis ? kpis.totals : full![1];
  const board = kpis
    ? operations
      ? boardFromKpis(kpis, finance)
      : null
    : full![2];
  const bucketCount = (key: keyof TowerData["buckets"]) =>
    kpis ? kpis.buckets[key] : full![0].buckets[key].length;
  const exceptionsCount = kpis ? kpis.exceptions : full![0].exceptions.length;
  // Pedidos em andamento por marco atual (fase 4d): do agregado ou das linhas.
  const milestoneCounts = kpis
    ? kpis.milestones
    : countByMilestone(full![0].buckets.active.map((r) => r.milestone));
  const stages = board ? buildTowerStages(board, now) : null;
  const actionCards = board
    ? actionCardsFor(board, (screen) => canOpen(user, screen))
    : [];

  /* O que foi escolhido: ponto de ação ou passo da etapa. Link antigo
     (?card=CHAVE): ponto de ação do perfil, senão o passo que contém o quadrado. */
  let actionKey: string | null = null;
  let stageKey: string | null = null;
  let groupKey: string | null = null;
  if (isBoardCardKey(card)) {
    if (isActionCardKey(card) && actionCards.some((c) => c.key === card))
      actionKey = card;
    else {
      const found = findGroupOfCard(card);
      if (found) {
        stageKey = found.stage;
        groupKey = found.group;
      }
    }
  }
  const openStage = stages?.find((s) => s.key === (stageKey ?? stage)) ?? null;
  if (openStage) {
    stageKey = openStage.key;
    const wanted = groupKey ?? group;
    groupKey =
      openStage.groups.find((g) => g.key === wanted)?.key ??
      openStage.single ??
      null;
  } else groupKey = null;
  // Uma lista por vez: o ponto de ação tem prioridade sobre o passo.
  if (actionKey) {
    stageKey = null;
    groupKey = null;
  }
  const actionCard = actionKey
    ? (board?.cards.find((c) => c.key === actionKey && !c.href) ?? null)
    : null;
  const groupDef = openStage?.groups.find((g) => g.key === groupKey) ?? null;
  const cards: Array<{
    key: keyof TowerData["buckets"];
    label: string;
    tone?: "danger" | "warning";
  }> = [
    { key: "active", label: t("ct.active") },
    { key: "requestsOpen", label: t("ct.requestsOpen") },
    { key: "waitingSupplier", label: t("ct.waitingSupplier") },
    { key: "waitingCustomer", label: t("ct.waitingCustomer") },
    // Fase 4d: contadas pelo marco atual (src/lib/tower-milestones.ts).
    { key: "preparation", label: t("milestone.bucket.preparation") },
    { key: "inspection", label: t("milestone.bucket.inspection") },
    { key: "shipping", label: t("milestone.bucket.shipping") },
    { key: "customs", label: t("milestone.bucket.customs") },
    { key: "transport", label: t("milestone.bucket.transport") },
    { key: "overdue", label: t("ct.overdue"), tone: "danger" },
    { key: "problems", label: t("ct.problems"), tone: "warning" },
    { key: "closed", label: t("ct.closed") },
  ];
  // Visões gerais: nada escolhido, nenhuma lista (ela aparece ao tocar num
  // quadrado, logo abaixo do grupo dele; tocar de novo fecha).
  const picked = !!(actionCard || groupDef);
  const selected =
    !picked && filter && BUCKETS.includes(filter as keyof TowerData["buckets"])
      ? (filter as keyof TowerData["buckets"])
      : null;
  // Quadrados que abrem um cartão (não uma lista): exceções e visão comercial.
  const extra =
    !picked && (filter === "exceptions" || filter === "commercial")
      ? filter
      : null;

  /* Lista do escolhido: aparece logo abaixo dele. */
  const renderList = (
    rows: TowerRow[],
    codes: Map<string, string>,
    title: string | undefined,
    key: string,
  ) => (
    <div className="mb-4 mt-2 scroll-mt-24" id="tower-list">
      <Card className="min-w-0" title={title}>
        <div data-tower-list={key}>
          {rows.length === 0 ? (
            <Empty>{t("common.none")}</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>#</Th>
                  <Th>{t("tower.col.party")}</Th>
                  <Th>{t("common.product")}</Th>
                  <Th>{t("milestone.current")}</Th>
                  <Th>{t("common.responsible")}</Th>
                  <Th>{t("common.due")}</Th>
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.kind ?? ""}${row.id}`} className={rowClass}>
                    <Td className="whitespace-nowrap">
                      <TextLink href={row.link}>{row.number}</TextLink>
                    </Td>
                    <Td>{row.customer}</Td>
                    <Td>
                      <ItemName
                        name={realName(row.product) ?? "—"}
                        code={codes.get(row.id)}
                      />
                    </Td>
                    <Td className="whitespace-nowrap">
                      {row.kind === "cert" ? (
                        <Badge tone="warning">{t("board.cert")}</Badge>
                      ) : row.statusKey ? (
                        <Badge tone="info">
                          {t(row.statusKey as DictionaryKey)}
                        </Badge>
                      ) : row.cancelled ? (
                        <Badge tone="danger">
                          {t("board.cancelled")}
                          {row.milestone
                            ? ` · ${milestoneTitle(t, row.milestone)}`
                            : row.stageKey
                              ? ` · ${t(`stage.${row.stageKey}`)}`
                              : ""}
                        </Badge>
                      ) : (
                        <Badge
                          tone={stageTone(
                            row.stageKey === "CLOSED"
                              ? "done"
                              : row.blocked
                                ? "blocked"
                                : "active",
                          )}
                        >
                          {row.milestone
                            ? milestoneTitle(t, row.milestone)
                            : row.stageKey
                              ? t(`stage.${row.stageKey}`)
                              : t(`reqStatusLabel.${row.requestStatus!}`)}
                          {row.blocked ? ` · ${t("stageStatus.blocked")}` : ""}
                        </Badge>
                      )}
                      {row.origin === "sankhya" ? (
                        <span
                          className="ml-1.5 text-[11px] font-medium text-zinc-500"
                          title={t("tower.origin.sankhyaHint")}
                          data-origin="sankhya"
                        >
                          {t("tower.origin.sankhya")}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      {/* O Designer da Wellmix com o pedido travado no
                          bolsão (D6b) não é um papel: o nome do "Com quem
                          está". */}
                      {row.responsible === "designer"
                        ? t("turn.name.designer")
                        : row.responsible
                          ? t(`role.${row.responsible}`)
                          : "—"}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span
                        className={cx(
                          row.overdue && "font-semibold text-red-700",
                        )}
                      >
                        {formatDate(row.dueAt, t)}
                      </span>
                    </Td>
                    {/* Conversa daquele pedido/solicitação: sempre na última
                        coluna, presa à direita (P15). */}
                    <ActionsTd>
                      {row.kind === "cert" ||
                      row.kind === "booking" ||
                      row.kind === "supplier_request" ? null : (
                        <ChatOpenButton
                          target={
                            row.kind === "request" ||
                            (!row.kind && row.requestStatus)
                              ? { requestId: row.id }
                              : { orderId: row.id }
                          }
                          label={t("chat.open")}
                        />
                      )}
                    </ActionsTd>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
  const cardTitle = (key: string) => t(`board.card.${key}` as DictionaryKey);
  /* A lista do escolhido: com os indicadores, montada só agora (até
     TOWER_LIST_LIMIT linhas, com o total); sem eles, das linhas já lidas. */
  const cardList = async (key: BoardCardKey) =>
    kpis
      ? towerCardRows(key, finance, now)
      : (() => {
          const rows = board?.cards.find((c) => c.key === key)?.rows ?? [];
          return { rows, total: rows.length };
        })();
  const withMore = async (
    list: { rows: TowerRow[]; total: number },
    title: string | undefined,
    key: string,
  ) => (
    <>
      {renderList(list.rows, await towerRowCodes(list.rows), title, key)}
      {list.total > list.rows.length ? (
        <p className="-mt-2 mb-4 text-xs text-zinc-500" data-tower-list-more>
          {t("ct.list.more", { shown: list.rows.length, total: list.total })}
        </p>
      ) : null}
    </>
  );
  const actionList = actionCard
    ? await withMore(
        await cardList(actionCard.key),
        cardTitle(actionCard.key),
        actionCard.key,
      )
    : null;
  const groupList = groupDef
    ? await withMore(
        await cardList(groupDef.key),
        cardTitle(groupDef.key),
        groupDef.key,
      )
    : null;
  const filterList =
    selected && !picked
      ? await withMore(
          kpis
            ? await towerBucketRows(selected, now)
            : {
                rows: full![0].buckets[selected],
                total: full![0].buckets[selected].length,
              },
          cards.find((c) => c.key === selected)?.label,
          selected,
        )
      : null;
  const exceptions =
    extra === "exceptions"
      ? kpis
        ? await towerExceptionRows(now)
        : full![0].exceptions
      : [];
  return (
    <>
      <PageHeader
        title={t("ct.title")}
        subtitle={t("home.welcome", { name: user.name })}
      />
      {deniedScreen ? (
        <div className="mb-4">
          <Alert tone="warning">
            {t("access.denied", { screen: t(SCREEN_LABEL[deniedScreen]) })}
          </Alert>
        </div>
      ) : null}
      {hasNoFunction(user) ? (
        <div className="mb-4" data-no-function>
          <Alert tone="info">{t("access.noFunction")}</Alert>
        </div>
      ) : null}
      {totals && operations && finance ? (
        <FinanceStrip totals={totals} t={t} />
      ) : null}
      {operations ? (
        /* Esquerda (3/4): o processo por etapa e a lista escolhida. Direita
           (1/4, fixa ao rolar): o que precisa de ação para quem está logado e as
           visões gerais, de cima a baixo. No celular a ação vem primeiro. */
        <div
          className="flex flex-col gap-4 lg:grid lg:grid-cols-4 lg:items-start"
          data-tower-layout
        >
          <aside
            className="contents lg:col-start-4 lg:row-start-1 lg:sticky lg:top-[calc(var(--wm-header)+1rem)] lg:block lg:max-h-[calc(100vh-var(--wm-header)-2rem)] lg:space-y-4 lg:overflow-y-auto lg:px-1 lg:pb-1"
            data-tower-side
          >
            {board ? (
              <div className="order-1 lg:order-none">
                <ActionList
                  cards={actionCards}
                  t={t}
                  selected={actionCard?.key ?? null}
                />
              </div>
            ) : null}
            <section
              aria-label={t("board.general")}
              className="order-3 rounded-xl border border-zinc-200/80 bg-white p-3 shadow-sm lg:order-none"
              data-tower-views
            >
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-600">
                {t("board.general")}
              </h2>
              <div className="space-y-1.5">
                {cards.map((c) => (
                  <SideStat
                    key={c.key}
                    label={c.label}
                    value={bucketCount(c.key)}
                    // Tocar no escolhido fecha a lista.
                    href={c.key === selected ? "/app" : `/app?filter=${c.key}`}
                    tone={bucketCount(c.key) > 0 ? c.tone : undefined}
                    active={c.key === selected}
                  />
                ))}
                {/* Exceções e visão comercial abrem pelo quadrado de cada uma;
                    tocar de novo fecha. */}
                <SideStat
                  label={t("ct.exceptions")}
                  value={exceptionsCount}
                  href={
                    extra === "exceptions" ? "/app" : "/app?filter=exceptions"
                  }
                  tone={exceptionsCount > 0 ? "warning" : undefined}
                  active={extra === "exceptions"}
                />
                {totals && finance ? (
                  <SideStat
                    label={t("ct.commercial.title")}
                    value={totals.commercial.length}
                    href={
                      extra === "commercial" ? "/app" : "/app?filter=commercial"
                    }
                    active={extra === "commercial"}
                  />
                ) : null}
              </div>
            </section>
          </aside>
          <div
            className="order-2 min-w-0 space-y-4 lg:col-span-3 lg:col-start-1 lg:row-start-1 lg:order-none"
            data-tower-main
          >
            {board && stages ? (
              <ProcessBoard
                stages={stages}
                t={t}
                stage={stageKey}
                group={groupKey}
                detail={groupList}
                currency={board.currency}
              />
            ) : null}
            {wellmix ? <MilestonePanel counts={milestoneCounts} t={t} /> : null}
            {actionList}
            {filterList}
            {extra === "exceptions" ? (
              <div data-tower-extra="exceptions">
                <Card className="min-w-0" title={t("ct.exceptions")}>
                  {exceptions.length === 0 ? (
                    <Empty>{t("common.none")}</Empty>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {exceptions.map((e, i) => (
                        <li
                          key={i}
                          className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200/80 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <Badge
                              tone={
                                e.severity === "high" ? "danger" : "warning"
                              }
                            >
                              {t(`ct.exception.${e.kind}`)}
                            </Badge>
                            <p className="mt-1 text-zinc-700">
                              <TextLink
                                href={e.link}
                                className="text-zinc-700 no-underline hover:underline"
                              >
                                {e.detail}
                              </TextLink>
                            </p>
                          </div>
                          <OpenLink href={e.link} label={t("tasks.open")} />
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            ) : null}
            {totals && finance && extra === "commercial" ? (
              <div data-tower-extra="commercial">
                <CommercialCard totals={totals} t={t} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
