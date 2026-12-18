/*
 * Contrato antes da Embalagem (dono, 17/12/2026; docs/FLOW_MENU.md): no
 * pedido de compra o contrato vem logo com o pedido feito, e a Embalagem, o
 * Artwork pronto e o sinal esperam as duas assinaturas. Este ajudante faz o
 * que a tela faz: define o pedido de amostras (sem amostras, quando o pedido
 * o tem) e sobe o contrato assinado e carimbado pela Wellmix e pelo
 * fornecedor do pedido.
 *
 * Importe depois de `withTempStore()` (o store em memória já precisa existir).
 */
import type { User } from "@/lib/db";

const pdf = (name: string) =>
  new File(["%PDF-1.4 assinado"], name, { type: "application/pdf" });

export async function signPurchaseContract(
  admin: User,
  orderId: string,
  supplier?: User,
) {
  const { getStore } = await import("@/lib/db");
  const store = getStore();
  const order = (await store.get("orders", orderId))!;
  const reqs = await store.list("requirements", { filter: { orderId } });
  const samples = reqs.find((r) => r.key === "sample_order");
  if (samples && samples.status !== "done") {
    const { decideSampleOrder } = await import("@/lib/services/sample-order");
    await decideSampleOrder(admin, orderId, { status: "none" });
  }
  const s = await import("@/lib/services/order-signature");
  const view = (await s.getOrderSignatureView(admin, orderId))!;
  // A Wellmix pode já ter assinado sozinha (dono, 18/12/2026).
  const fresh = await store.list("requirements", { filter: { orderId } });
  const signed = (key: string) =>
    fresh.find((r) => r.key === key)?.status === "done";
  if (!signed("order_signed_wellmix"))
    await s.signOrderDocument(admin, orderId, {
      name: admin.name,
      agree: true,
      hash: view.hash,
      signedFile: pdf("contrato-wellmix.pdf"),
    });
  const who =
    supplier ??
    (await store.list("users")).find(
      (u) => u.role === "supplier" && u.partyId === order.supplierId,
    );
  if (!who) throw new Error("order_supplier_user_missing");
  if (!signed("order_signed_supplier")) {
    const fresh = (await s.getOrderSignatureView(who, orderId))!;
    await s.signOrderDocument(who, orderId, {
      name: who.name,
      agree: true,
      hash: fresh.hash,
      signedFile: pdf("contrato-fornecedor.pdf"),
    });
  }
}
