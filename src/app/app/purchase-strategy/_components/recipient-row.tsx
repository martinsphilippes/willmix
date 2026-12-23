"use client";

import Link from "next/link";
import {
  PartnerLoginFix,
  type PartnerLoginFixTexts,
} from "@/components/partner-login-fix";
import { Badge, linkClass } from "@/components/ui";
import type { RecipientCheck } from "@/lib/purchase-recipients";

/*
 * Um destinatário da cotação na Estratégia de compra (o card da solicitação
 * e o bloco por fornecedor e família): a caixa, o cadastro, o que falta a
 * quem não pode receber e, para o administrador, o login gerado ali.
 */

export interface RecipientTexts {
  checking: string;
  /** "{n} login(s)" */
  logins: string;
  ok: string;
  issues: Record<string, string>;
  warnings: Record<string, string>;
  fix: string;
}

export interface PartnerLoginSetup {
  texts: PartnerLoginFixTexts;
  minPassword: number;
}

/** A conferência do parceiro agora (nula: a leitura falhou). */
export async function fetchRecipientCheck(
  partyId: string,
): Promise<RecipientCheck | null> {
  const res = await fetch(
    `/api/purchase-strategy/recipient?id=${encodeURIComponent(partyId)}`,
  );
  if (!res.ok) return null;
  return ((await res.json()) as { check: RecipientCheck }).check;
}

export function RecipientRow({
  id,
  check,
  checking,
  marked,
  onMark,
  badge,
  texts,
  partnerLogin,
  loginOpen,
  onLoginOpen,
  onLoginCreated,
}: {
  id: string;
  check: RecipientCheck | undefined;
  checking: boolean;
  marked: boolean;
  /** Nulo: o destinatário é fixo (sem caixa). */
  onMark: ((on: boolean) => void) | null;
  badge: string | null;
  texts: RecipientTexts;
  partnerLogin: PartnerLoginSetup | null;
  /** Fica aberto depois de Apto, com o login e a senha para copiar. */
  loginOpen: boolean;
  onLoginOpen: () => void;
  onLoginCreated: () => void;
}) {
  return (
    <li
      className="flex flex-wrap items-start gap-x-2 gap-y-0.5 py-1"
      data-strategy-recipient={id}
      data-strategy-recipient-ok={check?.ok ? "1" : "0"}
    >
      {onMark ? (
        <input
          type="checkbox"
          checked={marked}
          onChange={(e) => onMark(e.target.checked)}
          className="mt-0.5 h-3.5 w-3.5 accent-brand-600 pointer-coarse:h-5 pointer-coarse:w-5"
          aria-label={check?.name ?? id}
          data-strategy-recipient-box={id}
        />
      ) : null}
      <span className="min-w-0 flex-1 text-xs">
        <span className="break-words font-medium text-zinc-900">
          {check?.name ?? id}
        </span>
        {check ? (
          <span className="text-xs text-zinc-500">
            {" "}
            · {check.typeLabel}
            {check.country ? ` · ${check.country}` : ""} ·{" "}
            {texts.logins.replace("{n}", String(check.logins))}
          </span>
        ) : null}
        {badge ? (
          <Badge tone="brand" className="ml-1">
            {badge}
          </Badge>
        ) : null}
        {checking && !check ? (
          <span className="block text-xs text-zinc-500">{texts.checking}</span>
        ) : null}
        {check ? (
          <span className="block text-xs">
            {check.ok ? (
              <span className="text-emerald-700">{texts.ok}</span>
            ) : (
              <span className="text-amber-800" data-strategy-recipient-issues>
                {check.issues.map((i) => texts.issues[i] ?? i).join(" ")}{" "}
                <Link
                  href={`/app/parties/${check.partyId}`}
                  className={linkClass}
                >
                  {texts.fix}
                </Link>
              </span>
            )}
            {check.warnings.map((w) => (
              <span key={w} className="block text-zinc-500">
                {texts.warnings[w] ?? w}
              </span>
            ))}
          </span>
        ) : null}
        {/* Gerar o login aqui (administrador; dono, 20/11/2026). */}
        {partnerLogin &&
        check &&
        (check.issues.includes("no_login") || loginOpen) ? (
          <PartnerLoginFix
            partyId={id}
            partyName={check.name}
            minPassword={partnerLogin.minPassword}
            texts={partnerLogin.texts}
            onOpen={onLoginOpen}
            onCreated={onLoginCreated}
          />
        ) : null}
      </span>
    </li>
  );
}
