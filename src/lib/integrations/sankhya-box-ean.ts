/*
 * EAN-14 (DUN-14) das caixas pelo Sankhya (técnico do Sankhya, 15/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "DUN-14 pelo Sankhya"). Criar o produto não
 * gera o EAN: primeiro o produto precisa da Referência (o EAN da unidade);
 * depois, uma chamada da STP_CALCULA_EAN14 por volume (caixa) calcula o da
 * caixa. A resposta volta só com o status; o código se lê na consulta de
 * produto (EAN_CX, EAN_IN e EAN_C1 da VW_AD_PRODUTO_WELL). Regras puras.
 */

/** Volumes com EAN de caixa. */
export const BOX_EAN_UNITS = ["CX", "IN", "C1"] as const;
export type BoxEanUnit = (typeof BOX_EAN_UNITS)[number];

/** INICIO: o primeiro dígito do código da caixa ("1" na CX; "2" na IN e na C1). */
export const BOX_EAN_START: Record<BoxEanUnit, "1" | "2"> = {
  CX: "1",
  IN: "2",
  C1: "2",
};

/** A coluna da consulta de produto com o EAN de cada volume. */
export const BOX_EAN_COLUMN: Record<BoxEanUnit, string> = {
  CX: "EAN_CX",
  IN: "EAN_IN",
  C1: "EAN_C1",
};

export const BOX_EAN_SERVICE = "ActionButtonsSP.executeSTP";

/** O corpo da chamada da STP para um volume do produto. */
export function boxEanStpBody(code: string | number, unit: BoxEanUnit) {
  return {
    stpCall: {
      actionID: 21,
      procName: "STP_CALCULA_EAN14",
      rootEntity: "VolumeAlternativo",
      params: {
        param: [{ type: "S", paramName: "INICIO", $: BOX_EAN_START[unit] }],
      },
      rows: {
        row: [
          {
            field: [
              { fieldName: "CODPROD", $: Number(code) },
              { fieldName: "CODVOL", $: unit },
              { fieldName: "CONTROLE", $: " " },
            ],
          },
        ],
      },
    },
  };
}

/** Só os 14 dígitos; outro tamanho (ou vazio) é nulo. */
export function boxEan(value: unknown): string | null {
  const d = String(value ?? "").replace(/\D/g, "");
  return /^\d{14}$/.test(d) ? d : null;
}

/**
 * Os volumes que ainda precisam do cálculo: existem no produto (TGFVOA) e a
 * consulta de produto ainda não traz o EAN deles.
 */
export function boxEanPending(
  volumes: readonly string[],
  current: Record<string, unknown>,
): BoxEanUnit[] {
  const have = new Set(volumes.map((v) => v.trim().toUpperCase()));
  return BOX_EAN_UNITS.filter(
    (u) => have.has(u) && !boxEan(current[BOX_EAN_COLUMN[u]]),
  );
}
