import { LOCALES, NOTIFICATION_KINDS, type Locale } from "@/lib/db/schema";
import type { NotificationKind } from "@/lib/db/schema";
import { translator } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { isLoginName } from "@/lib/auth/login-id";

/*
 * E-mail dos avisos (dono, 21/12/2026; decisão D11 de docs/LIMPEZA_GO_LIVE.md
 * e docs/SETTINGS.md, "E-mail dos avisos"): a configuração do provedor
 * (SMTP), os modelos das mensagens e a chave geral `emailEnabled`, que nasce
 * desligada. Este módulo é só regra (sem banco): o que está completo, o
 * modelo de cada tipo de aviso e idioma e a troca das variáveis. A leitura,
 * a gravação e o envio ficam em `src/lib/services/email-notices.ts`.
 */

/** Linhas da tabela `settings` (fora das Configurações que vão para a tela). */
export const EMAIL_PROVIDER_KEY = "email.provider";
export const EMAIL_TEMPLATES_KEY = "email.templates";
export const EMAIL_LAST_TEST_KEY = "email.lastTest";
export const EMAIL_LAST_FAILURE_KEY = "email.lastFailure";

/** SSL/TLS direto (porta 465) ou STARTTLS (porta 587). */
export const EMAIL_SECURITY = ["ssl", "starttls"] as const;
export type EmailSecurity = (typeof EMAIL_SECURITY)[number];

/**
 * Como o provedor fica gravado. A senha (ou a chave da API usada como senha
 * do SMTP) vai cifrada ("v1:iv:tag:dados", `encryptSecret`) e nunca volta
 * para a tela: a tela só sabe quando foi gravada.
 */
export interface StoredEmailProvider {
  /** Só SMTP hoje (o mesmo do Supabase Auth); o campo deixa lugar a outro tipo. */
  type: "smtp";
  host: string;
  port: number | null;
  security: EmailSecurity;
  user: string;
  fromName: string;
  fromAddress: string;
  /** Endereço do portal nos links do e-mail (em branco: o de produção da Vercel). */
  portalUrl: string;
  password: string | null;
  passwordSetAt: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** O que a tela vê do provedor: tudo menos a senha. */
export type EmailProviderView = Omit<StoredEmailProvider, "password">;

export const EMPTY_EMAIL_PROVIDER: StoredEmailProvider = {
  type: "smtp",
  host: "",
  port: 587,
  security: "starttls",
  user: "",
  fromName: "Wellmix",
  fromAddress: "",
  portalUrl: "",
  password: null,
  passwordSetAt: null,
  updatedAt: null,
  updatedBy: null,
};

const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/** O valor gravado, completado com o vazio (linha ausente ou antiga). */
export function storedEmailProviderFrom(value: unknown): StoredEmailProvider {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { ...EMPTY_EMAIL_PROVIDER };
  const v = value as Partial<StoredEmailProvider>;
  const port = Number(v.port);
  return {
    type: "smtp",
    host: text(v.host, 255),
    port: Number.isInteger(port) && port > 0 && port < 65_536 ? port : null,
    security: v.security === "ssl" ? "ssl" : "starttls",
    user: text(v.user, 255),
    fromName: text(v.fromName, 120),
    fromAddress: text(v.fromAddress, 255),
    portalUrl: text(v.portalUrl, 255),
    password:
      typeof v.password === "string" && v.password.startsWith("v1:")
        ? v.password
        : null,
    passwordSetAt: typeof v.passwordSetAt === "string" ? v.passwordSetAt : null,
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : null,
    updatedBy: typeof v.updatedBy === "string" ? v.updatedBy : null,
  };
}

/** Tira a senha (a cifrada também) do que vai para a tela. */
export function emailProviderView(
  stored: StoredEmailProvider,
): EmailProviderView {
  const view: Partial<StoredEmailProvider> = { ...stored };
  delete view.password;
  return view as EmailProviderView;
}

/** O que falta para enviar (vazio = completo). */
export type EmailMissing = "host" | "port" | "fromAddress" | "password";

/**
 * Completo: servidor, porta e e-mail do remetente; com usuário, também a
 * senha (SMTP sem autenticação, só de servidor que aceita sem ela).
 */
export function emailProviderMissing(
  p: Pick<
    StoredEmailProvider,
    "host" | "port" | "fromAddress" | "user" | "password"
  >,
): EmailMissing[] {
  const out: EmailMissing[] = [];
  if (!p.host) out.push("host");
  if (!p.port) out.push("port");
  if (!p.fromAddress) out.push("fromAddress");
  if (p.user && !p.password) out.push("password");
  return out;
}

/* ---- Modelos ---- */

/**
 * Um modelo por tipo de aviso: o portal manda os avisos (cerca de 200
 * textos diferentes, de ~70 arquivos) todos pelo `notify`, com assunto e
 * texto livres e um destes quatro tipos. O modelo do tipo embrulha o assunto
 * e o texto do aviso, no idioma de quem recebe.
 */
export const EMAIL_TEMPLATE_KINDS = NOTIFICATION_KINDS;
export type EmailTemplateKind = NotificationKind;

/** Variáveis aceitas no assunto e no texto. */
export const EMAIL_TEMPLATE_VARS = [
  "nome",
  "assunto",
  "mensagem",
  "link",
  "pedido",
] as const;
export type EmailTemplateVar = (typeof EMAIL_TEMPLATE_VARS)[number];

export const EMAIL_SUBJECT_MAX = 200;
export const EMAIL_BODY_MAX = 5_000;

export interface EmailTemplate {
  subject: string;
  body: string;
}

/** Só os modelos alterados; o que falta é o padrão. */
export type StoredEmailTemplates = Partial<
  Record<EmailTemplateKind, Partial<Record<Locale, Partial<EmailTemplate>>>>
>;

/** O modelo padrão de um tipo e idioma (textos de src/i18n/modules/email-notices.ts). */
export function defaultEmailTemplate(
  kind: EmailTemplateKind,
  locale: Locale,
): EmailTemplate {
  const t = translator(locale);
  return {
    subject: t(`emailNotice.tpl.${kind}.subject` as DictionaryKey),
    body: t(`emailNotice.tpl.${kind}.body` as DictionaryKey),
  };
}

/** O valor gravado, só com tipos, idiomas e textos válidos. */
export function storedEmailTemplatesFrom(value: unknown): StoredEmailTemplates {
  const out: StoredEmailTemplates = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const kind of EMAIL_TEMPLATE_KINDS) {
    const byLocale = (value as Record<string, unknown>)[kind];
    if (!byLocale || typeof byLocale !== "object") continue;
    for (const locale of LOCALES) {
      const tpl = (byLocale as Record<string, unknown>)[locale];
      if (!tpl || typeof tpl !== "object") continue;
      const { subject, body } = tpl as Partial<EmailTemplate>;
      const entry: Partial<EmailTemplate> = {};
      if (typeof subject === "string" && subject.trim())
        entry.subject = subject.slice(0, EMAIL_SUBJECT_MAX);
      if (typeof body === "string" && body.trim())
        entry.body = body.slice(0, EMAIL_BODY_MAX);
      if (entry.subject || entry.body)
        out[kind] = { ...out[kind], [locale]: entry };
    }
  }
  return out;
}

/** O modelo que vale: o alterado, campo a campo, ou o padrão. */
export function emailTemplateFor(
  stored: StoredEmailTemplates,
  kind: EmailTemplateKind,
  locale: Locale,
): EmailTemplate {
  const base = defaultEmailTemplate(kind, locale);
  const own = stored[kind]?.[locale];
  return {
    subject: own?.subject ?? base.subject,
    body: own?.body ?? base.body,
  };
}

const VAR = /\{([a-zA-Z_]+)\}/g;

/** Variáveis entre chaves que o modelo usa e o portal não conhece. */
export function unknownTemplateVars(value: string): string[] {
  const known = new Set<string>(EMAIL_TEMPLATE_VARS);
  return [...value.matchAll(VAR)]
    .map((m) => m[1])
    .filter((name) => !known.has(name));
}

/**
 * Troca as variáveis. As desconhecidas ficam como estão (a gravação já as
 * recusa) e as linhas em branco repetidas (texto do aviso vazio) viram uma.
 */
export function renderEmailTemplate(
  tpl: EmailTemplate,
  vars: Record<EmailTemplateVar, string>,
): EmailTemplate {
  const fill = (value: string) =>
    value.replace(VAR, (whole, name: string) =>
      name in vars ? vars[name as EmailTemplateVar] : whole,
    );
  return {
    // Assunto numa linha só (cabeçalho do e-mail).
    subject: fill(tpl.subject)
      .replace(/\s*[\r\n]+\s*/g, " ")
      .trim()
      .slice(0, 250),
    body: fill(tpl.body)
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  };
}

/** O texto do e-mail em HTML simples: escapado, com quebras e os links clicáveis. */
export function emailHtml(body: string): string {
  const escaped = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const linked = escaped.replace(
    /https?:\/\/[^\s<]+/g,
    (url) => `<a href="${url}">${url}</a>`,
  );
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#18181b">${linked.replace(/\n/g, "<br>")}</div>`;
}

/**
 * O link do aviso com o endereço do portal na frente (só caminho do portal);
 * sem link, a entrada do portal. Sem endereço, fica o caminho.
 */
export function absoluteNoticeLink(
  origin: string,
  link: string | null | undefined,
): string {
  const path = link && /^\/app(?:[/?#]|$)/.test(link) ? link : "/app";
  return origin ? `${origin.replace(/\/+$/, "")}${path}` : path;
}

/** Login com caixa de e-mail (o login por nome de usuário não tem para onde mandar). */
export function hasMailbox(email: string | null | undefined): boolean {
  return (
    !!email && !isLoginName(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}
