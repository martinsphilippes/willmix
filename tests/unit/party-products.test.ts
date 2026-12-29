import { describe, expect, it } from "vitest";
import { pagePartyProducts, partyQuadros } from "@/lib/party-products";

describe("quadros da ficha do parceiro por tipo (dono, 07/12/2026)", () => {
  it("Trading e Supplier: Produtos e Visitas, sem Certificações", () => {
    for (const type of ["trading", "supplier_partner"]) {
      expect(partyQuadros(type)).toEqual({
        products: true,
        visits: true,
        certifications: false,
      });
    }
  });
  it("Factory: Visitas e Certificações, sem Produtos", () => {
    expect(partyQuadros("factory")).toEqual({
      products: false,
      visits: true,
      certifications: true,
    });
  });
  it("Fornecedor antigo: os três, como antes", () => {
    expect(partyQuadros("supplier")).toEqual({
      products: true,
      visits: true,
      certifications: true,
    });
  });
  it("cliente e outros tipos: nenhum", () => {
    for (const type of ["customer", "carrier", null]) {
      expect(partyQuadros(type)).toEqual({
        products: false,
        visits: false,
        certifications: false,
      });
    }
  });
});

describe("página do quadro Produtos", () => {
  const rows = Array.from({ length: 120 }, (_, i) => ({
    product: {
      name: `Produto ${String(i + 1).padStart(3, "0")}`,
      sku: `WX${i + 1}`,
    },
    code: i === 7 ? "FAB-777" : null,
  }));

  it("50 por página, com o total e a última página menor", () => {
    const first = pagePartyProducts(rows, { size: 50, q: "", page: 1 });
    expect(first.rows).toHaveLength(50);
    expect(first.pages).toBe(3);
    expect(first.matched).toBe(120);
    const last = pagePartyProducts(rows, { size: 50, q: "", page: 3 });
    expect(last.rows).toHaveLength(20);
    expect(last.rows[0].product.name).toBe("Produto 101");
  });

  it("página fora do intervalo cai na primeira ou na última", () => {
    expect(pagePartyProducts(rows, { size: 50, q: "", page: 99 }).page).toBe(3);
    expect(pagePartyProducts(rows, { size: 50, q: "", page: 0 }).page).toBe(1);
    expect(pagePartyProducts(rows, { size: 50, q: "", page: NaN }).page).toBe(
      1,
    );
  });

  it("busca por nome, SKU ou código do fornecedor, sem acento", () => {
    expect(
      pagePartyProducts(rows, { size: 50, q: "fab-777", page: 1 }).rows,
    ).toEqual([rows[7]]);
    expect(
      pagePartyProducts(rows, { size: 50, q: "wx120", page: 1 }).matched,
    ).toBe(1);
    expect(
      pagePartyProducts(rows, { size: 50, q: "120 PRODÚTO", page: 1 }).rows,
    ).toEqual([rows[119]]);
    const none = pagePartyProducts(rows, { size: 50, q: "nada", page: 1 });
    expect(none).toMatchObject({ matched: 0, pages: 1, rows: [] });
  });
});
