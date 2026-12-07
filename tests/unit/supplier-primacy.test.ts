import { describe, expect, it } from "vitest";
import {
  bookSupplierGap,
  bookSupplierId,
  factoryAuthKeys,
  factoryAuthorizedFor,
  isFactoryParty,
} from "@/lib/supplier-primacy";
import { recipientVerdict } from "@/lib/purchase-recipients";
import { bookingRecipientId } from "@/lib/booking-lots";

/*
 * Primazia do Supplier e autorização da Factory (dono, 04/12/2026;
 * docs/SUPPLIER_PRIMACY.md).
 */

const auth = (
  partyId: string,
  scope: "book" | "book_item" | "product",
  refId: string,
  revokedAt: string | null = null,
) => ({ partyId, scope, refId, revokedAt });

describe("Factory só age com autorização", () => {
  it("reconhece a Factory pelo tipo", () => {
    expect(isFactoryParty({ type: "factory" })).toBe(true);
    expect(isFactoryParty({ type: "supplier" })).toBe(false);
    expect(isFactoryParty(null)).toBe(false);
  });

  it("sem autorização, não age", () => {
    expect(factoryAuthorizedFor("f1", { lotId: "L1" }, [])).toBe(false);
  });

  it("a autorização do book cobre o book e os itens dele", () => {
    const all = [auth("f1", "book", "L1")];
    expect(factoryAuthorizedFor("f1", { lotId: "L1" }, all)).toBe(true);
    expect(
      factoryAuthorizedFor("f1", { lotId: "L1", bookingItemId: "I9" }, all),
    ).toBe(true);
    expect(factoryAuthorizedFor("f1", { lotId: "L2" }, all)).toBe(false);
    expect(factoryAuthorizedFor("f2", { lotId: "L1" }, all)).toBe(false);
  });

  it("a do item vale só para o item", () => {
    const all = [auth("f1", "book_item", "I1")];
    expect(
      factoryAuthorizedFor("f1", { lotId: "L1", bookingItemId: "I1" }, all),
    ).toBe(true);
    expect(
      factoryAuthorizedFor("f1", { lotId: "L1", bookingItemId: "I2" }, all),
    ).toBe(false);
  });

  it("com vários produtos, todos precisam estar autorizados", () => {
    const all = [auth("f1", "product", "P1")];
    expect(factoryAuthorizedFor("f1", { productIds: ["P1"] }, all)).toBe(true);
    expect(factoryAuthorizedFor("f1", { productIds: ["P1", "P2"] }, all)).toBe(
      false,
    );
  });

  it("autorização revogada não vale", () => {
    const all = [auth("f1", "book", "L1", "2026-12-04T10:00:00Z")];
    expect(factoryAuthorizedFor("f1", { lotId: "L1" }, all)).toBe(false);
  });

  it("as chaves vão na ordem book, item, produto", () => {
    expect(
      factoryAuthKeys({ lotId: "L", bookingItemId: "I", productIds: ["P"] }),
    ).toEqual([
      { scope: "book", refId: "L" },
      { scope: "book_item", refId: "I" },
      { scope: "product", refId: "P" },
    ]);
  });
});

describe("Supplier do book", () => {
  it("a consulta vai só para o Supplier, nunca para a fábrica por falta dele", () => {
    expect(bookingRecipientId({ partnerId: "s1", supplierId: "f1" })).toBe(
      "s1",
    );
    expect(bookingRecipientId({ partnerId: null, supplierId: "f1" })).toBe(
      null,
    );
  });

  it("a Factory como responsável só vale com a autorização do book", () => {
    const factory = { id: "f1", type: "factory" as const };
    expect(bookSupplierId({ partnerId: "f1" }, factory, false)).toBe(null);
    expect(bookSupplierId({ partnerId: "f1" }, factory, true)).toBe("f1");
    expect(
      bookSupplierId(
        { partnerId: "s1" },
        { id: "s1", type: "supplier" },
        false,
      ),
    ).toBe("s1");
  });

  it("diz o que falta para o book fechar e a consulta sair", () => {
    const supplier = { type: "supplier" as const };
    const factory = { type: "factory" as const };
    expect(
      bookSupplierGap({
        partnerId: null,
        partner: null,
        factoryOk: false,
        hasLogin: false,
      }),
    ).toBe("no_supplier");
    expect(
      bookSupplierGap({
        partnerId: "f1",
        partner: factory,
        factoryOk: false,
        hasLogin: true,
      }),
    ).toBe("factory_unauthorized");
    expect(
      bookSupplierGap({
        partnerId: "s1",
        partner: supplier,
        factoryOk: false,
        hasLogin: false,
      }),
    ).toBe("no_login");
    expect(
      bookSupplierGap({
        partnerId: "s1",
        partner: supplier,
        factoryOk: false,
        hasLogin: true,
      }),
    ).toBe(null);
  });
});

describe("Convite de cotação", () => {
  const base = {
    type: "factory",
    active: true,
    typeActive: true,
    logins: 1,
    quotesScreen: true,
    loginsWithEmail: 1,
  };
  it("Factory sem autorização não está apta", () => {
    const v = recipientVerdict({ ...base, factoryAuthorized: false });
    expect(v.ok).toBe(false);
    expect(v.issues).toContain("factory_unauthorized");
  });
  it("Factory autorizada está apta", () => {
    expect(recipientVerdict({ ...base, factoryAuthorized: true }).ok).toBe(
      true,
    );
  });
  it("quem não é Factory não muda", () => {
    expect(recipientVerdict({ ...base, type: "supplier" }).ok).toBe(true);
  });
});
