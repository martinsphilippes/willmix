"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  type KeyboardEventHandler,
  type ReactNode,
} from "react";
import { useScrollLock } from "./overlay-stack";
import { cx } from "./ui";
import { useUiTexts } from "./ui-texts";

/*
 * A caixa por cima da tela, uma só no portal inteiro (padrão P11, dono,
 * 21/12/2026; docs/ARQUITETURA.md, "Modal e painel lateral num modelo só"): o
 * título e o "×" no alto, que ficam à vista quando o conteúdo rola; Esc, o "×"
 * e o toque fora fecham; a página de baixo não rola. Quem abre por um botão
 * usa o `QuickDialog`; quem abre por código, esta peça; quem abre pelo
 * endereço, o `LinkDialog`.
 */

const WIDTH = {
  sm: "w-[min(26rem,calc(100vw-2rem))]",
  md: "w-[min(34rem,calc(100vw-2rem))]",
  lg: "w-[min(48rem,calc(100vw-2rem))]",
  wide: "w-[min(64rem,calc(100vw-2rem))]",
  xl: "w-[min(110rem,calc(100vw-2rem))]",
};
export type DialogSize = keyof typeof WIDTH;

export interface DialogBoxProps {
  open: boolean;
  /** Fechou (Esc, "×", toque fora ou um botão da caixa). */
  onClose: () => void;
  title: ReactNode;
  /** Explicação curta embaixo do título. */
  hint?: ReactNode;
  /** Botões no canto superior direito, antes do "×" (ex.: exportar). */
  headerActions?: ReactNode;
  closeLabel?: string;
  /** sm 26rem, md 34rem, lg 48rem, wide 64rem, xl quase a tela toda. */
  size?: DialogSize;
  /** Falso: tocar fora não fecha (o vídeo, que recomeçaria). */
  outside?: boolean;
  /**
   * O conteúdo ocupa a caixa e cuida do seu espaço e da sua rolagem (lista
   * com cabeçalho e rodapé fixos).
   */
  flush?: boolean;
  /** Uma lista com busca pode passar da borda da caixa. */
  overflowing?: boolean;
  /** O conteúdo só existe com a caixa aberta. */
  lazy?: boolean;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
  onSubmit?: () => void;
  children: ReactNode;
}

export function DialogBox({
  open,
  onClose,
  title,
  hint,
  headerActions,
  closeLabel,
  size = "sm",
  outside = true,
  flush = false,
  overflowing = false,
  lazy = false,
  onKeyDown,
  onSubmit,
  children,
  ...rest
}: DialogBoxProps & { [key: `data-${string}`]: string | undefined }) {
  const texts = useUiTexts();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // O toque começou fora: arrastar para selecionar um texto e soltar fora da
  // caixa não fecha.
  const pressedOutside = useRef(false);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useScrollLock(open);
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={cx(
        "m-auto max-h-[calc(100dvh-2rem)] rounded-xl border border-zinc-200 bg-white p-0 text-left shadow-2xl backdrop:bg-zinc-900/40",
        WIDTH[size],
        flush
          ? "overflow-hidden"
          : overflowing
            ? "overflow-visible"
            : "overflow-y-auto",
      )}
      onClose={(e) => {
        if (e.target === dialog.current) onClose();
      }}
      onPointerDown={(e) => {
        pressedOutside.current = e.target === dialog.current;
      }}
      onClick={(e) => {
        if (outside && pressedOutside.current && e.target === dialog.current)
          close();
      }}
      onKeyDown={onKeyDown}
      data-dialog-box=""
      {...rest}
    >
      <div
        className={cx(flush && "flex max-h-[calc(100dvh-2rem-2px)] flex-col")}
      >
        <div className="sticky top-0 z-20 flex items-start justify-between gap-3 rounded-t-xl border-b border-zinc-200 bg-white px-4 py-2.5">
          <div className="min-w-0 self-center">
            <h2
              id={titleId}
              className="truncate text-sm font-semibold text-zinc-900"
            >
              {title}
            </h2>
            {hint ? (
              <div className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                {hint}
              </div>
            ) : null}
          </div>
          <span className="flex shrink-0 items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={close}
              aria-label={closeLabel ?? texts.close}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              data-dialog-close
            >
              ×
            </button>
          </span>
        </div>
        {lazy && !open ? null : flush ? (
          children
        ) : (
          <div className="p-4" onSubmit={onSubmit}>
            {children}
          </div>
        )}
      </div>
    </dialog>
  );
}

/**
 * Caixa aberta pelo endereço (o conteúdo vem pronto do servidor): fechar volta
 * para `closeHref`, a tela como estava.
 */
export function LinkDialog({
  closeHref,
  ...rest
}: Omit<DialogBoxProps, "open" | "onClose"> & {
  closeHref: string;
} & { [key: `data-${string}`]: string | undefined }) {
  const router = useRouter();
  return (
    <DialogBox
      {...rest}
      open
      onClose={() => router.replace(closeHref, { scroll: false })}
    />
  );
}
