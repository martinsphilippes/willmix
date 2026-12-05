import type { Translate } from "@/i18n";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore, type Order, type PartyType, type User } from "@/lib/db";
import { ChatButtons } from "./chat-buttons";

/*
 * Conversa na tela de trabalho do passo (dono, 04/12/2026, card H05: "em cada
 * tela de trabalho sempre temos chat para dialogar entre as partes, com
 * tradução"). O mesmo chat do pedido (assunto do pedido na conversa de cada
 * empresa, com arquivos e fotos e a tradução própria do chat), aberto numa
 * caixa flutuante sem sair da tela. A Wellmix conversa com as empresas do
 * passo; quem é de fora, só com a Wellmix: a agência e a certificadora não
 * falam direto com o fornecedor (tudo passa pela Wellmix; dono, 04/12/2026).
 * No passo Arte, só a agência (ou o designer): o fornecedor não entra na
 * conversa da arte (dono, 05/12/2026).
 */

/** Empresas de cada passo com quem a Wellmix conversa ali. */
export function stepChatRoles(stepId: string): PartyType[] {
  switch (stepId) {
    case "order/art":
      return ["agency"];
    case "order/certification":
      return ["ocp", "agency"];
    case "order/art-material":
      return ["supplier", "agency"];
    default:
      return ["supplier"];
  }
}

const PARTY_OF: Partial<Record<PartyType, (o: Order) => string | null>> = {
  supplier: (o) => o.supplierId,
  agency: (o) => o.agencyId,
  ocp: (o) => o.ocpId ?? null,
  broker: (o) => o.brokerId,
};

/** A primeira empresa do passo que o pedido tem (a conversa do item). */
export function stepChatParty(
  order: Order,
  roles: PartyType[],
): { type: PartyType; id: string } | null {
  for (const type of roles) {
    const id = PARTY_OF[type]?.(order) ?? null;
    if (id) return { type, id };
  }
  return null;
}

/** Nomes das empresas do passo, lidos antes (o quadro é síncrono). */
export async function orderStepChatNames(
  user: User,
  order: Order,
  roles: PartyType[],
): Promise<Map<string, string>> {
  if (!isWellmix(user)) return new Map();
  const ids = roles.flatMap((type) => {
    const id = PARTY_OF[type]?.(order) ?? null;
    return id ? [id] : [];
  });
  if (!ids.length) return new Map();
  const parties = await getStore()
    .list("parties", { filter: { id: ids } })
    .catch(() => []);
  return new Map(parties.map((p) => [p.id, p.name]));
}

export function OrderStepChat({
  user,
  order,
  roles,
  names,
  back,
  t,
}: {
  user: User;
  order: Order;
  roles: PartyType[];
  /** De orderStepChatNames (só o título de cada botão). */
  names?: Map<string, string>;
  /** Tela de volta em caso de erro (a própria tela do passo). */
  back: string;
  t: Translate;
}) {
  if (!isWellmix(user))
    return (
      <ChatButtons
        back={back}
        orderId={order.id}
        targets={[{ label: t("messages.chatWellmix"), floating: true }]}
      />
    );
  const wanted = roles.flatMap((type) => {
    const id = PARTY_OF[type]?.(order) ?? null;
    return id ? [{ type, id }] : [];
  });
  if (!wanted.length) return null;
  return (
    <ChatButtons
      back={back}
      orderId={order.id}
      prefix={t("messages.chatWith")}
      targets={wanted.map((w) => ({
        partyId: w.id,
        label: t(`messages.type.${w.type}`),
        title: names?.get(w.id) ?? undefined,
        floating: true,
      }))}
    />
  );
}
