import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { towerScenario } from "./helpers/tower-fixture";

/*
 * Ações paradas por perfil na Linha do tempo geral (dono, 10/12/2026;
 * docs/FLOW_MENU.md): cada perfil conta as pendências do bloco que ele vê
 * nas Pendências (o login "lente" da Visão por perfil), e a contagem fica
 * pronta em `kpi_snapshots` ("flow-profiles").
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const fp = await import("@/lib/services/flow-profiles");
const flow = await import("@/lib/services/flow");
const { buildViewUser } = await import("@/lib/services/profile-view");
type User = import("@/lib/db").User;

const NOW = new Date();
let admin: User;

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
  it("cada perfil conta o que as Pendências dele mostram no bloco", async () => {
    const data = await fp.rebuildFlowProfiles(admin, NOW);
    expect(data.version).toBe(fp.FLOW_PROFILES_VERSION);
    for (const row of data.rows) {
      if (row.key === fp.ADMIN_PROFILE) continue;
      const lens = (await buildViewUser(admin, row.key))!;
      const byBlock = fp.casesByBlock(await flow.flowCasesFor(lens));
      for (const [block, c] of Object.entries(row.blocks))
        expect(c.count, `${row.key} ${block}`).toBe(
          byBlock.get(block as never)!.length,
        );
    }
    // A solicitação aberta espera a resposta do fornecedor, no Backlog.
    const supplier = data.rows.find((r) => r.key === "role:supplier");
    expect(supplier?.blocks["new-product"]?.count ?? 0).toBeGreaterThan(0);
  });

  it("fica pronta e é lida da linha agregada", async () => {
    const read = await fp.readFlowProfiles(admin, NOW);
    expect(read?.computedAt).toBe(NOW.toISOString());
  });

  it("o NCM do book e da encomenda conta no Backlog", () => {
    const base = {
      kind: "ncm_classify",
      title: "",
      detail: "",
      dueAt: null,
      overdue: false,
      group: "ncm_classify",
    } as never as import("@/lib/services/flow").FlowCase;
    expect(
      fp
        .profileBlocksOf({ ...base, link: "/app/ncm-items?group=x" })
        .has("new-product"),
    ).toBe(true);
    expect(
      fp
        .profileBlocksOf({ ...base, link: "/app/requests/r1/ncm" })
        .has("new-product"),
    ).toBe(true);
    expect(fp.profileBlocksOf({ ...base, link: "/app/products/p1" }).size).toBe(
      0,
    );
  });
});
