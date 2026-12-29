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
 * desenho; as que só trocam a parte à vista de um painel no navegador usam a
 * classe da aba (`tabClass`) nos botões delas. Filtro não é aba: continua nos
 * chips. Aba nova feita à mão reprova em `tests/unit/link-tabs-rule.test.ts`.
 */

/** Atributos `data-*` repassados (seletores de teste e da tela). */
type DataAttrs = { [key: `data-${string}`]: string | undefined };

export interface LinkTab {
  id: string;
  label: ReactNode;
  href: string;
  /**
   * Quantidade ao lado do nome, entre parênteses; ausente = sem número.
   * Número grande já pode vir escrito no idioma de quem vê ("1.234").
   */
  count?: number | string | null;
  active: boolean;
  data?: DataAttrs;
}

/**
 * A linha cinza embaixo das abas. É sombra por dentro, e não borda: a linha
 * vermelha da aba aberta fica por cima dela, inteira, também quando a barra
 * rola de lado na tela estreita (com borda, a rolagem cortava a vermelha
 * pela metade).
 */
export const tabLine = "shadow-[inset_0_-1px_0_var(--color-zinc-200)]";

/** Classes da aba (o mesmo desenho da `TabBar`). */
export function tabClass(active: boolean): string {
  return cx(
    "shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600",
    active
      ? "border-brand-600 font-semibold text-brand-700"
      : "border-transparent text-zinc-600 hover:text-zinc-900",
  );
}

export function LinkTabs({
  label,
  tabs,
  scroll,
  end,
  className,
  ...rest
}: {
  /** Nome do conjunto para o leitor de tela. */
  label: string;
  tabs: readonly LinkTab[];
  /** `false`: trocar de aba não leva a tela de volta ao topo. */
  scroll?: boolean;
  /** O que fica à direita, na mesma linha (o seletor da vista, um total). */
  end?: ReactNode;
  className?: string;
} & DataAttrs) {
  if (!tabs.length) return null;
  const nav = (
    <nav
      aria-label={label}
      className={cx(
        "flex gap-1 overflow-x-auto",
        end ? "min-w-0" : cx("mb-4", tabLine, className),
      )}
      data-link-tabs=""
      {...rest}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          scroll={scroll}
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
  if (!end) return nav;
  return (
    <div
      className={cx(
        "mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2",
        tabLine,
        className,
      )}
    >
      {nav}
      <div className="pb-1.5">{end}</div>
    </div>
  );
}
