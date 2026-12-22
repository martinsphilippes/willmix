/*
 * Equipe Externa (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md): a lista de
 * parceiros (Nome | Tipo | Situação | Login de Acesso | País | E-mail) com um
 * filtro de opções no Tipo, na Situação, no Login de Acesso e no País e a
 * busca em toda a tabela. Os filtros de texto do Nome e do E-mail saíram
 * (dono, 21/12/2026, padrão P3: uma busca só por tela): a busca acha pelo
 * nome e pelo e-mail, e os endereços antigos `?name=` e `?email=` viram a
 * busca. Os filtros e a busca
 * valem antes da paginação, no servidor, para a lista inteira (milhares de
 * fornecedores). Regras puras, sem banco: a página monta as linhas e chama
 * daqui.
 */

/** Filtros de coluna, na ordem das colunas (o nome é o parâmetro no endereço). */
export const PARTNER_FILTERS = ["type", "status", "logins", "country"] as const;
export type PartnerFilterKey = (typeof PARTNER_FILTERS)[number];

export type PartnerFilters = Record<PartnerFilterKey, string> & {
  /** Busca em toda a tabela (as seis colunas e, para o administrador, os logins). */
  q: string;
};

/*
 * Abas por tipo (dono, 03/12/2026; docs/EQUIPE_ACESSOS.md, "Abas por tipo"):
 * no lugar do seletor de tipo, Todos | Fornecedor | Trading | Factory |
 * Outros (e Transportadora, 07/12/2026). Os primeiros tipos são os do Sankhya (a tabela fica igual a
 * ele); Outros junta os demais (despachante, agência, GP,
 * tipos criados no painel), e só nela o seletor escolhe um tipo. A aba é o
 * mesmo parâmetro `type` de antes: `type=supplier|trading|factory` abre a
 * aba do tipo, `type=others` abre Outros e um tipo de Outros (`type=broker`)
 * abre Outros com o tipo escolhido.
 */

/** Abas de tipo, na ordem da tela ("" = Todos). */
export const PARTNER_TYPE_TABS = [
  "",
  "supplier",
  "trading",
  "factory",
  "carrier",
  "others",
] as const;
export type PartnerTypeTab = (typeof PARTNER_TYPE_TABS)[number];

/** Valor do filtro de tipo que abre a aba Outros com todos os tipos dela. */
export const OTHER_TYPES = "others";

/**
 * Tipos do Sankhya, cada um com a sua aba. Transportadora (dono, 07/12/2026):
 * o parceiro com `TRANSPORTADORA = S` no Sankhya tem a aba dele, separado
 * dos Fornecedores como Trading e Factory.
 */
const SANKHYA_TABS: readonly string[] = [
  "supplier",
  "trading",
  "factory",
  "carrier",
];

/** A aba de um tipo de cadastro (o valor do filtro de tipo). */
export const partnerTypeTab = (typeValue: string): PartnerTypeTab =>
  !typeValue
    ? ""
    : SANKHYA_TABS.includes(typeValue)
      ? (typeValue as PartnerTypeTab)
      : "others";

/** O tipo do filtro é uma aba (não um tipo escolhido dentro de Outros). */
export const isTabType = (type: string) =>
  (PARTNER_TYPE_TABS as readonly string[]).includes(type);

/** Valor do filtro de País para o cadastro sem país. */
export const NO_COUNTRY = "-";

/** Situação do cadastro: o filtro aceita só estes valores. */
export const PARTNER_STATUSES = ["active", "inactive"] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export interface PartnerRow<P = unknown> {
  party: P;
  id: string;
  name: string;
  /** Tipo como o filtro guarda (supplier, trading, partner:chave…). */
  typeValue: string;
  /** Tipo como a tela mostra, no idioma do login. */
  typeLabel: string;
  active: boolean;
  /** Logins ativos ligados ao cadastro. */
  logins: number;
  /** Logins desativados ligados ao cadastro. */
  inactiveLogins: number;
  /** País como está no cadastro ("" sem país). */
  country: string;
  /** E-mail do cadastro ("" sem e-mail). */
  email: string;
  /** Identificadores dos logins (e-mail ou usuário): só a busca do administrador. */
  loginIds: string[];
}

const MAX = 120;

/** Filtros do endereço, limpos (texto com no máximo 120 caracteres). */
export function parsePartnerFilters(
  sp: Record<string, string | string[] | undefined>,
): PartnerFilters {
  const one = (key: string) => {
    const value = sp[key];
    return typeof value === "string" ? value.trim().slice(0, MAX) : "";
  };
  const status = one("status");
  const logins = one("logins");
  return {
    // Os antigos filtros do Nome e do E-mail valem como a busca.
    q: one("q") || one("name") || one("email"),
    type: one("type"),
    status: (PARTNER_STATUSES as readonly string[]).includes(status)
      ? status
      : "",
    // Quantidade de logins ativos: "0" (sem login), "1", "2"...
    logins: /^\d{1,4}$/.test(logins) ? String(Number(logins)) : "",
    country: one("country"),
  };
}

/** Quantos filtros de coluna e de busca estão em uso. */
export function activeFilterCount(filters: PartnerFilters): number {
  // A aba de tipo não é filtro (Limpar filtros fica na aba).
  return (
    PARTNER_FILTERS.filter(
      (key) =>
        filters[key] !== "" && !(key === "type" && isTabType(filters.type)),
    ).length + (filters.q ? 1 : 0)
  );
}

/** Aplica os filtros de coluna (a busca em toda a tabela fica com a serverTable). */
export function applyPartnerFilters<P>(
  rows: readonly PartnerRow<P>[],
  filters: PartnerFilters,
): PartnerRow<P>[] {
  return rows.filter((row) => {
    if (filters.type === OTHER_TYPES) {
      if (partnerTypeTab(row.typeValue) !== "others") return false;
    } else if (filters.type && row.typeValue !== filters.type) return false;
    if (filters.status === "active" && !row.active) return false;
    if (filters.status === "inactive" && row.active) return false;
    if (filters.logins && String(row.logins) !== filters.logins) return false;
    if (filters.country) {
      if (filters.country === NO_COUNTRY) {
        if (row.country) return false;
      } else if (row.country !== filters.country) return false;
    }
    return true;
  });
}

/**
 * Opções dos filtros de lista, tiradas dos dados (o que existe na lista, não
 * um catálogo fixo): situações, quantidades de logins e países.
 */
export function partnerFilterOptions<P>(rows: readonly PartnerRow<P>[]): {
  statuses: PartnerStatus[];
  logins: number[];
  countries: string[];
  /** Há cadastro sem país (opção "—"). */
  noCountry: boolean;
} {
  const statuses = new Set<PartnerStatus>();
  const logins = new Set<number>();
  const countries = new Set<string>();
  let noCountry = false;
  for (const row of rows) {
    statuses.add(row.active ? "active" : "inactive");
    logins.add(row.logins);
    if (row.country) countries.add(row.country);
    else noCountry = true;
  }
  return {
    statuses: PARTNER_STATUSES.filter((s) => statuses.has(s)),
    logins: [...logins].sort((a, b) => a - b),
    countries: [...countries].sort((a, b) =>
      a.localeCompare(b, "pt", { sensitivity: "base" }),
    ),
    noCountry,
  };
}

/** Quantos cadastros há em cada aba de tipo ("" = Todos). */
export function partnerTabCounts<P>(
  rows: readonly PartnerRow<P>[],
): Record<PartnerTypeTab, number> {
  const counts: Record<PartnerTypeTab, number> = {
    "": rows.length,
    supplier: 0,
    trading: 0,
    factory: 0,
    carrier: 0,
    others: 0,
  };
  for (const row of rows) {
    const tab = partnerTypeTab(row.typeValue);
    if (tab) counts[tab] += 1;
  }
  return counts;
}

/**
 * Endereço da lista com os filtros de agora e o que mudar (ordem, página,
 * painel aberto). Valor vazio ou nulo sai do endereço.
 */
export function partnerListHref(
  filters: PartnerFilters,
  patch: Partial<
    Record<"sort" | "page" | "panel" | "party", string | null>
  > = {},
  base = "/app/parties",
): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  for (const key of PARTNER_FILTERS)
    if (filters[key]) params.set(key, filters[key]);
  for (const [key, value] of Object.entries(patch))
    if (value) params.set(key, value);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
