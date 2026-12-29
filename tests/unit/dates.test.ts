import { describe, expect, it } from "vitest";
import {
  DAY_MONTH,
  brasiliaDay,
  brasiliaStamp,
  formatDate,
  formatDateTime,
  formatTime,
} from "@/lib/dates";

/* Padrão P12 (docs/ARQUITETURA.md, "Datas iguais, no horário de Brasília"). */
describe("datas do portal", () => {
  it("o instante sai no dia e na hora de Brasília", () => {
    // 01:30 UTC do dia 23 ainda é o dia 22 em Brasília.
    const at = "2026-12-23T01:30:00.000Z";
    expect(formatDate(at)).toBe("22/12/2026");
    expect(formatDateTime(at)).toBe("22/12/2026, 22:30");
    expect(formatDateTime(at, null, { year: false })).toBe("22/12, 22:30");
    expect(formatTime(at)).toBe("22:30");
    expect(brasiliaDay(at)).toBe("2026-12-22");
    expect(brasiliaStamp(at)).toBe("2026-12-22 22:30");
  });

  it("o dia do calendário não muda com o fuso", () => {
    for (const day of [
      "2026-12-22",
      "2026-12-22T00:00:00.000Z",
      "2026-12-22T00:00:00+00:00",
      "2026-12-22T12:00:00.000Z",
    ]) {
      expect(formatDate(day)).toBe("22/12/2026");
      expect(brasiliaDay(day)).toBe("2026-12-22");
    }
  });

  it("segue o idioma de quem vê", () => {
    expect(formatDate("2026-12-22", { intl: "en-US" })).toBe("12/22/2026");
    expect(formatDate("2026-12-22", "zh-CN")).toBe("2026/12/22");
    expect(formatDate("2026-12-22", null, DAY_MONTH)).toBe("22/12");
  });

  it("vazio vira traço, e o que não é data fica como está", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDateTime("")).toBe("—");
    expect(formatDate("a combinar")).toBe("a combinar");
    expect(brasiliaDay("a combinar")).toBe("");
  });
});
