"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { DialogBox, type DialogSize } from "./dialog-box";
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
  lazy = false,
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
  size?: DialogSize;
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
  /** O conteúdo só existe com a caixa aberta (uma caixa por linha de lista). */
  lazy?: boolean;
  children: ReactNode;
} & { [key: `data-${string}`]: string | undefined }) {
  const [open, setOpen] = useState(false);
  const descriptionId = useId();
  useEffect(() => {
    if (!openOnHash) return;
    const sync = () => {
      if (window.location.hash === `#${openOnHash}`) setOpen(true);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [openOnHash]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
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
      <DialogBox
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        closeLabel={closeLabel}
        size={size}
        lazy={lazy}
        headerActions={headerActions}
        // Enviado o formulário, a caixa fecha (a tela volta com o aviso).
        onSubmit={
          closeOnSubmit
            ? () => requestAnimationFrame(() => setOpen(false))
            : undefined
        }
        data-quick-dialog=""
      >
        {children}
      </DialogBox>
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
