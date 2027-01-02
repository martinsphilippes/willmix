"use server";

import { z } from "zod";
import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { MESSAGE_MAX_LENGTH } from "@/lib/db/schema";
import { field, requireUser, run, runInPlace, str } from "./helpers";

/*
 * Mensagens (chat interno). Quem tem a tela Mensagens no perfil escreve e
 * abre assuntos; o serviço confere a empresa da conversa e se ele vê a
 * solicitação/o pedido do assunto. A conversa é privada entre dois logins
 * (docs/CHAT_IDENTITY.md): só os dois escrevem; o administrador lê.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const optionalId = ID.nullable();
/** Id do arquivo que o navegador subiu direto ao armazenamento. */
const uploadedId = z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/);
const bodySchema = z.string().trim().min(1).max(MESSAGE_MAX_LENGTH);
const BASE = "/app/messages";

/** Volta para a tela do chat no assunto em que a pessoa estava. */
function threadBack(conversationId: string, topicId: string) {
  const c = ID.safeParse(conversationId);
  const t = ID.safeParse(topicId);
  if (!c.success) return BASE;
  return t.success ? `${BASE}?c=${c.data}&t=${t.data}` : `${BASE}?c=${c.data}`;
}

/** Volta de quem abriu o chat de outra tela (solicitação, cotação ou pedido). */
function pageBack(form: FormData) {
  const back = str(form, "back");
  return /^\/app\/(requests|quotes|orders)\/[A-Za-z0-9_-]{1,64}$/.test(back)
    ? back
    : BASE;
}

const optional = (form: FormData, key: string) => str(form, key) || null;

/** Envia uma mensagem no assunto; a conversa se atualiza no lugar. */
export async function postMessageAction(form: FormData) {
  const user = await requireUser();
  const back = threadBack(str(form, "conversationId"), str(form, "topicId"));
  await runInPlace(back, async () => {
    assertScreen(user, "messages");
    const topicId = ID.parse(str(form, "topicId"));
    // Anexo: arquivo no formulário (até ~4 MB) ou já subido direto.
    const file = form.get("file");
    const uploadedFileId = str(form, "uploadedFileId");
    const attachment =
      file instanceof File && file.size > 0
        ? file
        : uploadedFileId
          ? { fileKey: uploadedId.parse(uploadedFileId) }
          : null;
    // Sem anexo o texto é obrigatório; com anexo pode ficar vazio. Recusado
    // (vazio ou longo demais): a tela aponta o campo da mensagem.
    const body = attachment
      ? field(form, "body", z.string().trim().max(MESSAGE_MAX_LENGTH))
      : field(form, "body", bodySchema);
    // Resposta a uma mensagem marcada (o serviço confere que é deste assunto).
    const replyTo = str(form, "replyToMessageId");
    const { postMessage } = await import("@/lib/services/messages");
    // A conversa que a tela mostrava: o serviço recusa se o assunto não é dela.
    const conversationId = str(form, "conversationId");
    await postMessage(user, topicId, body, attachment, {
      replyToMessageId: replyTo ? ID.parse(replyTo) : null,
      conversationId: conversationId ? ID.parse(conversationId) : null,
    });
  });
}

/**
 * "Traduzir" / "Tentar de novo" numa mensagem da conversa aberta: traduz na
 * hora (quem tocou espera a IA) e a conversa se atualiza no lugar. O serviço
 * confere se o login vê o assunto da mensagem.
 */
export async function translateMessageAction(form: FormData) {
  const user = await requireUser({ consult: true });
  const back = threadBack(str(form, "conversationId"), str(form, "topicId"));
  await runInPlace(back, async () => {
    assertScreen(user, "messages");
    const id = ID.parse(str(form, "messageId"));
    const { translateMessageFor } = await import("@/lib/services/messages");
    await translateMessageFor(user, id);
  });
}

/**
 * Marca o assunto aberto como lido. Chamada pela tela de Mensagens quando
 * mostra mensagens novas (a página em si não marca nada ao ser montada), e
 * atualiza o selo do menu e o sino.
 */
export async function markTopicReadAction(
  conversationId: string,
  topicId: string,
) {
  const user = await requireUser({ consult: true });
  await runInPlace(threadBack(conversationId, topicId), async () => {
    assertScreen(user, "messages");
    const id = ID.parse(topicId);
    const { markTopicRead } = await import("@/lib/services/messages");
    await markTopicRead(user, id);
  });
}

/**
 * "Conversar com a Wellmix" / "Conversar com a empresa" na solicitação ou no
 * pedido: abre (ou cria) o assunto e vai para ele.
 */
export async function openChatAction(form: FormData) {
  const user = await requireUser();
  await run(pageBack(form), async () => {
    assertScreen(user, "messages");
    const input = {
      partyId: optionalId.parse(optional(form, "partyId")),
      requestId: optionalId.parse(optional(form, "requestId")),
      orderId: optionalId.parse(optional(form, "orderId")),
    };
    const { openTopic } = await import("@/lib/services/messages");
    const opened = await openTopic(user, input);
    return threadBack(opened.conversationId, opened.topicId);
  });
}

/**
 * Árvore de assuntos: pedido ou item ainda sem conversa. Abre (ou cria) o
 * assunto na conversa em que a pessoa está e vai para ele.
 */
export async function openTreeTopicAction(form: FormData) {
  const user = await requireUser();
  const conversationId = str(form, "conversationId");
  await run(threadBack(conversationId, ""), async () => {
    assertScreen(user, "messages");
    const input = {
      conversationId: ID.parse(conversationId),
      orderId: optionalId.parse(optional(form, "orderId")),
      orderItemId: optionalId.parse(optional(form, "orderItemId")),
    };
    const { openTopic } = await import("@/lib/services/messages");
    const opened = await openTopic(user, input);
    return threadBack(opened.conversationId, opened.topicId);
  });
}

/**
 * "Nova conversa": a pessoa escolhida (`user:<id>`; a conversa é privada
 * entre os dois logins). Wellmix: qualquer login de fora ativo (ou
 * `party:<id>` da lista antiga: o login único da empresa); de fora: uma
 * pessoa da lista curta da Wellmix (conferida no serviço).
 */
export async function startConversationAction(form: FormData) {
  const user = await requireUser();
  await run(BASE, async () => {
    assertScreen(user, "messages");
    const target = z
      .string()
      .regex(/^(party|user):[A-Za-z0-9_-]{1,64}$/)
      .parse(str(form, "target"));
    const [kind, id] = target.split(":");
    if (kind === "party") assertWellmix(user);
    const { openTopic } = await import("@/lib/services/messages");
    const opened = await openTopic(
      user,
      kind === "party" ? { partyId: id } : { peerUserId: id },
    );
    return threadBack(opened.conversationId, opened.topicId);
  });
}
