import "server-only";
import { getStore, type Order } from "@/lib/db";

/**
 * Nome do fornecedor de cada pedido (pedido → nome), para as filas e as
 * listas dos passos (dono, 04/12/2026: tabelas no padrão, com o fornecedor
 * na coluna). Só para a Wellmix: quem chama confere o login.
 */
export async function orderSupplierNames(
  orderIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const ids = [...new Set(orderIds.filter((v): v is string => !!v))];
  if (!ids.length) return new Map();
  const store = getStore();
  const orders = await store
    .list("orders", { filter: { id: ids } })
    .catch(() => [] as Order[]);
  const partyIds = [
    ...new Set(orders.map((o) => o.supplierId).filter((v): v is string => !!v)),
  ];
  const parties = partyIds.length
    ? await store.list("parties", { filter: { id: partyIds } }).catch(() => [])
    : [];
  const names = new Map(parties.map((p) => [p.id, p.name]));
  const out = new Map<string, string>();
  for (const o of orders) {
    const name = o.supplierId ? names.get(o.supplierId) : null;
    if (name) out.set(o.id, name);
  }
  return out;
}
