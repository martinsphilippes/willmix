import type { Translate } from "@/i18n";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore, type Order, type PartyType, type User } from "@/lib/db";
import { PARTY_FIELD, partyOfOrder, stepChatRoles } from "./order-step-chat";
import { ChatPreviewCard } from "./chat-preview-card";
import { Card, Select } from "./ui";
import { SubmitButton } from "./submit-button";
import { assignPartnerAction } from "@/app/app/actions";

/*
 * A conversa do passo na coluna da direita (dono, 05/12/2026): com as partes
 * interessadas no passo pelo Mapa (`stepChatRoles`), uma conversa por parte,
 * presa a ela e ao assunto da tela: o pedido neste passo (sem escolher um
 * produto) ou, no passo por produto, o produto aberto. Parte que o pedido
 * ainda não tem: o aviso e, para a Wellmix, a vinculação ali mesmo. Quem é de
 * fora conversa só com a Wellmix. Função (não componente): a tela já espera
 * o resultado, sem suspender no meio da página.
 */
export async function stepChatCards({
  t,
  user,
  order,
  stepId,
  stepLabel,
  orderItemId,
  returnTo,
  notes,
}: {
  t: Translate;
  user: User;
  order: Order;
  stepId: string;
  /** Nome do passo: começa a mensagem ("Embarque: "). */
  stepLabel: string;
  /** O produto aberto (passo por produto); sem ele, o pedido. */
  orderItemId?: string | null;
  returnTo: string;
  /** Aviso no lugar da conversa de uma parte sem vínculo (ex.: o designer da Wellmix). */
  notes?: Partial<Record<PartyType, string | null>>;
}) {
  const previews = await import("@/lib/services/request-chat-preview");
  const preview = (partyId?: string) =>
    (orderItemId
      ? previews.orderItemChatPreview(user, orderItemId, 6, partyId)
      : previews.orderChatPreview(user, order.id, 6, partyId)
    ).catch(() => null);
  const empty = orderItemId
    ? t("requestProduct.chat.empty")
    : t("stepActions.chatEmpty");
  const about = orderItemId ? "product" : "order";
  const draft = `${stepLabel}: `;

  if (!isWellmix(user))
    return (
      <div data-step-chat="wellmix">
        <ChatPreviewCard
          t={t}
          title={t("stepChat.titleWellmix")}
          preview={await preview()}
          target={{
            orderId: order.id,
            orderItemId: orderItemId ?? null,
            lock: true,
            draft,
          }}
          label={t(`stepChat.button.${about}`, {
            party: t("stepChat.wellmix"),
          })}
          empty={empty}
        />
      </div>
    );

  const store = getStore();
  // Passo sem empresa de fora (Vendas → Amostras e Ofertas): sem conversa.
  const roles = stepChatRoles(stepId);
  if (!roles.length) return null;
  const cards = await Promise.all(
    roles.map(async (type) => {
      const partyId = partyOfOrder(type, order);
      const party = partyId
        ? await store.get("parties", partyId).catch(() => null)
        : null;
      const label = t(`party.${type}`);
      if (partyId)
        return (
          <div key={type} data-step-chat={type}>
            <ChatPreviewCard
              t={t}
              title={t("stepChat.title", {
                party: party?.name ? `${label} · ${party.name}` : label,
              })}
              preview={await preview(partyId)}
              target={{
                orderId: order.id,
                orderItemId: orderItemId ?? null,
                partyId,
                lock: true,
                draft,
              }}
              label={t(`stepChat.button.${about}`, { party: label })}
              empty={empty}
            />
          </div>
        );
      const note = notes?.[type];
      const field = PARTY_FIELD[type];
      const options =
        field && type !== "supplier" && type !== "customer"
          ? (
              await store.list("parties", { filter: { type } }).catch(() => [])
            ).filter((p) => p.active)
          : [];
      return (
        <Card key={type} title={t("stepChat.title", { party: label })}>
          <div data-step-chat={type} data-step-chat-missing>
            <p className="text-sm text-amber-700">
              {note ?? t("stepChat.missing", { party: label })}
            </p>
            {field && options.length ? (
              <form
                action={assignPartnerAction}
                className="mt-3 flex items-center gap-2"
                data-step-chat-link={type}
              >
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="field" value={String(field)} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <Select
                  search
                  name="partyId"
                  defaultValue=""
                  aria-label={label}
                  className="min-w-0 flex-1"
                >
                  <option value="">—</option>
                  {options.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
                <SubmitButton variant="secondary">
                  {t("stepChat.link")}
                </SubmitButton>
              </form>
            ) : field && !note ? (
              <p className="mt-2 text-xs text-zinc-500">
                {t("stepChat.noPartner", { party: label })}
              </p>
            ) : null}
          </div>
        </Card>
      );
    }),
  );
  return <>{cards}</>;
}
