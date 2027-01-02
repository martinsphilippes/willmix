"use client";

import { useFormStatus } from "react-dom";
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { ActionPendingContext, ViewOnlyContext } from "./action-pending";
import { Button, cx, linkClass } from "./ui";

/** Avisa a barra de progresso do topo que o envio terminou (navigation-progress). */
export function useFormDoneSignal(pending: boolean) {
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !pending)
      window.dispatchEvent(new Event("wellmix:form-done"));
    was.current = pending;
  }, [pending]);
  // Botão que some junto com o fim do envio (linha removida, formulário
  // remontado): avisa mesmo assim, para a barra do topo não ficar presa.
  useEffect(
    () => () => {
      if (was.current) window.dispatchEvent(new Event("wellmix:form-done"));
    },
    [],
  );
}

/**
 * Envio de um formulário identificado por id (botão com atributo `form`): a
 * espera começa no submit do próprio formulário e termina quando a tela muda
 * (a ação redireciona) ou o formulário avisa que terminou.
 */
function useExternalFormPending(formId: string | undefined) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!formId) return;
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    // Trava logo depois, não no mesmo instante: o React monta os dados do
    // envio depois deste aviso, e um botão já travado (disabled) fica de
    // fora deles, com o name/value dele (ex.: intent; 27/11/2026).
    const onSubmit = () => window.setTimeout(() => setPending(true), 0);
    const onDone = () => setPending(false);
    form.addEventListener("submit", onSubmit);
    window.addEventListener("wellmix:form-done", onDone);
    return () => {
      form.removeEventListener("submit", onSubmit);
      window.removeEventListener("wellmix:form-done", onDone);
    };
  }, [formId]);
  return pending;
}

/**
 * Para o formulário cujo botão de enviar fica fora dele (atributo `form`):
 * posto dentro do formulário, avisa quando o envio termina. Sem isto, o botão
 * de fora ficava em "enviando" quando a ação voltava para a mesma tela (ex.:
 * Configurações, que salva e reabre /app/settings?ok=1).
 */
export function FormDoneSignal() {
  const { pending } = useFormStatus();
  useFormDoneSignal(pending);
  return null;
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

/**
 * Botão de formulário com estado de envio: enquanto a ação roda, mostra o
 * indicador girando e fica desativado (evita clique duplo). Progressive
 * enhancement mantido.
 */
export function SubmitButton({
  children,
  pendingText,
  confirmText,
  form,
  consult = false,
  ...props
}: ComponentProps<typeof Button> & {
  /** Vale também para quem só consulta (não grava nada da empresa). */
  consult?: boolean;
  pendingText?: string;
  /** Pergunta antes de enviar (ações que não têm volta, ex.: excluir todas). */
  confirmText?: string;
}) {
  const status = useFormStatus();
  const blocked = useContext(ViewOnlyContext);
  const external = useExternalFormPending(form);
  // Dentro de um ActionForm: o envio é dele (o React não o informa).
  const actionPending = useContext(ActionPendingContext);
  // Com `form`, o botão fica fora do formulário (ex.: depois do card de fotos,
  // que tem formulários próprios) e o React não informa o envio.
  const pending = form ? external : status.pending || actionPending;
  // O ActionForm avisa o fim do envio dele; aqui, só o do React.
  useFormDoneSignal(form ? false : status.pending);
  return (
    <Button
      type="submit"
      form={form}
      aria-busy={pending}
      {...props}
      // Depois do spread: um `disabled` de quem chama não tira a proteção do envio.
      disabled={pending || !!props.disabled || (!!blocked && !consult)}
      title={blocked && !consult ? blocked : props.title}
      onClick={(event) => {
        if (confirmText && !window.confirm(confirmText)) {
          event.preventDefault();
          return;
        }
        props.onClick?.(event);
      }}
    >
      {pending ? <Spinner /> : null}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

/** Mesmo comportamento, com aparência de link (ações pequenas em listas). */
export function SubmitTextButton({
  children,
  className,
  ...props
}: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  useFormDoneSignal(pending);
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cx(
        linkClass,
        "inline-flex items-center gap-1.5 disabled:cursor-wait disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {pending ? <Spinner /> : null}
      {children}
    </button>
  );
}
