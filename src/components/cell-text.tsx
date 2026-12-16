import type { ReactNode } from "react";

/** Largura máxima do texto numa célula de tabela antes do "…". */
export const CELL_TEXT_MAX = "max-w-[18rem]";

/** O texto da célula, quando ela só tem texto e números; senão, null. */
export function cellText(children: ReactNode): string | null {
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (Array.isArray(children)) {
    let out = "";
    for (const c of children) {
      if (c === null || c === undefined || c === false || c === true) continue;
      if (typeof c === "string" || typeof c === "number") out += String(c);
      else return null;
    }
    return out;
  }
  return null;
}

/**
 * Tabelas numa linha (dono, 16/12/2026): o texto da célula numa linha só,
 * com "…" e o texto inteiro ao passar o mouse. Conteúdo que não é texto
 * (link, botão, campo) passa como veio. docs/ARQUITETURA.md, "Tabelas numa
 * linha".
 */
export function CellText({
  children,
  max = CELL_TEXT_MAX,
}: {
  children?: ReactNode;
  /** Classe da largura máxima; "" para não limitar (títulos). */
  max?: string;
}) {
  const text = cellText(children);
  if (text === null) return <>{children}</>;
  return (
    <span
      className={`block truncate whitespace-nowrap ${max}`.trim()}
      title={text.length > 20 ? text : undefined}
      data-cell-text=""
    >
      {text}
    </span>
  );
}
