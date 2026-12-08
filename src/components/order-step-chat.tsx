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

/**
 * As partes de fora interessadas em cada passo, pelo Mapa (quem faz, aprova
 * ou é consultado: docs/MAPA_PROCESSO.md; dono, 05/12/2026: "os chats
 * direcionados aos interessados no passo", ex.: a marítima no Embarque). A
 * Wellmix conversa com cada uma; quem é de fora, só com a Wellmix.
 */
const STEP_PARTIES: Record<string, PartyType[]> = {
  "order/orders": ["supplier"], // P2, P3
  "order/certification": ["ocp", "agency"], // P15
  "order/art-material": ["supplier", "agency"], // P4
  // Arte: só a agência (o fornecedor não entra; dono, 05/12/2026).
  "order/art": ["agency"], // P5, P7
  "order/contract": ["supplier", "agency"], // P10, P11 (a agência manda o documento)
  "production/pre-production": ["supplier"], // R1
  "production/inspection": ["supplier"], // R3, R4?
  "production/production": ["supplier"], // R1
  "production/sample": ["supplier", "marketing_agency"], // R12 a R15
  "production/booking": ["shipping_line", "logistics"], // R8
  "production/logistics": ["supplier", "shipping_line"], // R17, R18
  "production/loading": ["supplier", "logistics"], // R19, R20, R7, R25
  // Invoice e packing list: o comex gera (R21).
  "production/cargo-docs": [
    "supplier",
    "comex",
    "shipping_line",
    "logistics",
    "broker",
  ], // R21 a R23
  "production/shipment": ["shipping_line", "supplier"], // R26, R27
  "delivery/lpco": ["broker", "comex"], // E5
  "delivery/cargo-presence": ["broker", "comex"], // E6, E7
  "delivery/channel": ["broker", "comex"], // E7?, E11
  "delivery/logistics": ["carrier"], // E13 a E15
  "delivery/invoice": ["broker"], // E16
  "delivery/delivery": ["carrier", "customer"], // E9, E18
  "delivery/return": ["shipping_line", "carrier"], // devolução do container
  "delivery/storage": ["carrier", "supplier"], // E20, E25 a E27
  // Vendas (conferência dos passos estacionados, 07/12/2026): Amostras e
  // Ofertas são só da Wellmix (E23 vendas:R, gp:A, mkt:C; V2 vendas:R,
  // dono:A, mkt:C, cliente:I), sem conversa com o fornecedor. Na Venda
  // (dono, 08/12/2026), o passo é das ordens de venda do pedido de compra: o
  // cliente delas não é parte do pedido de compra (o cliente dele é a
  // Wellmix), então também sem conversa; a do cliente fica na ordem de venda
  // e o pós-venda ("Avalie a compra"), nas Pendências dele.
  "sales/samples": [],
  "sales/offers": [],
  "sales/sale": [],
};

/** Empresas de cada passo com quem a Wellmix conversa ali. */
export function stepChatRoles(stepId: string): PartyType[] {
  return STEP_PARTIES[stepId] ?? ["supplier"];
}

/** Campo do pedido de cada parte (vincular pela tela do passo). */
export const PARTY_FIELD: Partial<Record<PartyType, keyof Order>> = {
  supplier: "supplierId",
  customer: "customerId",
  agency: "agencyId",
  ocp: "ocpId",
  broker: "brokerId",
  shipping_line: "shippingLineId",
  carrier: "carrierId",
  comex: "comexId",
  logistics: "logisticsId",
  marketing_agency: "marketingAgencyId",
};

/** A empresa do pedido naquele papel (nula sem vínculo). */
export const partyOfOrder = (type: PartyType, o: Order): string | null => {
  const field = PARTY_FIELD[type];
  return field ? ((o[field] as string | null | undefined) ?? null) : null;
};

/** A primeira empresa do passo que o pedido tem (a conversa do item). */
export function stepChatParty(
  order: Order,
  roles: PartyType[],
): { type: PartyType; id: string } | null {
  for (const type of roles) {
    const id = partyOfOrder(type, order);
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
    const id = partyOfOrder(type, order);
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
    const id = partyOfOrder(type, order);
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
