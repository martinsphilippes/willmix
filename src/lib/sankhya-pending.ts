import type { Party, Product } from "@/lib/db/schema";
import { awaitingApproval } from "@/lib/product-approval";

/*
 * Envio pendente ao Sankhya (docs/SANKHYA.md, "Quem manda em cada campo"):
 * regras puras, usadas pela sincronização portal → Sankhya e pela carga
 * Sankhya → portal.
 *
 * Pendente = criado a partir de `syncSince` (gravado ao ligar a execução) e
 * sem código do Sankhya, ou alterado depois da última sincronização
 * (`sankhyaSyncedAt`).
 *
 * Dono, 02/12/2026: o cadastro com envio pendente fica protegido da carga.
 * A carga não desfaz a edição feita no portal; quando o envio passa, o
 * Sankhya e o portal ficam iguais e a carga volta a atualizar o cadastro.
 */

export type SyncKind = "create" | "update";

/** Carimbo de sincronizado: 10 s à frente, para a própria gravação não virar pendência. */
export const syncedStamp = () => new Date(Date.now() + 10_000).toISOString();

const later = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "") > (b ?? "") ? (a ?? "") : (b ?? "");

type SyncRow = {
  createdAt: string;
  updatedAt: string;
  sankhyaCode?: string | null;
  sankhyaSyncedAt?: string | null;
};

/** O que falta sincronizar num cadastro (fornecedor/cliente ou produto). */
export function pendingKind(
  row: SyncRow,
  since: string | null | undefined,
): SyncKind | null {
  if (!since) return null;
  if (!row.sankhyaCode) return row.createdAt >= since ? "create" : null;
  return row.updatedAt > later(since, row.sankhyaSyncedAt) ? "update" : null;
}

/** Os tipos de parceiro que o portal envia ao Sankhya. */
export const SYNC_PARTY_TYPES: ReadonlySet<Party["type"]> = new Set([
  "supplier",
  "customer",
  // Supplier/Trading e Factory vão ao Sankhya como fornecedor, com o tipo no
  // AD_TIPOFORN (dono, 03/12/2026: a view de fornecedores dá o caminho de
  // volta, COD_TIPO_FORNECEDOR).
  "trading",
  "supplier_partner",
  "factory",
]);

/**
 * O parceiro tem envio pendente ao Sankhya (inclusão ou alteração)? Só os
 * tipos que o portal envia; a empresa do grupo (código "EMP-…") não vai.
 */
export function pendingPartySync(
  party: SyncRow & Pick<Party, "type">,
  since: string | null | undefined,
): SyncKind | null {
  if (!SYNC_PARTY_TYPES.has(party.type)) return null;
  if (party.sankhyaCode?.startsWith("EMP-")) return null;
  return pendingKind(party, since);
}

/**
 * O produto tem envio pendente ao Sankhya? O que aguarda a aprovação fica no
 * portal até ser aprovado (docs/NEW_PRODUCT.md).
 */
export function pendingProductSync(
  product: SyncRow &
    Pick<Product, "active"> &
    Partial<Pick<Product, "approvalStatus">>,
  since: string | null | undefined,
): SyncKind | null {
  if (awaitingApproval(product)) return null;
  return pendingKind(product, since);
}

/**
 * Para as gravações que vêm do próprio Sankhya fora da carga dos cadastros
 * (fotos, caixas): mantém o cadastro como estava. O que não tinha envio
 * pendente continua sem (carimbo novo); o que tinha continua pendente (sem
 * carimbo, a edição do portal ainda precisa ir). Sem isso, toda foto nova
 * virava "produto alterado no portal": ia de volta ao Sankhya e, com a
 * proteção, ficava fora da carga até o envio passar.
 */
export function keepSynced(
  row: SyncRow,
  since: string | null | undefined,
): { sankhyaSyncedAt?: string } {
  if (!since || !row.sankhyaCode) return {};
  return pendingKind(row, since) ? {} : { sankhyaSyncedAt: syncedStamp() };
}
