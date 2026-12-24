/*
 * Inspeção parcial (dono, 21/12/2026; docs/FREIGHT_BOOKING.md, "Inspeção
 * parcial"). Regras puras, sem banco:
 *
 * - o que entra na Solicitação de Container é a quantidade inspecionada, que
 *   pode ser menor que a do pedido;
 * - o Supplier informa as caixas de cada produto na inspeção; caixas que
 *   cobrem menos do que falta fazem a inspeção parcial, com a nova data de
 *   inspeção do resto;
 * - a Wellmix autoriza a parcial junto com a validação; aprovada, a parte
 *   inspecionada vira um pedido do portal que segue para o Booking, e o
 *   original (intacto, também no Sankhya) volta para a inspeção do que falta.
 */

/** Um item do pedido original: a quantidade e o que já saiu em inspeções. */
export interface SplitItem {
  id: string;
  quantity: number;
  /** Peças já levadas pelas inspeções anteriores. */
  taken: number;
}

/** O que ainda falta inspecionar do item. */
export const remainingOf = (item: Pick<SplitItem, "quantity" | "taken">) =>
  Math.max(0, item.quantity - item.taken);

/** Uma linha (produto) da inspeção: os itens dela, as caixas e a caixa master. */
export interface SplitLine {
  items: SplitItem[];
  cartons: number | null;
  masterQty: number | null;
}

/** Peças que as caixas informadas cobrem na linha (até o que falta). */
export function linePieces(line: SplitLine): number {
  const remaining = line.items.reduce((a, i) => a + remainingOf(i), 0);
  if (!line.cartons || !line.masterQty) return remaining;
  return Math.min(remaining, line.cartons * line.masterQty);
}

/** A inspeção é parcial: em alguma linha as caixas não cobrem o que falta. */
export const isPartial = (lines: readonly SplitLine[]) =>
  lines.some(
    (l) => linePieces(l) < l.items.reduce((a, i) => a + remainingOf(i), 0),
  );

/**
 * As peças inspecionadas de cada item: a linha reparte o que as caixas
 * cobrem entre as variações, pelo que falta de cada uma (o resto da
 * divisão vai para as primeiras). Item sem nada: fica de fora.
 */
export function splitQuantities(
  lines: readonly SplitLine[],
): Map<string, number> {
  const out = new Map<string, number>();
  for (const line of lines) {
    const pieces = linePieces(line);
    const open = line.items.filter((i) => remainingOf(i) > 0);
    const total = open.reduce((a, i) => a + remainingOf(i), 0);
    if (!pieces || !total) continue;
    let given = 0;
    const shares = open.map((i) => {
      const share = Math.floor((pieces * remainingOf(i)) / total);
      given += share;
      return { item: i, share };
    });
    // O que sobrou da divisão, uma peça por vez, nas primeiras com espaço.
    while (given < pieces) {
      const s = shares.find((x) => x.share < remainingOf(x.item));
      if (!s) break;
      s.share++;
      given++;
    }
    for (const s of shares) if (s.share > 0) out.set(s.item.id, s.share);
  }
  return out;
}

/** Nada mais falta inspecionar do pedido original depois desta parte. */
export function exhausts(
  items: readonly SplitItem[],
  inspected: ReadonlyMap<string, number>,
): boolean {
  return items.every((i) => remainingOf(i) - (inspected.get(i.id) ?? 0) <= 0);
}

/* ------------------------------------------------------------------------ */
/* Cores (dono, 21/12/2026: na parcial, o Supplier informa quantas peças de   */
/* cada cor foram inspecionadas quando o item não vai inteiro)               */
/* ------------------------------------------------------------------------ */

export interface ColorCount {
  color: string;
  quantity: number;
}

/** O que falta de cada cor do item: as cores do pedido menos as já levadas. */
export function remainingColors(
  colors: readonly ColorCount[] | null | undefined,
  taken: ReadonlyMap<string, number> | undefined,
): ColorCount[] {
  return (colors ?? [])
    .map((c) => ({
      color: c.color,
      quantity: Math.max(0, c.quantity - (taken?.get(c.color) ?? 0)),
    }))
    .filter((c) => c.quantity > 0);
}

/** O item pede as cores na parcial: tem mais de uma cor e não vai inteiro. */
export const needsColors = (
  colors: readonly ColorCount[],
  share: number,
  remaining: number,
) => colors.length > 1 && share > 0 && share < remaining;

/**
 * As cores informadas valem: cada uma até o que falta dela e a soma igual às
 * peças do item nesta inspeção.
 */
export function colorsValid(
  informed: Readonly<Record<string, number>> | undefined,
  colors: readonly ColorCount[],
  share: number,
): boolean {
  if (!informed) return false;
  let sum = 0;
  for (const c of colors) {
    const n = informed[c.color] ?? 0;
    if (!Number.isInteger(n) || n < 0 || n > c.quantity) return false;
    sum += n;
  }
  return sum === share;
}
