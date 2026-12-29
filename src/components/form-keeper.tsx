"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  DRAFT_GUARDED_ATTR,
  DRAFT_RESTORE_EVENT,
  applyFormValues,
  collectFormValues,
  draftLabelKey,
  formFieldKeys,
  type FormValues,
} from "./form-values";

/*
 * Nada do que a pessoa digitou se perde num envio recusado, em nenhum
 * formulário do portal (dono, 21/12/2026; docs/ARQUITETURA.md, "Erro que
 * leva ao campo e mantém o digitado", padrão P5). Um só, no layout:
 *
 * - ao enviar qualquer formulário, guarda nesta aba (sessionStorage) os
 *   valores dele e qual é ele na página;
 * - se a tela volta com `?error=`, devolve os valores ao mesmo formulário (a
 *   ação que dá erro recarrega a tela, e os campos voltavam em branco);
 * - o campo em que a pessoa já mexeu de novo fica como ela deixou, também o
 *   que ela corrigiu enquanto a resposta do envio não chegava;
 * - se a tela volta sem erro, apaga o que guardou.
 *
 * Fora: arquivo e senha (nunca são guardados), filtros (method=get), as
 * fichas com rascunho próprio (`FormDraftGuard`) e o formulário que não
 * recarrega (`ActionForm`, em que o digitado nem sai da tela).
 */

const KEY = "wellmix:last-submit";
const MAX_AGE_MS = 10 * 60 * 1000;
/** Acima disso (planilha inteira num formulário), não cabe na aba. */
const MAX_CHARS = 1_000_000;

/**
 * Ligado só enquanto os valores são devolvidos aos campos: o "input" que isso
 * dispara não é a pessoa mexendo.
 */
const restoring = { on: false };
export const isRestoringForm = () => restoring.on;
function quietly(restore: () => void) {
  restoring.on = true;
  try {
    restore();
  } finally {
    restoring.on = false;
  }
}

interface LastSubmit {
  user: string;
  path: string;
  at: number;
  /** Posição e retrato do formulário, para achar o mesmo na volta. */
  index: number;
  shape: string;
  values: FormValues | null;
}

/**
 * O retrato do formulário: os nomes dos campos e o que é fixo nele (o pedido,
 * o item da linha). Numa lista com o mesmo formulário em cada linha, é o que
 * diz qual delas foi enviada.
 */
function shapeOf(form: HTMLFormElement): string {
  const names = new Set<string>();
  const fixed: string[] = [];
  for (const el of Array.from(form.elements)) {
    const name = el.getAttribute("name");
    if (!name || name.startsWith("$ACTION")) continue;
    names.add(name);
    if (
      el instanceof HTMLInputElement &&
      el.type === "hidden" &&
      !el.hasAttribute("data-draft") &&
      /(id|key|kind|step|token)$/i.test(name) &&
      name !== "draftId"
    )
      fixed.push(`${name}=${el.value.slice(0, 80)}`);
  }
  return [form.id, [...names].sort().join(","), fixed.join("&")].join("|");
}

function readLast(): LastSubmit | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const last = JSON.parse(raw) as Partial<LastSubmit>;
    if (typeof last.at !== "number" || Date.now() - last.at > MAX_AGE_MS)
      return null;
    return last.path === location.pathname ? (last as LastSubmit) : null;
  } catch {
    return null;
  }
}

function writeLast(last: LastSubmit) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(last));
  } catch {
    // Sem armazenamento (aba privada, cota): segue sem a rede de segurança.
  }
}

function findForm(last: LastSubmit): HTMLFormElement | null {
  const same = Array.from(document.forms).filter(
    (f) => shapeOf(f) === last.shape,
  );
  if (same.length === 1) return same[0];
  const at = document.forms[last.index];
  return at && (same.includes(at) || !same.length) ? at : (same[0] ?? null);
}

/** O formulário enviado há pouco nesta mesma tela, se se sabe. */
export function submittedForm(): HTMLFormElement | null {
  const last = readLast();
  return last ? findForm(last) : null;
}

/**
 * O que a pessoa mudou no formulário depois de enviar. A volta quase sempre
 * troca o formulário por um novo, em branco; o antigo, já fora da tela, ainda
 * tem o que ela digitou. A opção e o escolhido da busca não avisam em todos os
 * campos que mudam: valem os diferentes do enviado (`sent`; sem ele, só o que
 * ela mexeu).
 */
function retypedIn(
  form: HTMLFormElement,
  touched: ReadonlySet<EventTarget>,
  sent: FormValues | null,
): FormValues {
  const now = collectFormValues(form);
  const out: FormValues = {};
  for (const [el, key] of formFieldKeys(form)) {
    const follows = el.type === "hidden" || el.type === "radio";
    if (!touched.has(el) && !(follows && sent && now[key] !== sent[key]))
      continue;
    out[key] = now[key];
    const label = draftLabelKey(key);
    if (label in now) out[label] = now[label];
  }
  return out;
}

export function FormKeeper({ userId }: { userId: string }) {
  const pathname = usePathname();
  const query = useSearchParams();
  const error = query.get("error");
  // Muda a cada recusa (as ações o põem no endereço): a segunda recusa
  // seguida, com o mesmo erro, também devolve o que foi digitado.
  const at = query.get("at");
  /** Os campos mexidos desde o último envio. */
  const touched = useRef(new Set<EventTarget>());
  /**
   * O formulário enviado, até a tela voltar. `values` some depois que o React
   * o limpa: daí em diante, o diferente do enviado não é mais a pessoa.
   */
  const sent = useRef<{
    form: HTMLFormElement;
    values: FormValues | null;
    retyped: FormValues;
  } | null>(null);

  useEffect(() => {
    const onTouch = (event: Event) => {
      if (event.target && !restoring.on) touched.current.add(event.target);
    };
    const onSubmit = () => touched.current.clear();
    // Quando o formulário fica na tela, o React o limpa depois do envio: nada
    // mais está mexido, e o que foi digitado nesse meio-tempo volta com o
    // resto. O evento chega antes de os campos serem limpos.
    const onReset = (event: Event) => {
      const was = sent.current;
      if (was && was.form === event.target) {
        Object.assign(
          was.retyped,
          retypedIn(was.form, touched.current, was.values),
        );
        was.values = null;
      }
      touched.current.clear();
    };
    const events = ["input", "change"] as const;
    for (const e of events) document.addEventListener(e, onTouch, true);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("reset", onReset, true);
    return () => {
      for (const e of events) document.removeEventListener(e, onTouch, true);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("reset", onReset, true);
    };
  }, []);

  useEffect(() => {
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target;
      // Filtro de lista (method=get) não é envio.
      if (
        !(form instanceof HTMLFormElement) ||
        form.getAttribute("method")?.toLowerCase() === "get"
      )
        return;
      const values = form.hasAttribute(DRAFT_GUARDED_ATTR)
        ? null
        : collectFormValues(form);
      sent.current = values ? { form, values, retyped: {} } : null;
      const last: LastSubmit = {
        user: userId,
        path: location.pathname,
        at: Date.now(),
        index: Array.from(document.forms).indexOf(form),
        shape: shapeOf(form),
        values,
      };
      if (values && JSON.stringify(values).length > MAX_CHARS)
        last.values = null;
      writeLast(last);
    };
    // Captura: antes de o React tratar o envio (ação do servidor).
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, [userId]);

  useEffect(() => {
    const last = readLast();
    if (!last || last.user !== userId || !last.values) return;
    const { values: submitted } = last;
    // O que foi devolvido, ou o envio que deu certo, não volta de novo; qual
    // formulário era continua guardado, para o aviso levar ao campo dele.
    writeLast({ ...last, values: null });
    if (!error) {
      sent.current = null;
      return;
    }
    let second = 0;
    // Depois do primeiro efeito dos campos com estado próprio.
    const first = window.setTimeout(() => {
      const form = findForm(last);
      if (!form) return;
      const was = sent.current;
      sent.current = null;
      const values = {
        ...submitted,
        ...was?.retyped,
        ...(was ? retypedIn(was.form, touched.current, was.values) : null),
      };
      // O que a própria devolução preenche não é a pessoa mexendo.
      quietly(() =>
        form.dispatchEvent(
          new CustomEvent(DRAFT_RESTORE_EVENT, { detail: values }),
        ),
      );
      // Segunda passada: os campos que o evento acabou de abrir.
      second = window.setTimeout(() => {
        quietly(() => applyFormValues(form, values, touched.current));
        form.setAttribute("data-form-kept", "");
      }, 40);
    }, 20);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [pathname, error, at, userId]);

  return null;
}
