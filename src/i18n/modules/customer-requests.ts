/**
 * Menu do fornecedor (dono, 23/11/2026; docs/SUPPLIER_REQUESTS.md, seção
 * "Solicitações do cliente"): "Books" como primeira opção de "Meus books" e
 * as solicitações ao fornecedor e as cotações de compra numa tela e numa
 * tabela só (os convites de book saíram em 21/12/2026, D6a). Mesmas chaves
 * em pt, en e zh.
 */
export const pt = {
  "nav.partnerBooks": "Books",
  "nav.customerRequests": "Pre-orders",
  "partnerBooks.title": "Books",
  "customerRequests.title": "Pre-orders",
  "customerRequests.subtitle":
    "Tudo o que a Wellmix pediu a você numa tabela só: as Pre-orders sobre os itens dos seus books e as Pre-orders de compra.",
  "customerRequests.col.kind": "Tipo",
  "customerRequests.kind.request": "Pre-order",
  "customerRequests.count": "{n} Pre-order(s), {products} produto(s)",
};

export const en: Record<keyof typeof pt, string> = {
  "nav.partnerBooks": "Books",
  "nav.customerRequests": "Pre-orders",
  "partnerBooks.title": "Books",
  "customerRequests.title": "Pre-orders",
  "customerRequests.subtitle":
    "Everything Wellmix asked of you in one table: the Pre-orders about the items in your books and the purchase Pre-orders.",
  "customerRequests.col.kind": "Type",
  "customerRequests.kind.request": "Pre-order",
  "customerRequests.count": "{n} Pre-order(ies), {products} product(s)",
};

export const zh: Record<keyof typeof pt, string> = {
  "nav.partnerBooks": "Books",
  "nav.customerRequests": "Pre-order",
  "partnerBooks.title": "Books",
  "customerRequests.title": "Pre-order",
  "customerRequests.subtitle":
    "Wellmix 向您提出的所有请求都在一张表中：关于您 Book 中商品的 Pre-order 以及采购 Pre-order。",
  "customerRequests.col.kind": "类型",
  "customerRequests.kind.request": "Pre-order",
  "customerRequests.count": "{n} 个 Pre-order，{products} 个产品",
};
