import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import { xlsxBytes, zip } from "./xlsx-fixture";

/*
 * Importar vários books no servidor (docs/BOOKING.md, "Importar vários
 * books"): "Começar a carga" só liga; a rodada do servidor importa os books;
 * uma carga repetida, ou retomada depois de cair, não cria o book de novo.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/booking-batch");
const { DEFAULT_BATCH_RULES } = await import("@/lib/booking-batch");
type User = import("@/lib/db").User;

let admin: User;
beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

const HEADER = [
  "SUPPLIER NAME",
  "SKU/FACTORY ITEM CODE",
  "DESCRIPTION",
  "PRICE",
];
const sheet = (codes: string[]) =>
  xlsxBytes([
    {
      name: "BOOK",
      cells: [
        HEADER,
        ...codes.map((c) => ["Yiwu Glass Co.", c, `Item ${c}`, "1.5"]),
      ],
    },
  ]);

async function zipBatch() {
  const bytes = zip([
    ["YIWU_1017_A1-100_GLASS.xlsx", sheet(["G1", "G2"])],
    ["YIWU_1017_B2-200_MUG.xlsx", sheet(["M1"])],
  ]);
  const stored = await getStore().putFile(
    bytes,
    "books.zip",
    "application/zip",
  );
  return svc.createBookingBatch(admin, {
    source: { kind: "zip", fileKey: stored.key, fileName: "books.zip" },
    rules: { ...DEFAULT_BATCH_RULES, exwValue: 6500 },
  });
}

describe("carga de vários books no servidor", () => {
  it("roda no servidor e não duplica numa carga repetida", async () => {
    const store = getStore();
    const first = await zipBatch();
    expect(first.books).toHaveLength(2);
    // Sem começar, a rodada não importa nada.
    expect(await svc.runBookingBatchTick({ settleMs: 0 })).toEqual({
      ran: false,
      reason: "idle",
    });
    await svc.startBookingBatch(admin, first.id);
    await svc.runBookingBatchTick({ settleMs: 0 });
    const done = (await store.get("booking_batches", first.id))!;
    expect(done.status).toBe("done");
    expect(done.books.map((b) => b.status)).toEqual(["done", "done"]);
    expect(done.books.map((b) => b.items)).toEqual([2, 1]);
    const lotsAfterFirst = await store.list("booking_lots");

    // A mesma origem de novo: liga aos books que já existem.
    const second = await zipBatch();
    await svc.startBookingBatch(admin, second.id);
    await svc.runBookingBatchTick({ settleMs: 0 });
    const again = (await store.get("booking_batches", second.id))!;
    expect(again.status).toBe("done");
    expect(again.books.every((b) => b.reused)).toBe(true);
    expect(again.books.map((b) => b.lotId)).toEqual(
      done.books.map((b) => b.lotId),
    );
    expect(await store.list("booking_lots")).toHaveLength(
      lotsAfterFirst.length,
    );
  });

  it("um book que caiu no meio vai para Cancelado e é importado inteiro", async () => {
    const store = getStore();
    const batch = await zipBatch();
    const lotId = (await store.get("booking_batches", batch.id))!.books[0]
      .lotId;
    // Nada ligado ainda nesta carga; o book da loja A1 existe do teste acima.
    expect(lotId).toBeNull();
    const [lot] = (
      await store.list("booking_lots", { filter: { storeNumber: "A1-100" } })
    ).filter((l) => l.status !== "cancelled");
    // Simula a queda: o book ficou com menos itens do que a planilha.
    const items = await store.list("booking_items", {
      filter: { lotId: lot.id },
    });
    await store.remove("booking_items", items[1].id);
    await svc.startBookingBatch(admin, batch.id);
    await svc.runBookingBatchTick({ settleMs: 0 });
    const out = (await store.get("booking_batches", batch.id))!;
    expect((await store.get("booking_lots", lot.id))!.status).toBe("cancelled");
    expect(out.books[0].reused).toBeFalsy();
    expect(out.books[0].lotId).not.toBe(lot.id);
    expect(out.books[0].items).toBe(2);
    // O da loja B2 estava inteiro: ligado, sem criar outro.
    expect(out.books[1].reused).toBe(true);
  });

  it("sem o Supplier escolhido, o nome de dentro da planilha não vira o Supplier do book", async () => {
    const store = getStore();
    // Um Supplier/Trading com o mesmo nome da fábrica da planilha.
    await store.create("parties", {
      name: "Yiwu Glass Co.",
      type: "trading",
      active: true,
    } as never);
    const bytes = zip([["YIWU_1019_D4-400_CUP.xlsx", sheet(["D1"])]]);
    const stored = await store.putFile(bytes, "d.zip", "application/zip");
    const batch = await svc.createBookingBatch(admin, {
      source: { kind: "zip", fileKey: stored.key, fileName: "d.zip" },
      rules: { ...DEFAULT_BATCH_RULES, exwValue: 6500 },
    });
    await svc.startBookingBatch(admin, batch.id);
    await svc.runBookingBatchTick({ settleMs: 0 });
    const out = (await store.get("booking_batches", batch.id))!;
    const lot = (await store.get("booking_lots", out.books[0].lotId!))!;
    expect(lot.partnerId ?? null).toBeNull();
    expect(lot.supplierName ?? null).toBeNull();
  });

  it("com o Supplier escolhido, todos os books nascem com ele", async () => {
    const store = getStore();
    const supplier = await store.create("parties", {
      name: "NINGBO TEST TRADING CO., LTD",
      type: "trading",
      active: true,
    } as never);
    const bytes = zip([["YIWU_1018_C3-300_BOWL.xlsx", sheet(["B1"])]]);
    const stored = await store.putFile(bytes, "c.zip", "application/zip");
    const batch = await svc.createBookingBatch(admin, {
      source: { kind: "zip", fileKey: stored.key, fileName: "c.zip" },
      rules: {
        ...DEFAULT_BATCH_RULES,
        exwValue: 6500,
        supplierId: supplier.id,
      },
    });
    expect(batch.rules.supplierName).toBe("NINGBO TEST TRADING CO., LTD");
    await svc.startBookingBatch(admin, batch.id);
    await svc.runBookingBatchTick({ settleMs: 0 });
    const out = (await store.get("booking_batches", batch.id))!;
    const lot = (await store.get("booking_lots", out.books[0].lotId!))!;
    expect(lot.partnerId).toBe(supplier.id);
    expect(lot.supplierName).toBe("NINGBO TEST TRADING CO., LTD");
    // Um parceiro que não é Supplier/Trading não serve.
    const factory = await store.create("parties", {
      name: "Some Factory",
      type: "factory",
      active: true,
    } as never);
    await expect(
      svc.createBookingBatch(admin, {
        source: { kind: "zip", fileKey: stored.key, fileName: "c.zip" },
        rules: {
          ...DEFAULT_BATCH_RULES,
          exwValue: 6500,
          supplierId: factory.id,
        },
      }),
    ).rejects.toThrow("batch_supplier_invalid");
  });
});
