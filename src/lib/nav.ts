import type { DictionaryKey } from "@/i18n/dictionaries";
import { REQUEST_SCREEN } from "@/lib/request-screens";
import { SALES_TS_PATH } from "@/lib/request-stage";

import { isLinkOff, linksOffOf } from "@/lib/auth/menu-links";
import { rolloutOf } from "@/lib/auth/access-cache";
import { isWellmix } from "@/lib/auth/permissions";
import { isPathReleased } from "@/lib/rollout";
import { canOpen, menuScreensFor, type Screen } from "@/lib/auth/screens";
import type { User } from "@/lib/db/schema";
import {
  FLOW_OVERVIEW_BLOCKS,
  overviewHref,
  partnerStepsOf,
  stepHref,
  stepId,
  stepLabelKey,
  stepsOf,
  type FlowBlock,
} from "@/lib/flow";

/*
 * Menu lateral do portal. O que cada login vê vem de uma regra só
 * (src/lib/auth/screens.ts, docs/ACCESS.md): o menu mostra as telas que o
 * login abre. No alto, Dashboard e Pendências (Mensagens e Notificações
 * continuam na lista, mas ficam só nos ícones do cabeçalho: SIDEBAR_HIDDEN;
 * dono, 14/11/2026). Depois os blocos na ordem do mapa do processo
 * (docs/FLOW_MENU.md): Produto novo, Pedido, Produção, Entrega, Vendas,
 * Financeiro, Painéis e Cadastros; cada passo com o contador do que espera
 * ação do login (src/lib/flow.ts). Configurações, Equipe Acessos e
 * Parceiros (com Parceiros, que saiu de Cadastros) e Auditoria ficam fixos
 * embaixo (navFooterFor). Grupo com uma tela só vira link direto; grupo
 * vazio some. Telas fora do fluxo de hoje ficam fora do menu de todos
 * (MENU_HIDDEN), mas continuam abrindo pelo endereço.
 */

/** Ícone do item no menu lateral (desenhado em src/components/app-nav.tsx). */
export type NavIcon =
  | "tower"
  | "tasks"
  | "messages"
  | "bell"
  | "cart"
  | "ship"
  | "money"
  | "chart"
  | "folder"
  | "settings"
  | "team"
  | "shield"
  | "home"
  | "box"
  | "factory"
  | "tag"
  | "sync";

export interface NavLink {
  href: string;
  key: DictionaryKey;
  /**
   * Contador ao lado do item, preenchido pelo layout: o total das Pendências
   * ou as não lidas (Mensagens e Notificações, que só o cabeçalho mostra).
   */
  badge?: "tasks" | "messages" | "notifications";
  /** Passo do fluxo (`bloco/passo`, src/lib/flow.ts): o contador do que espera ação ali. */
  step?: string;
  icon?: NavIcon;
  /**
   * Outros endereços em que o item também acende (área com telas em mais de
   * um endereço: Equipe Acessos e Parceiros também em /app/parties).
   */
  match?: string[];
  /** Subpáginas com item próprio no mesmo menu: o item não acende nelas. */
  except?: string[];
  /**
   * Subitens (dono, 22/11/2026): o item abre e fecha uma lista dentro do
   * grupo (ex.: "Entrada" com Book, Reposição e Encomendas). O item não tem
   * tela própria: `href` é o do primeiro subitem, só para a chave.
   */
  children?: NavLink[];
}

/** Mensagens (chat com a Wellmix / com as empresas): todo papel que entra no portal. */
const MESSAGES: NavLink = {
  href: "/app/messages",
  key: "nav.messages",
  badge: "messages",
  icon: "messages",
};
const NOTIFICATIONS: NavLink = {
  href: "/app/notifications",
  key: "nav.notifications",
  badge: "notifications",
  icon: "bell",
};

export interface NavGroup {
  key: DictionaryKey;
  icon: NavIcon;
  items: NavLink[];
  /**
   * Tela do próprio grupo (item pai, ex.: Produção): o nome abre a tela e a
   * seta abre e fecha os subitens.
   */
  href?: string;
}

export type NavEntry = NavLink | NavGroup;

export function isNavGroup(entry: NavEntry): entry is NavGroup {
  return "items" in entry;
}

/**
 * Fora do menu de todos por enquanto (decisão do dono, 12/11/2026): telas de
 * fora do fluxo de hoje (Booking → pedido de compra). A tela continua abrindo
 * pelo endereço; para voltar ao menu, basta tirar daqui.
 *
 * A vitrine (/app/explore) voltou ao menu (dono, 16/11/2026): quem a vê é o
 * que as caixas de acesso dizem. Cliente: aberta e no menu por padrão;
 * parceiros externos: pela caixa em Acessos externos; equipe Wellmix: por
 * função, em Funções e acessos.
 */
export const MENU_HIDDEN: readonly string[] = [
  "/app/sourcing",
  "/app/marketing",
  "/app/after-sales",
  "/app/history",
  // Revisão (dono, 18/12/2026): saiu do menu da Wellmix; a fila de
  // divergências segue pelo endereço, pelas Pendências e pelos atalhos.
  "/app/reviews",
];

/**
 * Fora da barra lateral (pedido do dono, 14/11/2026): Mensagens e Notificações
 * aparecem só nos ícones do cabeçalho, no alto à direita, com os contadores.
 * Continuam em navFor, porque o ícone de mensagens do cabeçalho e o "Voltar"
 * saem dessa lista; só a barra lateral e o menu do celular deixam de desenhar
 * as duas linhas. As telas, os links e as permissões não mudam.
 */
export const SIDEBAR_HIDDEN: readonly string[] = [
  "/app/messages",
  "/app/notifications",
];

/**
 * Telas que moram debaixo de /app/settings e têm item próprio no menu (dono,
 * 02/12/2026; docs/SETTINGS.md): Integração Sankhya (rodapé), no endereço de
 * sempre. As Formas de pagamento (Cadastros) viraram as Condições de
 * pagamento do Sankhya (dono, 03/12/2026; docs/CUSTOMER_PAYMENT.md, seção 9),
 * em `PAYMENT_CONDITIONS_PATH`; o endereço antigo leva para lá.
 */
export const PAYMENT_PLANS_PATH = "/app/settings/payment-plans";
export const PAYMENT_CONDITIONS_PATH = "/app/payment-conditions";
export const SANKHYA_PATH = "/app/settings/sankhya";
/** Campos e listas do cadastro de produto: tela da Integração Sankhya. */
export const SANKHYA_REGISTRATION_PATH = "/app/product-registration/sankhya";

/** O menu como a barra lateral e o menu do celular mostram: sem SIDEBAR_HIDDEN. */
export function sidebarNav(entries: NavEntry[]): NavEntry[] {
  return entries.flatMap((entry): NavEntry[] => {
    if (!isNavGroup(entry))
      return SIDEBAR_HIDDEN.includes(entry.href) ? [] : [entry];
    const items = entry.items.filter((l) => !SIDEBAR_HIDDEN.includes(l.href));
    if (items.length) return [{ ...entry, items }];
    // Item pai sem subitens à vista: fica o link da tela dele.
    return entry.href
      ? [{ href: entry.href, key: entry.key, icon: entry.icon }]
      : [];
  });
}

/** Grupo do menu; com uma tela só, vira o próprio link (com o ícone do grupo); vazio, some. */
function group(
  key: DictionaryKey,
  icon: NavIcon,
  items: NavLink[],
): NavEntry[] {
  if (items.length === 0) return [];
  return items.length === 1 && !items[0].children
    ? [{ ...items[0], icon: items[0].icon ?? icon }]
    : [{ key, icon, items }];
}

type Entry = [Screen, NavLink];

/**
 * Overview e passos de um bloco do fluxo (src/lib/flow.ts), na ordem do
 * mapa: cada passo com a tela que já existia ou a tela própria, e o contador.
 */
function flowEntries(block: FlowBlock): Entry[] {
  const steps = stepsOf(block).filter((x) => !x.badgeOnly);
  const overview: Entry[] = FLOW_OVERVIEW_BLOCKS.includes(block)
    ? [
        [
          steps[0]?.screen ?? "tasks",
          { href: overviewHref(block), key: "flow.overview" },
        ],
      ]
    : [];
  return [
    ...overview,
    ...steps.map((step): Entry => [
      step.screen,
      {
        href: stepHref(step),
        key: stepLabelKey(step),
        step: stepId(step),
      },
    ]),
  ];
}

/**
 * TS - Trading Sales e Venda - Encomenda (dono, 16/11/2026;
 * docs/REQUEST_SCREENS.md) saíram do menu (dono, 16/11/2026, segunda
 * decisão): abrem pelo botão "+ Adicionar" de Encomendas (TS) e de Reposição
 * (Venda). Aqui o item do passo acende também na tela que ele abre, para o
 * menu não ficar sem destaque.
 */
const OPENS_FROM: Record<string, string> = {
  "/app/requests": REQUEST_SCREEN.ts.path,
  "/app/replenishment": REQUEST_SCREEN.sale.path,
};

/**
 * Itens da seção Cotação (dono, 22/11/2026; docs/QUOTATION.md): Overview,
 * "Entrada" (Book, Reposição e Encomendas, que abre e fecha), Seleção de
 * itens, Estratégia de compra e Cotação, que junta as três telas do mesmo
 * passo (Cotação de compra, Negociação e Convites de book).
 */
const ENTRY_HREFS = ["/app/booking", "/app/replenishment"];
/*
 * Encomendas (dono, 16/12/2026): saiu da "Entrada" (agora "Compras") e desceu
 * para o grupo Vendas com o nome "Trade Sales"; a tela e o endereço são os
 * mesmos (`/app/requests`), com o contador do passo.
 */
const TRADE_SALES_HREF = "/app/requests";
const ENTRY_KEYS: Record<string, DictionaryKey> = {
  "/app/booking": "nav.entry.book",
};
/**
 * Passos do bloco Vendas que ficam em Painéis (dono, 16/12/2026): Carteira
 * e atendimento, Painel comercial e Plano de ação Trade.
 */
const PANEL_SALES_STEPS: readonly string[] = [
  "sales/portfolio",
  "sales/salesPanel",
  "sales/tradePlan",
];
function quotationEntries(has: Set<Screen>): {
  links: NavLink[];
  tradeSales: NavLink[];
} {
  const links = withOpenedScreens(
    pick(has, [
      ...flowEntries("new-product"),
      // Fora do menu (MENU_HIDDEN): Sourcing.
      ["sourcing", { href: "/app/sourcing", key: "nav.sourcing" }],
    ]),
  ).map((link) =>
    link.href === "/app/supplier-requests"
      ? {
          ...link,
          key: "nav.quotation" as DictionaryKey,
          // As telas antigas do mesmo passo acendem o item.
          match: [...(link.match ?? []), "/app/purchase-quotes"],
        }
      : link,
  );
  const tradeSales = links
    .filter((l) => l.href === TRADE_SALES_HREF)
    .map((l) => ({ ...l, key: "nav.tradeSales" as DictionaryKey }));
  /*
   * Vendas TS (dono, 16/12/2026; src/lib/request-stage.ts): o pedido que o
   * cliente confirmou no Trade Sales, em Compras, logo abaixo da Reposição;
   * quem abre o Trade Sales abre esta também (a mesma tela, "requests").
   */
  const salesTs: NavLink[] = tradeSales.length
    ? [{ href: SALES_TS_PATH, key: "nav.salesTs" }]
    : [];
  const children = [
    ...ENTRY_HREFS.flatMap((href) =>
      links
        .filter((l) => l.href === href)
        .map((l) => ({ ...l, key: ENTRY_KEYS[href] ?? l.key })),
    ),
    ...salesTs,
  ];
  const rest = links.filter(
    (l) => !ENTRY_HREFS.includes(l.href) && l.href !== TRADE_SALES_HREF,
  );
  if (!children.length) return { links: rest, tradeSales };
  const entry: NavLink = {
    href: children[0].href,
    key: "nav.entry",
    children,
  };
  // "Entrada" logo abaixo do Overview.
  const at = rest[0]?.key === "flow.overview" ? 1 : 0;
  return {
    links: [...rest.slice(0, at), entry, ...rest.slice(at)],
    tradeSales,
  };
}

function withOpenedScreens(links: NavLink[]): NavLink[] {
  return links.map((link) =>
    OPENS_FROM[link.href]
      ? { ...link, match: [...(link.match ?? []), OPENS_FROM[link.href]] }
      : link,
  );
}

/**
 * Só os links das telas que o login abre, na ordem dada, sem os ocultos. A
 * tela liberada a um perfil na Gestão de telas (granted) aparece mesmo oculta:
 * foi o administrador que escolheu dar a tela.
 */
function pick(has: Set<Screen>, entries: Entry[], granted: Entry[] = []) {
  const extra = new Set(granted.map(([, link]) => link));
  const released = releasedOf.get(has);
  return [...entries, ...granted]
    .filter(
      ([screen, link]) =>
        has.has(screen) &&
        (extra.has(link) || !MENU_HIDDEN.includes(link.href)) &&
        (!released || released(link.href)),
    )
    .map(([, link]) => link);
}

/*
 * Go-live gradual (docs/GO_LIVE.md): com a fase ligada, o menu de quem não é
 * administrador só mostra os links das áreas liberadas. A regra fica presa
 * ao conjunto de telas do login (o que `pick` já recebe), para valer em
 * todos os grupos sem passar mais um parâmetro por eles.
 */
const releasedOf = new WeakMap<Set<Screen>, (href: string) => boolean>();

function menuScreensInPhase(user: Pick<User, "role">): Set<Screen> {
  const has = menuScreensFor(user);
  const lens = rolloutOf(user);
  // Links desmarcados nas funções do login (src/lib/auth/menu-links.ts): a
  // tela é dele, o link não.
  const off = linksOffOf(user).length > 0;
  if (lens || off)
    releasedOf.set(
      has,
      (href) =>
        (!lens || isPathReleased(lens.areas, user, href)) &&
        !isLinkOff(user, href),
    );
  return has;
}

/*
 * Gestão de telas (docs/PARTNER_ACCESS.md): um perfil pode receber telas que
 * nasceram para outro. O menu de quem recebe ganha o link no fim do grupo;
 * quem não recebeu não vê nada novo.
 */
const GRANTED_FROM_CUSTOMER: Entry[] = [
  ["explore", { href: "/app/explore", key: "nav.explore" }],
  ["requests", { href: "/app/requests", key: "nav.myQuotes" }],
  ["history", { href: "/app/history", key: "nav.history" }],
  ["marketing", { href: "/app/marketing", key: "nav.marketing" }],
];
const GRANTED_FROM_PARTNERS: Entry[] = [
  // Booking adaptado ao login externo: os bookings da empresa de quem abre.
  ["booking", { href: "/app/booking", key: "nav.booking" }],
  ["quotes", { href: "/app/supplier-requests", key: "nav.supplierRequests" }],
  ["freight", { href: "/app/freight", key: "nav.freight" }],
  [
    "freightTariff",
    { href: "/app/freight/tariff", key: "nav.myFreightTariff" },
  ],
  ["account", { href: "/app/account", key: "nav.account" }],
  ["penalties", { href: "/app/penalties", key: "nav.penalties" }],
];

const AGENCY_RATES_PATH = "/app/registry/agency-rates";

/** O que o menu lê das Configurações (o layout passa; os testes usam o padrão). */
export interface NavOptions {
  /**
   * Conta corrente no menu do parceiro externo (dono, 27/11/2026): fora dos
   * grupos, logo abaixo das Pendências, e oculta por padrão; liga nas
   * Configurações (`partnerAccountInMenu`).
   */
  partnerAccount?: boolean;
}

/*
 * Dashboards do parceiro (dono, 30/12/2026; docs/PARTNER_DASHBOARDS.md):
 * dentro do Dashboard, no menu da Wellmix e no de cada fornecedor.
 */
const PARTNER_DASHBOARDS: Entry[] = [
  [
    "partnerActivity",
    {
      href: "/app/partner-dashboards/activity",
      key: "nav.partnerActivity",
    },
  ],
  [
    "partnerFinance",
    {
      href: "/app/partner-dashboards/finance",
      key: "nav.partnerFinance",
      match: ["/app/partner-dashboards/prices"],
    },
  ],
];

export function navFor(
  user: Pick<User, "role"> & Partial<Pick<User, "functions">>,
  options: NavOptions = {},
): NavEntry[] {
  const has = menuScreensInPhase(user);
  if (isWellmix(user)) {
    const quotation = quotationEntries(has);
    const dashboards = pick(has, PARTNER_DASHBOARDS);
    const home = pick(has, [
      ["home", { href: "/app", key: "nav.controlTower", icon: "tower" }],
    ]);
    return [
      // O nome abre o Dashboard; a seta, os dashboards dos parceiros.
      ...(home.length && dashboards.length
        ? [
            {
              key: "nav.controlTower" as DictionaryKey,
              icon: "tower" as const,
              href: "/app",
              items: dashboards,
            },
          ]
        : [...home, ...group("nav.controlTower", "tower", dashboards)]),
      ...pick(has, [
        [
          "tasks",
          {
            href: "/app/tasks",
            key: "nav.tasks",
            icon: "tasks",
            badge: "tasks",
          },
        ],
        ["messages", MESSAGES],
        ["notifications", NOTIFICATIONS],
      ]),
      // Blocos na ordem do mapa do processo (docs/FLOW_MENU.md): cada passo
      // com o contador do que espera ação do login.
      // Cotação (antes "Produto novo"; dono, 22/11/2026): das entradas (Book,
      // Reposição e Encomendas) à cotação com os fornecedores.
      ...group("nav.group.newProduct", "cart", quotation.links),
      // Pedido: do pedido de compra ao contrato assinado.
      ...group("nav.group.order", "box", pick(has, flowEntries("order"))),
      // Produção: da pré-produção ao embarque.
      ...group(
        "nav.production",
        "factory",
        pick(has, flowEntries("production")),
      ),
      // Entrega: da LPCO à armazenagem; Containers, Fretes e Tarifário
      // seguem no fim do bloco (telas que já existiam).
      ...group(
        "nav.group.arrival",
        "ship",
        pick(has, [
          ...flowEntries("delivery"),
          ["containers", { href: "/app/containers", key: "nav.containers" }],
          ["freight", { href: "/app/freight", key: "nav.freight" }],
          [
            "freightTariff",
            { href: "/app/freight/tariff", key: "nav.freightTariff" },
          ],
        ]),
      ),
      // Comercial (antes "Vendas"; dono, 19/12/2026, docs/FLOW_MENU.md): Trade
      // Sales, estoque, amostras, ofertas e venda. O nome é o do bloco do
      // processo (`flow.block.sales`) e o da área do go-live.
      ...group("nav.group.sales", "tag", [
        // Trade Sales (as Encomendas) no alto de Vendas e, logo abaixo, a
        // Venda do Estoque (o passo "sale"; dono, 16/12/2026).
        ...quotation.tradeSales,
        ...pick(has, [
          ...flowEntries("sales").filter(([, l]) => l.step === "sales/sale"),
          ...flowEntries("sales").filter(
            ([, l]) =>
              l.step !== "sales/sale" && !PANEL_SALES_STEPS.includes(l.step!),
          ),
          // Fora do menu (MENU_HIDDEN): Pós-venda. As encomendas (antes
          // "Solicitações") estão no bloco Produto novo (dono, 15/11/2026).
          ["afterSales", { href: "/app/after-sales", key: "nav.afterSales" }],
        ]),
      ]),
      ...group(
        "nav.group.finance",
        "money",
        pick(has, [
          [
            "finance",
            {
              href: "/app/finance",
              key: "nav.finance",
              step: "finance/finance",
            },
          ],
          ["payables", { href: "/app/payables", key: "nav.payables" }],
          // Fluxo de caixa: saiu de Painéis (dono, 14/11/2026).
          [
            "finance",
            { href: "/app/dashboards/cashflow", key: "nav.cashflow" },
          ],
          ["finance", { href: "/app/commissions", key: "nav.commissions" }],
          ["penalties", { href: "/app/penalties", key: "nav.penalties" }],
        ]),
      ),
      // Painéis: só leitura, sem contador.
      ...group(
        "nav.group.panels",
        "chart",
        pick(has, [
          ["finance", { href: "/app/dashboards/owner", key: "nav.owner" }],
          ["dashboards", { href: "/app/dashboards", key: "nav.dashboards" }],
          // O que cada operador deve, pelo prazo, na carteira dele.
          ["sla", { href: "/app/sla", key: "nav.sla" }],
          // Fora do menu (MENU_HIDDEN): Histórico comercial e Marketing.
          ["history", { href: "/app/history", key: "nav.history" }],
          ["marketing", { href: "/app/marketing", key: "nav.marketing" }],
          // Carteira e atendimento, Painel comercial e Plano de ação Trade
          // desceram de Vendas para o fim de Painéis (dono, 16/12/2026), com
          // o contador de sempre.
          ...flowEntries("sales").filter(([, l]) =>
            PANEL_SALES_STEPS.includes(l.step!),
          ),
        ]),
      ),
      ...group(
        "nav.group.registry",
        "folder",
        pick(has, [
          // Parceiros saiu daqui (dono, 15/11/2026): é uma seção de Equipe
          // Acessos e Parceiros, no rodapé do menu (navFooterFor). Os
          // clientes ganharam a página própria (dono, 15/11/2026): a tela
          // Clientes de sempre, com a conta e o login de cada um; quem abre
          // Parceiros abre Clientes.
          ["parties", { href: "/app/customers", key: "nav.customers" }],
          // Condições de pagamento (dono, 03/12/2026;
          // docs/CUSTOMER_PAYMENT.md, seção 9): as do Sankhya, com a parte
          // do portal (parcelas, alçada, juros e "Venda TS"), no
          // lugar das Formas de pagamento. Só o administrador abre a página.
          ...(user.role === "admin"
            ? ([
                [
                  "settings",
                  {
                    href: PAYMENT_CONDITIONS_PATH,
                    key: "nav.paymentConditions",
                  },
                ],
              ] as Entry[])
            : []),
          // NCM a classificar e fichas incompletas contam aqui.
          [
            "products",
            {
              href: "/app/products",
              key: "nav.products",
              step: "registry/products",
            },
          ],
          // Catálogo de materiais (dono, 21/11/2026): a lista que o
          // fornecedor escolhe na ficha técnica da cotação.
          ["products", { href: "/app/materials", key: "nav.materials" }],
          // Famílias com as regras dos produtos (dono,
          // 03/12/2026, "Regras pela Família"; antes Linhas, /app/lines).
          ["lines", { href: "/app/registry/family", key: "nav.lines" }],
          // Grupos e Cód. da Linha do Sankhya (dono, 01/12/2026): ver o que
          // há lá e cadastrar. Layouts de embalagem: só o Marketing.
          [
            "products",
            { href: "/app/registry/group", key: "nav.registryGroups" },
          ],
          [
            "products",
            { href: "/app/registry/line", key: "nav.registryLines" },
          ],
          [
            "visualIdentity",
            { href: "/app/registry/layout", key: "nav.registryLayouts" },
          ],
          // Situação x Tipo de embalagem por agência, com os melhores
          // valores (dono, 30/12/2026; docs/AGENCY_RATES.md).
          ["agencyRates", { href: AGENCY_RATES_PATH, key: "nav.agencyRates" }],
          // A vitrine como o cliente vê (de volta ao menu em 16/11/2026):
          // as funções que abrem a tela em Funções e acessos.
          ["explore", { href: "/app/explore", key: "nav.explorePreview" }],
        ]),
      ),
    ];
  }
  if (user.role === "customer")
    // O cliente: a vitrine (Explorar, de volta ao menu em 16/11/2026), os
    // pedidos e o dia a dia. Histórico e Marketing seguem fora do menu.
    return [
      ...pick(has, [
        [
          "tasks",
          {
            href: "/app/tasks",
            key: "nav.tasks",
            icon: "tasks",
            badge: "tasks",
          },
        ],
        ["messages", MESSAGES],
        ["notifications", NOTIFICATIONS],
      ]),
      ...group(
        "nav.group.myOrders",
        "box",
        pick(
          has,
          [
            ["explore", { href: "/app/explore", key: "nav.explore" }],
            // Encomendas (dono, 15/11/2026; docs/PURCHASE_DEMAND.md): a
            // lista volta ao menu do cliente.
            [
              "requests",
              {
                href: "/app/requests",
                key: "nav.demands",
                except: ["/app/requests/new"],
              },
            ],
            // A lista de solicitações segue fora do menu (MENU_HIDDEN); a
            // entrada da encomenda fica à vista (dono, 14/11/2026).
            [
              "requests",
              { href: "/app/requests/new", key: "flow.orders.create" },
            ],
            ["orders", { href: "/app/orders", key: "nav.orders" }],
            ["history", { href: "/app/history", key: "nav.history" }],
            ["marketing", { href: "/app/marketing", key: "nav.marketing" }],
          ],
          // Telas de outros perfis liberadas na Gestão de telas.
          GRANTED_FROM_PARTNERS,
        ),
      ),
    ];
  // Fornecedores e parceiros: início nas Pendências; num grupo, a tela própria
  // do papel (bookings, fretes, multas). A conta corrente fica fora dos
  // grupos, abaixo das Pendências (dono, 27/11/2026).
  const steps = partnerStepsOf(user.role);
  const own = pick(
    has,
    [
      // Books (dono, 23/11/2026): a primeira opção de "Meus books", os books
      // da empresa dele (Fornecedor, Trading e quem mais recebe a tela).
      // O balão conta os books que ele ainda preenche (falta enviar à
      // Wellmix; dono, 07/12/2026, "Balões do menu").
      [
        "booking",
        {
          href: "/app/booking",
          key: "nav.partnerBooks",
          step: "new-product/books",
        },
      ],
      // Consultas (dono, 27/11/2026; antes "Solicitações do cliente" e
      // "Cotações de compra"): o mesmo passo do fluxo numa tela e numa
      // tabela só, como na Wellmix: as solicitações sobre os itens dos books
      // dele e as cotações de compra. As telas antigas seguem abrindo pelo
      // endereço e acendem este item.
      [
        "quotes",
        {
          href: "/app/supplier-requests",
          key: "nav.customerRequests",
          match: ["/app/purchase-quotes"],
          // O balão (dono, 07/12/2026, "Balões do menu"): o passo Cotação,
          // com o aceite do book do GP, as solicitações com a vez dele
          // (responder, contraproposta, amostragem) e as cotações de compra.
          step: "new-product/negotiations",
        },
      ],
      // Pedidos (/app/orders) saiu do menu de quem tem o passo Pedidos no
      // bloco Pedido (dono, 27/11/2026: dois "Pedidos" no menu, e o de fora
      // do bloco antes dele). A tela segue abrindo pelo endereço.
      // Nenhum parceiro com passos tem (dono, 23/12/2026): a lista é a aba
      // "Todos os pedidos" do passo; a agência tem os trabalhos do Artwork.
      ...(steps.length
        ? []
        : ([
            ["orders", { href: "/app/orders", key: "nav.orders" }],
          ] as Entry[])),
      ["freight", { href: "/app/freight", key: "nav.freight" }],
      // A companhia envia a própria tabela de fretes (só vê as dela).
      [
        "freightTariff",
        { href: "/app/freight/tariff", key: "nav.myFreightTariff" },
      ],
      // Despachante: NCM dos itens de booking sem produto parecido.
      ...(user.role === "broker"
        ? ([
            ["tasks", { href: "/app/ncm-items", key: "nav.ncmItems" }],
          ] as Entry[])
        : []),
      ["penalties", { href: "/app/penalties", key: "nav.penalties" }],
      // A agência preenche o preço e o SLA dela (docs/AGENCY_RATES.md).
      ["agencyRates", { href: AGENCY_RATES_PATH, key: "nav.agencyRates" }],
    ],
    // Telas do cliente liberadas na Gestão de telas.
    GRANTED_FROM_CUSTOMER,
  );
  const bookings = own.some(
    (l) =>
      l.href === "/app/booking" || l.href.startsWith("/app/supplier-requests"),
  );
  // Passos do parceiro no mapa (docs/FLOW_MENU.md), por bloco, com o
  // contador do que espera ação dele; quem abre os pedidos vê.
  const partnerBlocks: [FlowBlock, DictionaryKey, NavIcon][] = [
    ["order", "nav.group.order", "box"],
    ["production", "nav.production", "factory"],
    ["delivery", "nav.group.arrival", "ship"],
  ];
  const flow = partnerBlocks.flatMap(([block, key, icon]) =>
    group(
      key,
      icon,
      pick(
        has,
        steps
          .filter((x) => x.block === block)
          .map((step): Entry => [
            "orders",
            {
              // O Booking do agente são as solicitações que ele recebe.
              ...(user.role === "logistics" &&
              stepId(step) === "production/booking"
                ? {
                    href: "/app/production/booking-requests",
                    match: [stepHref(step)],
                  }
                : { href: stepHref(step) }),
              // A foto comercial sem pedido é trabalho do passo Artwork.
              ...(user.role === "agency" && stepId(step) === "order/art"
                ? { match: ["/app/orders/agency-pool"] }
                : {}),
              key: stepLabelKey(step),
              step: stepId(step),
            },
          ]),
      ),
    ),
  );
  const ownGroup = group(
    bookings ? "nav.group.myBookings" : "nav.group.orders",
    bookings ? "cart" : "box",
    own,
  );
  return [
    ...pick(has, [
      // O início são as Pendências; sem elas no perfil, é só "Início".
      [
        "home",
        canOpen(user, "tasks")
          ? { href: "/app", key: "nav.tasks", icon: "tasks", badge: "tasks" }
          : { href: "/app", key: "nav.home", icon: "home" },
      ],
      ["messages", MESSAGES],
      ["notifications", NOTIFICATIONS],
    ]),
    ...group("nav.controlTower", "tower", pick(has, PARTNER_DASHBOARDS)),
    // Conta corrente (dono, 27/11/2026): não é passo de nenhuma etapa, então
    // fica fora dos grupos, logo abaixo das Pendências. Oculta por padrão;
    // aparece quando as Configurações ligam (`partnerAccountInMenu`).
    ...(options.partnerAccount
      ? pick(has, [
          [
            "account",
            { href: "/app/account", key: "nav.account", icon: "money" },
          ],
        ])
      : []),
    // "Meus books" logo abaixo das Pendências, acima de "Pedido" (dono,
    // 21/11/2026): o fornecedor começa pelo book. Nos outros parceiros, o
    // que é próprio do papel fica no fim.
    ...(bookings ? ownGroup : []),
    ...flow,
    ...(bookings ? [] : ownGroup),
  ];
}

/**
 * Telas de Parceiros (Cadastros, Tipos de parceiro e Acessos externos, e a
 * avaliação de fornecedores em /app/suppliers/scorecard): seção da área
 * Equipe Acessos e Parceiros, nos mesmos endereços de sempre. A lista de
 * Fornecedores com a conta de cada um saiu em 21/12/2026 (D7a; o endereço
 * leva à aba Fornecedor). Clientes (/app/customers) é de Cadastros (dono,
 * 15/11/2026).
 */
export const PARTNERS_AREA: readonly string[] = [
  "/app/parties",
  "/app/suppliers",
];

/**
 * Equipe Acessos e Parceiros (dono, 15/11/2026): um item só no rodapé do menu
 * para as seções Equipe, Funções e acessos e Linha de produto e divisão (a
 * tela Equipe, só do administrador) e Parceiros (quem abre Parceiros). Abre
 * na primeira seção que o login vê e acende nas telas das duas.
 */
function teamAreaLink(has: Set<Screen>): NavLink | null {
  const base = { key: "nav.teamAccess", icon: "team" } as const;
  const released = releasedOf.get(has) ?? (() => true);
  if (has.has("team") && released("/app/team"))
    return { ...base, href: "/app/team", match: [...PARTNERS_AREA] };
  if (has.has("parties") && released("/app/parties"))
    return {
      ...base,
      href: "/app/parties",
      match: PARTNERS_AREA.filter((href) => href !== "/app/parties"),
    };
  return null;
}

/**
 * Itens fixos embaixo do menu lateral: Configurações, Integração Sankhya (só
 * o administrador), Equipe Acessos e Parceiros, Auditoria.
 */
export function navFooterFor(
  user: Pick<User, "role"> & Partial<Pick<User, "functions">>,
): NavLink[] {
  if (!isWellmix(user)) return [];
  const has = menuScreensInPhase(user);
  const teamArea = teamAreaLink(has);
  return [
    ...pick(has, [
      [
        "settings",
        { href: "/app/settings", key: "nav.settings", icon: "settings" },
      ],
      // Integração Sankhya (dono, 02/12/2026): item próprio, logo abaixo de
      // Configurações e independente delas. Só o administrador abre a
      // página; acende também nos campos e listas do cadastro de produto.
      ...(user.role === "admin"
        ? ([
            [
              "settings",
              {
                href: SANKHYA_PATH,
                key: "nav.sankhya",
                icon: "sync",
                match: [SANKHYA_REGISTRATION_PATH],
              },
            ],
          ] as Entry[])
        : []),
    ]),
    // Cargo, chefe, funções e carteira de clientes (Painel de SLA) e os
    // cadastros de parceiros.
    ...(teamArea ? [teamArea] : []),
    // Trilha de auditoria (quem fez o quê e quando).
    ...pick(has, [
      ["audit", { href: "/app/audit", key: "nav.audit", icon: "shield" }],
    ]),
  ];
}

/** Os links de um item: ele mesmo ou, com subitens, só os subitens. */
const leavesOf = (link: NavLink): NavLink[] => link.children ?? [link];

/** Todos os links, na ordem, sem os grupos (celular e testes); o item pai vem antes dos subitens. */
export function flattenNav(entries: NavEntry[]): NavLink[] {
  return entries.flatMap((e) =>
    isNavGroup(e)
      ? [
          ...(e.href ? [{ href: e.href, key: e.key, icon: e.icon }] : []),
          ...e.items.flatMap(leavesOf),
        ]
      : leavesOf(e),
  );
}

/** Subpáginas que têm link próprio no menu (o link "pai" não acende nelas). */
const OWN_LINK_SUBPAGES = [
  // Solicitação de Container (dono, 23/12/2026): o Overview da Produção não acende.
  "/app/production/booking-requests",
  "/app/booking/selection",
  "/app/freight/tariff",
  // Debaixo de /app/settings, com item próprio (dono, 02/12/2026):
  // Configurações não acende no Sankhya (nem no endereço antigo das Formas
  // de pagamento, que leva às Condições de pagamento).
  PAYMENT_PLANS_PATH,
  SANKHYA_PATH,
  // Os campos e listas do cadastro de produto são da Integração Sankhya: o
  // passo Cadastrar produto não acende junto.
  SANKHYA_REGISTRATION_PATH,
];

/** O link vale para a tela atual? "/app" só na própria página; os demais também nas subpáginas. */
export function isActiveHref(href: string, pathname: string): boolean {
  if (href === "/app") return pathname === "/app";
  // Overview do bloco (/app/flow/<bloco>): só na própria tela, não nos passos.
  if (/^\/app\/flow\/[^/]+$/.test(href)) return pathname === href;
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  return !OWN_LINK_SUBPAGES.some(
    (own) =>
      own !== href &&
      own.startsWith(`${href}/`) &&
      (pathname === own || pathname.startsWith(`${own}/`)),
  );
}

/** O item acende na tela atual: o próprio endereço ou um dos outros da área (`match`). */
export function isActiveLink(
  link: {
    href: string;
    match?: readonly string[];
    except?: readonly string[];
  },
  pathname: string,
): boolean {
  if (link.except?.includes(pathname)) return false;
  return (
    isActiveHref(link.href, pathname) ||
    (link.match ?? []).some((href) => isActiveHref(href, pathname))
  );
}

/**
 * Go-live gradual: para onde vai quem não tem o início liberado nesta fase
 * (o Dashboard da equipe). O primeiro link do menu do login, que já vem
 * só com as áreas liberadas; sem nenhum, o Treinamento (aberto a todos).
 */
export function phaseStartPath(
  user: Pick<User, "role"> & Partial<Pick<User, "functions">>,
): string {
  const first = flattenNav([...navFor(user), ...navFooterFor(user)]).find(
    (link) => link.href !== "/app",
  );
  return first?.href ?? "/app/training";
}
