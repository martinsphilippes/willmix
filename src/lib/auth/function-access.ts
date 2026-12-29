import { ownsParty } from "@/lib/auth/profile-view";
import {
  FUNCTION_SCREENS,
  SCREEN_PARENT,
  SCREENS,
  WELLMIX_BASE,
  type Screen,
} from "@/lib/auth/screens";
import { combineLinksOff, validLinksOff } from "@/lib/auth/menu-links";
import { accessOf, type ResolvedAccess } from "@/lib/auth/access-cache";
import { combineFunctionScreens } from "@/lib/auth/screen-picker";
import { WELLMIX_FUNCTIONS, type WellmixFunction } from "@/lib/db/schema";
import { ForbiddenError } from "@/lib/auth/permissions";

/*
 * Funções da equipe e o que cada uma libera (docs/ACCESS.md, "Funções e
 * acessos"). Duas coisas por função:
 *
 * - Telas: o que o login abre (o que não abre nem aparece no menu; a página e
 *   as Server Actions recusam).
 * - Ações: o que pode fazer dentro das telas (aprovar um nível do pré-custo,
 *   liberar dumping, gerar pedido de compra, assinar o contrato...). Sem a
 *   ação, o botão some e o servidor recusa.
 *
 * O padrão de cada função vem do código (FUNCTION_SCREENS e o padrão das
 * ações abaixo, iguais ao comportamento de antes). O administrador muda em
 * Equipe → Funções e acessos; a configuração fica na tabela `settings`
 * (chave `teamFunctions`) e vale para as funções de fábrica e para as que ele
 * criar. O administrador faz tudo, sempre.
 */

/** Ações que dependem de função, agrupadas pela área em que aparecem. */
export const ACTION_GROUPS = [
  {
    key: "purchase",
    actions: [
      "supplierRequest.decide",
      "sampling.validate",
      "dumping.release",
      "approval.planner",
      "approval.purchasing_director",
      "approval.executive_director",
      "purchaseOrder.generate",
      "purchaseOrder.salesNotice",
      // Compra por demanda (dono, 15/11/2026; docs/PURCHASE_DEMAND.md):
      // lançar a encomenda em nome do cliente (B14) e abrir a reposição (B10).
      "demand.createForCustomer",
      "replenishment.open",
      // Estratégia de compra (mapa B10?): o Comprador e a Diretoria de
      // compras escolhem e enviam; a Diretoria aprova.
      "purchaseStrategy.choose",
      "purchaseStrategy.approve",
      // Pre-order de compra (mapa B13): o Comprador decide com quem seguir e
      // confirma os pedidos (sem aprovação; dono, 23/12/2026).
      "purchaseQuote.choose",
      // Ficha técnica do fornecedor (dono, 20/11/2026): o Cadastro confere a
      // correção que ele mandou na cotação.
      "supplierSheet.review",
      // Catálogo de materiais (dono, 21/11/2026): o Cadastro mantém a lista
      // que o fornecedor escolhe na ficha técnica da cotação.
      "materials.manage",
      // Books (dono, 23/11/2026; docs/BOOKING.md, "Travar books"): ver todos
      // os books, com quem está cada um, e liberar a trava de qualquer pessoa.
      "booking.supervise",
      // Cadastrar produto (dono, 23/12/2026; docs/EQUIPE_ACESSOS.md, seção
      // 18): iniciar o cadastro da Pre-order, gravar e cadastrar.
      "product.register",
    ],
  },
  {
    key: "order",
    actions: [
      "art.validate",
      "art.design",
      "contract.sign",
      "order.cancel",
      "realMedia.approve",
      // Atos que toda a equipe com a tela fazia e ganharam a ação própria
      // (dono, 23/12/2026; docs/EQUIPE_ACESSOS.md, seção 18).
      "inspection.validate",
      "agencyExtension.decide",
      "freightBooking.manage",
      // Aprovações do mapa no fim dos marcos (dono, 14/11/2026;
      // docs/MILESTONES.md).
      "approve.productManager",
      "approve.buyer",
      "approve.planner",
      "approve.purchasingDirector",
    ],
  },
  {
    key: "logistics",
    actions: [
      "numerario.manage",
      "receiving.follow",
      "container.tracking",
      "receiving.quality",
    ],
  },
  {
    key: "money",
    // Gravar a venda ao cliente por pedido e por produto (dono, 14/11/2026;
    // docs/ORDER_SALE.md). Ver o preço de compra (dono, 15/11/2026;
    // docs/LINHA_DE_VISAO.md, seção 7).
    actions: ["purchasePrice.view", "values.view", "sale.record"],
  },
  {
    key: "sales",
    // Carteira e trade (dono, 18/11/2026; docs/TRADE_COMERCIAL.md): grupos
    // econômicos, responsável pela carteira e atividades de trade.
    actions: ["trade.manage"],
  },
] as const;

export type ActionKey = (typeof ACTION_GROUPS)[number]["actions"][number];
export const ACTION_KEYS: readonly ActionKey[] = ACTION_GROUPS.flatMap(
  (g) => g.actions as readonly ActionKey[],
);
/**
 * Ações novas que nascem com quem já abria a tela (dono, 23/12/2026): na
 * função gravada antes delas, vale a tela que ela tem gravada, e não o
 * padrão do código. Assim ninguém ganha nem perde nada até o administrador
 * salvar a função.
 */
export const ACTION_FROM_SCREEN: Partial<Record<ActionKey, Screen>> = {
  "inspection.validate": "orders",
  "agencyExtension.decide": "orders",
  "freightBooking.manage": "production",
};

/** Funções de fábrica que têm a tela (para o padrão das ações = quem já fazia). */
const withScreen = (...screens: Screen[]): WellmixFunction[] =>
  WELLMIX_FUNCTIONS.filter((f) =>
    screens.every((s) => FUNCTION_SCREENS[f].includes(s)),
  );

/**
 * Quem faz cada ação por padrão: o mesmo de antes desta configuração.
 * Calculado na hora (e não no topo do módulo) para não depender da ordem de
 * carga entre screens.ts e este arquivo.
 */
function defaultHolders(action: ActionKey): readonly WellmixFunction[] {
  switch (action) {
    case "approval.planner":
      return ["planner"];
    case "approval.purchasing_director":
      return ["purchasing_director"];
    case "approval.executive_director":
      return ["executive_director"];
    case "dumping.release":
      return ["product_manager", "buyer"];
    case "numerario.manage":
      return ["finance"];
    case "art.design":
      return ["designer"];
    // Fotos e vídeos reais da agência na China: o marketing aprova, troca
    // as fotos do catálogo e ativa a venda (mapa R5/R16; dono, 14/11/2026).
    case "realMedia.approve":
      return ["designer"];
    // Conferência da qualidade no CD (mapa E19; dono, 14/11/2026).
    case "receiving.quality":
      return ["quality"];
    case "receiving.follow":
      return ["buyer"];
    // Rastreio diário do container (mapa R19; dono, 13/11/2026).
    case "container.tracking":
      return ["comex_internal"];
    // Vendas fica sabendo do que vem (mapa, P2 → V1): quem cuida do pós-venda
    // e da recompra. O administrador muda em Equipe → Funções e acessos.
    case "purchaseOrder.salesNotice":
      return withScreen("afterSales");
    // Quem abria a tela fazia: o padrão não tira nada de ninguém.
    case "supplierRequest.decide":
    case "sampling.validate":
      return withScreen("quotes");
    case "purchaseOrder.generate":
      return withScreen("quotes", "orders");
    // Encomenda em nome do cliente (mapa B14): Vendas e quem já abria a tela
    // de solicitações (o padrão não tira nada de ninguém).
    case "demand.createForCustomer":
      return ["sales", ...withScreen("requests").filter((f) => f !== "sales")];
    // Reposição aberta à mão (mapa B10): o Planner.
    case "replenishment.open":
      return ["planner"];
    // A Diretoria de compras também envia (dono, 29/12/2026).
    case "purchaseStrategy.choose":
      return ["buyer", "purchasing_director"];
    case "purchaseStrategy.approve":
      return ["purchasing_director"];
    case "purchaseQuote.choose":
      return ["buyer"];
    // Ficha técnica do fornecedor (dono, 20/11/2026): o Cadastro, a mesma
    // função que completa a ficha mestre e valida o NCM.
    case "supplierSheet.review":
      return ["catalog"];
    // Catálogo de materiais (dono, 21/11/2026): também o Cadastro.
    case "materials.manage":
      return ["catalog"];
    // Supervisionar os books (dono, 23/11/2026): "o administrador ou gerente
    // de compras". De fábrica, a Diretoria de compras; o administrador
    // libera para o cargo de gerente em Funções e acessos.
    case "booking.supervise":
      return ["purchasing_director"];
    case "inspection.validate":
    case "agencyExtension.decide":
      return withScreen("orders");
    case "freightBooking.manage":
      return withScreen("production");
    // Quem já podia iniciar o cadastro da Pre-order (dono, 16/12/2026).
    case "product.register":
      return ["buyer"];
    // Assinar o contrato pela Wellmix: só as diretorias (decisão do dono,
    // 13/11/2026; mapa do processo, P11: a Diretoria de compras aprova). O
    // administrador muda em Equipe → Funções e acessos.
    case "contract.sign":
      return ["purchasing_director", "executive_director"];
    // Validar a arte: no mapa (P5?) quem aprova é o Marketing (dono,
    // 14/11/2026). Em produção as funções já têm as ações gravadas (Equipe →
    // Funções e acessos), e a troca é feita lá; o padrão do código fica o
    // de antes (quem abre Pedidos).
    case "art.validate":
      return withScreen("orders");
    // Aprovações do mapa no fim dos marcos (dono, 14/11/2026).
    case "approve.productManager":
      return ["product_manager"];
    case "approve.buyer":
      return ["buyer"];
    case "approve.planner":
      return ["planner"];
    case "approve.purchasingDirector":
      return ["purchasing_director"];
    // Preço de compra (dono, 15/11/2026; docs/LINHA_DE_VISAO.md): quem
    // compra e negocia, o Planejamento (decide a solicitação ao fornecedor e
    // gera o pedido de compra; dono, 15/11/2026), as diretorias e o
    // Financeiro (paga o fornecedor e confere a invoice). O administrador
    // muda em Funções e acessos.
    case "purchasePrice.view":
      return [
        "buyer",
        "product_manager",
        "planner",
        "purchasing_director",
        "executive_director",
        "finance",
      ];
    // Só o administrador, como antes. A venda ao cliente (dono, 14/11/2026):
    // só o administrador por padrão; ele libera em Funções e acessos.
    case "order.cancel":
    case "values.view":
    case "sale.record":
    // Gerir carteira e trade (dono, 18/11/2026; docs/TRADE_COMERCIAL.md): só
    // o administrador por padrão; ele libera, por exemplo, para a
    // coordenadora de trade.
    case "trade.manage":
      return [];
  }
}

export function defaultActionsFor(fn: WellmixFunction): ActionKey[] {
  // Assistente de compras: as ações do Analista de compras (seção 18.3).
  const key = fn === "purchasing_assistant" ? "buyer" : fn;
  return ACTION_KEYS.filter((a) => defaultHolders(a).includes(key));
}

/** Uma função: de fábrica (as 8 do código) ou criada pelo administrador. */
export interface FunctionDef {
  key: string;
  /** Nome dado pelo administrador; nulo = o nome de fábrica (traduzido). */
  name: string | null;
  builtin: boolean;
  screens: Screen[];
  actions: ActionKey[];
  /**
   * Telas do Início (WELLMIX_BASE) que o administrador desmarcou nesta
   * função. Vazio (o padrão) = a função abre todas, como antes.
   */
  baseOff: Screen[];
  /**
   * Links do menu desmarcados dentro das telas da função (dono, 23/12/2026;
   * src/lib/auth/menu-links.ts). Vazio = a tela abre todos os links dela.
   */
  linksOff?: string[];
  /** De fábrica sem acesso próprio gravado: copia o desta função. */
  follows?: WellmixFunction;
  /** Desativada: some das listas e não libera nada (só as criadas). */
  archived: boolean;
}

/** O que fica gravado em `settings.teamFunctions`. */
export interface StoredFunctions {
  functions: Array<{
    key: string;
    name?: string | null;
    screens?: unknown;
    actions?: unknown;
    /**
     * Ações que existiam quando a função foi gravada. Ação nova depois disso
     * vale pelo padrão do código até o administrador salvar a função de novo
     * (sem a lista: as ações de antes de 15/11/2026, `LEGACY_ACTIONS`).
     */
    knownActions?: unknown;
    /**
     * Telas que existiam quando a função foi gravada. Tela nova depois disso
     * vale pelo padrão do código (FUNCTION_SCREENS) até o administrador salvar
     * a função de novo (sem a lista: as telas de antes de 16/11/2026,
     * `LEGACY_SCREENS`).
     */
    knownScreens?: unknown;
    baseOff?: unknown;
    linksOff?: unknown;
    archived?: boolean;
  }>;
}

/**
 * Telas que existiam antes da lista `knownScreens` (16/11/2026). As funções
 * gravadas antes dela recebem as telas novas pelo padrão do código: TS -
 * Trading Sales e Venda - Encomenda (docs/REQUEST_SCREENS.md) chegam ao
 * Comprador, ao Gerente de produto e às diretorias sem mexer no que o
 * administrador já marcou.
 */
export const LEGACY_SCREENS: readonly string[] = [
  "home",
  "tasks",
  "sla",
  "notifications",
  "messages",
  "booking",
  "requests",
  "quotes",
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
  "explore",
  "import",
  "dashboards",
  "finance",
  "payables",
  "penalties",
  "afterSales",
  "marketing",
  "history",
  "account",
  "settings",
  "team",
  "audit",
];

/**
 * Ações que existiam antes da lista `knownActions` (15/11/2026). Funções
 * gravadas antes dela recebem as ações novas pelo padrão do código.
 */
export const LEGACY_ACTIONS: readonly string[] = [
  "supplierRequest.decide",
  "sampling.validate",
  "dumping.release",
  "approval.planner",
  "approval.purchasing_director",
  "approval.executive_director",
  "purchaseOrder.generate",
  "purchaseOrder.salesNotice",
  "art.validate",
  "art.design",
  "contract.sign",
  "order.cancel",
  "realMedia.approve",
  "approve.productManager",
  "approve.buyer",
  "approve.planner",
  "approve.purchasingDirector",
  "numerario.manage",
  "receiving.follow",
  "container.tracking",
  "receiving.quality",
  "values.view",
  "sale.record",
];

/** Ações gravadas mais as novas (que a função ainda não conhecia) pelo padrão. */
function storedActions(
  key: WellmixFunction,
  actions: unknown,
  known: unknown,
  screens: readonly Screen[],
): ActionKey[] {
  const knownList = Array.isArray(known)
    ? (known as unknown[]).filter((a): a is string => typeof a === "string")
    : LEGACY_ACTIONS;
  const saved = validActions(actions);
  const defaults = defaultActionsFor(key);
  return ACTION_KEYS.filter(
    (a) =>
      saved.includes(a) ||
      (!knownList.includes(a) &&
        (ACTION_FROM_SCREEN[a]
          ? screens.includes(ACTION_FROM_SCREEN[a])
          : defaults.includes(a))),
  );
}

/** Telas gravadas mais as novas (que a função ainda não conhecia) pelo padrão. */
function storedScreens(
  key: WellmixFunction,
  screens: unknown,
  known: unknown,
): Screen[] {
  const knownList = Array.isArray(known)
    ? (known as unknown[]).filter((s): s is string => typeof s === "string")
    : LEGACY_SCREENS;
  const saved = validScreens(screens);
  const fresh = FUNCTION_SCREENS[key].filter(
    (s) => !knownList.includes(s) && !saved.includes(s),
  );
  return inheritUnknown(
    SCREENS.filter((s) => saved.includes(s) || fresh.includes(s)),
    knownList,
  );
}

/**
 * Tela nova que segue outra (SCREEN_PARENT, ex.: a Estratégia de Compra
 * segue as cotações): enquanto a função não sabe dela, vale o que a função
 * tem na tela de origem, e não o padrão do código. Assim ninguém ganha nem
 * perde acesso quando uma página passa a ter tela própria.
 */
function inheritUnknown(list: Screen[], known: readonly string[]): Screen[] {
  return SCREENS.filter((s) => {
    const parent = SCREEN_PARENT[s];
    if (parent && !known.includes(s)) return list.includes(parent);
    return list.includes(s);
  });
}

const knownOf = (known: unknown): readonly string[] =>
  Array.isArray(known)
    ? (known as unknown[]).filter((s): s is string => typeof s === "string")
    : LEGACY_SCREENS;

/** Chave de função criada: "fn_" e o nome sem acento, em minúsculas. */
export const CUSTOM_PREFIX = "fn_";
export const isCustomFunctionKey = (key: string) =>
  key.startsWith(CUSTOM_PREFIX) && /^fn_[a-z0-9_]{1,40}$/.test(key);

export function customFunctionKey(name: string, taken: string[]): string {
  const slug =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "funcao";
  let key = `${CUSTOM_PREFIX}${slug}`;
  for (let n = 2; taken.includes(key); n++)
    key = `${CUSTOM_PREFIX}${slug}_${n}`;
  return key;
}

const validScreens = (v: unknown): Screen[] =>
  Array.isArray(v) ? SCREENS.filter((s) => (v as unknown[]).includes(s)) : [];
/** Só telas do Início (o resto da lista gravada é ignorado). */
const validBaseOff = (v: unknown): Screen[] =>
  validScreens(v).filter((s) => WELLMIX_BASE.includes(s));
const validActions = (v: unknown): ActionKey[] =>
  Array.isArray(v)
    ? ACTION_KEYS.filter((a) => (v as unknown[]).includes(a))
    : [];

/**
 * As funções em uso: as 8 de fábrica (com o que o administrador mudou, ou o
 * padrão do código) e as criadas, nessa ordem. Valor gravado inválido vira o
 * padrão (nunca derruba a tela).
 */
export function resolveFunctions(stored: unknown): FunctionDef[] {
  const list =
    stored &&
    typeof stored === "object" &&
    Array.isArray((stored as StoredFunctions).functions)
      ? (stored as StoredFunctions).functions.filter(
          (f) => f && typeof f.key === "string",
        )
      : [];
  const saved = new Map(list.map((f) => [f.key, f]));
  const builtins = WELLMIX_FUNCTIONS.map((key): FunctionDef => {
    const s = saved.get(key);
    const screens =
      s?.screens !== undefined
        ? storedScreens(key, s.screens, s.knownScreens)
        : [...FUNCTION_SCREENS[key]];
    return {
      key,
      name: typeof s?.name === "string" && s.name.trim() ? s.name.trim() : null,
      builtin: true,
      screens,
      actions:
        s?.actions !== undefined
          ? storedActions(key, s.actions, s.knownActions, screens)
          : defaultActionsFor(key),
      baseOff: validBaseOff(s?.baseOff),
      linksOff: validLinksOff(s?.linksOff),
      archived: false,
    };
  });
  // Assistente de compras sem acesso próprio gravado: o mesmo do Analista
  // de compras, também o que o administrador mudou nele (seção 18.3).
  if (!saved.has("purchasing_assistant")) {
    const analyst = builtins.find((d) => d.key === "buyer");
    const assistant = builtins.find((d) => d.key === "purchasing_assistant");
    if (analyst && assistant)
      Object.assign(assistant, {
        screens: [...analyst.screens],
        actions: [...analyst.actions],
        baseOff: [...analyst.baseOff],
        linksOff: [...(analyst.linksOff ?? [])],
        follows: "buyer",
      });
  }
  const custom = list
    .filter((f) => isCustomFunctionKey(f.key))
    .map((f): FunctionDef => {
      const screens = inheritUnknown(
        validScreens(f.screens),
        knownOf(f.knownScreens),
      );
      const known = Array.isArray(f.knownActions)
        ? (f.knownActions as unknown[])
        : LEGACY_ACTIONS;
      const saved = validActions(f.actions);
      return {
        key: f.key,
        name:
          typeof f.name === "string" && f.name.trim() ? f.name.trim() : f.key,
        builtin: false,
        screens,
        actions: ACTION_KEYS.filter(
          (a) =>
            saved.includes(a) ||
            (!known.includes(a) &&
              !!ACTION_FROM_SCREEN[a] &&
              screens.includes(ACTION_FROM_SCREEN[a])),
        ),
        baseOff: validBaseOff(f.baseOff),
        linksOff: validLinksOff(f.linksOff),
        archived: !!f.archived,
      };
    });
  return [...builtins, ...custom];
}

/**
 * Telas e ações que as funções marcadas liberam (desativadas e desconhecidas
 * não contam). Telas do Início (`base`): a união das que cada função deixa
 * marcadas; sem nenhuma função ativa, todas (o acesso de sempre).
 */
export function accessFromFunctions(
  functions: readonly string[] | null | undefined,
  defs: FunctionDef[],
): ResolvedAccess {
  const active = defs.filter((d) => !d.archived);
  // Telas e Início: a mesma regra que o card de Editar acessos usa na hora.
  const { screens, base } = combineFunctionScreens(
    functions,
    active,
    WELLMIX_BASE,
  );
  const actions = new Set<string>();
  for (const key of functions ?? [])
    active.find((d) => d.key === key)?.actions.forEach((a) => actions.add(a));
  const linksOff = combineLinksOff(functions, active);
  return {
    screens,
    actions: [...actions],
    base,
    ...(linksOff.length ? { linksOff } : {}),
  };
}

type Who = {
  role: string;
  functions?: readonly string[] | null;
};

const isWellmixRole = (role: string) => role === "admin" || role === "operator";

/**
 * O login pode fazer a ação? Admin: sempre. Operador: alguma função dele a
 * libera (com a configuração passada; senão a guardada nesta requisição;
 * senão o padrão do código). Cliente, fornecedor e parceiros: não.
 */
export function can(
  user: Who,
  action: ActionKey,
  defs?: FunctionDef[],
): boolean {
  if (user.role === "admin") return true;
  if (!isWellmixRole(user.role)) return false;
  const access = defs
    ? accessFromFunctions(user.functions, defs)
    : (accessOf(user) ??
      accessFromFunctions(user.functions, resolveFunctions(null)));
  return access.actions.includes(action);
}

/**
 * Ver valores (venda, recebido, custo, margem) nas listas, exportações e na
 * Control Tower: quem tem a permissão "Ver valores e margem" (o
 * administrador sempre). Abrir a tela Financeiro não concede a ação (dono,
 * 14/11/2026: a tela controla a abertura; a ação, a execução). Registrar e
 * confirmar pagamentos continua sendo da tela Financeiro.
 */
export function canSeeMoney(user: Who): boolean {
  return can(user, "values.view");
}

/**
 * Ver o preço de compra (o que a Wellmix paga ao fornecedor: Book,
 * negociação, pedido, ficha de compra e cadastro do produto) na Wellmix: quem
 * tem "Ver preço de compra" ou "Ver valores e margem" (o administrador
 * sempre). Dono, 15/11/2026 (docs/LINHA_DE_VISAO.md, seção 7). Fora da
 * Wellmix, só pelo contexto (`canSeeOrderPurchasePrice`).
 */
export function canSeePurchasePrice(user: Who): boolean {
  return can(user, "purchasePrice.view") || can(user, "values.view");
}

/**
 * Preço de compra de um pedido: a Wellmix pela permissão; o fornecedor do
 * pedido (é o preço dele) e o despachante do pedido (declara o valor na
 * importação). A certificadora, o cliente e os outros parceiros nunca.
 */
export function canSeeOrderPurchasePrice(
  user: Who & { partyId?: string | null },
  order: { supplierId?: string | null; brokerId?: string | null },
): boolean {
  if (canSeePurchasePrice(user)) return true;
  if (!user.partyId) return false;
  if (user.role === "supplier") return ownsParty(user, order.supplierId);
  if (user.role === "broker") return ownsParty(user, order.brokerId);
  return false;
}

/** Server Actions e serviços: recusa (forbidden) quem não tem a ação. */
export function assertCan(user: Who, action: ActionKey) {
  if (!can(user, action)) throw new ForbiddenError();
}

/**
 * Logins da Wellmix cujas funções marcadas liberam a ação (o admin entra só
 * se tiver a função; quem chama usa os admins como reserva quando ninguém
 * tem). É a mesma regra de antes ("quem tem a função"), agora pela ação.
 */
export function holdersOf<U extends Who>(
  users: U[],
  action: ActionKey,
  defs: FunctionDef[],
): U[] {
  return users.filter(
    (u) =>
      isWellmixRole(u.role) &&
      accessFromFunctions(u.functions, defs).actions.includes(action),
  );
}

/**
 * Descrição de uma função de fábrica (o que ela faz no processo), traduzida.
 * Sem o texto no dicionário (função nova sem descrição), nada: a tela não
 * mostra a chave crua.
 */
export function functionDescription(
  key: string,
  translate: (key: string) => string,
): string | null {
  if (!(WELLMIX_FUNCTIONS as readonly string[]).includes(key)) return null;
  const text = translate(`function.desc.${key}`);
  return text && text !== `function.desc.${key}` ? text : null;
}

/** Nome da função para mostrar: o dado pelo administrador, ou o de fábrica traduzido. */
export function functionLabel(
  key: string,
  defs: FunctionDef[],
  translate: (key: string) => string,
): string {
  const def = defs.find((d) => d.key === key);
  if (def?.name) return def.name;
  if ((WELLMIX_FUNCTIONS as readonly string[]).includes(key))
    return translate(`function.${key}`);
  return key;
}
