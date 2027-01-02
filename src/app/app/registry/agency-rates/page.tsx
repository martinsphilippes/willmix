import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import type { AgencyRate } from "@/lib/db";
import {
  AGENCY_RATE_CURRENCIES,
  compareRates,
  minutesPerService,
  scoreAgencies,
} from "@/lib/agency-rates";
import { formatDate } from "@/lib/dates";
import { fxRateOf } from "@/lib/fx-convert";
import {
  agenciesFor,
  listAgencyRates,
  packagingLists,
} from "@/lib/services/agency-rates";
import { getFxRates } from "@/lib/services/fx";
import { getT } from "@/i18n/server";
import { ActionForm } from "@/components/action-form";
import { LinkTabs } from "@/components/link-tabs";
import { SaveBar } from "@/components/save-bar";
import { SubmitButton } from "@/components/submit-button";
import { ItemName } from "@/components/table-parts";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
  cx,
  formatMoney,
} from "@/components/ui";
import { saveAgencyRatesAction } from "../../actions/agency-rates";

const PATH = "/app/registry/agency-rates";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Cadastros → Preços das agências (dono, 30/12/2026; docs/AGENCY_RATES.md):
 * a Situação e o Tipo da embalagem do Sankhya, com o valor e o SLA de cada
 * agência. Só a agência preenche a dela; a Wellmix lê e compara todas, com o melhor
 * valor e o melhor SLA no fim da linha.
 */
export default async function AgencyRatesPage({
  searchParams,
}: PageProps<"/app/registry/agency-rates">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "agencyRates");
  const t = await getT();
  const sp = await searchParams;
  const wellmix = isWellmix(user);
  const [agencies, lists] = await Promise.all([
    agenciesFor(user),
    packagingLists(),
  ]);
  const rates = await listAgencyRates(
    user,
    agencies.map((a) => a.id),
  );
  const filledBy = (id: string) => rates.filter((r) => r.agencyId === id);
  const asked = one(sp.agency);
  // A Wellmix abre na comparação; a agência, na tabela dela.
  const agency =
    agencies.find((a) => a.id === asked) ?? (wellmix ? null : agencies[0]);
  // A inativa só aparece se tem preço preenchido.
  const tabs = agencies.filter(
    (a) => a.active || a.id === agency?.id || filledBy(a.id).length,
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("nav.agencyRates")}
        subtitle={t(wellmix ? "agencyRates.intro" : "agencyRates.introAgency")}
      />
      {one(sp.saved) ? (
        <Alert tone="success">{t("agencyRates.saved")}</Alert>
      ) : null}
      {wellmix || tabs.length > 1 ? (
        <LinkTabs
          label={t("agencyRates.agencies")}
          scroll={false}
          tabs={[
            ...(wellmix
              ? [
                  {
                    id: "compare",
                    href: PATH,
                    active: !agency,
                    label: t("agencyRates.compare"),
                  },
                ]
              : []),
            ...tabs.map((a) => ({
              id: a.id,
              href: `${PATH}?agency=${encodeURIComponent(a.id)}`,
              active: a.id === agency?.id,
              label: a.name,
              count: filledBy(a.id).length || null,
            })),
          ]}
        />
      ) : null}
      {!lists.statuses.length || !lists.types.length ? (
        <Alert tone="warning">
          <span data-agency-rates-waiting="">{t("agencyRates.waiting")}</span>
        </Alert>
      ) : null}
      {agency ? AgencyTable(agency) : wellmix ? await Comparison() : null}
    </div>
  );

  /** A tabela de uma agência: uma Situação por vez, todos os tipos. */
  function AgencyTable(a: { id: string; name: string }) {
    const status =
      lists.statuses.find((s) => s.code === one(sp.status)) ??
      lists.statuses[0];
    if (!status || !lists.types.length) return null;
    const own = filledBy(a.id);
    const rows = own.filter((r) => r.packageStatus === status.code);
    const byType = new Map(rows.map((r) => [r.packageType, r]));
    const decimal = (n: number | null | undefined) =>
      n === null || n === undefined
        ? ""
        : String(n).replace(".", t.locale === "pt" ? "," : ".");
    // A Wellmix só lê: quem preenche é a agência (dono, 02/01/2027).
    const table = (
      <>
        <div className="flex flex-wrap items-end gap-4">
          {wellmix ? null : (
            <div className="w-40">
              <Field label={t("agencyRates.currency")}>
                <Select
                  name="currency"
                  defaultValue={
                    rows.find((r) => r.currency)?.currency ??
                    own.find((r) => r.currency)?.currency ??
                    "BRL"
                  }
                >
                  {AGENCY_RATE_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}
          <p className="max-w-2xl pb-2 text-sm text-zinc-500">
            {t("agencyRates.slaHint")}
          </p>
        </div>
        <Table tools={false}>
          <thead>
            <tr>
              <Th>{t("agencyRates.type")}</Th>
              <Th>{t("agencyRates.price")}</Th>
              <Th>{t("agencyRates.services")}</Th>
              <Th>{t("agencyRates.minutes")}</Th>
            </tr>
          </thead>
          <tbody>
            {lists.types.map((type) => {
              const r = byType.get(type.code);
              const input = (
                name: "price" | "services" | "minutes",
                value: number | null | undefined,
              ) => (
                <Td>
                  {wellmix ? (
                    name === "price" ? (
                      r?.price ? (
                        formatMoney(r.price, r.currency, t.intl)
                      ) : (
                        "—"
                      )
                    ) : (
                      (value ?? "—")
                    )
                  ) : (
                    <Input
                      dense
                      className="w-28"
                      name={`${name}.${type.code}`}
                      inputMode={name === "price" ? "decimal" : "numeric"}
                      defaultValue={decimal(value)}
                      aria-label={`${t(`agencyRates.${name}`)} · ${type.name}`}
                    />
                  )}
                </Td>
              );
              return (
                <tr key={type.code} data-agency-rate={type.code}>
                  <Td>
                    <input type="hidden" name="type" value={type.code} />
                    <ItemName name={type.name} code={type.code} />
                  </Td>
                  {input("price", r?.price)}
                  {input("services", r?.slaServices)}
                  {input("minutes", r?.slaMinutes)}
                </tr>
              );
            })}
          </tbody>
        </Table>
      </>
    );
    return (
      <Card>
        <LinkTabs
          label={t("agencyRates.status")}
          scroll={false}
          tabs={lists.statuses.map((s) => ({
            id: s.code,
            href: `${PATH}?${new URLSearchParams({ agency: a.id, status: s.code })}`,
            active: s.code === status.code,
            label: s.name,
            count: own.filter((r) => r.packageStatus === s.code).length || null,
          }))}
        />
        {wellmix ? (
          <div className="mt-3 space-y-3" data-agency-rates-read={status.code}>
            {table}
          </div>
        ) : (
          <ActionForm
            key={`${a.id}|${status.code}|${rows.map((r) => r.updatedAt).join()}`}
            action={saveAgencyRatesAction}
            errors={{
              invalid_input: t("agencyRates.error.invalid_input"),
              forbidden: t("agencyRates.error.forbidden"),
              schema_outdated: t("agencyRates.error.schema_outdated"),
            }}
            fallbackError={t("agencyRates.error.unexpected")}
            className="mt-3 space-y-3"
            data-agency-rates-form={status.code}
          >
            <input type="hidden" name="agencyId" value={a.id} />
            <input type="hidden" name="packageStatus" value={status.code} />
            {table}
            <SaveBar
              place="card"
              hint={t("agencyRates.saveHint", { status: status.name })}
            >
              <SubmitButton data-agency-rates-save="">
                {t("agencyRates.save")}
              </SubmitButton>
            </SaveBar>
          </ActionForm>
        )}
      </Card>
    );
  }

  /** Todas as agências, lado a lado, e o melhor de cada combinação. */
  async function Comparison() {
    const withRates = agencies.filter((a) => filledBy(a.id).length);
    if (!withRates.length)
      return (
        <Card>
          <Empty>{t("agencyRates.empty")}</Empty>
        </Card>
      );
    const fx = await getFxRates();
    const compared = compareRates(rates, (price, currency) => {
      const rate = fxRateOf(currency, fx.rates);
      return rate === null ? null : price * rate;
    });
    const order = (list: { code: string }[], code: string) => {
      const i = list.findIndex((x) => x.code === code);
      return i < 0 ? list.length : i;
    };
    compared.sort(
      (a, b) =>
        order(lists.statuses, a.packageStatus) -
          order(lists.statuses, b.packageStatus) ||
        order(lists.types, a.packageType) - order(lists.types, b.packageType),
    );
    const score = scoreAgencies(compared);
    const nameOf = new Map(agencies.map((a) => [a.id, a.name]));
    // Saiu da lista do Sankhya: fica o código.
    const label = (list: { code: string; name: string }[], code: string) =>
      list.find((x) => x.code === code)?.name ?? code;
    const money = (r: AgencyRate) => formatMoney(r.price, r.currency, t.intl);
    const number = (n: number) =>
      new Intl.NumberFormat(t.intl, { maximumFractionDigits: 1 }).format(n);
    const sla = (r: AgencyRate) =>
      r.slaServices && r.slaMinutes
        ? t("agencyRates.slaValue", {
            services: number(r.slaServices),
            minutes: number(r.slaMinutes),
          })
        : "—";
    const winners = (list: AgencyRate[]) =>
      list.map((r) => nameOf.get(r.agencyId)).join(", ");
    const foreign = rates.some((r) => r.currency && r.currency !== "BRL");
    return (
      <>
        <Card>
          {foreign ? (
            <p className="mb-3 text-sm text-zinc-500">
              {fx.day
                ? t("agencyRates.fxDay", { day: formatDate(fx.day, t.intl) })
                : t("agencyRates.fxManual")}
            </p>
          ) : null}
          <Table data-agency-rates-compare="">
            <thead>
              <tr>
                <Th>{t("agencyRates.status")}</Th>
                <Th>{t("agencyRates.type")}</Th>
                {withRates.map((a) => (
                  <Th key={a.id}>{a.name}</Th>
                ))}
                <Th>{t("agencyRates.bestPrice")}</Th>
                <Th>{t("agencyRates.bestSla")}</Th>
              </tr>
            </thead>
            <tbody>
              {compared.map((c) => (
                <tr key={c.key} data-agency-rates-row={c.key}>
                  <Td>{label(lists.statuses, c.packageStatus)}</Td>
                  <Td>
                    <ItemName
                      name={label(lists.types, c.packageType)}
                      code={c.packageType}
                    />
                  </Td>
                  {withRates.map((a) => {
                    const r = c.rates.find((x) => x.agencyId === a.id);
                    return (
                      <Td key={a.id}>
                        {r ? (
                          <>
                            <span
                              className={cx(
                                "block",
                                c.bestPrice.includes(r) &&
                                  "font-semibold text-emerald-700",
                              )}
                            >
                              {money(r)}
                            </span>
                            <span
                              className={cx(
                                "block text-xs",
                                c.bestSla.includes(r)
                                  ? "font-semibold text-emerald-700"
                                  : "text-zinc-500",
                              )}
                            >
                              {sla(r)}
                            </span>
                          </>
                        ) : (
                          "—"
                        )}
                      </Td>
                    );
                  })}
                  <Td data-agency-rates-best-price="">
                    {c.bestPrice[0] ? (
                      <>
                        <span className="block font-semibold">
                          {money(c.bestPrice[0])}
                        </span>
                        <span className="block text-xs text-zinc-500">
                          {winners(c.bestPrice)}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td data-agency-rates-best-sla="">
                    {c.bestSla[0] ? (
                      <>
                        <span className="block font-semibold">
                          {t("agencyRates.perService", {
                            n: number(minutesPerService(c.bestSla[0])!),
                          })}
                        </span>
                        <span className="block text-xs text-zinc-500">
                          {winners(c.bestSla)}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <Card title={t("agencyRates.summary")}>
          <p className="mb-3 text-sm text-zinc-500">
            {t("agencyRates.summaryHint")}
          </p>
          <Table dense data-agency-rates-summary="">
            <thead>
              <tr>
                <Th>{t("agencyRates.agency")}</Th>
                <Th>{t("agencyRates.filled")}</Th>
                <Th>{t("agencyRates.winsPrice")}</Th>
                <Th>{t("agencyRates.winsSla")}</Th>
              </tr>
            </thead>
            <tbody>
              {withRates.map((a) => {
                const s = score.get(a.id);
                return (
                  <tr key={a.id}>
                    <Td>
                      <ItemName
                        name={a.name}
                        href={`${PATH}?agency=${encodeURIComponent(a.id)}`}
                      />
                      {a.active ? null : (
                        <Badge>{t("agencyRates.inactive")}</Badge>
                      )}
                    </Td>
                    <Td>{s?.filled ?? 0}</Td>
                    <Td>{s?.bestPrice ?? 0}</Td>
                    <Td>{s?.bestSla ?? 0}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </>
    );
  }
}
