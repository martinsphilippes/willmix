import type { Product, ProductLine, SupplierRequest } from "@/lib/db/schema";
import type {
  ErpReadiness,
  ErpSearch,
  ItemChoice,
  agreedConditions,
} from "@/lib/services/supplier-request-product";
import { type Translate } from "@/i18n";
import { Badge } from "@/components/ui";
/*
 * Bloco "Produto" da solicitação aprovada (docs/SUPPLIER_REQUESTS.md):
 * buscar itens, produto do catálogo e Sankhya (formulários GET que guardam as
 * outras buscas), criar ou associar o produto ligando os itens marcados,
 * liberar na vitrine e gravar o CODPROD.
 */

export interface RequestProductData {
  request: SupplierRequest;
  product: Product | null;
  linkedCount: number;
  lines: ProductLine[];
  choices: { suggested: ItemChoice[]; found: ItemChoice[] };
  catalog: Product[];
  erp: ErpSearch | null;
  query: { items: string; products: string; erp: string };
  /** Nome sugerido para o produto novo. */
  suggestedName: string;
  /** Condições combinadas (vão para a ficha e o fornecedor do produto). */
  deal: ReturnType<typeof agreedConditions>;
  /** O que o produto novo leva ao Sankhya (vazio depois de criado). */
  readiness: ErpReadiness[];
}

export function ItemList({
  choices,
  chosenId,
  checkedIds,
  t,
}: {
  choices: ItemChoice[];
  chosenId: string;
  /** Marcados de partida (as alternativas). */
  checkedIds: Set<string>;
  t: Translate;
}) {
  return (
    <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-sm">
      {choices.map(({ item, lot, supplierName }) => {
        const chosen = item.id === chosenId;
        return (
          <li key={item.id} className="flex items-start gap-2 px-3 py-2">
            <input
              type="checkbox"
              name="itemIds"
              value={item.id}
              defaultChecked={chosen || checkedIds.has(item.id)}
              disabled={chosen}
              className="mt-1"
              aria-label={item.description ?? item.factoryItemCode ?? item.id}
              data-request-product-item={item.id}
            />
            {chosen ? (
              <input type="hidden" name="itemIds" value={item.id} />
            ) : null}
            <span className="flex-1">
              <span className="font-medium">
                {item.description ?? item.productName ?? "—"}
              </span>{" "}
              <span className="text-xs text-zinc-500">
                {[
                  item.factoryItemCode,
                  supplierName,
                  lot ? `nº ${lot.number}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {chosen ? (
              <Badge tone="brand">{t("srProduct.chosen")}</Badge>
            ) : !checkedIds.has(item.id) ? (
              <Badge tone="neutral">{t("srProduct.found")}</Badge>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function DealSummary({
  deal,
  t,
}: {
  deal: RequestProductData["deal"];
  t: Translate;
}) {
  const parts = [
    deal.incoterm,
    deal.price !== null ? `${deal.currency ?? ""} ${deal.price}`.trim() : null,
    deal.moq !== null ? `MOQ ${deal.moq}` : null,
    deal.leadTimeDays !== null
      ? t("srProduct.deal.days", { n: deal.leadTimeDays })
      : null,
  ].filter(Boolean);
  return (
    <p className="text-xs text-zinc-700" data-request-product-deal>
      <span className="font-semibold">{t("srProduct.deal.title")}:</span>{" "}
      {parts.length ? parts.join(" · ") : "—"}
    </p>
  );
}
