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
  DEFAULT_SETTINGS,
  milestoneDueDaysOf,
} from "@/lib/settings";
import { MILESTONE_KEYS, milestoneTitle } from "@/lib/milestones";
import { getStore } from "@/lib/db";
import { getFxRates } from "@/lib/services/fx";
import { PricingSettings } from "@/components/pricing-settings";
import { listByIds } from "@/lib/db/lookup";
import { SERVER_TABLE_FROM } from "@/lib/server-table";
import { FiscalTableCard, TaxRateFields } from "@/components/fiscal-settings";
import { SettingsTabs } from "./_tabs";
import { fiscalStatus } from "@/lib/services/fiscal";
import { formatContainerTypes } from "@/lib/services/containers";
import { aiStatus } from "@/lib/integrations/ai";
import { getT } from "@/i18n/server";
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
import { FoldSection } from "@/components/fold-section";
import { SubmitButton } from "@/components/submit-button";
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

/** Decisões em aberto parametrizadas (docs/OPEN_DECISIONS.md). Só admin. */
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
  const [s, lineRows, customerCount, fx, fiscalInfo] = await Promise.all([
    getSettings(),
    store.list("product_lines", { orderBy: "name" }),
    store.count
      ? store.count("parties", { type: "customer" })
      : Promise.resolve(0),
    getFxRates(),
    fiscalStatus(),
  ]);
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

  /* Seções do formulário em duas colunas (iPad/desktop): cada coluna é um @container e os campos curtos formam grades densas. */
  const section = "space-y-3 border-t border-zinc-100 pt-3";
  const h3 = "text-sm font-semibold text-zinc-900";
  const hintP = "text-xs leading-relaxed text-zinc-500";

  return (
    <>
      <PageHeader
        help={{ body: "help.settings.body" }}
        t={t}
        title={t("settings.title")}
        actions={
          // Só admin chega aqui: apagar as vendas de teste e recomeçar.
          <>
            {/* Formas de pagamento do cliente (docs/CUSTOMER_PAYMENT.md). */}
            {user.role === "admin" ? (
              <LinkButton
                href="/app/settings/payment-plans"
                variant="secondary"
                data-settings-payment-plans
              >
                {t("paymentPlans.title")}
              </LinkButton>
            ) : null}
            {/* Go-live gradual (docs/GO_LIVE.md): as áreas liberadas nesta
                fase. As ferramentas de implantação (resumos, histórico em
                espera, limpeza, cópia do Supabase) foram para o quadro
                recolhido no pé da tela; o Sankhya abre pelas abas. */}
            {user.role === "admin" ? (
              <LinkButton
                href="/app/settings/phase"
                variant="secondary"
                data-settings-phase
              >
                {t("rollout.link")}
              </LinkButton>
            ) : null}
          </>
        }
      />
      <SettingsTabs t={t} active="general" admin={user.role === "admin"} />
      {ok ? <Alert tone="success">{t("settings.saved")}</Alert> : null}
      {error ? <Alert tone="danger">{errorText}</Alert> : null}
      <Card className="mt-3">
        <form action={saveSettingsAction} className="space-y-4">
          <div className="grid items-start gap-x-6 gap-y-3 lg:grid-cols-2">
            {/* Coluna 1: fluxo e prazos, SLA, inspeção, containers, conformidade, pagamentos. */}
            <div className="@container min-w-0 space-y-3">
              <div className="space-y-3">
                <h3 className={h3}>{t("settings.section.general")}</h3>
                <div className="grid items-end gap-3 @sm:grid-cols-2 @xl:grid-cols-4">
                  <Field label={t("settings.label.customerCanCreateRequest")}>
                    <Select
                      name="customerCanCreateRequest"
                      defaultValue={String(s.customerCanCreateRequest)}
                    >
                      <option value="true">{t("common.yes")}</option>
                      <option value="false">{t("common.no")}</option>
                    </Select>
                  </Field>
                  <Field
                    label={t("settings.label.autoReplenishmentByStock")}
                    hint={t("settings.hint.autoReplenishmentByStock")}
                  >
                    <Select
                      defaultValue="false"
                      disabled
                      data-auto-replenishment
                    >
                      <option value="false">{t("common.no")}</option>
                    </Select>
                  </Field>
                  <Field label={t("settings.label.agencyValidationEnabled")}>
                    <Select
                      name="agencyValidationEnabled"
                      defaultValue={String(s.agencyValidationEnabled)}
                    >
                      <option value="true">{t("common.yes")}</option>
                      <option value="false">{t("common.no")}</option>
                    </Select>
                  </Field>
                  <Field label={t("settings.label.salesTop")}>
                    <Input
                      name="salesTop"
                      inputMode="numeric"
                      defaultValue={s.salesTop ?? ""}
                    />
                  </Field>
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
                  <Field label={t("settings.label.carrierItapoaName")}>
                    <Input
                      name="carrierItapoaName"
                      maxLength={120}
                      defaultValue={s.carrierItapoaName}
                    />
                  </Field>
                  <Field label={t("settings.label.carrierDefaultName")}>
                    <Input
                      name="carrierDefaultName"
                      maxLength={120}
                      defaultValue={s.carrierDefaultName}
                    />
                  </Field>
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
                  <Field label={t("settings.label.weightTolerancePercent")}>
                    <Input
                      name="weightTolerancePercent"
                      type="number"
                      step="0.1"
                      min="0"
                      defaultValue={s.weightTolerancePercent}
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
                  {/* O seletor "Integração Sankhya" (MOCK/MANUAL) saiu da tela
                      (02/12/2026): nada o lia; quem liga a integração é a
                      "Execução no Sankhya", na aba Processos. */}
                </div>
                {/* Prazo por marco (fase 5e, docs/MILESTONES.md): no lugar do
                    JSON do prazo por etapa. Vazio volta ao padrão. */}
                <div data-milestone-due-days>
                  <p className="text-sm font-medium text-zinc-800">
                    {t("settings.milestoneDue.title")}
                  </p>
                  <p className={hintP}>{t("settings.milestoneDue.hint")}</p>
                  <input
                    type="hidden"
                    name="milestoneDueDays.__form"
                    value="1"
                  />
                  <div className="mt-2 grid gap-3 @sm:grid-cols-2 @xl:grid-cols-4">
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
                            (
                              s.milestoneDueDays as Record<
                                string,
                                number
                              > | null
                            )?.[k] ?? ""
                          }
                        />
                      </Field>
                    ))}
                  </div>
                </div>
              </div>

              {/* SLA de resposta da encomenda: prazo de toda nova solicitação. */}
              <div className={section}>
                <h3 className={h3}>{t("sla.settings.title")}</h3>
                <p className={hintP}>{t("sla.settings.hint")}</p>
                <div className="grid gap-3 @sm:grid-cols-2 @xl:grid-cols-4">
                  <Field label={t("sla.settings.days")}>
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
                      <option value="true">{t("common.yes")}</option>
                      <option value="false">{t("common.no")}</option>
                    </Select>
                  </Field>
                  {/* Conta corrente no menu do fornecedor (dono,
                      27/11/2026): oculta por padrão. */}
                  <Field
                    label={t("inquiries.settings.account")}
                    hint={t("inquiries.settings.accountHint")}
                  >
                    <Select
                      name="partnerAccountInMenu"
                      defaultValue={String(s.partnerAccountInMenu)}
                      data-setting-partner-account
                    >
                      <option value="true">{t("common.yes")}</option>
                      <option value="false">{t("common.no")}</option>
                    </Select>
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
                  <Field
                    label={t("bookingInvites.settings.sla")}
                    hint={t("bookingInvites.settings.slaHint")}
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
                      <option value="true">{t("common.yes")}</option>
                      <option value="false">{t("common.no")}</option>
                    </Select>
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
                  <Field label={t("purchaseOrder.settings.artDays")}>
                    <Input
                      name="purchaseArtSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseArtSlaDays}
                    />
                  </Field>
                  <Field label={t("purchaseOrder.settings.reviewDays")}>
                    <Input
                      name="purchaseArtReviewSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseArtReviewSlaDays}
                    />
                  </Field>
                  <Field label={t("purchaseSequence.settings.dieCutDays")}>
                    <Input
                      name="purchaseDieCutSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseDieCutSlaDays}
                    />
                  </Field>
                  <Field
                    label={t("purchaseSequence.settings.registrationDays")}
                  >
                    <Input
                      name="purchaseRegistrationSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseRegistrationSlaDays}
                    />
                  </Field>
                  <Field label={t("purchaseSequence.settings.certDays")}>
                    <Input
                      name="purchaseCertSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseCertSlaDays}
                    />
                  </Field>
                  <Field label={t("purchaseSequence.settings.finalDays")}>
                    <Input
                      name="purchaseArtFinalSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseArtFinalSlaDays}
                    />
                  </Field>
                  <Field label={t("purchaseSequence.settings.signatureDays")}>
                    <Input
                      name="purchaseSignatureSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseSignatureSlaDays}
                    />
                  </Field>
                  <Field label={t("purchaseSequence.settings.downPaymentDays")}>
                    <Input
                      name="purchaseDownPaymentSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseDownPaymentSlaDays}
                    />
                  </Field>
                  <Field
                    label={t("purchaseSequence.settings.inspectionMediaDays")}
                  >
                    <Input
                      name="purchaseInspectionMediaSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseInspectionMediaSlaDays}
                    />
                  </Field>
                  <Field
                    label={t("purchaseSequence.settings.inspectionReviewDays")}
                  >
                    <Input
                      name="purchaseInspectionReviewSlaDays"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseInspectionReviewSlaDays}
                    />
                  </Field>
                  <Field
                    label={t("purchaseSequence.settings.inspectionMaxAttempts")}
                  >
                    <Input
                      name="purchaseInspectionMaxAttempts"
                      type="number"
                      min={1}
                      max={365}
                      step="1"
                      required
                      defaultValue={s.purchaseInspectionMaxAttempts}
                    />
                  </Field>
                </div>
              </div>

              <div className={section}>
                <h3 className={h3}>{t("settings.section.inspection")}</h3>
                <div className="grid gap-3 @sm:grid-cols-2 @xl:grid-cols-3">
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
                <div className="grid gap-2 @xl:grid-cols-2">
                  <Checkbox
                    name="inspectionExtendedChecks"
                    label={t("settings.label.inspectionExtendedChecks")}
                    checked={s.inspectionExtendedChecks}
                    hint={t("settings.hint.inspectionExtendedChecks")}
                  />
                </div>
              </div>

              <div className={section}>
                <h3 className={h3}>{t("settings.section.containers")}</h3>
                <div className="grid items-start gap-3 @sm:grid-cols-2">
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
              </div>

              <div className={section}>
                <h3 className={h3}>{t("settings.section.compliance")}</h3>
                <div className="grid gap-3 @sm:grid-cols-2 @xl:grid-cols-3">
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
                </div>
                <div className="grid gap-2 @xl:grid-cols-2">
                  <Checkbox
                    name="complianceGateEnabled"
                    label={t("settings.label.complianceGateEnabled")}
                    checked={s.complianceGateEnabled}
                    hint={t("settings.hint.complianceGateEnabled")}
                  />
                  <Checkbox
                    name="afterSalesEnabled"
                    label={t("settings.label.afterSalesEnabled")}
                    checked={s.afterSalesEnabled}
                    hint={t("settings.hint.afterSalesEnabled")}
                  />
                </div>
              </div>

              {/* Pagamento ao fornecedor: destino do pedido ao financeiro. */}
              <div className={section}>
                <h3 className={h3}>{t("supplierPay.settings.title")}</h3>
                <p className={hintP}>{t("supplierPay.settings.hint")}</p>
                <div className="grid gap-3 @sm:grid-cols-2">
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
              </div>
            </div>

            {/* Coluna 2: IA e importadora, preço ao cliente e tributos. */}
            <div className="@container min-w-0 space-y-3">
              {/* Visão de Produto: IA (modo e modelo), marketing studio / kit, gate de RADAR e importadora. */}
              <div className={`${section} lg:border-t-0 lg:pt-0`}>
                <h3 className={h3}>{t("operations.settings.section")}</h3>
                <div className="grid gap-3 @sm:grid-cols-2">
                  <Field
                    label={
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {t("settings.label.aiMode")}
                        <Badge tone={aiEffectiveTone}>
                          {t("operations.settings.effective")}:{" "}
                          {t(aiEffectiveKey)}
                        </Badge>
                      </span>
                    }
                    hint={t("operations.settings.hint.aiMode")}
                  >
                    <Select name="aiMode" defaultValue={s.aiMode}>
                      <option value="AUTO">{t("settings.option.AUTO")}</option>
                      <option value="MOCK">{t("settings.option.MOCK")}</option>
                      <option value="MANUAL">
                        {t("settings.option.MANUAL")}
                      </option>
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
                  <Field
                    label={t("settings.label.marketingKitDefaultPrice")}
                    hint={t(
                      "operations.settings.hint.marketingKitDefaultPrice",
                    )}
                  >
                    <Input
                      name="marketingKitDefaultPrice"
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue={s.marketingKitDefaultPrice}
                    />
                  </Field>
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
                  <div className="min-w-0 @sm:col-span-2">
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
                </div>
                {/* Referências por IA na escolha do grupo (OpenAI): prompts padrão e modelos. */}
                <div className="space-y-3" data-settings-ai-references>
                  <p className="text-sm font-semibold text-zinc-800">
                    {t("aiRefs.settings.section")}{" "}
                    <Badge tone={openaiKey ? "success" : "warning"}>
                      {t(
                        openaiKey
                          ? "aiRefs.settings.key.on"
                          : "aiRefs.settings.key.off",
                      )}
                    </Badge>
                  </p>
                  <p className="text-xs text-zinc-500">
                    {t("aiRefs.settings.hint")}
                  </p>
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
                  <div className="grid gap-3 @sm:grid-cols-2">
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
                <div className="grid gap-2 @xl:grid-cols-2 @3xl:grid-cols-3">
                  <Checkbox
                    name="marketingEnabled"
                    label={t("settings.label.marketingEnabled")}
                    checked={s.marketingEnabled}
                    hint={t("operations.settings.hint.marketingEnabled")}
                  />
                  <Checkbox
                    name="radarGateEnabled"
                    label={t("settings.label.radarGateEnabled")}
                    checked={s.radarGateEnabled}
                    hint={t("operations.settings.hint.radarGateEnabled")}
                  />
                  <Checkbox
                    name="lookupPaused"
                    label={t("settings.label.lookupPaused")}
                    checked={s.lookupPaused}
                    hint={t("operations.settings.hint.lookupPaused")}
                  />
                </div>
              </div>
              {/* Preço ao cliente: margem (geral/linha/cliente), frete e câmbio. */}
              <PricingSettings
                t={t}
                s={s}
                lines={lines}
                customers={customers}
                fewCustomers={fewCustomers}
                fx={fx}
              />
              {/* Tributos: PIS, COFINS, ICMS, seguro e links da tabela fiscal. */}
              <div id="tributos" className="scroll-mt-24 space-y-2">
                <TaxRateFields t={t} s={s} />
              </div>
            </div>
          </div>
          <p className="rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-600 ring-1 ring-inset ring-zinc-200">
            {t("settings.fixedModes", {
              payment: DEFAULT_SETTINGS.paymentMode,
              whatsapp: DEFAULT_SETTINGS.whatsappMode,
              email: DEFAULT_SETTINGS.emailMode,
            })}
          </p>
          <SubmitButton>{t("common.save")}</SubmitButton>
        </form>
      </Card>
      {/* Contas de demonstração: só com elas ligadas; cria as que faltam. */}
      {showDemo ? (
        <Card className="mt-4" title={t("settings.demo.title")}>
          <div id="demo" className="scroll-mt-4" />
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
                {t("settings.demo.failed", { list: demoFailures.join("; ") })}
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
                      exists ? "settings.demo.exists" : "settings.demo.missing",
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
      {/* Tabela fiscal e teste da IA lado a lado. */}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <FiscalTableCard t={t} status={fiscalInfo} notice={fiscalNotices} />

        {/* Teste real da IA com a configuração salva (mostra provedor/modelo ou o motivo da falha). */}
        <Card title={t("operations.ai.test")}>
          <div id="ai-test" className="scroll-mt-4" />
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
      {/* Ferramentas de implantação e manutenção (02/12/2026): fora do
          cabeçalho, recolhidas, para ninguém as abrir por engano no dia a
          dia. Os endereços são os de sempre. */}
      {user.role === "admin" ? (
        <FoldSection
          className="mt-4"
          fold="settings-tools"
          title={t("rollout.tools.title")}
        >
          <div className="space-y-3 p-4" data-settings-tools>
            <p className="text-sm text-zinc-600">{t("rollout.tools.hint")}</p>
            <div className="flex flex-wrap gap-2">
              {/* Resumo dos pedidos da Control Tower (docs/RESUMOS.md). */}
              <LinkButton href="/app/settings/summaries" variant="secondary">
                {t("summaries.link")}
              </LinkButton>
              {/* Histórico do Sankhya em espera (docs/SANKHYA.md). */}
              <LinkButton href="/app/settings/go-live" variant="secondary">
                {t("rollout.tools.historyHold")}
              </LinkButton>
              {/* Cópia do Appwrite para o Supabase: feita em 11/11/2026. */}
              <LinkButton href="/app/settings/supabase" variant="secondary">
                {t("supaCopy.link")}
              </LinkButton>
              <LinkButton href="/app/settings/reset" variant="danger">
                {t("reset.link")}
              </LinkButton>
            </div>
          </div>
        </FoldSection>
      ) : null}
    </>
  );
}
