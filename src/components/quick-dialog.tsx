"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button, cx } from "./ui";

/*
 * Botão de ação rápida que abre uma caixa pequena (um formulário curto) por
 * cima da tela: tabela de produtos da solicitação ao fornecedor. O conteúdo
 * vem pronto do servidor (formulário com Server Action); tocar fora ou em
 * "×" fecha.
 */
export function QuickDialog({
  label,
  title,
  closeLabel,
  tone = "secondary",
  hint,
  name,
  description,
  className,
  disabled = false,
  size = "sm",
  openOnHash,
  closeOnSubmit = true,
  headerActions,
  children,
  ...rest
}: {
  /** Botões no canto superior direito, antes do "×" (ex.: exportar). */
  headerActions?: ReactNode;
  /** Texto ou ícone do botão. Só ícone: `hint` vira o nome e a dica dele. */
  label: ReactNode;
  title: string;
  closeLabel: string;
  /** "danger": ação sem volta (ex.: excluir acesso). */
  tone?: "primary" | "secondary" | "danger";
  hint?: string;
  /** Nome do botão para leitor de tela, quando a dica diz mais que o nome. */
  name?: string;
  /** Explicação lida depois do nome (não aparece na tela). */
  description?: string;
  /** Classes a mais do botão (ex.: só ícone, quadrado e com cor própria). */
  className?: string;
  /** Botão desligado: a caixa não abre (quem usa mostra o motivo ao lado). */
  disabled?: boolean;
  /**
   * "lg": caixa larga (ex.: tabela de parceiros do pedido); "xl": quase a
   * tela toda (Containers e programações da Consulta, dono, 10/12/2026).
   */
  size?: "sm" | "lg" | "xl";
  /**
   * Abre sozinha quando o endereço traz este `#âncora` (links antigos que
   * levavam à seção, ex.: `#order-partners`).
   */
  openOnHash?: string;
  /**
   * `false`: a caixa continua aberta ao enviar (formulário que mostra o erro
   * nela, `ActionForm`); quem usa a fecha trocando a `key` no sucesso.
   */
  closeOnSubmit?: boolean;
  children: ReactNode;
} & { [key: `data-${string}`]: string | undefined }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const descriptionId = useId();
  const titleId = useId();
  useEffect(() => {
    if (!openOnHash) return;
    const sync = () => {
      const d = dialog.current;
      if (d && !d.open && window.location.hash === `#${openOnHash}`)
        d.showModal();
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [openOnHash]);
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        disabled={disabled}
        title={hint}
        aria-label={name ?? hint}
        aria-describedby={description ? descriptionId : undefined}
        className={cx(
          "inline-flex items-center justify-center rounded-md px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50",
          tone === "primary"
            ? "bg-brand-600 text-white hover:bg-brand-700"
            : tone === "danger"
              ? "border border-red-300 bg-white text-red-700 hover:bg-red-50 disabled:hover:bg-white"
              : "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50",
          className,
        )}
        {...rest}
      >
        {label}
      </button>
      {description ? (
        <span id={descriptionId} hidden>
          {description}
        </span>
      ) : null}
      <dialog
        ref={dialog}
        className={cx(
          "m-auto rounded-xl border border-zinc-200 bg-white p-0 text-left shadow-2xl backdrop:bg-zinc-900/40",
          size === "xl"
            ? "w-[min(110rem,calc(100vw-2rem))]"
            : size === "lg"
              ? "w-[min(48rem,calc(100vw-2rem))]"
              : "w-[min(26rem,calc(100vw-2rem))]",
        )}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
        aria-labelledby={titleId}
        data-quick-dialog
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-2.5">
          <h2
            id={titleId}
            className="truncate text-sm font-semibold text-zinc-900"
          >
            {title}
          </h2>
          <span className="flex shrink-0 items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={closeLabel}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            >
              ×
            </button>
          </span>
        </div>
        {/* Enviado o formulário, a caixa fecha (a tela volta com o aviso). */}
        <div
          className="p-4"
          onSubmit={
            closeOnSubmit
              ? () => requestAnimationFrame(() => dialog.current?.close())
              : undefined
          }
        >
          {children}
        </div>
      </dialog>
    </>
  );
}

/**
 * "Cancelar" de uma confirmação dentro da caixa: fecha a caixa em que está e
 * não envia nada (é `type="button"`, fora do envio do formulário).
 */
export function QuickDialogClose({
  label,
  ...rest
}: { label: string } & { [key: `data-${string}`]: string | undefined }) {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={(e) => e.currentTarget.closest("dialog")?.close()}
      {...rest}
    >
      {label}
    </Button>
  );
}
