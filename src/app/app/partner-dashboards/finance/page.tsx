import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { NOT_NULL } from "@/lib/db/store";
import { brasiliaDay, formatDate, formatDateTime } from "@/lib/dates";
import { orderCode } from "@/lib/order-kind";
import { currentPageSize } from "@/lib/page-size";
import {
  parseServerPage,
  parseServerSort,
  serverTable,
} from "@/lib/server-table";
import {
  DASHBOARD_PARTY_TYPES,
  SERVICE_ROLES,
  serviceRoleOf,
} from "@/lib/partner-roles";
import { fxRateOf } from "@/lib/fx-convert";
import { VIEW_CURRENCIES } from "@/lib/partner-finance";
import { getFxRates } from "@/lib/services/fx";
import { partnerActivity } from "@/lib/services/partner-activity";
import { partnerServiceTotals } from "@/lib/services/partner-services";
import {
  ALL_SUPPLIERS,
  listFinanceSuppliers,
  readFinanceSummary,
  readTitleLoad,
  supplierTitles,
} from "@/lib/services/supplier-titles";
import { findStep, stepLabelKey } from "@/lib/flow";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { ActionError } from "@/components/action-error";
import { dashQuery } from "@/components/dash/dash-query";
import { partyPickerLabels } from "@/components/party-picker-labels";
import { ServerPager, SortTh } from "@/components/server-table";
import { SubmitButton } from "@/components/submit-button";
import { ItemName } from "@/components/table-parts";
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  Input,
  LinkButton,
  PageHeader,
  Table,
  Td,
  Th,
  formatMoney,
} from "@/components/ui";
import { refreshSupplierTitlesAction } from "../../actions/partner-dashboards";
import { FinanceDashboard } from "../_components/finance-dashboard";
import { PartnerSelect } from "../_components/partner-select";
import { dashboardParty, one, readFinanceState } from "../_components/scope";
import { ServicesSection } from "../_components/services-section";
import { dashTexts } from "../_components/texts";
import {
  matchesTitle,
  titleState,
  titlesInView,
} from "../_components/title-rows";

const PATH = "/app/partner-dashboards/finance";
const TONE = {
  paid: "success",
  overdue: "danger",
  due: "info",
  forecast: "warning",
  owed: "neutral",
} as const;

/**
 * Dashboard "Financeiro com a Wellmix" (dono, 30/12/2026;
 * docs/PARTNER_DASHBOARDS.md): a conta corrente, o que há a pagar, o vencido,
 * o previsto e o pago, dos títulos do Sankhya, e o valor dos serviços pela
 * tabela de preços. O fornecedor vê só a empresa dele; a Wellmix (quem abre
 * o financeiro) escolhe uma ou vê todas.
 */
export default async function PartnerFinancePage({
  searchParams,
}: PageProps<"/app/partner-dashboards/finance">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "partnerFinance");
  const sp = await searchParams;
  const { party, choose } = await dashboardParty(user, sp);
  const wellmix = isWellmix(user);
  const t = await getT();
  const texts = dashTexts(t);
  const now = new Date();
  const today = brasiliaDay(now);
  const code = party ? (party.sankhyaCode ?? null) : null;
  const all = !party && wellmix;
  const state = readFinanceState(sp);
  const keep: Record<string, string> =
    choose && party ? { party: party.id } : {};
  const query = dashQuery(state, { period: "12m", metric: "due" }, keep);
  const q = (one(sp.q) ?? "").trim().slice(0, 60);

  const [load, summary, size, fx, facts] = await Promise.all([
    readTitleLoad(),
    code || all ? readFinanceSummary(all ? ALL_SUPPLIERS : code!) : null,
    currentPageSize(),
    getFxRates(),
    partnerActivity(user, (id) =>
      party ? id === party.id : wellmix || ownsParty(user, id),
    ),
  ]);
  // A chave de moeda: só as que têm cotação, com o dia dela à vista.
  const currencies = VIEW_CURRENCIES.flatMap((currency) => {
    const rate = fxRateOf(currency, fx.rates);
    if (!rate) return [];
    const values = {
      unit: t(`pdash.finance.currency.${currency}` as DictionaryKey),
      rate: new Intl.NumberFormat(t.intl, {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 4,
      }).format(rate),
      day: fx.day ? formatDate(fx.day, t.intl) : "",
      source: fx.source
        ? t(`pricing.fx.source.${fx.source}` as DictionaryKey)
        : "",
    };
    const note =
      currency === "BRL"
        ? null
        : t(
            fx.status === "today"
              ? "pdash.finance.fx.today"
              : fx.status === "stale"
                ? "pdash.finance.fx.stale"
                : "pdash.finance.fx.manual",
            values,
          );
    return [{ currency, rate, note }];
  });
  const view =
    currencies.find((c) => c.currency === state.currency) ?? currencies[0]!;
  const inView = (brl: number | null | undefined) =>
    formatMoney(
      brl === null || brl === undefined ? null : brl / view.rate,
      view.currency,
      t.intl,
    );
  const services = await partnerServiceTotals(
    facts.facts,
    party ? [serviceRoleOf(party)] : SERVICE_ROLES,
    today,
    6,
  );
  const error = one(sp.error);
  const errorText = error
    ? (["sankhya_not_configured", "supplier_titles_no_code"] as const).some(
        (k) => k === error,
      )
      ? t(`pdash.error.${error}` as DictionaryKey)
      : t("pdash.error.supplier_titles_failed")
    : null;
  const link = (extra: Record<string, string>) => {
    const params = new URLSearchParams(query);
    for (const [k, v] of Object.entries(extra)) if (v) params.set(k, v);
    const s = params.toString();
    return s ? `${PATH}?${s}#titles` : `${PATH}#titles`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.partnerFinance")}
        subtitle={
          <>
            {t("pdash.finance.question")}
            <span className="block text-xs text-zinc-500" data-dash-fresh="">
              {summary
                ? t("pdash.fresh", {
                    when: formatDateTime(summary.loadedAt, t.intl),
                  })
                : t("pdash.neverLoaded")}
            </span>
          </>
        }
        actions={
          <span className="flex flex-wrap items-center gap-2">
            {wellmix ? (
              <LinkButton
                href="/app/partner-dashboards/prices"
                variant="secondary"
                data-dash-prices=""
              >
                {t("pdash.rates.title")}
              </LinkButton>
            ) : null}
            {wellmix && code ? (
              <form action={refreshSupplierTitlesAction}>
                <input type="hidden" name="party" value={party!.id} />
                <SubmitButton variant="secondary" data-dash-refresh="">
                  {t("pdash.refresh")}
                </SubmitButton>
              </form>
            ) : null}
          </span>
        }
      />
      <ActionError t={t}>{errorText}</ActionError>
      {one(sp.refreshed) ? (
        <Alert tone="success">{t("pdash.refreshed")}</Alert>
      ) : null}
      {wellmix && load?.error ? (
        <Alert tone="danger">
          {t("pdash.loadError", { error: load.error })}
        </Alert>
      ) : null}
      {wellmix && load?.missingColumns?.length ? (
        <Alert tone="warning">
          {t("pdash.missingColumns", {
            columns: load.missingColumns.join(", "),
          })}
        </Alert>
      ) : null}
      {choose ? (
        <div className="flex flex-wrap items-center gap-3">
          <PartnerSelect
            key={party?.id ?? "all"}
            party={party ? { id: party.id, name: party.name } : null}
            types={DASHBOARD_PARTY_TYPES}
            labels={partyPickerLabels(t, wellmix)}
            label={t("pdash.partner")}
          />
          {party ? null : (
            <span className="text-sm text-zinc-500">
              {t("pdash.allPartners")}
            </span>
          )}
        </div>
      ) : null}

      {party && !code ? (
        <Alert tone="info">{t("pdash.noCode")}</Alert>
      ) : summary?.titles ? (
        <FinanceDashboard
          key={party?.id ?? "all"}
          data={summary.data}
          today={today}
          locale={t.intl}
          texts={texts}
          initial={state}
          keep={keep}
          single={!!party}
          fx={currencies}
        />
      ) : all || party ? (
        <Card>
          <Empty>
            {load?.loadedAt ? t("pdash.noTitles") : t("pdash.waitingLoad")}
          </Empty>
        </Card>
      ) : null}

      {code && summary?.titles
        ? await TitlesTable()
        : party
          ? null
          : await SuppliersTable()}

      {services || (wellmix && party) ? (
        <ServicesSection
          data={(services?.totals ?? []).map((c) => ({
            ...c,
            steps: c.steps.map((s) => ({
              ...s,
              label: stepName(s.step),
            })),
          }))}
          unpriced={services?.unpriced ?? 0}
          today={today}
          locale={t.intl}
          texts={texts}
        />
      ) : null}
    </div>
  );

  function stepName(id: string) {
    const [block, key] = id.split("/");
    const step = findStep(block!, key!);
    return step ? t(stepLabelKey(step)) : t("pdash.step.negotiation");
  }

  /** Terceira fase: os títulos por trás da leitura, com a planilha. */
  async function TitlesTable() {
    const rows = titlesInView(await supplierTitles(code!), state, today).filter(
      (x) => matchesTitle(x, q),
    );
    const columns = [
      { key: "title", text: (r: (typeof rows)[number]) => r.nufin },
      {
        key: "due",
        text: (r: (typeof rows)[number]) => r.dueDate ?? "",
      },
      {
        key: "amount",
        text: (r: (typeof rows)[number]) => String(r.amountBrl ?? 0),
      },
      {
        key: "open",
        text: (r: (typeof rows)[number]) => String(r.openBrl ?? 0),
      },
    ];
    const sort = parseServerSort(one(sp.sort), columns);
    const page = serverTable(rows, columns, {
      sort,
      page: parseServerPage(one(sp.pg)),
      size,
      decimalComma: false,
    });
    const nunotas = [
      ...new Set(
        page.rows.flatMap((r) => (r.nunota ? [String(r.nunota)] : [])),
      ),
    ];
    // O pedido do portal de cada NUNOTA da página (só os que o login vê).
    const orders = nunotas.length
      ? await listColumns(
          getStore(),
          "orders",
          ["number", "sankhyaCode", "supplierId", "inspectionPart"],
          { filter: { sankhyaCode: nunotas } },
        )
      : [];
    const orderOf = new Map(
      orders
        .filter((o) => wellmix || ownsParty(user!, o.supplierId))
        .map((o) => [o.sankhyaCode, o]),
    );
    const sortHref = (s: string | null) => link({ q, sort: s ?? "" });
    const th = (column: string, label: string, right = false) => (
      <SortTh
        label={label}
        column={column}
        sort={sort}
        href={sortHref}
        t={t}
        className={right ? "text-right" : undefined}
      />
    );
    return (
      <section id="titles" className="space-y-3" data-dash-phase="3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              {t("pdash.finance.phase3")}
            </h2>
            <p className="text-sm text-zinc-500">
              {t("pdash.finance.phase3Hint", {
                metric: t(`pdash.finance.${state.metric}` as DictionaryKey),
                n: rows.length,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form action={PATH} className="flex items-center gap-2">
              {[...new URLSearchParams(query)].map(([k, v], i) => (
                <input key={i} type="hidden" name={k} value={v} />
              ))}
              <Input
                name="q"
                defaultValue={q}
                placeholder={t("pdash.searchTitles")}
                aria-label={t("pdash.searchTitles")}
                dense
              />
              <Button
                variant="secondary"
                type="submit"
                className="whitespace-nowrap"
              >
                {t("pdash.search")}
              </Button>
            </form>
            <LinkButton
              variant="secondary"
              href={`/app/partner-dashboards/finance/export?${new URLSearchParams(
                [...new URLSearchParams(query), ...(q ? [["q", q]] : [])],
              )}`}
              data-dash-export=""
            >
              {t("pdash.export")}
            </LinkButton>
          </div>
        </div>
        <Card>
          <Table searchable={false} tools={false} data-dash-titles="">
            <thead>
              <tr>
                {th("title", t("pdash.col.title"))}
                <Th>{t("pdash.col.order")}</Th>
                {th("due", t("pdash.col.due"))}
                <Th>{t("pdash.col.state")}</Th>
                {th(
                  "amount",
                  view.currency === "BRL"
                    ? t("pdash.col.amount")
                    : t("pdash.col.amountIn", {
                        currency: t(
                          `pdash.finance.currency.${view.currency}` as DictionaryKey,
                        ),
                      }),
                  true,
                )}
                <Th className="text-right">{t("pdash.col.amountCurrency")}</Th>
                <Th className="text-right">{t("pdash.col.paid")}</Th>
                {th("open", t("pdash.col.open"), true)}
              </tr>
            </thead>
            <tbody>
              {page.rows.map((r) => {
                const order = r.nunota ? orderOf.get(String(r.nunota)) : null;
                const s = titleState(r, today);
                return (
                  <tr key={r.id} data-dash-title={r.nufin}>
                    <Td>
                      <ItemName
                        name={r.document ?? r.nufin}
                        code={`NUFIN ${r.nufin}`}
                      />
                    </Td>
                    <Td>
                      {order ? (
                        <ItemName
                          name={orderCode(order)}
                          href={`/app/orders/${order.id}`}
                          code={`NUNOTA ${r.nunota}`}
                        />
                      ) : (
                        (r.nunota ?? "—")
                      )}
                    </Td>
                    <Td>{formatDate(r.dueDate, t.intl)}</Td>
                    <Td className="whitespace-nowrap">
                      <Badge tone={TONE[s]}>
                        {t(`pdash.flow.${s}` as DictionaryKey)}
                      </Badge>
                    </Td>
                    <Td className="text-right">{inView(r.amountBrl)}</Td>
                    <Td className="text-right">
                      {r.currency && r.currency !== "BRL"
                        ? formatMoney(r.amountCurrency, r.currency, t.intl)
                        : "—"}
                    </Td>
                    <Td className="text-right">{inView(r.paidBrl)}</Td>
                    <Td className="text-right">{inView(r.openBrl)}</Td>
                  </tr>
                );
              })}
              {page.rows.length ? null : (
                <tr>
                  <Td colSpan={8}>
                    <Empty>{t("pdash.noData")}</Empty>
                  </Td>
                </tr>
              )}
            </tbody>
          </Table>
          <ServerPager
            page={page}
            t={t}
            href={(n) =>
              link({
                q,
                sort: one(sp.sort) ?? "",
                pg: n ? String(n + 1) : "",
              })
            }
          />
        </Card>
      </section>
    );
  }

  /** Todos os fornecedores: quem tem mais a receber, com o link para o dele. */
  async function SuppliersTable() {
    let list = await listFinanceSuppliers();
    // Na Visão por perfil, só as empresas do perfil.
    if (!wellmix) {
      const own = await listColumns(getStore(), "parties", ["sankhyaCode"], {
        filter: { id: partyFilter(user!), sankhyaCode: NOT_NULL },
      });
      const codes = new Set(own.map((p) => p.sankhyaCode));
      list = list.filter((s) => codes.has(s.supplierCode));
    }
    if (!list.length) return null;
    type Row = (typeof list)[number];
    const rows = list.sort(
      (a, b) => Math.abs(b.balanceBrl) - Math.abs(a.balanceBrl),
    );
    const money = [
      ["balance", "balanceBrl"],
      ["due", "openBrl"],
      ["overdue", "overdueBrl"],
      ["forecast", "forecastBrl"],
      ["paidYear", "paidYearBrl"],
    ] as const;
    const columns = [
      { key: "name", text: (r: Row) => r.supplierName ?? r.supplierCode },
      ...money.map(([key, field]) => ({
        key,
        text: (r: Row) => String(r[field]),
      })),
    ];
    const sort = parseServerSort(one(sp.sort), columns);
    const page = serverTable(rows, columns, {
      sort,
      page: parseServerPage(one(sp.pg)),
      size,
      decimalComma: false,
    });
    // A empresa no portal, só das linhas da página (para o link).
    const parties = await listColumns(
      getStore(),
      "parties",
      ["name", "sankhyaCode"],
      {
        filter: {
          type: [...DASHBOARD_PARTY_TYPES],
          sankhyaCode: page.rows.map((r) => r.supplierCode),
        },
      },
    );
    const partyOf = new Map(parties.map((p) => [p.sankhyaCode, p]));
    return (
      <section id="titles" className="space-y-3" data-dash-phase="3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">
            {t("pdash.suppliers.title")}
          </h2>
          <p className="text-sm text-zinc-500">{t("pdash.suppliers.hint")}</p>
        </div>
        <Card>
          <Table searchable={false} tools={false} data-dash-suppliers="">
            <thead>
              <tr>
                {["name", ...money.map(([k]) => k)].map((k) => (
                  <SortTh
                    key={k}
                    label={t(`pdash.suppliers.${k}` as DictionaryKey)}
                    column={k}
                    sort={sort}
                    href={(s) => link({ sort: s ?? "" })}
                    t={t}
                    className={k === "name" ? undefined : "text-right"}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {page.rows.map((r) => (
                <tr key={r.supplierCode} data-dash-supplier={r.supplierCode}>
                  <Td>
                    <ItemName
                      name={
                        partyOf.get(r.supplierCode)?.name ??
                        r.supplierName ??
                        r.supplierCode
                      }
                      href={
                        partyOf.has(r.supplierCode)
                          ? `${PATH}?party=${encodeURIComponent(partyOf.get(r.supplierCode)!.id)}${view.currency === "BRL" ? "" : `&c=${view.currency}`}`
                          : null
                      }
                      code={r.supplierCode}
                    />
                  </Td>
                  {money.map(([k, field]) => (
                    <Td key={k} className="text-right">
                      {inView(r[field])}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
          <ServerPager
            page={page}
            t={t}
            href={(n) =>
              link({
                sort: one(sp.sort) ?? "",
                pg: n ? String(n + 1) : "",
              })
            }
          />
        </Card>
      </section>
    );
  }
}
