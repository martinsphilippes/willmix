import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { towerScenario } from "./helpers/tower-fixture";

/*
 * Ações paradas por perfil na Linha do tempo geral (dono, 10/12/2026 e
 * 11/12/2026; docs/FLOW_MENU.md): na equipe, cada ação conta num perfil só
 * (o dono pelo processo ou a função mais baixa que a recebe); os perfis de
 * fora contam as Pendências deles; o NCM do book conta por item.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const fp = await import("@/lib/services/flow-profiles");
type User = import("@/lib/db").User;
type FlowCase = import("@/lib/services/flow").FlowCase;

const NOW = new Date();
let admin: User;

const base = {
  title: "",
  detail: "",
  dueAt: null,
  overdue: false,
  group: "x",
} as never as FlowCase;
const known = new Set([...fp.FUNCTION_PRECEDENCE]);

beforeAll(async () => {
  admin = (await towerScenario(NOW)).admin;
  const [supplier] = await getStore().list("parties", {
    filter: { type: "supplier" },
  });
  await getStore().create("supplier_requests", {
    number: 902,
    status: "open",
    supplierId: supplier.id,
    bookingItemId: "item-1",
    bookingLotId: null,
    alternativeItemIds: null,
    item: { description: "Copo" },
    quantity: 100,
    unit: "un",
    needs: null,
    searchQuery: null,
    supplierCanDo: null,
    supplierPrice: null,
    supplierCurrency: null,
    supplierMoq: null,
    supplierLeadTimeDays: null,
    supplierNote: null,
    respondedAt: null,
    respondedByUserId: null,
    decidedAt: null,
    decidedByUserId: null,
    decisionNote: null,
    createdByUserId: admin.id,
  } as never);
});

describe("ações paradas por perfil", () => {
  it("a ação fica com a função mais baixa; a diretoria só com o que só ela faz", () => {
    expect(
      fp.lowestFunction([
        "executive_director",
        "planner",
        "buyer",
        "purchasing_director",
      ]),
    ).toBe("buyer");
    expect(
      fp.lowestFunction(["executive_director", "purchasing_director"]),
    ).toBe("purchasing_director");
    expect(fp.lowestFunction(["executive_director", "minha_funcao"])).toBe(
      "minha_funcao",
    );
    expect(fp.lowestFunction([])).toBeNull();
  });

  it("dono pelo processo: book com o GP, Seleção em diante com o Comprador", () => {
    const np = new Set(["new-product" as const]);
    const owner = (kind: string, link: string, fns: string[]) =>
      fp.processOwner(
        { ...base, kind, link } as FlowCase,
        np,
        new Set(fns),
        known,
      );
    // Book em rascunho importado pelo administrador: GP mesmo assim.
    expect(owner("book_draft", "/app/booking/l1", [])).toBe("product_manager");
    expect(
      owner("product_registration", "/app/product-registration", [
        "catalog",
        "buyer",
      ]),
    ).toBe("buyer");
    expect(
      owner("replenishment_request", "/app/requests/r1", [
        "sales",
        "buyer",
        "planner",
      ]),
    ).toBe("planner");
    expect(owner("new_request", "/app/requests/r1", ["sales", "buyer"])).toBe(
      "sales",
    );
    expect(
      owner("supplier_request", "/app/supplier-requests/s1", [
        "product_manager",
        "buyer",
        "planner",
      ]),
    ).toBe("buyer");
    // Aprovação só da diretoria: segue a regra da mais baixa.
    expect(
      owner("purchase_quote_approve", "/app/supplier-requests/s1", [
        "purchasing_director",
      ]),
    ).toBeNull();
  });

  it("o NCM do book conta cada item do grupo", () => {
    const ncm = {
      ...base,
      kind: "ncm_classify",
      link: "/app/ncm-items?group=copo",
      text: { values: { group: "copo", n: 37 } },
    } as never as FlowCase;
    expect(fp.caseWeight(ncm)).toBe(37);
    expect(fp.profileBlocksOf(ncm).has("new-product")).toBe(true);
    expect(
      fp
        .profileBlocksOf({ ...ncm, link: "/app/requests/r1/ncm" })
        .has("new-product"),
    ).toBe(true);
    expect(fp.profileBlocksOf({ ...ncm, link: "/app/products/p1" }).size).toBe(
      0,
    );
    expect(
      fp.caseWeight({ ...base, kind: "review", link: "/x" } as FlowCase),
    ).toBe(1);
  });

  it("cada ação da equipe conta uma vez só, e o fornecedor tem a dele", async () => {
    const data = await fp.rebuildFlowProfiles(admin, NOW);
    expect(data.version).toBe(fp.FLOW_PROFILES_VERSION);
    const flow = await import("@/lib/services/flow");
    const all = fp.casesByBlock(
      fp.splitItems(
        await flow.flowCasesFor({ ...admin, functions: [] } as User),
      ),
    );
    const team = data.rows.filter((r) => r.group !== "external");
    for (const [block, list] of all) {
      const sum = team.reduce((n, r) => n + (r.blocks[block]?.count ?? 0), 0);
      const expected = list.reduce((n, c) => n + fp.caseWeight(c), 0);
      expect(sum, block).toBeLessThanOrEqual(expected);
    }
    const supplier = data.rows.find((r) => r.key === "role:supplier");
    expect(supplier?.blocks["new-product"]?.count ?? 0).toBeGreaterThan(0);
    expect(await fp.readFlowProfiles(admin, NOW)).toEqual(data);
  });
});
