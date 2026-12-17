import { describe, expect, it } from "vitest";
import {
  countsForViewer,
  firstTouches,
  isDownloadRequest,
  refererPath,
  stepContextOfPath,
  stepContextsOfPath,
  stepHasExternalParties,
  stepTouchKey,
  type StepTouchRowLike,
} from "@/lib/step-touch";

/*
 * 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md):
 * o endereço → passo e assunto, o que conta como download e a regra das
 * colunas ("Quem é de fora").
 */

const headers = (h: Record<string, string>) => ({
  get: (name: string) => h[name.toLowerCase()] ?? null,
});

describe("stepContextOfPath", () => {
  it("o pedido no passo, com o produto aberto", () => {
    expect(
      stepContextOfPath("/app/flow/order/art-material/o1", "?item=i9"),
    ).toEqual({
      stepId: "order/art-material",
      subject: "order",
      subjectId: "o1",
      itemId: "i9",
      screen: "step",
    });
    expect(stepContextOfPath("/app/flow/production/inspection/o1/")).toEqual(
      expect.objectContaining({
        stepId: "production/inspection",
        itemId: null,
      }),
    );
  });

  it("passo que não existe, só contador ou com tela própria: nada", () => {
    expect(stepContextOfPath("/app/flow/order/nope/o1")).toBeNull();
    expect(stepContextOfPath("/app/flow/finance/finance/o1")).toBeNull();
    expect(stepContextOfPath("/app/flow/order/review/o1")).toBeNull();
  });

  it("as telas próprias do pedido caem no passo delas", () => {
    expect(stepContextOfPath("/app/orders/o1/purchase-order")?.stepId).toBe(
      "order/contract",
    );
    expect(stepContextOfPath("/app/orders/o1/samples")?.stepId).toBe(
      "order/contract",
    );
    expect(stepContextOfPath("/app/orders/o1/inspection-sheet")?.stepId).toBe(
      "production/inspection",
    );
    expect(stepContextOfPath("/app/orders/o1/shipping-docs")?.stepId).toBe(
      "production/cargo-docs",
    );
    expect(stepContextOfPath("/app/orders/o1/lots/l1")?.stepId).toBe(
      "delivery/storage",
    );
    // A página do pedido só acompanha (dono, 06/12/2026).
    expect(stepContextOfPath("/app/orders/o1")).toBeNull();
  });

  it("Backlog: book, encomenda, consulta, cotação e cadastro", () => {
    expect(stepContextOfPath("/app/booking/lots/b1")).toEqual(
      expect.objectContaining({
        stepId: "new-product/books",
        subject: "booking_lot",
        subjectId: "b1",
      }),
    );
    expect(stepContextOfPath("/app/requests/r1")).toEqual(
      expect.objectContaining({ subject: "request", itemId: "r1" }),
    );
    expect(stepContextOfPath("/app/requests/batch/g1")).toEqual(
      expect.objectContaining({ subject: "request", itemId: null }),
    );
    expect(stepContextOfPath("/app/supplier-requests/s1", "view=item")).toEqual(
      expect.objectContaining({
        stepId: "new-product/negotiations",
        subject: "supplier_request",
        itemId: "s1",
      }),
    );
    expect(stepContextOfPath("/app/purchase-quotes/q1", "item=p1")).toEqual(
      expect.objectContaining({ subject: "purchase_quote", itemId: "p1" }),
    );
    expect(stepContextOfPath("/app/product-registration/s1")).toEqual(
      expect.objectContaining({
        stepId: "new-product/registration",
        itemId: "s1",
      }),
    );
  });

  it("as páginas de lista e de criação ao lado não são de uma linha", () => {
    expect(stepContextOfPath("/app/requests/new")).toBeNull();
    expect(stepContextOfPath("/app/supplier-requests/invites")).toBeNull();
    expect(stepContextOfPath("/app/product-registration/sankhya")).toBeNull();
    expect(stepContextOfPath("/app/portfolio/plan")).toBeNull();
    expect(stepContextOfPath("/app/booking/selection")).toBeNull();
  });

  it("a Seleção grava um acesso por item da composição", () => {
    const list = stepContextsOfPath(
      "/app/booking/selection",
      "tab=selection&ids=a1,b2,bad id",
    );
    expect(list.map((c) => c.subjectId)).toEqual(["a1", "b2"]);
    // Vários itens: o download não sabe de qual item é por esta tela.
    expect(
      stepContextOfPath("/app/booking/selection", "tab=selection&ids=a1,b2"),
    ).toBeNull();
  });
});

describe("isDownloadRequest e refererPath", () => {
  it("o clique conta; a foto na tela e o vídeo que toca não", () => {
    expect(isDownloadRequest(headers({ "sec-fetch-dest": "document" }))).toBe(
      true,
    );
    expect(isDownloadRequest(headers({ "sec-fetch-dest": "empty" }))).toBe(
      true,
    );
    expect(isDownloadRequest(headers({ "sec-fetch-dest": "image" }))).toBe(
      false,
    );
    expect(isDownloadRequest(headers({ "sec-fetch-dest": "video" }))).toBe(
      false,
    );
    expect(isDownloadRequest(headers({ accept: "image/avif,*/*" }))).toBe(
      false,
    );
    expect(isDownloadRequest(headers({ accept: "*/*" }))).toBe(true);
  });

  it("o endereço de origem com a busca", () => {
    expect(
      refererPath("https://portal.example/app/flow/order/art/o1?item=i1"),
    ).toEqual({ pathname: "/app/flow/order/art/o1", search: "?item=i1" });
    expect(refererPath("não é endereço")).toBeNull();
    expect(refererPath(null)).toBeNull();
  });
});

describe("as colunas: quem conta para quem vê", () => {
  const row = (over: Partial<StepTouchRowLike>): StepTouchRowLike => ({
    kind: "access",
    stepId: "order/art-material",
    subjectId: "o1",
    itemId: null,
    userId: "u1",
    partyId: null,
    wellmix: true,
    at: "2026-12-10T12:00:00.000Z",
    ...over,
  });
  const wellmix = { wellmix: true, ownsParty: () => false };
  const supplier = {
    wellmix: false,
    ownsParty: (id: string | null) => id === "p1",
  };

  it("a Wellmix vê a 1ª vez de quem é de fora (dono, 17/12/2026)", () => {
    const rows = [
      row({ userId: "analista", at: "2026-12-10T12:00:00.000Z" }),
      row({
        userId: "fornecedor",
        wellmix: false,
        partyId: "p1",
        at: "2026-12-12T12:00:00.000Z",
      }),
    ];
    const cells = firstTouches(rows, wellmix, (r) => r.subjectId);
    expect(cells.get("o1")?.access).toEqual({
      at: "2026-12-12T12:00:00.000Z",
      userId: "fornecedor",
    });
    expect(cells.get("o1")?.download).toBeNull();
  });

  it("quem é de fora vê a da empresa dele, nunca a de outra", () => {
    expect(
      countsForViewer(row({ wellmix: false, partyId: "p1" }), supplier),
    ).toBe(true);
    expect(
      countsForViewer(row({ wellmix: false, partyId: "p2" }), supplier),
    ).toBe(false);
    expect(countsForViewer(row({}), supplier)).toBe(false);
  });

  it("no passo só da Wellmix, a de qualquer login", () => {
    expect(stepHasExternalParties("order/art-material")).toBe(true);
    expect(stepHasExternalParties("new-product/negotiations")).toBe(true);
    expect(stepHasExternalParties("new-product/registration")).toBe(false);
    expect(
      countsForViewer(row({ stepId: "new-product/registration" }), wellmix),
    ).toBe(true);
    expect(countsForViewer(row({}), wellmix)).toBe(false);
  });

  it("a mais antiga vale; download e acesso separados", () => {
    const cells = firstTouches(
      [
        row({ wellmix: false, at: "2026-12-15T00:00:00.000Z", userId: "b" }),
        row({ wellmix: false, at: "2026-12-11T00:00:00.000Z", userId: "a" }),
        row({
          wellmix: false,
          kind: "download",
          at: "2026-12-16T00:00:00.000Z",
          userId: "c",
        }),
      ],
      wellmix,
      (r) => r.subjectId,
    );
    expect(cells.get("o1")?.access?.userId).toBe("a");
    expect(cells.get("o1")?.download?.userId).toBe("c");
  });
});

describe("stepTouchKey", () => {
  it("a mesma 1ª vez dá a mesma chave", () => {
    const input = {
      kind: "download" as const,
      stepId: "order/contract",
      subject: "order",
      subjectId: "o1",
      itemId: null,
      userId: "u1",
      target: "contract.pdf:o1",
    };
    expect(stepTouchKey(input)).toBe(stepTouchKey({ ...input }));
    expect(stepTouchKey(input)).not.toBe(
      stepTouchKey({ ...input, userId: "u2" }),
    );
  });
});
