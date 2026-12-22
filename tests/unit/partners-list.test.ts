import { describe, expect, it } from "vitest";
import {
  NO_COUNTRY,
  PARTNER_FILTERS,
  OTHER_TYPES,
  activeFilterCount,
  applyPartnerFilters,
  parsePartnerFilters,
  partnerFilterOptions,
  partnerListHref,
  partnerTabCounts,
  partnerTypeTab,
  type PartnerRow,
} from "@/lib/partners-list";

/*
 * Equipe Externa (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md): filtro em cada
 * coluna (Nome | Tipo | Situação | Login de Acesso | País | E-mail), opções
 * tiradas dos dados e o endereço que guarda os filtros.
 */
const row = (over: Partial<PartnerRow<null>>): PartnerRow<null> => ({
  party: null,
  id: over.id ?? "p1",
  name: "Shenzhen Supplier A",
  typeValue: "supplier",
  typeLabel: "Fornecedor",
  active: true,
  logins: 1,
  inactiveLogins: 0,
  country: "China",
  email: "sales@shenzhen.com",
  loginIds: [],
  ...over,
});

const rows = [
  row({ id: "a" }),
  row({
    id: "b",
    name: "Trading Ningbo",
    typeValue: "trading",
    typeLabel: "Trading",
    logins: 3,
    email: "",
  }),
  row({
    id: "c",
    name: "Agência Criativa",
    typeValue: "agency",
    typeLabel: "Agência",
    active: false,
    logins: 0,
    country: "",
    email: "arte@criativa.com.br",
  }),
  row({
    id: "d",
    name: "Despachante Santos",
    typeValue: "broker",
    typeLabel: "Despachante",
    logins: 0,
    country: "Brasil",
    email: "op@santos.com",
  }),
];

const filtersOf = (sp: Record<string, string>) => parsePartnerFilters(sp);
const ids = (list: PartnerRow<null>[]) => list.map((r) => r.id);

describe("Equipe Externa: filtros por coluna", () => {
  it("lê os filtros do endereço e ignora valores inválidos", () => {
    const f = filtersOf({
      q: "  ningbo ",
      name: "trad",
      status: "talvez",
      logins: "abc",
      country: "China",
    });
    // A busca vale mais que o antigo filtro do Nome (?name=).
    expect(f.q).toBe("ningbo");
    expect(filtersOf({ name: "trad" }).q).toBe("trad");
    expect(filtersOf({ email: "santos" }).q).toBe("santos");
    expect(f.status).toBe("");
    expect(f.logins).toBe("");
    expect(f.country).toBe("China");
    expect(filtersOf({ logins: "02" }).logins).toBe("2");
    expect(filtersOf({ status: "inactive" }).status).toBe("inactive");
    expect(filtersOf({ q: "x".repeat(300) }).q).toHaveLength(120);
  });

  it("cada coluna filtra sozinha", () => {
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ type: "broker" }))),
    ).toEqual(["d"]);
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ status: "inactive" }))),
    ).toEqual(["c"]);
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ status: "active" }))),
    ).toEqual(["a", "b", "d"]);
    expect(ids(applyPartnerFilters(rows, filtersOf({ logins: "0" })))).toEqual([
      "c",
      "d",
    ]);
    expect(ids(applyPartnerFilters(rows, filtersOf({ logins: "3" })))).toEqual([
      "b",
    ]);
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ country: "Brasil" }))),
    ).toEqual(["d"]);
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ country: NO_COUNTRY }))),
    ).toEqual(["c"]);
  });

  it("os filtros de texto do Nome e do E-mail saíram (P3: uma busca só)", () => {
    expect(PARTNER_FILTERS).toEqual(["type", "status", "logins", "country"]);
    // O endereço antigo vira a busca, e a coluna não filtra mais sozinha.
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ name: "ningbo" }))),
    ).toEqual(ids(rows));
  });

  it("filtros combinados valem juntos", () => {
    expect(
      ids(
        applyPartnerFilters(rows, filtersOf({ status: "active", logins: "0" })),
      ),
    ).toEqual(["d"]);
    expect(
      ids(
        applyPartnerFilters(rows, filtersOf({ country: "China", logins: "1" })),
      ),
    ).toEqual(["a"]);
    expect(
      applyPartnerFilters(
        rows,
        filtersOf({ country: "China", type: "broker" }),
      ),
    ).toEqual([]);
  });

  it("as opções vêm dos dados: situações, logins e países existentes", () => {
    const options = partnerFilterOptions(rows);
    expect(options.statuses).toEqual(["active", "inactive"]);
    expect(options.logins).toEqual([0, 1, 3]);
    expect(options.countries).toEqual(["Brasil", "China"]);
    expect(options.noCountry).toBe(true);
    const onlyActive = partnerFilterOptions(rows.filter((r) => r.active));
    expect(onlyActive.statuses).toEqual(["active"]);
    expect(onlyActive.noCountry).toBe(false);
  });

  it("conta os filtros em uso (para mostrar Limpar filtros)", () => {
    expect(activeFilterCount(filtersOf({}))).toBe(0);
    // A aba de tipo não conta como filtro; o tipo escolhido em Outros conta.
    expect(activeFilterCount(filtersOf({ q: "x", type: "trading" }))).toBe(1);
    expect(activeFilterCount(filtersOf({ type: OTHER_TYPES }))).toBe(0);
    expect(activeFilterCount(filtersOf({ type: "broker" }))).toBe(1);
  });

  it("o endereço guarda a busca, os filtros, a ordem, a página e o painel", () => {
    const f = filtersOf({ q: "ningbo", type: "trading", country: "China" });
    expect(partnerListHref(f)).toBe(
      "/app/parties?q=ningbo&type=trading&country=China",
    );
    expect(
      partnerListHref(f, {
        sort: "-name",
        page: "2",
        panel: "logins",
        party: "b",
      }),
    ).toBe(
      "/app/parties?q=ningbo&type=trading&country=China&sort=-name&page=2&panel=logins&party=b",
    );
    // Valor vazio sai do endereço.
    expect(partnerListHref(filtersOf({}), { sort: null, page: "" })).toBe(
      "/app/parties",
    );
  });
});

describe("abas por tipo (dono, 03/12/2026)", () => {
  it("cada tipo do Sankhya tem a sua aba; os demais ficam em Outros", () => {
    expect(partnerTypeTab("")).toBe("");
    expect(partnerTypeTab("supplier")).toBe("supplier");
    expect(partnerTypeTab("trading")).toBe("trading");
    expect(partnerTypeTab("factory")).toBe("factory");
    expect(partnerTypeTab("carrier")).toBe("carrier");
    for (const t of ["broker", "gp", "custom:abc", OTHER_TYPES])
      expect(partnerTypeTab(t)).toBe("others");
  });

  it("a aba Outros lista todos os outros tipos, e o seletor escolhe um", () => {
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ type: OTHER_TYPES }))),
    ).toEqual(["c", "d"]);
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ type: "agency" }))),
    ).toEqual(["c"]);
    expect(
      ids(applyPartnerFilters(rows, filtersOf({ type: "supplier" }))),
    ).toEqual(["a"]);
  });

  it("conta os cadastros de cada aba", () => {
    expect(partnerTabCounts(rows)).toEqual({
      "": 4,
      supplier: 1,
      trading: 1,
      factory: 0,
      carrier: 0,
      others: 2,
    });
  });
});
