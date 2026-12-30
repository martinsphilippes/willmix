import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dictionaries } from "@/i18n/dictionaries";
import type { Locale } from "@/lib/db/schema";

/*
 * Um nome só para cada coisa (dono, 21/12/2026, padrão P14;
 * docs/ARQUITETURA.md, seção de mesmo nome, com o glossário). O nome antigo
 * não volta para a tela, em nenhuma das três línguas.
 */

/** Nome antigo → o nome de hoje. */
const OLD_NAMES: Record<Locale, [RegExp, string][]> = {
  pt: [
    [/solicita(ção|ções) ao fornecedor/i, "Pre-order"],
    [/cota(ção|ções) de compra/i, "Pre-order de compra"],
    [/\bconsulta nº/i, "Pre-order nº"],
    [/\b(a|da|na|esta|desta|nesta) Consulta\b/, "Pre-order"],
    [/pedido da consulta/i, "pedido da Pre-order"],
    [/enviar para (a )?(cotação|consulta)\b/i, "Enviar para Pre-order"],
    [/\bEncomendas\b/, "Trade Sales (o cliente segue com Encomendas)"],
    [/linhas? de produtos\b|linhas atendidas/i, "Família ou Grupo"],
    [/formas de pagamento/i, "Condições de pagamento"],
    [/material de arte/i, "Embalagem"],
    [/^die.?cut$/i, "Embalagem (o passo); o arquivo é a faca (die cut)"],
    [/pedidos? pais?\b/i, "Master control"],
    [/(solicita(ção|ções)|seleção) de booking/i, "Solicitação de Container"],
    [/\bbookings\b/i, "Book (Booking é o do embarque)"],
    [/^produto novo$/i, "Backlog"],
    [/grupos? de produtos? \(fam[ií]lias?\)/i, "Família"],
    [/control tower/i, "Dashboard"],
    [/data do book/i, "Data da visita"],
  ],
  en: [
    [/\bbooking (requests?|selection)\b/i, "Container Request"],
    [/supplier requests?\b/i, "Pre-order"],
    [/purchase quot(e|ation)s?\b/i, "Purchase Pre-order"],
    [/\binquir(y|ies)\b/i, "Pre-order"],
    [/\bCustomer orders\b/, "Trade Sales (the customer keeps it)"],
    [/art material/i, "Packaging"],
    [/parent orders?\b/i, "Master control"],
    [/product lines served/i, "Family"],
    [/product groups? \((family|families)\)/i, "Family"],
    [/control tower/i, "Dashboard"],
    [/book date/i, "Visit date"],
  ],
  zh: [
    [/询单|咨询单|询盘|询价单|供应商申请/, "Pre-order"],
    [/采购报价/, "采购 Pre-order"],
    [/产品系列|系列集/, "品类 (Família) ou 系列 (Coleção)"],
    [/产品组（品类）/, "品类 (Família)"],
    [/主控订单|母订单/, "Master control"],
    [/control tower|控制塔/i, "仪表盘 (Dashboard)"],
  ],
};

/** Onde o nome continua, com o motivo. */
const ALLOWED: Record<string, string> = {
  "nav.demands": "o cliente segue com Encomendas (dono, 16/12/2026)",
  "demand.kind.order": "o cliente segue com Encomendas (dono, 16/12/2026)",
  "demand.cart.orderCount": "texto do carrinho do cliente",
  "familyRules.nameEnHint": "a ficha em PDF se chama Booking Request",
  "stepProducts.lane.die_cut": "a coluna do arquivo (a faca), não o passo",
};

/** Textos escritos no código (títulos de aviso, Auditoria, motivos). */
const OLD_IN_CODE =
  /(solicita(ção|ções) ao fornecedor|cota(ção|ções) de compra) (nº|cancelada)|\bConsulta nº/i;

/** A observação da nota do Sankhya fica "consulta nº N" (docs/QUOTATION.md, seção 10). */
const SANKHYA_NOTE = new Set([
  "src/lib/services/inquiry-order.ts",
  "src/app/app/actions/inquiry-order.ts",
]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(path) ? [path] : [];
  });
}

describe("um nome só para cada coisa (P14)", () => {
  for (const locale of Object.keys(OLD_NAMES) as Locale[])
    it(`textos do portal sem nome antigo (${locale})`, () => {
      const found = Object.entries(dictionaries[locale])
        .filter(([key]) => !(key in ALLOWED))
        .flatMap(([key, text]) =>
          OLD_NAMES[locale]
            .filter(([old]) => old.test(text))
            .map(([, name]) => `${key}: use "${name}" em "${text}"`),
        );
      expect(found).toEqual([]);
    });

  it("cada exceção ainda existe", () => {
    const missing = Object.keys(ALLOWED).filter(
      (key) => !(key in dictionaries.pt),
    );
    expect(missing).toEqual([]);
  });

  it("nenhum nome antigo escrito direto no código", () => {
    const found = sources("src")
      .filter((path) => !SANKHYA_NOTE.has(path) && !path.includes("-html"))
      .flatMap((path) =>
        readFileSync(path, "utf8")
          .split("\n")
          .map((line, i) => ({ line, at: `${path}:${i + 1}` }))
          .filter(({ line }) => !/^\s*(\*|\/\/|\/\*|\{\/\*)/.test(line))
          .filter(({ line }) => OLD_IN_CODE.test(line))
          .map(({ line, at }) => `${at} ${line.trim()}`),
      );
    expect(found).toEqual([]);
  });
});
