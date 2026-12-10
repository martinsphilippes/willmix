import { describe, expect, it } from "vitest";
import {
  adjustedRounds,
  currencyCodeOf,
  defaultPicked,
  inquiryItemPercent,
  inquiryItemState,
  inquiryOrderSummary,
  scheduleKey,
} from "@/lib/inquiry-order";

/*
 * Pedido da consulta (dono, 29/11/2026; docs/INQUIRY_ORDER.md): a situação de
 * cada item para o pedido, o resumo que libera o "Criar pedido" e os ajustes
 * de quantidade da conferência.
 */
const AT = "2026-11-29T10:00:00.000Z";
const row = (over: Record<string, unknown> = {}) => ({
  status: "approved" as const,
  productId: "p1",
  orderId: null,
  decidedAt: AT,
  updatedAt: AT,
  sampling: null,
  samplingNeed: "no" as const,
  ...over,
});
const schedule = {
  intervalDays: 30,
  firstDate: "2027-01-10",
  items: [
    { index: 1, quantity: 1000, expectedAt: "2027-01-10" },
    { index: 2, quantity: 500, expectedAt: "2027-02-09" },
  ],
};

describe("pedido da consulta", () => {
  it("situação do item: decisão, amostra, cadastro e código do Sankhya", () => {
    const product = { sankhyaCode: "123" };
    expect(inquiryItemState(row({ status: "open" }), null, false)).toBe(
      "undecided",
    );
    expect(inquiryItemState(row({ status: "answered" }), null, false)).toBe(
      "undecided",
    );
    expect(inquiryItemState(row({ status: "declined" }), null, false)).toBe(
      "declined",
    );
    expect(inquiryItemState(row({ status: "cancelled" }), null, false)).toBe(
      "declined",
    );
    expect(inquiryItemState(row({ orderId: "o1" }), product, true)).toBe(
      "ordered",
    );
    expect(
      inquiryItemState(
        row({ samplingNeed: "yes", sampling: { status: "submitted" } }),
        product,
        false,
      ),
    ).toBe("ready"); // aprovado, nada espera a amostra (dono, 10/12/2026)
    expect(inquiryItemState(row({ productId: null }), null, false)).toBe(
      "missing_product",
    );
    // Sem o CODPROD: só falta com a execução no Sankhya ligada.
    expect(inquiryItemState(row(), { sankhyaCode: null }, true)).toBe(
      "missing_code",
    );
    expect(inquiryItemState(row(), { sankhyaCode: null }, false)).toBe("ready");
    expect(inquiryItemState(row(), product, true)).toBe("ready");
  });

  it("resumo: só cria o pedido com tudo decidido e os aprovados cadastrados", () => {
    expect(
      inquiryOrderSummary(["ready", "ready", "declined", "ordered"]),
    ).toMatchObject({
      total: 4,
      approved: 3,
      registered: 3,
      ready: 2,
      ordered: 1,
      declined: 1,
      canOrder: true,
    });
    expect(inquiryOrderSummary(["ready", "undecided"]).canOrder).toBe(false);
    expect(inquiryOrderSummary(["ready", "missing_product"])).toMatchObject({
      approved: 2,
      registered: 1,
      missingProduct: 1,
      canOrder: false,
    });
    expect(inquiryOrderSummary(["ready", "missing_code"]).canOrder).toBe(false);
    expect(inquiryOrderSummary(["ready", "waiting_sample"]).canOrder).toBe(
      false,
    );
    // Tudo já em pedido, ou nada aprovado: não há o que criar.
    expect(inquiryOrderSummary(["ordered", "declined"]).canOrder).toBe(false);
    expect(inquiryOrderSummary(["declined"]).canOrder).toBe(false);
    expect(inquiryOrderSummary([]).canOrder).toBe(false);
  });

  it("marcados de início: a mesma programação do primeiro, até o limite", () => {
    const key = scheduleKey(schedule);
    expect(scheduleKey(null)).toBe("");
    expect(key).toBe("2027-01-10|2027-02-09");
    expect(
      defaultPicked(
        [
          { id: "a", scheduleKey: "" },
          { id: "b", scheduleKey: key },
          { id: "c", scheduleKey: "" },
          { id: "d", scheduleKey: "" },
        ],
        2,
      ),
    ).toEqual(["a", "c"]);
    expect(defaultPicked([], 30)).toEqual([]);
  });

  it("entregas ajustadas: uma quantidade por entrega, inteira e positiva", () => {
    expect(
      adjustedRounds(schedule, [1200, null])?.items.map((i) => i.quantity),
    ).toEqual([1200, 500]);
    // As datas não mudam.
    expect(scheduleKey(adjustedRounds(schedule, [1, 2]))).toBe(
      scheduleKey(schedule),
    );
    expect(adjustedRounds(schedule, [1200])).toBeNull();
    expect(adjustedRounds(schedule, [0, 500])).toBeNull();
    expect(adjustedRounds(schedule, [10.5, 500])).toBeNull();
  });

  it("moeda: o código sai da tabela do Sankhya só com um nome que serve", () => {
    const rows = [
      { code: 1, name: "DOLAR" },
      { code: 5, name: "YUAN" },
      { code: 7, name: "EURO" },
    ];
    expect(currencyCodeOf("RMB", rows)).toBe(5);
    expect(currencyCodeOf("usd", rows)).toBe(1);
    expect(currencyCodeOf("EUR", rows)).toBe(7);
    expect(currencyCodeOf("BRL", rows)).toBeNull();
    // Dois dólares na tabela: não escolhe sozinho.
    expect(
      currencyCodeOf("USD", [...rows, { code: 9, name: "DOLAR TURISMO" }]),
    ).toBeNull();
  });
});

describe("completude do item no Backlog (dono, 30/11/2026)", () => {
  it("só chega a 100% com o item no pedido", () => {
    const p = (over: Record<string, unknown>, product: unknown = null) => {
      const r = row(over) as Parameters<typeof inquiryItemState>[0] &
        Parameters<typeof inquiryItemPercent>[0];
      return inquiryItemPercent(
        r,
        inquiryItemState(r, product as { sankhyaCode?: string } | null, true),
      );
    };
    expect(p({ status: "open" })).toBe(20);
    expect(p({ status: "answered" })).toBe(40);
    expect(
      p({ samplingNeed: "yes", sampling: { status: "pending", files: [] } }),
    ).toBe(75); // aprovado, a amostra não espera: falta o produto (dono, 10/12/2026)
    expect(p({ productId: null })).toBe(75);
    expect(p({}, { sankhyaCode: null })).toBe(85);
    // Amostra aprovada e produto cadastrado ainda não é 100%: falta o pedido.
    expect(p({}, { sankhyaCode: "9" })).toBe(90);
    expect(p({ orderId: "o1" }, { sankhyaCode: "9" })).toBe(100);
    expect(p({ status: "declined" })).toBeNull();
  });
});
