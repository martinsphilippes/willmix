import { describe, expect, it } from "vitest";
import { REJECT_NOTE_MIN, rejectNoteOk } from "@/lib/workflow/reject-note";
import { stepChatRoles } from "@/components/order-step-chat";
import { sameChatTarget } from "@/lib/chat-target";

/*
 * Tela do produto no passo Arte (dono, 05/12/2026): reprovar pede o motivo
 * (10+ caracteres), a conversa da arte é só com a agência e a conversa presa
 * ao produto continua sendo a mesma conversa do item.
 */
describe("passo Arte: reprovar, conversa e produto", () => {
  it("reprovar pede o motivo com pelo menos 10 caracteres", () => {
    expect(REJECT_NOTE_MIN).toBe(10);
    expect(rejectNoteOk(null)).toBe(false);
    expect(rejectNoteOk("   ")).toBe(false);
    expect(rejectNoteOk("curto")).toBe(false);
    expect(rejectNoteOk("  123456789  ")).toBe(false);
    expect(rejectNoteOk("cor errada")).toBe(true);
  });

  it("no passo Arte a Wellmix conversa só com a agência", () => {
    expect(stepChatRoles("order/art")).toEqual(["agency"]);
    expect(stepChatRoles("order/art")).not.toContain("supplier");
  });

  it("a conversa presa ao produto é a mesma conversa do item", () => {
    const a = { orderId: "o", orderItemId: "i", partyId: "ag", lock: true };
    expect(sameChatTarget(a, { ...a })).toBe(true);
    expect(sameChatTarget(a, { ...a, orderItemId: "j" })).toBe(false);
  });
});
