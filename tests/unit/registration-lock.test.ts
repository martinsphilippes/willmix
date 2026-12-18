import { describe, expect, it } from "vitest";
import {
  activeLock,
  allRegistered,
  inquiryRegistrant,
  lockDueAt,
} from "@/lib/registration-lock";

/*
 * Trava da Pre-order no Cadastrar produto (dono, 16/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro").
 */
const lock = { userId: "ana", lockedAt: "2026-12-16T10:00:00.000Z" };
const row = (
  id: string,
  extra: Partial<Parameters<typeof activeLock>[0][number]> = {},
) => ({
  id,
  productId: null,
  registrationLock: null,
  registration: null,
  status: "approved" as const,
  ...extra,
});

describe("trava da Pre-order no cadastro", () => {
  it("vale enquanto falta produto; solta sozinha com todos cadastrados", () => {
    const open = [
      row("a", { registrationLock: lock, productId: "p1" }),
      row("b", { registrationLock: lock }),
    ];
    expect(activeLock(open)).toEqual(lock);
    const done = [
      row("a", { registrationLock: lock, productId: "p1" }),
      row("b", { registrationLock: lock, productId: "p2" }),
      // Recusado não espera produto.
      row("c", { registrationLock: lock, status: "declined" }),
    ];
    expect(allRegistered(done)).toBe(true);
    expect(activeLock(done)).toBeNull();
  });

  it("quem cria o pedido: quem travou; nas antigas, quem cadastrou o 1º", () => {
    expect(inquiryRegistrant([row("a", { registrationLock: lock })])).toBe(
      "ana",
    );
    const old = [
      row("a", {
        productId: "p2",
        registration: {
          values: {},
          savedAt: "2026-12-10T10:00:00Z",
          savedByUserId: "bia",
          sentAt: "2026-12-10T10:00:00Z",
        },
      }),
      row("b", {
        productId: "p1",
        registration: {
          values: {},
          savedAt: "2026-12-09T10:00:00Z",
          savedByUserId: "caio",
          sentAt: "2026-12-09T10:00:00Z",
        },
      }),
    ];
    expect(inquiryRegistrant(old)).toBe("caio");
    expect(inquiryRegistrant([row("a")])).toBeNull();
  });

  it("prazo de cada produto: as horas desde a trava ou desde que ficou pronto", () => {
    expect(lockDueAt(lock.lockedAt, "2026-12-15T08:00:00.000Z", 4)).toBe(
      "2026-12-16T14:00:00.000Z",
    );
    expect(lockDueAt(lock.lockedAt, "2026-12-16T12:00:00.000Z", 4)).toBe(
      "2026-12-16T16:00:00.000Z",
    );
  });
});
