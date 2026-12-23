import "server-only";
import { getStore, type Request, type User } from "@/lib/db";
import { quoteItemKey } from "@/lib/purchase-demand";
import { audit } from "./audit";
import { notify } from "./notifications";
import { quoteItemsFor } from "./purchase-quote";
import { writeDecision } from "./supplier-requests";

/**
 * Encerra a compra das encomendas que estão sendo excluídas (dono,
 * 22/12/2026; docs/PURCHASE_DEMAND.md, "Excluir a venda em
 * cotação"): a cotação com os fornecedores, a estratégia dela e a Pre-order
 * que nasceu. Sem isto o fornecedor seguiria cotando e a escolha da vencedora reabriria a encomenda excluída.
 * Quando só parte dos produtos sai, a compra segue com os que ficaram.
 * A estratégia que ainda não abriu cotação não muda aqui: quem a encerra ou
 * recusa é o Comprador ou a Diretoria (dono, 19/11/2026; `closeStrategy`).
 * Chamada antes de cancelar as encomendas: se falhar, dá para repetir.
 */
export async function closePurchaseOfRequests(
  user: User,
  removing: readonly Request[],
): Promise<void> {
  const store = getStore();
  const decisionIds = [
    ...new Set(
      removing
        .map((r) => r.purchaseDecisionId)
        .filter((id): id is string => !!id),
    ),
  ];
  if (!decisionIds.length) return;
  const gone = new Set(removing.map((r) => r.id));
  const decisions = await store.list("purchase_decisions", {
    filter: { id: decisionIds },
  });
  for (const decision of decisions) {
    const quote = decision.quoteId
      ? await store.get("purchase_quotes", decision.quoteId)
      : null;
    if (!quote) continue;
    const demands = await store.list("requests", {
      filter: { id: decision.demandIds },
    });
    const live = demands.filter(
      (d) => !gone.has(d.id) && d.status !== "CANCELLED",
    );
    const liveIds = live.map((d) => d.id);
    const liveKeys = new Set(live.map((d) => quoteItemKey(d)));

    // A Pre-order que nasceu da cotação: sai a do produto excluído.
    const preOrders = quote.supplierRequestIds?.length
      ? await store.list("supplier_requests", {
          filter: { id: quote.supplierRequestIds },
        })
      : [];
    // Cada Pre-order sai de um item da cotação, na mesma ordem.
    const keyOf = new Map(
      (quote.supplierRequestIds ?? []).map((id, i) => [
        id,
        quote.items[i]?.productId ?? null,
      ]),
    );
    for (const p of preOrders) {
      if (p.orderId) continue;
      const key = keyOf.get(p.id);
      if (live.length && key && liveKeys.has(key)) {
        // As encomendas da Pre-order viram "pedido" com ela: a excluída não.
        // Só as demandas do produto dela (dono, 23/12/2026): cada pedido fecha
        // as suas.
        await store.update("supplier_requests", p.id, {
          demandIds: live
            .filter((d) => quoteItemKey(d) === key)
            .map((d) => d.id),
        });
      } else if (p.status !== "cancelled" && p.status !== "declined") {
        await writeDecision(user, p, "cancelled", "Encomenda excluída");
      }
    }

    const quoteRunning = quote.status === "open";
    if (quoteRunning && !live.length) {
      await store.update("purchase_quotes", quote.id, { status: "cancelled" });
      await audit(
        user,
        "purchase_quote.cancel",
        "purchase_quote",
        quote.id,
        `Pre-order de compra nº ${quote.number} cancelada: encomenda excluída`,
        { status: quote.status },
        { status: "cancelled" },
      );
      const responses = await store.list("purchase_quote_responses", {
        filter: { quoteId: quote.id },
      });
      for (const r of responses) {
        if (r.status === "declined") continue;
        await notify(
          { partyId: r.supplierId, role: "supplier" },
          {
            kind: "info",
            link: `/app/purchase-quotes/${quote.id}`,
            text: (t) => ({
              subject: t("quote.notify.cancelled.subject", {
                n: String(quote.number),
              }),
              body: t("quote.notify.cancelled.body"),
            }),
          },
        ).catch((error) => console.error("notify(quote.cancel)", error));
      }
    } else if (quoteRunning) {
      // O item do produto que ficou segue como está; o que perdeu parte das
      // encomendas é somado de novo, com a inner que a Wellmix definiu.
      const touched = new Set(
        demands.filter((d) => gone.has(d.id)).map((d) => quoteItemKey(d)),
      );
      const items = quote.items
        .filter((i) => liveKeys.has(i.productId))
        .map((i) => {
          // O item do bloco fica: a quantidade dele fechou os containers.
          if (i.planned || !touched.has(i.productId)) return i;
          const [next] = quoteItemsFor(
            live.filter((d) => quoteItemKey(d) === i.productId),
            [],
          );
          return next ? { ...next, name: i.name, inner: i.inner } : i;
        });
      await store.update("purchase_quotes", quote.id, {
        items,
        demandIds: liveIds,
      });
      await audit(
        user,
        "purchase_quote.remove_demand",
        "purchase_quote",
        quote.id,
        `Pre-order de compra nº ${quote.number}: ${demands.filter((d) => gone.has(d.id)).length} produto(s) de encomenda excluída saíram`,
      );
    }

    if (live.length) {
      await store.update("purchase_decisions", decision.id, {
        demandIds: liveIds,
        quantity: live.reduce((sum, d) => sum + d.quantity, 0),
      });
    } else if (decision.status === "approved") {
      await store.update("purchase_decisions", decision.id, {
        status: "closed",
      });
      await audit(
        user,
        "purchase_strategy.close",
        "purchase_decision",
        decision.id,
        `Estratégia nº ${decision.number} encerrada sem pedido: encomenda excluída`,
        { status: decision.status },
        { status: "closed" },
      );
    }
  }
}
