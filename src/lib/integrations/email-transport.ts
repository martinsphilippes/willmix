import "server-only";

import type { EmailSecurity } from "@/lib/email-notices";

/*
 * Envio do e-mail pelo SMTP do provedor (dono, 21/12/2026, D11;
 * docs/SETTINGS.md, "E-mail dos avisos"). O mesmo SMTP do Supabase Auth
 * serve: os dados vêm das Configurações (senha decifrada só aqui, na hora).
 * O nodemailer é carregado só quando há o que enviar. Os testes trocam este
 * módulo inteiro (vi.mock) e veem o que sairia.
 */

export interface SmtpConfig {
  host: string;
  port: number;
  security: EmailSecurity;
  user: string;
  password: string | null;
  fromName: string;
  fromAddress: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface MailTransport {
  send(message: MailMessage): Promise<void>;
  close(): void;
}

/** Prazo de cada etapa da conversa com o servidor: o envio nunca prende a função. */
const TIMEOUT_MS = 15_000;

/** Uma conexão para o lote de e-mails de um aviso (todos os destinatários). */
export async function openSmtpTransport(
  config: SmtpConfig,
): Promise<MailTransport> {
  const nodemailer = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    // SSL/TLS direto (465); STARTTLS (587) sobe a cifra e não aceita sem ela.
    secure: config.security === "ssl",
    requireTLS: config.security === "starttls",
    auth: config.user
      ? { user: config.user, pass: config.password ?? "" }
      : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  return {
    async send(message) {
      await transporter.sendMail({
        from: {
          name: config.fromName || "Wellmix",
          address: config.fromAddress,
        },
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    },
    close() {
      transporter.close();
    },
  };
}
