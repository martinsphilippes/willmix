import { describe, expect, it } from "vitest";
import {
  attachViewLens,
  isProfileView,
  ownsParty,
  ownsRequester,
  ownsUser,
  partyFilter,
  requesterScope,
  userFilter,
  VIEW_ID,
} from "@/lib/auth/profile-view";
import { canViewOrder, canViewRequest } from "@/lib/auth/permissions";
import { NOT_NULL, rowMatcher } from "@/lib/db/store";
import type { Order, Request, User } from "@/lib/db/schema";

/*
 * Visão por perfil do administrador (dono, 03/12/2026; docs/PROFILE_VIEW.md):
 * a lente do perfil vale como "dona" de tudo do perfil; o login normal
 * continua com a comparação de sempre.
 */
const normal = { id: "u1", partyId: "p1" };
function lens(partyIds: string[] | null, userIds: string[]) {
  const user = { id: VIEW_ID, partyId: VIEW_ID };
  attachViewLens(user, {
    key: "role:supplier",
    label: "Fornecedor",
    adminId: "admin",
    partyIds: partyIds ? new Set(partyIds) : null,
    userIds: new Set(userIds),
  });
  return user;
}

describe("visão por perfil", () => {
  it("login normal: a comparação de sempre", () => {
    expect(isProfileView(normal)).toBe(false);
    expect(ownsParty(normal, "p1")).toBe(true);
    expect(ownsParty(normal, "p2")).toBe(false);
    expect(partyFilter(normal)).toBe("p1");
    expect(ownsUser(normal, "u1")).toBe(true);
    expect(ownsUser(normal, "u2")).toBe(false);
    expect(userFilter(normal)).toBe("u1");
    expect(ownsRequester(normal, "u2")).toBe(false);
    expect(requesterScope(normal, "requestedByUserId")).toEqual({
      requestedByUserId: "u1",
    });
  });

  it("lente com os parceiros do perfil (também os sem login)", () => {
    const user = lens(["s1", "s2"], ["u7"]);
    expect(isProfileView(user)).toBe(true);
    expect(ownsParty(user, "s2")).toBe(true);
    expect(ownsParty(user, "x")).toBe(false);
    expect(ownsParty(user, null)).toBe(false);
    expect(partyFilter(user)).toEqual(["s1", "s2"]);
    expect(ownsUser(user, "u7")).toBe(true);
    expect(ownsUser(user, "u8")).toBe(false);
    expect(userFilter(user)).toEqual(["u7"]);
    // A separação por login do cliente não vale na lente.
    expect(ownsRequester(user, "qualquer")).toBe(true);
    expect(requesterScope(user, "requestedByUserId")).toEqual({});
  });

  it("lente de qualquer parceiro: filtro 'preenchido'", () => {
    const user = lens(null, []);
    expect(ownsParty(user, "c1")).toBe(true);
    expect(partyFilter(user)).toBe(NOT_NULL);
    const match = rowMatcher<{ customerId: string | null }>({
      customerId: NOT_NULL,
    });
    expect(match({ customerId: "c1" })).toBe(true);
    expect(match({ customerId: null })).toBe(false);
    expect(userFilter(user)).toEqual(["~none"]);
  });

  it("pedidos e solicitações de todos do perfil", () => {
    const customer = {
      ...lens(null, []),
      role: "customer",
    } as unknown as User;
    attachViewLens(customer, {
      key: "role:customer",
      label: "Cliente",
      adminId: "admin",
      partyIds: null,
      userIds: new Set(),
    });
    const order = {
      customerId: "c9",
      requestedByUserId: null,
    } as unknown as Order;
    expect(canViewOrder(customer, order)).toBe(true);
    expect(
      canViewOrder(customer, {
        ...order,
        customerId: null,
      } as unknown as Order),
    ).toBe(false);
    const request = {
      customerId: "c9",
      requestedForUserId: "outro",
      createdByUserId: "wellmix",
      orderTerms: null,
    } as unknown as Request;
    expect(canViewRequest(customer, request)).toBe(true);
  });
});
