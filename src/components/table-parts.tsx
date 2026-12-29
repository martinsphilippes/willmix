import Link from "next/link";
import type { ReactNode } from "react";
import { cx, Td, Th } from "./ui";

/*
 * Peças padrão das linhas de tabela (dono, 21/12/2026; docs/LIMPEZA_GO_LIVE.md,
 * seção 0, padrões P15 a P17):
 *
 * - P15: os botões de ação da linha (abrir o item no passo, abrir o chat do
 *   produto ou do item) ficam na última coluna, presa à direita, para quem
 *   vê não precisar rolar até o fim das colunas (como na tabela da Inspeção).
 * - P16: o primeiro campo com o nome ou o código do item é o link para o
 *   item no passo, não para a tela do produto ou do pedido.
 * - P17: onde a linha tem produto ou pedido, o código do produto em cinza
 *   abaixo do nome (como na tabela "Produtos do pedido neste passo").
 *
 * O teste `tests/unit/table-parts-rule.test.ts` reprova a tabela nova com o
 * ícone de abrir fora da coluna de ações.
 */

/** Lápis de editar na linha. */
export function PencilIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-4 w-4"
    >
      <path d="M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4" />
    </svg>
  );
}

/** Classes da coluna de ações presa à direita (cabeçalho e linha). */
const ACTIONS =
  "sticky right-0 z-10 w-px whitespace-nowrap border-l border-zinc-100 text-right";

/** Cabeçalho da coluna de ações (P15); sem título à vista, só para o leitor de tela. */
/** Atributos `data-*` repassados à célula (seletores de teste e da tela). */
type DataAttrs = { [key: `data-${string}`]: string | undefined };

export function ActionsTh({
  label,
  className,
  ...rest
}: {
  /** Nome da coluna para o leitor de tela (ex.: "Ações"). */
  label: string;
  className?: string;
} & DataAttrs) {
  return (
    <Th
      className={cx(ACTIONS, "bg-zinc-50", className)}
      data-row-actions-head=""
      // O nome só para o leitor de tela não faz da coluna uma ordenação.
      data-sortable="false"
      {...rest}
    >
      <span className="sr-only">{label}</span>
    </Th>
  );
}

/** Célula das ações da linha (P15): abrir o item, o chat e outros ícones. */
export function ActionsTd({
  children,
  className,
  ...rest
}: {
  children: ReactNode;
  className?: string;
} & DataAttrs) {
  return (
    <Td
      className={cx(
        ACTIONS,
        "bg-white transition-colors group-hover/row:bg-[color-mix(in_srgb,var(--color-brand-50)_40%,white)]",
        className,
      )}
      data-row-actions=""
      {...rest}
    >
      <span className="inline-flex items-center justify-end gap-1">
        {children}
      </span>
    </Td>
  );
}

/** O código do produto em cinza (P17), embaixo do nome; sem código, nada. */
export function ItemCode({ code }: { code?: string | null }) {
  return code ? (
    <span
      className="block font-mono text-xs font-normal text-zinc-500"
      data-item-code
    >
      {code}
    </span>
  ) : null;
}

/**
 * O item da linha (P16 e P17): o nome leva ao item no passo e o código do
 * produto fica em cinza embaixo. Sem `href`, o nome fica em texto (a tela do
 * passo não está aberta para quem vê).
 */
export function ItemName({
  name,
  href,
  code,
  children,
  className,
}: {
  name: ReactNode;
  /** O item no passo (`/app/flow/<bloco>/<passo>/<pedido>?item=…`). */
  href?: string | null;
  /** Código do produto (Wellmix ou Sankhya), em cinza abaixo do nome. */
  code?: string | null;
  /** O que mais vai embaixo (selo, variação). */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span className={cx("block min-w-0 whitespace-normal", className)}>
      {href ? (
        <Link
          href={href}
          className="font-medium text-zinc-900 hover:text-brand-700 hover:underline"
          data-item-name
        >
          {name}
        </Link>
      ) : (
        <span className="font-medium text-zinc-900" data-item-name>
          {name}
        </span>
      )}
      <ItemCode code={code} />
      {children}
    </span>
  );
}
