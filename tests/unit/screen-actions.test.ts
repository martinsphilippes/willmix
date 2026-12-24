import { describe, expect, it } from "vitest";
import { attachAccess } from "@/lib/auth/access-cache";
import {
  ACTION_KEYS,
  accessFromFunctions,
  resolveFunctions,
} from "@/lib/auth/function-access";
import { PERMISSION_MODULES } from "@/lib/auth/permission-modules";
import { canLockRegistration } from "@/lib/services/registration-lock";
import { decideAgencyExtension } from "@/lib/services/agency-lock";
import {
  cancelBooking,
  saveSeaBooking,
  sendBooking,
  setBookingAgent,
} from "@/lib/services/freight-booking";
import { tasksForFunctions } from "@/lib/task-owner";
import { translator } from "@/i18n";
import type { User } from "@/lib/db";
import { withTempStore } from "./setup";

/*
 * Ações que faltavam em Funções e acessos (dono, 23/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 18).
 */
withTempStore();

const NEW = [
  "inspection.validate",
  "agencyExtension.decide",
  "freightBooking.manage",
  "product.register",
] as const;

function login(functions: string[], stored: unknown = null, role = "operator") {
  const user = {
    id: "op",
    name: "Op",
    role,
    functions,
  } as unknown as User;
  attachAccess(user, accessFromFunctions(functions, resolveFunctions(stored)));
  return user;
}
const only = (actions: string[]) => ({
  functions: [
    {
      key: "planner",
      screens: ["orders", "production", "freight"],
      actions,
      knownActions: [...ACTION_KEYS],
    },
  ],
});
const actionsOf = (key: string, stored: unknown) =>
  resolveFunctions(stored).find((d) => d.key === key)!.actions;

describe("quem já podia continua podendo", () => {
  it("função gravada antes segue a tela que ela tem gravada", () => {
    // Como em produção: gravadas sem `knownActions`.
    const stored = {
      functions: [
        { key: "comex_internal", screens: ["orders"], actions: [] },
        { key: "planner", screens: ["orders", "production"], actions: [] },
        { key: "finance", screens: [], actions: [] },
        { key: "buyer", screens: ["productRegistration"], actions: [] },
        { key: "fn_x", name: "X", screens: ["production"], actions: [] },
      ],
    };
    const mine = (key: string) =>
      actionsOf(key, stored).filter((a) =>
        (NEW as readonly string[]).includes(a),
      );
    expect(mine("comex_internal").sort()).toEqual([
      "agencyExtension.decide",
      "inspection.validate",
    ]);
    expect(mine("planner")).toHaveLength(3);
    expect(mine("finance")).toEqual([]);
    expect(mine("buyer")).toEqual(["product.register"]);
    expect(mine("purchasing_assistant")).toEqual(["product.register"]);
    expect(mine("fn_x")).toEqual(["freightBooking.manage"]);
  });

  it("depois de salva, vale o que o administrador marcou", () => {
    for (const a of NEW)
      expect(actionsOf("planner", only([]))).not.toContain(a);
  });

  it("cada ação tem a caixa e os textos nas três línguas", () => {
    for (const a of NEW) {
      expect(
        PERMISSION_MODULES.filter((m) => m.actions.includes(a)),
      ).toHaveLength(1);
      for (const locale of ["pt", "en", "zh"] as const) {
        const t = translator(locale);
        for (const k of [`action.${a}`, `action.desc.${a}`])
          expect(t(k as Parameters<typeof t>[0]), `${locale} ${k}`).not.toBe(k);
      }
    }
  });
});

describe("sem a ação, o servidor recusa", () => {
  it("Solicitação de Container e postergação da agência", async () => {
    const user = login(["planner"], only([]));
    const forbidden = /forbidden/i;
    await expect(
      saveSeaBooking(user, { orderIds: ["x"], logisticsId: null, notes: "" }),
    ).rejects.toThrow(forbidden);
    await expect(sendBooking(user, "x")).rejects.toThrow(forbidden);
    await expect(cancelBooking(user, "x")).rejects.toThrow(forbidden);
    await expect(setBookingAgent(user, "x", null, null)).rejects.toThrow(
      forbidden,
    );
    await expect(decideAgencyExtension(user, "x", true)).rejects.toThrow(
      forbidden,
    );
    // Com a ação, passa da permissão (e para no que não existe).
    const holder = login(
      ["planner"],
      only(["freightBooking.manage", "agencyExtension.decide"]),
    );
    await expect(sendBooking(holder, "x")).rejects.not.toThrow(forbidden);
    await expect(decideAgencyExtension(holder, "x", true)).rejects.toThrow(
      "not_found",
    );
  });

  it("cadastro de produto: pela ação; o administrador, só com a função", () => {
    expect(canLockRegistration(login(["buyer"]))).toBe(true);
    expect(canLockRegistration(login(["purchasing_assistant"]))).toBe(true);
    expect(canLockRegistration(login(["catalog"]))).toBe(false);
    expect(
      canLockRegistration(login(["planner"], only(["product.register"]))),
    ).toBe(true);
    expect(canLockRegistration(login([], null, "admin"))).toBe(false);
    expect(canLockRegistration(login(["buyer"], null, "admin"))).toBe(true);
  });
});

describe("Pendências", () => {
  it("só chegam a quem tem a ação", () => {
    const tasks = [
      { kind: "freight_booking", detail: "" },
      {
        kind: "import_step",
        stepKey: "inspection_sheet",
        detail: "",
        needs: "inspection.validate" as const,
      },
    ];
    expect(tasksForFunctions(login(["planner"], only([])), tasks)).toEqual([]);
    expect(
      tasksForFunctions(
        login(
          ["planner"],
          only(["freightBooking.manage", "inspection.validate"]),
        ),
        tasks,
      ),
    ).toHaveLength(2);
  });
});
