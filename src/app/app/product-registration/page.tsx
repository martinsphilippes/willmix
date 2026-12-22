import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canSeePurchasePrice } from "@/lib/auth/function-access";
import { getT } from "@/i18n/server";
import { productNameText, type Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  registrationInquiryKey,
  registrationNextAction,
  registrationOverview,
  type RegistrationInquiryRow,
  type RegistrationNextAction,
  type RegistrationOverviewRow,
} from "@/lib/services/product-registration";
import type { RegistrationState } from "@/lib/product-registration";
import {
  Badge,
  Card,
  LinkButton,
  OpenLink,
  PageHeader,
  Stat,
  Table,
  Td,
  Th,
  cx,
  formatDate,
  linkClass,
  rowClass,
} from "@/components/ui";
import { HoverZoomPhoto } from "@/components/hover-zoom-photo";
import { pinnedColumns } from "@/components/pinned-columns";
import { CompletionTd } from "../supplier-requests/_components/completion";
import { stepTouchCells, type StepTouchCells } from "@/lib/services/step-touch";
import { StepTouchHeads, StepTouchTds } from "@/components/step-touch-cells";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

/*
 * Nível da consulta (dono, 06/12/2026): lista → consulta → produtos →
 * produto. A lista tem uma linha por consulta (a solicitação de onde os
 * produtos vieram); `?consulta=<chave>` abre os produtos dela, cada um com o
 * cadastro de sempre (`/app/product-registration/<id>`). Uma informação por
 * coluna nas duas tabelas.
 *
 * Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): no
 * menu, logo depois da Consulta. Uma linha por produto aprovado na cotação
 * que veio do book; "A cadastrar" até o produto ter o código do Sankhya.
 *
 * Lista rica (dono, 27/11/2026): os cards do passo (quantos a cadastrar,
 * prontos, esperando a amostra, sem o Sankhya, atrasados e a completude
 * média), o que mais falta preencher e, em cada linha, a foto, o que já
 * temos do item (código da fábrica, variação, quantidade, condições e NCM),
 * a completude do cadastro com os obrigatórios que faltam, quem cuida e o
 * prazo.
 */

const TONE: Record<
  RegistrationState,
  "warning" | "info" | "success" | "neutral"
> = {
  waiting_sample: "neutral",
  to_register: "warning",
  to_send: "info",
  done: "success",
};

export default async function ProductRegistrationPage({
  searchParams,
}: PageProps<"/app/product-registration">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "productRegistration");
  if (!isWellmix(user)) notFound();
  const sp = await searchParams;
  const t = await getT();
  const tab = sp.tab === "done" ? "done" : "open";
  const now = new Date();
  const consulta =
    typeof sp.consulta === "string" && sp.consulta ? sp.consulta : null;
  const { rows, inquiries, inquiry, inquiryCounts, kpis, topMissing, slaDays } =
    await registrationOverview(user, tab, now, { inquiry: consulta });
  // Preço de compra só com "Ver preço de compra" (regra fixa do dono).
  const seesPrice = canSeePurchasePrice(user);
  // 1º acesso e 1º download do passo (dono, 17/12/2026;
  // docs/STEP_TOUCHES.md): passo só da Wellmix, a 1ª vez de qualquer login.
  // Na lista, por consulta (`batchId || id`); nos produtos dela, por produto.
  const touches = await (
    inquiry
      ? stepTouchCells({
          user,
          subject: "supplier_request",
          subjectIds: [
            ...new Set(rows.map((x) => registrationInquiryKey(x.request))),
          ],
          stepIds: ["new-product/registration"],
          keyOf: (x) => x.itemId,
        })
      : stepTouchCells({
          user,
          subject: "supplier_request",
          subjectIds: inquiries.map((q) => q.key),
          stepIds: ["new-product/registration"],
        })
  ).catch(() => null);
  const field = (id: string) =>
    t(`productRegistration.field.${id}` as DictionaryKey);
  const listHref =
    tab === "done"
      ? "/app/product-registration?tab=done"
      : "/app/product-registration";
  const chip = (key: "open" | "done", label: string, count: number) => (
    <Link
      href={
        key === "open"
          ? "/app/product-registration"
          : "/app/product-registration?tab=done"
      }
      className={cx(
        "rounded-full border px-3 py-1 text-xs font-medium",
        tab === key
          ? "border-brand-600 bg-brand-50 text-brand-800"
          : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400",
      )}
      aria-current={tab === key ? "page" : undefined}
      data-registration-tab={key}
    >
      {label} ({count})
    </Link>
  );
  return (
    <div data-product-registration-list>
      <PageHeader
        t={t}
        title={t("productRegistration.title")}
        subtitle={t("productRegistration.subtitle")}
      />
      {isAdmin(user) ? (
        <p className="-mt-2 mb-3 text-xs">
          <Link
            href="/app/product-registration/sankhya"
            className={linkClass}
            data-registration-sankhya-link
          >
            {t("productRegistration.sankhya.title")}
          </Link>
        </p>
      ) : null}
      {/* Os números do passo (sempre os em aberto). */}
      <div
        className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
        data-registration-kpis
      >
        <Stat
          compact
          label={t("productRegistration.kpi.open")}
          value={kpis.open}
        />
        <Stat
          compact
          label={t("productRegistration.kpi.toRegister")}
          value={kpis.toRegister}
          tone={kpis.toRegister ? "warning" : "neutral"}
        />
        <Stat
          compact
          label={t("productRegistration.kpi.waitingSample")}
          value={kpis.waitingSample}
        />
        <Stat
          compact
          label={t("productRegistration.kpi.toSend")}
          value={kpis.toSend}
        />
        <Stat
          compact
          label={t("productRegistration.kpi.late", { days: slaDays })}
          value={kpis.late}
          tone={kpis.late ? "danger" : "neutral"}
        />
        <Stat
          compact
          label={t("productRegistration.kpi.completeness")}
          value={
            <span data-registration-kpi-completeness={kpis.averagePercent}>
              {kpis.averagePercent}%
              <span className="ml-1 text-xs font-normal text-zinc-500">
                {t("productRegistration.kpi.missingRequired", {
                  n: kpis.missingRequired,
                })}
              </span>
            </span>
          }
        />
      </div>
      {topMissing.length ? (
        <div
          className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs"
          data-registration-top-missing
        >
          <span className="font-semibold uppercase tracking-wide text-zinc-500">
            {t("productRegistration.topMissing")}
          </span>
          {topMissing.map((m) => (
            <span
              key={m.id}
              className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-900"
              data-registration-missing-field={m.id}
            >
              {field(m.id)} · {m.n}
            </span>
          ))}
        </div>
      ) : null}
      {inquiry ? (
        <div
          className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
          data-registration-inquiry-head={inquiry.key}
        >
          <Link href={listHref} className={linkClass} data-registration-back>
            {t("productRegistration.inquiry.back")}
          </Link>
          <span className="font-semibold text-zinc-900">
            {t("productRegistration.inquiry.title", {
              number: inquiry.number,
            })}
          </span>
          <span className="text-zinc-700">{inquiry.supplierName ?? "—"}</span>
          <span className="tabular-nums text-zinc-600">
            {t("productRegistration.inquiry.registeredOf", {
              done: inquiry.registered,
              total: inquiry.products,
            })}
          </span>
          <Link
            href={`/app/supplier-requests/${inquiry.requestId}`}
            className={linkClass}
            data-registration-inquiry-link
          >
            {t("productRegistration.inquiry.openInquiry")}
          </Link>
        </div>
      ) : (
        <div className="mb-3 flex flex-wrap gap-2">
          {chip("open", t("productRegistration.tab.open"), inquiryCounts.open)}
          {chip("done", t("productRegistration.tab.done"), inquiryCounts.done)}
        </div>
      )}
      <Card>
        {inquiry ? (
          rows.length ? (
            <ProductTable
              rows={rows}
              seesPrice={seesPrice}
              touches={touches}
              t={t}
            />
          ) : (
            <p
              className="text-sm text-zinc-600"
              data-product-registration-empty
            >
              {t("productRegistration.empty.open")}
            </p>
          )
        ) : inquiries.length ? (
          <InquiryTable
            inquiries={inquiries}
            tab={tab}
            touches={touches}
            t={t}
          />
        ) : (
          <p className="text-sm text-zinc-600" data-product-registration-empty>
            {t(
              tab === "done"
                ? "productRegistration.empty.done"
                : "productRegistration.empty.open",
            )}
          </p>
        )}
      </Card>
    </div>
  );
}

const NEXT_TONE: Record<
  RegistrationNextAction,
  "warning" | "info" | "neutral" | "success"
> = {
  complete: "warning",
  register: "success",
  send: "info",
  wait_sample: "neutral",
};

/** Prazo numa coluna, a situação dele em outra. */
function SlaCells({
  dueAt,
  late,
  waiting,
  t,
}: {
  dueAt: string | null;
  late: boolean;
  waiting: boolean;
  t: Translate;
}) {
  return (
    <>
      <Td className="whitespace-nowrap tabular-nums text-xs">
        {dueAt ? formatDate(dueAt, t) : "—"}
      </Td>
      <Td
        className="whitespace-nowrap text-xs"
        data-registration-sla={dueAt ? (late ? "late" : "ok") : "none"}
      >
        {dueAt ? (
          <Badge tone={late ? "danger" : "success"}>
            {t(
              late
                ? "productRegistration.sla.late"
                : "productRegistration.sla.ok",
            )}
          </Badge>
        ) : waiting ? (
          <span className="text-zinc-500">
            {t("productRegistration.sla.waiting")}
          </span>
        ) : (
          "—"
        )}
      </Td>
    </>
  );
}

/**
 * Para onde a Próxima ação leva (dono, 15/12/2026): o cadastro do produto;
 * no "Completar o cadastro", direto no primeiro obrigatório que falta
 * (`#missing`, lido pelo `RequiredWatcher`). Esperar a amostra não é ação
 * desta tela: fica sem botão.
 */
function nextActionHref(
  kind: RegistrationNextAction | null,
  requestId: string | null,
): string | null {
  if (!kind || !requestId || kind === "wait_sample") return null;
  const base = `/app/product-registration/${requestId}`;
  return kind === "complete" ? `${base}#missing` : base;
}

function NextActionBadge({
  kind,
  n,
  href,
  t,
}: {
  kind: RegistrationNextAction | null;
  n?: number;
  href?: string | null;
  t: Translate;
}) {
  if (!kind) return <>—</>;
  const badge = (
    <Badge tone={NEXT_TONE[kind]}>
      {t(`productRegistration.next.${kind}` as DictionaryKey)}
      {n && n > 1 ? ` (${n})` : ""}
    </Badge>
  );
  if (!href) return <span data-registration-next={kind}>{badge}</span>;
  // Botão de verdade (dono, 15/12/2026: no notebook parecia etiqueta).
  return (
    <LinkButton
      href={href}
      variant={kind === "complete" ? "primary" : "secondary"}
      data-registration-next={kind}
      data-registration-next-link=""
      className="whitespace-nowrap px-2.5 py-1 text-xs"
    >
      {t(`productRegistration.next.${kind}` as DictionaryKey)}
      {n && n > 1 ? ` (${n})` : ""}
      <span aria-hidden="true">→</span>
    </LinkButton>
  );
}

/** A lista do passo: uma linha por consulta (dono, 06/12/2026). */
function InquiryTable({
  inquiries,
  tab,
  touches,
  t,
}: {
  inquiries: RegistrationInquiryRow[];
  tab: "open" | "done";
  /** 1º acesso e 1º download de cada consulta (pela chave dela). */
  touches: Map<string, StepTouchCells> | null;
  t: Translate;
}) {
  const field = (id: string) =>
    t(`productRegistration.field.${id}` as DictionaryKey);
  const pin = pinnedColumns(["5rem", "14rem"]);
  const heads = [
    t("productRegistration.col.quote"),
    t("productRegistration.col.supplier"),
  ];
  return (
    <Table alwaysSearch>
      <thead>
        <tr>
          {heads.map((label, i) => (
            <Th key={label} className={pin.cell(i, true)} style={pin.style(i)}>
              {label}
            </Th>
          ))}
          <Th>{t("productRegistration.col.origin")}</Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.products")}
          </Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.registered")}
          </Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.averageCompleteness")}
          </Th>
          <Th>{t("productRegistration.col.topMissing")}</Th>
          <Th>{t("productRegistration.col.nextAction")}</Th>
          <Th>{t("productRegistration.col.withWhom")}</Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.sla")}
          </Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.slaState")}
          </Th>
          <StepTouchHeads t={t} />
          <ActionsTh label={t("tableParts.actions")} />
        </tr>
      </thead>
      <tbody>
        {inquiries.map((q) => {
          const href = `/app/product-registration?${
            tab === "done" ? "tab=done&" : ""
          }consulta=${encodeURIComponent(q.key)}`;
          return (
            <tr
              key={q.key}
              className={cx(rowClass, pin.row)}
              data-registration-inquiry={q.key}
              data-registration-inquiry-requests={q.requestIds.join(" ")}
            >
              <Td className={pin.cell(0)} style={pin.style(0)}>
                <div style={pin.box(0)} className="tabular-nums">
                  <Link
                    href={href}
                    className={linkClass}
                    data-registration-inquiry-open
                  >
                    {q.number}
                  </Link>
                </div>
              </Td>
              <Td className={pin.cell(1)} style={pin.style(1)}>
                <div style={pin.box(1)} className="whitespace-normal">
                  {q.supplierName ?? "—"}
                </div>
              </Td>
              <Td className="whitespace-nowrap tabular-nums">
                {q.origin === "book" ? (
                  q.bookingLotId && q.lotNumber !== null ? (
                    <Link
                      href={`/app/booking/lots/${q.bookingLotId}`}
                      className={linkClass}
                    >
                      {t("productRegistration.origin.book", {
                        number: q.lotNumber,
                      })}
                    </Link>
                  ) : (
                    "—"
                  )
                ) : (
                  t("productRegistration.origin.quote")
                )}
              </Td>
              <Td
                className="text-right tabular-nums"
                data-registration-inquiry-products={q.products}
              >
                {q.products}
              </Td>
              <Td className="whitespace-nowrap text-right tabular-nums">
                {t("productRegistration.inquiry.registeredOf", {
                  done: q.registered,
                  total: q.products,
                })}
              </Td>
              <CompletionTd c={q.completeness} t={t} />
              <Td className="max-w-56 whitespace-normal text-xs">
                {q.topMissing ? (
                  <span title={String(q.topMissing.n)}>
                    {field(q.topMissing.id)}
                  </span>
                ) : (
                  "—"
                )}
              </Td>
              <Td className="whitespace-nowrap text-xs">
                <NextActionBadge
                  kind={q.nextAction?.kind ?? null}
                  n={q.nextAction?.n}
                  href={nextActionHref(
                    q.nextAction?.kind ?? null,
                    q.nextRequestId,
                  )}
                  t={t}
                />
              </Td>
              <Td className="whitespace-normal text-xs">
                {q.responsible ?? "—"}
              </Td>
              <SlaCells
                dueAt={q.dueAt}
                late={q.late}
                waiting={q.nextAction?.kind === "wait_sample"}
                t={t}
              />
              <StepTouchTds t={t} cells={touches?.get(q.key)} />
              <ActionsTd>
                <OpenLink
                  href={href}
                  label={t("productRegistration.inquiry.open")}
                />
              </ActionsTd>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** Os produtos da consulta, um por linha, uma informação por coluna. */
function ProductTable({
  rows,
  seesPrice,
  touches,
  t,
}: {
  rows: RegistrationOverviewRow[];
  seesPrice: boolean;
  /** 1º acesso e 1º download de cada produto (pelo id da solicitação). */
  touches: Map<string, StepTouchCells> | null;
  t: Translate;
}) {
  const field = (id: string) =>
    t(`productRegistration.field.${id}` as DictionaryKey);
  const n = (v: number, digits = 4) =>
    v.toLocaleString(t.intl, { maximumFractionDigits: digits });
  const pin = pinnedColumns(["3rem", "4rem", "14rem"]);
  // Produto pai (dono, 11/12/2026): quantas variações do mesmo item do book
  // (e da mesma embalagem) a consulta tem; com duas ou mais, o cadastro de
  // qualquer uma abre o do pai.
  const familyKey = (r: RegistrationOverviewRow["request"]) =>
    r.bookingItemId && r.variant?.variation
      ? `${r.bookingItemId}|${r.variant.units ?? 1}`
      : null;
  const familySize = new Map<string, number>();
  for (const row of rows) {
    const k = familyKey(row.request);
    if (k) familySize.set(k, (familySize.get(k) ?? 0) + 1);
  }
  const heads = [
    t("productRegistration.col.photo"),
    t("productRegistration.col.quote"),
    t("productRegistration.col.product"),
  ];
  return (
    /* Buscador em qualquer coluna, sempre à vista (dono, 27/11/2026). */
    <Table alwaysSearch>
      <thead>
        <tr>
          {heads.map((label, i) => (
            <Th key={label} className={pin.cell(i, true)} style={pin.style(i)}>
              {i === 0 ? <span className="sr-only">{label}</span> : label}
            </Th>
          ))}
          <Th>{t("productRegistration.col.factoryCode")}</Th>
          <Th>{t("productRegistration.col.variation")}</Th>
          <Th>{t("productRegistration.col.state")}</Th>
          {/* Logo depois da situação, à vista no notebook (dono, 15/12/2026). */}
          <Th>{t("productRegistration.col.nextAction")}</Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.completeness")}
          </Th>
          <Th>{t("productRegistration.col.missing")}</Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.missingCount")}
          </Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.blankCount")}
          </Th>
          <Th>{t("productRegistration.col.responsible")}</Th>
          <Th>{t("productRegistration.col.role")}</Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.sla")}
          </Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.slaState")}
          </Th>
          <Th>{t("productRegistration.col.supplier")}</Th>
          <Th>{t("productRegistration.col.book")}</Th>
          <Th className="whitespace-nowrap">
            {t("productRegistration.col.quantity")}
          </Th>
          {seesPrice ? (
            <Th className="whitespace-nowrap">
              {t("productRegistration.col.price")}
            </Th>
          ) : null}
          <Th>{t("productRegistration.col.ncm")}</Th>
          <Th>{t("productRegistration.col.code")}</Th>
          <Th>{t("productRegistration.col.saved")}</Th>
          <StepTouchHeads t={t} />
          <ActionsTh label={t("tableParts.actions")} />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const r = row.request;
          const c = row.completeness;
          const href = `/app/product-registration/${r.id}`;
          return (
            <tr
              key={r.id}
              className={cx(rowClass, pin.row)}
              data-registration-row={r.id}
            >
              <Td className={pin.cell(0)} style={pin.style(0)}>
                <div style={pin.box(0)}>
                  <HoverZoomPhoto photoId={row.photoId} />
                </div>
              </Td>
              <Td className={pin.cell(1)} style={pin.style(1)}>
                <div style={pin.box(1)} className="tabular-nums">
                  <Link
                    href={`/app/supplier-requests/${r.id}?view=item`}
                    className={linkClass}
                  >
                    {r.number}
                  </Link>
                </div>
              </Td>
              <Td className={pin.cell(2)} style={pin.style(2)}>
                <div style={pin.box(2)} className="whitespace-normal">
                  <Link
                    href={href}
                    className="line-clamp-2 font-medium text-zinc-900 hover:underline"
                    data-registration-product
                  >
                    {productNameText(t, row.name)}
                  </Link>
                  {/* O código Wellmix embaixo do nome (P17). */}
                  {row.product?.sku ? (
                    <span className="block font-mono text-xs text-zinc-500">
                      {row.product.sku}
                    </span>
                  ) : null}
                </div>
              </Td>
              <Td className="whitespace-nowrap tabular-nums text-xs">
                {row.factoryCode ?? "—"}
              </Td>
              <Td className="whitespace-normal text-xs">
                {row.variation ?? "—"}
                {(familySize.get(familyKey(r) ?? "") ?? 0) > 1 ? (
                  <span
                    className="block text-[11px] text-zinc-500"
                    data-registration-family-size={familySize.get(
                      familyKey(r)!,
                    )}
                  >
                    {t("productRegistration.family.badge", {
                      n: familySize.get(familyKey(r)!)!,
                    })}
                  </span>
                ) : null}
              </Td>
              <Td>
                <span data-registration-state={row.state}>
                  <Badge tone={TONE[row.state]}>
                    {t(`productRegistration.state.${row.state}`)}
                  </Badge>
                </span>
              </Td>
              <Td className="whitespace-nowrap text-xs">
                <NextActionBadge
                  kind={registrationNextAction(row)}
                  href={nextActionHref(registrationNextAction(row), r.id)}
                  t={t}
                />
              </Td>
              <CompletionTd
                c={{ done: c.filled, total: c.total, percent: c.percent }}
                t={t}
              />
              <Td
                className="max-w-56 whitespace-normal text-xs"
                data-registration-missing={c.missingRequired.length}
              >
                {c.missingRequired.length ? (
                  <span className="text-red-700">
                    {c.missingRequired.map(field).join(", ")}
                  </span>
                ) : (
                  <span className="text-emerald-700">
                    {t("productRegistration.requiredOk")}
                  </span>
                )}
              </Td>
              <Td
                className={cx(
                  "text-right tabular-nums",
                  c.missingRequired.length ? "text-red-700" : "",
                )}
              >
                {c.missingRequired.length}
              </Td>
              <Td className="text-right tabular-nums text-zinc-600">
                <span title={c.missing.map(field).join(", ")}>
                  {c.missing.length}
                </span>
              </Td>
              <Td className="whitespace-normal text-xs">
                {row.responsible?.name ?? "—"}
              </Td>
              <Td className="whitespace-nowrap text-xs text-zinc-600">
                {row.responsible
                  ? t(
                      `productRegistration.responsible.${row.responsible.kind}` as DictionaryKey,
                    )
                  : "—"}
              </Td>
              <SlaCells
                dueAt={row.dueAt}
                late={row.late}
                waiting={row.state === "waiting_sample"}
                t={t}
              />
              <Td className="whitespace-normal">{row.supplierName ?? "—"}</Td>
              <Td className="tabular-nums">
                {r.bookingLotId && row.lotNumber !== null ? (
                  <Link
                    href={`/app/booking/lots/${r.bookingLotId}`}
                    className={linkClass}
                  >
                    {row.lotNumber}
                  </Link>
                ) : (
                  "—"
                )}
              </Td>
              <Td className="whitespace-nowrap text-right tabular-nums">
                {row.units > 1
                  ? t("supplierRequests.variant.packs", {
                      n: n(row.quantity, 0),
                    })
                  : t("supplierRequests.detail.pieces", {
                      n: n(row.quantity, 0),
                    })}
              </Td>
              {seesPrice ? (
                <Td className="whitespace-nowrap text-right tabular-nums">
                  {row.price !== null
                    ? `${row.incoterm ?? ""} ${row.currency ?? ""} ${n(row.price)}`.trim()
                    : "—"}
                </Td>
              ) : null}
              <Td className="whitespace-nowrap tabular-nums">
                {row.ncm ?? "—"}
              </Td>
              <Td className="tabular-nums">
                {row.product?.sankhyaCode ?? "—"}
              </Td>
              <Td className="whitespace-nowrap tabular-nums">
                {r.registration?.savedAt
                  ? formatDate(r.registration.savedAt, t)
                  : "—"}
              </Td>
              <StepTouchTds t={t} cells={touches?.get(r.id)} />
              <ActionsTd>
                <OpenLink href={href} label={t("productRegistration.open")} />
              </ActionsTd>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
