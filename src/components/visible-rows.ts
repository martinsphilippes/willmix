import { useEffect, useState, type CSSProperties, type RefObject } from "react";
import { cx } from "./ui";

/*
 * Lista com no máximo `rows` itens à vista e os outros pela rolagem (dono,
 * 28/11/2026: "Venda ao cliente" na lateral do pedido mostra até 3 produtos e
 * o total, que fica fora da rolagem). A altura vai até o topo do item
 * seguinte ao último à vista, medida na tela (o nome quebra em linhas e os
 * campos variam com a largura), e é refeita quando a largura muda. Antes da
 * medida, uma altura parecida com a de três produtos.
 */
export function useVisibleRows(
  ref: RefObject<HTMLElement | null>,
  total: number,
  rows: number | undefined,
): {
  limited: boolean;
  className: string | undefined;
  style: CSSProperties | undefined;
} {
  const limited = rows !== undefined && total > rows;
  const [maxHeight, setMaxHeight] = useState<number | null>(null);
  useEffect(() => {
    const list = ref.current;
    if (!limited || !list || rows === undefined) return;
    const measure = () => {
      const next = list.children[rows] as HTMLElement | undefined;
      if (next) setMaxHeight(next.offsetTop);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [ref, limited, rows]);
  return {
    limited,
    className: limited
      ? cx(
          // relative: o offsetTop de cada item conta a partir da lista.
          "relative overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]",
          maxHeight === null && "max-h-80",
        )
      : undefined,
    style: limited && maxHeight !== null ? { maxHeight } : undefined,
  };
}
