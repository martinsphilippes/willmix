import { SaveBar } from "@/components/save-bar";
import { ActionError } from "@/components/action-error";
import type { ReactNode } from "react";
import { CARTON_WEIGHT_LIMIT_MAX } from "@/lib/carton-weight";
import { redirect } from "next/navigation";
import { QUOTE_SLA_MAX_DAYS, QUOTE_SLA_MIN_DAYS } from "@/lib/sla";
import {
  SUPPLIER_REQUEST_SLA_MAX,
  SUPPLIER_REQUEST_SLA_MIN,
} from "@/lib/supplier-requests";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import {
  getSettings,
  BOOKING_MAX_ITEMS_MAX,
  BOOKING_MAX_ITEMS_MIN,
  DEFAULT_SETTINGS,
  milestoneDueDaysOf,
  type Settings,
} from "@/lib/settings";
import {
  ACTIVITY_DUE_MAX,
  ACTIVITY_DUE_MIN,
  ACTIVITY_KEYS,
  activityDue,
  type ActivityTab,
} from "@/lib/activity-due";
import { MILESTONE_KEYS, milestoneTitle } from "@/lib/milestones";
import { getStore } from "@/lib/db";
import { getFxRates } from "@/lib/services/fx";
import { PricingSettings } from "@/components/pricing-settings";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { SERVER_TABLE_FROM } from "@/lib/server-table";
import { FiscalTableCard, TaxRateFields } from "@/components/fiscal-settings";
import { fiscalStatus } from "@/lib/services/fiscal";
import { formatContainerTypes } from "@/lib/services/containers";
import { aiStatus } from "@/lib/integrations/ai";
import { getT } from "@/i18n/server";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { CurrencySelect } from "@/components/currency-select";
import { TabBar, TabInvalidOpener } from "@/components/tab-panels";
import { FormDoneSignal, SubmitButton } from "@/components/submit-button";
import { saveSettingsAction } from "../actions";
import { ensureDemoAccountsAction } from "../actions/demo";
import { demoAccountsEnabled } from "@/lib/demo";
import {
  DEMO_PARTIES,
  DEMO_PASSWORD,
  DEMO_USERS,
  existingDemoAccounts,
} from "@/lib/seed";
import { testAiAction } from "../actions/vision";
import { aiErrorText } from "@/i18n/ai-error";
import { emailSettingsView } from "@/lib/services/email-notices";
import { EmailNoticesGroup, EmailTestCard } from "./_components/email-notices";
import { formatDateTime } from "@/lib/dates";

/**
 * Caixa de seleção com valor "false" de reserva: o checkbox marcado vem primeiro
 * no FormData ("on"); desmarcado, só o hidden ("false") é enviado. Assim a
 * coerção automática de saveSettingsAction grava true/false sem mudar a ação.
 */
function Checkbox({
  name,
  label,
  checked,
  hint,
}: {
  name: string;
  label: string;
  checked: boolean;
  hint: string;
}) {
  return (
    <label className="flex min-w-0 items-start gap-2.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-2 shadow-sm">
      <input
        type="checkbox"
        name={name}
        value="on"
        defaultChecked={checked}
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
      />
      <input type="hidden" name={name} value="false" />
      <span className="min-w-0">
        <span className="block text-[13px] font-medium leading-5 text-zinc-800">
          {label}
        </span>
        <span className="block text-xs text-zinc-500">{hint}</span>
      </span>
    </label>
  );
}

/**
 * Grupo de campos do mesmo assunto dentro de uma aba: um quadro com o
 * subtítulo curto. O quadro é o @container das grades de campos curtos.
 */
function Group({
  title,
  hint,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card title={title} className="@container">
      <div className="space-y-3">
        {hint ? (
          <p className="-mt-1 text-xs leading-relaxed text-zinc-500">{hint}</p>
        ) : null}
        {children}
      </div>
    </Card>
  );
}

/** Grade dos campos curtos de um grupo. */
const grid = "field-grid @sm:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4";

/**
 * Prazo de cada atividade do assunto da aba (dono, 24/12/2026;
 * docs/SLA_PANEL.md). Vazio volta ao padrão mostrado no campo.
 */
function ActivityDueGroup({
  t,
  tab,
  s,
}: {
  t: Translate;
  tab: ActivityTab;
  s: Settings;
}) {
  return (
    <Group
      title={t("settings.activityDue.title")}
      hint={t("settings.activityDue.hint")}
    >
      <div className={grid} data-activity-due={tab}>
        {ACTIVITY_KEYS.filter((k) => activityDue(k).tab === tab).map((k) => {
          const { label, business, days } = activityDue(k);
          return (
            <Field
              key={k}
              label={
                business
                  ? t("settings.activityDue.business", { label: t(label) })
                  : t(label)
              }
            >
              <Input
                name={`activityDueDays.${k}`}
                type="number"
                min={ACTIVITY_DUE_MIN}
                max={ACTIVITY_DUE_MAX}
                step={1}
                placeholder={String(days)}
                defaultValue={s.activityDueDays?.[k] ?? ""}
              />
            </Field>
          );
        })}
      </div>
    </Group>
  );
}

/** Prazos em dias dos passos do pedido de compra (todos de 1 a 365). */
type PurchaseDaysField =
  | "purchaseRegistrationSlaDays"
  | "purchaseArtSlaDays"
  | "purchaseArtReviewSlaDays"
  | "purchaseDieCutSlaDays"
  | "purchaseCertSlaDays"
  | "purchaseArtFinalSlaDays"
  | "purchaseSignatureSlaDays"
  | "purchaseDownPaymentSlaDays"
  | "purchaseInspectionMediaSlaDays"
  | "purchaseInspectionReviewSlaDays"
  | "purchaseInspectionMaxAttempts"
  | "urgentSampleEtdDays"
  | "freightTransitDays"
  | "freightReadyDays"
  | "deliveryDeadlineDays"
  | "etaMarginDays"
  | "roundStartSlackDays"
  | "freightSlackDays"
  | "freightAdvanceWindowDays"
  | "freightAdvanceEtdDays"
  | "freightAdvanceAnswerDays"
  | "freightBookingAnswerDays";

/** Id do formulário único das Configurações (todas as abas). */
const FORM_ID = "settings-form";

/**
 * Decisões em aberto parametrizadas (docs/OPEN_DECISIONS.md). Só admin.
 *
 * Em abas por assunto (dono, 02/12/2026; docs/SETTINGS.md): o mesmo
 * `TabBar` da ficha do produto. O formulário continua um só e todos os
 * campos ficam na página (a aba escondida também é enviada), então a
 * gravação (`saveSettingsAction`) não mudou. O que tem formulário próprio
 * (tabela fiscal, teste da IA, contas de demonstração) fica num painel da
 * mesma aba, fora do formulário.
 */
export default async function SettingsPage({
  searchParams,
}: PageProps<"/app/settings">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "settings");
  const {
    ok,
    error,
    aiTest,
    aiModel,
    aiCode,
    fiscal,
    fiscalSync,
    demo,
    demoFailed,
  } = await searchParams;
  const t = await getT();
  const store = getStore();
  const [s, lineRows, customerCount, fx, fiscalInfo, carrierRows, emailView] =
    await Promise.all([
      getSettings(),
      store.list("product_lines", { orderBy: "name" }),
      store.count
        ? store.count("parties", { type: "customer" })
        : Promise.resolve(0),
      getFxRates(),
      fiscalStatus(),
      // Transportadora padrão (dono, 07/12/2026): só as Transportadoras.
      listColumns(store, "parties", ["name"], {
        filter: { type: "carrier", active: true },
        orderBy: "name",
      }),
      // E-mail dos avisos (dono, 21/12/2026, D11): só o administrador; a
      // senha nunca vem (só quando foi gravada).
      user.role === "admin" ? emailSettingsView() : Promise.resolve(null),
    ]);
  const { logisticsAgents } = await import("@/lib/services/freight-booking");
  const freightAgents = await logisticsAgents();
  const carrierNames = [...new Set(carrierRows.map((c) => c.name))];
  const carrierOptions = (current: string) =>
    current && !carrierNames.includes(current)
      ? [current, ...carrierNames]
      : carrierNames;
  // Margem por cliente (auditoria de performance, 14/11/2026): com o cadastro
  // grande, só os clientes que têm margem própria (a busca inclui outro); a
  // lista com um campo por cliente fazia a tela sair com 62 MB (26 mil).
  const fewCustomers = customerCount > SERVER_TABLE_FROM;
  const customerRows = fewCustomers
    ? (await listByIds(store, "parties", Object.keys(s.marginByCustomer)))
        .filter((p) => p.type === "customer")
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    : await store.list("parties", {
        filter: { type: "customer" },
        orderBy: "name",
      });
  // "?fiscal=tec-10412-3": planilha carregada (tabela, NCMs, alíquotas alteradas).
  const fiscalMatch =
    typeof fiscal === "string" ? /^(tec|tipi)-(\d+)-(\d+)$/.exec(fiscal) : null;
  const fiscalNotice = fiscalMatch
    ? t("fiscal.table.uploaded", {
        kind: fiscalMatch[1].toUpperCase(),
        count: Number(fiscalMatch[2]).toLocaleString(t.intl),
        changed: fiscalMatch[3],
      })
    : fiscalSync === "ok"
      ? t("fiscal.table.synced.ok")
      : fiscalSync === "partial"
        ? t("fiscal.table.synced.partial")
        : null;
  const fiscalNotices = fiscalNotice;
  const lines = lineRows.map((l) => ({ id: l.id, name: l.name }));
  const customers = customerRows.map((c) => ({ id: c.id, name: c.name }));
  const errorKey =
    `settings.error.${typeof error === "string" ? error : ""}` as DictionaryKey;
  /* Visão de Produto: códigos novos (invalid_ai_mode, invalid_currency) em operations.error.*; o padrão settings.error.* continua primeiro. */
  const operationsErrorKey =
    `operations.error.${typeof error === "string" ? error : ""}` as DictionaryKey;
  const errorText =
    typeof error === "string" && error && t(errorKey) !== errorKey
      ? t(errorKey)
      : typeof error === "string" &&
          error &&
          t(operationsErrorKey) !== operationsErrorKey
        ? t(operationsErrorKey)
        : t("common.error");
  /* Modo efetivo da IA (api/mock/manual): diz se a chave está no ambiente sem nunca exibi-la. */
  const ai = aiStatus(s);
  // Só diz se a chave existe (nunca o valor).
  const openaiKey = !!process.env.OPENAI_API_KEY?.trim();
  const aiEffective = ai.mode;
  const aiEffectiveKey = (
    ai.provider
      ? `operations.settings.effective.${ai.provider}`
      : `operations.settings.effective.${aiEffective}`
  ) as DictionaryKey;
  const aiTestText =
    typeof aiTest === "string" && aiTest
      ? t(`operations.ai.test.${aiTest}` as DictionaryKey, {
          model: typeof aiModel === "string" ? aiModel : "",
          code:
            aiErrorText(t, typeof aiCode === "string" ? aiCode : "") ??
            (typeof aiCode === "string" ? aiCode : ""),
        })
      : null;
  const aiEffectiveTone =
    aiEffective === "api"
      ? "success"
      : aiEffective === "mock"
        ? "warning"
        : "neutral";
  /* Contas de demonstração: quais existem no banco e o que a última criação deu. */
  const showDemo = demoAccountsEnabled();
  const demoExisting = showDemo ? await existingDemoAccounts() : new Set();
  const demoMissing = showDemo
    ? DEMO_USERS.filter((u) => !demoExisting.has(u.email))
    : [];
  const demoCreated = typeof demo === "string" ? Number(demo) : null;
  // Só e-mails de demonstração conhecidos e motivos com texto traduzido: a
  // URL não vira um canal de texto livre na tela do admin.
  const demoEmails = new Set([
    ...DEMO_USERS.map((u) => u.email),
    ...DEMO_PARTIES.map((p) => p.email),
  ]);
  const demoFailures =
    typeof demoFailed === "string" && demoFailed
      ? demoFailed.split(",").flatMap((item) => {
          const [email, reason, ...rest] = item.split(":");
          if (
            !demoEmails.has(email) ||
            !/^[a-z][a-z0-9_]{1,59}$/.test(reason ?? "")
          )
            return [];
          const key = `settings.demo.reason.${reason}` as DictionaryKey;
          if (t(key) === key) return [];
          // Detalhe técnico (onde e qual erro), só códigos: parties.type:document_invalid_structure.
          const detail = rest.join(":");
          const technical =
            /^[a-z_]{1,30}(\.[A-Za-z0-9_]{1,60})?(:[a-z_]{1,60})?$/.test(detail)
              ? ` ${t("settings.demo.detail", { detail })}`
              : "";
          return [`${email}: ${t(key)}${technical}`];
        })
      : [];

  /* Grades de campos curtos, pela largura do quadro (@container do Group). */
  /* `field-grid` (globals.css): as caixas de uma linha começam na mesma
     altura, com rótulo de uma ou duas linhas e com ou sem dica. */
  const grid2 = "field-grid @2xl:grid-cols-2";
  const checks = "grid gap-2 @2xl:grid-cols-2";
  const yesNo = (
    <>
      <option value="true">{t("common.yes")}</option>
      <option value="false">{t("common.no")}</option>
    </>
  );
  /** Prazo em dias (1 a 365) dos passos do pedido de compra. */
  const days = (name: PurchaseDaysField, label: string) => (
    <Field label={label}>
      <Input
        name={name}
        type="number"
        min={1}
        max={365}
        step="1"
        required
        defaultValue={s[name]}
      />
    </Field>
  );

  return (
    <>
      <PageHeader
        title={t("settings.title")}
        actions={
          /* Go-live gradual (docs/GO_LIVE.md): as áreas liberadas nesta
             fase; também na aba Acesso e manutenção. Formas de pagamento
             virou item de Cadastros e o Sankhya, item próprio do menu
             (dono, 02/12/2026; docs/SETTINGS.md). */
          user.role === "admin" ? (
            <>
              <LinkButton
                href="/app/settings/suggestions"
                variant="secondary"
                data-settings-suggestions
              >
                {t("suggestions.title")}
              </LinkButton>
              <LinkButton
                href="/app/settings/test-seed"
                variant="secondary"
                data-settings-test-seed
              >
                {t("testSeed.link")}
              </LinkButton>
              <LinkButton
                href="/app/settings/phase"
                variant="secondary"
                data-settings-phase
              >
                {t("rollout.link")}
              </LinkButton>
            </>
          ) : null
        }
      />
      {/* Avisos acima das abas: valem para o formulário inteiro. */}
      {ok ? <Alert tone="success">{t("settings.saved")}</Alert> : null}
      {error ? <ActionError t={t}>{errorText}</ActionError> : null}
      <TabBar
        ariaLabel={t("settingsTabs.label")}
        storageKey="settings"
        tabs={[
          { id: "book", label: t("settingsTabs.tab.book") },
          { id: "vendas", label: t("settingsTabs.tab.sales") },
          { id: "pedido", label: t("settingsTabs.tab.order") },
          { id: "entrega", label: t("settingsTabs.tab.delivery") },
          { id: "precos", label: t("settingsTabs.tab.pricing") },
          { id: "ia", label: t("settingsTabs.tab.ai") },
          { id: "acesso", label: t("settingsTabs.tab.access") },
        ]}
      />
      {/* Campo inválido numa aba escondida: abre a aba para o aviso aparecer. */}
      <TabInvalidOpener formId={FORM_ID} />
      <form
        id={FORM_ID}
        action={saveSettingsAction}
        className="mt-4"
        data-settings-form
      >
        {/* Prazo de cada atividade: um grupo no fim de cada aba do assunto. */}
        <input type="hidden" name="activityDueDays.__form" value="1" />
        {/* ---- Book e consulta ---- */}
        <div data-tab-panel="book" className="space-y-4">
          <Group title={t("settingsTabs.group.book")}>
            <div className={grid}>
              <Field
                label={t("gpBook.settings.sla")}
                hint={t("gpBook.settings.slaHint")}
              >
                <Input
                  name="bookingInviteSlaDays"
                  type="number"
                  min={1}
                  max={30}
                  step="1"
                  required
                  defaultValue={s.bookingInviteSlaDays}
                  data-setting-booking-invite-sla
                />
              </Field>
              <Field
                label={t("bookWork.settings.workOnLot")}
                hint={t("bookWork.settings.workOnLotHint")}
              >
                <Select
                  name="bookingWorkOnLot"
                  defaultValue={String(s.bookingWorkOnLot)}
                  data-setting-booking-work-on-lot
                >
                  {yesNo}
                </Select>
              </Field>
              <Field
                label={t("bookingLots.settings.videoRequired")}
                hint={
                  s.bookVideoRequired && s.bookVideoRequiredSince
                    ? `${t("bookingLots.settings.videoRequiredHint")} ${t(
                        "bookingLots.settings.videoRequiredSince",
                        {
                          date: formatDateTime(s.bookVideoRequiredSince, t),
                        },
                      )}`
                    : t("bookingLots.settings.videoRequiredHint")
                }
              >
                <Select
                  name="bookVideoRequired"
                  defaultValue={String(s.bookVideoRequired)}
                  data-setting-book-video-required
                >
                  {yesNo}
                </Select>
              </Field>
              <Field
                label={t("videoWatch.settings.idle")}
                hint={t("videoWatch.settings.idleHint")}
              >
                <Input
                  name="videoWatchIdleSeconds"
                  type="number"
                  min={5}
                  max={600}
                  step="1"
                  required
                  defaultValue={s.videoWatchIdleSeconds}
                  data-setting-video-watch-idle
                />
              </Field>
              <Field
                label={t("bookWork.settings.sla")}
                hint={t("bookWork.settings.slaHint")}
              >
                <Input
                  name="bookingLockSlaHours"
                  type="number"
                  min={0.25}
                  max={240}
                  step="0.25"
                  required
                  defaultValue={s.bookingLockSlaHours}
                  data-setting-booking-lock-sla
                />
              </Field>
              {/* Trava da Pre-order no Cadastrar produto (dono, 16/12/2026). */}
              <Field
                label={t("registrationLock.settings.sla")}
                hint={t("registrationLock.settings.slaHint")}
              >
                <Input
                  name="registrationLockSlaHours"
                  type="number"
                  min={0.25}
                  max={240}
                  step="0.25"
                  required
                  defaultValue={s.registrationLockSlaHours}
                  data-setting-registration-lock-sla
                />
              </Field>
              <Field
                label={t("bookWork.settings.maxItems")}
                hint={t("bookWork.settings.maxItemsHint", {
                  min: BOOKING_MAX_ITEMS_MIN,
                  max: BOOKING_MAX_ITEMS_MAX,
                })}
              >
                <Input
                  name="bookingMaxItems"
                  type="number"
                  min={BOOKING_MAX_ITEMS_MIN}
                  max={BOOKING_MAX_ITEMS_MAX}
                  step="1"
                  required
                  defaultValue={s.bookingMaxItems}
                  data-setting-booking-max-items
                />
              </Field>
              <Field
                label={t("packing.weight.setting.limit")}
                hint={t("packing.weight.setting.limitHint")}
              >
                <Input
                  name="cartonWeightLimitKg"
                  type="number"
                  min={0.001}
                  max={CARTON_WEIGHT_LIMIT_MAX}
                  step="any"
                  defaultValue={s.cartonWeightLimitKg ?? ""}
                  data-setting-carton-weight-limit
                />
              </Field>
              <Field
                label={t("packing.weight.setting.mode")}
                hint={t("packing.weight.setting.modeHint")}
              >
                <Select
                  name="cartonWeightLimitMode"
                  defaultValue={s.cartonWeightLimitMode}
                  data-setting-carton-weight-mode
                >
                  <option value="alert">
                    {t("packing.weight.setting.mode.alert")}
                  </option>
                  <option value="block">
                    {t("packing.weight.setting.mode.block")}
                  </option>
                </Select>
              </Field>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.inquiry")}>
            <div className={grid}>
              <Field
                label={t("supplierRequests.sla.settingLabel")}
                hint={t("supplierRequests.sla.settingHint")}
              >
                <Input
                  name="supplierRequestSlaMinutes"
                  type="number"
                  min={SUPPLIER_REQUEST_SLA_MIN}
                  max={SUPPLIER_REQUEST_SLA_MAX}
                  step="1"
                  required
                  defaultValue={s.supplierRequestSlaMinutes}
                  data-setting-supplier-request-sla
                />
              </Field>
              <Field
                label={t("sampling.settings.sla")}
                hint={t("sampling.settings.slaHint")}
              >
                <Input
                  name="samplingSlaDays"
                  type="number"
                  min={1}
                  max={30}
                  step="1"
                  required
                  defaultValue={s.samplingSlaDays}
                  data-setting-sampling-sla
                />
              </Field>
              {days(
                "purchaseRegistrationSlaDays",
                t("purchaseSequence.settings.registrationDays"),
              )}
              <Field
                label={t("supplierPrimacy.settings.label")}
                hint={t("supplierPrimacy.settings.hint")}
              >
                <Select
                  name="autoSupplierLogin"
                  defaultValue={String(s.autoSupplierLogin)}
                  data-setting-auto-supplier-login
                >
                  {yesNo}
                </Select>
              </Field>
            </div>
          </Group>
          <ActivityDueGroup t={t} tab="book" s={s} />
        </div>

        {/* ---- Encomendas e vendas ---- */}
        <div data-tab-panel="vendas" hidden className="space-y-4">
          <Group title={t("settingsTabs.group.demands")}>
            <div className={grid}>
              <Field label={t("settings.label.customerCanCreateRequest")}>
                <Select
                  name="customerCanCreateRequest"
                  defaultValue={String(s.customerCanCreateRequest)}
                >
                  {yesNo}
                </Select>
              </Field>
              {/* SLA de resposta da encomenda: prazo de toda nova solicitação. */}
              <Field
                label={t("sla.settings.title")}
                hint={
                  <>
                    <span className="font-medium">
                      {t("sla.settings.days")}
                    </span>
                    {" · "}
                    {t("sla.settings.hint")}
                  </>
                }
              >
                <Input
                  name="quoteSlaBusinessDays"
                  type="number"
                  min={QUOTE_SLA_MIN_DAYS}
                  max={QUOTE_SLA_MAX_DAYS}
                  step="1"
                  required
                  defaultValue={s.quoteSlaBusinessDays}
                />
              </Field>
              {/* Lembretes da confirmação do cliente (dono, 22/11/2026). */}
              <Field
                label={t("confirmReminder.settings.label")}
                hint={t("confirmReminder.settings.hint")}
              >
                <Input
                  name="customerConfirmReminderMax"
                  type="number"
                  min={0}
                  max={10}
                  step={1}
                  required
                  defaultValue={s.customerConfirmReminderMax}
                  data-setting-confirm-reminders
                />
              </Field>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.purchaseQuote")}>
            <div className={grid}>
              <Field
                label={t("quote.settings.hours")}
                hint={t("quote.settings.hoursHint")}
              >
                <Input
                  name="purchaseQuoteHours"
                  type="number"
                  min={0.01}
                  max={240}
                  step="any"
                  required
                  defaultValue={s.purchaseQuoteHours}
                  data-setting-purchase-quote-hours
                />
              </Field>
              {/* Encomenda vira cotação sozinha (dono, 22/11/2026). */}
              <Field
                label={t("autoQuote.settings.label")}
                hint={t("autoQuote.settings.hint")}
              >
                <Select
                  name="autoQuoteOrders"
                  defaultValue={String(s.autoQuoteOrders)}
                  data-setting-auto-quote
                >
                  {yesNo}
                </Select>
              </Field>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.sale")}>
            <div className={grid}>
              <Field
                label={t("settings.label.deliveryFreightDefaultBrl")}
                hint={t("settings.hint.deliveryFreightDefaultBrl")}
              >
                <Input
                  name="deliveryFreightDefaultBrl"
                  inputMode="decimal"
                  defaultValue={s.deliveryFreightDefaultBrl ?? ""}
                  data-settings-delivery-freight
                />
              </Field>
              <Field label={t("settings.label.salesTop")}>
                <Input
                  name="salesTop"
                  inputMode="numeric"
                  defaultValue={s.salesTop ?? ""}
                />
              </Field>
              {/* Carteira: prazo único de atendimento ao cliente
                  (docs/TRADE_COMERCIAL.md). */}
              <Field
                label={t("portfolio.settings.sla")}
                hint={t("portfolio.settings.slaHint")}
              >
                <Input
                  name="attendanceSlaDays"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  required
                  defaultValue={s.attendanceSlaDays}
                  data-setting-attendance-sla
                />
              </Field>
            </div>
            <div className={checks}>
              {/* Venda TS sem parcelas (dono, 22/12/2026). */}
              <Checkbox
                name="paymentTermsOptional"
                label={t("paymentConditions.settings.label")}
                checked={s.paymentTermsOptional}
                hint={t("paymentConditions.settings.hint")}
              />
              <Checkbox
                name="afterSalesEnabled"
                label={t("settings.label.afterSalesEnabled")}
                checked={s.afterSalesEnabled}
                hint={t("settings.hint.afterSalesEnabled")}
              />
            </div>
          </Group>
          <ActivityDueGroup t={t} tab="vendas" s={s} />
        </div>

        {/* ---- Pedido e produção ---- */}
        <div data-tab-panel="pedido" hidden className="space-y-4">
          <Group title={t("settingsTabs.group.art")}>
            <div className={grid}>
              {/* "Arte feita pela agência" saiu (dono, 21/12/2026, D6b): só
                  quem trava o pedido no bolsão faz a arte, a agência ou o
                  Designer da Wellmix. */}
              {/* Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md). */}
              <Field
                label={t("agencyPool.settings.sla")}
                hint={t("agencyPool.settings.slaHint")}
              >
                <Input
                  name="agencyLockSlaDays"
                  type="number"
                  min={1}
                  max={90}
                  step="1"
                  required
                  defaultValue={s.agencyLockSlaDays}
                  data-setting-agency-lock-sla
                />
              </Field>
              {days("purchaseArtSlaDays", t("purchaseOrder.settings.artDays"))}
              {days(
                "purchaseArtReviewSlaDays",
                t("purchaseOrder.settings.reviewDays"),
              )}
              {days(
                "purchaseDieCutSlaDays",
                t("purchaseSequence.settings.dieCutDays"),
              )}
              {days(
                "purchaseCertSlaDays",
                t("purchaseSequence.settings.certDays"),
              )}
              {days(
                "purchaseArtFinalSlaDays",
                t("purchaseSequence.settings.finalDays"),
              )}
            </div>
          </Group>
          {/* Reconferência no pedido (dono, 15/12/2026): desligada por
              padrão, o que o book e a consulta resolveram fecha sozinho. */}
          {/* Amostras emergenciais (dono, 17/12/2026): ETD = hoje + X dias. */}
          <Group title={t("sampleOrder.urgent.settingsTitle")}>
            <div className={grid}>
              {days(
                "urgentSampleEtdDays",
                t("sampleOrder.urgent.settingsDays"),
              )}
            </div>
          </Group>
          {/* Prazo de entrega e ETA (dono, 22/12/2026; docs/PRODUCTION.md). */}
          <Group title={t("deliveryDates.settings.title")}>
            <div className={grid}>
              {days(
                "deliveryDeadlineDays",
                t("deliveryDates.settings.deadline"),
              )}
              {days("freightTransitDays", t("freightBooking.settings.transit"))}
              {days("etaMarginDays", t("deliveryDates.settings.margin"))}
              {days(
                "roundStartSlackDays",
                t("deliveryDates.settings.startSlack"),
              )}
            </div>
          </Group>
          {/* Portos de destino (dono, 28/12/2026; docs/INSPECTION_SHEET.md). */}
          <Group title={t("orderShipping.settings.portsGroup")}>
            <Field
              label={t("orderShipping.settings.ports")}
              hint={t("orderShipping.settings.portsHint")}
            >
              <Textarea
                name="destinationPorts"
                rows={6}
                maxLength={20000}
                defaultValue={s.destinationPorts}
                data-settings-destination-ports
              />
            </Field>
            <Field
              label={t("orderShipping.settings.originPorts")}
              hint={t("orderShipping.settings.originPortsHint")}
            >
              <Textarea
                name="originPorts"
                rows={6}
                maxLength={20000}
                defaultValue={s.originPorts}
                data-settings-origin-ports
              />
            </Field>
          </Group>
          {/* Fechamento automático da Solicitação de Container (dono,
              22/12/2026; docs/FREIGHT_BOOKING.md). */}
          <Group title={t("freightBooking.settings.title")}>
            <div className={grid}>
              {days("freightReadyDays", t("freightBooking.settings.ready"))}
              {days("freightSlackDays", t("freightBooking.settings.slack"))}
              <Field label={t("freightBooking.settings.value")}>
                <Input
                  type="number"
                  name="freightSingleValueUsd"
                  min={0}
                  step={1}
                  required
                  defaultValue={s.freightSingleValueUsd}
                />
              </Field>
              {days(
                "freightAdvanceWindowDays",
                t("freightBooking.settings.window"),
              )}
              {days(
                "freightAdvanceEtdDays",
                t("freightBooking.settings.advance"),
              )}
              {days(
                "freightAdvanceAnswerDays",
                t("freightBooking.settings.answer"),
              )}
              {days(
                "freightBookingAnswerDays",
                t("freightBooking.settings.bookingAnswer"),
              )}
              <Field label={t("freightBooking.settings.agent")}>
                <Select
                  search
                  name="freightDefaultAgentId"
                  defaultValue={s.freightDefaultAgentId}
                >
                  <option value="">
                    {t("freightBooking.settings.agent.only")}
                  </option>
                  {freightAgents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Group>
          <Group title={t("orderRecheck.settings.title")}>
            <div className={grid}>
              <Field
                label={t("orderRecheck.settings.ncm")}
                hint={t("orderRecheck.settings.ncmHint")}
              >
                <Select
                  name="orderRecheckNcm"
                  defaultValue={String(s.orderRecheckNcm)}
                >
                  <option value="true">{t("common.yes")}</option>
                  <option value="false">{t("common.no")}</option>
                </Select>
              </Field>
              <Field
                label={t("orderRecheck.settings.moq")}
                hint={t("orderRecheck.settings.moqHint")}
              >
                <Select
                  name="orderRecheckMoqLeadTime"
                  defaultValue={String(s.orderRecheckMoqLeadTime)}
                >
                  <option value="true">{t("common.yes")}</option>
                  <option value="false">{t("common.no")}</option>
                </Select>
              </Field>
            </div>
          </Group>
          {/* Despachante do pedido de importação (dono, 16/12/2026;
              docs/INQUIRY_ORDER.md, seção 17). */}
          <Group title={t("inquiryOrder.settings.title")}>
            <div className={grid}>
              <Field
                label={t("inquiryOrder.settings.terms")}
                hint={t("inquiryOrder.settings.termsHint")}
              >
                <Textarea
                  name="inquiryBrokerTerms"
                  rows={6}
                  defaultValue={String(s.inquiryBrokerTerms)}
                  data-settings-broker-terms
                />
              </Field>
              <Field
                label={t("inquiryOrder.settings.matchCode")}
                hint={t("inquiryOrder.settings.codeHint")}
              >
                <Input
                  name="inquiryBrokerMatchCode"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  defaultValue={String(s.inquiryBrokerMatchCode)}
                />
              </Field>
              <Field
                label={t("inquiryOrder.settings.defaultCode")}
                hint={t("inquiryOrder.settings.codeHint")}
              >
                <Input
                  name="inquiryBrokerDefaultCode"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  defaultValue={String(s.inquiryBrokerDefaultCode)}
                />
              </Field>
              <Field
                label={t("inquiryOrder.settings.tradeChina")}
                hint={t("inquiryOrder.settings.tradeChinaHint")}
              >
                <Input
                  name="inquiryTradeChinaCode"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  defaultValue={String(s.inquiryTradeChinaCode)}
                />
              </Field>
              <Field
                label={t("serviceOrder.settings.importedBy")}
                hint={t("serviceOrder.settings.importedByHint")}
              >
                <Textarea
                  name="importedByText"
                  rows={4}
                  maxLength={600}
                  defaultValue={String(s.importedByText)}
                />
              </Field>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.contract")}>
            <div className={grid}>
              {days(
                "purchaseSignatureSlaDays",
                t("purchaseSequence.settings.signatureDays"),
              )}
              {days(
                "purchaseDownPaymentSlaDays",
                t("purchaseSequence.settings.downPaymentDays"),
              )}
            </div>
          </Group>
          <Group title={t("settingsTabs.group.production")}>
            <div className={grid}>
              <Field label={t("settings.label.productionStartDays")}>
                <Input
                  name="productionStartDays"
                  type="number"
                  step="1"
                  min="0"
                  max="365"
                  defaultValue={s.productionStartDays}
                />
              </Field>
              <Field label={t("settings.label.reminderDaysBeforeDue")}>
                <Input
                  name="reminderDaysBeforeDue"
                  type="number"
                  min="0"
                  defaultValue={s.reminderDaysBeforeDue}
                />
              </Field>
              {/* Lembrete dos pedidos que vieram do Sankhya (dono,
                  02/12/2026): desligado por padrão. */}
              <Field
                label={t("reminders.settings.sankhya")}
                hint={t("reminders.settings.sankhyaHint")}
              >
                <Select
                  name="sankhyaOrderReminders"
                  defaultValue={String(s.sankhyaOrderReminders)}
                  data-setting-sankhya-reminders
                >
                  <option value="true">{t("common.yes")}</option>
                  <option value="false">{t("common.no")}</option>
                </Select>
              </Field>
            </div>
          </Group>
          {/* Prazo por marco (fase 5e, docs/MILESTONES.md): no lugar do JSON
              do prazo por etapa. Vazio volta ao padrão. */}
          <Group
            title={t("settings.milestoneDue.title")}
            hint={t("settings.milestoneDue.hint")}
          >
            <div data-milestone-due-days>
              <input type="hidden" name="milestoneDueDays.__form" value="1" />
              <div className={grid}>
                {MILESTONE_KEYS.map((k) => (
                  <Field key={k} label={milestoneTitle(t, k)}>
                    <Input
                      name={`milestoneDueDays.${k}`}
                      type="number"
                      min="0"
                      max="365"
                      step="1"
                      placeholder={String(milestoneDueDaysOf(s)[k] ?? "")}
                      defaultValue={
                        (s.milestoneDueDays as Record<string, number> | null)?.[
                          k
                        ] ?? ""
                      }
                    />
                  </Field>
                ))}
              </div>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.inspection")}>
            <div className={grid}>
              {days(
                "purchaseInspectionMediaSlaDays",
                t("purchaseSequence.settings.inspectionMediaDays"),
              )}
              {days(
                "purchaseInspectionReviewSlaDays",
                t("purchaseSequence.settings.inspectionReviewDays"),
              )}
              {days(
                "purchaseInspectionMaxAttempts",
                t("purchaseSequence.settings.inspectionMaxAttempts"),
              )}
            </div>
            <div className={grid}>
              <Field label={t("settings.label.weightTolerancePercent")}>
                <Input
                  name="weightTolerancePercent"
                  type="number"
                  step="0.1"
                  min="0"
                  defaultValue={s.weightTolerancePercent}
                />
              </Field>
              <Field
                label={t("settings.label.dimensionTolerancePercent")}
                hint={t("settings.hint.dimensionTolerancePercent")}
              >
                <Input
                  name="dimensionTolerancePercent"
                  type="number"
                  step="0.1"
                  min="0"
                  defaultValue={s.dimensionTolerancePercent}
                />
              </Field>
              <Field
                label={t("settings.label.cbmTolerancePercent")}
                hint={t("settings.hint.cbmTolerancePercent")}
              >
                <Input
                  name="cbmTolerancePercent"
                  type="number"
                  step="0.1"
                  min="0"
                  defaultValue={s.cbmTolerancePercent}
                />
              </Field>
              <Field
                label={t("settings.label.quantityTolerancePercent")}
                hint={t("settings.hint.quantityTolerancePercent")}
              >
                <Input
                  name="quantityTolerancePercent"
                  type="number"
                  step="0.1"
                  min="0"
                  defaultValue={s.quantityTolerancePercent}
                />
              </Field>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.compliance")}>
            <div className={grid}>
              <Field
                label={t("settings.label.certificationExpiryWarningDays")}
                hint={t("settings.hint.certificationExpiryWarningDays")}
              >
                <Input
                  name="certificationExpiryWarningDays"
                  type="number"
                  step="1"
                  min="0"
                  defaultValue={s.certificationExpiryWarningDays}
                />
              </Field>
              <Field
                label={t("purchaseSequence.settings.horizonDays")}
                hint={t("purchaseSequence.settings.horizonHint")}
              >
                <Input
                  name="certificationHorizonDays"
                  type="number"
                  step="1"
                  min={1}
                  max={730}
                  required
                  defaultValue={s.certificationHorizonDays}
                />
              </Field>
              <Field
                label={t("settings.label.importerName")}
                hint={t("operations.settings.hint.importerName")}
              >
                <Input
                  name="importerName"
                  maxLength={120}
                  defaultValue={s.importerName}
                />
              </Field>
            </div>
          </Group>
          {/* Pagamento ao fornecedor: destino do pedido ao financeiro. */}
          <Group
            title={t("supplierPay.settings.title")}
            hint={t("supplierPay.settings.hint")}
          >
            <div className={grid}>
              <Field label={t("supplierPay.settings.email")}>
                <Input
                  name="financeEmail"
                  type="email"
                  maxLength={160}
                  defaultValue={s.financeEmail}
                />
              </Field>
              <Field
                label={t("supplierPay.settings.whatsapp")}
                hint={t("supplierPay.settings.whatsappHint")}
              >
                <Input
                  name="financeWhatsapp"
                  type="tel"
                  maxLength={24}
                  defaultValue={s.financeWhatsapp}
                />
              </Field>
            </div>
          </Group>
          <ActivityDueGroup t={t} tab="pedido" s={s} />
        </div>

        {/* ---- Entrega e containers ---- */}
        <div data-tab-panel="entrega" hidden className="space-y-4">
          <Group title={t("settingsTabs.group.carriers")}>
            <div className={grid2}>
              <Field label={t("settings.label.carrierItapoaName")}>
                <Select
                  search
                  name="carrierItapoaName"
                  defaultValue={s.carrierItapoaName}
                >
                  <option value="">—</option>
                  {carrierOptions(s.carrierItapoaName).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("settings.label.carrierDefaultName")}>
                <Select
                  search
                  name="carrierDefaultName"
                  defaultValue={s.carrierDefaultName}
                >
                  <option value="">—</option>
                  {carrierOptions(s.carrierDefaultName).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.clearance")}>
            <div className={grid}>
              {/* LPCO (mapa E5): NCMs que exigem a licença da importação. */}
              <Field
                label={t("settings.label.lpcoNcmPrefixes")}
                hint={t("settings.hint.lpcoNcmPrefixes")}
              >
                <Input
                  name="lpcoNcmPrefixes"
                  defaultValue={s.lpcoNcmPrefixes}
                  placeholder="3304, 9503.00"
                  data-settings-lpco
                />
              </Field>
              <Field label={t("settings.label.invoiceDays")}>
                <Input
                  name="invoiceDays"
                  type="number"
                  step="1"
                  min="0"
                  max="365"
                  defaultValue={s.invoiceDays}
                />
              </Field>
              <Field label={t("settings.label.deliveryConfirmationMode")}>
                <Select
                  name="deliveryConfirmationMode"
                  defaultValue={s.deliveryConfirmationMode}
                >
                  <option value="BOTH">{t("settings.option.BOTH")}</option>
                  <option value="CUSTOMER">
                    {t("settings.option.CUSTOMER")}
                  </option>
                  <option value="WELLMIX">
                    {t("settings.option.WELLMIX")}
                  </option>
                </Select>
              </Field>
            </div>
          </Group>
          <Group title={t("settings.section.containers")}>
            <div className={grid}>
              <Field
                label={t("settings.label.containerMaxOccupancyPercent")}
                hint={t("settings.hint.containerMaxOccupancyPercent")}
              >
                <Input
                  name="containerMaxOccupancyPercent"
                  type="number"
                  step="1"
                  min="1"
                  max="100"
                  defaultValue={s.containerMaxOccupancyPercent}
                />
              </Field>
            </div>
            <div className={checks}>
              <Checkbox
                name="containerAllowMultiCustomer"
                label={t("settings.label.containerAllowMultiCustomer")}
                checked={s.containerAllowMultiCustomer}
                hint={t("settings.hint.containerAllowMultiCustomer")}
              />
            </div>
            <Field
              label={t("settings.containerTypes.label")}
              hint={t("settings.hint.containerTypes")}
            >
              <Textarea
                name="containerTypes"
                rows={4}
                className="font-mono text-xs"
                defaultValue={formatContainerTypes(s.containerTypes)}
              />
            </Field>
          </Group>
          <ActivityDueGroup t={t} tab="entrega" s={s} />
        </div>

        {/* ---- Preços e fiscal ---- */}
        <div data-tab-panel="precos" hidden className="space-y-4">
          {/* Preço ao cliente: margem (geral/linha/cliente), frete e câmbio. */}
          <Group
            title={t("pricing.settings.title")}
            hint={t("pricing.settings.hint")}
          >
            <PricingSettings
              t={t}
              s={s}
              lines={lines}
              customers={customers}
              fewCustomers={fewCustomers}
              fx={fx}
            />
          </Group>
          {/* Tributos: PIS, COFINS, ICMS, seguro e links da tabela fiscal. */}
          <div id="tributos" className="scroll-mt-24">
            <Group
              title={t("fiscal.settings.title")}
              hint={t("fiscal.settings.hint")}
            >
              <TaxRateFields t={t} s={s} />
            </Group>
          </div>
        </div>

        {/* ---- IA e marketing ---- */}
        <div data-tab-panel="ia" hidden className="space-y-4">
          <Group title={t("settingsTabs.group.ai")}>
            <div className={grid2}>
              <Field
                label={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {t("settings.label.aiMode")}
                    <Badge tone={aiEffectiveTone}>
                      {t("operations.settings.effective")}: {t(aiEffectiveKey)}
                    </Badge>
                  </span>
                }
                hint={t("operations.settings.hint.aiMode")}
              >
                <Select name="aiMode" defaultValue={s.aiMode}>
                  <option value="AUTO">{t("settings.option.AUTO")}</option>
                  <option value="MOCK">{t("settings.option.MOCK")}</option>
                  <option value="MANUAL">{t("settings.option.MANUAL")}</option>
                </Select>
              </Field>
              <Field
                label={t("settings.label.aiModel")}
                hint={t("operations.settings.hint.aiModel")}
              >
                <Input
                  name="aiModel"
                  maxLength={80}
                  defaultValue={s.aiModel}
                  className="font-mono text-xs"
                />
              </Field>
              {/* Tradução automática da tela (dono, 02/12/2026;
                  docs/TRANSLATION.md). */}
              <Field
                label={t("autoTranslate.settings.label")}
                hint={t("autoTranslate.settings.hint")}
              >
                <Select
                  name="autoTranslateScreens"
                  defaultValue={String(s.autoTranslateScreens)}
                  data-setting-auto-translate
                >
                  <option value="true">{t("common.yes")}</option>
                  <option value="false">{t("common.no")}</option>
                </Select>
              </Field>
              {/* Modelo da tradução (o mais barato que traduz bem; dono,
                  02/12/2026). */}
              <Field
                label={t("autoTranslate.settings.model.label")}
                hint={t("autoTranslate.settings.model.hint")}
              >
                <Input
                  name="aiTranslationModel"
                  maxLength={80}
                  defaultValue={s.aiTranslationModel}
                  className="font-mono text-xs"
                  data-setting-translation-model
                />
              </Field>
              {/* Credencial da IA: só escrita, cifrada; a tela mostra o
                  provedor e o fim (docs/TRANSLATION.md). */}
              <Field
                label={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {t("autoTranslate.settings.key.label")}
                    {ai.source ? (
                      <Badge tone="success">
                        {t("autoTranslate.settings.source")}:{" "}
                        {t(
                          `autoTranslate.settings.source.${ai.source}` as DictionaryKey,
                        )}
                      </Badge>
                    ) : null}
                  </span>
                }
                hint={t("autoTranslate.settings.key.hint")}
              >
                <div className="space-y-1.5" data-setting-ai-key>
                  <Input
                    name="aiApiKey"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={300}
                    placeholder={t("autoTranslate.settings.key.placeholder")}
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-zinc-500">
                    {ai.stored
                      ? t("autoTranslate.settings.key.saved", {
                          provider: t(
                            `autoTranslate.settings.key.provider.${ai.stored.provider}` as DictionaryKey,
                          ),
                          last4: ai.stored.last4,
                        })
                      : t("autoTranslate.settings.key.none")}
                    {ai.translationModel
                      ? ` · ${t("autoTranslate.settings.translationModel", { model: ai.translationModel })}`
                      : ""}
                  </p>
                  {ai.stored ? (
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-600">
                      <input type="checkbox" name="aiApiKeyClear" value="1" />
                      {t("autoTranslate.settings.key.clear")}
                    </label>
                  ) : null}
                </div>
              </Field>
            </div>
          </Group>
          {/* Referências por IA na escolha do grupo (OpenAI): prompts padrão e modelos. */}
          <Group
            title={
              <span className="inline-flex flex-wrap items-center gap-2">
                {t("aiRefs.settings.section")}
                <Badge tone={openaiKey ? "success" : "warning"}>
                  {t(
                    openaiKey
                      ? "aiRefs.settings.key.on"
                      : "aiRefs.settings.key.off",
                  )}
                </Badge>
              </span>
            }
            hint={t("aiRefs.settings.hint")}
          >
            <div className="space-y-3" data-settings-ai-references>
              {(
                [
                  ["aiPromptProduct", "aiRefs.kind.product"],
                  ["aiPromptDetail", "aiRefs.kind.detail"],
                  ["aiPromptSheet", "aiRefs.kind.sheet"],
                ] as const
              ).map(([name, label]) => (
                <Field key={name} label={t(label)}>
                  <Textarea
                    name={name}
                    rows={3}
                    maxLength={2000}
                    required
                    defaultValue={s[name]}
                  />
                </Field>
              ))}
              <div className={grid2}>
                <Field label={t("aiRefs.settings.imageModel")}>
                  <Input
                    name="openaiImageModel"
                    maxLength={80}
                    defaultValue={s.openaiImageModel}
                    className="font-mono text-xs"
                  />
                </Field>
                <Field label={t("aiRefs.settings.textModel")}>
                  <Input
                    name="openaiTextModel"
                    maxLength={80}
                    defaultValue={s.openaiTextModel}
                    className="font-mono text-xs"
                  />
                </Field>
              </div>
            </div>
          </Group>
          <Group title={t("settingsTabs.group.marketing")}>
            <div className={checks}>
              <Checkbox
                name="marketingEnabled"
                label={t("settings.label.marketingEnabled")}
                checked={s.marketingEnabled}
                hint={t("operations.settings.hint.marketingEnabled")}
              />
            </div>
            <div className={grid}>
              <Field
                label={t("settings.label.marketingKitCurrency")}
                hint={t("operations.settings.hint.marketingKitCurrency")}
              >
                <CurrencySelect
                  name="marketingKitCurrency"
                  value={s.marketingKitCurrency}
                  t={t}
                />
              </Field>
              <Field
                label={t("settings.label.marketingKitDefaultPrice")}
                hint={t("operations.settings.hint.marketingKitDefaultPrice")}
              >
                <Input
                  name="marketingKitDefaultPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={s.marketingKitDefaultPrice}
                />
              </Field>
            </div>
          </Group>
        </div>

        {/* ---- Acesso e manutenção ---- */}
        <div data-tab-panel="acesso" hidden className="space-y-4">
          <Group title={t("settingsTabs.group.supplierMenu")}>
            <div className={grid}>
              {/* Conta corrente no menu do fornecedor (dono, 27/11/2026):
                  oculta por padrão. */}
              <Field
                label={t("inquiries.settings.account")}
                hint={t("inquiries.settings.accountHint")}
              >
                <Select
                  name="partnerAccountInMenu"
                  defaultValue={String(s.partnerAccountInMenu)}
                  data-setting-partner-account
                >
                  {yesNo}
                </Select>
              </Field>
              {/* Os números do Sankhya para os parceiros (dono, 30/12/2026;
                  docs/PARTNER_DASHBOARDS.md): fechado por padrão. */}
              <Field
                label={t("pdash.setting.open")}
                hint={t("pdash.setting.openHint")}
              >
                <Select
                  name="partnerFinanceOpen"
                  defaultValue={String(s.partnerFinanceOpen)}
                  data-setting-partner-finance
                >
                  {yesNo}
                </Select>
              </Field>
            </div>
          </Group>
          {/* Treinamento do Portal (dono, 15/12/2026; docs/TRAINING.md,
              seção 7): desligado, só os administradores e o Well veem os
              cursos; ligado, cada login vê o curso do papel dele. */}
          <Group title={t("training.settings.group")}>
            <div className={grid}>
              <Field
                label={t("training.settings.released")}
                hint={t("training.settings.releasedHint")}
              >
                <Select
                  name="trainingReleased"
                  defaultValue={String(s.trainingReleased)}
                  data-setting-training-released
                >
                  {yesNo}
                </Select>
              </Field>
              <Field
                label={t("training.gate.label")}
                hint={t("training.gate.hint")}
              >
                <Select
                  name="trainingGate"
                  defaultValue={String(s.trainingGate)}
                  data-setting-training-gate
                >
                  {yesNo}
                </Select>
              </Field>
            </div>
          </Group>
          {/* O seletor "Integração Sankhya" (MOCK/MANUAL) saiu da tela
              (02/12/2026): nada o lia; quem liga a integração é a
              "Execução no Sankhya", na aba Processos da Integração Sankhya. */}
          <p className="rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-600 ring-1 ring-inset ring-zinc-200">
            {t("settings.fixedModes", {
              payment: DEFAULT_SETTINGS.paymentMode,
            })}
          </p>
          {/* E-mail dos avisos (dono, 21/12/2026, D11; docs/SETTINGS.md):
              a chave (nasce desligada), o provedor e os modelos, gravados
              pelo Salvar do pé. O teste fica logo abaixo, fora do formulário. */}
          {emailView ? <EmailNoticesGroup t={t} view={emailView} /> : null}
        </div>

        {/* Avisa o Salvar (fora do formulário, no pé da tela) que o envio
            terminou. */}
        <FormDoneSignal />
      </form>

      {/* Preços e fiscal, fora do formulário: a tabela fiscal tem os
          formulários dela (planilha e "atualizar agora"). */}
      <div data-tab-panel="precos" hidden className="mt-4">
        <FiscalTableCard t={t} status={fiscalInfo} notice={fiscalNotices} />
      </div>

      {/* IA e marketing, fora do formulário: teste real da IA com a
          configuração salva (mostra provedor/modelo ou o motivo da falha). */}
      <div data-tab-panel="ia" hidden className="mt-4">
        <Card title={t("operations.ai.test")}>
          <div id="ai-test" className="scroll-mt-24" />
          <p className="mb-3 text-sm text-zinc-600">
            {t("operations.ai.testHint")}
          </p>
          {aiTestText ? (
            <Alert tone={aiTest === "ok" ? "success" : "warning"}>
              {aiTestText}
            </Alert>
          ) : null}
          <form action={testAiAction} className="mt-3">
            <SubmitButton variant="secondary" pendingText="…">
              {t("operations.ai.test")}
            </SubmitButton>
          </form>
        </Card>
      </div>

      {/* Acesso e manutenção, fora do formulário. */}
      <div data-tab-panel="acesso" hidden className="mt-4 space-y-4">
        {emailView ? (
          <EmailTestCard t={t} view={emailView} email={user.email} />
        ) : null}
        {/* Ferramentas de implantação e manutenção (dono, 02/12/2026): em
            blocos, como os grupos das outras abas, cada uma com o que faz e
            o botão dela. Os endereços são os de sempre. O bloco "Go-live
            gradual" saiu: o botão Fases do go-live já está no alto da tela. */}
        {user.role === "admin" ? (
          <Card title={t("rollout.tools.title")} className="@container">
            <p className="-mt-1 mb-3 text-xs leading-relaxed text-zinc-500">
              {t("rollout.tools.hint")}
            </p>
            <div
              className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-4"
              data-settings-tools
            >
              {(
                [
                  // Resumo dos pedidos da Control Tower (docs/RESUMOS.md).
                  // Saíram em 21/12/2026 (docs/LIMPEZA_GO_LIVE.md): o
                  // histórico do Sankhya em espera (D2), a cópia do Appwrite
                  // para o Supabase e as limpezas de teste (D3).
                  ["summaries", "/app/settings/summaries", "summaries.link"],
                ] as const
              ).map(([key, href, label]) => (
                <div
                  key={key}
                  className="flex min-w-0 flex-col gap-2 rounded-xl border border-zinc-200 p-3"
                  data-settings-tool={key}
                >
                  <p className="text-sm font-semibold text-zinc-900">
                    {t(label)}
                  </p>
                  <p className="flex-1 text-xs leading-relaxed text-zinc-500">
                    {t(`settingsTabs.tool.${key}`)}
                  </p>
                  <div>
                    <LinkButton href={href} variant="secondary">
                      {t("settingsTabs.tool.open")}
                    </LinkButton>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
        {/* Contas de demonstração: só com elas ligadas; cria as que faltam. */}
        {showDemo ? (
          <Card title={t("settings.demo.title")}>
            <div id="demo" className="scroll-mt-24" />
            <p className="mb-3 text-sm text-zinc-600">
              {t("settings.demo.intro", { password: DEMO_PASSWORD })}
            </p>
            {demoCreated !== null && Number.isFinite(demoCreated) ? (
              demoCreated > 0 ? (
                <div className="mb-3">
                  <Alert tone="success">
                    {t("settings.demo.done", { n: String(demoCreated) })}
                  </Alert>
                </div>
              ) : // Com falhas, a lista delas já diz o que houve.
              demoFailures.length === 0 ? (
                <div className="mb-3">
                  <Alert tone="info">{t("settings.demo.none")}</Alert>
                </div>
              ) : null
            ) : null}
            {demoFailures.length ? (
              <div className="mb-3">
                <Alert tone="danger">
                  {t("settings.demo.failed", {
                    list: demoFailures.join("; "),
                  })}
                </Alert>
              </div>
            ) : null}
            <ul
              className="grid gap-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3"
              data-demo-accounts
            >
              {DEMO_USERS.map((u) => {
                const exists = demoExisting.has(u.email);
                return (
                  <li
                    key={u.email}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-2.5 py-1.5"
                    data-demo-account={u.email}
                    data-demo-exists={exists ? "1" : "0"}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-zinc-900">
                        {t(`role.${u.role}`)} · {u.name}
                      </span>
                      <span className="block truncate text-xs text-zinc-500">
                        {u.email}
                      </span>
                    </span>
                    <Badge tone={exists ? "success" : "warning"}>
                      {t(
                        exists
                          ? "settings.demo.exists"
                          : "settings.demo.missing",
                      )}
                    </Badge>
                  </li>
                );
              })}
            </ul>
            <form action={ensureDemoAccountsAction} className="mt-3">
              {demoMissing.length ? (
                <SubmitButton data-demo-create>
                  {t("settings.demo.create")}
                </SubmitButton>
              ) : (
                <p className="text-sm text-emerald-700">
                  {t("settings.demo.allCreated")}
                </p>
              )}
            </form>
          </Card>
        ) : null}
      </div>
      {/* Salvar sempre à vista, numa barra fixa no pé da tela, e a última
          coisa de toda aba (dono, 02/12/2026): fica fora do formulário,
          depois dos quadros que têm formulário próprio, ligada a ele pelo
          `form`. Um Salvar grava todas as abas. */}
      <SaveBar hint={t("settingsTabs.saveHint")} data-settings-save-bar="">
        <SubmitButton form={FORM_ID}>{t("common.save")}</SubmitButton>
      </SaveBar>
    </>
  );
}
