"use client";

import { useEffect, useRef, useState } from "react";
import {
  DRAFT_GUARDED_ATTR,
  DRAFT_RESTORE_EVENT,
  applyFormValues,
  collectFormValues,
  type FormField,
} from "./form-values";
import { Alert } from "./ui";

/*
 * Rede de segurança da ficha: nada do que a pessoa digitou se perde num envio.
 *
 * - No momento de QUALQUER envio da página (o Salvar/Enviar da ficha ou outro
 *   formulário, como foto, cadastro ou produto), guarda neste navegador
 *   (sessionStorage, só nesta aba) o que mudou na ficha desde que a tela
 *   abriu: campos dentro do <form> e os ligados a ele por `form=` (prazo e
 *   condições da cotação), a programação (inclusive linhas novas e o que os
 *   botões Completar/Reduzir/Gerar mudaram) e as cores Pantone.
 * - A tela volta (o Next remonta a página a cada envio): se a ficha não foi
 *   salva com sucesso (erro, campo ilegível, sessão expirada e novo login,
 *   outro formulário enviado), os campos voltam com o que estava digitado e
 *   um aviso, com a opção de descartar. Salvou certo: o rascunho é apagado.
 * - Só restaura o que esta aba enviou, deste usuário, há menos de 30 minutos:
 *   rascunho antigo ou de outra pessoa (tablet compartilhado) não aparece.
 * Campos de arquivo e de senha não entram.
 */
const PREFIX = "wellmix-draft:";
const MAX_AGE_MS = 30 * 60 * 1000;
/**
 * Campo oculto opcional do formulário: a cada envio recebe um id novo, que a
 * ação devolve no endereço da recusa (`answers`). Assim a tela só restaura o
 * rascunho do envio que ela mesma responde.
 */
export const DRAFT_ID_FIELD = "draftId";
interface Draft {
  v: 2;
  at: number;
  /** Houve envio e a volta ainda não foi tratada. */
  pending: boolean;
  /** Só os campos que mudaram desde que a tela abriu. */
  values: Record<string, string>;
  /** Id deste envio, quando o formulário tem o campo `draftId`. */
  id?: string;
}

/**
 * Ficha enviada com sucesso numa tela que não é a dela (ex.: cotação enviada
 * leva às Pendências): o rascunho dela não volta mais.
 */
export function ClearDraft({
  userId,
  storageKey,
  token,
}: {
  userId: string;
  storageKey: string;
  /** Um por envio (ex.: data da resposta): voltar a esta tela não apaga de novo. */
  token: string;
}) {
  useEffect(() => {
    const mark = `wellmix:draft-cleared:${userId}:${storageKey}`;
    try {
      if (sessionStorage.getItem(mark) === token) return;
      sessionStorage.setItem(mark, token);
    } catch {
      // Sem armazenamento: não há rascunho para apagar.
      return;
    }
    remove(`${PREFIX}${userId}:${storageKey}`);
  }, [userId, storageKey, token]);
  return null;
}

export function FormDraftGuard({
  formId,
  storageKey,
  userId,
  failed,
  saved,
  token,
  message,
  discardLabel,
  answers = null,
}: {
  formId: string;
  /** Uma ficha por chave (ex.: "quote:<id>"). */
  storageKey: string;
  /** Rascunho é de quem digitou (tablet compartilhado). */
  userId: string;
  /** Esta tela é a volta de um envio que falhou (só para o texto do aviso). */
  failed: boolean;
  /** Esta tela é a volta de um envio que salvou esta ficha. */
  saved: boolean;
  /** Muda a cada envio (ex.: ?at=), para rodar de novo na mesma tela. */
  token: string;
  message: string;
  discardLabel: string;
  /**
   * O id do envio que esta tela responde (a ação o devolve no endereço da
   * recusa; o formulário precisa do campo oculto `draftId`). Com ele, só
   * volta o rascunho daquele envio: o de um envio posterior (que deu certo e
   * levou a outra tela) não é devolvido quando a pessoa volta a esta com o
   * botão Voltar do navegador.
   */
  answers?: string | null;
}) {
  const key = `${PREFIX}${userId}:${storageKey}`;
  const [restored, setRestored] = useState(false);
  // Valores da tela como veio do servidor (antes de restaurar): o que mudar
  // em relação a eles é o que a pessoa digitou.
  const initial = useRef<Record<string, string> | null>(null);

  // Enter num campo de uma linha vai para o próximo campo, em vez de enviar
  // o formulário (na cotação o botão padrão é "Enviar cotação": um Enter no
  // meio do preenchimento tentava enviar e voltava com erro). Enviar e salvar
  // só pelos botões.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // IME (chinês/japonês): o Enter que confirma o texto não navega (o
      // Safari manda keyCode 229 sem isComposing).
      if (
        e.key !== "Enter" ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.defaultPrevented
      )
        return;
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement))
        return;
      const form = formById(formId);
      if (!form || el.form !== form) return;
      if (
        el instanceof HTMLInputElement &&
        [
          "submit",
          "button",
          "image",
          "reset",
          "file",
          "checkbox",
          "radio",
        ].includes(el.type)
      )
        return;
      // Campos com Enter próprio (ex.: busca de Pantone) chamam
      // preventDefault antes e não chegam aqui.
      e.preventDefault();
      const fields = Array.from(form.elements).filter(
        (f): f is FormField =>
          (f instanceof HTMLInputElement ||
            f instanceof HTMLSelectElement ||
            f instanceof HTMLTextAreaElement) &&
          !f.disabled &&
          !(f instanceof HTMLInputElement && f.type === "hidden") &&
          !(f instanceof HTMLInputElement && f.readOnly) &&
          (f as HTMLElement).offsetParent !== null,
      );
      const next = fields[fields.indexOf(el) + 1];
      next?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [formId]);

  // Guarda o que mudou no momento de qualquer envio da página.
  useEffect(() => {
    // Ficha com rascunho próprio: o guardião geral (FormKeeper) não a guarda.
    formById(formId)?.setAttribute(DRAFT_GUARDED_ATTR, "");
    const onSubmit = () => {
      const form = formById(formId);
      if (!form) return;
      const now = collectFormValues(form);
      const base = initial.current ?? {};
      const values: Record<string, string> = {};
      for (const [k, v] of Object.entries(now))
        if ((base[k] ?? "") !== v) values[k] = v;
      // Campo que sumiu (linha da programação removida com × ou "Gerar" com
      // menos linhas): vai vazio, senão a linha voltaria na restauração.
      for (const k of Object.keys(base))
        if (!(k in now) && base[k] !== "") values[k] = "";
      // Formulário com o campo do id do envio: um id novo a cada envio (vai
      // junto no envio, porque isto roda antes de o React ler o formulário).
      const idField = form.elements.namedItem(DRAFT_ID_FIELD);
      let id: string | undefined;
      if (idField instanceof HTMLInputElement) {
        id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
        idField.value = id;
      }
      write(key, {
        v: 2,
        at: Date.now(),
        pending: true,
        values,
        ...(id ? { id } : {}),
      });
    };
    // Captura: antes de o React tratar o envio (ação do servidor).
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, [formId, key]);

  // Tela montada (ou volta de um envio): salvou → apaga; senão, devolve.
  useEffect(() => {
    const form = formById(formId);
    if (!form) return;
    let second = 0;
    // Depois da hidratação e do primeiro efeito dos campos com estado próprio.
    const first = window.setTimeout(() => {
      initial.current = collectFormValues(form);
      const draft = read(key);
      if (!draft) return;
      if (saved) {
        remove(key);
        return;
      }
      if (!draft.pending || Date.now() - draft.at > MAX_AGE_MS) return;
      // Rascunho de outro envio (a pessoa voltou a uma recusa antiga depois
      // de um envio que deu certo): não é desta volta.
      if (answers && draft.id && draft.id !== answers) return;
      write(key, { ...draft, pending: false });
      const values = draft.values;
      if (!Object.keys(values).length) return;
      form.dispatchEvent(
        new CustomEvent(DRAFT_RESTORE_EVENT, { detail: values }),
      );
      // Segunda passada: linhas e campos que o evento acabou de abrir.
      second = window.setTimeout(() => {
        applyFormValues(form, values);
        // Aviso só se algo voltou de fato (diferente do que o servidor mostrou).
        const after = collectFormValues(form);
        const base = initial.current ?? {};
        if (
          Object.keys(values).some((k) => (after[k] ?? "") !== (base[k] ?? ""))
        )
          setRestored(true);
      }, 40);
    }, 60);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [failed, saved, token, formId, key, answers]);

  if (!restored || !message) return null;
  return (
    <div className="mb-3" data-draft-restored>
      <Alert tone="warning">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 flex-1">{message}</span>
          <button
            type="button"
            className="text-sm font-medium underline underline-offset-2"
            onClick={() => {
              remove(key);
              window.location.reload();
            }}
            data-draft-discard
          >
            {discardLabel}
          </button>
        </span>
      </Alert>
    </div>
  );
}

function formById(id: string): HTMLFormElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLFormElement ? el : null;
}

function read(key: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Partial<Draft>;
    return draft?.v === 2 && draft.values ? (draft as Draft) : null;
  } catch {
    return null;
  }
}

function write(key: string, draft: Draft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Sem armazenamento (aba privada, cota): segue sem rede de segurança.
  }
}

function remove(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // idem
  }
}
