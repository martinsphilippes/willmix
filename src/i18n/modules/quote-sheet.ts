/**
 * Dicionário do módulo "quote-sheet" (resposta da RFQ pela ficha de compra):
 * mesmas chaves em pt, en e zh.
 */
export const pt = {
  "nav.quotes": "Pre-orders",
};

export const en: Record<keyof typeof pt, string> = {
  "nav.quotes": "Pre-orders",
};

export const zh: Record<keyof typeof pt, string> = {
  "nav.quotes": "Pre-order",
};
