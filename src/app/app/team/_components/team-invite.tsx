"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { teamInviteAction } from "../../actions/access-state";

/*
 * Convite de primeiro acesso (dono, 15/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 14), igual na página da pessoa e no painel lateral da lista da
 * Equipe Interna: "Enviar convite por e-mail" (o Supabase manda o e-mail com
 * o link para definir a senha) e "Gerar link para copiar" (o mesmo link na
 * tela, para o administrador mandar direto à pessoa, por WhatsApp ou outro
 * canal; nenhum e-mail sai). Só o administrador recebe este quadro.
 */

export interface TeamInviteTexts {
  title: string;
  send: string;
  confirm: string;
  sent: string;
  generate: string;
  confirmLink: string;
  linkReady: string;
  copy: string;
  copied: string;
  hint: string;
  noEmail: string;
  suspended: string;
  /** Texto de cada código de erro (`team.error.*`). */
  errors: Record<string, string>;
  fallbackError: string;
}

export function TeamInvite({
  userId,
  login,
  block,
  texts,
}: {
  userId: string;
  login: string;
  /** Por que não pode (sem e-mail, login suspenso); null = pode. */
  block: "invite_no_email" | "invite_suspended" | null;
  texts: TeamInviteTexts;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<
    | { kind: "sent" }
    | { kind: "link"; link: string }
    | { kind: "error"; text: string }
    | null
  >(null);
  const [copied, setCopied] = useState(false);
  const fill = (text: string) => text.replace("{login}", login);

  function run(mode: "email" | "link") {
    if (
      !window.confirm(
        fill(mode === "email" ? texts.confirm : texts.confirmLink),
      )
    )
      return;
    setCopied(false);
    setResult(null);
    start(async () => {
      const out = await teamInviteAction({ userId, mode });
      if (!out.ok)
        setResult({
          kind: "error",
          text: texts.errors[out.error] ?? texts.fallbackError,
        });
      else if (mode === "link" && out.link)
        setResult({ kind: "link", link: out.link });
      else setResult({ kind: "sent" });
    });
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Sem a API de cópia: o link segue selecionável no campo.
      setCopied(false);
    }
  }

  return (
    <div
      className="flex flex-col gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
      data-team-invite={block ?? "ready"}
    >
      <span className="font-semibold text-zinc-900">{texts.title}</span>
      {block ? (
        <span className="text-xs text-zinc-500">
          {block === "invite_no_email" ? texts.noEmail : texts.suspended}
        </span>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              className="px-2.5 py-1 text-xs"
              disabled={pending}
              onClick={() => run("email")}
              data-team-invite-send
            >
              {texts.send}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="px-2.5 py-1 text-xs"
              disabled={pending}
              onClick={() => run("link")}
              data-team-invite-link
            >
              {texts.generate}
            </Button>
          </div>
          {result?.kind === "sent" ? (
            <span
              className="text-xs font-medium text-emerald-700"
              role="status"
              data-team-invite-saved
            >
              {fill(texts.sent)}
            </span>
          ) : null}
          {result?.kind === "error" ? (
            <span
              className="text-xs font-medium text-red-700"
              role="alert"
              data-team-invite-error
            >
              {result.text}
            </span>
          ) : null}
          {result?.kind === "link" ? (
            <div className="flex flex-col gap-1" data-team-invite-result>
              <span className="text-xs text-zinc-600">
                {fill(texts.linkReady)}
              </span>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={result.link}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 font-mono text-xs text-zinc-800"
                  aria-label={texts.generate}
                  data-no-translate
                  data-team-invite-url
                />
                <Button
                  type="button"
                  className="px-2.5 py-1 text-xs"
                  onClick={() => void copy(result.link)}
                  data-team-invite-copy
                >
                  {copied ? texts.copied : texts.copy}
                </Button>
              </div>
            </div>
          ) : null}
          <span className="text-xs text-zinc-500">{texts.hint}</span>
        </>
      )}
    </div>
  );
}
