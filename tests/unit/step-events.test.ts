import { describe, expect, it } from "vitest";
import {
  stepEventData,
  stepEventRounds,
  stepEventSummary,
  type StepEventData,
} from "@/lib/step-events";

/*
 * Eventos do passo no histórico (dono, 28/12/2026; docs/ARQUITETURA.md,
 * "Histórico e conversa à direita"): as fotos que entraram e saíram e as
 * rodadas de validação, com quantos Sim e quantos Não.
 */

const step = "production/inspection";
const ev = (over: Partial<StepEventData>): StepEventData => ({
  step,
  kind: "send",
  itemId: "a",
  ...over,
});

describe("eventos do passo", () => {
  it("lê o registro da auditoria e descarta o que não reconhece", () => {
    expect(stepEventData(null)).toBeNull();
    expect(stepEventData({ step, kind: "outro" })).toBeNull();
    const e = stepEventData({
      step,
      kind: "photoRemove",
      itemId: "a",
      subject: "video",
      files: ["d1", 3],
      no: -2,
    });
    expect(e).toMatchObject({ kind: "photoRemove", files: ["d1"], no: 0 });
  });

  it("cada envio abre uma rodada, por produto", () => {
    const list = [
      ev({}),
      ev({ kind: "review", yes: 3, no: 2 }),
      ev({ itemId: "b" }),
      ev({}),
      ev({ kind: "review", yes: 2, no: 0 }),
    ];
    expect(stepEventRounds(list)).toEqual([1, 1, 1, 2, 2]);
    expect(stepEventSummary(list)).toEqual({ rounds: 2, yes: 5, no: 2 });
  });

  it("a validação sem envio registrado é a 1ª rodada; decidir aos poucos não abre outra", () => {
    const list = [
      ev({ kind: "review", yes: 1 }),
      ev({ kind: "review", yes: 4, no: 1 }),
    ];
    expect(stepEventRounds(list)).toEqual([1, 1]);
    expect(stepEventSummary(list)).toEqual({ rounds: 1, yes: 5, no: 1 });
  });
});
