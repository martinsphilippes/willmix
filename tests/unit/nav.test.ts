import { describe, expect, it } from "vitest";
import {
  MENU_HIDDEN,
  PARTNERS_AREA,
  flattenNav,
  isActiveHref,
  isActiveLink,
  isNavGroup,
  navFooterFor,
  navFor,
  sidebarNav,
} from "@/lib/nav";
import { parentFor } from "@/components/back-button";
import { canOpen } from "@/lib/auth/screens";
import { ordersTabStep, stepHref } from "@/lib/flow";
import { teamAreaSections } from "@/components/team-area-nav";
import { ROLES, WELLMIX_FUNCTIONS } from "@/lib/db/schema";
import { attachAccess } from "@/lib/auth/access-cache";
import { ROLE_SCREENS } from "@/lib/auth/screens";
import { dictionaries } from "@/i18n/dictionaries";

/* Menu lateral (12/11/2026; blocos do mapa desde 14/11/2026,
   docs/FLOW_MENU.md): Dashboard e Pendências no alto, blocos na ordem do
   fluxo, Configurações/Equipe/Auditoria fixos embaixo; grupo com uma tela só
   vira link; grupo vazio some; telas fora do fluxo de hoje (MENU_HIDDEN) não
   aparecem para ninguém. O menu segue as telas do login
   (src/lib/auth/screens.ts): nenhuma tela se repete. */
const ADMIN = { role: "admin" as const };
/** O que a barra lateral desenha (sem Mensagens e Notificações, só no cabeçalho). */
const view = (user: Parameters<typeof navFor>[0]) =>
  sidebarNav(navFor(user)).map((e) =>
    isNavGroup(e)
      ? {
          group: e.key,
          items: e.items.map((i) =>
            i.children
              ? { sub: i.key, items: i.children.map((c) => c.href) }
              : i.href,
          ),
        }
      : { link: e.href },
  );
const hrefsOf = (user: Parameters<typeof navFor>[0]) =>
  flattenNav(navFor(user)).map((l) => l.href);
const TOP = ["/app", "/app/tasks"];
// Os dashboards do parceiro, dentro do Dashboard (dono, 30/12/2026;
// docs/PARTNER_DASHBOARDS.md).
const DASHBOARDS = [
  "/app/partner-dashboards/activity",
  "/app/partner-dashboards/finance",
];
const TOWER = { group: "nav.controlTower", items: DASHBOARDS };

/** Blocos do fluxo do admin, na ordem do mapa (docs/FLOW_MENU.md). */
// Seção Cotação (antes "Produto novo"; dono, 22/11/2026,
// docs/QUOTATION.md): Overview, Entrada (Book, Reposição e Encomendas, que
// abre e fecha), Seleção de itens, Estratégia de compra e Cotação, que junta
// Cotação de compra e Negociação.
// Encomendas desceu para Vendas como "Trade Sales" (dono, 16/12/2026).
// Vendas TS (o confirmado do Trade Sales) abaixo da Reposição (dono, 16/12/2026).
const ENTRY = ["/app/booking", "/app/replenishment", "/app/sales-ts"];
const NEW_PRODUCT = [
  "/app/flow/new-product",
  { sub: "nav.entry", items: ENTRY },
  "/app/booking/selection",
  "/app/purchase-strategy",
  "/app/supplier-requests",
  // Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md).
  "/app/product-registration",
];
const ORDER = [
  "/app/flow/order",
  "/app/flow/order/orders",
  // O contrato antes da Embalagem (dono, 17/12/2026).
  "/app/flow/order/contract",
  "/app/flow/order/certification",
  "/app/flow/order/art-material",
  "/app/flow/order/art",
  // Sinal depois do Artwork pronto (dono, 18/12/2026).
  "/app/flow/order/down-payment",
  // A Revisão saiu do menu (dono, 18/12/2026).
];
const PRODUCTION = [
  "/app/production",
  "/app/flow/production/pre-production",
  "/app/flow/production/inspection",
  "/app/flow/production/sample",
  "/app/flow/production/production",
  // Solicitação de Container, antes do Booking (dono, 23/12/2026).
  "/app/production/booking-requests",
  "/app/flow/production/booking",
  "/app/flow/production/loading",
  "/app/flow/production/cargo-docs",
  "/app/flow/production/shipment",
];
const DELIVERY = [
  "/app/flow/delivery",
  "/app/flow/delivery/lpco",
  "/app/flow/delivery/cargo-presence",
  "/app/flow/delivery/channel",
  "/app/flow/delivery/invoice",
  "/app/flow/delivery/logistics",
  "/app/flow/delivery/delivery",
  "/app/flow/delivery/return",
  "/app/flow/delivery/storage",
  "/app/containers",
  "/app/freight",
  "/app/freight/tariff",
];
// Venda do Estoque logo abaixo do Trade Sales (dono, 16/12/2026).
const SALES = [
  "/app/requests",
  "/app/flow/sales/sale",
  "/app/inventory",
  "/app/flow/sales/samples",
  "/app/flow/sales/offers",
];

describe("menu lateral", () => {
  it("admin: Dashboard e Pendências no alto, os blocos do mapa na ordem; ajustes embaixo", () => {
    expect(view(ADMIN)).toEqual([
      TOWER,
      { link: "/app/tasks" },
      { group: "nav.group.newProduct", items: NEW_PRODUCT },
      { group: "nav.group.order", items: ORDER },
      { group: "nav.production", items: PRODUCTION },
      { group: "nav.group.arrival", items: DELIVERY },
      { group: "nav.group.sales", items: SALES },
      {
        group: "nav.group.finance",
        items: [
          "/app/finance",
          "/app/payables",
          "/app/dashboards/cashflow",
          "/app/commissions",
          "/app/penalties",
        ],
      },
      {
        group: "nav.group.panels",
        // Carteira, Painel comercial e Plano de ação Trade no fim (dono,
        // 16/12/2026).
        items: [
          "/app/dashboards/owner",
          "/app/dashboards",
          "/app/sla",
          "/app/portfolio",
          "/app/portfolio/panel",
          "/app/portfolio/plan",
        ],
      },
      // Parceiros saiu de Cadastros: é uma seção de Equipe Acessos e
      // Parceiros, no rodapé; Clientes ganhou o item próprio (dono,
      // 15/11/2026).
      {
        group: "nav.group.registry",
        items: [
          "/app/customers",
          // Condições de pagamento (dono, 03/12/2026; antes Formas de
          // pagamento): só o admin.
          "/app/payment-conditions",
          "/app/products",
          // Catálogo de materiais (dono, 21/11/2026).
          "/app/materials",
          // Famílias com as regras, no lugar de Linhas (dono,
          // 03/12/2026).
          "/app/registry/family",
          // Grupos e Cód. da Linha do Sankhya (dono, 01/12/2026); Manuais e
          // layouts, só o Marketing (dono, 30/12/2026).
          "/app/registry/group",
          "/app/registry/line",
          "/app/registry/layout",
          "/app/registry/agency-rates",
          "/app/explore",
        ],
      },
    ]);
    expect(navFooterFor(ADMIN).map((l) => [l.href, l.key])).toEqual([
      ["/app/settings", "nav.settings"],
      // Integração Sankhya (dono, 02/12/2026): logo abaixo de Configurações.
      ["/app/settings/sankhya", "nav.sankhya"],
      ["/app/team", "nav.teamAccess"],
      ["/app/audit", "nav.audit"],
    ]);
    // A tela antiga de viabilidade saiu (24/11/2026).
    expect(hrefsOf(ADMIN)).not.toContain("/app/superplan");
    const links = flattenNav(navFor(ADMIN));
    for (const href of ["/app/parties", "/app/suppliers"])
      expect(links.map((l) => l.href)).not.toContain(href);
    expect(links.find((l) => l.href === "/app/customers")?.key).toBe(
      "nav.customers",
    );
    // Nenhuma tela se repete; todo grupo e todo link solto têm ícone.
    expect(new Set(hrefsOf(ADMIN)).size).toBe(hrefsOf(ADMIN).length);
    for (const e of navFor(ADMIN)) expect(e.icon).toBeTruthy();
    // Contadores: Pendências com o total; cada passo com o seu.
    expect(links.find((l) => l.href === "/app/tasks")?.badge).toBe("tasks");
    expect(links.find((l) => l.href === "/app/flow/order/art")?.step).toBe(
      "order/art",
    );
    expect(links.find((l) => l.href === "/app/finance")?.step).toBe(
      "finance/finance",
    );
    expect(links.find((l) => l.href === "/app/products")?.step).toBe(
      "registry/products",
    );
  });

  it("Produção: grupo com o Overview (/app/production) e os passos, uma vez só", () => {
    const entries = navFor(ADMIN);
    const prod = entries.find(
      (e) => isNavGroup(e) && e.key === "nav.production",
    );
    expect(prod?.icon).toBe("factory");
    expect(hrefsOf(ADMIN).filter((h) => h === "/app/production")).toHaveLength(
      1,
    );
    // Padrão das funções: quem acompanha a produção (comprador e planner) e
    // as diretorias; as outras recebem em Equipe e acessos → Telas e links.
    for (const fn of [
      "buyer",
      "planner",
      "purchasing_director",
      "executive_director",
    ] as const)
      expect(hrefsOf({ role: "operator", functions: [fn] })).toContain(
        "/app/production",
      );
    for (const fn of [
      "product_manager",
      "catalog",
      "finance",
      "designer",
    ] as const)
      expect(hrefsOf({ role: "operator", functions: [fn] })).not.toContain(
        "/app/production",
      );
    // Tela interna: nenhum login de fora vê.
    for (const role of ROLES.filter((r) => r !== "admin" && r !== "operator"))
      expect(hrefsOf({ role })).not.toContain("/app/production");
    expect(isActiveHref("/app/production", "/app/production")).toBe(true);
    expect(isActiveHref("/app/orders", "/app/production")).toBe(false);
    // Overview do bloco acende só na própria tela, não nos passos.
    expect(isActiveHref("/app/flow/order", "/app/flow/order")).toBe(true);
    expect(isActiveHref("/app/flow/order", "/app/flow/order/art")).toBe(false);
    expect(isActiveHref("/app/flow/order/art", "/app/flow/order/art")).toBe(
      true,
    );
  });

  it("telas fora do fluxo de hoje não aparecem no menu de ninguém", () => {
    // A vitrine voltou ao menu (dono, 16/11/2026): vale a caixa de acesso.
    expect(MENU_HIDDEN).toEqual([
      "/app/sourcing",
      "/app/marketing",
      "/app/after-sales",
      "/app/history",
      // Revisão (dono, 18/12/2026).
      "/app/reviews",
    ]);
    for (const role of ROLES)
      for (const functions of [null, [...WELLMIX_FUNCTIONS]]) {
        const hrefs = hrefsOf({ role, functions });
        for (const hidden of MENU_HIDDEN) expect(hrefs).not.toContain(hidden);
      }
  });

  it("operador: sem função, o dia a dia e o SLA; com todas, tudo menos o que é só do admin", () => {
    const none = { role: "operator" as const, functions: null };
    expect(view(none)).toEqual([
      ...TOP.map((link) => ({ link })),
      { link: "/app/sla" },
    ]);
    expect(navFooterFor(none)).toEqual([]);
    const all = hrefsOf({
      role: "operator",
      functions: [...WELLMIX_FUNCTIONS],
    });
    const admin = hrefsOf(ADMIN);
    expect(all).toEqual(
      admin.filter(
        (h) =>
          ![
            "/app/finance",
            "/app/commissions",
            "/app/payables",
            "/app/partner-dashboards/finance",
            "/app/dashboards/owner",
            "/app/dashboards/cashflow",
            // Condições de pagamento (dono, 03/12/2026): a página é só do
            // administrador.
            "/app/payment-conditions",
          ].includes(h),
      ),
    );
    expect(
      navFooterFor({ role: "operator", functions: [...WELLMIX_FUNCTIONS] }).map(
        (l) => l.href,
      ),
    ).not.toContain("/app/settings");
  });

  it("operador por função: comprador vê Produto novo e Pedido; financeiro só o admin", () => {
    const buyer = hrefsOf({ role: "operator", functions: ["buyer"] });
    expect(buyer).toContain("/app/booking");
    expect(buyer).toContain("/app/flow/order/orders");
    expect(buyer).toContain("/app/products");
    expect(buyer).not.toContain("/app/registry/family");
    expect(buyer).not.toContain("/app/registry/layout");
    expect(buyer).not.toContain("/app/finance");
    expect(buyer).not.toContain("/app/payables");
    expect(view({ role: "operator", functions: ["designer"] })).toEqual([
      ...TOP.map((link) => ({ link })),
      {
        group: "nav.group.order",
        items: ORDER.filter((h) => h !== "/app/reviews"),
      },
      // Carteira e atendimento: só com a tela (função Vendas ou exceção).
      {
        group: "nav.group.sales",
        items: SALES.filter(
          (h) => !h.startsWith("/app/portfolio") && h !== "/app/requests",
        ),
      },
      { link: "/app/sla" },
      // Produtos e a vitrine do cliente (o designer abre as duas).
      {
        group: "nav.group.registry",
        items: [
          "/app/products",
          "/app/materials",
          "/app/registry/group",
          "/app/registry/line",
          "/app/registry/layout",
          "/app/explore",
        ],
      },
    ]);
  });

  it("cliente: Pendências, a vitrine (Explorar), Encomendas, Criar pedido e os pedidos", () => {
    // A vitrine voltou ao menu do cliente (dono, 16/11/2026).
    expect(view({ role: "customer" })).toEqual([
      { link: "/app/tasks" },
      {
        group: "nav.group.myOrders",
        items: [
          "/app/explore",
          "/app/requests",
          "/app/requests/new",
          "/app/orders",
        ],
      },
    ]);
  });

  it("fornecedores e parceiros: Pendências, os passos do papel no mapa e o grupo com a tela do papel", () => {
    const top = [{ link: "/app" }];
    const partner = [...top, TOWER];
    // Os passos de cada parceiro, por bloco (docs/FLOW_MENU.md); bloco com um
    // passo só vira link direto.
    // "Meus books" acima de "Pedido" (dono, 21/11/2026).
    // Consultas (dono, 27/11/2026): convites, solicitações e cotações de
    // compra numa entrada só; sem o /app/orders (o passo Pedidos já está no
    // bloco Pedido) e sem a Conta corrente (oculta por padrão). Sem a tela
    // Booking no perfil, o grupo de uma tela vira o link direto.
    expect(view({ role: "supplier" })).toEqual([
      ...partner,
      { link: "/app/supplier-requests" },
      {
        group: "nav.group.order",
        items: [
          "/app/flow/order/orders",
          "/app/flow/order/contract",
          "/app/flow/order/art-material",
          // Artwork pronto: o Supplier baixa o artwork (dono, 17/12/2026).
          "/app/flow/order/art",
          "/app/flow/order/down-payment",
        ],
      },
      {
        group: "nav.production",
        // Pré-produção e Produção do fornecedor (dono, 08/12/2026; mapa R1).
        items: [
          "/app/flow/production/pre-production",
          "/app/flow/production/inspection",
          "/app/flow/production/sample",
          "/app/flow/production/production",
          // As solicitações da carga dele, só para ver (dono, 24/12/2026).
          "/app/production/booking-requests",
          "/app/flow/production/loading",
          "/app/flow/production/cargo-docs",
          "/app/flow/production/shipment",
        ],
      },
    ]);
    // Conta corrente ligada nas Configurações: fora dos grupos, logo abaixo
    // das Pendências; "Consultas" acende também nas telas antigas.
    const withAccount = sidebarNav(
      navFor({ role: "supplier" }, { partnerAccount: true }),
    );
    expect(
      withAccount.slice(0, 4).map((e) => !isNavGroup(e) && e.href),
    ).toEqual(["/app", false, "/app/account", "/app/supplier-requests"]);
    const inquiries = flattenNav(navFor({ role: "supplier" })).find(
      (l) => l.href === "/app/supplier-requests",
    )!;
    expect(isActiveLink(inquiries, "/app/purchase-quotes/q1")).toBe(true);
    // "Criar pedido" do cliente acende sozinho, sem "Encomendas" junto.
    const lit = (path: string) =>
      flattenNav(navFor({ role: "customer" }))
        .filter((l) => isActiveLink(l, path))
        .map((l) => l.href);
    expect(lit("/app/requests/new")).toEqual(["/app/requests/new"]);
    expect(lit("/app/requests/r1")).toEqual(["/app/requests"]);
    expect(hrefsOf({ role: "supplier" })).not.toContain("/app/orders");
    // Sem passos no mapa: como antes.
    expect(view({ role: "legal" })).toEqual([
      ...top,
      { group: "nav.group.orders", items: ["/app/orders", "/app/penalties"] },
    ]);
    expect(view({ role: "agency" })).toEqual([
      ...partner,
      {
        group: "nav.group.order",
        items: ["/app/flow/order/certification", "/app/flow/order/art"],
      },
      { link: "/app/registry/agency-rates" },
    ]);
    expect(view({ role: "ocp" })).toEqual([
      ...partner,
      { link: "/app/flow/order/certification" },
    ]);
    expect(view({ role: "carrier" })).toEqual([
      ...partner,
      {
        group: "nav.group.arrival",
        items: ["/app/flow/delivery/logistics", "/app/flow/delivery/delivery"],
      },
    ]);
    expect(view({ role: "marketing_agency" })).toEqual([
      ...partner,
      { link: "/app/flow/production/sample" },
    ]);
    // O despachante tem também o NCM dos itens de booking (docs/BOOKING.md).
    expect(view({ role: "broker" })).toEqual([
      ...partner,
      { link: "/app/flow/production/cargo-docs" },
      { link: "/app/flow/delivery/cargo-presence" },
      { link: "/app/ncm-items" },
    ]);
    for (const role of ["comex", "logistics"] as const) {
      const hrefs = hrefsOf({ role });
      expect(hrefs).toContain("/app/flow/production/cargo-docs");
      expect(hrefs).toContain("/app/flow/delivery/cargo-presence");
    }
    // Cada passo do parceiro leva o contador do passo.
    const supplierLinks = flattenNav(navFor({ role: "supplier" }));
    expect(
      supplierLinks.find((l) => l.href === "/app/flow/production/inspection")
        ?.step,
    ).toBe("production/inspection");
    for (const role of ROLES.filter(
      (r) => r !== "admin" && r !== "operator" && r !== "customer",
    )) {
      const hrefs = hrefsOf({ role });
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(hrefs[0]).toBe("/app");
      // O fornecedor chega aos pedidos pelo passo Pedidos do bloco Pedido
      // (dono, 27/11/2026); a agência, pelos trabalhos do passo Artwork
      // (dono, 23/12/2026); os outros, pela aba "Todos os pedidos" do passo.
      // Só o jurídico, sem passos, tem a lista no menu.
      if (role === "legal") expect(hrefs).toContain("/app/orders");
      else expect(hrefs).not.toContain("/app/orders");
      const tab = ordersTabStep(role);
      if (role === "supplier")
        expect(hrefs).toContain("/app/flow/order/orders");
      else if (role === "agency")
        expect(hrefs).toContain("/app/flow/order/art");
      else if (role !== "legal") expect(hrefs).toContain(stepHref(tab!));
      expect(navFooterFor({ role })).toEqual([]);
      // Nenhum Overview (só a Wellmix) nem passo da Wellmix.
      expect(hrefs.some((h) => /^\/app\/flow\/[^/]+$/.test(h))).toBe(false);
      expect(hrefs).not.toContain("/app/production");
    }
  });

  it("Mensagens e Notificações fora da barra de todos os papéis (ficam no cabeçalho)", () => {
    for (const role of ROLES)
      for (const functions of [null, [...WELLMIX_FUNCTIONS]]) {
        const bar = flattenNav(sidebarNav(navFor({ role, functions }))).map(
          (l) => l.href,
        );
        expect(bar).not.toContain("/app/messages");
        expect(bar).not.toContain("/app/notifications");
      }
  });

  it("tela atual: /app só na própria página; os demais também nas subpáginas", () => {
    expect(isActiveHref("/app", "/app")).toBe(true);
    expect(isActiveHref("/app", "/app/orders")).toBe(false);
    expect(isActiveHref("/app/orders", "/app/orders/123")).toBe(true);
    expect(isActiveHref("/app/orders", "/app/orders-x")).toBe(false);
    // Seleção de itens tem link próprio: "Booking" não acende junto.
    expect(isActiveHref("/app/booking", "/app/booking/selection")).toBe(false);
    expect(isActiveHref("/app/booking", "/app/booking/abc")).toBe(true);
    // Tarifário tem link próprio: "Fretes" não acende junto.
    expect(isActiveHref("/app/freight", "/app/freight/abc123")).toBe(true);
    expect(isActiveHref("/app/freight", "/app/freight/tariff")).toBe(false);
    expect(isActiveHref("/app/freight/tariff", "/app/freight/tariff")).toBe(
      true,
    );
  });

  it("tarifário de frete no menu do admin, do comprador e do agente de carga (a dele); dos outros parceiros, não", () => {
    expect(flattenNav(navFor(ADMIN)).map((l) => l.href)).toContain(
      "/app/freight/tariff",
    );
    expect(
      flattenNav(navFor({ role: "operator", functions: ["buyer"] })).map(
        (l) => l.href,
      ),
    ).toContain("/app/freight/tariff");
    const shipping = flattenNav(navFor({ role: "logistics" }));
    expect(shipping.map((l) => l.href)).toContain("/app/freight/tariff");
    expect(shipping.find((l) => l.href === "/app/freight/tariff")?.key).toBe(
      "nav.myFreightTariff",
    );
    for (const role of [
      "supplier",
      "customer",
      "broker",
      "carrier",
      "agency",
    ] as const)
      expect(flattenNav(navFor({ role })).map((l) => l.href)).not.toContain(
        "/app/freight/tariff",
      );
  });
});

/* Barra lateral sem Mensagens e Notificações (dono, 14/11/2026): as duas
   ficam só nos ícones do cabeçalho. A lista do menu (navFor) continua com
   elas, porque o ícone de mensagens do cabeçalho e o "Voltar" saem dela. */
describe("barra lateral sem Mensagens e Notificações", () => {
  const HIDDEN = ["/app/messages", "/app/notifications"];
  const sidebarHrefs = (user: Parameters<typeof navFor>[0]) =>
    flattenNav(sidebarNav(navFor(user))).map((l) => l.href);

  it("nenhum papel vê as duas linhas na barra; o resto do menu fica igual, na mesma ordem", () => {
    for (const role of ROLES) {
      const user = { role, functions: null };
      const all = hrefsOf(user);
      expect(all).toEqual(expect.arrayContaining(HIDDEN));
      expect(sidebarHrefs(user)).toEqual(
        all.filter((href) => !HIDDEN.includes(href)),
      );
    }
  });

  it("admin: Dashboard e Pendências no alto, depois os mesmos grupos", () => {
    const full = navFor(ADMIN);
    const bar = sidebarNav(full);
    expect(
      bar.slice(0, 2).map((e) => (isNavGroup(e) ? e.key : e.href)),
    ).toEqual(["nav.controlTower", "/app/tasks"]);
    // O nome do grupo abre o Dashboard.
    expect(bar[0]!.href).toBe("/app");
    expect(bar.filter(isNavGroup)).toEqual(full.filter(isNavGroup));
  });

  it("não mexe na lista do menu (cabeçalho e Voltar) e tira as duas também de dentro de um grupo", () => {
    const full = navFor({ role: "supplier" });
    const copy = structuredClone(full);
    sidebarNav(full);
    expect(full).toEqual(copy);
    expect(
      sidebarNav([
        {
          key: "nav.group.orders",
          icon: "box",
          items: [
            { href: "/app/messages", key: "nav.messages" },
            { href: "/app/orders", key: "nav.orders" },
          ],
        },
        {
          key: "nav.group.panels",
          icon: "chart",
          items: [{ href: "/app/notifications", key: "nav.notifications" }],
        },
      ]),
    ).toEqual([
      {
        key: "nav.group.orders",
        icon: "box",
        items: [{ href: "/app/orders", key: "nav.orders" }],
      },
    ]);
    // Item pai (com tela própria) que perde os subitens vira o link da tela.
    expect(
      sidebarNav([
        {
          key: "nav.production",
          icon: "box",
          href: "/app/production",
          items: [{ href: "/app/messages", key: "nav.messages" }],
        },
      ]),
    ).toEqual([
      { href: "/app/production", key: "nav.production", icon: "box" },
    ]);
  });
});

/*
 * Equipe Acessos e Parceiros (dono, 15/11/2026): Parceiros saiu de Cadastros
 * e virou uma seção da área de Equipe, com um item só no rodapé do menu. Os
 * endereços e as permissões não mudaram: quem abre Equipe (o administrador)
 * entra pela Equipe; quem só abre Parceiros entra direto em Parceiros. O item
 * acende nas telas das duas; o "Voltar" sem tela anterior continua achando
 * Parceiros como tela mãe.
 */
describe("Equipe Acessos e Parceiros", () => {
  type Who = Parameters<typeof navFor>[0];
  const area = (user: Who) =>
    navFooterFor(user).find((l) => l.key === "nav.teamAccess") ?? null;
  const BUYER: Who = { role: "operator", functions: ["buyer"] };
  const CATALOG: Who = { role: "operator", functions: ["catalog"] };
  const DIRECTOR: Who = {
    role: "operator",
    functions: ["purchasing_director"],
  };
  const PLANNER: Who = { role: "operator", functions: ["planner"] };
  const DESIGNER: Who = { role: "operator", functions: ["designer"] };

  it("ninguém vê Parceiros em Cadastros", () => {
    for (const role of ROLES)
      for (const functions of [null, [...WELLMIX_FUNCTIONS]]) {
        const hrefs = hrefsOf({ role, functions });
        for (const href of PARTNERS_AREA) expect(hrefs).not.toContain(href);
      }
  });

  it("administrador: o item abre a Equipe e acende também em Parceiros", () => {
    const link = area(ADMIN)!;
    expect(link.href).toBe("/app/team");
    expect(link.icon).toBe("team");
    for (const path of [
      "/app/team",
      "/app/team/u1",
      "/app/parties",
      "/app/parties/types",
      "/app/parties/access",
      "/app/parties/new",
      "/app/parties/cliente-joao",
      "/app/suppliers",
    ])
      expect(isActiveLink(link, path)).toBe(true);
    // Clientes é de Cadastros: o item da área não acende lá.
    for (const path of [
      "/app/products",
      "/app/settings",
      "/app/partiesx",
      "/app/customers",
      "/app/customers/cliente-joao",
    ])
      expect(isActiveLink(link, path)).toBe(false);
    // Duas telas na área (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md, etapa
    // 5): Equipe Interna (com Cargos, áreas e funções e Linhas e divisões
    // dentro) e Equipe Externa.
    expect(teamAreaSections(ADMIN as never)).toEqual(["team", "partners"]);
  });

  it("quem só abre Parceiros (comprador, catálogo, diretoria): o item leva a Parceiros", () => {
    for (const who of [BUYER, CATALOG, DIRECTOR]) {
      expect(canOpen(who, "parties")).toBe(true);
      expect(canOpen(who, "team")).toBe(false);
      const link = area(who)!;
      expect(link.href).toBe("/app/parties");
      expect(link.key).toBe("nav.teamAccess");
      expect(isActiveLink(link, "/app/parties/types")).toBe(true);
      expect(isActiveLink(link, "/app/suppliers")).toBe(true);
      expect(isActiveLink(link, "/app/team")).toBe(false);
      // Só a seção Parceiros dentro da área.
      expect(teamAreaSections(who as never)).toEqual(["partners"]);
    }
    // O rodapé da diretoria: a área e a Auditoria (Configurações é do admin).
    expect(navFooterFor(DIRECTOR).map((l) => l.href)).toEqual([
      "/app/parties",
      "/app/audit",
    ]);
    expect(navFooterFor(BUYER).map((l) => l.href)).toEqual(["/app/parties"]);
  });

  it("sem Parceiros nem Equipe: nada no rodapé, nenhuma seção", () => {
    for (const who of [PLANNER, DESIGNER, { role: "operator" as const }]) {
      expect(canOpen(who, "parties")).toBe(false);
      expect(area(who)).toBeNull();
      expect(teamAreaSections(who as never)).toEqual([]);
    }
    for (const role of ROLES.filter((r) => r !== "admin" && r !== "operator"))
      expect(area({ role })).toBeNull();
  });

  it("Voltar sem tela anterior: Parceiros continua sendo a tela mãe", () => {
    const footer = navFooterFor(ADMIN);
    const menu = [...flattenNav(navFor(ADMIN)), ...footer].flatMap((l) => [
      l.href,
      ...(l.match ?? []),
    ]);
    expect(parentFor("/app/parties/cliente-joao", menu)).toBe("/app/parties");
    expect(parentFor("/app/parties/types", menu)).toBe("/app/parties");
    expect(parentFor("/app/team/u1", menu)).toBe("/app/team");
  });
});

/*
 * Cadastros → Clientes (dono, 15/11/2026): a página Clientes de sempre
 * (/app/customers) virou item de Cadastros, para quem abre Parceiros (a
 * mesma permissão de antes, quando os clientes ficavam no filtro de
 * Parceiros). Só ela acende nas telas de clientes.
 */
describe("Cadastros → Clientes", () => {
  type Who = Parameters<typeof navFor>[0];
  const registry = (user: Who) => {
    const entry = navFor(user).find(
      (e) => isNavGroup(e) && e.key === "nav.group.registry",
    );
    return entry && isNavGroup(entry) ? entry.items.map((l) => l.href) : [];
  };

  it("quem abre Parceiros vê Clientes primeiro em Cadastros", () => {
    expect(registry(ADMIN)[0]).toBe("/app/customers");
    for (const functions of [["buyer"], ["catalog"], ["purchasing_director"]]) {
      const who = { role: "operator" as const, functions } as Who;
      expect(canOpen(who, "parties")).toBe(true);
      expect(hrefsOf(who)).toContain("/app/customers");
      expect(registry(who)[0]).toBe("/app/customers");
    }
  });

  it("quem não abre Parceiros não vê Clientes", () => {
    for (const functions of [["planner"], ["designer"], ["sales"], null]) {
      const who = { role: "operator" as const, functions } as Who;
      expect(canOpen(who, "parties")).toBe(false);
      expect(hrefsOf(who)).not.toContain("/app/customers");
    }
    for (const role of ROLES.filter((r) => r !== "admin" && r !== "operator"))
      expect(hrefsOf({ role })).not.toContain("/app/customers");
  });

  it("Clientes acende na lista e na ficha do cliente", () => {
    const link = flattenNav(navFor(ADMIN)).find(
      (l) => l.href === "/app/customers",
    )!;
    for (const path of [
      "/app/customers",
      "/app/customers/cliente-joao",
      "/app/customers/cliente-joao/orders/o1",
    ])
      expect(isActiveLink(link, path)).toBe(true);
    for (const path of ["/app/parties", "/app/suppliers", "/app/team"])
      expect(isActiveLink(link, path)).toBe(false);
  });
});

/*
 * Vitrine (/app/explore) de volta ao menu (dono, 16/11/2026): quem a vê é o
 * que as caixas de acesso dizem. O cliente, por padrão, a tem aberta e no
 * menu; a equipe Wellmix, pelas funções que abrem a tela; o parceiro externo,
 * só quando a caixa dele é marcada em Acessos externos.
 */
describe("Vitrine pelas caixas de acesso", () => {
  it("cliente: Explorar no menu, por padrão", () => {
    const links = flattenNav(navFor({ role: "customer" }));
    expect(links.find((l) => l.href === "/app/explore")?.key).toBe(
      "nav.explore",
    );
  });

  it("equipe: as funções que abrem a vitrine a veem em Cadastros; as outras, não", () => {
    expect(hrefsOf(ADMIN)).toContain("/app/explore");
    for (const fn of ["product_manager", "catalog", "designer"] as const)
      expect(hrefsOf({ role: "operator", functions: [fn] })).toContain(
        "/app/explore",
      );
    for (const fn of ["buyer", "planner", "sales", "finance"] as const) {
      const who = { role: "operator" as const, functions: [fn] };
      expect(canOpen(who, "explore")).toBe(false);
      expect(hrefsOf(who)).not.toContain("/app/explore");
    }
  });

  it("parceiro externo: só com a caixa marcada", () => {
    for (const role of ROLES.filter(
      (r) => r !== "admin" && r !== "operator" && r !== "customer",
    ))
      expect(hrefsOf({ role })).not.toContain("/app/explore");
  });

  it("fornecedor: Books é a primeira opção de Meus books e os convites ficam em Solicitações do cliente", () => {
    // Na sessão, o Fornecedor vem com a tela Booking (dono, 23/11/2026).
    const supplier = { role: "supplier" as const };
    attachAccess(supplier, {
      screens: [],
      actions: [],
      external: [...ROLE_SCREENS.supplier, "booking"],
      menuHidden: [],
    });
    const group = navFor(supplier).find(
      (e) => isNavGroup(e) && e.key === "nav.group.myBookings",
    );
    expect(group && isNavGroup(group) ? group.items[0] : null).toMatchObject({
      href: "/app/booking",
      key: "nav.partnerBooks",
    });
    const links = flattenNav(navFor(supplier));
    const requests = links.find((l) => l.href === "/app/supplier-requests");
    expect(requests?.key).toBe("nav.customerRequests");
  });
});

/*
 * Configurações (dono, 02/12/2026; docs/SETTINGS.md): Formas de pagamento
 * virou item de Cadastros e a Integração Sankhya, item próprio do rodapé,
 * logo abaixo de Configurações. Os endereços são os de sempre (debaixo de
 * /app/settings), então Configurações não acende neles.
 */
describe("Formas de pagamento em Cadastros e Integração Sankhya no rodapé", () => {
  type Who = Parameters<typeof navFor>[0];
  const PLANS = "/app/payment-conditions";
  const SANKHYA = "/app/settings/sankhya";
  const registryOf = (user: Who) => {
    const entry = navFor(user).find(
      (e) => isNavGroup(e) && e.key === "nav.group.registry",
    );
    return entry && isNavGroup(entry) ? entry.items : [];
  };
  const footerOf = (user: Who, href: string) =>
    navFooterFor(user).find((l) => l.href === href);

  it("administrador: Condições de pagamento em Cadastros, logo depois de Clientes (03/12/2026)", () => {
    const items = registryOf(ADMIN);
    expect(items.map((l) => l.href).slice(0, 2)).toEqual([
      "/app/customers",
      PLANS,
    ]);
    expect(items.find((l) => l.href === PLANS)?.key).toBe(
      "nav.paymentConditions",
    );
    // Só no grupo Cadastros: não é item do rodapé.
    expect(navFooterFor(ADMIN).map((l) => l.href)).not.toContain(PLANS);
  });

  it("administrador: Integração Sankhya no rodapé, logo abaixo de Configurações", () => {
    const footer = navFooterFor(ADMIN);
    const at = footer.findIndex((l) => l.href === "/app/settings");
    expect(at).toBeGreaterThanOrEqual(0);
    expect(footer[at + 1]).toMatchObject({
      href: SANKHYA,
      key: "nav.sankhya",
      icon: "sync",
    });
  });

  it("só o administrador vê os dois itens (quem abre as duas páginas)", () => {
    const everyone: Who[] = [
      { role: "operator", functions: [...WELLMIX_FUNCTIONS] },
      { role: "operator", functions: ["purchasing_director"] },
      { role: "operator" },
      ...ROLES.filter((r) => r !== "admin" && r !== "operator").map((role) => ({
        role,
      })),
    ];
    for (const who of everyone) {
      const all = [...flattenNav(navFor(who)), ...navFooterFor(who)].map(
        (l) => l.href,
      );
      expect(all).not.toContain(PLANS);
      expect(all).not.toContain(SANKHYA);
    }
  });

  it("Configurações não acende no Sankhya nem em Formas de pagamento", () => {
    const settings = footerOf(ADMIN, "/app/settings")!;
    for (const path of [
      "/app/settings",
      "/app/settings/phase",
      "/app/settings/summaries",
    ])
      expect(isActiveLink(settings, path), path).toBe(true);
    for (const path of [
      SANKHYA,
      `${SANKHYA}/qualquer`,
      PLANS,
      `${PLANS}/nova`,
      // Endereço antigo das Formas de pagamento (leva às Condições).
      "/app/settings/payment-plans",
      "/app/product-registration/sankhya",
    ])
      expect(isActiveLink(settings, path), path).toBe(false);
  });

  it("Integração Sankhya acende na tela dela e nos campos do cadastro de produto", () => {
    const sankhya = footerOf(ADMIN, SANKHYA)!;
    for (const path of [SANKHYA, "/app/product-registration/sankhya"])
      expect(isActiveLink(sankhya, path), path).toBe(true);
    for (const path of [
      "/app/settings",
      PLANS,
      "/app/product-registration",
      "/app/product-registration/abc",
    ])
      expect(isActiveLink(sankhya, path), path).toBe(false);
  });

  it("Condições de pagamento acende na página dela e na de cada condição; Cadastrar produto não acende nos campos do Sankhya", () => {
    const plans = registryOf(ADMIN).find((l) => l.href === PLANS)!;
    expect(isActiveLink(plans, PLANS)).toBe(true);
    expect(isActiveLink(plans, `${PLANS}/abc`)).toBe(true);
    expect(isActiveLink(plans, "/app/settings")).toBe(false);
    expect(isActiveLink(plans, SANKHYA)).toBe(false);
    const registration = flattenNav(navFor(ADMIN)).find(
      (l) => l.href === "/app/product-registration",
    )!;
    expect(isActiveLink(registration, "/app/product-registration")).toBe(true);
    expect(isActiveLink(registration, "/app/product-registration/abc")).toBe(
      true,
    );
    expect(
      isActiveLink(registration, "/app/product-registration/sankhya"),
    ).toBe(false);
  });

  it("Voltar sem tela anterior: as telas de manutenção voltam às Configurações", () => {
    const menu = [...flattenNav(navFor(ADMIN)), ...navFooterFor(ADMIN)].flatMap(
      (l) => [l.href, ...(l.match ?? [])],
    );
    expect(parentFor("/app/settings/phase", menu)).toBe("/app/settings");
    expect(parentFor("/app/settings/summaries", menu)).toBe("/app/settings");
  });
});

/* Comercial (dono, 19/12/2026; docs/FLOW_MENU.md, "Vendas vira Comercial"):
   o grupo do menu acima do Trade Sales, o bloco do processo (Dashboard,
   marcos, "Voltar para") e a área do go-live têm o mesmo nome, nas três
   línguas; a função "Vendas" da equipe não muda. */
describe("Solicitação de Container no menu (dono, 23/12/2026)", () => {
  it("acende sozinha, sem o Overview nem o Booking", () => {
    const path = "/app/production/booking-requests/b1";
    const active = flattenNav(navFor(ADMIN)).filter((l) =>
      isActiveLink(l, path),
    );
    expect(active.map((l) => l.step)).toEqual(["production/booking-selection"]);
  });
});

describe("Comercial no lugar de Vendas", () => {
  it("menu, bloco do processo e área do go-live com o mesmo nome", () => {
    const names = { pt: "Comercial", en: "Commercial", zh: "商务" } as const;
    for (const [locale, name] of Object.entries(names)) {
      const d = dictionaries[locale as keyof typeof names];
      expect(d["nav.group.sales"]).toBe(name);
      expect(d["flow.block.sales"]).toBe(name);
      expect(d["rollout.area.sales"]).toBe(name);
    }
  });

  it("a função Vendas da equipe segue com o nome dela", () => {
    expect(dictionaries.pt["function.sales"]).toBe("Vendas");
  });

  it("o grupo Comercial do administrador abre com o Trade Sales e a Venda do Estoque", () => {
    const group = sidebarNav(navFor(ADMIN)).find(
      (e) => isNavGroup(e) && e.key === "nav.group.sales",
    );
    expect(group && isNavGroup(group)).toBe(true);
    if (!group || !isNavGroup(group)) return;
    expect(group.items.slice(0, 2).map((i) => i.key)).toEqual([
      "nav.tradeSales",
      "flow.step.sales.sale",
    ]);
  });
});
