import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Produto novo por foto na TS (dono, 22/12/2026; docs/WANTED_PRODUCTS.md):
 * a busca dos parecidos, o book que nasce da TS, a conclusão pela Wellmix, a
 * disputa dos Suppliers (a do book do GP, sem GP) e a edição da encomenda.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { PARTY_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
const { createRequestBatch, deleteRequests } =
  await import("@/lib/services/requests");
const { inStrategyQueue } = await import("@/lib/services/purchase-strategy");
const demand = await import("@/lib/services/demand-book");
const wantedProduct = await import("@/lib/services/wanted-product");
const gp = await import("@/lib/services/gp-book");
const lots = await import("@/lib/services/booking-lots");
const { attachAccess } = await import("@/lib/auth/access-cache");
const { externalAccessFor } = await import("@/lib/services/partner-access");
const { demandKeyOf } = await import("@/lib/demand-book");
const { countryKey } = await import("@/lib/order-terms");
const { canAccessDocument } = await import("@/lib/services/documents");
type User = import("@/lib/db").User;

const FAMILY = "FAM-NOVA";
let admin: User;
let joao: User;
let cheap: User;
let outsider: User;

const photoFile = async (seed: number) => {
  // Blocos claros e escuros diferentes por semente (a impressão digital muda).
  const px = Buffer.alloc(32 * 32 * 3);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++)
      px.fill(
        ((x >> 2) * (seed + 3) + (y >> 2) * (seed * 5 + 1)) % 7 > 3 ? 230 : 20,
        (y * 32 + x) * 3,
        (y * 32 + x) * 3 + 3,
      );
  const png = await sharp(px, { raw: { width: 32, height: 32, channels: 3 } })
    .resize(256, 256, { kernel: "nearest" })
    .png()
    .toBuffer();
  return new File([new Uint8Array(png)], `foto-${seed}.png`, {
    type: "image/png",
  });
};
const photo = async (seed: number) =>
  (
    await wantedProduct.findSimilarProducts(admin, {
      file: await photoFile(seed),
      origin: { country: "XX", family: "SEM" },
    })
  ).photoId;

beforeAll(async () => {
  const { users } = await seedDemo();
  const store = getStore();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  await store.create("families", {
    code: FAMILY,
    name: "Novidades",
  } as never);
  const { createPortalLogin } = await import("@/lib/services/portal-access");
  const supplier = async (name: string, email: string, family: boolean) => {
    const party = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "trading",
      name,
      country: "CN",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      active: true,
    } as never);
    if (family)
      await store.create("party_families", {
        partyId: party.id,
        familyCode: FAMILY,
        createdByUserId: admin.id,
      } as never);
    const user = await createPortalLogin(admin, {
      partyId: party.id,
      email,
      name: `Login ${name}`,
      role: "supplier",
      locale: "pt",
      password: "SenhaTeste123",
    });
    const access = await externalAccessFor(user);
    if (access)
      attachAccess(user, {
        screens: [],
        actions: [],
        external: access.screens,
        menuHidden: access.menuHidden,
      });
    return user;
  };
  cheap = await supplier("Supplier da Família", "familia@x.com", true);
  outsider = await supplier("Supplier de Fora", "fora@x.com", false);
});

const base = () => ({
  customerId: joao.partyId!,
  deadline: null,
  notes: null,
  requestedForUserId: joao.id,
  orderTerms: {
    operationType: "ts",
    carrierCaller: "wellmix",
    redispatchRequired: false,
  } as never,
});
const item = (name: string, wantedPhotoId: string | null, quantity = 500) => ({
  productId: null,
  productName: name,
  description: name,
  specification: null,
  quantity,
  unit: "un",
  sourcingDemand: false,
  wantedPhotoId,
});
const itemsOf = async (lotId: string) =>
  (await getStore().list("booking_items", { filter: { lotId } })).sort(
    (a, b) => a.position - b.position,
  );

describe("busca de produtos parecidos pela foto", () => {
  let mugs = "";
  it("a mesma foto primeiro, depois os que a IA achou, até 3, só da família", async () => {
    const store = getStore();
    const { uploadDocument } = await import("@/lib/services/documents");
    const { imageHashOf } = await import("@/lib/services/image-hash");
    const { resetOriginIndex } = await import("@/lib/services/product-origin");
    const maker = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "supplier",
      name: "Fábrica das Canecas",
      country: "China",
      active: true,
    } as never);
    const line = async (name: string) =>
      (await store.create("product_lines", { name, active: true } as never)).id;
    // Sem Categoria do grupo: a própria linha faz o papel da família.
    const [mine, other] = [await line("Canecas Foto"), await line("Outra")];
    mugs = `ln:${mine}`;
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) {
      const file = await photoFile(i === 5 ? 26 : 20 + i);
      const doc = await uploadDocument(admin, file, {
        type: "photo",
        visibility: "internal",
      });
      await store.update("documents", doc.id, {
        imageHash: await imageHashOf(new Uint8Array(await file.arrayBuffer())),
      });
      const product = await store.create("products", {
        name: `Caneca ${i}`,
        sku: `CAN-${i}`,
        active: true,
        lineId: i === 5 ? other : mine,
        supplierId: maker.id,
        primaryPhotoDocumentId: doc.id,
      } as never);
      ids.push(product.id);
    }
    resetOriginIndex();
    const prompts: string[] = [];
    const adapter = {
      mode: "api" as const,
      model: "teste",
      async complete(prompt: string) {
        prompts.push(prompt);
        const json = prompt.includes("candidates")
          ? { candidates: [1, 2, 3, 4, 5, 99] }
          : { similar: [5, 4, 3, 2] };
        return { text: "", json } as never;
      },
    };
    const result = await wantedProduct.findSimilarProducts(
      admin,
      {
        file: await photoFile(22),
        origin: { country: countryKey("China")!, family: mugs },
      },
      { adapter },
    );
    expect(result.ai).toBe("ok");
    expect(result.matches).toHaveLength(3);
    expect(result.matches[0]).toMatchObject({
      id: ids[2],
      samePhoto: true,
    });
    expect(result.matches.map((m) => m.id)).not.toContain(ids[5]);
    expect(prompts[0]).not.toContain("Caneca 5");
    const doc = await store.get("documents", result.photoId);
    expect(doc?.visibility).toBe("internal");
  });

  it("sem IA ou com a IA fora do ar, a busca segue e avisa", async () => {
    const input = {
      file: await photoFile(23),
      origin: { country: countryKey("China")!, family: mugs },
    };
    const off = await wantedProduct.findSimilarProducts(admin, input, {
      adapter: { mode: "mock", model: null, complete: async () => null },
    });
    expect(off.ai).toBe("off");
    expect(off.matches.every((m) => m.samePhoto)).toBe(true);
    const failed = await wantedProduct.findSimilarProducts(admin, input, {
      adapter: {
        mode: "api",
        model: "x",
        complete: async () => {
          throw new Error("timeout");
        },
      },
    });
    expect(failed.ai).toBe("failed");
  });

  it("o cliente busca no catálogo inteiro e só recebe foto da vitrine", async () => {
    const store = getStore();
    const { canAccessDocument } = await import("@/lib/services/documents");
    const adapter = {
      mode: "mock" as const,
      model: null,
      complete: async () => null,
    };
    // A Caneca 5 é de outra família: para ele, entra na busca.
    const input = { file: await photoFile(26), origin: null };
    const first = await wantedProduct.findSimilarProducts(joao, input, {
      adapter,
    });
    expect(first.matches[0]).toMatchObject({ name: "Caneca 5", photoId: null });
    const product = (await store.get("products", first.matches[0].id))!;
    await store.create("product_photos", {
      productId: product.id,
      documentId: product.primaryPhotoDocumentId!,
      kind: "original",
      isPrimary: true,
    } as never);
    await store.update("documents", product.primaryPhotoDocumentId!, {
      productId: product.id,
    });
    const again = await wantedProduct.findSimilarProducts(joao, input, {
      adapter,
    });
    expect(again.matches[0].photoId).toBe(product.primaryPhotoDocumentId);
    const doc = (await store.get("documents", again.matches[0].photoId!))!;
    expect(await canAccessDocument(joao, doc)).toBe(true);
    const own = (await store.get("documents", again.photoId))!;
    expect(await canAccessDocument(joao, own)).toBe(true);
  });

  it("no catálogo inteiro, a IA escolhe antes as famílias", async () => {
    const store = getStore();
    const { resetOriginIndex } = await import("@/lib/services/product-origin");
    const canecas = (await store.list("products")).filter((p) =>
      p.name.startsWith("Caneca "),
    );
    // Muitos produtos em 4 famílias: passa do que cabe numa chamada de nomes.
    for (let f = 0; f < 4; f++) {
      const line = await store.create("product_lines", {
        name: `Muitos ${f}`,
        active: true,
      } as never);
      await Promise.all(
        Array.from({ length: 400 }, (_, i) =>
          store.create("products", {
            name: `Item ${f}-${i}`,
            sku: `M-${f}-${i}`,
            active: true,
            lineId: line.id,
            supplierId: canecas[0].supplierId,
            primaryPhotoDocumentId: "sem-foto",
          } as never),
        ),
      );
    }
    resetOriginIndex();
    const prompts: string[] = [];
    await wantedProduct.findSimilarProducts(
      joao,
      { file: await photoFile(30), origin: null },
      {
        adapter: {
          mode: "api",
          model: "teste",
          async complete(prompt: string) {
            prompts.push(prompt);
            const at = prompt
              .split("\n")
              .find((l) => / \| .*CANECAS FOTO/i.test(l));
            return {
              text: "",
              json: prompt.includes('"families"')
                ? { families: [Number(at!.split(" | ")[0])] }
                : { candidates: [] },
            } as never;
          },
        },
      },
    );
    expect(prompts[0]).toContain('"families"');
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("Caneca 0");
    expect(prompts[1]).not.toContain("Item 0-");
  });

  it("Supplier não busca, e só uma foto solta serve de produto novo", async () => {
    await expect(
      wantedProduct.findSimilarProducts(cheap, {
        file: await photoFile(1),
        origin: { country: "X", family: "Y" },
      }),
    ).rejects.toThrow("forbidden");
    // A Wellmix, sempre dentro do país e da família do pedido.
    await expect(
      wantedProduct.findSimilarProducts(admin, {
        file: await photoFile(1),
        origin: null,
      }),
    ).rejects.toThrow("forbidden");
    const store = getStore();
    const id = await photo(2);
    await expect(wantedProduct.assertWantedPhoto(id)).resolves.toBeUndefined();
    await store.update("documents", id, { orderId: "pedido" });
    for (const bad of [id, null, "nao-existe"])
      await expect(wantedProduct.assertWantedPhoto(bad)).rejects.toThrow(
        "wanted_photo_required",
      );
  });
});

describe("o book da TS", () => {
  it("abre com foto, nome e peças; o do catálogo fica fora; a Wellmix conclui e envia", async () => {
    const store = getStore();
    const [p1, p2] = [await photo(3), await photo(4)];
    const created = await createRequestBatch(admin, base(), [
      item("Garrafa com alça", p1, 1200),
      item("Pote do catálogo", null),
      item("Copo dobrável", p2, 800),
    ]);
    const key = demandKeyOf(created[0]);
    const lot = (await demand.syncDemandBook(admin, key))!;
    expect(lot.status).toBe("draft");
    expect(lot.partnerId ?? null).toBeNull();
    const items = await itemsOf(lot.id);
    expect(items.map((i) => [i.productName, i.purchaseQty])).toEqual([
      ["Garrafa com alça", 1200],
      ["Copo dobrável", 800],
    ]);
    expect(items.map((i) => i.photoDocumentId)).toEqual([p1, p2]);
    expect(items.every((i) => i.cbmPerCarton === null)).toBe(true);
    // Rodar de novo não abre outro book nem duplica item.
    await demand.syncDemandBook(admin, key);
    expect(await itemsOf(lot.id)).toHaveLength(2);
    // O book não diz de que cliente é.
    const customer = await store.get("parties", joao.partyId!);
    expect(lot.fileName).not.toContain(customer!.name);

    // A compra segue pelo book: fora da fila da Estratégia.
    expect(inStrategyQueue({ ...created[0], status: "REQUESTED" })).toBe(false);

    // Pendência da Wellmix; escolher a família não convida ninguém.
    expect((await demand.demandBooksPending()).map((p) => p.lot.id)).toContain(
      lot.id,
    );
    await expect(demand.sendDemandBook(admin, lot.id)).rejects.toThrow(
      "demand_book_family_required",
    );
    await lots.setBookingLotFamily(admin, lot.id, FAMILY);
    expect(await gp.listGpOffersFor(cheap)).toEqual([]);
    expect(await gp.getGpBookView(cheap, lot.id)).toBeNull();
    await expect(gp.reopenGpOffers(admin, lot.id)).rejects.toThrow();
    await expect(demand.sendDemandBook(cheap, lot.id)).rejects.toThrow();

    // Enviado: os Suppliers da família entram na disputa.
    expect(await demand.sendDemandBook(admin, lot.id)).toBe(1);
    await expect(demand.sendDemandBook(admin, lot.id)).rejects.toThrow(
      "demand_book_sent",
    );
    expect(await demand.demandBookEditing(created[0])).toBe("locked");
    const [offer] = await gp.listGpOffersFor(cheap);
    expect(offer).toMatchObject({ lotId: lot.id, from: "wellmix" });
    const view = (await gp.getGpBookView(cheap, lot.id))!;
    expect(view.from).toBe("wellmix");
    expect(view.threads).toEqual([]);
    expect(JSON.stringify(view)).not.toContain(customer!.name);
    const doc = (await store.get("documents", p1))!;
    expect(await canAccessDocument(cheap, doc)).toBe(true);
    expect(await canAccessDocument(outsider, doc)).toBe(false);
    expect(await canAccessDocument(joao, doc)).toBe(true);

    // Menor preço vira o Supplier do book, sem GP no caminho.
    await gp.answerGpOffer(cheap, lot.id, {
      accept: true,
      declared: true,
      currency: "USD",
      incoterm: "FOB",
      note: null,
      prices: Object.fromEntries(items.map((i) => [i.id, 2])),
    });
    const due = Date.parse(
      (await store.get("booking_lots", lot.id))!.gpOfferDueAt!,
    );
    await gp.sweepGpBooks(new Date(due + 1000));
    const chosen = (await store.get("booking_lots", lot.id))!;
    expect(chosen.partnerId).toBe(cheap.partyId);
    expect((await gp.gpBookPanel(admin, chosen))!.gpName).toBeNull();
    expect(
      (await demand.demandBooksPending()).map((p) => p.lot.id),
    ).not.toContain(lot.id);
    expect(await demand.demandBookEditing(created[0])).toBe("final");
  });

  it("com o Supplier escolhido, a TS reabre para a definição final, mesmo já confirmada", async () => {
    const store = getStore();
    const edit = await import("@/lib/services/request-edit");
    const [p1, p2, p3] = [await photo(11), await photo(12), await photo(13)];
    const created = await createRequestBatch(admin, base(), [
      item("Chaleira", p1, 500),
      item("Filtro", p2, 300),
    ]);
    const form = new FormData();
    form.append("customerId", joao.partyId!);
    await edit.saveSentForm(created, form, "ts");
    const key = demandKeyOf(created[0]);
    const lot = (await demand.syncDemandBook(admin, key))!;
    const [i1] = await itemsOf(lot.id);
    const fresh = async () => (await store.get("requests", created[0].id))!;
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(true);
    await lots.setBookingLotFamily(admin, lot.id, FAMILY);
    await demand.sendDemandBook(admin, lot.id);
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(false);

    // O cliente confirmou durante a disputa; o Supplier é escolhido.
    for (const r of created)
      await store.update("requests", r.id, { status: "REQUESTED" });
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(false);
    await gp.answerGpOffer(cheap, lot.id, {
      accept: true,
      declared: true,
      currency: "USD",
      incoterm: "FOB",
      note: null,
      prices: Object.fromEntries((await itemsOf(lot.id)).map((i) => [i.id, 2])),
    });
    const due = Date.parse(
      (await store.get("booking_lots", lot.id))!.gpOfferDueAt!,
    );
    await gp.sweepGpBooks(new Date(due + 1000));
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(true);
    const pending = async () =>
      (await demand.finalDefinitionsPending()).map((p) => p.lot.id);
    expect(await pending()).toContain(lot.id);
    const notices = await store.list("notifications", {
      filter: { userId: admin.id },
    });
    expect(notices.some((n) => n.link === `/app/requests/batch/${key}`)).toBe(
      true,
    );

    // Produto novo que não passou pela disputa não entra; nada muda.
    const { reopenSentRequest, replaceSentRequest } = edit;
    await reopenSentRequest(admin, created[0].id);
    const redo =
      (rows: ReturnType<typeof item>[]) =>
      (keep: {
        number: number | undefined;
        groupId: string | null;
        ids: string[];
      }) =>
        createRequestBatch(admin, base(), rows, keep as never);
    await expect(
      replaceSentRequest(admin, created[0].id, redo([item("Outro", p3)]), [p3]),
    ).rejects.toThrow("wanted_after_supplier");
    expect((await fresh()).productName).toBe("Chaleira");

    // A definição final: muda a quantidade e tira um; o cliente confirma de novo.
    await new Promise((r) => setTimeout(r, 5));
    await store.update("booking_lots", lot.id, {
      gpOfferClosedAt: new Date(Date.now() - 1).toISOString(),
    });
    const redone = await replaceSentRequest(
      admin,
      created[0].id,
      redo([item("Chaleira", p1, 900)]),
      [p1],
    );
    expect(redone.map((r) => r.status)).toEqual(["AWAITING_CUSTOMER"]);
    await demand.syncDemandBook(admin, demandKeyOf(redone[0]), key);
    const after = await itemsOf(lot.id);
    expect(after.map((i) => [i.id, i.purchaseQty])).toEqual([[i1.id, 900]]);
    expect((await store.get("booking_lots", lot.id))!.partnerId).toBe(
      cheap.partyId,
    );
    await edit.saveSentForm(redone, form, "ts");
    expect(await pending()).not.toContain(lot.id);

    // Compra começada ou book fechado: não reabre mais.
    await store.update("requests", redone[0].id, {
      status: "REQUESTED",
      purchaseDecisionId: "compra",
    });
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(false);
    await store.update("requests", redone[0].id, { purchaseDecisionId: null });
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(true);
    await store.update("booking_lots", lot.id, { status: "closed" });
    expect(await edit.canEditSentRequest(admin, await fresh())).toBe(false);

    // TS excluída não derruba o book que já tem Supplier.
    await store.update("booking_lots", lot.id, { status: "draft" });
    await deleteRequests(admin, [redone[0].id]);
    expect((await store.get("booking_lots", lot.id))!.status).toBe("draft");
    expect(await itemsOf(lot.id)).toHaveLength(1);
  });

  it("Supplier indicado direto: a pendência sai quando a TS é reenviada", async () => {
    const store = getStore();
    const edit = await import("@/lib/services/request-edit");
    const p = await photo(14);
    const created = await createRequestBatch(admin, base(), [item("Funil", p)]);
    const form = new FormData();
    form.append("customerId", joao.partyId!);
    await edit.saveSentForm(created, form, "ts");
    const key = demandKeyOf(created[0]);
    const lot = (await demand.syncDemandBook(admin, key))!;
    await lots.setBookingLotPartner(admin, lot.id, cheap.partyId!);
    const pending = async () =>
      (await demand.finalDefinitionsPending()).map((x) => x.lot.id);
    expect(await pending()).toContain(lot.id);
    await new Promise((r) => setTimeout(r, 5));
    const redone = await edit.replaceSentRequest(
      admin,
      created[0].id,
      (keep) =>
        createRequestBatch(
          admin,
          base(),
          [item("Funil", p, 50)],
          keep as never,
        ),
      [p],
    );
    await edit.saveSentForm(redone, form, "ts");
    await demand.syncDemandBook(admin, demandKeyOf(redone[0]), key);
    expect(await pending()).not.toContain(lot.id);
    expect((await store.get("booking_lots", lot.id))!.partnerId).toBe(
      cheap.partyId,
    );
  });

  it("acompanha a edição sem perder o que a Wellmix preencheu, e fecha se saírem todos", async () => {
    const store = getStore();
    const [p1, p2, p3] = [await photo(5), await photo(6), await photo(7)];
    const created = await createRequestBatch(admin, base(), [
      item("Jarra", p1),
      item("Bule", p2),
    ]);
    const key = demandKeyOf(created[0]);
    const lot = (await demand.syncDemandBook(admin, key))!;
    const [, bule] = await itemsOf(lot.id);
    await store.update("booking_items", bule.id, {
      productName: "Bule de vidro 1 L",
      material: "Vidro",
      updatedByUserId: admin.id,
    });
    // A Jarra saiu, o Bule subiu para a 1ª posição (com o id dela) e entrou outro.
    await store.update("requests", created[0].id, {
      productName: "Bule",
      wantedPhotoId: p2,
      quantity: 900,
    });
    await store.update("requests", created[1].id, {
      productName: "Leiteira",
      wantedPhotoId: p3,
    });
    await demand.syncDemandBook(admin, key);
    const after = await itemsOf(lot.id);
    expect(after.map((i) => i.productName).sort()).toEqual([
      "Bule de vidro 1 L",
      "Leiteira",
    ]);
    expect(after.find((i) => i.id === bule.id)).toMatchObject({
      material: "Vidro",
      purchaseQty: 900,
      demandRequestId: created[0].id,
    });

    await deleteRequests(
      admin,
      created.map((r) => r.id),
    );
    expect((await store.get("booking_lots", lot.id))!.status).toBe("cancelled");
  });

  it("solicitação sozinha que vira lote leva o book junto; a varredura abre o que faltou uma vez", async () => {
    const store = getStore();
    const [only] = await createRequestBatch(admin, base(), [
      item("Saleiro", await photo(8)),
    ]);
    const lot = (await demand.syncDemandBook(admin, demandKeyOf(only)))!;
    await store.update("requests", only.id, { groupId: "lote-novo" });
    const moved = (await demand.syncDemandBook(admin, "lote-novo", only.id))!;
    expect(moved.id).toBe(lot.id);
    expect(moved.demandKey).toBe("lote-novo");

    await createRequestBatch(admin, base(), [
      item("Açucareiro", await photo(9)),
    ]);
    expect(await demand.openMissingDemandBooks(new Date())).toBe(0);
    const later = new Date(Date.now() + 10 * 60 * 1000);
    expect(await demand.openMissingDemandBooks(later)).toBe(1);
    expect(await demand.openMissingDemandBooks(later)).toBe(0);
  });

  it("o produto cadastrado vai para a solicitação do cliente", async () => {
    const [r] = await createRequestBatch(admin, base(), [
      item("Moedor", await photo(10)),
    ]);
    await demand.giveProductToDemands([
      { demandIds: [r.id], productId: "produto-novo" },
    ]);
    expect((await getStore().get("requests", r.id))!.productId).toBe(
      "produto-novo",
    );
  });
});
