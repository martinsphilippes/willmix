import { ownsUser } from "@/lib/auth/profile-view";
import "server-only";
import { getStore } from "@/lib/db";
import { listByIds } from "@/lib/db/lookup";
import type { User } from "@/lib/db/schema";
import { canOpenTopic } from "./messages";

/*
 * Prévia da conversa de uma solicitação (dono, 23/11/2026): as últimas
 * mensagens dos assuntos da solicitação que o login pode abrir, para a tela
 * do produto no pedido mostrar a conversa à vista. Só leitura: não cria
 * assunto nem marca como lido; escrever continua pela caixa do chat.
 */

export interface ChatPreviewMessage {
  id: string;
  author: string;
  /** Escrita por quem está vendo. */
  mine: boolean;
  body: string;
  attachment: boolean;
  at: string;
}

export interface ChatPreview {
  /** Mensagens em todos os assuntos visíveis da solicitação. */
  total: number;
  /** As últimas, da mais antiga para a mais nova. */
  messages: ChatPreviewMessage[];
}

export async function requestChatPreview(
  user: User,
  requestId: string,
  limit = 5,
): Promise<ChatPreview> {
  return topicsPreview(user, { requestId }, limit);
}

/**
 * A mesma prévia para um produto do pedido (dono, 05/12/2026: a tela do
 * produto no passo, com a conversa dele à vista na coluna da direita).
 */
export async function orderItemChatPreview(
  user: User,
  orderItemId: string,
  limit = 6,
  /**
   * Só as conversas com esta empresa (passo Arte: a agência; o fornecedor
   * não entra na conversa da arte, dono, 05/12/2026). `null`: nenhuma.
   */
  partyId?: string | null,
): Promise<ChatPreview> {
  if (partyId === null) return { total: 0, messages: [] };
  return topicsPreview(user, { orderItemId }, limit, partyId);
}

/**
 * A conversa do pedido (dono, 05/12/2026: o item do passo sozinho, com a
 * conversa ao lado): os assuntos do pedido inteiro, sem os dos produtos.
 */
export async function orderChatPreview(
  user: User,
  orderId: string,
  limit = 6,
  partyId?: string | null,
): Promise<ChatPreview> {
  if (partyId === null) return { total: 0, messages: [] };
  return topicsPreview(user, { orderId }, limit, partyId);
}

async function topicsPreview(
  user: User,
  filter: { requestId: string } | { orderItemId: string } | { orderId: string },
  limit: number,
  partyId?: string,
): Promise<ChatPreview> {
  const store = getStore();
  let topics = (
    await store.list("conversation_topics", { filter }).catch(() => [])
  ).filter((x) => !("orderId" in filter) || !x.orderItemId);
  if (partyId && topics.length) {
    const conversations = await listByIds(store, "conversations", [
      ...new Set(topics.map((x) => x.conversationId)),
    ]);
    const ofParty = new Set(
      conversations.filter((c) => c.partyId === partyId).map((c) => c.id),
    );
    topics = topics.filter((x) => ofParty.has(x.conversationId));
  }
  const visible: string[] = [];
  for (const topic of topics)
    if (await canOpenTopic(user, topic.id)) visible.push(topic.id);
  if (!visible.length) return { total: 0, messages: [] };
  const messages = (
    await store.list("messages", { filter: { topicId: visible } })
  ).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const last = messages.slice(-limit);
  const authors = await listByIds(store, "users", [
    ...new Set(last.map((m) => m.authorUserId)),
  ]);
  return {
    total: messages.length,
    messages: last.map((m) => ({
      id: m.id,
      author: authors.find((u) => u.id === m.authorUserId)?.name ?? "—",
      mine: ownsUser(user, m.authorUserId),
      body: m.body,
      attachment: !!m.attachmentDocumentId,
      at: m.createdAt,
    })),
  };
}
