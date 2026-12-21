import { parseLeadTime, parseMoq } from "./die-cut-step";
import { LANE_KEYS } from "./purchase-lanes";

/*
 * Preenchimento em massa da tabela de produtos do passo (dono, 17/12/2026,
 * passo Embalagem; docs/FLOW_MENU.md, "Preenchimento em massa"): quem tem os
 * itens a fazer marca as linhas, toca o botão no alto da coluna e informa uma
 * vez a quantidade ou a foto, que vale para todos os produtos marcados.
 * Regras puras (o serviço grava, a tela mostra).
 */

/** Como a coluna é preenchida: um número ou um arquivo (foto ou faca). */
export type BulkFillKind = "number" | "photo" | "file" | "video" | "date";

/** As colunas com preenchimento em massa, por passo, e o que cada uma pede. */
export const STEP_BULK_FILL: Readonly<
  Record<string, Readonly<Record<string, BulkFillKind>>>
> = {
  "order/art-material": {
    [LANE_KEYS.dieCut]: "file",
    [LANE_KEYS.hdPhoto]: "photo",
    [LANE_KEYS.leadTime]: "number",
  },
  // Passo Amostra (dono, 18/12/2026): a data da retirada das amostras, no
  // campo de cada linha e no "Preencher" do alto da coluna.
  // As fotos e o vídeo da amostra também (dono, 21/12/2026: "a mesma
  // capacidade de preenchimento massivo" da Embalagem): a mesma foto ou o
  // mesmo vídeo para os produtos marcados.
  "production/sample": {
    [LANE_KEYS.samplePickup]: "date",
    [LANE_KEYS.samplePhotoBox]: "photo",
    [LANE_KEYS.samplePhotoOut]: "photo",
    [LANE_KEYS.samplePhotoScale]: "photo",
    [LANE_KEYS.samplePhotoWater]: "photo",
    [LANE_KEYS.samplePhotoNumbered]: "photo",
    [LANE_KEYS.samplePhotoPackage]: "photo",
    [LANE_KEYS.sampleVideo]: "video",
  },
};

/** Os passos com preenchimento em massa (a ação só aceita estes). */
export const BULK_FILL_STEPS = Object.keys(STEP_BULK_FILL) as [
  string,
  ...string[],
];

/** Dia da coluna de data (AAAA-MM-DD, um dia que existe); nulo se não for. */
export function parseBulkDate(raw: string): string | null {
  const day = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const at = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === day
    ? day
    : null;
}

/** O que a coluna pede no preenchimento em massa; nulo sem ele. */
export const bulkFillKind = (
  stepId: string,
  lane: string,
): BulkFillKind | null => STEP_BULK_FILL[stepId]?.[lane] ?? null;

/** Teto de produtos por preenchimento (um pedido grande tem dezenas). */
export const BULK_FILL_MAX = 300;

/**
 * Número da coluna: o pedido mínimo (peças, inteiro maior que zero) e o
 * prazo de produção (dias, de 1 a 720), as mesmas regras do quadro Die Cut.
 */
export function parseBulkNumber(lane: string, raw: string): number | null {
  if (lane === LANE_KEYS.moq) return parseMoq(raw);
  if (lane === LANE_KEYS.leadTime) return parseLeadTime(raw);
  return null;
}

/** Resultado do preenchimento: o que foi gravado, o que já estava feito e o que falhou. */
export interface BulkFillResult {
  filled: number;
  /** Marcados que quem envia não pode preencher (ficam de fora). */
  skipped: number;
  failed: number;
  /** Código da primeira recusa, para a tela dizer o motivo. */
  error: string | null;
}
