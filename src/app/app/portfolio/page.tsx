import { ActionError } from "@/components/action-error";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Stat,
  Table,
  Td,
  TextLink,
  Th,
  rowClass,
} from "@/components/ui";
import { orderHeadText } from "@/components/order-standard-cells";
import { CompletionTd, SlaTd } from "@/components/situation-cells";
import { completion } from "@/lib/completion";
import {
  STANDINGS,
  loadPortfolio,
  searchPortfolioCustomers,
  type Standing,
} from "@/lib/services/portfolio";
import { STANDING_TONE, dateBr, portfolioError } from "./_components/shared";
import { StepTouchHeads, StepTouchTds } from "@/components/step-touch-cells";
import { stepTouchCells } from "@/lib/services/step-touch";

/*
 * Carteira e atendimento (dono, 18/11/2026; docs/TRADE_COMERCIAL.md): os
 * clientes acompanhados (num grupo econômico ou com responsável escolhido),
 * os dias sem atendimento confirmado pelos dois lados e a situação pelo
 * prazo único das Configurações. Quem gere a carteira vê todos; os outros, a
 * própria carteira e a da equipe abaixo deles. A busca abre qualquer cliente
 * para registrar um atendimento.
 */

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v.trim().slice(0, 120) : "";

const isStanding = (v: string): v is Standing =>
  (STANDINGS as readonly string[]).includes(v);

function portfolioHref(params: Record<string, string>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/app/portfolio?${qs}` : "/app/portfolio";
}

export default async function PortfolioPage({
  searchParams,
}: PageProps<"/app/portfolio">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "portfolio");
  const t = await getT();
  const sp = await searchParams;
  const owner = one(sp.owner);
  const group = one(sp.group);
  const rawStatus = one(sp.status);
  const status = isStanding(rawStatus) ? rawStatus : undefined;
  const q = one(sp.q);
  const find = one(sp.find);
  const [view, found] = await Promise.all([
    loadPortfolio(user, {
      ownerId: owner || undefined,
      groupId: group || undefined,
      status,
      q: q || undefined,
    }),
    find ? searchPortfolioCustomers(user, find) : Promise.resolve([]),
  ]);
  // 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md).
  const touches = await stepTouchCells({
    user,
    subject: "customer",
    subjectIds: view.rows.map((r) => r.customerId),
    stepIds: ["sales/portfolio"],
  }).catch(() => null);
  const errorText = portfolioError(t, sp.error);
  const filtered = !!(owner || group || status || q);
  const base = { owner, group, q };

  return (
    <>
      <PageHeader
        title={t("portfolio.title")}
        subtitle={t("portfolio.subtitle", { days: view.slaDays })}
        actions={
          <>
            <LinkButton href="/app/portfolio/panel" data-portfolio-panel-link>
              {t("nav.salesPanel")}
            </LinkButton>
            {view.canManage ? (
              <LinkButton
                href="/app/portfolio/groups"
                data-portfolio-groups-link
              >
                {t("portfolio.groups.link")}
              </LinkButton>
            ) : null}
          </>
        }
      />
      {errorText ? (
        <div className="mb-3">
          <ActionError t={t}>{errorText}</ActionError>
        </div>
      ) : null}

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STANDINGS.map((s) => (
          <Stat
            key={s}
            compact
            label={t(`portfolio.status.${s}` as DictionaryKey)}
            value={<span data-portfolio-count={s}>{view.counts[s]}</span>}
            tone={
              s === "overdue" ? "danger" : s === "never" ? "warning" : "neutral"
            }
            active={status === s}
            href={portfolioHref({ ...base, status: status === s ? "" : s })}
          />
        ))}
      </div>

      <form
        action="/app/portfolio"
        className="mb-3 grid gap-2 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] sm:items-end"
        data-portfolio-filters
      >
        <Field label={t("portfolio.filter.owner")}>
          <Select search name="owner" defaultValue={owner}>
            <option value="">{t("portfolio.filter.all")}</option>
            <option value="none">{t("portfolio.owner.none")}</option>
            {view.owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("portfolio.filter.group")}>
          <Select search name="group" defaultValue={group}>
            <option value="">{t("portfolio.filter.all")}</option>
            {view.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("portfolio.filter.status")}>
          <Select name="status" defaultValue={status ?? ""}>
            <option value="">{t("portfolio.filter.all")}</option>
            {STANDINGS.map((s) => (
              <option key={s} value={s}>
                {t(`portfolio.status.${s}` as DictionaryKey)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("portfolio.filter.search")}>
          <Input name="q" defaultValue={q} />
        </Field>
        <Button type="submit" variant="secondary">
          {t("portfolio.filter.apply")}
        </Button>
      </form>

      {view.rows.length ? (
        <Table searchable={false}>
          <thead>
            <tr>
              <Th>{t("portfolio.col.customer")}</Th>
              <Th>{t("portfolio.col.group")}</Th>
              <Th>{t("portfolio.col.owner")}</Th>
              <Th>{t("portfolio.col.ownerSource")}</Th>
              <Th>{t("portfolio.col.last")}</Th>
              <Th className="text-right">{t("portfolio.col.days")}</Th>
              <Th>{t("portfolio.col.lastPurchase")}</Th>
              <Th className="text-right">
                {t("portfolio.col.daysWithoutPurchase")}
              </Th>
              <Th>{t("portfolio.col.status")}</Th>
              <Th>{orderHeadText(t, "sla")}</Th>
              <Th>{orderHeadText(t, "completion")}</Th>
              <Th>{t("portfolio.col.pending")}</Th>
              <StepTouchHeads t={t} />
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr
                key={r.customerId}
                className={rowClass}
                data-portfolio-row={r.customerId}
              >
                <Td>
                  <TextLink href={`/app/portfolio/${r.customerId}`}>
                    {r.name}
                  </TextLink>
                  {r.code ? (
                    <span className="block text-xs text-zinc-500">
                      {r.code}
                    </span>
                  ) : null}
                </Td>
                <Td>{r.groupName ?? "—"}</Td>
                <Td>
                  {r.ownerName ?? (
                    <span className="text-zinc-500">
                      {t("portfolio.owner.none")}
                    </span>
                  )}
                </Td>
                <Td>
                  {r.ownerSource
                    ? t(
                        `portfolio.owner.source.${r.ownerSource}` as DictionaryKey,
                      )
                    : "—"}
                </Td>
                <Td className="whitespace-nowrap">
                  {dateBr(t, r.lastConfirmedAt)}
                </Td>
                <Td className="text-right tabular-nums">{r.days ?? "—"}</Td>
                <Td className="whitespace-nowrap">
                  {r.lastPurchaseDate ? dateBr(t, r.lastPurchaseDate) : "—"}
                </Td>
                <Td className="text-right tabular-nums">
                  {r.lastPurchaseDate ? (r.daysWithoutPurchase ?? "—") : "—"}
                </Td>
                <Td>
                  <span data-portfolio-status={r.status}>
                    <Badge tone={STANDING_TONE[r.status]}>
                      {t(`portfolio.status.${r.status}` as DictionaryKey)}
                    </Badge>
                  </span>
                </Td>
                {/* Prazo do próximo atendimento (Configurações). */}
                <SlaTd t={t} dueAt={r.dueDay} />
                {/* Completude: atendimento registrado e confirmado pelo
                    cliente dentro do prazo. */}
                <CompletionTd
                  t={t}
                  c={completion(
                    r.status === "ok" || r.status === "due_soon"
                      ? 2
                      : r.pending
                        ? 1
                        : 0,
                    2,
                  )}
                />
                <Td>
                  {r.pending ? t("portfolio.pending", { n: r.pending }) : "—"}
                </Td>
                <StepTouchTds t={t} cells={touches?.get(r.customerId)} />
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty>
          {filtered ? t("portfolio.emptyFilter") : t("portfolio.empty")}
        </Empty>
      )}

      <Card className="mt-5" title={t("portfolio.search.title")} dense>
        <form
          action="/app/portfolio#search"
          className="flex flex-wrap items-end gap-2"
          id="search"
          data-portfolio-search
        >
          <div className="min-w-0 flex-1 basis-64">
            <Field label={t("portfolio.search.hint")}>
              <Input name="find" defaultValue={find} minLength={2} required />
            </Field>
          </div>
          <Button type="submit" variant="secondary">
            {t("portfolio.search.submit")}
          </Button>
        </form>
        {find ? (
          found.length ? (
            <ul className="mt-3 divide-y divide-zinc-100" data-portfolio-found>
              {found.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                  data-portfolio-found-row={c.id}
                >
                  <span className="min-w-0">
                    <span className="font-medium text-zinc-900">{c.name}</span>
                    <span className="block text-xs text-zinc-500">
                      {[c.code, c.taxId].filter(Boolean).join(" · ") || "—"}
                    </span>
                  </span>
                  <LinkButton
                    href={`/app/portfolio/${c.id}#register`}
                    className="px-2.5 py-1 text-xs"
                  >
                    {t("portfolio.search.open")}
                  </LinkButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">
              {t("portfolio.search.none")}
            </p>
          )
        ) : null}
      </Card>
    </>
  );
}
