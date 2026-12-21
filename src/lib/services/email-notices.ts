import "server-only";
import { after } from "next/server";
import { z } from "zod";

import { getStore, type NotificationKind, type User } from "@/lib/db";
import { LOCALES, type Locale } from "@/lib/db/schema";
import { isLocale, translator } from "@/i18n";
import {
  absoluteNoticeLink,
  EMAIL_BODY_MAX,
  EMAIL_LAST_FAILURE_KEY,
  EMAIL_LAST_TEST_KEY,
  EMAIL_PROVIDER_KEY,
  EMAIL_SECURITY,
  EMAIL_SUBJECT_MAX,
  EMAIL_TEMPLATE_KINDS,
  EMAIL_TEMPLATES_KEY,
  emailHtml,
  emailProviderMissing,
  emailProviderView,
  emailTemplateFor,
  defaultEmailTemplate,
  hasMailbox,
  renderEmailTemplate,
  storedEmailProviderFrom,
  storedEmailTemplatesFrom,
  unknownTemplateVars,
  type EmailMissing,
  type EmailProviderView,
  type EmailTemplateKind,
  type StoredEmailProvider,
  type StoredEmailTemplates,
} from "@/lib/email-notices";
import {
  decryptSecret,
  encryptionKey,
  encryptSecret,
  readSetting,
  writeSetting,
} from "@/lib/integrations/sankhya-settings";
import {
  openSmtpTransport,
  type SmtpConfig,
} from "@/lib/integrations/email-transport";
import { setSetting } from "@/lib/settings";
import { audit } from "./audit";

/*
 * E-mail dos avisos (dono, 21/12/2026; decisão D11 de docs/LIMPEZA_GO_LIVE.md;
 * docs/SETTINGS.md, "E-mail dos avisos"). A chave geral `emailEnabled` nasce
 * desligada: desligada, nada sai e nada além do aviso do sino é gravado.
 * Ligada e com o provedor completo, cada aviso do `notify` (menos os só do
 * sino, como as mensagens do chat) também vai ao e-mail do login de quem
 * recebe, no modelo do tipo do aviso e no idioma dele, depois da resposta
 * (`after`); a falha fica no log e na marca `email.lastFailure`, sem
 * derrubar o aviso do sino nem a operação que o gerou.
 *
 * A senha do SMTP é cifrada como a credencial da IA (AES-256-GCM pela chave
 * do servidor, docs/TRANSLATION.md, "Credencial e modelo da IA"): nunca
 * volta para a tela nem para a Auditoria.
 */

export class EmailSettingsError extends Error {}

/* ---- Leitura ---- */

/** A chave geral (linha `emailEnabled` das Configurações). */
export async function emailSwitchOn(): Promise<boolean> {
  return (await readSetting<boolean>("emailEnabled")) === true;
}

export async function readEmailProvider(): Promise<StoredEmailProvider> {
  return storedEmailProviderFrom(await readSetting(EMAIL_PROVIDER_KEY));
}

export async function readEmailTemplates(): Promise<StoredEmailTemplates> {
  return storedEmailTemplatesFrom(await readSetting(EMAIL_TEMPLATES_KEY));
}

/** A senha gravada, decifrada (nula sem senha ou se não abre mais). */
function plainPassword(provider: StoredEmailProvider): string | null {
  if (!provider.password) return null;
  const key = encryptionKey();
  return key ? decryptSecret(provider.password, key) : null;
}

/** O que falta, contando a senha que não abre (chave do servidor trocada). */
function missingOf(
  provider: StoredEmailProvider,
  password: string | null,
): EmailMissing[] {
  return emailProviderMissing({ ...provider, password });
}

/** Endereço do portal nos links: o da tela, ou o de produção da Vercel. */
export function defaultPortalOrigin(env = process.env): string {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host ? `https://${host}` : "";
}

function originOf(provider: StoredEmailProvider) {
  return provider.portalUrl || defaultPortalOrigin();
}

/** Pronto para enviar: o SMTP com a senha decifrada, ou o que falta. */
async function readyToSend(): Promise<
  | { smtp: SmtpConfig; origin: string; missing?: undefined }
  | { smtp?: undefined; origin?: undefined; missing: EmailMissing[] }
> {
  const provider = await readEmailProvider();
  const password = plainPassword(provider);
  const missing = missingOf(provider, password);
  if (missing.length || !provider.port) return { missing };
  return {
    smtp: {
      host: provider.host,
      port: provider.port,
      security: provider.security,
      user: provider.user,
      password,
      fromName: provider.fromName,
      fromAddress: provider.fromAddress,
    },
    origin: originOf(provider),
  };
}

export interface EmailTestResult {
  at: string;
  code: "ok" | "off" | "incomplete" | "no_address" | "failed";
  to: string | null;
  /** Resposta do provedor na falha (sem a senha). */
  error: string | null;
  missing: EmailMissing[];
  by: string | null;
}

export interface EmailFailure {
  at: string;
  error: string;
}

/** Um modelo como a tela mostra: o que vale e se é o padrão. */
export interface EmailTemplateView {
  subject: string;
  body: string;
  custom: boolean;
}

/** O que a tela das Configurações recebe: nada da senha além de quando foi gravada. */
export interface EmailSettingsView {
  enabled: boolean;
  provider: EmailProviderView;
  passwordSet: boolean;
  /** A senha gravada abre com a chave do servidor de hoje. */
  passwordUsable: boolean;
  missing: EmailMissing[];
  defaultOrigin: string;
  templates: Record<EmailTemplateKind, Record<Locale, EmailTemplateView>>;
  lastTest: EmailTestResult | null;
  lastFailure: EmailFailure | null;
}

export async function emailSettingsView(): Promise<EmailSettingsView> {
  const [enabled, provider, stored, lastTest, lastFailure] = await Promise.all([
    emailSwitchOn(),
    readEmailProvider(),
    readEmailTemplates(),
    readSetting<EmailTestResult>(EMAIL_LAST_TEST_KEY),
    readSetting<EmailFailure>(EMAIL_LAST_FAILURE_KEY),
  ]);
  const password = plainPassword(provider);
  const templates = {} as EmailSettingsView["templates"];
  for (const kind of EMAIL_TEMPLATE_KINDS) {
    templates[kind] = {} as Record<Locale, EmailTemplateView>;
    for (const locale of LOCALES) {
      const tpl = emailTemplateFor(stored, kind, locale);
      templates[kind][locale] = { ...tpl, custom: !!stored[kind]?.[locale] };
    }
  }
  return {
    enabled,
    provider: emailProviderView(provider),
    passwordSet: !!provider.password,
    passwordUsable: !provider.password || !!password,
    missing: missingOf(provider, password),
    defaultOrigin: defaultPortalOrigin(),
    templates,
    lastTest: lastTest && typeof lastTest === "object" ? lastTest : null,
    lastFailure:
      lastFailure && typeof lastFailure === "object" ? lastFailure : null,
  };
}

/* ---- Gravação (Configurações → Acesso e manutenção) ---- */

/** O que o formulário manda (campos `email.*`). */
export interface EmailSettingsInput {
  enabled: boolean;
  host: string;
  port: string;
  security: string;
  user: string;
  /** Em branco: mantém a gravada. */
  password: string;
  passwordClear: boolean;
  fromName: string;
  fromAddress: string;
  portalUrl: string;
  templates: Partial<
    Record<
      EmailTemplateKind,
      Partial<Record<Locale, { subject?: string; body?: string }>>
    >
  >;
}

/** Os campos `email.*` do formulário das Configurações. */
export function emailInputFromForm(form: FormData): EmailSettingsInput {
  const str = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v : "";
  };
  const templates: EmailSettingsInput["templates"] = {};
  for (const kind of EMAIL_TEMPLATE_KINDS)
    for (const locale of LOCALES) {
      const subject = form.get(`email.tpl.${kind}.${locale}.subject`);
      const body = form.get(`email.tpl.${kind}.${locale}.body`);
      if (typeof subject !== "string" && typeof body !== "string") continue;
      templates[kind] = {
        ...templates[kind],
        [locale]: {
          subject: typeof subject === "string" ? subject : undefined,
          body: typeof body === "string" ? body : undefined,
        },
      };
    }
  return {
    // A chave vem do campo `emailEnabled` (Sim/Não), como as outras.
    enabled: str("emailEnabled") === "true" || str("emailEnabled") === "on",
    host: str("email.host"),
    port: str("email.port"),
    security: str("email.security"),
    user: str("email.user"),
    password: str("email.password"),
    passwordClear: str("email.passwordClear") === "1",
    fromName: str("email.fromName"),
    fromAddress: str("email.fromAddress"),
    portalUrl: str("email.portalUrl"),
    templates,
  };
}

/** Plano validado: o que muda e o que cada linha vai guardar. */
export interface EmailSettingsPlan {
  enabled: boolean;
  enabledBefore: boolean;
  provider: StoredEmailProvider;
  providerBefore: StoredEmailProvider;
  /** Campos do provedor que mudam ("password" quando a senha entra ou sai). */
  providerChanged: string[];
  templates: StoredEmailTemplates;
  /** "action.pt.subject"… */
  templatesChanged: string[];
}

/** Sem quebra de linha nem caractere de controle (vão para cabeçalhos do e-mail). */
const ONE_LINE = /^[^\u0000-\u001f\u007f]*$/;

function check<T>(schema: z.ZodType<T>, value: unknown, code: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new EmailSettingsError(code);
  return parsed.data;
}

const sameText = (a: string, b: string) =>
  a.replace(/\r\n/g, "\n").trim() === b.replace(/\r\n/g, "\n").trim();

/**
 * Valida tudo antes de gravar (como o resto das Configurações): um valor
 * inválido não deixa nada salvo. Ligar exige o provedor completo.
 */
export async function planEmailSettings(
  input: EmailSettingsInput,
): Promise<EmailSettingsPlan> {
  const [enabledBefore, before, storedBefore] = await Promise.all([
    emailSwitchOn(),
    readEmailProvider(),
    readEmailTemplates(),
  ]);
  const host = check(
    z
      .string()
      .trim()
      .max(255)
      .regex(/^[A-Za-z0-9.-]*$/),
    input.host,
    "email_host_invalid",
  ).toLowerCase();
  const portText = input.port.trim();
  const port =
    portText === ""
      ? null
      : check(
          z.coerce.number().int().min(1).max(65_535),
          portText,
          "email_port_invalid",
        );
  const security = check(
    z.enum(EMAIL_SECURITY),
    input.security || "starttls",
    "email_security_invalid",
  );
  const user = check(
    z.string().trim().max(255).regex(ONE_LINE),
    input.user,
    "email_user_invalid",
  );
  const fromName = check(
    z.string().trim().max(120).regex(ONE_LINE),
    input.fromName,
    "email_name_invalid",
  );
  const fromAddress = check(
    z.union([z.literal(""), z.email().max(255)]),
    input.fromAddress.trim(),
    "email_address_invalid",
  );
  const portalUrl = check(
    z.union([
      z.literal(""),
      z
        .string()
        .max(255)
        .regex(/^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?\/?$/),
    ]),
    input.portalUrl.trim(),
    "email_portal_url_invalid",
  ).replace(/\/+$/, "");
  const password = check(
    z.string().max(500).regex(ONE_LINE),
    input.password,
    "email_password_invalid",
  );

  let stored = before.password;
  let passwordSetAt = before.passwordSetAt;
  let passwordChanged = false;
  if (password) {
    const key = encryptionKey();
    // Sem a chave do servidor, não grava em texto aberto.
    if (!key) throw new EmailSettingsError("email_no_encryption");
    stored = encryptSecret(password, key);
    passwordSetAt = new Date().toISOString();
    passwordChanged = true;
  } else if (input.passwordClear && before.password) {
    stored = null;
    passwordSetAt = null;
    passwordChanged = true;
  }
  const provider: StoredEmailProvider = {
    type: "smtp",
    host,
    port,
    security,
    user,
    fromName,
    fromAddress,
    portalUrl,
    password: stored,
    passwordSetAt,
    updatedAt: before.updatedAt,
    updatedBy: before.updatedBy,
  };
  const providerChanged: string[] = (
    [
      "host",
      "port",
      "security",
      "user",
      "fromName",
      "fromAddress",
      "portalUrl",
    ] as const
  ).filter((k) => provider[k] !== before[k]);
  if (passwordChanged) providerChanged.push("password");

  // Modelos: guarda só o que difere do padrão; em branco volta ao padrão.
  const templates: StoredEmailTemplates = {};
  const templatesChanged: string[] = [];
  for (const kind of EMAIL_TEMPLATE_KINDS)
    for (const locale of LOCALES) {
      const given = input.templates[kind]?.[locale];
      const previous = storedBefore[kind]?.[locale];
      const base = defaultEmailTemplate(kind, locale);
      const entry: { subject?: string; body?: string } = {};
      for (const field of ["subject", "body"] as const) {
        const raw = given?.[field];
        // Campo fora do formulário: fica o gravado.
        if (raw === undefined) {
          if (previous?.[field]) entry[field] = previous[field];
          continue;
        }
        const max = field === "subject" ? EMAIL_SUBJECT_MAX : EMAIL_BODY_MAX;
        const value = raw.replace(/\r\n/g, "\n").trim();
        if (
          value.length > max ||
          (field === "subject" && !ONE_LINE.test(value)) ||
          unknownTemplateVars(value).length
        )
          throw new EmailSettingsError("email_template_invalid");
        if (value && !sameText(value, base[field])) entry[field] = value;
        if ((entry[field] ?? "") !== (previous?.[field] ?? ""))
          templatesChanged.push(`${kind}.${locale}.${field}`);
      }
      if (entry.subject || entry.body)
        templates[kind] = { ...templates[kind], [locale]: entry };
    }

  const enabled = input.enabled;
  if (enabled && missingOf(provider, plainPassword(provider)).length)
    throw new EmailSettingsError("email_incomplete");
  return {
    enabled,
    enabledBefore,
    provider,
    providerBefore: before,
    providerChanged,
    templates,
    templatesChanged,
  };
}

/** O provedor como entra na Auditoria: sem a senha, nem a cifrada. */
function auditView(p: StoredEmailProvider) {
  return { ...emailProviderView(p), passwordSet: !!p.password };
}

/** Grava o plano e registra na Auditoria o que mudou (nunca a senha). */
export async function saveEmailSettings(plan: EmailSettingsPlan, user: User) {
  if (plan.providerChanged.length) {
    const next = {
      ...plan.provider,
      updatedAt: new Date().toISOString(),
      updatedBy: user.id,
    };
    await writeSetting(EMAIL_PROVIDER_KEY, next);
    await audit(
      user,
      "settings.email_provider",
      "settings",
      EMAIL_PROVIDER_KEY,
      `Provedor de e-mail: ${plan.providerChanged.join(", ")}`,
      auditView(plan.providerBefore),
      auditView(next),
    );
  }
  if (plan.templatesChanged.length) {
    await writeSetting(EMAIL_TEMPLATES_KEY, plan.templates);
    await audit(
      user,
      "settings.email_templates",
      "settings",
      EMAIL_TEMPLATES_KEY,
      `Modelos de e-mail: ${plan.templatesChanged.join(", ")}`,
      null,
      { changed: plan.templatesChanged },
    );
  }
  if (plan.enabled !== plan.enabledBefore) {
    await setSetting("emailEnabled", plan.enabled);
    await audit(
      user,
      plan.enabled ? "settings.email_enabled" : "settings.email_disabled",
      "settings",
      "emailEnabled",
      plan.enabled
        ? "Envio dos avisos por e-mail ligado"
        : "Envio dos avisos por e-mail desligado",
    );
  }
}

/* ---- Envio ---- */

/** Um aviso pronto (no idioma de quem recebe) para ir também por e-mail. */
export interface NoticeEmail {
  user: User;
  subject: string;
  body: string;
}

export interface NoticeEmailMeta {
  kind: NotificationKind;
  link: string | null;
}

export interface NoticeEmailResult {
  sent: number;
  failed: number;
  skipped: "off" | "incomplete" | null;
}

/** O pedido do link do aviso (`/app/orders/<id>` ou o pedido no passo). */
const ORDER_IN_LINK =
  /^\/app\/(?:orders|flow\/[a-z-]+\/[a-z-]+)\/([0-9a-zA-Z_-]{8,64})(?:[/?#]|$)/;

async function orderNumberOf(link: string | null): Promise<string> {
  const id = link?.match(ORDER_IN_LINK)?.[1];
  if (!id) return "";
  const order = await getStore()
    .get("orders", id)
    .catch(() => null);
  return order?.number ? String(order.number) : "";
}

/** A resposta do provedor, curta e sem a senha. */
function errorText(error: unknown, password: string | null): string {
  let text = error instanceof Error ? error.message : String(error);
  if (password) text = text.split(password).join("***");
  return text.replace(/\s+/g, " ").trim().slice(0, 300) || "erro";
}

/** Marca da última falha: uma gravação a cada 10 minutos por instância. */
const FAILURE_MARK_MS = 10 * 60_000;
let failureMarkedAt = 0;

async function recordFailure(text: string) {
  console.warn(`[email] aviso não enviado: ${text}`);
  if (Date.now() - failureMarkedAt < FAILURE_MARK_MS) return;
  failureMarkedAt = Date.now();
  await writeSetting(EMAIL_LAST_FAILURE_KEY, {
    at: new Date().toISOString(),
    error: text,
  } satisfies EmailFailure).catch(() => undefined);
}

/** Volta a gravar a marca de falha já (testes). */
export function forgetEmailFailureMark() {
  failureMarkedAt = 0;
}

/**
 * Envia os e-mails de um aviso. Desligado: nada (só a leitura da chave).
 * Ligado sem o provedor completo: nada também. Cada falha fica no log; o
 * resto do lote segue.
 */
export async function sendNoticeEmails(
  items: NoticeEmail[],
  meta: NoticeEmailMeta,
): Promise<NoticeEmailResult> {
  const result: NoticeEmailResult = { sent: 0, failed: 0, skipped: null };
  if (!items.length) return result;
  if (!(await emailSwitchOn())) return { ...result, skipped: "off" };
  const ready = await readyToSend();
  if (!ready.smtp) return { ...result, skipped: "incomplete" };
  const recipients = items.filter((i) => hasMailbox(i.user.email));
  if (!recipients.length) return result;
  const [templates, pedido] = await Promise.all([
    readEmailTemplates(),
    orderNumberOf(meta.link),
  ]);
  const link = absoluteNoticeLink(ready.origin, meta.link);
  let transport;
  try {
    transport = await openSmtpTransport(ready.smtp);
  } catch (error) {
    result.failed = recipients.length;
    await recordFailure(errorText(error, ready.smtp.password));
    return result;
  }
  try {
    for (const item of recipients) {
      const locale = isLocale(item.user.locale) ? item.user.locale : "pt";
      const mail = renderEmailTemplate(
        emailTemplateFor(templates, meta.kind, locale),
        {
          nome: item.user.name,
          assunto: item.subject,
          mensagem: item.body,
          link,
          pedido,
        },
      );
      try {
        await transport.send({
          to: item.user.email,
          subject: mail.subject,
          text: mail.body,
          html: emailHtml(mail.body),
        });
        result.sent++;
      } catch (error) {
        result.failed++;
        await recordFailure(errorText(error, ready.smtp.password));
      }
    }
  } finally {
    transport.close();
  }
  return result;
}

/**
 * Agenda o envio para depois da resposta (a tela e o job não esperam o
 * provedor). Fora de uma requisição (teste, script), envia agora.
 */
export async function sendNoticeEmailsLater(
  items: NoticeEmail[],
  meta: NoticeEmailMeta,
): Promise<void> {
  if (!items.length) return;
  const task = async () => {
    try {
      await sendNoticeEmails(items, meta);
    } catch (error) {
      console.warn("[email] envio dos avisos", error);
    }
  };
  try {
    after(task);
  } catch {
    await task();
  }
}

/**
 * "Enviar um e-mail de teste": para o próprio e-mail do administrador, no
 * modelo Aviso, só com a chave ligada e o provedor completo. O resultado
 * (com a resposta do provedor na falha) fica em `email.lastTest`, que a tela
 * mostra.
 */
export async function sendTestEmail(admin: User): Promise<EmailTestResult> {
  const base: EmailTestResult = {
    at: new Date().toISOString(),
    code: "ok",
    to: hasMailbox(admin.email) ? admin.email : null,
    error: null,
    missing: [],
    by: admin.id,
  };
  let result: EmailTestResult;
  if (!(await emailSwitchOn())) result = { ...base, code: "off" };
  else {
    const ready = await readyToSend();
    if (!ready.smtp)
      result = { ...base, code: "incomplete", missing: ready.missing };
    else if (!base.to) result = { ...base, code: "no_address" };
    else {
      const locale = isLocale(admin.locale) ? admin.locale : "pt";
      const t = translator(locale);
      const mail = renderEmailTemplate(
        emailTemplateFor(await readEmailTemplates(), "info", locale),
        {
          nome: admin.name,
          assunto: t("emailNotice.test.subject"),
          mensagem: t("emailNotice.test.body"),
          link: absoluteNoticeLink(ready.origin, "/app/settings"),
          pedido: "",
        },
      );
      try {
        const transport = await openSmtpTransport(ready.smtp);
        try {
          await transport.send({
            to: base.to,
            subject: mail.subject,
            text: mail.body,
            html: emailHtml(mail.body),
          });
        } finally {
          transport.close();
        }
        result = base;
      } catch (error) {
        result = {
          ...base,
          code: "failed",
          error: errorText(error, ready.smtp.password),
        };
      }
    }
  }
  await writeSetting(EMAIL_LAST_TEST_KEY, result);
  await audit(
    admin,
    "settings.email_test",
    "settings",
    EMAIL_LAST_TEST_KEY,
    `E-mail de teste: ${result.code}`,
    null,
    { code: result.code, to: result.to },
  );
  return result;
}
