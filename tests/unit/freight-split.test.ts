import { beforeAll, describe, expect, it } from "vitest";
import {
  defaultSizes,
  manualOf,
  moveCartons,
  sharePieces,
  splitBooking,
  splitFromManual,
  splittableContainers,
  type SplittableCandidate,
} from "@/lib/freight-split";
import { withTempStore } from "./setup";

/*
 * Dividir o plano em duas ou mais Solicitações de Container (dono, 23/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 8).
 */
withTempStore();

const CAP = 68;
const KG = 26_500;

/** [produto, caixas, m³ da caixa, kg da caixa] de cada inspeção. */
type Load = [string, number, number, number];
function inspection(id: string, loads: Load[]): SplittableCandidate {
  const cartons = loads.reduce((a, l) => a + l[1], 0);
  const cbm = loads.reduce((a, l) => a + l[1] * l[2], 0);
  const kg = loads.reduce((a, l) => a + l[1] * l[3], 0);
  return {
    orderId: id,
    orderNumber: 10000024,
    supplierId: "s",
    loadingAddress: "Ningbo 1",
    destinationPort: "SANTOS",
    family: "f",
    originPort: "NINGBO",
    readyAt: null,
    inspectedAt: null,
    lines: [
      {
        itemId: `${id}:shipping`,
        name: loads.map((l) => l[0]).join(", "),
        cartons,
        cbmPerCarton: Math.round(cbm * 1e4) / 1e4 / cartons,
        grossKgPerCarton: kg / cartons,
      },
    ],
    units: loads.map(([name, n, m3, w]) => ({
      lineKey: `${id}-${name}`,
      orderId: id,
      productKey: name,
      name,
      cartons: n,
      cbmPerCarton: m3,
      grossKgPerCarton: w,
      masterQty: 8,
    })),
  };
}

/** O #10000024 de 23/12/2026: três inspeções, 407 m³, 6 containers. */
const real = [
  inspection("i1", [
    ["nove", 3847, 0.0353, 7.2],
    ["seis", 1500, 0.039, 7.2],
    ["bule", 3000, 0.0353, 7.2],
  ]),
  inspection("i2", [
    ["nove", 47, 0.0353, 7.5],
    ["seis", 83, 0.039, 7.5],
  ]),
  inspection("i3", [
    ["seis", 1900, 0.039, 7.7],
    ["bule", 800, 0.0353, 7.7],
  ]),
];

const total = (list: ReadonlyArray<{ cartons: number }>) =>
  list.reduce((a, t) => a + t.cartons, 0);

describe("splitBooking", () => {
  it("reparte o plano real em todas as divisões possíveis, sem perder caixa", () => {
    expect(splittableContainers(real, CAP)).toBe(6);
    for (const sizes of [
      [5, 1],
      [4, 2],
      [3, 3],
      [2, 4],
      [2, 2, 2],
      [1, 2, 3],
    ]) {
      const r = splitBooking(real, sizes, CAP, KG)!;
      expect(r.ok, sizes.join("+")).toBe(true);
      expect(r.loads.map((l) => l.plan.containers)).toEqual(sizes);
      expect(total([...r.loads.flatMap((l) => l.takes), ...r.rest])).toBe(
        8347 + 130 + 2700,
      );
      // Três produtos em N solicitações: no máximo N − 1 cortes.
      expect(r.cutProducts).toBeLessThan(sizes.length);
    }
  });

  it("propõe a divisão que corta menos produtos", () => {
    const sizes = defaultSizes(real, CAP, KG);
    expect(sizes.reduce((a, n) => a + n, 0)).toBe(6);
    const best = splitBooking(real, sizes, CAP, KG)!.cutProducts;
    for (const other of [
      [5, 1],
      [4, 2],
      [3, 3],
    ])
      expect(best).toBeLessThanOrEqual(
        splitBooking(real, other, CAP, KG)!.cutProducts,
      );
  });

  it("não corta quando os produtos inteiros já enchem, e o que sobra fica na fila", () => {
    const list = [
      inspection("a", [
        ["x", 100, 0.68, 10],
        ["y", 100, 0.68, 10],
        ["z", 30, 0.68, 10],
      ]),
    ];
    const r = splitBooking(list, [1, 1], CAP, KG)!;
    expect(r.ok).toBe(true);
    expect(r.cutProducts).toBe(0);
    expect(r.rest.map((t) => t.unit.name)).toEqual(["z"]);
  });

  it("recusa o que não enche e o que passa do peso", () => {
    const list = [inspection("a", [["x", 210, 0.68, 10]])];
    expect(splitBooking(list, [2, 1], CAP, KG)!.ok).toBe(false);
    const heavy = [inspection("a", [["x", 200, 0.68, 300]])];
    expect(splitBooking(heavy, [1, 1], CAP, KG)!.ok).toBe(false);
    expect(splitBooking(list, [], CAP, KG)).toBe(null);
    expect(splitBooking(list, [6, 1], CAP, KG)).toBe(null);
  });
});

describe("uma solicitação só, o resto na fila", () => {
  it("a inspeção de 1,4 container vai com 1", () => {
    const list = [inspection("a", [["x", 140, 0.68, 10]])];
    expect(defaultSizes(list, CAP, KG)).toEqual([1]);
    const r = splitBooking(list, [1], CAP, KG)!;
    expect(r.ok).toBe(true);
    expect(total(r.loads[0].takes)).toBe(100);
    expect(total(r.rest)).toBe(40);
  });

  it("até 5 containers propõe uma só; duas, quando a Wellmix pede", () => {
    const list = [inspection("a", [["x", 340, 0.68, 10]])];
    expect(defaultSizes(list, CAP, KG)).toEqual([3]);
    expect(defaultSizes(list, CAP, KG, 2)).toEqual([2, 1]);
    const small = [inspection("a", [["x", 60, 0.68, 10]])];
    expect(defaultSizes(small, CAP, KG)).toEqual([]);
  });
});

describe("sharePieces", () => {
  it("dá as peças das caixas, com a incompleta na última parte e as cores junto", () => {
    const parts = sharePieces(
      [
        {
          id: "a",
          quantity: 50,
          colors: [
            { color: "Azul", quantity: 20 },
            { color: "Rosa", quantity: 30 },
          ],
        },
        { id: "b", quantity: 45 },
      ],
      [4, 6],
      10,
    );
    expect(parts[0]).toEqual([
      {
        id: "a",
        quantity: 40,
        colors: [
          { color: "Azul", quantity: 20 },
          { color: "Rosa", quantity: 20 },
        ],
      },
    ]);
    expect(parts[1]).toEqual([
      { id: "a", quantity: 10, colors: [{ color: "Rosa", quantity: 10 }] },
      { id: "b", quantity: 45, colors: [] },
    ]);
  });
});

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/freight-booking");
const split = await import("@/lib/services/freight-split");
const { orderCode, countInspections } = await import("@/lib/order-kind");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

describe("saveSplitBookings", () => {
  let admin: User;
  let supplier: User;
  const products: string[] = [];

  beforeAll(async () => {
    const seeded = await seedDemo();
    admin = seeded.users.find((u) => u.role === "admin")!;
    supplier = seeded.users.find((u) => u.partyId === "fornecedor-a")!;
    for (const name of ["Produto X", "Produto Y"])
      products.push(
        (
          await getStore().create("products", {
            name,
            lineId: null,
            masterBoxQty: 10,
            cbm: 0.68,
            netWeightKg: 1,
            grossWeightKg: 1.2,
            active: true,
          } as never)
        ).id,
      );
  });

  /** Pedido (ou inspeção de `root`) aprovado, no Booking e na Produção. */
  async function approved(cartons: [number, number], root?: Order) {
    const store = getStore();
    const order = await store.create("orders", {
      number: root?.number ?? (await store.nextNumber("order_number")),
      requestId: null,
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "INSPECTION",
      currentStageId: null,
      flow: "supplier_request",
      ...(root
        ? { splitOfOrderId: root.id, parentOrderId: root.id, inspectionPart: 1 }
        : {}),
    } as never);
    const keys: string[] = [];
    for (const [i, n] of cartons.entries()) {
      const item = await store.create("order_items", {
        orderId: order.id,
        productId: products[i],
        name: `Produto ${"XY"[i]}`,
        quantity: n * 10,
        unit: "UN",
        unitPrice: 1,
        ...(root ? { sourceItemId: `root-${i}` } : {}),
      } as never);
      keys.push(item.id);
      await store.create("inspection_sheets", {
        orderId: order.id,
        orderItemId: item.id,
        status: "approved",
        photos: {},
        values: {},
        measured: {},
        model: 2,
        review: {},
      } as never);
      await store.create("requirements", {
        orderId: order.id,
        key: `art__${item.id}`,
        milestoneKey: "art",
        label: "Arte",
        type: "check",
        role: "agency",
        status: "done",
        required: true,
      } as never);
    }
    for (const key of ["inspection_sheet_sent", "inspection_sheet_approved"])
      await store.create("requirements", {
        orderId: order.id,
        key,
        milestoneKey: "inspection",
        label: key,
        type: "check",
        role: "supplier",
        status: "done",
        required: true,
      } as never);
    const sum = cartons[0] + cartons[1];
    await store.create("order_shipping", {
      orderId: order.id,
      status: "approved",
      address: "Rua 1, Ningbo",
      originPort: "NINGBO",
      destinationPort: "SANTOS",
      cartons: { [keys[0]]: cartons[0], [keys[1]]: cartons[1] },
      totals: {
        cartons: sum,
        cbm: Math.round(sum * 0.68 * 1e4) / 1e4,
        netKg: sum * 10,
        grossKg: sum * 12,
      },
      boxes: null,
      review: null,
    } as never);
    for (const key of ["booking", "production"])
      await store.create("order_milestones", {
        orderId: order.id,
        key,
        status: "active",
      } as never);
    return order;
  }

  const piecesOf = async (id: string) => {
    const items = await getStore().list("order_items", {
      filter: { orderId: id },
    });
    return Object.fromEntries(items.map((i) => [i.name, i.quantity]));
  };
  const family = async (rootId: string) =>
    (
      await getStore().list("orders", { filter: { splitOfOrderId: rootId } })
    ).sort((a, b) => (a.inspectionPart ?? 0) - (b.inspectionPart ?? 0));

  it("divide a inspeção em partes do mesmo pedido, uma em cada solicitação", async () => {
    const store = getStore();
    const root = await store.create("orders", {
      number: await store.nextNumber("order_number"),
      requestId: null,
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "INSPECTION",
      currentStageId: null,
      flow: "supplier_request",
      splitDoneAt: new Date().toISOString(),
    } as never);
    // 6 containers numa inspeção só: passa do limite de uma solicitação.
    const one = await approved([380, 220], root);
    await expect(
      svc.saveSeaBooking(admin, {
        orderIds: [one.id],
        logisticsId: null,
        notes: null,
      }),
    ).rejects.toThrow("freight_booking_over_max");
    await expect(
      split.saveSplitBookings(supplier, {
        orderIds: [one.id],
        sizes: [3, 3],
        logisticsId: null,
        notes: null,
      }),
    ).rejects.toThrow();
    await expect(
      split.saveSplitBookings(admin, {
        orderIds: [one.id],
        sizes: [5, 2],
        logisticsId: null,
        notes: null,
      }),
    ).rejects.toThrow("freight_booking_split_too_many");
    // Nada mudou com a recusa.
    expect(await family(root.id)).toHaveLength(1);

    const bookings = await split.saveSplitBookings(admin, {
      orderIds: [one.id],
      sizes: [4, 2],
      logisticsId: null,
      notes: null,
    });
    expect(bookings.map((b) => b.containers)).toEqual([4, 2]);
    expect(bookings.map((b) => b.status)).toEqual(["draft", "draft"]);
    const parts = await family(root.id);
    expect(parts.map(orderCode)).toEqual([
      `${root.number}-1A`,
      `${root.number}-1B`,
    ]);
    expect(countInspections(parts)).toBe(1);
    expect(bookings.flatMap((b) => b.orderIds).sort()).toEqual(
      parts.map((p) => p.id).sort(),
    );
    // Nenhuma peça nem caixa se perde, e cada parte leva o que fez.
    const all = await Promise.all(parts.map((p) => piecesOf(p.id)));
    for (const [name, n] of [
      ["Produto X", 3800],
      ["Produto Y", 2200],
    ] as const)
      expect(all.reduce((a, p) => a + (p[name] ?? 0), 0)).toBe(n);
    for (const p of parts) {
      const items = await store.list("order_items", {
        filter: { orderId: p.id },
      });
      expect(items.every((i) => i.sourceItemId?.startsWith("root-"))).toBe(
        true,
      );
      const sheets = await store.list("inspection_sheets", {
        filter: { orderId: p.id },
      });
      expect(sheets.map((s) => s.orderItemId).sort()).toEqual(
        items.map((i) => i.id).sort(),
      );
      const [ship] = await store.list("order_shipping", {
        filter: { orderId: p.id },
      });
      const cartons = Object.values(ship.cartons ?? {}).reduce(
        (a, n) => a + n,
        0,
      );
      expect(ship.totals?.cartons).toBe(cartons);
      expect(items.reduce((a, i) => a + i.quantity, 0)).toBe(cartons * 10);
      const open = await store.list("order_milestones", {
        filter: { orderId: p.id, status: "active" },
      });
      expect(open.map((m) => m.key).sort()).toEqual(["booking", "production"]);
    }
  });

  it("uma inspeção de 1,4 container: pendência, 1 vai e o resto fica na fila", async () => {
    const order = await approved([90, 50]);
    const [group] = (await svc.bookingPool(admin)).groups.filter((g) =>
      g.candidates.some((c) => c.orderId === order.id),
    );
    // Sozinha na fila: nenhuma combinação inteira fecha.
    expect(group.candidates).toHaveLength(1);
    expect(group.suggestion).toBeNull();
    const tasks = await svc.rebuildFreightBookingTasks();
    expect(tasks.map((d) => d.values.containers)).toContain(1);
    const [only, ...more] = await split.saveSplitBookings(admin, {
      orderIds: [order.id],
      sizes: [1],
      logisticsId: null,
      notes: null,
    });
    expect(more).toEqual([]);
    expect(only.containers).toBe(1);
    const parts = await family(order.id);
    expect(parts).toHaveLength(2);
    const queue = (await svc.bookingPool(admin)).groups
      .flatMap((g) => g.candidates)
      .map((c) => c.orderId);
    const rest = parts.find((p) => !only.orderIds.includes(p.id))!;
    expect(queue).toEqual([rest.id]);
    // O que sobrou não enche container: a pendência sai.
    expect(await svc.rebuildFreightBookingTasks()).toEqual([]);
    const pieces = await Promise.all(parts.map((p) => piecesOf(p.id)));
    expect(
      pieces.flatMap((p) => Object.values(p)).reduce((a, n) => a + n, 0),
    ).toBe(1400);
  });

  it("o pedido inspecionado inteiro ganha as partes; o resto fica na fila", async () => {
    const store = getStore();
    const order = await approved([150, 90]);
    const bookings = await split.saveSplitBookings(admin, {
      orderIds: [order.id],
      sizes: [1, 1],
      logisticsId: null,
      notes: null,
    });
    const parts = await family(order.id);
    expect(parts.map((p) => p.inspectionLabel)).toEqual(["1A", "1B", "1C"]);
    // O pedido não muda.
    expect(await piecesOf(order.id)).toEqual({
      "Produto X": 1500,
      "Produto Y": 900,
    });
    expect((await store.get("orders", order.id))?.splitDoneAt).toBeTruthy();
    const queue = (await svc.bookingPool(admin)).groups
      .flatMap((g) => g.candidates)
      .map((c) => c.orderId);
    const booked = bookings.flatMap((b) => b.orderIds);
    const rest = parts.filter((p) => !booked.includes(p.id));
    expect(rest).toHaveLength(1);
    expect(queue).toContain(rest[0].id);
    expect(queue).not.toContain(order.id);
  });
});

describe("passar produtos entre os containers à mão (dono, 28/12/2026)", () => {
  const start = splitBooking(real, [5, 1], CAP, KG)!;
  const base = manualOf(start);
  const cartonsOf = (split: typeof base) =>
    split.flat().reduce((a, t) => a + t.cartons, 0);

  it("a divisão do portal, sem mudança, dá o mesmo resultado", () => {
    const same = splitFromManual(real, [5, 1], base, CAP, KG)!;
    expect(same.loads.map((l) => total(l.takes))).toEqual(
      start.loads.map((l) => total(l.takes)),
    );
    expect(total(same.rest)).toBe(total(start.rest));
  });

  it("passa só uma parte das caixas e não perde nenhuma", () => {
    const take = start.loads[0].takes[0];
    const moved = moveCartons(base, [take.unit], 0, 2, 10);
    expect(cartonsOf(moved)).toBe(cartonsOf(base));
    const result = splitFromManual(real, [5, 1], moved, CAP, KG)!;
    expect(total(result.loads[0].takes)).toBe(total(start.loads[0].takes) - 10);
    expect(total(result.rest)).toBe(total(start.rest) + 10);
  });

  it("recusa caixas a mais, a menos ou de produto que não foi marcado", () => {
    const less = base.map((p) => p.map((t) => ({ ...t })));
    less[0][0].cartons -= 1;
    expect(splitFromManual(real, [5, 1], less, CAP, KG)).toBeNull();
    const other = [...base.slice(0, -1), [{ ...base[0][0], orderId: "x" }]];
    expect(splitFromManual(real, [5, 1], other, CAP, KG)).toBeNull();
    expect(splitFromManual(real, [5], base, CAP, KG)).toBeNull();
  });

  it("a inspeção que não se divide só passa inteira", () => {
    const whole = { orderId: "w", lineKey: null };
    const split = [[{ ...whole, cartons: 100 }], []];
    expect(moveCartons(split, [whole], 0, 1, 40)).toEqual(split);
    expect(moveCartons(split, [whole], 0, 1, 100)).toEqual([
      [],
      [{ ...whole, cartons: 100 }],
    ]);
  });
});
