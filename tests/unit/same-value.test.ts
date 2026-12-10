import { describe, expect, it } from "vitest";

import { sameValue } from "@/lib/same-value";

describe("sameValue", () => {
  it("ignora a ordem das chaves e os campos vazios", () => {
    expect(
      sameValue(
        { key: "PRETO|1", units: 1, mix: false, art: null, n: { b: 1, a: 2 } },
        { n: { a: 2, b: 1 }, mix: false, units: 1, key: "PRETO|1" },
      ),
    ).toBe(true);
    expect(sameValue(null, undefined)).toBe(true);
  });
  it("vê a mudança de verdade", () => {
    expect(sameValue({ units: 1 }, { units: 2 })).toBe(false);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
  });
});
