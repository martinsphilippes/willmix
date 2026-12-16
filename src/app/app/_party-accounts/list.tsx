import { Suspense } from "react";
import {
  COLUMN_FILTERS,
  NO_MODE,
  TEXT_FILTERS,
  hasColumnFilters,
  matchesColumnFilters,
  readColumnFilters,
} from "./filters";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  customerAccounts,
  sumTotals,
  type AccountSide,
} from "@/lib/services/customer-accounts";
import {
  Alert,
  Badge,
  Button,
  Empty,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Table,
  Td,
  OpenLink,
  TextLink,
  Th,
  cx,
  formatMoney,
  rowClass,
} from "@/components/ui";
import {
  AccountCards,
  IconLink,
  MoneyLines,
  mainCurrency,
} from "@/components/customer-account";
import { SelectAllCheckbox } from "@/components/select-all-checkbox";
import { ChatIcon } from "@/components/chat-open-button";
import { AutoApply } from "@/components/auto-apply";
import { FormUrlSync } from "@/components/form-url-sync";
import { pinnedColumns } from "@/components/pinned-columns";
import { setCustomersActiveAction } from "../actions/customers";
import { accountBase, accountLabels } from "./labels";
import { startConversationAction } from "../actions/messages";
import { canSeeMoney } from "@/lib/auth/function-access";
import { getStore, OPERATION_MODES } from "@/lib/db";
import { ServerPager, SortTh } from "@/components/server-table";
import {
  parseServerPage,
  parseServerSort,
  serverTable,
  type ServerColumn,
} from "@/lib/server-table";
import { CellText } from "@/components/cell-text";

/*
 * Clientes e Fornecedores (Cadastros), a mesma tela dos dois lados (`side`): cartões com a conta de todos os listados (contrato,
 * entregue, antecipado, a receber, recebido), busca, filtro ativo/inativo,
 * operação em lote (ativar, desativar, exportar) e uma linha por cliente com
 * a conta dele e os atalhos: nova solicitação, ficha, cadastro e conversa.
 * Valores só para quem abre Finanças (o mesmo dinheiro daquela tela).
 *
 * Clientes é a página de Cadastros → Clientes (dono, 15/11/2026; antes a
 * lista de clientes ficava em Parceiros, filtro Clientes). Dela vieram o
 * Login de acesso de cada cliente (os logins ativos, com o link para o
 * quadro de acesso do cadastro) e o Importar CSV.
 *
 * Uma informação por coluna (dono, 06/12/2026; docs/FLOW_MENU.md,
 * "Cadastros → Clientes"): Nome | CNPJ/CPF | Cidade | Modalidade | Situação
 * | Logins | Telefone | E-mail | Pedidos | Pedidos em aberto | Solicitações
 * em aberto, "—" no vazio, a caixa e o Nome fixos na rolagem e um filtro por
 * coluna no servidor (como em Parceiros). Sem formulário dentro da tabela: o
 * lote e a conversa vão pelo atributo `form`, porque a tabela fica dentro do
 * formulário dos filtros.
 */

const STATUSES = ["active", "inactive", "all"] as const;
type Status = (typeof STATUSES)[number];
const BATCH_FORM = "customers-batch";
const CHAT_FORM = "customers-chat";
const param = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

const chipClass = (selected: boolean) =>
  cx(
    "rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset transition",
    selected
      ? "bg-brand-600 text-white ring-brand-600"
      : "bg-white text-zinc-700 ring-zinc-200 hover:bg-brand-50 hover:text-brand-800 hover:ring-brand-200",
  );

export async function PartyAccountList({
  side,
  searchParams,
}: {
  side: AccountSide;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "parties");
  const t = await getT();
  const L = accountLabels(t, side);
  const base = accountBase(side);
  const sp = await searchParams;
  const q = (param(sp.q) ?? "").slice(0, 120);
  const status: Status = STATUSES.includes(param(sp.status) as Status)
    ? (param(sp.status) as Status)
    : "active";
  const filters = readColumnFilters((k) => param(sp[k]));
  const hasFilters = hasColumnFilters(filters);
  const money = canSeeMoney(user);
  const customers = side === "customer";
  const [account, logins] = await Promise.all([
    customerAccounts({ q, status }, side),
    // Logins ativos de cada cliente (a coluna leva ao quadro de acesso).
    customers
      ? getStore()
          .list("users", { filter: { role: "customer", active: true } })
          .then((users) => {
            const count = new Map<string, number>();
            for (const u of users)
              if (u.partyId)
                count.set(u.partyId, (count.get(u.partyId) ?? 0) + 1);
            return count;
          })
      : Promise.resolve(new Map<string, number>()),
  ]);
  // Filtros de coluna por cima da busca e da situação; os cartões somam só
  // as linhas que ficaram.
  const rows = hasFilters
    ? account.rows.filter(({ party }) => matchesColumnFilters(party, filters))
    : account.rows;
  const totals = hasFilters
    ? sumTotals(rows.map((r) => r.totals))
    : account.totals;
  const loginsLabel = (partyId: string) =>
    logins.get(partyId)
      ? t("partnerAccess.login.count", { n: logins.get(partyId) ?? 0 })
      : t("partnerAccess.login.create");
  const fallback = mainCurrency(totals);
  const modeText = (mode: string | null | undefined) =>
    mode ? t(`operations.mode.badge.${mode}` as DictionaryKey) : "—";
  const situationText = (active: boolean) =>
    active ? L("active") : L("inactive");

  // Ordem e página no servidor (auditoria de performance, 14/11/2026): com
  // os 26 mil clientes a tela mandava todas as linhas ao navegador (281 MB de
  // HTML medidos com o volume de produção; 54 MB nos fornecedores). Mesmas
  // regras de ordem da TableTools, sobre a lista inteira (src/lib/server-table.ts).
  // A busca continua a de customerAccounts (o campo "q"). Desde 06/12/2026 a
  // ordem é sempre no servidor: a linha dos filtros não cabe na TableTools.
  type Row = (typeof rows)[number];
  const moneyText = (m: Record<string, number>) => {
    const entries = Object.entries(m).filter(([, v]) => v);
    return entries.length
      ? entries.map(([c, v]) => formatMoney(v, c, t)).join(" ")
      : formatMoney(0, fallback, t);
  };
  const columns: ServerColumn<Row>[] = [
    { key: "name", text: ({ party }) => party.name },
    { key: "taxId", text: ({ party }) => party.taxId ?? "—" },
    { key: "city", text: ({ party }) => party.city ?? "—" },
    { key: "mode", text: ({ party }) => modeText(party.operationMode) },
    { key: "status", text: ({ party }) => situationText(party.active) },
    ...(customers
      ? [
          {
            key: "logins",
            text: ({ party }: Row) => String(logins.get(party.id) ?? 0),
          },
        ]
      : []),
    { key: "phone", text: ({ party }) => party.phone ?? "—" },
    { key: "email", text: ({ party }) => party.email ?? "—" },
    { key: "orders", text: ({ orders }) => String(orders) },
    { key: "openOrders", text: ({ openOrders }) => String(openOrders) },
    { key: "openRequests", text: ({ openRequests }) => String(openRequests) },
    ...(money
      ? (
          [
            "contract",
            "delivered",
            "prepaid",
            "receivable",
            "received",
          ] as const
        ).map((key): ServerColumn<Row> => ({
          key,
          text: ({ totals: a }) => moneyText(a[key]),
        }))
      : []),
  ];
  const sort = parseServerSort(param(sp.sort), columns);
  const shown = serverTable(rows, columns, {
    sort,
    page: parseServerPage(param(sp.page)),
    decimalComma: t.locale === "pt",
  });
  const sortValue = sort ? `${sort.desc ? "-" : ""}${sort.key}` : null;
  const query = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string | null> = {
      q: q || null,
      status,
      ...Object.fromEntries(COLUMN_FILTERS.map((k) => [k, filters[k] || null])),
      sort: sortValue,
      ...patch,
    };
    for (const [k, v] of Object.entries(merged))
      if (v && !(k === "status" && v === "active")) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  const sortHref = (value: string | null) =>
    `${base}${query({ sort: value, page: null })}`;
  const pageHref = (page: number) =>
    `${base}${query({ page: page ? String(page + 1) : null })}`;
  // Caixa e Nome fixos na rolagem (src/components/pinned-columns.ts).
  const pin = pinnedColumns(["1rem", "12rem"]);
  /** Cabeçalho que ordena no servidor. */
  const header = (label: string, column: string, className?: string) => (
    <SortTh
      label={label}
      column={column}
      sort={sort}
      href={sortHref}
      t={t}
      className={className}
    />
  );
  const filterTh = "bg-zinc-50/80 px-2 py-1.5 align-top font-normal";
  const by = (col: string) => t("externalTeam.filter.by", { col });
  const textFilter = (key: (typeof TEXT_FILTERS)[number], col: string) => (
    <Input
      dense
      name={key}
      type="search"
      defaultValue={filters[key]}
      placeholder={t("externalTeam.filter.text")}
      aria-label={by(col)}
      className="min-w-28"
      data-customer-filter={key}
    />
  );
  /** Colunas da tabela (caixa, 10 de dados, ações; logins e valores). */
  const columnCount = 12 + (customers ? 1 : 0) + (money ? 5 : 0);
  const back = `${base}${query({})}`;
  const batch = param(sp.batch);
  const error = param(sp.error);
  const dash = <span className="text-zinc-400">—</span>;

  return (
    <>
      <PageHeader
        t={t}
        title={L("title")}
        subtitle={L("subtitle")}
        actions={
          <>
            {side === "supplier" && isWellmix(user) ? (
              <LinkButton href="/app/suppliers/scorecard" data-scorecard-link>
                {t("score.link")}
              </LinkButton>
            ) : null}
            {/* Telas dos logins de cliente (o perfil do papel Cliente), só o
                administrador (docs/EQUIPE_ACESSOS.md, etapa 4). */}
            {customers && isAdmin(user) ? (
              <LinkButton
                href="/app/parties/access?profile=role%3Acustomer"
                data-customers-access
              >
                {t("customers.accessProfile")}
              </LinkButton>
            ) : null}
            {customers ? (
              <LinkButton
                href="/app/import?entity=parties"
                data-customers-import
              >
                {t("parties.import")}
              </LinkButton>
            ) : null}
            <LinkButton
              // Cliente: o cadastro novo em Cadastros → Clientes (etapa 4).
              href={
                customers
                  ? "/app/customers/new"
                  : `/app/parties/new?type=${side}`
              }
              variant="primary"
              data-customers-new
            >
              + {L("new")}
            </LinkButton>
          </>
        }
      />

      {batch !== undefined ? (
        <div className="mb-3">
          <Alert tone="success">
            {L("batch.done", { n: Number(batch) || 0 })}
          </Alert>
        </div>
      ) : error ? (
        <div className="mb-3">
          <Alert tone="danger">
            {error === "invalid_input" ? L("batch.none") : t("common.error")}
          </Alert>
        </div>
      ) : null}

      {money ? (
        <AccountCards totals={totals} t={t} label={L} />
      ) : (
        <p className="mb-3 text-xs text-zinc-500">{L("money.hidden")}</p>
      )}

      {/* Operação em lote e conversa: formulários fora da tabela; as caixas,
          os botões e o ícone da conversa apontam para eles (`form`). */}
      <form
        id={BATCH_FORM}
        action={setCustomersActiveAction}
        className="hidden"
      >
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="type" value={side} />
      </form>
      <form
        id={CHAT_FORM}
        action={startConversationAction}
        className="hidden"
      />

      {/* Busca, situação e filtros de coluna (GET): o resultado fica no
          endereço e se aplica sozinho (AutoApply). */}
      <form method="get" action={base} data-customer-search>
        {sortValue ? (
          <input type="hidden" name="sort" value={sortValue} />
        ) : null}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Input
            name="q"
            defaultValue={q}
            placeholder={L("search")}
            aria-label={L("search")}
            className="w-full max-w-md"
          />
          <Button type="submit" variant="primary">
            {L("search.button")}
          </Button>
          <span className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => (
              <a
                key={s}
                href={`${base}${query({ status: s, page: null })}`}
                aria-current={status === s ? "page" : undefined}
                className={chipClass(status === s)}
              >
                {L(`status.${s}`)}
              </a>
            ))}
          </span>
          {hasFilters ? (
            <a
              href={`${base}${query({
                ...Object.fromEntries(COLUMN_FILTERS.map((k) => [k, null])),
                page: null,
              })}`}
              className="text-sm font-medium text-brand-700 underline"
              data-customer-filters-clear
            >
              {t("externalTeam.clear")}
            </a>
          ) : null}
        </div>

        <div
          className="mb-2 flex flex-wrap items-center justify-end gap-2"
          data-customer-batch
        >
          <span className="mr-auto text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {L("batch.title")}
          </span>
          <Button
            type="submit"
            form={BATCH_FORM}
            name="active"
            value="on"
            variant="secondary"
          >
            {L("batch.activate")}
          </Button>
          <Button
            type="submit"
            form={BATCH_FORM}
            name="active"
            value="off"
            variant="secondary"
          >
            {L("batch.deactivate")}
          </Button>
          <LinkButton
            href={`${base}/export${query({})}`}
            variant="secondary"
            data-customer-export
          >
            {L("batch.exportAll")}
          </LinkButton>
        </div>

        <Table tools={false}>
          <thead>
            <tr>
              <Th className={pin.cell(0, true)} style={pin.style(0)}>
                <div style={pin.box(0)}>
                  <SelectAllCheckbox
                    formId={BATCH_FORM}
                    name="ids"
                    label={L("batch.selectAll")}
                  />
                </div>
              </Th>
              {/* SortTh não leva `style`: o `left` da 2ª coluna fixa vai
                  pela classe (1rem da caixa + o respiro de uma célula). */}
              {header(
                L("col.name"),
                "name",
                cx(pin.cell(1, true), "md:left-[2.25rem]"),
              )}
              {header(L("col.taxId"), "taxId")}
              {header(L("col.city"), "city")}
              {header(L("col.mode"), "mode")}
              {header(L("col.situation"), "status")}
              {customers ? header(L("col.logins"), "logins") : null}
              {header(L("col.phone"), "phone")}
              {header(L("col.email"), "email")}
              {header(L("col.orders"), "orders", "text-right")}
              {header(L("col.openOrders"), "openOrders", "text-right")}
              {header(L("col.openRequests"), "openRequests", "text-right")}
              {money ? (
                <>
                  {header(L("card.contract"), "contract", "text-right")}
                  {header(L("card.delivered"), "delivered", "text-right")}
                  {header(L("card.prepaid"), "prepaid", "text-right")}
                  {header(L("card.receivable"), "receivable", "text-right")}
                  {header(L("card.received"), "received", "text-right")}
                </>
              ) : null}
              <Th className="text-right">{L("col.actions")}</Th>
            </tr>
            <tr data-customer-filters>
              <th
                className={cx(filterTh, pin.cell(0, true))}
                style={pin.style(0)}
              />
              <th
                className={cx(filterTh, pin.cell(1, true))}
                style={pin.style(1)}
              >
                <CellText max="">{textFilter("name", L("col.name"))}</CellText>
              </th>
              <th className={filterTh}>
                <CellText max="">
                  {textFilter("taxId", L("col.taxId"))}
                </CellText>
              </th>
              <th className={filterTh}>
                <CellText max="">{textFilter("city", L("col.city"))}</CellText>
              </th>
              <th className={filterTh}>
                <Select
                  dense
                  name="mode"
                  defaultValue={filters.mode}
                  aria-label={by(L("col.mode"))}
                  className="min-w-28"
                  data-customer-filter="mode"
                >
                  <option value="">{t("externalTeam.filter.all")}</option>
                  {OPERATION_MODES.map((m) => (
                    <option key={m} value={m}>
                      {modeText(m)}
                    </option>
                  ))}
                  <option value={NO_MODE}>{L("filter.noMode")}</option>
                </Select>
              </th>
              <th className={filterTh}>
                {/* A situação é o mesmo filtro das pílulas acima. */}
                <Select
                  key={status}
                  dense
                  name="status"
                  defaultValue={status}
                  aria-label={by(L("col.situation"))}
                  className="min-w-24"
                  data-customer-filter="status"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {L(`status.${s}`)}
                    </option>
                  ))}
                </Select>
              </th>
              {customers ? <th className={filterTh} /> : null}
              <th className={filterTh} />
              <th className={filterTh}>
                <CellText max="">
                  {textFilter("email", L("col.email"))}
                </CellText>
              </th>
              <th
                className={filterTh}
                colSpan={columnCount - 8 - (customers ? 1 : 0)}
              />
            </tr>
          </thead>
          <tbody>
            {shown.rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="p-3">
                  <Empty>{L("empty")}</Empty>
                </td>
              </tr>
            ) : null}
            {shown.rows.map(
              ({ party, orders, openOrders, openRequests, totals: a }) => (
                <tr
                  key={party.id}
                  className={cx(
                    rowClass,
                    pin.row,
                    !party.active && "opacity-60",
                  )}
                  data-customer-row={party.id}
                >
                  <Td className={pin.cell(0)} style={pin.style(0)}>
                    <div style={pin.box(0)}>
                      <input
                        type="checkbox"
                        name="ids"
                        value={party.id}
                        form={BATCH_FORM}
                        aria-label={party.name}
                        className="h-4 w-4 rounded border-zinc-300 text-brand-600 focus:ring-brand-500"
                      />
                    </div>
                  </Td>
                  <Td className={pin.cell(1)} style={pin.style(1)}>
                    <div style={pin.box(1)} className="whitespace-normal">
                      <TextLink
                        href={`${base}/${party.id}`}
                        className="font-medium"
                      >
                        {party.name}
                      </TextLink>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-zinc-700">
                    {party.taxId || dash}
                  </Td>
                  <Td className="whitespace-nowrap text-zinc-700">
                    {party.city || dash}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {party.operationMode ? (
                      <Badge tone="info">{modeText(party.operationMode)}</Badge>
                    ) : (
                      dash
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">
                    <Badge tone={party.active ? "success" : "neutral"}>
                      {situationText(party.active)}
                    </Badge>
                  </Td>
                  {customers ? (
                    <Td className="whitespace-nowrap">
                      {/* Login de acesso (vindo de Parceiros): os logins
                          ativos e o quadro de acesso do cadastro. */}
                      <TextLink
                        href={`/app/customers/${party.id}/edit#access`}
                        title={t("partnerAccess.login.col")}
                      >
                        <span data-party-logins={logins.get(party.id) ?? 0}>
                          {loginsLabel(party.id)}
                        </span>
                      </TextLink>
                    </Td>
                  ) : null}
                  <Td className="whitespace-nowrap text-zinc-700">
                    {party.phone || dash}
                  </Td>
                  <Td className="whitespace-nowrap text-zinc-700">
                    {party.email || dash}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {orders}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {openOrders}
                  </Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {openRequests}
                  </Td>
                  {money ? (
                    <>
                      <Td className="text-right">
                        <MoneyLines
                          money={a.contract}
                          t={t}
                          fallback={fallback}
                        />
                      </Td>
                      <Td className="text-right">
                        <MoneyLines
                          money={a.delivered}
                          t={t}
                          fallback={fallback}
                        />
                      </Td>
                      <Td className="text-right">
                        <MoneyLines
                          money={a.prepaid}
                          t={t}
                          fallback={fallback}
                        />
                      </Td>
                      <Td
                        className={cx(
                          "text-right",
                          Object.values(a.receivable).some((v) => v > 0) &&
                            "font-semibold text-rose-700",
                        )}
                      >
                        <MoneyLines
                          money={a.receivable}
                          t={t}
                          fallback={fallback}
                        />
                      </Td>
                      <Td className="text-right text-emerald-700">
                        <MoneyLines
                          money={a.received}
                          t={t}
                          fallback={fallback}
                        />
                      </Td>
                    </>
                  ) : null}
                  <Td className="whitespace-nowrap text-right">
                    <span className="inline-flex items-center gap-0.5">
                      {side === "customer" ? (
                        <IconLink
                          href={`/app/requests/new?customerId=${encodeURIComponent(party.id)}`}
                          icon="plus"
                          label={L("action.request")}
                        />
                      ) : null}
                      <OpenLink
                        href={`${base}/${party.id}`}
                        label={L("action.view")}
                      />
                      <IconLink
                        href={
                          customers
                            ? `/app/customers/${party.id}/edit`
                            : `/app/parties/${party.id}`
                        }
                        icon="pencil"
                        label={L("action.edit")}
                      />
                      {/* Conversa com a empresa: sempre no fim da linha. */}
                      <button
                        type="submit"
                        form={CHAT_FORM}
                        name="target"
                        value={`party:${party.id}`}
                        aria-label={L("action.chat")}
                        title={L("action.chat")}
                        data-chat-open={`party:${party.id}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition hover:bg-brand-50 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <ChatIcon />
                      </button>
                    </span>
                  </Td>
                </tr>
              ),
            )}
          </tbody>
        </Table>
        <AutoApply />
        <Suspense fallback={null}>
          <FormUrlSync names={["q", ...COLUMN_FILTERS]} />
        </Suspense>
      </form>
      <ServerPager page={shown} href={pageHref} t={t} />
      <p className="mt-2 text-xs text-zinc-500" data-customer-count>
        {L("total", { n: rows.length })}
      </p>
    </>
  );
}
