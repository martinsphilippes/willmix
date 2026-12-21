import "server-only";

import {
  getStore,
  type OperationMode,
  type Party,
  type RadarStatus,
  type User,
} from "@/lib/db";
import { assertWellmix } from "@/lib/auth/permissions";
import { audit } from "./audit";

/**
 * Modalidade de operação do cliente: importação própria (precisa de RADAR),
 * via estrutura/trade da Wellmix, ou outra. Nada é presumido: cadastro antigo
 * fica "não informado". O gate do RADAR na criação do pedido (`runOperationGate`,
 * chave `radarGateEnabled`) saiu em 21/12/2026: nada o chamava desde que o
 * pedido nasce pela Consulta (decisão D10 do dono, docs/LIMPEZA_GO_LIVE.md).
 */
export async function setCustomerOperation(
  user: User,
  partyId: string,
  input: {
    operationMode: OperationMode | null;
    radar: RadarStatus | null;
    radarNotes?: string | null;
  },
) {
  assertWellmix(user);
  const store = getStore();
  const party = await store.get("parties", partyId);
  if (!party) throw new Error("not_found");
  if (party.type !== "customer") throw new Error("not_customer");
  const patch: Partial<Party> = {
    operationMode: input.operationMode,
    radar: input.radar,
    radarNotes: input.radarNotes ?? null,
  };
  const updated = await store.update("parties", partyId, patch);
  await audit(
    user,
    "party.operation",
    "party",
    partyId,
    `${input.operationMode ?? "—"} · RADAR ${input.radar ?? "—"}`,
    {
      operationMode: party.operationMode,
      radar: party.radar,
      radarNotes: party.radarNotes,
    },
    patch,
  );
  return updated;
}

/** Importação própria sem RADAR informado ou "sem habilitação": exige decisão da Wellmix. */
export function radarProblem(customer: Pick<Party, "operationMode" | "radar">) {
  if (customer.operationMode !== "own_import") return null;
  if (customer.radar === null) return "RADAR do cliente não informado";
  if (customer.radar === "none") return "Cliente sem habilitação RADAR";
  return null;
}
