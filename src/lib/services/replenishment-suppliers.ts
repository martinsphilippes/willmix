import "server-only";

import { getStore, type Request } from "@/lib/db";
import type { Party, ProductSupplier, User } from "@/lib/db/schema";
import { isWellmix } from "@/lib/auth/permissions";
import { isStockCustomer } from "./stock-party";

/*
 * Fornecedores da reposição (dono, 11/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição vinda do Sankhya"): a reposição é do Estoque Wellmix, sem
 * ninguém do outro lado da conversa. Com quem a Wellmix fala sobre ela: o
 * fornecedor da Pre-order 1100 do Sankhya primeiro (o principal, resposta do
 * dono) e depois os fornecedores do produto no cadastro (preferencial e
 * última compra primeiro). Eles conversam sobre a reposição, mas não abrem a
 * tela dela.
 */

/** A reposição (compra para o estoque) com fornecedores para conversar. */
export const isReplenishmentRequest = (
  request: Pick<Request, "origin" | "customerId">,
) => request.origin === "replenishment" && isStockCustomer(request.customerId);

const time = (s: string | null | undefined) => (s ? Date.parse(s) || 0 : 0);

/** Fornecedores do produto, do preferencial e da compra mais recente. */
function rankLinks(links: ProductSupplier[]) {
  return [...links].sort(
    (a, b) =>
      Number(!!b.sankhyaPreferential) - Number(!!a.sankhyaPreferential) ||
      time(b.sankhyaLastPurchaseAt) - time(a.sankhyaLastPurchaseAt),
  );
}

/**
 * Os parceiros com quem se conversa sobre a reposição, na ordem: o da
 * Pre-order e os do produto (`withProduct`; o lote inteiro fica só com o da
 * Pre-order, que é o mesmo em todos os produtos). Vazio fora da reposição.
 */
export async function replenishmentSupplierIds(
  request: Request,
  { withProduct = true }: { withProduct?: boolean } = {},
): Promise<string[]> {
  if (!isReplenishmentRequest(request)) return [];
  const ids: string[] = [];
  if (request.preOrder?.supplierId) ids.push(request.preOrder.supplierId);
  if (withProduct && request.productId) {
    const links = await getStore()
      .list("product_suppliers", { filter: { productId: request.productId } })
      .catch(() => [] as ProductSupplier[]);
    for (const link of rankLinks(links))
      if (!ids.includes(link.supplierId)) ids.push(link.supplierId);
  }
  return ids;
}

/** O parceiro de fora conversa sobre a reposição (é um dos fornecedores dela)? */
export async function supplierInReplenishment(
  user: Pick<User, "partyId" | "role">,
  request: Request,
  options?: { withProduct?: boolean },
): Promise<boolean> {
  if (!user.partyId || !isReplenishmentRequest(request)) return false;
  return (await replenishmentSupplierIds(request, options)).includes(
    user.partyId,
  );
}

export interface ReplenishmentSupplierRow {
  party: Pick<Party, "id" | "name" | "type" | "sankhyaCode">;
  /** O fornecedor da Pre-order do Sankhya (o principal). */
  preOrder: boolean;
  preferential: boolean;
  lastPurchaseAt: string | null;
  /** Logins ativos do parceiro (para conversar com cada um). */
  logins: Array<Pick<User, "id" | "name" | "email">>;
}

/**
 * O quadro "Fornecedores" da reposição: cada parceiro com os logins dele.
 * O fornecedor da Pre-order sem cadastro no portal fica de fora da lista e
 * volta em `missingPreOrder`, com o nome do Sankhya.
 */
export async function replenishmentSuppliers(
  user: User,
  request: Request,
): Promise<{
  rows: ReplenishmentSupplierRow[];
  missingPreOrder: { code: string | null; name: string | null } | null;
}> {
  if (!isWellmix(user) || !isReplenishmentRequest(request))
    return { rows: [], missingPreOrder: null };
  const store = getStore();
  const links = request.productId
    ? await store
        .list("product_suppliers", {
          filter: { productId: request.productId },
        })
        .catch(() => [] as ProductSupplier[])
    : [];
  const ids = await replenishmentSupplierIds(request);
  if (!ids.length)
    return {
      rows: [],
      missingPreOrder: request.preOrder
        ? {
            code: request.preOrder.supplierCode,
            name: request.preOrder.supplierName,
          }
        : null,
    };
  const [parties, users] = await Promise.all([
    store.list("parties", { filter: { id: ids } }),
    store.list("users", { filter: { partyId: ids, active: true } }),
  ]);
  const byId = new Map(parties.map((p) => [p.id, p]));
  const rows = ids.flatMap((id): ReplenishmentSupplierRow[] => {
    const party = byId.get(id);
    if (!party) return [];
    const link = links.find((l) => l.supplierId === id);
    return [
      {
        party: {
          id: party.id,
          name: party.name,
          type: party.type,
          sankhyaCode: party.sankhyaCode ?? null,
        },
        preOrder: request.preOrder?.supplierId === id,
        preferential: !!link?.sankhyaPreferential,
        lastPurchaseAt: link?.sankhyaLastPurchaseAt ?? null,
        logins: users
          .filter(
            (u) =>
              u.partyId === id &&
              !isWellmix(u) &&
              u.active !== false &&
              !u.loginSuspended,
          )
          .map((u) => ({ id: u.id, name: u.name, email: u.email })),
      },
    ];
  });
  return {
    rows,
    missingPreOrder:
      request.preOrder && !request.preOrder.supplierId
        ? {
            code: request.preOrder.supplierCode,
            name: request.preOrder.supplierName,
          }
        : null,
  };
}
