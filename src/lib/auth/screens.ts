import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Role, User, WellmixFunction } from "@/lib/db/schema";
import { ForbiddenError, isAdmin, isWellmix } from "./permissions";
import { accessOf, type ResolvedAccess } from "./access-cache";

/*
 * Telas por papel e por função (docs/ACCESS.md). Uma lista só de telas e uma
 * regra só que diz quais telas cada login abre: o menu (src/lib/nav.ts), a
 * guarda de cada página (requireScreen), o Control Tower e as Server Actions
 * (assertScreen) leem daqui. Admin abre tudo; operador da Wellmix abre o
 * básico mais a união das telas das suas funções (Gestão → Equipe e
 * divisões); cliente, fornecedor e parceiros têm a lista fixa do papel.
 * Financeiro (Financeiro, Contas a pagar, conta corrente do fornecedor) é
 * só do administrador: nenhuma função o libera. O administrador pode, porém,
 * marcar as telas de um login uma a uma (users.screens), inclusive essas.
 */

export const SCREENS = [
  "home",
  "tasks",
  "sla",
  "notifications",
  "messages",
  "booking",
  "requests",
  // Nova solicitação por tipo de operação (dono, 16/11/2026;
  // docs/REQUEST_SCREENS.md): TS - Trading Sales e Venda - Encomenda.
  "requestTs",
  "requestSale",
  "quotes",
  // Estratégia de Compra (dono, 18/11/2026; docs/PURCHASE_DEMAND.md): tela
  // própria; nasce aberta para quem abre a de cotações (SCREEN_PARENT).
  "purchaseStrategy",
  // Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): o
  // produto do book aprovado na cotação, cadastrado para o Sankhya; nasce
  // aberta para quem abre a de cotações (SCREEN_PARENT).
  "productRegistration",
  "orders",
  "production",
  "sourcing",
  "reviews",
  "freight",
  "freightTariff",
  "containers",
  "parties",
  "products",
  "lines",
  // Manuais de identidade visual e layouts de embalagem (dono, 30/12/2026):
  // só o Marketing da Wellmix abre e cadastra (a função Designer).
  "visualIdentity",
  // Preços das agências por embalagem (dono, 30/12/2026;
  // docs/AGENCY_RATES.md): a agência preenche a dela, a Wellmix compara.
  "agencyRates",
  "explore",
  // "import" (a importação genérica, /app/import) saiu em 21/12/2026 (D7a):
  // a marca gravada nas funções antigas é ignorada (validScreens).
  "dashboards",
  // Dashboards do parceiro (dono, 30/12/2026; docs/PARTNER_DASHBOARDS.md):
  // as atividades do time dele e o financeiro dele com a Wellmix.
  "partnerActivity",
  "partnerFinance",
  "finance",
  "payables",
  "penalties",
  "afterSales",
  // Carteira e atendimento ao cliente (dono, 18/11/2026; docs/TRADE_COMERCIAL.md).
  "portfolio",
  "marketing",
  "history",
  "account",
  "settings",
  "team",
  "audit",
] as const;
export type Screen = (typeof SCREENS)[number];

/**
 * Tela nova que nasce com o acesso de outra, para ninguém perder acesso
 * quando uma página ganha tela própria: onde a configuração ainda não fala
 * da nova (exceções do Personalizado, lista antiga marcada uma a uma, função
 * gravada antes dela), ela segue a de origem. Depois que o administrador
 * grava, vale o que ele marcou.
 */
export const SCREEN_PARENT: Partial<Record<Screen, Screen>> = {
  purchaseStrategy: "quotes",
  productRegistration: "quotes",
  partnerActivity: "dashboards",
  partnerFinance: "finance",
  agencyRates: "parties",
};

/**
 * Acrescenta à lista as telas novas que seguem uma tela da lista, quando a
 * configuração não fala delas (`mentioned`: o que ela já decide).
 */
export function withInheritedScreens(
  list: readonly Screen[],
  mentioned: readonly Screen[] = list,
): Screen[] {
  const out = [...list];
  for (const [child, parent] of Object.entries(SCREEN_PARENT) as [
    Screen,
    Screen,
  ][])
    if (
      list.includes(parent) &&
      !mentioned.includes(child) &&
      !out.includes(child)
    )
      out.push(child);
  return out;
}

/** Rota (prefixo) de cada tela; a mais específica primeiro. */
export const SCREEN_ROUTES: ReadonlyArray<readonly [string, Screen]> = [
  ["/app/freight/tariff", "freightTariff"],
  ["/app/freight", "freight"],
  ["/app/products", "products"],
  // Fichas técnicas dos fornecedores (dono, 20/11/2026): o Cadastro revisa.
  ["/app/supplier-sheets", "products"],
  // Catálogo de materiais (dono, 21/11/2026): quem vê o cadastro de produtos.
  ["/app/materials", "products"],
  // Famílias com as regras dos produtos (dono, 03/12/2026,
  // "Regras pela Família"): a tela das antigas Linhas ("lines").
  ["/app/registry/family", "lines"],
  // Manuais e layouts de embalagem: só o Marketing (dono, 30/12/2026).
  ["/app/registry/layout", "visualIdentity"],
  ["/app/registry/agency-rates", "agencyRates"],
  // Grupos e Cód. da Linha do Sankhya (dono, 01/12/2026).
  ["/app/registry", "products"],
  ["/app/inventory", "products"],
  ["/app/booking", "booking"],
  ["/app/requests", "requests"],
  // Vendas TS (dono, 16/12/2026): o confirmado do Trade Sales, a mesma tela.
  ["/app/sales-ts", "requests"],
  // Nova solicitação por tipo de operação (docs/REQUEST_SCREENS.md): cada
  // tela com a sua chave de acesso.
  ["/app/new-request/ts", "requestTs"],
  ["/app/new-request/sale", "requestSale"],
  // Reposição (mapa B10; docs/PURCHASE_DEMAND.md): a fila do Planner.
  ["/app/replenishment", "requests"],
  // Estratégia de Compra (mapa B10?): tela própria desde 18/11/2026 (antes,
  // a de cotações; quem a abria continua abrindo, SCREEN_PARENT).
  ["/app/purchase-strategy", "purchaseStrategy"],
  // Cadastrar produto (docs/PRODUCT_REGISTRATION.md): tela própria.
  ["/app/product-registration", "productRegistration"],
  // Cotação de compra (mapa B13): a Wellmix e o fornecedor convidado.
  ["/app/purchase-quotes", "quotes"],
  // Solicitações ao fornecedor (docs/SUPPLIER_REQUESTS.md): quem abre Cotações.
  ["/app/supplier-requests", "quotes"],
  ["/app/orders", "orders"],
  // Lotes com divergência no recebimento (mapa E21; docs/RECEIVING.md).
  ["/app/lots", "orders"],
  // Produção dos pedidos de compra (dono, 13/11/2026): tela própria no menu.
  ["/app/production", "production"],
  ["/app/sourcing", "sourcing"],
  ["/app/reviews", "reviews"],
  ["/app/containers", "containers"],
  ["/app/parties", "parties"],
  ["/app/customers", "parties"],
  ["/app/suppliers", "parties"],
  ["/app/lines", "lines"],
  ["/app/explore", "explore"],
  ["/app/dashboards/cashflow", "finance"],
  ["/app/dashboards/owner", "finance"],
  ["/app/dashboards", "dashboards"],
  // Dashboards do parceiro e a tabela de preços dos serviços, que alimenta o
  // Financeiro com a Wellmix (docs/PARTNER_DASHBOARDS.md).
  ["/app/partner-dashboards/activity", "partnerActivity"],
  ["/app/partner-dashboards", "partnerFinance"],
  ["/app/finance", "finance"],
  // Acordos comerciais e comissões (docs/COMMISSIONS.md): quem abre o Financeiro.
  ["/app/commissions", "finance"],
  ["/app/payables", "payables"],
  ["/app/penalties", "penalties"],
  ["/app/after-sales", "afterSales"],
  // Carteira e atendimento (docs/TRADE_COMERCIAL.md).
  ["/app/portfolio", "portfolio"],
  ["/app/marketing", "marketing"],
  ["/app/history", "history"],
  ["/app/account", "account"],
  ["/app/settings", "settings"],
  ["/app/team", "team"],
  ["/app/audit", "audit"],
  ["/app/sla", "sla"],
  ["/app/tasks", "tasks"],
  // NCM dos itens de booking: o despachante (e a Wellmix) pelas pendências.
  ["/app/ncm-items", "tasks"],
  ["/app/notifications", "notifications"],
  // Overview e passos dos blocos do menu (docs/FLOW_MENU.md).
  ["/app/flow/new-product", "booking"],
  ["/app/flow/order", "orders"],
  ["/app/flow/production", "production"],
  ["/app/flow/delivery", "containers"],
  ["/app/flow/sales", "products"],
  ["/app/messages", "messages"],
  ["/app", "home"],
];

/** Tela de uma rota (/app/orders/abc → orders); nulo fora do portal. */
export function screenOfPath(pathname: string): Screen | null {
  for (const [prefix, screen] of SCREEN_ROUTES)
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return screen;
  return null;
}

/** Nome da tela no menu (rótulo da Wellmix; o cliente vê "Orçamentos" etc. pelo nav). */
export const SCREEN_LABEL: Record<Screen, DictionaryKey> = {
  home: "nav.controlTower",
  tasks: "nav.tasks",
  sla: "nav.sla",
  notifications: "nav.notifications",
  messages: "nav.messages",
  booking: "nav.booking",
  requests: "nav.requests",
  requestTs: "nav.requestTs",
  requestSale: "nav.requestSale",
  quotes: "nav.quotes",
  purchaseStrategy: "nav.purchaseStrategy",
  productRegistration: "nav.productRegistration",
  orders: "nav.orders",
  production: "nav.production",
  sourcing: "nav.sourcing",
  reviews: "nav.reviews",
  freight: "nav.freight",
  freightTariff: "nav.freightTariff",
  containers: "nav.containers",
  parties: "nav.parties",
  products: "nav.products",
  lines: "nav.lines",
  visualIdentity: "nav.registryLayouts",
  agencyRates: "nav.agencyRates",
  explore: "nav.explorePreview",
  dashboards: "nav.dashboards",
  partnerActivity: "nav.partnerActivity",
  partnerFinance: "nav.partnerFinance",
  finance: "nav.finance",
  payables: "nav.payables",
  penalties: "nav.penalties",
  afterSales: "nav.afterSales",
  portfolio: "nav.portfolio",
  marketing: "nav.marketing",
  history: "nav.history",
  account: "nav.account",
  settings: "nav.settings",
  team: "nav.team",
  audit: "nav.audit",
};

/**
 * Telas do Início (card "Início" em Equipe → Funções). Todo login da Wellmix
 * as abre por padrão; o administrador pode desmarcar cada uma por função
 * (FunctionDef.baseOff) e, no Personalizado de Editar acessos, login a login
 * (users.screenExceptions, desde 14/11/2026). Login sem função continua
 * abrindo todas.
 */
export const WELLMIX_BASE: readonly Screen[] = [
  "home",
  "tasks",
  "sla",
  "notifications",
  "messages",
];

/**
 * Só o administrador, seja qual for a função: financeiro, configurações,
 * e equipe.
 */
export const ADMIN_ONLY: readonly Screen[] = [
  "finance",
  "partnerFinance",
  "payables",
  "account",
  "settings",
  "team",
];

const PARTNER_BASE: readonly Screen[] = [
  "home",
  "tasks",
  "notifications",
  "messages",
  "orders",
];

/** Fornecedor e prestadores: o de sempre mais os dois dashboards deles. */
const SUPPLIER_BASE: readonly Screen[] = [
  ...PARTNER_BASE,
  "partnerActivity",
  "partnerFinance",
];

/** Cliente, fornecedor e parceiros: a lista fixa do papel (as telas de sempre). */
export const ROLE_SCREENS: Record<
  Exclude<Role, "admin" | "operator">,
  readonly Screen[]
> = {
  customer: [
    "home",
    "explore",
    "requests",
    "orders",
    "tasks",
    "notifications",
    "messages",
    "history",
    "marketing",
  ],
  supplier: [...SUPPLIER_BASE, "quotes", "account"],
  agency: [...SUPPLIER_BASE, "agencyRates"],
  marketing_agency: SUPPLIER_BASE,
  broker: SUPPLIER_BASE,
  carrier: SUPPLIER_BASE,
  legal: [...PARTNER_BASE, "penalties"],
  comex: SUPPLIER_BASE,
  // Cota o frete com as companhias marítimas, que não entram no portal
  // (dono, 28/12/2026).
  logistics: [...SUPPLIER_BASE, "freight", "freightTariff"],
  ocp: SUPPLIER_BASE,
};

/**
 * Diretorias: tudo o que não é só do administrador, menos os Manuais e
 * layouts, que são só do Marketing (dono, 30/12/2026).
 */
const DIRECTOR: readonly Screen[] = SCREENS.filter(
  (s) =>
    !ADMIN_ONLY.includes(s) &&
    !WELLMIX_BASE.includes(s) &&
    s !== "visualIdentity",
);

/**
 * Telas que cada função libera para o operador (além do básico). As telas
 * financeiras não entram em nenhuma: são só do administrador. A função
 * "financeiro" abre só o pedido, para validar e pagar o numerário
 * (docs/IMPORT_FLOW.md).
 */
export const FUNCTION_SCREENS: Record<WellmixFunction, readonly Screen[]> = {
  // TS - Trading Sales e Venda - Encomenda (dono, 16/11/2026;
  // docs/REQUEST_SCREENS.md): o Comprador abre só o TS; o Gerente de produto
  // (o "Gestor") e as diretorias (a "Liderança", pela lista DIRECTOR) abrem
  // as duas; as outras funções, só se o administrador marcar.
  buyer: [
    "booking",
    "requests",
    "requestTs",
    "quotes",
    "purchaseStrategy",
    // O Comprador cadastra (dono, 04/12/2026; corrige a decisão de
    // 01/12/2026, docs/PRODUCT_REGISTRATION.md, "Quem faz o quê").
    "productRegistration",
    "orders",
    "production",
    "sourcing",
    "reviews",
    "freight",
    "freightTariff",
    "containers",
    "parties",
    "agencyRates",
    "products",
    "history",
    "afterSales",
  ],
  // Assistente de compras: o mesmo do Analista (seção 18.3).
  purchasing_assistant: [
    "booking",
    "requests",
    "requestTs",
    "quotes",
    "purchaseStrategy",
    // O Comprador cadastra (dono, 04/12/2026; corrige a decisão de
    // 01/12/2026, docs/PRODUCT_REGISTRATION.md, "Quem faz o quê").
    "productRegistration",
    "orders",
    "production",
    "sourcing",
    "reviews",
    "freight",
    "freightTariff",
    "containers",
    "parties",
    "agencyRates",
    "products",
    "history",
    "afterSales",
  ],
  product_manager: [
    "booking",
    "requests",
    "requestTs",
    "requestSale",
    "quotes",
    "purchaseStrategy",
    // Sem o Cadastrar produto (dono, 01/12/2026): o GP trabalha o book até
    // ficar pronto; quem cadastra é o Cadastro. O GP do item abre a tela só
    // para consultar e responder na conversa (docs/PRODUCT_REGISTRATION.md).
    "orders",
    "sourcing",
    "reviews",
    "products",
    "lines",
    "explore",
    "marketing",
    "afterSales",
    "history",
  ],
  planner: [
    "booking",
    "requests",
    "quotes",
    "purchaseStrategy",
    "orders",
    "production",
    "containers",
    "freight",
    "freightTariff",
    "dashboards",
    "partnerActivity",
    "history",
  ],
  catalog: [
    // O Cadastro cadastra o produto do book para o Sankhya, sem editar nem
    // trabalhar os books (dono, 01/12/2026: saiu o "booking").
    "productRegistration",
    "orders",
    "sourcing",
    "reviews",
    "products",
    "lines",
    "parties",
    "agencyRates",
    "explore",
  ],
  // Só o pedido: validar e pagar o numerário (docs/IMPORT_FLOW.md); o resto do financeiro é do admin.
  finance: ["orders"],
  purchasing_director: DIRECTOR,
  executive_director: DIRECTOR,
  designer: ["orders", "products", "visualIdentity", "marketing", "explore"],
  // Comex interno: acompanha o container (rastreio diário) e o embarque.
  comex_internal: ["orders", "containers", "freight", "history"],
  // Vendas (dono, 15/11/2026; docs/PURCHASE_DEMAND.md): encomendas, ofertas,
  // amostras, venda, ordens de venda e reservas (tela Produtos) e pós-venda.
  // Carteira e atendimento ao cliente (docs/TRADE_COMERCIAL.md): Vendas
  // atende a carteira; o administrador libera para outras funções.
  sales: ["requests", "products", "afterSales", "portfolio"],
  // Qualidade do CD: o recebimento no pedido e os containers que chegam.
  quality: ["orders", "containers", "products"],
};

type Who = Pick<User, "role"> &
  Partial<Pick<User, "functions" | "screens" | "screenExceptions">>;

/** Grupos do menu, com todas as telas (a tela de acessos mostra as caixas assim). */
export const SCREEN_GROUPS: ReadonlyArray<{
  key: DictionaryKey;
  screens: readonly Screen[];
}> = [
  {
    key: "nav.group.home",
    screens: ["home", "tasks", "sla", "notifications", "messages"],
  },
  {
    key: "nav.group.orders",
    screens: [
      "booking",
      "requests",
      "requestTs",
      "requestSale",
      "quotes",
      "purchaseStrategy",
      "productRegistration",
      "orders",
      "production",
      "sourcing",
      "reviews",
      "freight",
      "freightTariff",
      "containers",
    ],
  },
  {
    key: "nav.group.registry",
    screens: [
      "parties",
      "products",
      "lines",
      "visualIdentity",
      "agencyRates",
      "explore",
    ],
  },
  {
    key: "nav.group.management",
    screens: [
      "dashboards",
      "partnerActivity",
      "partnerFinance",
      "finance",
      "payables",
      "penalties",
      "afterSales",
      // Carteira e atendimento (docs/TRADE_COMERCIAL.md).
      "portfolio",
      "marketing",
      "history",
      "account",
      "settings",
      "team",
      "audit",
    ],
  },
];

export const isScreen = (value: unknown): value is Screen =>
  typeof value === "string" && (SCREENS as readonly string[]).includes(value);

/** Só chaves de tela válidas (o banco pode ter lixo ou chave antiga). */
export const validScreens = (list: unknown): Screen[] =>
  Array.isArray(list) ? list.filter(isScreen) : [];

/**
 * Padrão das funções: o básico mais as telas de cada função marcada. As telas
 * de cada função vêm da configuração do administrador (Equipe → Funções e
 * acessos): a passada em `access` (outro login, calculado por quem chama), a
 * guardada nesta requisição para o login atual, ou o padrão do código.
 */
export function functionScreensFor(
  user: Who,
  access?: ResolvedAccess | null,
): Set<Screen> {
  const resolved = access ?? accessOf(user);
  // Telas do Início: as que as funções deixam marcadas (padrão: todas).
  const set = new Set<Screen>(
    resolved?.base !== undefined ? validScreens(resolved.base) : WELLMIX_BASE,
  );
  if (resolved) {
    for (const screen of validScreens(resolved.screens)) set.add(screen);
    return set;
  }
  for (const fn of user.functions ?? [])
    for (const screen of FUNCTION_SCREENS[fn as WellmixFunction] ?? [])
      set.add(screen);
  return set;
}

/** A tela de um link do menu (`orders/contract` → orders; menu-links.ts); nulo se não é link. */
const screenOfLinkKey = (key: unknown): Screen | null => {
  if (typeof key !== "string" || !key.includes("/")) return null;
  const screen = key.slice(0, key.indexOf("/"));
  return isScreen(screen) ? screen : null;
};

/**
 * Exceções gravadas no Personalizado (users.screenExceptions), só chaves
 * válidas; nulo sem elas. Desde 29/12/2026 a lista também guarda links do
 * menu (`orders/contract`): `linkScreens` são as telas dos links marcados à
 * mão, que abrem com eles. Quais links ficam fechados: menu-links.ts.
 */
export function screenExceptionsOf(
  user: Who,
): { added: Screen[]; removed: Screen[]; linkScreens: Screen[] } | null {
  const value = user.screenExceptions;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const added = validScreens((value as { added?: unknown }).added);
  const removed = validScreens((value as { removed?: unknown }).removed);
  const rawAdded = (value as { added?: unknown }).added;
  const linkScreens = Array.isArray(rawAdded)
    ? SCREENS.filter((s) => rawAdded.some((k) => screenOfLinkKey(k) === s))
    : [];
  // Tela nova segue a de origem no que a exceção decide (SCREEN_PARENT).
  const mentioned = [...added, ...removed];
  return {
    added: withInheritedScreens(added, mentioned),
    removed: withInheritedScreens(removed, mentioned),
    linkScreens,
  };
}

/** Lista antiga marcada uma a uma (users.screens), com as telas novas que seguem uma dela. */
export const legacyScreensOf = (user: Who): Screen[] | null =>
  Array.isArray(user.screens)
    ? withInheritedScreens(validScreens(user.screens))
    : null;

/**
 * O login está no Personalizado (em vez do padrão das funções)? Pelas
 * exceções (desde 14/11/2026) ou pela lista marcada uma a uma (antes).
 */
export const hasCustomScreens = (user: Who) =>
  isWellmix(user) &&
  !isAdmin(user) &&
  (screenExceptionsOf(user) !== null || Array.isArray(user.screens));

/**
 * Telas que o login abre (menu, ícones do cabeçalho, guarda das páginas e
 * Server Actions saem daqui). Admin: todas. Operador no Personalizado: o que
 * as funções liberam agora, com as exceções do administrador por cima (o que
 * ele marcou entra, o que desmarcou sai, inclusive no Início); mudar uma
 * função muda o resultado e a exceção continua. Lista antiga marcada uma a
 * uma (users.screens, de antes das exceções): ela mais o Início inteiro.
 * Senão, o padrão das funções. Cliente, fornecedor e parceiros: a lista do
 * papel.
 */
export function screensFor(
  user: Who,
  access?: ResolvedAccess | null,
): Set<Screen> {
  if (isAdmin(user)) return new Set(SCREENS);
  if (isWellmix(user)) {
    const exceptions = screenExceptionsOf(user);
    if (exceptions) {
      const set = functionScreensFor(user, access);
      exceptions.added.forEach((s) => set.add(s));
      exceptions.removed.forEach((s) => set.delete(s));
      exceptions.linkScreens.forEach((s) => set.add(s));
      return set;
    }
    const legacy = legacyScreensOf(user);
    if (legacy) return new Set<Screen>([...WELLMIX_BASE, ...legacy]);
    return functionScreensFor(user, access);
  }
  // Externo: o perfil configurado na Gestão de telas (guardado nesta
  // requisição) ou, sem ele, a lista de fábrica do papel.
  // Menos o que o master da empresa fechou para esta pessoa (dono,
  // 02/01/2027; docs/EQUIPE_ACESSOS.md, seção 15): nunca abre nada a mais.
  const resolved = access ?? accessOf(user);
  const set = new Set<Screen>(
    resolved?.external
      ? validScreens(resolved.external)
      : (ROLE_SCREENS[user.role as keyof typeof ROLE_SCREENS] ?? []),
  );
  for (const screen of closedByMaster(user)) set.delete(screen);
  return set;
}

/** Telas que o master fecha para alguém do time: todas, menos o Início. */
export const canMasterClose = (screen: Screen) => screen !== "home";

/** O que o master da empresa parceira fechou para este login. */
function closedByMaster(user: Who): Screen[] {
  const value = user.screenExceptions as { removed?: unknown } | null;
  return validScreens(value?.removed).filter(canMasterClose);
}

/** Telas que aparecem no menu: as que o login abre, menos as escondidas. */
export function menuScreensFor(user: Who): Set<Screen> {
  const has = screensFor(user);
  for (const screen of validScreens(accessOf(user)?.menuHidden ?? []))
    has.delete(screen);
  return has;
}

export const canOpen = (user: Who, screen: Screen) =>
  screensFor(user).has(screen);

/** Server Actions: recusa (forbidden) quem não abre a tela da ação. */
export function assertScreen(user: Who, screen: Screen) {
  if (!canOpen(user, screen)) throw new ForbiddenError();
}

/**
 * Telas de nova solicitação: a de Encomendas (`requests`) e as de TS e Venda
 * (docs/REQUEST_SCREENS.md). O formulário é o mesmo, e as consultas dele
 * (opções do pedido, contatos, RCA, histórico, previsão de preço, busca de
 * produto) valem para quem abre qualquer uma delas.
 */
export const NEW_REQUEST_SCREENS: readonly Screen[] = [
  "requests",
  "requestTs",
  "requestSale",
];

/** O login abre alguma tela de nova solicitação? */
export const canOpenNewRequest = (user: Who) => {
  const has = screensFor(user);
  return NEW_REQUEST_SCREENS.some((s) => has.has(s));
};

/** Ação usada em mais de uma tela (ex.: briefing na solicitação e em Embalagem): basta abrir uma delas. */
export function assertAnyScreen(user: Who, screens: readonly Screen[]) {
  const has = screensFor(user);
  if (!screens.some((s) => has.has(s))) throw new ForbiddenError();
}

/** Login da Wellmix que abre só o básico (sem função e sem tela marcada): aviso no início. */
export const hasNoFunction = (user: Who) =>
  isWellmix(user) &&
  !isAdmin(user) &&
  [...screensFor(user)].every((s) => WELLMIX_BASE.includes(s));

/** Endereço de cada tela (o primeiro prefixo dela em SCREEN_ROUTES). */
export function screenPath(screen: Screen): string {
  if (screen === "home") return "/app";
  return SCREEN_ROUTES.find(([, s]) => s === screen)?.[0] ?? "/app";
}

/**
 * Para onde vai quem não abre o Control Tower (tela do Início desmarcada na
 * função): a primeira tela do menu que o login abre, na ordem do menu. Nulo
 * se não abre nenhuma (o início mostra só a saudação).
 */
export function startPathFor(user: Who): string | null {
  const menu = menuScreensFor(user);
  const has = screensFor(user);
  const order = SCREEN_GROUPS.flatMap((g) => g.screens).filter(
    (s) => s !== "home",
  );
  const first =
    order.find((s) => menu.has(s)) ?? order.find((s) => has.has(s)) ?? null;
  return first ? screenPath(first) : null;
}
