import { requireScreen } from "@/lib/auth/guard";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { MESSAGE_MAX_LENGTH, type PartyType, type Role } from "@/lib/db/schema";
import {
  chatTypeLabel,
  externalContactsFor,
  getConversationView,
  listConversationsFor,
  topicLabel,
  topicTree,
  translateShown,
  type ConversationSummary,
  type ConversationView,
  type TopicNode,
} from "@/lib/services/messages";
import { translationOn } from "@/lib/services/message-translation";
import { withTranslationText } from "@/lib/message-translation";
import { MessageTranslationNote } from "@/components/message-translation-note";
import { getT } from "@/i18n/server";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";
import { ActionError } from "@/components/action-error";
import {
  Badge,
  Card,
  Empty,
  Field,
  PageHeader,
  Select,
  Textarea,
  TextLink,
  cx,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { SearchPicker } from "@/components/search-picker";
import { partyPickerLabels } from "@/components/party-picker-labels";
import { MessageAttach } from "@/components/message-attach";
import { ChatAttachmentView } from "@/components/chat-attachment";
import {
  chatIdentityLabels,
  chatReplyLabels,
  chatUploadLabels,
} from "@/components/chat-upload-labels";
import {
  ChatIdentityHeader,
  ChatMessageMeta,
  ChatSendingTo,
  type ChatIdentityLabels,
} from "@/components/chat-identity";
import { ReplyComposer, ReplyQuote, ReplySwipe } from "@/components/chat-reply";
import { replyTarget } from "@/lib/chat-reply";
import { MarkTopicRead, MessagesAutoRefresh } from "@/components/messages-live";
import {
  openTreeTopicAction,
  postMessageAction,
  startConversationAction,
  translateMessageAction,
} from "../actions/messages";

/*
 * Mensagens: chat da Wellmix com as empresas parceiras. Duas colunas no
 * computador (lista à esquerda, conversa à direita), uma embaixo da outra no
 * celular. Wellmix: lista de conversas (todas as empresas) e "Nova conversa";
 * quem é de fora: os assuntos da conversa da própria empresa. A conversa se
 * atualiza sozinha a cada 20 s e o assunto aberto é marcado como lido pela
 * tela (Server Action), não pela leitura da página.
 *
 * Conversa privada entre dois logins (dono, 18/11/2026; docs/CHAT_IDENTITY.md):
 * a lista mostra a outra pessoa; em cima da conversa, "Enviando como" e
 * "Destinatário"; cada mensagem, autor, login e para quem foi; o campo de
 * envio, "Enviando para". O administrador lê as conversas dos outros sem
 * escrever; a conversa antiga da empresa é só leitura.
 */

/** Rótulo do tipo da empresa ou do papel do login (messages.ts). */
const typeLabel = (t: Translate, type: PartyType | Role | null) =>
  chatTypeLabel(t, type);

function formatWhen(value: string | null | undefined, intl: string) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(intl, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

const param = (v: string | string[] | undefined) =>
  typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : null;

function UnreadPill({ n, t }: { n: number; t: Translate }) {
  if (n <= 0) return null;
  return (
    <span
      className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold leading-5 text-white"
      title={t("messages.unread", { n })}
      aria-label={t("messages.unread", { n })}
      data-unread={n}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

export default async function MessagesPage({
  searchParams,
}: PageProps<"/app/messages">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "messages");
  const t = await getT();
  const sp = await searchParams;
  const { error, fields: invalidFields, at: errorToken } = sp;
  const wellmix = isWellmix(user);
  const conversations = await listConversationsFor(user);
  const selectedId = param(sp.c) ?? conversations[0]?.id ?? null;
  let view: ConversationView | null = null;
  if (selectedId) {
    try {
      // No idioma da tela: cada um lê a mensagem do outro lado traduzida.
      view = await getConversationView(user, selectedId, param(sp.t), {
        locale: t.locale,
      });
    } catch (e) {
      if (e instanceof ForbiddenError) notFound();
      throw e;
    }
  }
  if (view) {
    // Mensagem antiga sem tradução: traduz agora (aparece na próxima atualização).
    const shown = translateShown(view);
    view = {
      ...shown,
      messages: withTranslationText(t, shown.messages, wellmix),
    };
  }
  const aiOn = view ? await translationOn() : false;
  // Conversa nova (Wellmix): empresa ou login escolhidos por busca (a lista
  // com as ~32 mil empresas deixava a tela com 8,9 MB).
  const canStart = wellmix;
  // Quem é de fora começa conversa com a lista curta da Wellmix.
  const contacts = wellmix ? [] : await externalContactsFor(user);
  const tree = view ? await topicTree(t, view.topics) : [];
  const idLabels = chatIdentityLabels(t);
  const errorText = !error
    ? null
    : error === "invalid_input"
      ? t("messages.error.message_empty")
      : t(`messages.error.${error}` as DictionaryKey) !==
          `messages.error.${error}`
        ? t(`messages.error.${error}` as DictionaryKey)
        : fallbackError(t, String(error));
  const lastMessage = view?.messages[view.messages.length - 1];

  return (
    <>
      <MessagesAutoRefresh />
      {view && lastMessage && view.topic.unread > 0 ? (
        <MarkTopicRead
          conversationId={view.conversation.id}
          topicId={view.topic.id}
          lastMessageId={lastMessage.id}
        />
      ) : null}
      <PageHeader
        title={t("messages.title")}
        subtitle={
          wellmix
            ? t("messages.subtitle.wellmix")
            : t("messages.subtitle.external")
        }
        actions={
          wellmix ? (
            <TextLink href="/app/messages/control" data-msgctl-link>
              {t("msgctl.link")}
            </TextLink>
          ) : null
        }
      />
      <ActionError
        t={t}
        code={error}
        text={errorText}
        fields={invalidFields}
        token={errorToken}
      />
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          {canStart ? (
            <Card dense title={t("messages.new")}>
              <form
                action={startConversationAction}
                className="flex flex-wrap items-end gap-2"
                data-new-conversation
              >
                <div className="min-w-0 flex-1">
                  <Field label={t("messages.new.pickLogin")}>
                    <SearchPicker
                      endpoint="/api/messages/targets"
                      marker="chat-target"
                      kind="new"
                      name="target"
                      required
                      ariaLabel={t("messages.new.pickLogin")}
                      labels={{
                        ...partyPickerLabels(t),
                        placeholder: t("messages.new.chooseLogin"),
                      }}
                    />
                  </Field>
                </div>
                <SubmitButton variant="secondary">
                  {t("messages.new.open")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}
          {!wellmix && contacts.length ? (
            <Card dense title={t("messages.new.external")}>
              <form
                action={startConversationAction}
                className="flex flex-wrap items-end gap-2"
                data-new-conversation-external
              >
                <div className="min-w-0 flex-1">
                  <Field label={t("messages.new.externalPick")}>
                    <Select search name="target" required defaultValue="">
                      <option value="" disabled>
                        {t("messages.new.chooseLogin")}
                      </option>
                      {contacts.map((c) => (
                        <option key={c.userId} value={`user:${c.userId}`}>
                          {c.login ? `${c.name} (${c.login})` : c.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <SubmitButton variant="secondary">
                  {t("messages.new.open")}
                </SubmitButton>
              </form>
            </Card>
          ) : null}
          <ConversationList
            t={t}
            conversations={conversations}
            selectedId={view?.conversation.id ?? null}
            labels={idLabels}
          />
        </div>
        <div className="min-w-0">
          {view ? (
            <Thread
              t={t}
              view={view}
              tree={tree}
              aiOn={aiOn}
              labels={idLabels}
            />
          ) : (
            <Empty>
              {wellmix
                ? t("messages.empty.conversations")
                : t("messages.empty.select")}
            </Empty>
          )}
        </div>
      </div>
    </>
  );
}

function ConversationList({
  t,
  conversations,
  selectedId,
  labels,
}: {
  t: Translate;
  conversations: ConversationSummary[];
  selectedId: string | null;
  labels: ChatIdentityLabels;
}) {
  return (
    <Card dense title={t("messages.conversations")}>
      {conversations.length ? (
        <ul className="-mx-1 space-y-0.5" data-conversations>
          {conversations.map((c) => {
            const current = c.id === selectedId;
            return (
              <li key={c.id}>
                <Link
                  href={`/app/messages?c=${c.id}`}
                  aria-current={current ? "page" : undefined}
                  data-conversation={c.id}
                  className={cx(
                    "block rounded-lg px-2 py-1.5 transition",
                    current ? "bg-brand-50" : "hover:bg-zinc-50",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cx(
                        "min-w-0 flex-1 truncate text-sm",
                        c.unread > 0 || current
                          ? "font-semibold text-zinc-900"
                          : "text-zinc-800",
                      )}
                    >
                      {c.name}
                    </span>
                    {c.mode === "legacy" ? (
                      <Badge>{labels.legacy}</Badge>
                    ) : null}
                    <UnreadPill n={c.unread} t={t} />
                  </span>
                  {c.peer && !c.readOnly ? (
                    <span
                      className="mt-0.5 block truncate text-xs text-zinc-500"
                      title={[
                        c.peer.login,
                        c.peer.side === "wellmix" ? labels.wellmix : c.peer.org,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      data-conversation-peer={c.peer.userId}
                    >
                      {[
                        c.peer.login,
                        c.peer.side === "wellmix" ? labels.wellmix : c.peer.org,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  ) : null}
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                    {typeLabel(t, c.type) ? (
                      <span className="shrink-0">{typeLabel(t, c.type)}</span>
                    ) : null}
                    <span className="min-w-0 flex-1 truncate">
                      {c.lastMessagePreview ?? ""}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatWhen(c.lastMessageAt, t.intl)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>{t("messages.empty.conversations")}</Empty>
      )}
    </Card>
  );
}

/**
 * Assuntos da conversa em árvore: Geral; cada pedido pelo número com os
 * produtos embaixo; cada solicitação pelo número com o produto. Lista (quem
 * é de fora) ou abas (Wellmix, em cima da conversa). Pedido ou item ainda
 * sem conversa: um toque abre.
 */
function TopicLinks({
  t,
  view,
  tree,
  vertical,
}: {
  t: Translate;
  view: ConversationView;
  tree: TopicNode[];
  vertical?: boolean;
}) {
  const base = cx(
    "inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm transition",
    vertical ? "flex w-full" : "",
  );
  const node = (n: TopicNode, depth: number) => {
    const current = !!n.topic && n.topic.id === view.topic.id;
    const indent = vertical && depth ? "ml-4" : "";
    const text = (
      <span className="min-w-0 flex-1 truncate">
        {!vertical && depth ? "› " : null}
        {n.label}
        {n.sub ? (
          <span
            className={cx(
              "block truncate text-xs font-normal",
              current ? "text-white/85" : "text-zinc-500",
            )}
          >
            {n.sub}
          </span>
        ) : null}
      </span>
    );
    const row = n.topic ? (
      <Link
        href={`/app/messages?c=${view.conversation.id}&t=${n.topic.id}`}
        aria-current={current ? "page" : undefined}
        data-topic={n.topic.kind}
        data-topic-node={n.kind}
        className={cx(
          base,
          indent,
          current
            ? "bg-brand-600 font-semibold text-white"
            : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200",
        )}
      >
        {text}
        {n.topic.unread > 0 ? (
          <span
            className={cx(
              "rounded-full px-1.5 text-[11px] font-bold leading-5",
              current ? "bg-white text-brand-700" : "bg-brand-600 text-white",
            )}
            aria-label={t("messages.unread", { n: n.topic.unread })}
            data-unread={n.topic.unread}
          >
            {n.topic.unread}
          </span>
        ) : null}
      </Link>
    ) : (
      // Pedido ou item sem conversa ainda: o toque abre o assunto.
      <form action={openTreeTopicAction} className={cx("contents")}>
        <input
          type="hidden"
          name="conversationId"
          value={view.conversation.id}
        />
        {n.orderItemId ? (
          <input type="hidden" name="orderItemId" value={n.orderItemId} />
        ) : n.orderId ? (
          <input type="hidden" name="orderId" value={n.orderId} />
        ) : null}
        <button
          type="submit"
          data-topic-node={n.kind}
          data-topic-open=""
          title={t("messages.tree.open")}
          className={cx(
            base,
            indent,
            "border border-dashed border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-50",
          )}
        >
          {text}
        </button>
      </form>
    );
    return (
      <li key={n.key} className={cx(vertical ? "space-y-1" : "contents")}>
        {row}
        {n.children.length ? (
          <ul className={cx(vertical ? "space-y-1" : "contents")}>
            {n.children.map((c) => node(c, depth + 1))}
          </ul>
        ) : null}
      </li>
    );
  };
  return (
    <nav aria-label={t("messages.topics")}>
      <ul className={cx(vertical ? "space-y-1" : "flex flex-wrap gap-1.5")}>
        {tree.map((n) => node(n, 0))}
      </ul>
    </nav>
  );
}

function Thread({
  t,
  view,
  tree,
  aiOn,
  labels,
}: {
  t: Translate;
  view: ConversationView;
  tree: TopicNode[];
  /** Tradução automática ligada (a dica aparece no campo de envio). */
  aiOn: boolean;
  labels: ChatIdentityLabels;
}) {
  const type = typeLabel(t, view.conversation.type);
  const replyLabels = chatReplyLabels(t);
  return (
    <Card
      dense
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="break-words">{view.conversation.name}</span>
          {type ? <Badge>{type}</Badge> : null}
          <span className="text-sm font-normal text-zinc-500">
            · {topicLabel(t, view.topic)}
          </span>
        </span>
      }
    >
      {/* Quem envia e quem recebe (dados da sessão, conferidos no servidor). */}
      <div className="mb-3 border-b border-zinc-100 pb-3">
        <ChatIdentityHeader identity={view.identity} labels={labels} />
      </div>
      <div className="mb-3">
        <TopicLinks t={t} view={view} tree={tree} />
      </div>
      {/* Coluna invertida: a conversa abre já no fim (mensagens mais novas). */}
      <div
        className="flex max-h-[60vh] min-h-40 flex-col-reverse overflow-y-auto overflow-x-hidden rounded-xl bg-zinc-50 p-2 sm:p-3"
        data-thread
      >
        {view.messages.length ? (
          <ol className="space-y-2">
            {view.messages.map((m) => (
              <li
                key={m.id}
                id={`m-${m.id}`}
                className={cx(
                  "flex rounded-xl",
                  m.mine ? "justify-end" : "justify-start",
                )}
                data-message={m.authorSide}
              >
                {/* Arrastar para a direita (ou "↩"): responder a esta mensagem. */}
                <ReplySwipe
                  target={replyTarget(m, replyLabels)}
                  labels={replyLabels}
                  mine={m.mine}
                  className="max-w-[85%]"
                >
                  <div
                    className={cx(
                      "rounded-2xl px-3 py-2 text-sm shadow-sm",
                      m.mine
                        ? "bg-brand-600 text-white"
                        : m.authorSide === "wellmix"
                          ? "border border-brand-200 bg-white text-zinc-900"
                          : "border border-zinc-200 bg-white text-zinc-900",
                    )}
                  >
                    <ChatMessageMeta
                      author={m.author}
                      recipients={m.recipients}
                      mine={m.mine}
                      when={formatWhen(m.createdAt, t.intl)}
                      labels={labels}
                    />
                    {m.replyTo ? (
                      <ReplyQuote
                        quote={m.replyTo}
                        labels={replyLabels}
                        mine={m.mine}
                        prefix="m-"
                      />
                    ) : null}
                    {m.attachment ? (
                      <ChatAttachmentView
                        attachment={m.attachment}
                        mine={m.mine}
                        intl={t.intl}
                        downloadLabel={t("messages.video.download")}
                      />
                    ) : null}
                    {m.attachment &&
                    m.body === `📎 ${m.attachment.name}` ? null : (
                      <p
                        className="whitespace-pre-wrap break-words"
                        lang={m.tr?.text ? t.locale : undefined}
                        data-no-translate={m.tr ? "" : undefined}
                      >
                        {m.tr?.text ?? m.body}
                      </p>
                    )}
                    {m.tr ? (
                      <MessageTranslationNote
                        tr={m.tr}
                        mine={m.mine}
                        retry={
                          <form action={translateMessageAction}>
                            <input
                              type="hidden"
                              name="conversationId"
                              value={view.conversation.id}
                            />
                            <input
                              type="hidden"
                              name="topicId"
                              value={view.topic.id}
                            />
                            <input
                              type="hidden"
                              name="messageId"
                              value={m.id}
                            />
                            <SubmitButton
                              variant="ghost"
                              pendingText={t("messages.tr.pending")}
                              className={cx(
                                "px-1.5 py-0.5 text-[11px] underline underline-offset-2",
                                m.mine
                                  ? "text-white hover:bg-white/10"
                                  : "text-brand-700",
                              )}
                              data-translate-message={m.id}
                            >
                              {m.tr.retry}
                            </SubmitButton>
                          </form>
                        }
                      />
                    ) : null}
                  </div>
                </ReplySwipe>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-6 text-center text-sm text-zinc-500">
            {t("messages.empty.thread")}
          </p>
        )}
      </div>
      {view.identity.canWrite ? (
        <form
          action={postMessageAction}
          className="mt-3 space-y-2"
          data-composer
        >
          <input
            type="hidden"
            name="conversationId"
            value={view.conversation.id}
          />
          <input type="hidden" name="topicId" value={view.topic.id} />
          <ChatSendingTo peer={view.identity.peer} labels={labels} />
          {/* Mensagem marcada para responder ("Respondendo a …"). */}
          <ReplyComposer key={view.topic.id} labels={replyLabels} />
          <Field
            label={t("messages.body.label")}
            hint={
              aiOn
                ? `${t("messages.tr.hint")} ${t("messages.body.hint", {
                    max: MESSAGE_MAX_LENGTH.toLocaleString(t.intl),
                  })}`
                : t("messages.body.hint", {
                    max: MESSAGE_MAX_LENGTH.toLocaleString(t.intl),
                  })
            }
          >
            <Textarea
              name="body"
              rows={3}
              maxLength={MESSAGE_MAX_LENGTH}
              placeholder={t("messages.body.placeholder")}
            />
          </Field>
          <div className="flex flex-wrap items-start justify-between gap-2">
            {/* Escolher fotos ou arquivos envia na hora (vários de uma vez),
              junto com o texto digitado. */}
            <MessageAttach
              topicId={view.topic.id}
              labels={chatUploadLabels(t)}
            />
            <SubmitButton pendingText={t("messages.sending")}>
              {t("messages.send")}
            </SubmitButton>
          </div>
          <p className="text-xs text-zinc-500">
            {t("chat.attachHint")} {t("messages.reply.hint")}
          </p>
        </form>
      ) : null}
    </Card>
  );
}
