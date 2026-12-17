import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Requirement } from "@/lib/db/schema";
import {
  DOWN_PAYMENT_KEY,
  LANE_KEYS,
  SKU_APPROVED_KEY,
  baseKeyOf,
  isAutoGateKey,
  isInspectionSheetKey,
  itemIdOf,
} from "@/lib/purchase-lanes";

/**
 * Item que o sistema conclui sozinho (NCM validado, ficha completa, sinal,
 * relatório de inspeção): a tela onde se resolve, para o atalho da Wellmix
 * no item (no pedido e na tela do passo).
 */
/** Atalho dos itens que o sistema confere: onde a área dona faz a parte dela. */
export function gateHrefOf(
  orderId: string,
  r: Requirement,
  items: Array<{ id: string; productId: string | null }>,
): { href: string; label: DictionaryKey } | null {
  if (!isAutoGateKey(r.key)) return null;
  const base = baseKeyOf(r.key);
  if (base === DOWN_PAYMENT_KEY)
    return {
      href: `/app/orders/${orderId}#supplier-payment`,
      label: "purchaseSequence.gate.downPayment",
    };
  if (base === SKU_APPROVED_KEY)
    return {
      href: `/app/orders/${orderId}#production`,
      label: "purchaseSequence.gate.sku",
    };
  if (isInspectionSheetKey(base))
    return {
      href: `/app/flow/production/inspection/${orderId}#inspection-sheet`,
      label: "purchaseSequence.gate.inspectionSheet",
    };
  // Artwork baixado pelo Supplier (dono, 17/12/2026): o passo Artwork pronto.
  if (base === LANE_KEYS.artDownloaded)
    return {
      href: `/app/flow/order/art/${orderId}`,
      label: "purchaseSequence.gate.artDownload",
    };
  const productId = items.find((i) => i.id === itemIdOf(r.key))?.productId;
  if (!productId) return null;
  return base === LANE_KEYS.ncmValidated
    ? {
        href: `/app/products/${productId}/tax`,
        label: "purchaseSequence.gate.ncm",
      }
    : {
        href: `/app/products/${productId}#photos`,
        label: "purchaseSequence.gate.sheet",
      };
}

