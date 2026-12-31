import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Screen } from "./screens";
import type { ActionKey } from "./function-access";

/*
 * Módulos do portal nas telas de permissão (Equipe e acessos → Funções e
 * acessos e o painel Editar acessos; docs/ACCESS.md): as seções seguem os
 * blocos do menu lateral (src/lib/nav.ts, docs/FLOW_MENU.md). Cada tela e
 * cada ação fica num módulo só. Sem import de servidor: o navegador usa a
 * mesma lista.
 */

export interface PermissionModule {
  key: string;
  label: DictionaryKey;
  screens: readonly Screen[];
  actions: readonly ActionKey[];
}

export const PERMISSION_MODULES: readonly PermissionModule[] = [
  {
    // As telas do Início: livres por função e no Personalizado do login.
    key: "home",
    label: "nav.group.home",
    screens: ["home", "tasks", "sla", "messages", "notifications"],
    actions: [],
  },
  {
    // Produto novo (o Book do mapa): TS - Trading Sales e Venda - Encomenda
    // (logo abaixo do Overview no menu; docs/REQUEST_SCREENS.md), Book e
    // Seleção de itens, Convites e Solicitações ao fornecedor.
    key: "newProduct",
    label: "nav.group.newProduct",
    screens: [
      "requestTs",
      "requestSale",
      "booking",
      "quotes",
      "purchaseStrategy",
      "productRegistration",
      "sourcing",
    ],
    actions: [
      "supplierRequest.decide",
      "sampling.validate",
      "replenishment.open",
      "purchaseStrategy.choose",
      "purchaseStrategy.approve",
      "purchaseQuote.choose",
      "booking.supervise",
      "product.register",
    ],
  },
  {
    key: "order",
    label: "nav.group.order",
    screens: ["orders", "reviews"],
    actions: [
      "purchaseOrder.generate",
      "art.validate",
      "art.design",
      "agencyExtension.decide",
      "contract.sign",
      "order.cancel",
      "approve.productManager",
      "approve.purchasingDirector",
    ],
  },
  {
    key: "production",
    label: "nav.production",
    screens: ["production"],
    actions: [
      "inspection.validate",
      "freightBooking.manage",
      "container.tracking",
      "realMedia.approve",
      "approve.planner",
    ],
  },
  {
    key: "delivery",
    label: "nav.group.arrival",
    screens: ["containers", "freight", "freightTariff"],
    actions: ["receiving.follow", "receiving.quality"],
  },
  {
    key: "sales",
    label: "nav.group.sales",
    screens: ["requests", "afterSales", "portfolio"],
    actions: [
      "purchaseOrder.salesNotice",
      "demand.createForCustomer",
      "trade.manage",
    ],
  },
  {
    key: "finance",
    label: "nav.group.finance",
    screens: ["finance", "partnerFinance", "payables", "penalties", "account"],
    actions: [
      "numerario.manage",
      "purchasePrice.view",
      "values.view",
      "sale.record",
    ],
  },
  {
    key: "panels",
    label: "nav.group.panels",
    screens: ["dashboards", "partnerActivity", "history", "marketing"],
    actions: [],
  },
  {
    key: "registry",
    label: "nav.group.registry",
    screens: [
      "parties",
      "products",
      "lines",
      "visualIdentity",
      "agencyRates",
      "explore",
    ],
    actions: ["supplierSheet.review", "materials.manage"],
  },
  {
    // Fixos embaixo do menu (Configurações; Equipe e acessos; Auditoria).
    key: "management",
    label: "nav.group.management",
    screens: ["settings", "team", "audit"],
    actions: [],
  },
];

/**
 * Ações que não valem mais: a aprovação do pré-custo e a liberação de dumping
 * saíram do portal (dono, 11/11/2026; docs/historico/QUOTE_FLOW.md), e a aprovação da
 * embalagem pelo Comprador (`approve.buyer`), que só servia à aprovação do
 * material de arte, que não nasce desde 05/12/2026 (saiu de Funções e
 * acessos em 21/12/2026). Nada as confere. Continuam gravadas na função
 * como estavam, mas não aparecem para marcar.
 */
export const RETIRED_ACTIONS: readonly ActionKey[] = [
  "dumping.release",
  "approval.planner",
  "approval.purchasing_director",
  "approval.executive_director",
  "approve.buyer",
];

export const isRetiredAction = (action: string) =>
  (RETIRED_ACTIONS as readonly string[]).includes(action);
