import type { ReactNode } from "react";
import type { Translate } from "@/i18n";
import type { ChatPreview } from "@/lib/services/request-chat-preview";
import type { ChatTargetDetail } from "@/lib/chat-target";
import { ChatOpenButton } from "./chat-open-button";
import { Card, cx, formatDate } from "./ui";

/** O botão da conversa: quebra a linha em vez de sair do quadro. */
export const chatButtonClass =
  "inline-flex max-w-full items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50";

/*
 * A conversa à vista na coluna da direita (dono, 05/12/2026: a tela do
 * produto no passo "com o chat, as fotos enviadas e a aprovação"): as últimas
 * mensagens e o botão que abre a conversa inteira no painel lateral.
 */
export function ChatPreviewCard({
  t,
  preview,
  target,
  label,
  unavailable,
  note,
  empty,
  title,
  action,
}: {
  /** Título do quadro (padrão: "Conversa"). */
  title?: string;
  /** Texto sem mensagens (padrão: "sobre este produto"). */
  empty?: string;
  /** Uma linha abaixo do botão (ex.: o designer da Wellmix do pedido). */
  note?: string | null;
  t: Translate;
  preview: ChatPreview | null;
  /** `null`: sem com quem conversar (ex.: pedido sem agência na Arte). */
  target: ChatTargetDetail | null;
  /** Texto do botão (padrão: "Conversar sobre este produto"). */
  label?: string;
  /** O aviso no lugar do botão, quando não há com quem conversar. */
  unavailable?: string;
  /** No lugar do botão do painel (a conversa sem pedido abre em Mensagens). */
  action?: ReactNode;
}) {
  const text = label ?? t("stepProducts.chat");
  return (
    <Card title={title ?? t("requestProduct.chat.title")}>
      <div data-chat-preview={preview?.total ?? 0}>
        {preview?.messages.length ? (
          <ul className="flex flex-col gap-2">
            {preview.messages.map((m) => (
              <li
                key={m.id}
                className={cx(
                  "rounded-lg px-3 py-2 text-sm",
                  m.mine
                    ? "ml-6 bg-brand-50 text-zinc-900"
                    : "mr-6 bg-zinc-100 text-zinc-900",
                )}
                data-chat-preview-message
              >
                <span className="block text-[11px] text-zinc-500">
                  {m.mine ? t("requestProduct.chat.you") : m.author}
                  {" · "}
                  {formatDate(m.at, t)}
                </span>
                <span className="whitespace-pre-line break-words">
                  {m.body}
                </span>
                {m.attachment ? (
                  <span className="mt-0.5 block text-xs text-zinc-500">
                    📎 {t("requestProduct.chat.attachment")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">
            {empty ?? t("requestProduct.chat.empty")}
          </p>
        )}
        {preview && preview.total > preview.messages.length ? (
          <p className="mt-2 text-xs text-zinc-500">
            {t("requestProduct.chat.count", { n: preview.total })}
          </p>
        ) : null}
        <div className="mt-3">
          {target ? (
            <ChatOpenButton
              target={target}
              label={text}
              className={chatButtonClass}
            >
              {text}
            </ChatOpenButton>
          ) : action ? (
            action
          ) : unavailable ? (
            <p
              className="text-xs font-medium text-amber-700"
              data-chat-preview-unavailable
            >
              {unavailable}
            </p>
          ) : null}
          {note && target ? (
            <p className="mt-2 text-xs text-zinc-600" data-chat-preview-note>
              {note}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
