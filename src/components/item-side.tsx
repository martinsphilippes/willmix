import type { Translate } from "@/i18n";
import { isWellmix } from "@/lib/auth/permissions";
import type { Order, User } from "@/lib/db";
import type { ItemHistoryScreen } from "@/lib/item-history";
import type { StepEventEntry } from "@/lib/services/step-events";
import type { StepTouchEntry } from "@/lib/services/step-touch";
import { getStore } from "@/lib/db";
import {
  openChatAction,
  startConversationAction,
} from "@/app/app/actions/messages";
import { canOpen } from "@/lib/auth/screens";
import { ChatOpenButton } from "./chat-open-button";
import { ChatPreviewCard, chatButtonClass } from "./chat-preview-card";
import { Card } from "./ui";
import { stepChatCards } from "./step-chat-cards";
import { StepHistoryCard } from "./step-history-card";
import { SubmitButton } from "./submit-button";

/*
 * As peças da coluna da direita das telas de último nível (dono, 28/12/2026;
 * docs/ARQUITETURA.md, "Histórico e conversa à direita"). Funções, e não
 * componentes: a tela já espera o resultado, sem suspender no meio.
 */

/** O histórico: a auditoria da tela, com o 1º acesso e os eventos do passo. */
export async function itemHistoryCard({
  t,
  user,
  screen,
  entity,
  entityIds,
  since,
  touches,
  events,
}: {
  t: Translate;
  user: User;
  screen: ItemHistoryScreen;
  /** A entidade da auditoria ("order", "sales_order"…). */
  entity: string;
  entityIds: readonly string[];
  since?: string | null;
  touches?: StepTouchEntry[];
  events?: StepEventEntry[];
}) {
  const { itemHistory } = await import("@/lib/services/item-history");
  const actions = await itemHistory(
    user,
    screen,
    entity,
    entityIds,
    since,
  ).catch((error: unknown) => {
    console.error("itemHistory", screen, error);
    return [];
  });
  return (
    <StepHistoryCard
      t={t}
      entries={[]}
      touches={touches}
      events={events}
      actions={actions}
      title={t("itemHistory.title")}
    />
  );
}

/**
 * A conversa com uma empresa, na tela que não é de um pedido (a foto do
 * produto, a ordem de venda, o book): as últimas mensagens do assunto geral
 * e o botão que abre a conversa. Quem é de fora fala com a Wellmix.
 */
export async function partyChatCard({
  t,
  user,
  partyId,
  missing,
}: {
  t: Translate;
  user: User;
  partyId: string | null | undefined;
  /** Aviso sem empresa (padrão: "Ainda não há empresa…"). */
  missing?: string;
}) {
  const wellmix = isWellmix(user);
  const store = getStore();
  const party =
    wellmix && partyId
      ? await store.get("parties", partyId).catch(() => null)
      : null;
  // A conversa é entre dois logins (docs/CHAT_IDENTITY.md): um botão por
  // login ativo da empresa.
  const logins = party
    ? (
        await store
          .list("users", {
            filter: { partyId: party.id, active: true },
            orderBy: "name",
          })
          .catch(() => [])
      ).slice(0, 5)
    : [];
  const { partyChatPreview } =
    await import("@/lib/services/request-chat-preview");
  const preview =
    canOpen(user, "messages") && (!wellmix || party)
      ? await partyChatPreview(user, party?.id ?? null).catch(() => null)
      : null;
  const open = !canOpen(user, "messages") ? null : !wellmix ? (
    <form action={openChatAction}>
      <SubmitButton variant="secondary" data-item-chat-open>
        {t("itemChat.openWellmix")}
      </SubmitButton>
    </form>
  ) : logins.length ? (
    <div className="flex flex-col items-start gap-2">
      {logins.map((u) => (
        <form key={u.id} action={startConversationAction}>
          <input type="hidden" name="target" value={`user:${u.id}`} />
          <SubmitButton variant="secondary" data-item-chat-open={u.id}>
            {t("itemChat.open", { name: u.name })}
          </SubmitButton>
        </form>
      ))}
    </div>
  ) : null;
  return (
    <div data-item-chat={wellmix ? (party?.id ?? "none") : "wellmix"}>
      <ChatPreviewCard
        t={t}
        title={
          wellmix
            ? party
              ? t("stepChat.title", { party: party.name })
              : undefined
            : t("stepChat.titleWellmix")
        }
        preview={preview}
        target={null}
        action={open}
        unavailable={
          party ? t("itemChat.noLogin") : (missing ?? t("itemChat.missing"))
        }
        empty={t("itemChat.empty")}
      />
    </div>
  );
}

/** A tela com vários pedidos (o container): um botão de conversa por pedido. */
export function orderChatsCard({
  t,
  orders,
}: {
  t: Translate;
  orders: readonly Pick<Order, "id" | "number">[];
}) {
  if (!orders.length) return null;
  return (
    <Card title={t("itemChat.orders")}>
      <ul className="flex flex-col items-start gap-2" data-item-chat="orders">
        {orders.map((o) => (
          <li key={o.id}>
            <ChatOpenButton
              target={{ orderId: o.id }}
              label={t("itemChat.order", { n: String(o.number) })}
              className={chatButtonClass}
            >
              {t("itemChat.order", { n: String(o.number) })}
            </ChatOpenButton>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** A coluna da tela de um pedido: o histórico dela e a conversa do passo. */
export async function orderItemSide({
  t,
  user,
  order,
  screen,
  stepId,
  stepLabel,
  returnTo,
  itemId,
}: {
  t: Translate;
  user: User;
  order: Order;
  screen: ItemHistoryScreen;
  /** O passo da tela: diz com quem se conversa e filtra o 1º acesso. */
  stepId: string;
  stepLabel: string;
  returnTo: string;
  /** O produto aberto: o histórico e a conversa só dele. */
  itemId?: string | null;
}) {
  const touch = await import("@/lib/services/step-touch");
  const { stepEvents } = await import("@/lib/services/step-events");
  const [touches, events, chat] = await Promise.all([
    touch
      .stepTouchHistory({
        user,
        stepId,
        subject: "order",
        subjectIds: [order.id],
        itemId,
      })
      .catch(() => []),
    stepEvents(order.id, { step: stepId, itemId }).catch(() => []),
    stepChatCards({
      t,
      user,
      order,
      stepId,
      stepLabel,
      returnTo,
      orderItemId: itemId,
    }),
  ]);
  return (
    <>
      {await itemHistoryCard({
        t,
        user,
        screen,
        entity: "order",
        entityIds: [order.id],
        touches,
        events,
      })}
      {chat}
    </>
  );
}
