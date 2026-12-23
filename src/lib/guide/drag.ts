/*
 * Balão do Guia arrastável (dono, 23/12/2026: "o bubble chat dele tem que me
 * permitir arrastar para caso eu queira clicar em algo abaixo dele"): o
 * botão e o painel andam juntos pelo mesmo deslocamento, que nunca deixa
 * nenhum dos dois sair da tela. Regra pura, sem DOM.
 */

export interface GuideOffset {
  x: number;
  y: number;
}

export interface GuideRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Onde o navegador guarda a posição (por aparelho). */
export const GUIDE_POS_KEY = "wm-guide-pos";
/** Distância mínima até a borda da tela. */
export const GUIDE_DRAG_MARGIN = 8;
/** Abaixo disso é um toque (abre e fecha), não um arrasto. */
export const GUIDE_DRAG_THRESHOLD = 5;

const limit = (v: number, lo: number, hi: number) =>
  hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

/**
 * O deslocamento mais perto do pedido que mantém todos os retângulos (na
 * posição de origem, sem deslocamento) dentro da tela.
 */
export function clampGuideOffset(
  offset: GuideOffset,
  rects: GuideRect[],
  viewport: { width: number; height: number },
  margin = GUIDE_DRAG_MARGIN,
): GuideOffset {
  if (!rects.length) return { x: 0, y: 0 };
  const box = rects.reduce((a, r) => ({
    left: Math.min(a.left, r.left),
    top: Math.min(a.top, r.top),
    right: Math.max(a.right, r.right),
    bottom: Math.max(a.bottom, r.bottom),
  }));
  return {
    x: Math.round(
      limit(offset.x, margin - box.left, viewport.width - margin - box.right),
    ),
    y: Math.round(
      limit(offset.y, margin - box.top, viewport.height - margin - box.bottom),
    ),
  };
}

/** A posição guardada (ou a de fábrica, se não há ou está estragada). */
export function parseGuideOffset(raw: string | null): GuideOffset {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<GuideOffset>) : null;
    if (v && Number.isFinite(v.x) && Number.isFinite(v.y))
      return { x: Number(v.x), y: Number(v.y) };
  } catch {
    /* posição estragada: volta ao canto */
  }
  return { x: 0, y: 0 };
}
