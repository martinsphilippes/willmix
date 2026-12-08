/*
 * Setas entre os campos dos formulários (dono, 08/12/2026; docs/ARQUITETURA.md,
 * "Setas entre os campos"): em todo formulário do portal, as setas levam de um
 * campo ao vizinho pela posição na tela, como numa planilha. Este arquivo tem
 * só as regras (sem tela), para o teste conferir; quem ouve o teclado é o
 * `ArrowNav` (`src/components/arrow-nav.tsx`), montado uma vez no layout raiz.
 *
 * Quando a seta sai do campo:
 *   - ↑ ↓: sempre, menos no texto de várias linhas fora da primeira ou da
 *     última linha, nas listas com busca (que andam na lista; a lista trata a
 *     seta antes e o ouvinte respeita), nos campos com sugestões do navegador
 *     (`list`), na data/hora (as setas mudam o número) e nos botões de opção
 *     (as setas trocam a opção do grupo).
 *   - ← →: quando o cursor está na ponta do texto (início para ←, fim para →),
 *     com o campo vazio ou com o texto todo selecionado; nas listas de seleção e
 *     nas caixas de marcar, sempre.
 * Para onde vai:
 *   - ↓ ↑: a linha de campos logo abaixo (acima) e, nela, o campo mais alinhado
 *     com o de agora (a mesma coluna);
 *   - → ←: o campo ao lado na mesma linha; sem campo ao lado, o próximo
 *     (anterior) na ordem do formulário, como o Tab.
 * O campo de chegada fica com o cursor no começo (→) ou no fim (← ↑ ↓), como
 * se o cursor continuasse andando; o número continua todo selecionado
 * (`SelectOnFocus`).
 */

export type ArrowKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

export const ARROW_KEYS: readonly ArrowKey[] = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
];

export function isArrowKey(key: string): key is ArrowKey {
  return (ARROW_KEYS as readonly string[]).includes(key);
}

export interface Box {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

/** O que o ouvinte sabe do campo de agora, para decidir se a seta sai dele. */
export interface FieldState {
  /** "input", "select" ou "textarea". */
  tag: string;
  /** `type` do input ("text", "checkbox"…); vazio nos outros. */
  type: string;
  /** Lista com busca (role="combobox") ou campo com sugestões (`list`). */
  listField: boolean;
  /** A lista dele está aberta (aria-expanded="true"). */
  listOpen: boolean;
  value: string;
  /** Posição do cursor; nulo quando o campo não diz (e-mail, número). */
  selectionStart: number | null;
  selectionEnd: number | null;
}

/** Tipos de input em que as setas têm uso próprio: ficam com elas. */
const NATIVE_ARROWS = new Set([
  "date",
  "datetime-local",
  "month",
  "week",
  "time",
  "range",
  "color",
  "radio",
]);

/** Tipos de input que não são campo de digitar nem de escolher. */
const NOT_FIELDS = new Set([
  "hidden",
  "button",
  "submit",
  "reset",
  "image",
]);

/** Se o input desse tipo entra na navegação (como origem ou destino). */
export function isNavigableType(type: string): boolean {
  const t = type.toLowerCase();
  return !NOT_FIELDS.has(t);
}

/** Se a seta deve levar para outro campo (e não mexer no campo de agora). */
export function arrowLeavesField(key: ArrowKey, f: FieldState): boolean {
  const type = f.type.toLowerCase();
  if (f.tag === "input" && (NATIVE_ARROWS.has(type) || !isNavigableType(type)))
    return false;
  const vertical = key === "ArrowUp" || key === "ArrowDown";
  if (f.listOpen) return false;
  if (f.tag === "select" || (f.tag === "input" && type === "checkbox"))
    return true;
  if (f.tag === "input" && type === "file") return true;
  if (vertical && f.listField) return false;
  const { value, selectionStart: s, selectionEnd: e } = f;
  if (s === null || e === null) {
    // Sem posição do cursor (e-mail, número): ↑ ↓ saem; ← → só no vazio.
    return vertical || value.length === 0;
  }
  const all = s === 0 && e === value.length;
  if (f.tag === "textarea" && vertical) {
    if (all) return true;
    if (s !== e) return false;
    return key === "ArrowUp"
      ? !value.slice(0, s).includes("\n")
      : !value.slice(e).includes("\n");
  }
  if (vertical) return true;
  if (all) return true;
  if (s !== e) return false;
  return key === "ArrowLeft" ? s === 0 : e === value.length;
}

const overlap = (a0: number, a1: number, b0: number, b1: number) =>
  Math.min(a1, b1) - Math.max(a0, b0);

/** Tolerância (px) para campos lado a lado com alturas um pouco diferentes. */
const SLACK = 4;

/**
 * O campo de destino da seta, pela posição: devolve o índice em `boxes` (os
 * campos do formulário na ordem da página) ou nulo quando não há para onde ir.
 */
export function pickArrowTarget(
  key: ArrowKey,
  from: number,
  boxes: readonly Box[],
): number | null {
  const c = boxes[from];
  if (!c) return null;
  const cx = (c.left + c.right) / 2;
  const others = boxes
    .map((b, i) => ({ b, i }))
    .filter(({ i }) => i !== from);

  if (key === "ArrowLeft" || key === "ArrowRight") {
    const right = key === "ArrowRight";
    const cy = (c.top + c.bottom) / 2;
    const sameRow = others.filter(({ b }) => {
      const v = overlap(c.top, c.bottom, b.top, b.bottom);
      const minH = Math.min(c.bottom - c.top, b.bottom - b.top);
      return v > 0 && v >= minH * 0.3;
    });
    const side = sameRow.filter(({ b }) =>
      right ? b.left >= c.right - SLACK : b.right <= c.left + SLACK,
    );
    if (side.length) {
      side.sort((p, q) => {
        const dp = right ? p.b.left - c.right : c.left - p.b.right;
        const dq = right ? q.b.left - c.right : c.left - q.b.right;
        if (dp !== dq) return dp - dq;
        return (
          Math.abs((p.b.top + p.b.bottom) / 2 - cy) -
          Math.abs((q.b.top + q.b.bottom) / 2 - cy)
        );
      });
      return side[0].i;
    }
    // Sem vizinho na linha: o próximo (anterior) na ordem, como o Tab.
    const next = right ? from + 1 : from - 1;
    return next >= 0 && next < boxes.length ? next : null;
  }

  const down = key === "ArrowDown";
  const beyond = others.filter(({ b }) =>
    down ? b.top >= c.bottom - SLACK : b.bottom <= c.top + SLACK,
  );
  if (!beyond.length) return null;
  // A linha mais próxima: o primeiro topo abaixo (a última base acima) e os
  // campos que começam até meia altura depois dele.
  const edge = down
    ? Math.min(...beyond.map(({ b }) => b.top))
    : Math.max(...beyond.map(({ b }) => b.bottom));
  const row = beyond.filter(({ b }) => {
    const h = (b.bottom - b.top) / 2;
    return down ? b.top <= edge + Math.max(h, SLACK) : b.bottom >= edge - Math.max(h, SLACK);
  });
  row.sort((p, q) => {
    const op = overlap(c.left, c.right, p.b.left, p.b.right);
    const oq = overlap(c.left, c.right, q.b.left, q.b.right);
    if ((op > 0) !== (oq > 0)) return op > 0 ? -1 : 1;
    const dp = Math.abs((p.b.left + p.b.right) / 2 - cx);
    const dq = Math.abs((q.b.left + q.b.right) / 2 - cx);
    if (dp !== dq) return dp - dq;
    return p.i - q.i;
  });
  return row[0].i;
}

/** Onde fica o cursor no campo de chegada. */
export function caretOnArrival(key: ArrowKey): "start" | "end" {
  return key === "ArrowRight" ? "start" : "end";
}
