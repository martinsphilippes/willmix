import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Translate } from "@/i18n";
import {
  nextServerSort,
  type ServerSort,
  type ServerTablePage,
} from "@/lib/server-table";
import { MIN_PAGED_ROWS, PAGE_SIZES } from "@/lib/table-tools";
import { Pager } from "./pager";
import { cx } from "./ui";

/*
 * Cabeçalho que ordena e rodapé que pagina uma tabela feita no servidor
 * (src/lib/server-table.ts), com a mesma aparência da TableTools: a seta do
 * cabeçalho (`data-table-sort`, globals.css), "16–30 de 42" e ‹ ›. Tudo é
 * link: a lista inteira é ordenada e paginada no servidor.
 */

/** Cabeçalho que ordena a lista inteira (crescente → decrescente → original). */
export function SortTh({
  label,
  column,
  sort,
  href,
  t,
  className,
  style,
  hint,
}: {
  label: ReactNode;
  column: string;
  sort: ServerSort | null;
  /** Endereço da lista com a ordem dada (nula: a original). */
  href: (sort: string | null) => string;
  t: Translate;
  className?: string;
  /** Posição da coluna fixa (`left`, pinnedColumns), como no Th. */
  style?: CSSProperties;
  /** Explicação do título (InfoTip), ao lado do link que ordena. */
  hint?: ReactNode;
}) {
  const state = sort?.key === column ? (sort.desc ? "desc" : "asc") : "none";
  return (
    <th
      className={cx(
        "border-b border-zinc-200 bg-zinc-50/80 px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500",
        className,
      )}
      style={style}
      data-table-sort={state}
      data-server-sort={column}
      aria-sort={
        state === "asc" ? "ascending" : state === "desc" ? "descending" : "none"
      }
    >
      <Link
        href={href(nextServerSort(sort, column))}
        title={t("tableTools.sortHint")}
        className="uppercase hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-brand-600"
        scroll={false}
      >
        {label}
      </Link>
      {hint ? <> {hint}</> : null}
    </th>
  );
}

/**
 * O rodapé da lista feita no servidor: a mesma peça da TableTools (`Pager`),
 * com links. Some com menos de MIN_PAGED_ROWS linhas, como nas outras.
 */
export function ServerPager({
  page,
  href,
  t,
}: {
  page: Pick<
    ServerTablePage<unknown>,
    "page" | "pages" | "from" | "to" | "matched"
  > & {
    /** Linhas antes da busca; ausente = as achadas. */
    total?: number;
    /** Linhas por página; ausente = sem a escolha (catálogo em cards). */
    size?: number;
  };
  /** Endereço da página dada (base 0). */
  href: (page: number) => string;
  t: Translate;
}) {
  if (!page.matched || (page.total ?? page.matched) < MIN_PAGED_ROWS)
    return null;
  return (
    <Pager
      kind="server"
      range={t("tableTools.range", {
        from: page.from,
        to: page.to,
        total: page.matched,
      })}
      size={PAGE_SIZES.find((n) => n === page.size)}
      onSize={href(0)}
      prev={page.page > 0 ? href(page.page - 1) : null}
      next={page.page < page.pages - 1 ? href(page.page + 1) : null}
      labels={{
        perPage: t("tableTools.perPage"),
        prev: t("tableTools.prev"),
        next: t("tableTools.next"),
      }}
    />
  );
}
