"use client";

import { useActionState } from "react";
import {
  resetCompanyPasswordAction,
  type CompanyPasswordState,
} from "@/app/app/actions/company-team";
import { SubmitButton } from "./submit-button";
import { Field, Input } from "./ui";

/*
 * Senha provisória nova de um usuário da empresa (dono, 19/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 15): o master confere a senha sugerida (ou
 * digita outra) e grava; a resposta mostra o login e a senha para ele passar
 * à pessoa, que troca no próximo acesso.
 */

export interface CompanyUserPasswordTexts {
  open: string;
  password: string;
  passwordHint: string;
  submit: string;
  working: string;
  confirm: string;
  done: string;
  loginLabel: string;
}

const INITIAL: CompanyPasswordState = {
  ok: false,
  message: null,
  login: null,
  password: null,
};

export function CompanyUserPassword({
  userId,
  suggestedPassword,
  minPassword,
  texts,
}: {
  userId: string;
  suggestedPassword: string;
  minPassword: number;
  texts: CompanyUserPasswordTexts;
}) {
  const [state, action] = useActionState(resetCompanyPasswordAction, INITIAL);
  return (
    <details data-company-user-reset open={state.ok || undefined}>
      <summary className="cursor-pointer rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
        {texts.open}
      </summary>
      {state.ok && state.login && state.password ? (
        <div
          className="mt-2 space-y-1 rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-950"
          role="status"
          data-company-user-reset-done=""
        >
          <p className="font-semibold">{texts.done}</p>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5">
            <dt className="text-emerald-800">{texts.loginLabel}</dt>
            <dd className="break-all font-mono">{state.login}</dd>
            <dt className="text-emerald-800">{texts.password}</dt>
            <dd
              className="break-all font-mono"
              data-company-user-reset-password=""
            >
              {state.password}
            </dd>
          </dl>
        </div>
      ) : (
        <form action={action} className="mt-2 flex flex-wrap items-end gap-2">
          <input type="hidden" name="userId" value={userId} />
          <Field label={texts.password} hint={texts.passwordHint}>
            <Input
              name="password"
              type="text"
              defaultValue={suggestedPassword}
              required
              minLength={minPassword}
              maxLength={128}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </Field>
          <SubmitButton
            variant="primary"
            className="px-2.5 py-1 text-xs"
            pendingText={texts.working}
            confirmText={texts.confirm}
          >
            {texts.submit}
          </SubmitButton>
          {state.message ? (
            <p className="w-full text-red-700" role="alert">
              {state.message}
            </p>
          ) : null}
        </form>
      )}
    </details>
  );
}
