import type { Translate } from "@/i18n";
import { getStore, type Order, type User } from "@/lib/db";
import { leadTimeDaysOf } from "@/lib/pre-production";
import { preProductionCells } from "@/lib/services/pre-production-cells";
import { PreProductionHeads, PreProductionTds } from "./pre-production-cells";
import { Card, Table } from "./ui";

/*
 * Pré-produção do pedido de compra na tela do pedido no passo (dono,
 * 18/12/2026; docs/PRODUCTION.md, "Pré-produção automática"): nada a
 * preencher. O Supplier, a fábrica, o prazo de produção, o pagamento do
 * sinal, o início, o ETD e o prazo da inspeção só para consulta, e a ciência
 * do Supplier (o botão é dele).
 */
export async function PreProductionSummary({
  t,
  user,
  order,
  returnTo,
}: {
  t: Translate;
  user: User;
  order: Order;
  returnTo: string;
}) {
  const store = getStore();
  const [cells, supplier, tracks, requirements] = await Promise.all([
    preProductionCells(user, [order]),
    store.get("parties", order.supplierId).catch(() => null),
    store
      .list("production_tracks", { filter: { orderId: order.id }, limit: 1 })
      .catch(() => []),
    store.list("requirements", { filter: { orderId: order.id } }),
  ]);
  const track = tracks[0] ?? null;
  const lead = leadTimeDaysOf(requirements);
  const fact = (label: string, value: string) => (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="text-sm font-medium text-zinc-900">{value}</dd>
    </div>
  );
  return (
    <Card title={t("preProduction.card.title")}>
      <div data-pre-production-summary="" id="production">
        <p className="mb-3 text-sm text-zinc-600">
          {t("preProduction.card.hint")}
        </p>
        <dl className="mb-4 grid gap-3 sm:grid-cols-3">
          {fact(t("preProduction.card.supplier"), supplier?.name ?? "—")}
          {fact(
            t("preProduction.card.factory"),
            track?.factoryName ?? supplier?.name ?? "—",
          )}
          {fact(
            t("preProduction.card.leadTime"),
            lead === null ? "—" : t("preProduction.card.days", { n: lead }),
          )}
        </dl>
        <Table tools={false}>
          <thead>
            <tr>
              <PreProductionHeads t={t} />
            </tr>
          </thead>
          <tbody>
            <tr>
              <PreProductionTds
                t={t}
                orderId={order.id}
                cell={cells.get(order.id)}
                returnTo={returnTo}
              />
            </tr>
          </tbody>
        </Table>
      </div>
    </Card>
  );
}
