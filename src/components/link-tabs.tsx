import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./ui";

/*
 * Abas de uma tela por endereço (dono, 21/12/2026; docs/LIMPEZA_GO_LIVE.md,
 * seção 0, padrão P1): os estágios de um mesmo fluxo ou as partes de uma tela
 * (Abertas | Encerradas; Esperando estratégia | Em andamento | Enviadas) num
 * desenho só, o da lista de Pre-orders: a linha embaixo, a aba aberta em
 * vermelho e em negrito, com a quantidade entre parênteses quando há. Cada
 * aba é um link (o endereço guarda a aba, e o Voltar do portal volta a ela).
 *
 * As abas de um formulário só, que não podem recarregar a página (a ficha do
 * produto, as Configurações), usam a `TabBar` (tab-panels.tsx), com o mesmo
 * desenho.
 */

/** Atributos `data-*` repassados (seletores de teste e da tela). */
type DataAttrs = { [key: `data-${string}`]: string | undefined };

export interface LinkTab {
  id: string;
  label: ReactNode;
  href: string;
  /** Quantidade ao lado do nome, entre parênteses; ausente = sem número. */
  count?: number | null;
  active: boolean;
  data?: DataAttrs;
}

/** Classes da aba (o mesmo desenho da `TabBar`). */
export function tabClass(active: boolean): string {
  return cx(
    "-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
    active
      ? "border-brand-600 font-semibold text-brand-700"
      : "border-transparent text-zinc-600 hover:text-zinc-900",
  );
}

export function LinkTabs({
  label,
  tabs,
  className,
  ...rest
}: {
  /** Nome do conjunto para o leitor de tela. */
  label: string;
  tabs: readonly LinkTab[];
  className?: string;
} & DataAttrs) {
  if (!tabs.length) return null;
  return (
    <nav
      aria-label={label}
      className={cx(
        "mb-4 flex gap-1 overflow-x-auto border-b border-zinc-200",
        className,
      )}
      data-link-tabs=""
      {...rest}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={tabClass(tab.active)}
          {...tab.data}
        >
          {tab.label}
          {tab.count != null ? ` (${tab.count})` : null}
        </Link>
      ))}
    </nav>
  );
}
