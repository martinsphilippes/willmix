import { describe, expect, it } from "vitest";
import {
  arrowLeavesField,
  caretOnArrival,
  pickArrowTarget,
  type Box,
  type FieldState,
} from "@/lib/arrow-nav";

/* Setas entre os campos (dono, 08/12/2026; src/lib/arrow-nav.ts). */

const box = (left: number, top: number, w = 100, h = 36): Box => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

const text = (value: string, s: number, e = s): FieldState => ({
  tag: "input",
  type: "text",
  listField: false,
  listOpen: false,
  value,
  selectionStart: s,
  selectionEnd: e,
});

describe("para onde a seta leva", () => {
  // Grade 2 × 2 e um campo largo embaixo:
  //  [0] [1]
  //  [2] [3]
  //  [   4   ]
  const grid = [
    box(0, 0),
    box(120, 0),
    box(0, 50),
    box(120, 50),
    box(0, 100, 220),
  ];

  it("→ e ← vão para o campo ao lado na mesma linha", () => {
    expect(pickArrowTarget("ArrowRight", 0, grid)).toBe(1);
    expect(pickArrowTarget("ArrowLeft", 1, grid)).toBe(0);
    expect(pickArrowTarget("ArrowRight", 2, grid)).toBe(3);
  });

  it("↓ e ↑ ficam na mesma coluna", () => {
    expect(pickArrowTarget("ArrowDown", 1, grid)).toBe(3);
    expect(pickArrowTarget("ArrowUp", 3, grid)).toBe(1);
    expect(pickArrowTarget("ArrowDown", 0, grid)).toBe(2);
    expect(pickArrowTarget("ArrowUp", 2, grid)).toBe(0);
  });

  it("↓ chega no campo largo de baixo e ↑ volta para o mais alinhado", () => {
    expect(pickArrowTarget("ArrowDown", 3, grid)).toBe(4);
    expect(pickArrowTarget("ArrowUp", 4, grid)).toBe(2);
  });

  it("sem vizinho na linha, → e ← seguem a ordem do formulário, como o Tab", () => {
    expect(pickArrowTarget("ArrowRight", 1, grid)).toBe(2);
    expect(pickArrowTarget("ArrowLeft", 2, grid)).toBe(1);
    expect(pickArrowTarget("ArrowRight", 4, grid)).toBeNull();
    expect(pickArrowTarget("ArrowLeft", 0, grid)).toBeNull();
  });

  it("sem linha embaixo ou em cima, a seta não leva a lugar nenhum", () => {
    expect(pickArrowTarget("ArrowDown", 4, grid)).toBeNull();
    expect(pickArrowTarget("ArrowUp", 0, grid)).toBeNull();
  });

  it("campos um embaixo do outro (formulário em coluna)", () => {
    const col = [box(0, 0), box(0, 60), box(0, 120)];
    expect(pickArrowTarget("ArrowDown", 0, col)).toBe(1);
    expect(pickArrowTarget("ArrowDown", 1, col)).toBe(2);
    expect(pickArrowTarget("ArrowUp", 2, col)).toBe(1);
    expect(pickArrowTarget("ArrowRight", 0, col)).toBe(1);
  });

  it("alturas diferentes na mesma linha continuam lado a lado", () => {
    const row = [
      box(0, 0, 100, 36),
      box(110, 4, 100, 28),
      box(220, 0, 100, 80),
    ];
    expect(pickArrowTarget("ArrowRight", 0, row)).toBe(1);
    expect(pickArrowTarget("ArrowRight", 1, row)).toBe(2);
    expect(pickArrowTarget("ArrowLeft", 2, row)).toBe(1);
  });

  it("a linha de baixo com campos desencontrados: o que cobre a coluna", () => {
    const fields = [box(200, 0), box(0, 50, 150), box(160, 50, 150)];
    expect(pickArrowTarget("ArrowDown", 0, fields)).toBe(2);
  });
});

describe("quando a seta sai do campo", () => {
  it("texto: ← só no começo, → só no fim; ↑ ↓ sempre", () => {
    expect(arrowLeavesField("ArrowRight", text("abc", 3))).toBe(true);
    expect(arrowLeavesField("ArrowRight", text("abc", 1))).toBe(false);
    expect(arrowLeavesField("ArrowLeft", text("abc", 0))).toBe(true);
    expect(arrowLeavesField("ArrowLeft", text("abc", 2))).toBe(false);
    expect(arrowLeavesField("ArrowDown", text("abc", 1))).toBe(true);
    expect(arrowLeavesField("ArrowUp", text("abc", 1))).toBe(true);
  });

  it("campo vazio ou com o texto todo selecionado sai para os dois lados", () => {
    expect(arrowLeavesField("ArrowLeft", text("", 0))).toBe(true);
    expect(arrowLeavesField("ArrowRight", text("", 0))).toBe(true);
    expect(arrowLeavesField("ArrowLeft", text("12,5", 0, 4))).toBe(true);
    expect(arrowLeavesField("ArrowRight", text("12,5", 0, 4))).toBe(true);
    expect(arrowLeavesField("ArrowRight", text("12,5", 1, 3))).toBe(false);
  });

  it("texto de várias linhas: ↑ só na primeira linha, ↓ só na última", () => {
    const area = (s: number): FieldState => ({
      ...text("um\ndois\ntrês", s),
      tag: "textarea",
    });
    expect(arrowLeavesField("ArrowUp", area(1))).toBe(true);
    expect(arrowLeavesField("ArrowUp", area(5))).toBe(false);
    expect(arrowLeavesField("ArrowDown", area(5))).toBe(false);
    expect(arrowLeavesField("ArrowDown", area(10))).toBe(true);
  });

  it("listas de seleção e caixas de marcar saem sempre", () => {
    const select: FieldState = {
      ...text("", 0),
      tag: "select",
      selectionStart: null,
      selectionEnd: null,
    };
    for (const key of [
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ] as const)
      expect(arrowLeavesField(key, select)).toBe(true);
    const check: FieldState = {
      ...text("on", 0),
      type: "checkbox",
      selectionStart: null,
      selectionEnd: null,
    };
    expect(arrowLeavesField("ArrowDown", check)).toBe(true);
  });

  it("lista com busca: ↑ ↓ andam na lista; ← → saem nas pontas; lista aberta fica com tudo", () => {
    const combo: FieldState = { ...text("ab", 2), listField: true };
    expect(arrowLeavesField("ArrowDown", combo)).toBe(false);
    expect(arrowLeavesField("ArrowUp", combo)).toBe(false);
    expect(arrowLeavesField("ArrowRight", combo)).toBe(true);
    expect(arrowLeavesField("ArrowRight", { ...combo, listOpen: true })).toBe(
      false,
    );
  });

  it("data, hora, faixa e botões de opção ficam com as setas deles", () => {
    for (const type of [
      "date",
      "time",
      "datetime-local",
      "range",
      "radio",
      "month",
    ])
      expect(
        arrowLeavesField("ArrowDown", {
          ...text("", 0),
          type,
          selectionStart: null,
          selectionEnd: null,
        }),
      ).toBe(false);
  });

  it("e-mail e número (sem posição do cursor): ↑ ↓ saem; ← → só vazios", () => {
    const email: FieldState = {
      ...text("a@b.c", 0),
      type: "email",
      selectionStart: null,
      selectionEnd: null,
    };
    expect(arrowLeavesField("ArrowDown", email)).toBe(true);
    expect(arrowLeavesField("ArrowRight", email)).toBe(false);
    expect(arrowLeavesField("ArrowRight", { ...email, value: "" })).toBe(true);
  });

  it("o cursor chega no começo pela → e no fim pelas outras", () => {
    expect(caretOnArrival("ArrowRight")).toBe("start");
    expect(caretOnArrival("ArrowLeft")).toBe("end");
    expect(caretOnArrival("ArrowDown")).toBe("end");
  });
});
