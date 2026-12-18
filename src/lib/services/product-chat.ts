import "server-only";
import {
  canViewOrder,
  ForbiddenError,
  isWellmix,
} from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { getStore, type Order, type User } from "@/lib/db";
import { MESSAGE_MAX_LENGTH } from "@/lib/db/schema";

/*
 * Conversa do produto entre a Agência e o Supplier (dono, 17/12/2026, passo
 * Embalagem; docs/FLOW_MENU.md, seção de mesmo nome): cada produto do pedido
 * tem uma conversa só dele, aberta pelo ícone de mensagem da linha da tabela
 * do passo (Embalagem para o Supplier e a Wellmix, Artwork para a Agência).
 * A Agência e o Supplier do pedido escrevem e são avisados um do outro; a
 * Wellmix lê tudo e escreve quando precisa (ela não é avisada: só assiste).
 */

export type ProductChatSide = "wellmix" | "supplier" | "agency";

/** Os passos com a conversa do produto, e o passo de cada lado no aviso. */
export const PRODUCT_CHAT_STEPS = ["order/art-material", "order/art"] as const;

const STEP_OF_SIDE: Record<Exclude<ProductChatSide, "wellmix">, string> = {
  supplier: "order/art-material",
  agency: "order/art",
};

/** Lado de quem vê no pedido; nulo: não entra na conversa. */
export function productChatSideOf(
  user: User,
  order: Pick<Order, "supplierId" | "agencyId">,
): ProductChatSide | null {
  if (isWellmix(user)) return "wellmix";
  if (order.supplierId && ownsParty(user, order.supplierId)) return "supplier";
  if (order.agencyId && ownsParty(user, order.agencyId)) return "agency";
  return null;
}

export interface ProductChatEntry {
  id: string;
  /** Anexo: o documento (abre por /api/files/<id>), o nome e se é imagem. */
  attachment: { id: string; name: string; image: boolean } | null;
  at: string;
  side: ProductChatSide;
  author: string;
  company: string | null;
  body: string;
  mine: boolean;
}

export interface ProductChatView {
  side: ProductChatSide;
  /** Quem vê pode escrever (todos os lados; a visão por perfil, não). */
  canWrite: boolean;
  supplierName: string | null;
  agencyName: string | null;
  messages: ProductChatEntry[];
}

async function load(user: User, orderId: string, orderItemId: string) {
  const store = getStore();
  const [order, item] = await Promise.all([
    store.get("orders", orderId),
    store.get("order_items", orderItemId),
  ]);
  if (!order || !item || item.orderId !== order.id) throw new ForbiddenError();
  if (!canViewOrder(user, order)) throw new ForbiddenError();
  const side = productChatSideOf(user, order);
  if (!side) throw new ForbiddenError();
  return { order, item, side };
}

export async function productChatView(
  user: User,
  orderId: string,
  orderItemId: string,
): Promise<ProductChatView> {
  const { order, side } = await load(user, orderId, orderItemId);
  const store = getStore();
  const rows = (
    await store
      .list("product_chat_messages", { filter: { orderItemId } })
      .catch(() => [])
  ).sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  const userIds = [...new Set(rows.map((r) => r.authorUserId))];
  const partyIds = [order.supplierId, order.agencyId].filter(
    (x): x is string => !!x,
  );
  const [users, parties] = await Promise.all([
    userIds.length
      ? store.list("users", { filter: { id: userIds } })
      : Promise.resolve([]),
    partyIds.length
      ? store.list("parties", { filter: { id: partyIds } })
      : Promise.resolve([]),
  ]);
  const userOf = new Map(users.map((u) => [u.id, u]));
  const docIds = rows
    .map((r) => r.attachmentDocumentId)
    .filter((x): x is string => !!x);
  const docs = new Map(
    (docIds.length
      ? await store
          .list("documents", { filter: { id: docIds } })
          .catch(() => [])
      : []
    ).map((d) => [d.id, d]),
  );
  const partyName = (id: string | null | undefined) =>
    (id && parties.find((p) => p.id === id)?.name) || null;
  const supplierName = partyName(order.supplierId);
  const agencyName = partyName(order.agencyId);
  return {
    side,
    canWrite: true,
    supplierName,
    agencyName,
    messages: rows.map((r) => {
      const s = (r.side as ProductChatSide) ?? "wellmix";
      return {
        id: r.id,
        at: r.createdAt,
        side: s,
        author: userOf.get(r.authorUserId)?.name ?? "—",
        company:
          s === "supplier"
            ? supplierName
            : s === "agency"
              ? agencyName
              : "Wellmix",
        body: r.body,
        attachment: (() => {
          const d = r.attachmentDocumentId
            ? docs.get(r.attachmentDocumentId)
            : null;
          return d
            ? {
                id: d.id,
                name: d.name,
                image: (d.mime ?? "").startsWith("image/"),
              }
            : null;
        })(),
        mine: r.authorUserId === user.id,
      };
    }),
  };
}

/** O anexo: o arquivo no formulário ou já subido direto ao armazenamento. */
export type ProductChatAttachment = File | { fileKey: string };

/** O anexo da conversa do produto pertence ao documento? (acesso ao arquivo) */
export async function productChatDocumentOrder(
  documentId: string,
): Promise<string | null> {
  const [row] = await getStore()
    .list("product_chat_messages", {
      filter: { attachmentDocumentId: documentId },
      limit: 1,
    })
    .catch(() => []);
  return row?.orderId ?? null;
}

export async function postProductChat(
  user: User,
  input: {
    orderId: string;
    orderItemId: string;
    stepId: string;
    body: string;
    attachment?: ProductChatAttachment | null;
  },
): Promise<void> {
  const { order, item, side } = await load(
    user,
    input.orderId,
    input.orderItemId,
  );
  const text = input.body.trim().slice(0, MESSAGE_MAX_LENGTH);
  if (!text && !input.attachment) throw new Error("product_chat_empty");
  const store = getStore();
  let attachmentDocumentId: string | null = null;
  let fileName = "";
  if (input.attachment) {
    const { uploadDocument, registerUploadedDocument } =
      await import("./documents");
    const upload = {
      orderId: order.id,
      type: "attachment" as const,
      visibility: "internal" as const,
      video: true,
    };
    const doc =
      input.attachment instanceof File
        ? await uploadDocument(user, input.attachment, upload)
        : await registerUploadedDocument(
            user,
            input.attachment.fileKey,
            upload,
          );
    attachmentDocumentId = doc.id;
    fileName = doc.name;
  }
  const body = (text || `📎 ${fileName}`).slice(0, MESSAGE_MAX_LENGTH);
  await store.create("product_chat_messages", {
    orderId: order.id,
    orderItemId: item.id,
    stepId: (PRODUCT_CHAT_STEPS as readonly string[]).includes(input.stepId)
      ? input.stepId
      : "order/art-material",
    authorUserId: user.id,
    side,
    body,
    attachmentDocumentId,
  });
  // Aviso aos logins do outro lado (a Wellmix escreve: os dois lados).
  const targets: Exclude<ProductChatSide, "wellmix">[] =
    side === "supplier"
      ? ["agency"]
      : side === "agency"
        ? ["supplier"]
        : ["supplier", "agency"];
  const name = item.name;
  const { notify } = await import("./notifications");
  for (const target of targets) {
    const partyId = target === "supplier" ? order.supplierId : order.agencyId;
    if (!partyId) continue;
    const users = (
      await store
        .list("users", { filter: { partyId, active: true } })
        .catch(() => [])
    ).filter((u) => u.id !== user.id);
    if (!users.length) continue;
    const link = `/app/flow/${STEP_OF_SIDE[target]}/${order.id}?chat=${item.id}`;
    await notify(
      { userIds: users.map((u) => u.id) },
      {
        link,
        kind: "info",
        actor: null,
        inAppOnly: true,
        text: (t) => ({
          subject: t("productChat.notify.subject", { name: user.name }),
          body: t("productChat.notify.body", {
            product: name,
            text: body.replace(/\s+/g, " ").slice(0, 140),
          }),
        }),
      },
    ).catch((error: unknown) => console.error("productChat.notify", error));
  }
}
