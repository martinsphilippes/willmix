import type { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { shippingSummaryOf } from "@/lib/services/order-shipping";
import { Badge, Card, formatDate, intlOf } from "@/components/ui";

type T = Awaited<ReturnType<typeof getT>>;

/*
 * No passo Booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md, seção 11): o
 * que o Supplier informou para o agente de carga fazer o booking (local de
 * envio, portos, caixas, pesos e CBM).
 */
export function ShippingSummaryCard({
  t,
  summary,
}: {
  t: T;
  summary: NonNullable<Awaited<ReturnType<typeof shippingSummaryOf>>>;
}) {
  const n = (v: number | null | undefined, places = 3) =>
    v === null || v === undefined
      ? "—"
      : v.toLocaleString(intlOf(t), { maximumFractionDigits: places });
  const rows: Array<[string, string]> = [
    [t("orderShipping.field.address"), summary.address ?? "—"],
    [t("orderShipping.field.originPort"), summary.originPort ?? "—"],
    [t("orderShipping.field.destinationPort"), summary.destinationPort ?? "—"],
    ...(summary.pickupDate
      ? ([
          [
            t("orderShipping.field.pickupDate"),
            formatDate(summary.pickupDate, t),
          ],
        ] as Array<[string, string]>)
      : []),
    ...(summary.contact
      ? ([[t("orderShipping.field.contact"), summary.contact]] as Array<
          [string, string]
        >)
      : []),
    ...(typeof summary.dangerousGoods === "boolean"
      ? ([
          [
            t("orderShipping.field.dangerousGoods"),
            t(
              summary.dangerousGoods
                ? "freightBooking.yes"
                : "freightBooking.no",
            ),
          ],
        ] as Array<[string, string]>)
      : []),
    [t("orderShipping.field.cartons"), n(summary.totals?.cartons, 0)],
    [t("orderShipping.field.netTotal"), `${n(summary.totals?.netKg)} kg`],
    [t("orderShipping.field.grossTotal"), `${n(summary.totals?.grossKg)} kg`],
    [t("orderShipping.field.cbmTotal"), `${n(summary.totals?.cbm, 4)} m³`],
  ];
  return (
    <div data-shipping-summary>
      <Card
        title={t("importFlow.shippingSummary")}
        actions={
          <Badge tone={summary.status === "approved" ? "success" : "warning"}>
            {t(`orderShipping.status.${summary.status}` as DictionaryKey)}
          </Badge>
        }
      >
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-zinc-500">{label}</dt>
              <dd className="whitespace-pre-line text-zinc-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
