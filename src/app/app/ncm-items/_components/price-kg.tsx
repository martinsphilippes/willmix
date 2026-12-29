import type { Translate } from "@/i18n";
import { SubmitButton } from "@/components/submit-button";
import { ItemName } from "@/components/table-parts";
import {
  Card,
  Input,
  Table,
  Td,
  Th,
  formatDate,
  intlOf,
} from "@/components/ui";
import { formatNcm } from "@/lib/fiscal";
import type { PriceKgRow } from "@/lib/services/product-price-kg";
import { savePricesPerKgAction } from "../../actions/booking-ncm";

/*
 * Preço/kg por NCM (dono, 28/12/2026; docs/FREIGHT_BOOKING.md, seção 9): os
 * NCM dos produtos já pedidos e dos itens de book que ainda não têm o valor. O despachante preenche os que souber e salva de uma vez.
 */
export function PriceKg({ t, rows }: { t: Translate; rows: PriceKgRow[] }) {
  return (
    <div id="price" className="mt-4 scroll-mt-20" data-price-kg>
      <Card title={t("priceKg.title", { n: rows.length })}>
        <p className="mb-3 max-w-4xl text-sm text-zinc-600">
          {t("priceKg.hint")}
        </p>
        <form action={savePricesPerKgAction}>
          <Table dense searchable={false}>
            <thead>
              <tr>
                <Th>{t("bookingNcm.desk.colNcm")}</Th>
                <Th>{t("priceKg.col.product")}</Th>
                <Th className="text-right">{t("priceKg.col.count")}</Th>
                <Th>{t("priceKg.col.where")}</Th>
                <Th>{t("priceKg.col.since")}</Th>
                <Th>{t("priceKg.col.price")}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} data-price-kg-row={r.key}>
                  <Td>
                    {r.ncm ? (
                      <ItemName
                        name={formatNcm(r.ncm)}
                        code={r.description ?? undefined}
                      />
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td>
                    <ItemName name={r.name} code={r.code} />
                  </Td>
                  <Td className="text-right tabular-nums">
                    {r.count.toLocaleString(intlOf(t))}
                  </Td>
                  <Td>
                    {t(
                      r.ordered ? "priceKg.where.order" : "priceKg.where.book",
                    )}
                  </Td>
                  <Td>{formatDate(r.sinceAt, t)}</Td>
                  <Td>
                    <Input
                      name={`price:${r.key}`}
                      inputMode="decimal"
                      maxLength={12}
                      className="w-28"
                      aria-label={`${t("priceKg.col.price")}: ${r.ncm ?? r.code ?? r.name}`}
                      data-price-kg-input
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-3">
            <SubmitButton data-price-kg-save>{t("common.save")}</SubmitButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
