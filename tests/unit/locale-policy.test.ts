import { describe, expect, it } from "vitest";
import { allowedLocales, pickLocale } from "@/lib/locale-policy";

const team = { role: "operator", partyId: null } as const;
const admin = { role: "admin", partyId: null } as const;
const partner = { role: "supplier", partyId: "p1" } as const;
const customer = { role: "customer", partyId: "c1" } as const;

describe("idioma pelo país (dono, 19/12/2026)", () => {
  it("administrador e quem ainda não entrou: os três idiomas", () => {
    expect(allowedLocales(admin, null)).toEqual(["pt", "en", "zh"]);
    expect(allowedLocales(null, null)).toEqual(["pt", "en", "zh"]);
  });

  it("equipe e empresa do Brasil: só português", () => {
    expect(allowedLocales(team, null)).toEqual(["pt"]);
    for (const country of ["BRASIL", "Brazil", "br", " Brasil ", null, ""])
      expect(allowedLocales(customer, country), String(country)).toEqual([
        "pt",
      ]);
  });

  it("empresa da China: chinês de saída, com o inglês", () => {
    for (const country of ["CHINA", "cn", "中国"])
      expect(allowedLocales(partner, country), country).toEqual(["zh", "en"]);
  });

  it("empresa de outro país: só inglês", () => {
    for (const country of ["VIETNAM", "Índia", "US"])
      expect(allowedLocales(partner, country), country).toEqual(["en"]);
  });

  it("a escolha só vale dentro da regra", () => {
    expect(pickLocale(["zh", "en"], "pt", "en")).toBe("en");
    expect(pickLocale(["zh", "en"], "pt", "pt")).toBe("zh");
    expect(pickLocale(["pt"], "zh", "en")).toBe("pt");
    expect(pickLocale(["pt", "en", "zh"], undefined, "zh")).toBe("zh");
  });
});
