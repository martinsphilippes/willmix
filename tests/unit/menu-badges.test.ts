import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Balões do menu (dono, 07/12/2026; docs/FLOW_MENU.md, "Balões do menu: o
 * que espera cada login"): todo item do menu que leva a uma tela onde o
 * login tem algo a fazer mostra quantos itens esperam por ele.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { flattenNav, navFor, sidebarNav, isNavGroup } =
  await import("@/lib/nav");
const { countByStep, flowStepsOf, stepId } = await import("@/lib/flow");
const { attachAccess } = await import("@/lib/auth/access-cache");
const { ROLE_SCREENS } = await import("@/lib/auth/screens");
const { looseCounts, pathOfLink } = await import("@/lib/nav-badges");
const { flowBookCasesFor, flowInquiryOrderCasesFor } =
  await import("@/lib/services/flow");
type User = import("@/lib/db").User;
type NavEntry = import("@/lib/nav").NavEntry;

/** As folhas do menu como o layout conta (barra lateral). */
const leaves = (entries: NavEntry[]) =>
  sidebarNav(entries).flatMap((entry) =>
    (isNavGroup(entry) ? entry.items : [entry]).flatMap(
      (l) => l.children ?? [l],
    ),
  );

/** O Fornecedor com a tela Booking (como na sessão; dono, 23/11/2026). */
function withBooking<T extends object>(user: T): T {
  attachAccess(user as never, {
    screens: [],
    actions: [],
    external: [...ROLE_SCREENS.supplier, "booking"],
    menuHidden: [],
  });
  return user;
}

const kase = (kind: string, link: string, extra: object = {}) => ({
  kind,
  link,
  overdue: false,
  ...extra,
});

describe("menuBadgesFor: o que o layout e /api/menu/badges mostram", () => {
  it("só itens do menu do login, com o número e o texto", async () => {
    await seedDemo();
    const { menuBadgesFor, menuLinksFor } =
      await import("@/lib/services/menu-badges");
    const { translator } = await import("@/i18n");
    const admin = (await getStore().list("users")).find(
      (u) => u.role === "admin",
    )!;
    const links = await menuLinksFor(admin);
    const badges = await menuBadgesFor(admin, translator("pt"), links);
    const hrefs = [...leaves(links.nav), ...links.footerNav].map((l) => l.href);
    for (const [href, b] of Object.entries(badges)) {
      expect(hrefs).toContain(href);
      expect(b.badge).toBeGreaterThan(0);
      expect(b.badgeLabel).toContain(String(b.badge));
    }
  });
});

describe("itens do menu com passo", () => {
  it("Consultas e Books do fornecedor contam pelo passo do fluxo", () => {
    const links = flattenNav(
      navFor(withBooking({ role: "supplier" as const })),
    );
    expect(links.find((l) => l.href === "/app/supplier-requests")?.step).toBe(
      "new-product/negotiations",
    );
    expect(links.find((l) => l.href === "/app/booking")?.step).toBe(
      "new-product/books",
    );
  });

  it("os casos novos do menu caem no passo da tela", () => {
    const ids = (kind: string) => flowStepsOf({ kind }).map(stepId);
    expect(ids("partner_book_preparing")).toEqual(["new-product/books"]);
    expect(ids("book_draft")).toEqual(["new-product/books"]);
    expect(ids("inquiry_order")).toEqual(["new-product/negotiations"]);
  });

  it("o que espera o fornecedor na consulta conta em Consultas", () => {
    const counts = countByStep([
      kase("supplier_request", "/app/supplier-requests/1"),
      kase("booking_invite", "/app/booking/gp/2"),
      kase("sampling", "/app/supplier-requests/3?view=item#amostragem", {
        overdue: true,
      }),
      kase("purchase_quote_answer", "/app/purchase-quotes/4"),
    ]);
    expect(counts.get("new-product/negotiations")).toEqual({
      count: 4,
      overdue: 1,
    });
  });
});

describe("itens do menu sem passo (pelo lugar onde se resolve)", () => {
  it("caminho do atalho sem busca e âncora", () => {
    expect(pathOfLink("/app/orders/1?x=1#after-sales")).toBe("/app/orders/1");
  });

  it("companhia marítima: o frete a informar conta em Fretes", () => {
    const links = leaves(navFor({ role: "shipping_line" }));
    const counts = looseCounts(links, [
      kase("freight_quote", "/app/freight/f1"),
      kase("freight_quote", "/app/freight/f2", { overdue: true }),
    ]);
    expect(counts.get("/app/freight")).toEqual({ count: 2, overdue: 1 });
  });

  it("cliente: confirmar a encomenda em Encomendas, avaliar a compra em Pedidos", () => {
    const links = leaves(navFor({ role: "customer" }));
    const counts = looseCounts(links, [
      kase("customer_confirm", "/app/requests/r1"),
      kase("after_sales", "/app/orders/o1#after-sales"),
      kase("requirement", "/app/orders/o2", { stageKey: "DELIVERED" }),
    ]);
    expect(counts.get("/app/requests")).toEqual({ count: 1, overdue: 0 });
    expect(counts.get("/app/orders")).toEqual({ count: 2, overdue: 0 });
    // "Nova encomenda" (/app/requests/new) não leva o balão da lista.
    expect(counts.get("/app/requests/new")).toBeUndefined();
  });

  it("despachante: o NCM a classificar conta em NCM dos itens", () => {
    const links = leaves(navFor({ role: "broker" }));
    const counts = looseCounts(links, [
      kase("ncm_classify", "/app/ncm-items?group=abc"),
    ]);
    expect(counts.get("/app/ncm-items")).toEqual({ count: 1, overdue: 0 });
  });

  it("fornecedor: o recebimento a confirmar conta na Conta corrente à vista", () => {
    const shown = leaves(
      navFor({ role: "supplier" }, { partnerAccount: true }),
    );
    const counts = looseCounts(shown, [
      kase("confirm_receipt", "/app/account"),
    ]);
    expect(counts.get("/app/account")).toEqual({ count: 1, overdue: 0 });
  });

  it("caso de passo à vista não conta duas vezes; mensagem e Pendências ficam de fora", () => {
    const links = leaves(navFor({ role: "supplier" }));
    const counts = looseCounts(links, [
      kase("supplier_request", "/app/supplier-requests/1"),
      kase("message_reply", "/app/messages/1"),
    ]);
    expect([...counts.keys()]).toEqual([]);
  });
});

describe("casos do menu lidos do banco", () => {
  let admin: User;
  let supplierA: User;
  let buyer: User;

  beforeAll(async () => {
    const { users } = await seedDemo();
    admin = users.find((u) => u.email === "admin@wellmix.com")!;
    supplierA = withBooking({
      ...users.find((u) => u.email === "supplier.a@china.com")!,
    });
    buyer = { ...admin, id: "buyer-x", role: "operator", functions: ["buyer"] };
  });

  const lot = (over: object) =>
    getStore().create("booking_lots", {
      number: 0,
      status: "draft",
      supplierId: null,
      supplierHint: null,
      origin: null,
      bookingDate: null,
      sheetDate: null,
      fileName: "book.xlsx",
      fileDocumentId: null,
      sheetName: null,
      extraHeaders: null,
      itemCount: 1,
      businessType: null,
      closedAt: null,
      closedByUserId: null,
      analyzedAt: null,
      statusChangedAt: null,
      statusChangedByUserId: null,
      note: null,
      ownerUserId: null,
      createdByUserId: admin.id,
      ...over,
    } as never);

  it("Books: o parceiro vê os books que ainda preenche; a Wellmix, os rascunhos dela", async () => {
    const mine = await lot({
      status: "preparing",
      partnerId: supplierA.partyId,
      fileName: "meu.xlsx",
      createdByUserId: supplierA.id,
    });
    await lot({ status: "preparing", partnerId: "outra-empresa" });
    await lot({
      status: "draft",
      partnerId: supplierA.partyId,
      number: 501,
    });
    const own = await lot({
      status: "draft",
      number: 502,
      ownerUserId: admin.id,
    });
    await lot({ status: "draft", number: 503, ownerUserId: "outro-login" });

    const partner = await flowBookCasesFor(supplierA);
    expect(partner.map((c) => c.link)).toEqual([
      `/app/booking/lots/${mine.id}`,
    ]);
    expect(partner[0].kind).toBe("partner_book_preparing");

    // O administrador supervisiona: todos os rascunhos, também os de outro
    // login (dono, 11/12/2026; antes, só os dele e os sem dono).
    const wellmix = await flowBookCasesFor(admin);
    expect(wellmix.map((c) => c.title).sort()).toEqual([
      "Book nº 501",
      "Book nº 502",
      "Book nº 503",
    ]);
    expect(wellmix.some((c) => c.link === `/app/booking/lots/${own.id}`)).toBe(
      true,
    );
  });

  it("Consulta: criar o pedido só com todos os itens decididos e cadastrados", async () => {
    const store = getStore();
    const product = await store.create("products", {
      name: "Pote",
      sku: "MB-1",
      active: true,
    } as never);
    const base = {
      supplierId: "fornecedor-china",
      bookingItemId: "item-1",
      bookingLotId: null,
      alternativeItemIds: null,
      item: { description: "Pote" },
      quantity: 100,
      unit: "un",
      needs: null,
      searchQuery: null,
      supplierCanDo: "yes",
      supplierPrice: 1,
      supplierCurrency: "USD",
      supplierMoq: null,
      supplierLeadTimeDays: null,
      supplierNote: null,
      respondedAt: null,
      respondedByUserId: null,
      decidedAt: "2026-12-01T00:00:00.000Z",
      decidedByUserId: admin.id,
      decisionNote: null,
      createdByUserId: admin.id,
      orderId: null,
      productId: product.id,
    };
    // Consulta 1: um item pronto e outro recusado → criar o pedido.
    const ready = await store.create("supplier_requests", {
      ...base,
      number: 801,
      status: "approved",
      batchId: "lote-1",
    } as never);
    await store.create("supplier_requests", {
      ...base,
      number: 801,
      status: "declined",
      batchId: "lote-1",
    } as never);
    // Consulta 2: um aprovado e outro ainda sem decisão → não.
    await store.create("supplier_requests", {
      ...base,
      number: 802,
      status: "approved",
      batchId: "lote-2",
    } as never);
    await store.create("supplier_requests", {
      ...base,
      number: 802,
      status: "answered",
      decidedAt: null,
      batchId: "lote-2",
    } as never);
    // Consulta 3: aprovado sem produto cadastrado → não (Cadastrar produto).
    await store.create("supplier_requests", {
      ...base,
      number: 803,
      status: "approved",
      productId: null,
      batchId: null,
    } as never);

    const cases = await flowInquiryOrderCasesFor(admin);
    expect(cases.map((c) => c.link)).toEqual([
      `/app/supplier-requests/${ready.id}/order`,
    ]);
    expect(cases[0].kind).toBe("inquiry_order");
    // O Comprador gera o pedido de compra; o Designer não.
    expect(await flowInquiryOrderCasesFor(buyer)).toHaveLength(1);
    expect(
      await flowInquiryOrderCasesFor({
        ...buyer,
        id: "designer-x",
        functions: ["designer"],
      }),
    ).toHaveLength(0);
    // O fornecedor não recebe o caso.
    expect(await flowInquiryOrderCasesFor(supplierA)).toHaveLength(0);
  });
});
