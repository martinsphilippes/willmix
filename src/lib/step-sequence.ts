import { blockedBy } from "./purchase-lanes";
import type { Requirement } from "./db/schema";

/*
 * Ordem das ações de um passo do pedido inteiro (dono, 05/12/2026: "se
 * houver ordem e dependência (ver o Mapa), aparecer apenas à medida que o
 * pré-requisito foi satisfeito"; docs/FLOW_MENU.md, "Ações do passo"). Só a
 * tela: o que vem antes de cada item, pelo Mapa do processo. Um anterior que
 * o pedido não tem não segura ninguém.
 */

/** Item → o que precisa estar feito antes, pelo Mapa (docs/MAPA_PROCESSO.md). */
export const STEP_SEQUENCE: Readonly<Record<string, readonly string[]>> = {
  // Embarque: R23 BL → R27 Embarque (data, navio e previsão vão junto com o BL).
  shipped: ["bl"],
  bl_approval: ["bl"],
  shipped_approval: ["shipped"],
  // Presença de carga: E5/E6 o processo; E7 os documentos e a liberação;
  // os custos realizados depois da liberação.
  customs_docs: ["process_number"],
  estimated_costs: ["process_number"],
  release: ["customs_docs"],
  actual_costs: ["release"],
  // Entrega: o cliente confirma o recebimento depois da entrega.
  receipt_confirmed: ["delivered"],
};

type Req = {
  key: string;
  status: Requirement["status"];
  required?: boolean | null;
};

/** O que ainda segura o item: os anteriores do Mapa e os das raias. */
export function pendingBefore(key: string, all: readonly Req[]): string[] {
  const done = new Set(
    all.filter((r) => r.status === "done").map((r) => r.key),
  );
  const present = new Set(all.map((r) => r.key));
  const mapped = (STEP_SEQUENCE[key] ?? []).filter(
    (k) => present.has(k) && !done.has(k),
  );
  return [...new Set([...mapped, ...blockedBy(key, [...all])])];
}

/** As ações do passo na ordem do Mapa: as que seguram outras primeiro. */
export function sequenceOrder<T extends { key: string }>(rows: T[]): T[] {
  const depth = (key: string, seen = new Set<string>()): number => {
    if (seen.has(key)) return 0;
    seen.add(key);
    const before = STEP_SEQUENCE[key] ?? [];
    return before.length
      ? 1 + Math.max(...before.map((k) => depth(k, seen)))
      : 0;
  };
  return rows
    .map((r, i) => ({ r, i, d: depth(r.key) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((x) => x.r);
}
