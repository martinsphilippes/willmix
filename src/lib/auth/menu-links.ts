import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  FLOW_STEPS,
  overviewHref,
  stepHref,
  stepLabelKey,
  type FlowBlock,
} from "@/lib/flow";
import { accessOf, requestPathOf, type ResolvedAccess } from "./access-cache";
import type { ScreenExceptions } from "./screen-picker";
import {
  ADMIN_ONLY,
  SCREENS,
  SCREEN_LABEL,
  WELLMIX_BASE,
  functionScreensFor,
  legacyScreensOf,
  screenExceptionsOf,
  screensFor,
  type Screen,
} from "./screens";

/*
 * Telas e links do menu em Funções e acessos (dono, 23/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 17). Uma tela do controle de acesso (`Screen`)
 * abre vários links do menu (ex.: "orders" abre Pedidos, Contrato, Embalagem,
 * Artwork pronto…), e antes só dava para marcar a tela inteira. Aqui cada
 * link do menu é uma caixa, na ordem e com o nome do menu.
 *
 * O que se grava é o que foi desmarcado (`FunctionDef.linksOff`), por cima
 * das telas da função: link novo no menu nasce aberto para quem tem a tela
 * dele, e nada do que estava gravado muda. A tela fica com a função enquanto
 * algum link dela estiver marcado. O link desmarcado some do menu, das
 * Pendências e dos atalhos, e o endereço dele recusa (requireScreen). Módulo
 * puro: o navegador e o servidor usam a mesma lista. Desde 29/12/2026 o
 * Personalizado de cada pessoa (users.screenExceptions) usa as mesmas caixas.
 */

export interface MenuLink {
  /** Chave gravada em `linksOff`; tela com um link só usa a chave da tela. */
  key: string;
  screen: Screen;
  label: DictionaryKey;
  /** Endereços do link, com as subpáginas. */
  paths: readonly string[];
  /** Endereços que são do link só na própria página (sem as subpáginas). */
  exact?: readonly string[];
  note?: DictionaryKey;
  /** Só o administrador abre: aparece na lista, sem poder marcar. */
  locked?: boolean;
}

export interface MenuLinkGroup {
  key: string;
  label: DictionaryKey;
  links: readonly MenuLink[];
}

/** Tela com um link só no menu (ou fora dele): a caixa é a própria tela. */
const one = (screen: Screen, note?: DictionaryKey): MenuLink => ({
  key: screen,
  screen,
  label: SCREEN_LABEL[screen],
  paths: [],
  note:
    note ?? (ADMIN_ONLY.includes(screen) ? "fn.screens.adminOnly" : undefined),
});

const link = (
  key: string,
  screen: Screen,
  label: DictionaryKey,
  paths: string[],
  exact?: string[],
): MenuLink => ({
  key,
  screen,
  label,
  paths,
  exact,
  note: ADMIN_ONLY.includes(screen) ? "fn.screens.adminOnly" : undefined,
});

const adminOnly = (key: string, label: DictionaryKey): MenuLink => ({
  key,
  screen: "settings",
  label,
  paths: [],
  note: "fn.link.adminLocked",
  locked: true,
});

const overview = (block: FlowBlock, screen: Screen) =>
  link(
    `${screen}/overview`,
    screen,
    "flow.overview",
    [],
    [overviewHref(block)],
  );

/** Endereços a mais de um passo, além da tela dele. */
const STEP_MORE: Record<string, { paths?: string[]; exact?: string[] }> = {
  "order/orders": { paths: ["/app/orders/calendar"], exact: ["/app/orders"] },
  "order/art": { paths: ["/app/orders/agency-pool"] },
  "sales/sale": { paths: ["/app/sales-orders"] },
};

const step = (block: FlowBlock, key: string): MenuLink => {
  const found = FLOW_STEPS.find((s) => s.block === block && s.key === key);
  if (!found) throw new Error(`menu-links: passo ${block}/${key}`);
  const more = STEP_MORE[`${block}/${key}`];
  return link(
    `${found.screen}/${key}`,
    found.screen,
    stepLabelKey(found),
    [stepHref(found), ...(more?.paths ?? [])],
    more?.exact,
  );
};

/** Os passos de um bloco que abrem com a tela, na ordem do mapa. */
const steps = (block: FlowBlock, screen: Screen) =>
  FLOW_STEPS.filter(
    (s) => s.block === block && s.screen === screen && !s.badgeOnly,
  ).map((s) => step(block, s.key));

/** Na ordem do menu lateral (src/lib/nav.ts); o teste confere link a link. */
export const MENU_LINK_GROUPS: readonly MenuLinkGroup[] = [
  {
    key: "home",
    label: "nav.group.home",
    links: [one("home"), one("tasks"), one("messages"), one("notifications")],
  },
  {
    key: "newProduct",
    label: "nav.group.newProduct",
    links: [
      overview("new-product", "booking"),
      link("booking/books", "booking", "nav.entry.book", ["/app/booking"]),
      step("new-product", "replenishment"),
      link("requests/salesTs", "requests", "nav.salesTs", ["/app/sales-ts"]),
      step("new-product", "selection"),
      {
        ...one("purchaseStrategy"),
        label: "flow.step.new-product.strategy",
      },
      { ...one("quotes"), label: "nav.quotation" },
      {
        ...one("productRegistration"),
        label: "flow.step.new-product.registration",
      },
      one("requestTs", "fn.link.byButton"),
      one("requestSale", "fn.link.byButton"),
      one("sourcing", "fn.link.offMenu"),
    ],
  },
  {
    key: "order",
    label: "nav.group.order",
    links: [
      overview("order", "orders"),
      ...steps("order", "orders"),
      one("reviews", "fn.link.offMenu"),
    ],
  },
  {
    key: "production",
    label: "nav.production",
    links: [
      overview("production", "production"),
      ...steps("production", "production"),
    ],
  },
  {
    key: "delivery",
    label: "nav.group.arrival",
    links: [
      overview("delivery", "containers"),
      ...steps("delivery", "containers"),
      link("containers/containers", "containers", "nav.containers", [
        "/app/containers",
      ]),
      one("freight"),
      one("freightTariff"),
    ],
  },
  {
    key: "sales",
    label: "nav.group.sales",
    links: [
      // Só a lista: a página de uma encomenda também se abre pela Reposição
      // e pela Vendas TS.
      link(
        "requests/tradeSales",
        "requests",
        "nav.tradeSales",
        [],
        ["/app/requests"],
      ),
      step("sales", "sale"),
      step("sales", "stock"),
      step("sales", "samples"),
      step("sales", "offers"),
      one("afterSales", "fn.link.offMenu"),
    ],
  },
  {
    key: "finance",
    label: "nav.group.finance",
    links: [
      link("finance/finance", "finance", "nav.finance", ["/app/finance"]),
      one("payables"),
      link("finance/cashflow", "finance", "nav.cashflow", [
        "/app/dashboards/cashflow",
      ]),
      link("finance/commissions", "finance", "nav.commissions", [
        "/app/commissions",
      ]),
      one("penalties"),
      one("account", "fn.link.offMenu"),
    ],
  },
  {
    key: "panels",
    label: "nav.group.panels",
    links: [
      link("finance/owner", "finance", "nav.owner", ["/app/dashboards/owner"]),
      one("dashboards"),
      one("partnerActivity"),
      one("partnerFinance"),
      one("sla"),
      step("sales", "portfolio"),
      step("sales", "salesPanel"),
      step("sales", "tradePlan"),
      one("history", "fn.link.offMenu"),
      one("marketing", "fn.link.offMenu"),
    ],
  },
  {
    key: "registry",
    label: "nav.group.registry",
    links: [
      link("parties/customers", "parties", "nav.customers", ["/app/customers"]),
      adminOnly("admin/paymentConditions", "nav.paymentConditions"),
      link("products/products", "products", "nav.products", [
        "/app/products",
        "/app/supplier-sheets",
      ]),
      link("products/materials", "products", "nav.materials", [
        "/app/materials",
      ]),
      one("lines"),
      link("products/groups", "products", "nav.registryGroups", [
        "/app/registry/group",
      ]),
      link("products/lines", "products", "nav.registryLines", [
        "/app/registry/line",
      ]),
      link("products/layouts", "products", "nav.registryLayouts", [
        "/app/registry/layout",
      ]),
      one("explore"),
    ],
  },
  {
    key: "management",
    label: "nav.group.management",
    links: [
      one("settings"),
      adminOnly("admin/sankhya", "nav.sankhya"),
      one("team"),
      link("parties/partners", "parties", "nav.parties", [
        "/app/parties",
        "/app/suppliers",
      ]),
      one("audit"),
    ],
  },
];

export const MENU_LINKS: readonly MenuLink[] = MENU_LINK_GROUPS.flatMap(
  (g) => g.links,
);

/** Os links que se marcam um a um: os das telas com mais de um. */
export const SPLIT_LINKS: readonly MenuLink[] = MENU_LINKS.filter(
  (l) => !l.locked && l.key !== l.screen,
);
const SPLIT_SCREENS = new Set<Screen>(SPLIT_LINKS.map((l) => l.screen));

/** Os links do menu que a tela abre (vazio = a tela é o próprio link). */
export const linksOfScreen = (screen: Screen) =>
  SPLIT_LINKS.filter((l) => l.screen === screen);

/** Só chaves de link conhecidas (o banco pode ter chave antiga). */
export const validLinksOff = (value: unknown): string[] =>
  Array.isArray(value)
    ? SPLIT_LINKS.filter((l) => (value as unknown[]).includes(l.key)).map(
        (l) => l.key,
      )
    : [];

interface LinkDef {
  screens: readonly string[];
  baseOff: readonly string[];
  linksOff?: readonly string[];
}

/** As caixas marcadas de uma função: telas de um link só e links. */
export function linkMarksOf(def: LinkDef): string[] {
  const off = new Set(def.linksOff ?? []);
  const has = (s: Screen) =>
    WELLMIX_BASE.includes(s)
      ? !def.baseOff.includes(s)
      : def.screens.includes(s);
  return MENU_LINKS.filter(
    (l) => !l.locked && has(l.screen) && !off.has(l.key),
  ).map((l) => l.key);
}

/** O que as caixas marcadas gravam: as telas e os links desmarcados delas. */
export function splitMarks(marks: Iterable<string>): {
  screens: Screen[];
  linksOff: string[];
} {
  const on = new Set(marks);
  const opened = new Set(
    MENU_LINKS.filter((l) => !l.locked && on.has(l.key)).map((l) => l.screen),
  );
  return {
    screens: SCREENS.filter((s) => opened.has(s)),
    linksOff: SPLIT_LINKS.filter(
      (l) => opened.has(l.screen) && !on.has(l.key),
    ).map((l) => l.key),
  };
}

/**
 * Links fechados para quem tem as funções: o link só fecha se todas as
 * funções dele que têm a tela o desmarcaram (uma que abre basta, como nas
 * telas). Quem chama passa só as funções ativas.
 */
export function combineLinksOff(
  functions: readonly string[] | null | undefined,
  defs: ReadonlyArray<LinkDef & { key: string }>,
): string[] {
  const mine = defs.filter((d) => (functions ?? []).includes(d.key));
  return SPLIT_LINKS.filter((l) => {
    const holders = mine.filter((d) => d.screens.includes(l.screen));
    return (
      holders.length > 0 &&
      holders.every((d) => (d.linksOff ?? []).includes(l.key))
    );
  }).map((l) => l.key);
}

const under = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** O link do menu a que um endereço pertence (o mais específico); nulo sem link próprio. */
export function linkOfPath(href: string): MenuLink | null {
  const path = (href.split(/[?#]/)[0] ?? "").replace(/\/+$/, "");
  let best: { link: MenuLink; size: number } | null = null;
  const take = (l: MenuLink, size: number) => {
    if (!best || size > best.size) best = { link: l, size };
  };
  for (const l of SPLIT_LINKS) {
    for (const p of l.paths) if (under(path, p)) take(l, p.length);
    for (const p of l.exact ?? []) if (path === p) take(l, p.length);
  }
  return (best as { link: MenuLink } | null)?.link ?? null;
}

type Who = Parameters<typeof legacyScreensOf>[0];

/** As caixas que se marcam (as travadas são só para consulta). */
export const MARKABLE_LINKS: readonly MenuLink[] = MENU_LINKS.filter(
  (l) => !l.locked,
);

/** As caixas de uma tela: os links dela ou, com um link só, a própria tela. */
const marksOfScreen = (screen: Screen): string[] =>
  isSplitScreen(screen) ? linksOfScreen(screen).map((l) => l.key) : [screen];

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : [];

/**
 * As exceções do Personalizado caixa a caixa (dono, 29/12/2026): a tela
 * inteira gravada vale por todos os links dela, e o link marcado à mão vence
 * a tela desmarcada. Nulo sem exceções.
 */
export function markExceptionsOf(user: Who): ScreenExceptions | null {
  const screens = screenExceptionsOf(user);
  if (!screens) return null;
  const links = (raw: unknown) =>
    SPLIT_LINKS.map((l) => l.key).filter((k) => strings(raw).includes(k));
  const linksAdded = links(user.screenExceptions?.added);
  const linksRemoved = links(user.screenExceptions?.removed);
  const all = (whole: Screen[], own: string[], other: string[]) => [
    ...new Set([
      ...whole.flatMap(marksOfScreen).filter((k) => !other.includes(k)),
      ...own,
    ]),
  ];
  return {
    added: all(screens.added, linksAdded, linksRemoved),
    removed: all(screens.removed, linksRemoved, linksAdded),
  };
}

/**
 * O que o Personalizado grava a partir das caixas: a tela inteira quando
 * todos os links dela foram marcados à mão, ou quando não sobrou nenhum
 * aberto (a tela sai do login); senão, link a link. `inherited`: as caixas
 * que as funções liberam.
 */
export function packExceptions(
  marks: ScreenExceptions,
  inherited: ReadonlySet<string>,
): ScreenExceptions {
  const added: string[] = [];
  const removed: string[] = [];
  for (const screen of SCREENS) {
    const keys = marksOfScreen(screen);
    const on = keys.filter((k) => marks.added.includes(k));
    const off = keys.filter(
      (k) => marks.removed.includes(k) && !on.includes(k),
    );
    const open = keys.some(
      (k) => on.includes(k) || (inherited.has(k) && !off.includes(k)),
    );
    if (on.length === keys.length) added.push(screen);
    else {
      added.push(...on);
      if (off.length && !open) removed.push(screen);
      else removed.push(...off);
    }
  }
  return { added, removed };
}

/**
 * Links fechados de uma pessoa da equipe, nas telas que ela abre: os que as
 * funções desmarcaram, com o Personalizado por cima. `access`: o das funções
 * dela (sem ele, o desta requisição ou o padrão do código).
 */
export function personLinksOff(
  user: Who,
  access?: ResolvedAccess | null,
): readonly string[] {
  if (user.role !== "operator") return [];
  const fromFunctions = (access ?? accessOf(user))?.linksOff ?? [];
  const marks = markExceptionsOf(user);
  if (!marks)
    // Lista antiga marcada uma a uma: vale ela, não as funções.
    return legacyScreensOf(user) ? [] : fromFunctions;
  const screens = functionScreensFor(user, access);
  const opened = screensFor(user, access);
  return SPLIT_LINKS.filter((l) => {
    if (!opened.has(l.screen)) return false;
    if (marks.added.includes(l.key)) return false;
    if (marks.removed.includes(l.key)) return true;
    return !screens.has(l.screen) || fromFunctions.includes(l.key);
  }).map((l) => l.key);
}

/** Links fechados do login desta requisição (só a equipe tem). */
export const linksOffOf = (user: Who): readonly string[] =>
  personLinksOff(user);

/** O endereço é de um link que as funções do login desmarcaram? */
export function isLinkOff(user: Who, href: string): boolean {
  const off = linksOffOf(user);
  if (!off.length) return false;
  const found = linkOfPath(href);
  return !!found && off.includes(found.key);
}

/** A página desta requisição é de um link desmarcado? */
export function isRequestLinkOff(user: Who): boolean {
  const path = requestPathOf(user);
  return !!path && isLinkOff(user, path);
}

/** Esta tela tem os links marcados um a um? */
export const isSplitScreen = (screen: Screen) => SPLIT_SCREENS.has(screen);
