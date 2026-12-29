"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { useEscape, useScrollLock } from "./overlay-stack";
import { cx } from "./ui";
import { useUiTexts } from "./ui-texts";

/*
 * O painel lateral à direita, um só no portal inteiro (dono, 14/11/2026;
 * padrão P11, 21/12/2026; docs/ARQUITETURA.md, "Modal e painel lateral num
 * modelo só"). Em tela estreita (celular), ocupa a largura inteira. Esc, o ×
 * e o toque fora fecham; a página de baixo não rola e o foco volta para quem
 * abriu.
 *
 * Fecha pelo endereço (`closeHref`: a página como estava, com a visão e os
 * filtros; o conteúdo vem pronto do servidor) ou por código (`onClose`).
 */
type Closing =
  | { closeHref: string; onClose?: undefined }
  | { onClose: () => void; closeHref?: undefined };
type Data = { [key: `data-${string}`]: string | undefined };

/** Só a moldura (o fundo, a largura e o fechar), para o conteúdo com o seu alto. */
export function SidePanelFrame({
  closeHref,
  onClose,
  closeLabel,
  labelledBy,
  label,
  wide = false,
  frameRef,
  children,
  ...rest
}: Closing & {
  closeLabel: string;
  labelledBy?: string;
  label?: string;
  wide?: boolean;
  /** O painel com o fundo (soltar um arquivo em qualquer ponto dele). */
  frameRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
} & Data) {
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const close = () =>
    onClose ? onClose() : router.replace(closeHref, { scroll: false });
  useScrollLock(true);
  useEscape(close);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    panel.current?.setAttribute("data-side-panel-ready", "1");
    return () => previous?.focus?.({ preventScroll: true });
  }, []);
  const backdrop = "absolute inset-0 bg-zinc-900/40";
  return (
    <div
      ref={frameRef}
      className="fixed inset-0 z-50 flex justify-end print:hidden"
    >
      {/* Fundo: tocar fora fecha (pelo endereço, funciona até sem JavaScript). */}
      {closeHref !== undefined ? (
        <Link
          href={closeHref}
          replace
          scroll={false}
          aria-label={closeLabel}
          tabIndex={-1}
          className={backdrop}
        />
      ) : (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          tabIndex={-1}
          className={backdrop}
          data-side-panel-backdrop
        />
      )}
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cx(
          "relative flex h-full w-full flex-col bg-white shadow-2xl outline-none",
          wide ? "sm:max-w-2xl" : "sm:max-w-xl",
        )}
        {...rest}
      >
        {children}
      </div>
    </div>
  );
}

const CLOSE =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

export function SidePanel({
  title,
  subtitle,
  closeHref,
  onClose,
  closeLabel,
  footer,
  wide = false,
  flush = false,
  children,
  ...rest
}: Closing & {
  title: ReactNode;
  subtitle?: ReactNode;
  closeLabel?: string;
  /** Rodapé fixo (ações do painel). */
  footer?: ReactNode;
  /** Mais largo no computador (tabelas de comparação, formulário grande). */
  wide?: boolean;
  /** O conteúdo cuida do seu espaço e da sua rolagem. */
  flush?: boolean;
  children: ReactNode;
} & Data) {
  const texts = useUiTexts();
  const titleId = useId();
  const closeText = closeLabel ?? texts.close;
  const closing: Closing =
    closeHref !== undefined ? { closeHref } : { onClose: onClose! };
  return (
    <SidePanelFrame
      {...closing}
      closeLabel={closeText}
      labelledBy={titleId}
      wide={wide}
      {...rest}
    >
      <header className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5">
        <div className="min-w-0 flex-1">
          <h2
            id={titleId}
            className="text-lg font-bold tracking-tight text-zinc-900"
          >
            {title}
          </h2>
          {subtitle ? (
            <div className="mt-0.5 text-sm text-zinc-600">{subtitle}</div>
          ) : null}
        </div>
        {closeHref !== undefined ? (
          <Link
            href={closeHref}
            replace
            scroll={false}
            className={CLOSE}
            data-side-panel-close
          >
            <span aria-hidden>×</span>
            <span className="sr-only">{closeText}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className={CLOSE}
            data-side-panel-close
          >
            <span aria-hidden>×</span>
            <span className="sr-only">{closeText}</span>
          </button>
        )}
      </header>
      {flush ? (
        children
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {children}
        </div>
      )}
      {footer ? (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          {footer}
        </footer>
      ) : null}
    </SidePanelFrame>
  );
}
