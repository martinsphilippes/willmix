import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  productSortParam,
  readProductSort,
  sortProductsBy,
} from "@/lib/services/product-list";

/*
 * Produtos: clicar no cabeçalho ordena o catálogo filtrado inteiro, e não só
 * a página (dono, 06/12/2026).
 */

type Row = { id: string; name: string | null; moq: number | null };

const rows: Row[] = [
  { id: "a", name: "Órgão", moq: 10 },
  { id: "b", name: "abacaxi", moq: null },
  { id: "c", name: "—", moq: 2 },
  { id: "d", name: "Item 10", moq: 100 },
  { id: "e", name: "Item 2", moq: 2 },
  { id: "f", name: null, moq: 5 },
];

const value = (p: Row, key: string) =>
  key === "moq" ? p.moq : key === "name" ? p.name : null;
const ids = (list: Row[]) => list.map((r) => r.id);

describe("ordem pela coluna da lista de produtos", () => {
  it("lê ?sort=coluna e ?sort=-coluna; coluna desconhecida não ordena", () => {
    expect(
      readProductSort({ sort: "supplierSku" }, { seesPrice: false }),
    ).toEqual({ key: "supplierSku", desc: false });
    // A coluna SKU saiu (o código fica embaixo do nome): a ordem dela também.
    expect(readProductSort({ sort: "sku" }, { seesPrice: true })).toBeNull();
    expect(readProductSort({ sort: "-cbm" }, { seesPrice: false })).toEqual({
      key: "cbm",
      desc: true,
    });
    expect(
      readProductSort({ sort: "moq", dir: "desc" }, { seesPrice: false }),
    ).toEqual({ key: "moq", desc: true });
    expect(readProductSort({ sort: "notes" }, { seesPrice: true })).toBeNull();
    expect(readProductSort({}, { seesPrice: true })).toBeNull();
  });

  it("o preço só ordena para quem vê o preço de compra", () => {
    expect(readProductSort({ sort: "price" }, { seesPrice: false })).toBeNull();
    expect(
      readProductSort({ sort: "-price" }, { seesPrice: false }),
    ).toBeNull();
    expect(readProductSort({ sort: "-price" }, { seesPrice: true })).toEqual({
      key: "price",
      desc: true,
    });
  });

  it("escreve a ordem no endereço", () => {
    expect(productSortParam(null)).toBeNull();
    expect(productSortParam({ key: "moq", desc: false })).toBe("moq");
    expect(productSortParam({ key: "moq", desc: true })).toBe("-moq");
  });

  it("texto sem acento nem caixa, com número natural; vazio e — no fim", () => {
    const asc = sortProductsBy(rows, { key: "name", desc: false }, value);
    expect(ids(asc)).toEqual(["b", "e", "d", "a", "c", "f"]);
    const desc = sortProductsBy(rows, { key: "name", desc: true }, value);
    expect(ids(desc)).toEqual(["a", "d", "e", "b", "c", "f"]);
  });

  it("número pelo valor; vazio no fim; empate na ordem de antes", () => {
    const asc = sortProductsBy(rows, { key: "moq", desc: false }, value);
    expect(ids(asc)).toEqual(["c", "e", "f", "a", "d", "b"]);
    const desc = sortProductsBy(rows, { key: "moq", desc: true }, value);
    expect(ids(desc)).toEqual(["d", "a", "f", "c", "e", "b"]);
  });

  it("sem ordem de coluna, devolve a lista como veio (cópia)", () => {
    const out = sortProductsBy(rows, null, value);
    expect(ids(out)).toEqual(ids(rows));
    expect(out).not.toBe(rows);
  });
});
