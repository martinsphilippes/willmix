/*
 * Tarefas de Certificação e Artes sem dono certo (src/lib/services/
 * cert-art-routing.ts): o que falta designar no pedido e onde designar.
 */

/**
 * O que falta para a tarefa ter dono certo. `pool`: a arte do pedido espera
 * no bolsão das agências até uma agência ou o Designer da Wellmix travar o
 * pedido (dono, 21/12/2026, D6b); ninguém recebe a tarefa enquanto isso.
 */
export type MissingAssignment = "ocp" | "certifier" | "pool" | "analyst";

/** Onde designar cada responsável que falta (âncora do pedido ou tela). */
export const ASSIGN_HREF: Record<
  MissingAssignment,
  (orderId: string) => string
> = {
  // Quem certifica (o despachante; a chave "ocp" ficou do nome antigo):
  // Parceiros do pedido.
  ocp: (orderId) => `/app/orders/${orderId}#order-partners`,
  // Certificadora (OCP) do pedido, dona do certificado das raias do pedido de
  // compra (dono, 14/11/2026): Parceiros do pedido.
  certifier: (orderId) => `/app/orders/${orderId}#order-partners`,
  // Arte no bolsão das agências (D6b): quem trava o pedido faz a arte.
  pool: () => AGENCY_POOL_HREF,
  // Analista do pedido: sai da divisão da linha (Equipe Interna → Linhas e
  // divisões → "Distribuir agora"; antes, "/app/team#distribute" abria a aba
  // Equipe, sem a distribuição). O link só aparece para quem abre a Equipe
  // (src/components/distribute-link.tsx).
  analyst: () => "/app/team?tab=lines#distribute",
};

/**
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): o pedido sem
 * agência espera ali a agência que vai iniciar o trabalho. Antes (17/12/2026)
 * a Wellmix designava a agência em Parceiros do pedido. Desde 23/12/2026 o
 * bolsão é a aba Pendências do passo Artwork; a tela à parte saiu.
 */
export const AGENCY_POOL_HREF = "/app/flow/order/art";
