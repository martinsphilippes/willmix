import { describe, expect, it } from "vitest";
import {
  inPartnersPlace,
  isPartnerActor,
  partnerOnOrder,
} from "@/lib/auth/partner-acts";
import { canSubmitRequirement } from "@/lib/workflow/engine";
import { actsAs } from "@/lib/services/import-flow";
import { canDo } from "@/lib/services/shipping-docs";
import { canSendCommercialPhoto } from "@/lib/services/commercial-photo";
import { canSendRealMedia } from "@/lib/services/sample-flow";
import { isProductionSupplier } from "@/lib/services/production";
import type { Order, Role, User } from "@/lib/db";

/*
 * O que é do parceiro, só ele registra (dono, 02/01/2027; docs/ACCESS.md).
 */
const user = (role: Role, partyId: string | null = null) =>
  ({ id: `u-${role}`, role, partyId, active: true }) as unknown as User;
const admin = user("admin");
const operator = user("operator");

const full = {
  id: "o1",
  flow: "supplier_request",
  supplierId: "sup",
  agencyId: "age",
  brokerId: "bro",
  carrierId: "car",
  comexId: "com",
  logisticsId: "log",
  ocpId: "ocp",
  marketingAgencyId: "mkt",
} as unknown as Order;
const bare = { id: "o2", flow: "supplier_request" } as unknown as Order;

const PARTNERS = [
  ["supplier", "sup"],
  ["agency", "age"],
  ["broker", "bro"],
  ["carrier", "car"],
  ["comex", "com"],
  ["logistics", "log"],
  ["ocp", "ocp"],
] as const;

describe("o que é do parceiro, só ele registra", () => {
  it.each(PARTNERS)("item do papel %s", (role, partyId) => {
    const item = { key: "item_x", role, type: "text" } as never;
    for (const who of [admin, operator]) {
      expect(inPartnersPlace(who, full, role)).toBe(true);
      expect(canSubmitRequirement(who, full, item)).toBe(false);
      // Sem o parceiro no pedido, não há de quem ser a vez.
      expect(inPartnersPlace(who, bare, role)).toBe(false);
    }
    expect(canSubmitRequirement(user(role, partyId), full, item)).toBe(true);
    expect(canSubmitRequirement(user(role, "outro"), full, item)).toBe(false);
    expect(canSubmitRequirement(admin, bare, item)).toBe(true);
  });

  it("certificado e arte das raias: do dono da raia, não do papel gravado", () => {
    for (const key of ["certificate__i1", "art__i1", "art_final__i1"])
      expect(
        canSubmitRequirement(admin, full, {
          key,
          role: "operator",
          type: "file",
        } as never),
      ).toBe(false);
  });

  it("passos da importação", () => {
    for (const actor of [
      "supplier",
      "agency",
      "comex",
      "logistics",
      "ocp",
    ] as const) {
      expect(actsAs(admin, full, actor)).toBe(false);
      expect(actsAs(operator, full, actor)).toBe(false);
      expect(actsAs(admin, bare, actor)).toBe(true);
    }
    expect(actsAs(admin, full, "wellmix")).toBe(true);
  });

  it("documentos de carga, fotos e produção", () => {
    expect(canDo(admin, full, "bl")).toBe(false);
    expect(canDo(admin, full, "invoice")).toBe(false);
    expect(canDo(user("supplier", "sup"), full, "invoice")).toBe(true);
    expect(canSendCommercialPhoto(admin, full)).toBe(false);
    expect(canSendCommercialPhoto(admin, bare)).toBe(true);
    expect(canSendRealMedia(admin, full)).toBe(false);
    expect(canSendRealMedia(admin, bare)).toBe(true);
    expect(isProductionSupplier(admin, full)).toBe(false);
  });

  it("companhia marítima e cliente ficam fora da regra", () => {
    expect(isPartnerActor("shipping_line")).toBe(false);
    expect(isPartnerActor("customer")).toBe(false);
    expect(partnerOnOrder(full, "customer")).toBe(false);
  });
});
