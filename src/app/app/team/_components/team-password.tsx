"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { teamPasswordAction } from "../../actions/access-state";

/*
 * Senha definida pelo administrador (dono, 21/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 16), igual na página da pessoa e no painel lateral da lista da
 * Equipe Interna: o administrador escreve a senha nova e ela já vale. Com
 * "Pedir a troca no próximo acesso", a pessoa entra com ela e define a
 * própria. Só o administrador recebe este quadro; o próprio login, não.
 */

export interface TeamPasswordTexts {
  title: string;
  label: string;
  show: string;
  hide: string;
  mustChange: string;
  save: string;
  confirm: string;
  saved: string;
  hint: string;
  self: string;
  /** Texto de cada código de erro (`team.error.*`). */
  errors: Record<string, string>;
  fallbackError: string;
}

export function TeamPassword({
  userId,
  login,
  self,
  minLength,
  texts,
}: {
  userId: string;
  login: string;
  /** O próprio login (a senha dele é em "Trocar senha"). */
  self: boolean;
  minLength: number;
  texts: TeamPasswordTexts;
}) {
  const [pending, start] = useTransition();
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [mustChange, setMustChange] = useState(false);
  const [result, setResult] = useState<
    { kind: "saved" } | { kind: "error"; text: string } | null
  >(null);
  const fill = (text: string) => text.replace("{login}", login);

  function save() {
    if (password.length < minLength) {
      setResult({
        kind: "error",
        text: texts.errors.user_password_short ?? texts.fallbackError,
      });
      return;
    }
    if (!window.confirm(fill(texts.confirm))) return;
    setResult(null);
    start(async () => {
      const out = await teamPasswordAction({ userId, password, mustChange });
      if (!out.ok)
        setResult({
          kind: "error",
          text: texts.errors[out.error] ?? texts.fallbackError,
        });
      else setResult({ kind: "saved" });
    });
  }

  return (
    <div
      className="flex flex-col gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
      data-team-password={self ? "self" : "ready"}
    >
      <span className="font-semibold text-zinc-900">{texts.title}</span>
      {self ? (
        <span className="text-xs text-zinc-500">{texts.self}</span>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type={visible ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.currentTarget.value);
                setResult(null);
              }}
              autoComplete="new-password"
              minLength={minLength}
              maxLength={128}
              aria-label={texts.label}
              placeholder={texts.label}
              className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-2 py-1 text-sm text-zinc-900"
              data-no-translate
              data-team-password-input
            />
            <Button
              type="button"
              variant="secondary"
              className="px-2.5 py-1 text-xs"
              onClick={() => setVisible((v) => !v)}
              data-team-password-show
            >
              {visible ? texts.hide : texts.show}
            </Button>
            <Button
              type="button"
              className="px-2.5 py-1 text-xs"
              disabled={pending || !password}
              onClick={save}
              data-team-password-save
            >
              {texts.save}
            </Button>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-700">
            <input
              type="checkbox"
              checked={mustChange}
              onChange={(e) => setMustChange(e.currentTarget.checked)}
              data-team-password-must-change
            />
            {texts.mustChange}
          </label>
          {result?.kind === "saved" ? (
            <span
              className="text-xs font-medium text-emerald-700"
              role="status"
              data-team-password-saved
            >
              {fill(texts.saved)}
            </span>
          ) : null}
          {result?.kind === "error" ? (
            <span
              className="text-xs font-medium text-red-700"
              role="alert"
              data-team-password-error
            >
              {result.text}
            </span>
          ) : null}
          <span className="text-xs text-zinc-500">{texts.hint}</span>
        </>
      )}
    </div>
  );
}
