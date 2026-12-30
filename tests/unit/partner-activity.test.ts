import { describe, expect, it } from "vitest";
import {
  activityMonths,
  activityValue,
  priceFor,
  valueServices,
  type ActivityFact,
  type PriceRule,
} from "@/lib/partner-activity";

/* Atividades do time e valor pela tabela de preços (docs/PARTNER_DASHBOARDS.md). */
const TODAY = "2026-12-30";
const fact = (over: Partial<ActivityFact> = {}): ActivityFact => ({
  party: "ag1",
  role: "agency",
  user: "u1",
  step: "order/art",
  key: "art",
  label: "Artwork",
  orderId: "o1",
  number: 10000001,
  lineId: "l1",
  supplierId: "s1",
  link: "/app/orders/o1",
  start: "2026-12-01",
  due: "2026-12-10",
  done: "2026-12-08",
  ...over,
});
const rule = (over: Partial<PriceRule> = {}): PriceRule => ({
  id: "p1",
  role: "agency",
  partyId: null,
  step: null,
  familyCode: null,
  lineId: null,
  supplierId: null,
  unit: "order",
  price: 100,
  currency: "BRL",
  validFrom: null,
  validTo: null,
  active: true,
  ...over,
});
const range = { from: "2026-12-01", to: TODAY };
const FAMILY = new Map([["l1", "F1"]]);

describe("atividades do time", () => {
  const facts = [
    fact(),
    fact({ done: "2026-12-20" }),
    fact({ due: null, start: null, done: "2026-12-05" }),
    fact({ done: null, user: null, due: "2026-12-20" }),
    fact({ done: null, user: null, due: "2027-01-20" }),
    fact({ done: null, user: null, due: null }),
  ];
  const v = (m: Parameters<typeof activityValue>[1]) =>
    activityValue(facts, m, range, TODAY);

  it("conta concluídas, prazo, tempo, abertas e atrasadas", () => {
    expect(v("done")).toBe(3);
    // A sem prazo não entra na conta do prazo.
    expect(v("onTime")).toBe(0.5);
    expect(v("leadTime")).toBe((7 + 19) / 2);
    expect(v("open")).toBe(3);
    expect(v("late")).toBe(1);
    expect(activityValue([], "onTime", range, TODAY)).toBeNull();
  });

  it("as colunas cobrem o período ou o mês do prazo do que está em aberto", () => {
    expect(
      activityMonths(facts, { from: "2026-10-31", to: TODAY }, TODAY, false),
    ).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(activityMonths(facts, range, TODAY, true)).toEqual([
      "2026-12",
      "2027-01",
      "none",
    ]);
  });
});

describe("tabela de preços", () => {
  const dims = {
    role: "agency",
    party: "ag1",
    step: "order/art",
    familyCode: "F1",
    lineId: "l1",
    supplierId: "s1",
    day: TODAY,
  };

  it("vence a linha mais específica; a de outro parceiro, fora da validade ou inativa não vale", () => {
    const rules = [
      rule({ id: "all" }),
      rule({ id: "step", step: "order/art" }),
      rule({ id: "fine", step: "order/art", lineId: "l1", supplierId: "s1" }),
      rule({ id: "other", partyId: "ag2" }),
      rule({ id: "old", partyId: "ag1", validTo: "2026-01-01" }),
      rule({ id: "off", partyId: "ag1", active: false }),
    ];
    expect(priceFor(rules, dims)?.id).toBe("fine");
    expect(
      priceFor([...rules, rule({ id: "mine", partyId: "ag1" })], dims)?.id,
    ).toBe("mine");
    expect(priceFor(rules, { ...dims, role: "ocp" })).toBeNull();
  });

  it("por pedido conta uma vez; com algo em aberto, é previsto", () => {
    const facts = [
      fact(),
      fact({ key: "art2", done: "2026-12-12" }),
      fact({ orderId: "o2" }),
      fact({ orderId: "o2", done: null, due: "2027-01-15" }),
      fact({ role: "ocp" }),
    ];
    const { values, unpriced } = valueServices(facts, [rule()], FAMILY, TODAY);
    expect(unpriced).toBe(1);
    expect(values.map((v) => [v.state, v.day, v.value])).toEqual([
      ["done", "2026-12-12", 100],
      ["planned", "2027-01-15", 100],
    ]);
    const each = valueServices(
      facts.slice(0, 2),
      [rule({ unit: "activity", familyCode: "F1", price: 30 })],
      FAMILY,
      TODAY,
    );
    expect(each.values.map((v) => v.value)).toEqual([30, 30]);
  });
});
