import { describe, expect, it } from "vitest";
import {
  requestClosed,
  requestDecided,
  requestOrderState,
} from "@/lib/supplier-request-closing";
import type { SupplierRequest } from "@/lib/db/schema";

/*
 * Abas da lista de solicitações ao fornecedor e "Gerar pedido" (dono,
 * 18/11/2026): encerrada quando todos os produtos foram decididos e, desde
 * 24/11/2026, com a amostra dos aprovados aprovada; vira pedido só com todos
 * os aprovados cadastrados e com a amostra aprovada.
 */
type Row = Parameters<typeof requestOrderState>[0][number];
const AT = "2026-11-18T10:00:00.000Z";
const sample = (status: string) =>
  ({
    status,
    round: 1,
    openedAt: AT,
    files: [],
    history: [],
  }) as unknown as SupplierRequest["sampling"];
const row = (over: Partial<Row>): Row => ({
  id: "r1",
  status: "approved",
  productId: "p1",
  orderId: null,
  decidedAt: AT,
  updatedAt: AT,
  sampling: sample("approved"),
  // "Necessita amostragem" (dono, 27/11/2026): marcada nestes casos.
  samplingNeed: "yes",
  ...over,
});

describe("requestDecided", () => {
  it("só com todos os produtos decididos", () => {
    expect(requestDecided([])).toBe(false);
    expect(
      requestDecided([row({}), row({ status: "answered", sampling: null })]),
    ).toBe(false);
    expect(requestDecided([row({ status: "open", sampling: null })])).toBe(
      false,
    );
    expect(
      requestDecided([
        row({}),
        row({ status: "declined", sampling: null }),
        row({ status: "cancelled", sampling: null }),
      ]),
    ).toBe(true);
  });

  it("aprovada: a amostragem fecha e a consulta decide (dono, 10/12/2026)", () => {
    // Antes (24/11/2026), a aprovada com a amostra pendente seguia em andamento.
    expect(requestDecided([row({ sampling: sample("pending") })])).toBe(true);
    expect(requestDecided([row({ sampling: sample("submitted") })])).toBe(true);
    expect(requestDecided([row({ sampling: sample("rejected") })])).toBe(true);
    expect(requestDecided([row({ sampling: null })])).toBe(true);
    // Sem "Necessita amostragem" (o padrão desde 27/11/2026), nada espera
    // a amostra: encerrada.
    expect(requestDecided([row({ sampling: null, samplingNeed: null })])).toBe(
      true,
    );
    expect(
      requestDecided([
        row({ sampling: sample("pending"), samplingNeed: "no" }),
      ]),
    ).toBe(true);
    // Dispensada (o conhecido do produto) ou já num pedido: encerrada.
    const skipped = {
      ...sample("approved")!,
      skipped: true,
    } as SupplierRequest["sampling"];
    expect(requestDecided([row({ sampling: skipped })])).toBe(true);
    expect(
      requestDecided([row({ sampling: sample("pending"), orderId: "o1" })]),
    ).toBe(true);
    // Um produto aprovado com a amostra pendente não segura mais a
    // solicitação (dono, 10/12/2026).
    expect(
      requestDecided([
        row({ id: "a" }),
        row({ id: "b", sampling: sample("pending") }),
      ]),
    ).toBe(true);
  });
});

describe("requestClosed", () => {
  it("a aprovada só encerra depois de virar pedido (dono, 28/12/2026)", () => {
    expect(requestClosed([row({})])).toBe(false);
    expect(requestClosed([row({ productId: null })])).toBe(false);
    expect(requestClosed([row({ orderId: "o1" })])).toBe(true);
    expect(
      requestClosed([
        row({ orderId: "o1" }),
        row({ status: "declined", sampling: null }),
      ]),
    ).toBe(true);
    expect(requestClosed([row({ status: "cancelled" })])).toBe(true);
    expect(requestClosed([])).toBe(false);
  });
});

describe("requestOrderState", () => {
  it("pronta com os aprovados fora de pedido", () => {
    expect(
      requestOrderState([
        row({ id: "a" }),
        row({ id: "b", status: "declined", productId: null, sampling: null }),
        row({ id: "c", orderId: "o1" }),
      ]),
    ).toEqual({ kind: "ready", requestIds: ["a"] });
  });
  it("falta cadastrar o produto", () => {
    expect(
      requestOrderState([row({ id: "a" }), row({ id: "b", productId: null })]),
    ).toEqual({ kind: "missingProduct", missing: 1 });
  });
  it("amostra ainda não aprovada não espera mais (dono, 10/12/2026)", () => {
    expect(requestOrderState([row({ sampling: sample("submitted") })])).toEqual(
      { kind: "ready", requestIds: ["r1"] },
    );
  });
  it("já em pedido ou sem aprovados", () => {
    expect(requestOrderState([row({ orderId: "o1" })])).toEqual({
      kind: "ordered",
    });
    expect(requestOrderState([row({ status: "declined" })])).toEqual({
      kind: "none",
    });
  });
});
