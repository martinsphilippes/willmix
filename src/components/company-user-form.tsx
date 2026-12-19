"use client";

import { useActionState, useState } from "react";
import {
  createCompanyLoginAction,
  type CompanyLoginState,
} from "@/app/app/actions/company-team";
import { SubmitButton } from "./submit-button";
import { Button, Field, Input, Select } from "./ui";

/*
 * Novo usuário da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção
 * 15): o master do parceiro informa o login (e-mail ou nome de usuário), o
 * nome, a senha provisória e o idioma. A resposta mostra o login e a senha
 * para ele passar à pessoa, que troca a senha no 1º acesso.
 */

export interface CompanyUserFormTexts {
  login: string;
  loginHint: string;
  name: string;
  password: string;
  passwordHint: string;
  locale: string;
  localeNames: Record<string, string>;
  submit: string;
  working: string;
  done: string;
  changeHint: string;
  portal: string;
  loginLabel: string;
  passwordLabel: string;
  copy: string;
  copied: string;
  copyFailed: string;
  another: string;
}

const INITIAL: CompanyLoginState = {
  ok: false,
  message: null,
  login: null,
  password: null,
  values: null,
};

export function CompanyUserForm({
  suggestedPassword,
  defaultLocale,
  minPassword,
  texts,
}: {
  suggestedPassword: string;
  defaultLocale: string;
  minPassword: number;
  texts: CompanyUserFormTexts;
}) {
  const [state, action] = useActionState(createCompanyLoginAction, INITIAL);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  if (state.ok && state.login && state.password) {
    const created = { login: state.login, password: state.password };
    return (
      <div
        className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950"
        role="status"
        data-company-user-done=""
      >
        <p className="font-semibold">{texts.done}</p>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5">
          <dt className="text-emerald-800">{texts.loginLabel}</dt>
          <dd className="break-all font-mono" data-company-user-created="">
            {created.login}
          </dd>
          <dt className="text-emerald-800">{texts.passwordLabel}</dt>
          <dd className="break-all font-mono" data-company-user-password="">
            {created.password}
          </dd>
        </dl>
        <p className="text-emerald-800">{texts.changeHint}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={async () => {
              const text = [
                `${texts.portal}: ${window.location.origin}/login`,
                `${texts.loginLabel}: ${created.login}`,
                `${texts.passwordLabel}: ${created.password}`,
              ].join("\n");
              try {
                await navigator.clipboard.writeText(text);
                setCopy("copied");
                setTimeout(() => setCopy("idle"), 2500);
              } catch {
                // Sem a API de cópia: o login e a senha estão à vista.
                setCopy("failed");
              }
            }}
          >
            {copy === "copied" ? `${texts.copied} ✓` : texts.copy}
          </Button>
          <Button
            type="button"
            variant="ghost"
            // Recarrega: formulário em branco e uma senha sugerida nova.
            onClick={() => window.location.reload()}
            data-company-user-another=""
          >
            {texts.another}
          </Button>
        </div>
        {copy === "failed" ? (
          <p className="text-amber-800">{texts.copyFailed}</p>
        ) : null}
      </div>
    );
  }

  // No erro, o que foi digitado continua nos campos.
  const values = state.values ?? {
    login: "",
    name: "",
    locale: defaultLocale,
  };
  return (
    <form action={action} className="space-y-3" data-company-user-form="">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={texts.name}>
          <Input
            name="name"
            defaultValue={values.name}
            required
            minLength={2}
            maxLength={120}
            autoComplete="off"
          />
        </Field>
        <Field label={texts.login} hint={texts.loginHint}>
          <Input
            name="login"
            defaultValue={values.login}
            required
            minLength={3}
            maxLength={254}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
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
        {/* Só os idiomas do país da empresa; com um só, não há escolha. */}
        {Object.keys(texts.localeNames).length > 1 ? (
          <Field label={texts.locale}>
            <Select name="locale" defaultValue={values.locale}>
              {Object.entries(texts.localeNames).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <input
            type="hidden"
            name="locale"
            value={Object.keys(texts.localeNames)[0] ?? values.locale}
          />
        )}
      </div>
      {state.message && !state.ok ? (
        <p
          className="text-sm text-red-700"
          role="alert"
          data-company-user-error=""
        >
          {state.message}
        </p>
      ) : null}
      <SubmitButton
        variant="primary"
        pendingText={texts.working}
        data-company-user-submit=""
      >
        {texts.submit}
      </SubmitButton>
    </form>
  );
}
