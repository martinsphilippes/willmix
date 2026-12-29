import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import type { User } from "@/lib/db";

withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { audit } = await import("@/lib/services/audit");
const { itemHistory } = await import("@/lib/services/item-history");

let admin: User;
let supplier: User;
let agency: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  const by = (email: string) => users.find((u) => u.email === email)!;
  admin = by("admin@wellmix.com");
  supplier = by("supplier.a@china.com");
  agency = by("agencia@design.com");
  await audit(admin, "order.signed", "order", "p1", "USD 1,25 por peça");
  await audit(supplier, "order.signed", "order", "p1", "assinou");
  await audit(null, "order.create_purchase", "order", "p1", "criado");
  await audit(admin, "order.incoterm", "order", "p1", "FOB");
});

describe("histórico da tela de um item (dono, 28/12/2026)", () => {
  it("só as ações da tela, sem o resumo gravado (pode ter preço)", async () => {
    const rows = await itemHistory(admin, "contract", "order", ["p1"]);
    expect(rows.map((r) => r.action).sort()).toEqual([
      "order.create_purchase",
      "order.signed",
      "order.signed",
    ]);
    expect(JSON.stringify(rows)).not.toContain("1,25");
  });

  it("quem é de fora não vê o que outro parceiro fez", async () => {
    const own = await itemHistory(supplier, "contract", "order", ["p1"]);
    expect(own).toHaveLength(3);
    const other = await itemHistory(agency, "contract", "order", ["p1"]);
    expect(other.map((r) => r.actor?.name)).not.toContain(supplier.name);
    expect(other).toHaveLength(2);
  });

  it("com data de início, só o que veio depois", async () => {
    expect(
      await itemHistory(admin, "contract", "order", ["p1"], "2999-01-01"),
    ).toEqual([]);
    expect(await getStore().list("audit_log")).not.toHaveLength(0);
  });
});
