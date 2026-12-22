import { FileField } from "./file-field";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cloneElement, isValidElement, useId } from "react";
import { CELL_TEXT_MAX, cellText } from "./cell-text";
import { twMerge } from "tailwind-merge";
import { TableTools } from "./table-tools";
import { SearchSelect } from "./search-select";
import type { ReturnList } from "@/lib/list-return";
import { formatDate, intlOf } from "@/lib/dates";

/*
 * Kit de componentes com a identidade Wellmix. Tailwind 4, sem dependências.
 *
 * Regras da marca (ver docs/ARQUITETURA.md, "Identidade visual"):
 * - vermelho da marca (brand-600) = ação principal, item ativo, seleção, progresso;
 * - cinzas (zinc) = estrutura e texto;
 * - verde/âmbar/vermelho-rosado = estados (sucesso, atenção, erro), sempre com texto;
 * - ação destrutiva usa contorno vermelho, nunca o mesmo botão cheio da ação principal.
 */

/**
 * Junta classes e resolve conflitos do Tailwind: a classe de quem usa o componente
 * vence a do kit (ex.: <Td className="text-red-700"> troca a cor padrão da célula).
 */
export function cx(...classes: Array<string | false | null | undefined>) {
  return twMerge(...classes);
}

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-60";
const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-600 text-white shadow-sm shadow-brand-900/10 hover:bg-brand-700 active:bg-brand-800",
  secondary:
    "border border-zinc-300 bg-white text-zinc-800 shadow-sm hover:border-zinc-400 hover:bg-zinc-50",
  danger:
    "border border-red-300 bg-white text-red-700 hover:border-red-400 hover:bg-red-50",
  ghost: "text-zinc-700 hover:bg-zinc-100",
};

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      className={cx(buttonBase, buttonStyles[variant], className)}
    />
  );
}

/**
 * Endereço de rota de API ou de exportação (arquivo, CSV): o link não
 * pré-carrega. Em produção o Next pré-carrega todo link que aparece na tela,
 * e para uma rota dessas isso executava a rota: baixava o arquivo ou montava
 * a exportação (todos os clientes, todos os produtos) a cada abertura da tela,
 * sem ninguém clicar (auditoria de performance, 14/11/2026: erros
 * "/api/files/[id].rsc" nos logs da Vercel).
 */
export function routeHandlerHref(href: ComponentProps<typeof Link>["href"]) {
  const path = typeof href === "string" ? href : (href.pathname ?? "");
  return path.startsWith("/api/") || /\/export(?:$|[?#/])/.test(path);
}

const noPrefetch = (
  href: ComponentProps<typeof Link>["href"],
  prefetch: ComponentProps<typeof Link>["prefetch"],
) => prefetch ?? (routeHandlerHref(href) ? false : undefined);

export function LinkButton({
  variant = "secondary",
  className,
  prefetch,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return (
    <Link
      {...props}
      prefetch={noPrefetch(props.href, prefetch)}
      className={cx(buttonBase, buttonStyles[variant], className)}
    />
  );
}

/** Link de texto na cor da marca (navegação dentro de tabelas, cards e listas). */
export const linkClass =
  "font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 transition hover:text-brand-800 hover:decoration-brand-600";

export function TextLink({
  className,
  prefetch,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      prefetch={noPrefetch(props.href, prefetch)}
      className={cx(linkClass, className)}
    />
  );
}

/** Seta de "abrir" (caixa com seta para fora), no traço do ícone de chat. */
export function OpenIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

/**
 * Abrir numa tabela (dono, 18/11/2026): só o ícone, sem a palavra "Abrir".
 * `label` vira o nome acessível e a dica (title), então quem procura o link
 * pelo texto ("Abrir", "Abrir pedido") continua achando. A primeira coluna
 * da linha também leva ao mesmo lugar.
 */
export function OpenLink({
  label,
  className,
  prefetch,
  ...props
}: Omit<ComponentProps<typeof Link>, "children"> & { label: string }) {
  return (
    <Link
      {...props}
      prefetch={noPrefetch(props.href, prefetch)}
      aria-label={label}
      title={label}
      data-open-link=""
      className={cx(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-brand-50 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
        className,
      )}
    >
      <OpenIcon />
    </Link>
  );
}

export function Card({
  className,
  title,
  actions,
  dense,
  children,
}: {
  className?: string;
  title?: ReactNode;
  actions?: ReactNode;
  /** Formulário denso: menos espaço interno e título menor. */
  dense?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        "min-w-0 rounded-2xl border border-zinc-200/80 bg-white shadow-sm shadow-zinc-900/[0.03]",
        dense ? "p-3 sm:p-4" : "p-3.5 sm:p-4",
        className,
      )}
    >
      {title || actions ? (
        <header
          className={cx(
            "flex flex-wrap items-center justify-between gap-2",
            "mb-3",
          )}
        >
          {title ? (
            <h2
              className={cx(
                "font-semibold tracking-tight text-zinc-900",
                dense ? "text-sm" : "text-base",
              )}
            >
              {title}
            </h2>
          ) : (
            <span />
          )}
          {actions}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/**
 * Quadro recolhível: fechado é uma linha fina com o título; um toque abre ou
 * fecha. O conteúdo usa letra menor (regra `[data-fold-card]` no CSS global).
 * Os campos de um quadro fechado continuam indo no envio do formulário.
 */
export function FoldCard({
  title,
  fold,
  defaultOpen,
  children,
}: {
  title: ReactNode;
  /** Nome do quadro (para testes e para abrir pelo aviso de campo que falta). */
  fold?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      className="group/fold min-w-0 rounded-lg border border-zinc-200/80 bg-white shadow-sm shadow-zinc-900/[0.03]"
      data-fold-card={fold ?? ""}
      open={defaultOpen}
    >
      <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-1 text-xs font-semibold tracking-tight text-zinc-900 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open/fold:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 8l5 5 5-5" />
        </svg>
      </summary>
      <div className="border-t border-zinc-100 px-3 pb-3 pt-2">{children}</div>
    </details>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  dense = false,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Cabeçalho baixo (telas em grade, como a Estratégia de compra). */
  dense?: boolean;
}) {
  return (
    <>
      <div
        className={cx(
          "flex flex-wrap items-end justify-between gap-3",
          dense ? "mb-2" : "mb-5",
        )}
      >
        <div className="border-l-4 border-brand-600 pl-3">
          <h1
            className={cx(
              "font-bold tracking-tight text-zinc-900",
              dense ? "text-xl" : "text-2xl",
            )}
          >
            {title}
          </h1>
          {subtitle ? (
            <div
              className={cx(
                "text-zinc-600",
                dense ? "mt-0.5 text-xs" : "mt-1 text-sm",
              )}
            >
              {subtitle}
            </div>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </>
  );
}

export type Tone =
  "neutral" | "info" | "success" | "warning" | "danger" | "brand";
const badgeStyles: Record<Tone, string> = {
  neutral: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
  success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-red-50 text-red-800 ring-red-200",
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  /** Ajuste de forma ou tamanho (ex.: selo menor que quebra a linha). */
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset",
        badgeStyles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const generatedId = useId();
  /*
   * Campo de arquivo não fica dentro do <label>: no Safari (iPhone/iPad) o toque
   * no botão dentro do rótulo abre o seletor duas vezes e, depois de cancelar,
   * o campo para de responder. O rótulo aponta para o campo (htmlFor).
   */
  if (
    isValidElement<{ type?: string; id?: string }>(children) &&
    children.props.type === "file"
  ) {
    const id = children.props.id ?? `file-${generatedId}`;
    return (
      <div className="block min-w-0 space-y-1">
        <label
          htmlFor={id}
          className="block text-xs font-medium leading-5 text-zinc-700"
          data-field-label=""
        >
          {label}
        </label>
        {cloneElement(children, { id })}
        {hint ? (
          <span className="block text-xs text-zinc-500">{hint}</span>
        ) : null}
      </div>
    );
  }
  return (
    <label className="block min-w-0 space-y-1">
      <span
        className="block text-xs font-medium leading-5 text-zinc-700"
        data-field-label=""
      >
        {label}
      </span>
      {children}
      {hint ? (
        <span className="block text-xs text-zinc-500">{hint}</span>
      ) : null}
    </label>
  );
}

/**
 * Campo padrão do portal: compacto (mesma altura e letra da ficha de compra),
 * para as telas ocuparem menos espaço e pedirem menos rolagem.
 */
export const inputClass =
  "block min-h-8 w-full min-w-0 max-w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[13px] leading-5 text-zinc-900 shadow-sm transition placeholder:text-zinc-400 hover:border-zinc-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-700 file:mr-2 file:rounded file:border-0 file:bg-brand-50 file:px-2 file:py-0.5 file:text-xs file:font-semibold file:text-brand-700 hover:file:bg-brand-100";

/** Campo compacto (formulários densos, ex.: ficha de compra): mais baixo e com letra menor. */
export const inputDenseClass =
  "block min-h-8 w-full min-w-0 max-w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[13px] leading-5 text-zinc-900 shadow-sm transition placeholder:text-zinc-400 hover:border-zinc-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-700";

const LABELABLE = new Set([
  "input",
  "select",
  "textarea",
  "button",
  "meter",
  "output",
  "progress",
]);

/** Larguras dos campos compactos (no celular ocupam a linha toda). */
export const fieldRowWidth = {
  xs: "sm:w-24",
  sm: "sm:w-36",
  md: "sm:w-56",
  lg: "sm:w-80",
  full: "sm:w-full",
} as const;

/**
 * Campo em linha para formulários densos: rótulo à esquerda (largura fixa),
 * campo à direita com largura por tamanho, dica ao lado. Um campo abaixo do
 * outro, sem caixas gigantes. No celular, rótulo em cima do campo.
 */
export function FieldRow({
  label,
  hint,
  required,
  size = "md",
  requiredTitle,
  anchor,
  missing,
  missingText,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  size?: keyof typeof fieldRowWidth;
  /** Texto do asterisco de obrigatório (acessibilidade). */
  requiredTitle?: string;
  /** Chave(s) do campo, separadas por espaço: o aviso "faltam" leva até aqui. */
  anchor?: string;
  /** Campo obrigatório ainda vazio: rótulo e caixa em vermelho. */
  missing?: boolean;
  /** Texto ao lado do campo vazio (ex.: "Preencha este campo"). */
  missingText?: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  // Um controle só: rótulo ligado por htmlFor (vale para arquivo também, pois o
  // campo não fica dentro do <label>). Vários controles: grupo com nome.
  // Componente (repassa o id) ou elemento rotulável; um <div> com vários
  // controles vira grupo com nome.
  const single =
    isValidElement<{ id?: string }>(children) &&
    (typeof children.type !== "string" || LABELABLE.has(children.type));
  const id =
    single && isValidElement<{ id?: string }>(children)
      ? (children.props.id ?? `f-${generatedId}`)
      : undefined;
  const groupLabelId = `fl-${generatedId}`;
  const text = (
    <>
      <span data-field-label="">{label}</span>
      {required ? (
        <span
          className="ml-0.5 font-semibold text-brand-600"
          title={requiredTitle}
        >
          <span aria-hidden>*</span>
          {requiredTitle ? (
            <span className="sr-only">({requiredTitle})</span>
          ) : null}
        </span>
      ) : null}
    </>
  );
  // `data-resolved` (posto no navegador quando o campo é preenchido sozinho,
  // ex.: cor pelo Pantone) tira o vermelho sem esperar salvar.
  const labelClass = cx(
    "block text-xs font-medium leading-5 sm:pt-1.5",
    missing
      ? "text-red-700 group-data-[resolved]/field:text-zinc-700"
      : "text-zinc-700",
  );
  return (
    <div
      className="group/field grid min-w-0 scroll-mt-24 grid-cols-1 gap-y-1 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-3"
      data-field-row=""
      data-field-anchor={anchor}
      data-missing={missing ? "true" : undefined}
    >
      {single ? (
        <label htmlFor={id} className={labelClass}>
          {text}
        </label>
      ) : (
        <span id={groupLabelId} className={labelClass}>
          {text}
        </span>
      )}
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <div
          className={cx(
            "w-full min-w-0",
            fieldRowWidth[size],
            missing &&
              "rounded-md ring-2 ring-red-400 ring-offset-1 group-data-[resolved]/field:ring-0 group-data-[resolved]/field:ring-offset-0",
          )}
          role={single ? undefined : "group"}
          aria-labelledby={single ? undefined : groupLabelId}
        >
          {single && isValidElement<{ id?: string }>(children)
            ? cloneElement(children, { id })
            : children}
        </div>
        {missing && missingText ? (
          <span className="text-xs font-medium leading-5 text-red-700 group-data-[resolved]/field:hidden">
            {missingText}
          </span>
        ) : null}
        {hint ? (
          <span className="text-xs leading-5 text-zinc-500">{hint}</span>
        ) : null}
      </div>
    </div>
  );
}

/** `dense`: campo compacto (formulários densos), em vez do campo padrão. */
export function Input({
  className,
  dense,
  ...props
}: ComponentProps<"input"> & { dense?: boolean }) {
  // Campo de arquivo: sempre o do portal (envio direto e câmera, P9).
  if (props.type === "file") {
    const { type, ...rest } = props;
    void type;
    return (
      <FileField
        {...rest}
        className={cx(dense ? inputDenseClass : inputClass, className)}
      />
    );
  }
  return (
    <input
      {...props}
      className={cx(dense ? inputDenseClass : inputClass, className)}
    />
  );
}

export function Textarea({
  className,
  dense,
  ...props
}: ComponentProps<"textarea"> & { dense?: boolean }) {
  return (
    <textarea
      {...props}
      className={cx(
        dense ? inputDenseClass : inputClass,
        dense ? "min-h-14" : "min-h-16",
        className,
      )}
    />
  );
}

/**
 * `search`: lista que vem do banco ou de uma API (dono, 05/12/2026): com mais
 * de 5 opções vira a lista com busca, em ordem alfabética e que rola com as
 * setas (SearchSelect); com até 5, a lista de seleção de sempre.
 */
export function Select({
  className,
  dense,
  search,
  ...props
}: ComponentProps<"select"> & { dense?: boolean; search?: boolean }) {
  if (search)
    return <SearchSelect {...props} dense={dense} className={className} />;
  return (
    <select
      {...props}
      className={cx(dense ? inputDenseClass : inputClass, className)}
    />
  );
}

/**
 * Tabela padrão do portal: ordena pelo cabeçalho, busca ao digitar em todas
 * as colunas e pagina em 15, 25 ou 50 linhas (ver table-tools.tsx). Tabelas
 * que não são lista (rowSpan, grupos) ficam como estão; `tools={false}`
 * desliga tudo (documentos, planilhas de edição). `dense` é a tabela pequena
 * dentro de um quadro, de um painel ou de uma caixa: as mesmas células, mais
 * baixas, sem busca nem páginas (padrão P13; docs/ARQUITETURA.md, "Tabelas
 * com as peças padrão").
 */
export function Table({
  children,
  dense = false,
  className,
  tools = true,
  sortable = true,
  searchable = true,
  paginated = true,
  stickyHead = false,
  tableClassName,
  returnKey,
  alwaysSearch,
  ...rest
}: {
  children: ReactNode;
  /**
   * Tabela pequena, dentro de um quadro, painel ou janela: moldura fina,
   * células mais baixas e sem busca, ordem nem páginas.
   */
  dense?: boolean;
  className?: string;
  /** Busca em qualquer coluna sempre à vista, mesmo com poucas linhas. */
  alwaysSearch?: boolean;
  tools?: boolean;
  sortable?: boolean;
  searchable?: boolean;
  paginated?: boolean;
  /**
   * Cabeçalho congelado abaixo da barra vermelha (TableTools `stickyHead`):
   * os filhos são o <colgroup> com a largura das colunas, o <thead> e o <tbody>.
   */
  stickyHead?: boolean;
  /** Classes a mais no próprio <table> (TableTools `tableClassName`). */
  tableClassName?: string;
  /** Lista que lembra a vista ao voltar dos detalhes (TableTools `returnKey`). */
  returnKey?: ReturnList;
} & DataAttrs) {
  // Com o cabeçalho congelado, as células baixas vão no mesmo TableTools.
  if (dense && !stickyHead)
    return (
      <div
        className={cx(
          "relative overflow-x-auto rounded-lg border border-zinc-200 bg-white",
          className,
        )}
        {...rest}
      >
        <table
          className={cx("w-full text-left text-[13px]", tableClassName)}
          data-table="dense"
        >
          {children}
        </table>
      </div>
    );
  if (!tools) {
    return (
      /* relative: texto só para leitor de tela (sr-only, posição absoluta) numa
         coluna fora da tela fica dentro da rolagem, sem alargar a página. */
      <div
        className={cx(
          "relative -mx-4 overflow-x-auto border-y border-zinc-200/80 bg-white sm:mx-0 sm:rounded-xl sm:border",
          className,
        )}
        {...rest}
      >
        <table
          className={cx(
            "w-full min-w-[32rem] text-left text-sm",
            tableClassName,
          )}
        >
          {children}
        </table>
      </div>
    );
  }
  return (
    <TableTools
      className={className}
      sortable={sortable}
      searchable={searchable}
      paginated={paginated}
      dense={dense}
      stickyHead={stickyHead}
      tableClassName={tableClassName}
      returnKey={returnKey}
      alwaysSearch={alwaysSearch}
      {...rest}
    >
      {children}
    </TableTools>
  );
}

/** Atributos `data-*` repassados à célula (seletores de teste e da tela). */
type DataAttrs = { [key: `data-${string}`]: string | undefined };

/*
 * Uma linha por célula (dono, 16/12/2026; docs/ARQUITETURA.md, "Tabelas
 * numa linha"): o título da coluna não quebra, e a célula de texto simples
 * fica numa linha, com "…" no que não cabe e o texto inteiro ao passar o
 * mouse. `wrap` deixa quebrar (texto que precisa ser lido inteiro); a célula
 * que ocupa a linha inteira (colSpan, como "Nada por aqui") quebra sempre.
 */
export { CELL_TEXT_MAX };

export function Th({
  children,
  className,
  wrap = false,
  ...rest
}: ComponentProps<"th"> & {
  /** Deixa o título quebrar a linha (o padrão é uma linha só). */
  wrap?: boolean;
} & DataAttrs) {
  return (
    <th
      className={cx(
        "border-b border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 in-data-[table=dense]:px-2 in-data-[table=dense]:py-1.5",
        wrap ? "align-bottom break-words" : "whitespace-nowrap",
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

/**
 * A segunda linha do cabeçalho: o filtro da coluna ou o campo que preenche
 * a coluna toda.
 */
export function FilterTh({ className, ...rest }: ComponentProps<"th">) {
  return (
    <th
      className={cx(
        "border-b border-zinc-200 bg-white px-2 py-1.5 text-left align-top font-normal normal-case tracking-normal",
        className,
      )}
      {...rest}
    />
  );
}

export function Td({
  children,
  className,
  colSpan,
  wrap = false,
  ...rest
}: ComponentProps<"td"> & {
  /** Deixa o texto quebrar a linha (o padrão é uma linha com "…"). */
  wrap?: boolean;
} & DataAttrs) {
  const text = cellText(children);
  // Texto simples numa linha, com "…" e o texto inteiro no title.
  const oneLine = text !== null && !wrap && !colSpan;
  return (
    <td
      colSpan={colSpan}
      className={cx(
        "border-b border-zinc-100 px-2.5 py-2 align-top text-[13px] text-zinc-800 in-data-[table=dense]:px-2 in-data-[table=dense]:py-1.5",
        oneLine && "whitespace-nowrap",
        className,
      )}
      {...rest}
    >
      {oneLine ? (
        <span
          className={cx("block truncate", CELL_TEXT_MAX)}
          title={text.length > 20 ? text : undefined}
          data-cell-text=""
        >
          {text}
        </span>
      ) : (
        children
      )}
    </td>
  );
}

/**
 * Linha de tabela com realce ao passar o mouse. `group/row` deixa a célula
 * presa (à esquerda, `pinnedColumns`, ou a coluna de ações à direita,
 * `ActionsTd`) acompanhar o realce com fundo opaco.
 */
export const rowClass = "group/row transition hover:bg-brand-50/40";

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-white/60 px-3 py-3 text-center text-[13px] text-zinc-500">
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-5 w-5 shrink-0 text-zinc-300"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path d="M3 13h5l1.5 3h5L16 13h5M5 6h14l2 7v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5l2-7Z" />
      </svg>
      {children}
    </div>
  );
}

export function Alert({
  tone = "info",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  const styles: Record<Tone, string> = {
    neutral: "border-zinc-300 bg-zinc-50 text-zinc-800",
    info: "border-sky-400 bg-sky-50 text-sky-900",
    success: "border-emerald-500 bg-emerald-50 text-emerald-900",
    warning: "border-amber-500 bg-amber-50 text-amber-900",
    danger: "border-red-500 bg-red-50 text-red-900",
    brand: "border-brand-600 bg-brand-50 text-brand-900",
  };
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cx(
        "rounded-lg border-l-4 px-4 py-3 text-sm shadow-sm",
        styles[tone],
      )}
    >
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  href,
  tone = "neutral",
  active: activeProp,
  compact = false,
}: {
  label: ReactNode;
  value: ReactNode;
  href?: string;
  tone?: Tone;
  /**
   * Card selecionado (ex.: filtro atual da Control Tower). Passar `active`
   * marca o card como filtro da própria tela: ao clicar, a lista muda e a
   * tela fica onde está (não volta ao topo).
   */
  active?: boolean;
  /** Card menor (ex.: filtros do Painel de SLA): menos espaço e número menor. */
  compact?: boolean;
}) {
  const active = activeProp ?? false;
  const isFilter = activeProp !== undefined;
  const content = (
    <div
      className={cx(
        "relative flex h-full flex-col overflow-hidden border bg-white shadow-sm transition",
        compact ? "rounded-xl p-2.5 sm:p-3" : "rounded-2xl p-4",
        href && "hover:-translate-y-0.5 hover:shadow-md",
        active
          ? "border-brand-600 ring-2 ring-brand-600"
          : tone === "danger"
            ? "border-red-200 bg-red-50/60"
            : tone === "warning"
              ? "border-amber-200 bg-amber-50/60"
              : "border-zinc-200/80",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "absolute inset-x-0 top-0 h-1",
          active
            ? "bg-brand-600"
            : tone === "danger"
              ? "bg-red-500"
              : tone === "warning"
                ? "bg-amber-400"
                : "bg-transparent",
        )}
      />
      <div
        className={cx(
          "font-semibold uppercase tracking-wide",
          compact ? "text-[11px]" : "text-xs",
          active ? "text-brand-700" : "text-zinc-500",
        )}
      >
        {label}
      </div>
      <div
        className={cx(
          "mt-auto break-words font-bold tracking-tight text-zinc-900",
          compact ? "pt-1 text-lg sm:text-xl" : "pt-1.5 text-xl sm:text-2xl",
        )}
      >
        {value}
      </div>
    </div>
  );
  return href ? (
    <Link
      href={href}
      scroll={isFilter ? false : undefined}
      aria-current={active ? "true" : undefined}
      className={cx("block h-full", compact ? "rounded-xl" : "rounded-2xl")}
    >
      {content}
    </Link>
  ) : (
    content
  );
}

export function Progress({
  percent,
  tone,
}: {
  percent: number;
  /** "danger": 100% ou mais é problema (ex.: container acima da capacidade), não conclusão. */
  tone?: "danger";
}) {
  const value = Math.min(100, Math.max(0, percent));
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-zinc-200/80"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${value}%`}
    >
      <div
        className={cx(
          "h-full rounded-full transition-all",
          value >= 100
            ? tone === "danger"
              ? "bg-red-500"
              : "bg-emerald-500"
            : tone === "danger" && value > 90
              ? "bg-amber-500"
              : "bg-brand-600",
        )}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

export type StepState = "done" | "active" | "blocked" | "pending" | "cancelled";

/**
 * Tom do selo de etapa, igual em todas as telas: concluída verde, em andamento
 * vermelho da marca, bloqueada âmbar (com o texto "Bloqueada"), não iniciada cinza.
 * Vermelho de erro fica para o que está errado (atraso, reprovação), não para bloqueio.
 */
export function stageTone(state: StepState): Tone {
  return state === "done"
    ? "success"
    : state === "blocked"
      ? "warning"
      : state === "active"
        ? "brand"
        : "neutral";
}

/** Marcador de etapa da linha do tempo (pedido, solicitação). */
export function StepDot({
  state,
  children,
}: {
  state: StepState;
  children?: ReactNode;
}) {
  const styles: Record<StepState, string> = {
    done: "bg-emerald-600 text-white",
    active: "bg-brand-600 text-white ring-4 ring-brand-100",
    blocked: "bg-amber-500 text-white ring-4 ring-amber-100",
    pending: "bg-zinc-200 text-zinc-500",
    cancelled: "bg-zinc-300 text-zinc-600 line-through",
  };
  return (
    <span
      className={cx(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
        styles[state],
      )}
    >
      {state === "done"
        ? "✓"
        : state === "blocked"
          ? "!"
          : state === "cancelled"
            ? "×"
            : children}
    </span>
  );
}

export function DescriptionList({
  items,
}: {
  items: Array<[ReactNode, ReactNode]>;
}) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.map(([label, value], i) => (
        <div key={i} className="flex flex-col">
          <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {label}
          </dt>
          <dd className="mt-0.5 text-zinc-900">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** As datas moram em src/lib/dates.ts (sempre no horário de Brasília). */
export { formatDate, intlOf };

export function formatMoney(
  amount: number | null | undefined,
  currency: string | null | undefined,
  locale?: string | { intl: string } | null,
) {
  if (amount === null || amount === undefined) return "—";
  try {
    return new Intl.NumberFormat(intlOf(locale), {
      style: "currency",
      currency: currency ?? "BRL",
    }).format(amount);
  } catch {
    return `${currency ?? ""} ${amount.toFixed(2)}`;
  }
}

/** Prazo vencido? (função pura do ponto de vista do componente: o instante é lido aqui, fora do render.) */
export function isOverdue(value: string | null | undefined): boolean {
  if (!value) return false;
  const due = Date.parse(value);
  return !Number.isNaN(due) && due < Date.now();
}
